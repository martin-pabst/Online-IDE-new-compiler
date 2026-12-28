# Stream API and Collectors

## Summary

This plan extends the system library so that the usual stream pipelines of school and first-year courses run with
Java 21 semantics:

```java
List<String> names = persons.stream().filter(p -> p.age() >= 18).map(Person::name).sorted().toList();
Map<String, Long> perCity = persons.stream().collect(Collectors.groupingBy(Person::city, Collectors.counting()));
double avg = IntStream.rangeClosed(1, 10).average().orElse(0);
String s = names.stream().collect(Collectors.joining(", ", "[", "]"));
```

Main decisions (details in section 2):

- **One lazy, pull-based pipeline** instead of today's eager arrays, so `peek`, `limit` on infinite streams
  (`Stream.iterate`, `generate`) and short-circuiting (`findFirst`, `anyMatch`) behave like in Java, including the
  order of side effects that students print.
- **Collectors are small TypeScript objects** (`begin` / `accumulate` / `finish`) behind the library interface
  `Collector<T, A, R>`. All `Collectors.*` factories are built from this one shape.
- **Primitive streams `IntStream`, `LongStream`, `DoubleStream`** share one TypeScript implementation; their
  declarations are generated per element type (as `Map.of` does).
- **`Optional` is completed** (`get`, `isPresent`, `orElseThrow`, ... are missing today) and `OptionalInt`,
  `OptionalLong`, `OptionalDouble` and the `...SummaryStatistics` classes are added, because the terminal
  operations return them.
- Parallel streams are accepted and run sequentially (documented deviation).

## 1. Current state

Found in `src/compiler/java/runtime/system/collections/` and `.../functional/`:

| Part | State |
|---|---|
| `Stream<T>` (`StreamInterface`, `SystemStreamClass`) | only `toArray()` (returns `Object[]`), `count`, `forEach`, `filter`, `map`. Eager: every operation builds a new array. The method list is declared twice (interface and class). |
| `IntStream` (`IntStreamClass`) | `range`, `rangeClosed`, `of`, `filter`, `map`, `mapToObj`, `boxed`, `forEach`, `any/all/noneMatch`, `reduce(identity, op)`, `count`, `sum`, `toArray`, `distinct`, `sorted`, `limit`, `skip`. No `average`, `min`, `max`, `summaryStatistics`, `mapToDouble`, ... Eager. |
| `LongStream`, `DoubleStream` | missing |
| `Collectors`, `Collector` | missing |
| `Optional` (`javalang/OptionalClass.ts`) | `empty`, `of`, `isEmpty`, `map`, `flatMap`, `orElse`, `ifPresent`, `equals`, `toString`. **No `get`, `isPresent`, `orElseThrow`, `orElseGet`, `ofNullable`, `filter`, `ifPresentOrElse`, `or`, `stream`.** No `OptionalInt/Long/Double`. |
| Functional interfaces | `Function`, `Predicate` (with `negate/and/or/not`), `Consumer`, `BiConsumer`, `Supplier`, `BiFunction`, `UnaryOperator`, `BinaryOperator`, `BiPredicate`, `IntFunction`, `ToIntFunction`, `ToDoubleFunction`, `IntPredicate`, `IntUnaryOperator`, `IntBinaryOperator`, `IntConsumer`. `Function.identity()` exists. |
| Stream sources | `Collection.stream()` (all collections), `Arrays.stream(T[])`, `Arrays.stream(int[])`, `String.chars()`. |

Everything uses the existing conventions: `java:` methods in java calling convention, `asyncLoop` from
`runtime/system/AsyncTools.ts`, `implementInterface` for objects created in TypeScript, `JRC.*` comments,
registration in `SystemModule.ts` (class list and `setPackage("java.util.stream", ...)`).

## 2. Design

### 2.1 Lazy pull pipeline (D1)

Why not keep the eager arrays: the output of a stream pipeline with side effects depends on laziness.

```java
Stream.of("a", "b", "c").peek(x -> System.out.println("peek " + x)).map(String::toUpperCase)
      .peek(x -> System.out.println("upper " + x)).findFirst();
// Java: peek a, upper A   (eager arrays would print all three "peek" lines first)
Stream.iterate(1, x -> x * 2).limit(5)   // eager arrays never finish
```

Both appear in courses and textbooks about streams, so eager evaluation would be visibly wrong, not only slow.

Design in a new file `collections/stream/StreamPipeline.ts`:

```ts
const END = Symbol("end");
/** One stage. next() calls callback with the next element or END, after zero or more java calls. */
abstract class StreamStage<T> {
    abstract next(t: Thread, callback: (value: T | typeof END) => void): void;
}
```

- Sources: array (`ArraySource`, also from collections: the stream is created from a snapshot `toArray()` of the
  collection, so changing the collection while streaming doesn't matter; Java would throw
  `ConcurrentModificationException`, a documented deviation), `range`, `iterate`, `generate`, `concat`.
- Stateless stages (`filter`, `map`, `peek`, `mapToInt`, `flatMap`, `takeWhile`, `limit`, `skip`, ...) wrap the
  upstream stage. `filter` pulls in a loop until the predicate accepts an element (`asyncLoop`, so the JS stack
  doesn't grow with each rejected element when lambdas return synchronously).
- Stateful stages (`sorted`, `distinct`) drain the upstream on the first `next` and then serve from an array
  (`distinct` lazily, keeping a set; `sorted` uses `asyncSort` + `compareWith` from `AsyncTools`).
- `limit(n)` stops pulling upstream after n elements (this is what makes infinite sources usable).
- Terminal operations drive the stage with `asyncLoop(() => Infinity, ...)`; `next(true)` leaves the loop
  (short-circuit).
- A stream may be used once: every intermediate or terminal operation marks the stream as linked/consumed and
  throws `IllegalStateException("stream has already been operated upon or closed")` on a second use (exists as
  `javalang/IllegalStateException.ts`).
- Equality and hashing of elements (`distinct`, `toSet`, `groupingBy`, `toMap`) go through the same helpers as
  `HashMap`/`HashSet` (`javaEquals`, hash index), so user classes with `equals`/`hashCode` work.

Operand stack discipline: the test harness checks that library methods leave nothing behind (`Operand stack not
balanced`) and that fused and fine steps give the same result. Every `java:` method must therefore push exactly its
return value (or nothing for `void`), and lambdas are called only through `callAndPop`/`asyncLoop`.

### 2.2 Class layout (D2)

- `Stream<T>` stays an interface (users declare `Stream<String> s`). To avoid listing the signatures twice, the
  declaration array is built once (function `streamDeclarations(implementation)`) and used by both
  `StreamInterface` and `SystemStreamClass`. Static methods (`Stream.of`, `iterate`, `generate`, `concat`, `empty`,
  `ofNullable`, `builder`) are declared on the interface and must be `native` (see CLAUDE.md, interfaces).
- `IntStream`, `LongStream`, `DoubleStream`: stay `final class` with private constructor like `IntStream` is now
  (user code can't tell). One TypeScript base `PrimitiveStreamClass<number>` holds the logic; the three subclasses
  only produce declarations from a template (`int`/`long`/`double`, `Int`/`Long`/`Double`) and differ in `sum`
  (int wraps with `| 0`; long is exact up to 2^53 like everywhere in this IDE; double plain), `average`, boxing
  wrapper class and the optional/statistics class.
- `Collector<T, A, R>`: interface in the library (needed as parameter type of `collect`), implemented by one
  TypeScript class `SystemCollector`:

```ts
interface CollectorSpec<T, A, R> {
    begin(t: Thread, cb: (acc: A) => void): void;                       // supplier
    accumulate(t: Thread, acc: A, element: T, cb: (acc: A) => void): void; // returns the (possibly new) accumulator,
                                                                         // so immutable accumulators work (counting, summing)
    finish(t: Thread, acc: A, cb: (result: R) => void): void;          // finisher
}
```

  `Collector.of(supplier, accumulator, combiner, finisher, ...characteristics)` builds a `SystemCollector` from user
  lambdas (combiner is never called: sequential only). A user class implementing `Collector` is supported by
  adapting `supplier()/accumulator()/finisher()` the same way (`Collector.Characteristics` enum with 3 constants).
- `Collectors` is a final class with only static `native` factories that build `SystemCollector`s. Downstream
  collectors (`groupingBy(f, downstream)`, `mapping`, `filtering`, `collectingAndThen`, `teeing`) compose specs: the
  group's accumulator is the downstream's accumulator, finished once at the end (`finish` for each map value).

### 2.3 Generic signatures and type inference (D3)

The signatures are Java's, because the existing overload resolution and inference (`InferenceContext`,
`PendingArgument`) are built for them:

```java
<R, A> R collect(Collector<? super T, A, R> collector)
static <T> Collector<T, ?, List<T>> toList()
static <T, K> Collector<T, ?, Map<K, List<T>>> groupingBy(Function<? super T, ? extends K> classifier)
static <T, K, A, D> Collector<T, ?, Map<K, D>> groupingBy(Function<? super T, ? extends K> classifier, Collector<? super T, A, D> downstream)
```

`Collectors.groupingBy(Person::city, Collectors.counting())` is a generic call as argument of a generic call whose
lambda or method reference parameter types come from the outer `T`. This is the part with the highest risk for the
compiler (not for the runtime). Therefore **phase 0 is a spike** (section 3): declare 4 of the signatures
(`toList`, `joining`, `groupingBy` 1 and 2 args, `counting`) and check that the typical expressions of section 6
infer correctly, before the rest is written. If a pattern doesn't infer, the fix goes into
`TermCodeGenerator`/`InferenceContext` and gets a test in `GenericsTest.java`, not a weaker library signature.

### 2.4 Results that are maps and collections

- `toList()` (collector) and `Stream.toList()` return what `ArrayList` is for the program; `Stream.toList()` is
  unmodifiable (as `List.of`: use `ImmutableCollections`), the `Collectors.toList()` result is a modifiable
  `ArrayList` (as in Java in practice).
- `toSet()` and `groupingBy`/`toMap` use `HashSetClass`/`HashMapClass`, so iteration order is the one of the IDE's
  `HashMap` (compare with the existing `HashMapTest`: if it follows Java's bucket order, tests can print maps; if
  not, tests should sort keys). `groupingBy(f, TreeMap::new, downstream)` and `toMap(..., LinkedHashMap::new)` use
  the supplier.
- `partitioningBy` returns a map with keys `false`, `true` in this order.
- `toMap` without merge function throws `IllegalStateException("Duplicate key K (attempted merging values A and
  B)")` like Java.
- `joining` accepts `CharSequence`; strings in this IDE are javascript strings or `StringClass`, so the elements go
  through `javaToString`.

### 2.5 Deviations to document (and put into the comments `JRC.*`)

- `parallel()`, `parallelStream()`, `unordered()`, `onClose()`, `close()`: accepted, sequential, no effect. A
  combiner passed to `collect`/`reduce` is never called.
- Streams copy their source at creation; no `ConcurrentModificationException`.
- `Stream.toArray()` returns `Object[]` as in Java; `toArray(String[]::new)` needs `IntFunction<A[]>` and works
  through the existing array creation of method references (check in phase 0, `String[]::new`).
- `long` sums are exact up to 2^53 only (global limitation, see CLAUDE.md).
- `Spliterator`, `StreamSupport`, `Collectors.groupingByConcurrent`, `BaseStream` are not provided.

## 3. Work plan

**Phase 0 - spike for inference (small, do first).** Declare `Collector`, `Collectors.toList/joining/counting/
groupingBy(1,2)` and `Stream.collect` with a trivial implementation on top of the current `SystemStreamClass`, then
compile the examples of section 6 in a temporary test. Result: list of expressions that don't infer; fix them in the
compiler or adjust the plan. Nothing of phase 0 is thrown away.

**Phase 1 - functional interfaces and Optional** (needed by everything else).
- New in `functional/MoreFunctionalInterfaces.ts` (same pattern as the existing ones; `JRC` comments de/en):
  `LongFunction`, `ToLongFunction`, `ToIntBiFunction`/`ToDoubleBiFunction`/`ToLongBiFunction` (low priority),
  `DoubleFunction`, `LongPredicate`, `DoublePredicate`, `LongUnaryOperator`, `DoubleUnaryOperator`,
  `LongBinaryOperator`, `DoubleBinaryOperator`, `IntToLongFunction`, `IntToDoubleFunction`, `LongToIntFunction`,
  `DoubleToIntFunction`, ..., `LongConsumer`, `DoubleConsumer`, `ObjIntConsumer`, `IntSupplier`, `LongSupplier`,
  `DoubleSupplier`, `BooleanSupplier`. Generate the declarations from a table: all are one-method interfaces.
- `BinaryOperator.minBy/maxBy`, `UnaryOperator.identity()` (Java has it as static on `UnaryOperator`).
- `Optional`: add `get`, `isPresent`, `orElseGet`, `orElseThrow()`, `orElseThrow(Supplier<? extends X>)`,
  `ofNullable`, `filter`, `ifPresentOrElse`, `or`, `stream`, `hashCode`; widen `map`/`flatMap` to the Java
  wildcard signatures. `get()`/`orElseThrow()` on an empty Optional throw `NoSuchElementException("No value
  present")`. Test file: extend `OptionalClassTest.java`.
- `OptionalInt`, `OptionalLong`, `OptionalDouble` (`getAsInt`, `isPresent`, `isEmpty`, `orElse`, `orElseGet`,
  `orElseThrow`, `ifPresent`, `ifPresentOrElse`, `of`, `empty`, `toString` as `OptionalInt[5]`/`OptionalInt.empty`).
- `IntSummaryStatistics`, `LongSummaryStatistics`, `DoubleSummaryStatistics` (`accept`, `getCount`, `getSum`,
  `getMin`, `getMax`, `getAverage`, `toString` in Java's format; min/max of an empty one are
  `Integer.MAX_VALUE`/`MIN_VALUE` resp. `Infinity`).

**Phase 2 - pipeline core and `Stream<T>`** (`collections/stream/`).
- `StreamPipeline.ts` (stages, 2.1), `SystemStreamClass.ts` rewritten on top of it, shared declaration builder.
- Intermediate: `filter`, `map`, `mapToInt`, `mapToLong`, `mapToDouble`, `flatMap`, `distinct`, `sorted()`,
  `sorted(Comparator)`, `peek`, `limit`, `skip`, `takeWhile`, `dropWhile`, `boxed` (primitive streams), `parallel`,
  `sequential`, `unordered`, `onClose`, `mapMulti` (low priority).
- Terminal: `forEach`, `forEachOrdered`, `toList()`, `toArray()`, `toArray(IntFunction<A[]>)`, `reduce` (3 forms),
  `collect(Collector)`, `collect(supplier, accumulator, combiner)`, `min`, `max`, `count`, `anyMatch`, `allMatch`,
  `noneMatch`, `findFirst`, `findAny`, `iterator()`, `close()`.
- Static: `Stream.of(T...)` (also single value), `empty`, `ofNullable`, `iterate(seed, f)`, `iterate(seed, hasNext,
  next)`, `generate`, `concat`, `builder()` (`Stream.Builder<T>`: `add`, `accept`, `build`; low priority).
- `Stream.of` and varargs: check `Stream.of(array)` vs `Stream.of(1, 2, 3)` overload resolution (phases strict/loose/
  variable arity, CLAUDE.md) in tests.

**Phase 3 - primitive streams.**
- `IntStream` (rewritten on the base): everything it has now plus `average`, `min`, `max`, `summaryStatistics`,
  `asLongStream`, `asDoubleStream`, `mapToLong`, `mapToDouble`, `flatMap`, `peek`, `takeWhile`, `dropWhile`,
  `iterate` (2 and 3 args), `generate`, `concat`, `empty`, `reduce(op)` returning `OptionalInt`, `findFirst`,
  `findAny`, `collect(3 args)`, `parallel`/`sequential`, `iterator`.
- `LongStream`, `DoubleStream`: the same with their types (`DoubleStream.sum` uses Kahan-compensated summation in
  Java; use plain summation first and compare printed results of `average` in tests, then switch to Kahan if
  results differ in the last digit).
- Sources: `Arrays.stream(int[])` exists; add `Arrays.stream(double[])`, `Arrays.stream(long[])`, and
  `Arrays.stream(a, from, to)` variants; `Arrays.asList(...).stream()` already works via `Collection`.
- Lower priority sources: `String.lines()`, `Random.ints(n, lo, hi)`/`doubles()`, `Pattern.splitAsStream`,
  `Stream<String>` from `BufferedReader.lines()` (when/if `BufferedReader` exists), `Map.entrySet().stream()`
  (works), `Character` streams are `chars()` only.

**Phase 4 - Collectors** (`collections/stream/CollectorsClass.ts`). In priority order:
1. `toList`, `toSet`, `joining` (0, 1, 3 args), `counting`, `groupingBy` (1, 2, 3 args), `partitioningBy` (1, 2
   args), `toMap` (2, 3, 4 args), `summingInt/Long/Double`, `averagingInt/Long/Double`, `mapping`.
2. `minBy`, `maxBy`, `reducing` (1, 2, 3 args), `toCollection`, `collectingAndThen`, `filtering`, `flatMapping`,
   `toUnmodifiableList/Set/Map`, `summarizingInt/Long/Double`.
3. `teeing`, `Collector.of`, `Collector.Characteristics`, user-implemented `Collector`.

**Phase 5 - IDE integration.**
- `JavaRuntimeLibraryComments.ts`: `JRC` entries in de and en for every new class and method (the existing
  `streamFilterComment` etc. are reused).
- Code completion/hover: nothing special; make sure `Collectors.` offers the factories and that the type hints of
  chained calls (`.stream().map(...).` -> `Stream<R>`) work after inference (test with `complete(...)` from
  `CompletionTestHarness`).
- Debugger: values of `Stream` objects show as `java.util.stream.SystemStream` without content; give pipeline
  stages a readable `toString` ("Stream pipeline") so the object view isn't confusing. Don't evaluate stages for
  the debugger (it would run lambdas).
- Documentation page for the library (where `Optional`/`List` are described for users) gets a "Streams" section
  with the deviations of 2.5.

## 4. Files

New: `runtime/system/collections/stream/StreamPipeline.ts`, `PrimitiveStreamClass.ts`, `CollectorsClass.ts`,
`CollectorInterface.ts` (+ `Collector.Characteristics`), `runtime/system/javalang/OptionalPrimitives.ts`
(`OptionalInt/Long/Double`), `runtime/system/javalang/SummaryStatistics.ts`.
Changed: `StreamInterface.ts`, `SystemStreamClass.ts`, `IntStreamClass.ts` (moved onto the base), `OptionalClass.ts`,
`functional/MoreFunctionalInterfaces.ts`, `ArraysClass.ts` (more `stream` overloads), `ObjectClassStringClass.ts`
(`String.lines()`), `SystemModule.ts` (registration, packages `java.util.stream`, `java.util.function`),
`JavaRuntimeLibraryComments.ts`.
Collections that create streams (`ArrayListClass`, `HashSetClass`, `LinkedListClass`, `PriorityQueueClass`,
`CopyOnWriteArrayListClass`) only change the constructor call. Verify that `ImmutableCollections` (`List.of`,
`Set.of`) and `Map.values()/keySet()/entrySet()` collections also have `stream()` (all inherit
`CollectionInterface.stream()` in the declarations, but the implementation must exist: add a test per source).

## 5. Tests

New files in `src/test/java/` (blocks `/**::`, see CLAUDE.md; both step modes run automatically):
- `StreamTest.java`: laziness (`peek` order, `limit` on `iterate`/`generate`, `findFirst` short-circuit), every
  intermediate and terminal operation, single-use `IllegalStateException`, `null` elements, exceptions thrown inside
  lambdas (stack trace and operand stack stay balanced), user classes with `equals/hashCode` in `distinct`.
- `PrimitiveStreamTest.java`: Int/Long/Double, `average` of empty (`OptionalDouble.empty`), `summaryStatistics`
  `toString`, `IntStream.sum` overflow wraps, `boxed`, `mapToObj`, conversions.
- `CollectorsTest.java`: each collector with a downstream, nested `groupingBy`, `partitioningBy` key order, `toMap`
  duplicate key message, `joining` of an empty stream, `teeing`, user `Collector.of`.
- `OptionalClassTest.java`: the new methods.
- `StreamInferenceTest.java`: the inference examples of section 6 (compile only plus a result check). Compile
  errors expected: wrong collector element type (`Collectors.summingInt(String::length)` applied to a
  `Stream<Integer>`) gives a type error with a useful message, not an internal exception.
- `src/test/JavaCompletionItemProvider.test.ts`: completion after `Collectors.` and after `.stream().`.
- Output of maps in tests: only print sorted or `TreeMap` results unless the `HashMap` order is confirmed equal to
  Java's.

## 6. Acceptance examples (must compile and give Java's output)

```java
record Person(String name, String city, int age) {}
List<Person> ps = List.of(new Person("Ann", "Berlin", 31), new Person("Bob", "Bonn", 17), new Person("Cem", "Berlin", 45));

ps.stream().filter(p -> p.age() >= 18).map(Person::name).sorted(Comparator.reverseOrder()).toList();
ps.stream().collect(Collectors.groupingBy(Person::city, TreeMap::new, Collectors.mapping(Person::name, Collectors.toList())));
ps.stream().collect(Collectors.partitioningBy(p -> p.age() >= 18, Collectors.counting()));
ps.stream().collect(Collectors.toMap(Person::name, Person::age));
ps.stream().mapToInt(Person::age).summaryStatistics();
ps.stream().max(Comparator.comparingInt(Person::age)).map(Person::name).orElse("-");
ps.stream().map(Person::city).distinct().collect(Collectors.joining(", ", "[", "]"));
ps.stream().collect(Collectors.averagingInt(Person::age));
IntStream.rangeClosed(1, 5).mapToObj(i -> "x" + i).collect(Collectors.toList());
Stream.iterate(1, x -> x * 2).limit(10).reduce(0, Integer::sum);
Arrays.stream(new double[]{1.5, 2.5}).map(d -> d * 2).sum();
Stream.of("b", "a", "c").sorted().findFirst().get();
"hello".chars().filter(Character::isLetter).count();
```

## 7. Risks and open questions

1. **Inference of nested generic collector calls** (2.3): biggest risk; phase 0 decides the effort.
2. **Stack depth and speed:** each element passes through several `callback` closures. `asyncLoop` prevents deep
   recursion for synchronous lambdas; check with a 1,000,000-element `IntStream.range(...).filter(...).sum()` that
   it neither overflows the stack nor is much slower than today's eager `IntStream` (`npm run benchmark` has a
   baseline file; add a stream case there). If too slow, add a fast path: when all stages up to the terminal
   operation are stateless and only library-side (no user lambdas, e.g. `range(...).sum()`), run on arrays.
3. **Step fusion:** library methods that call java must be `java:` methods with the java calling convention and end
   with a `CALL_STEP` (CLAUDE.md, rules for library methods). Streams are exactly such methods, so write the first
   operation completely and run it through the harness before writing the others.
4. **`HashMap` iteration order** versus Java (affects every printed `groupingBy` result): check before phase 4.
5. **Sealed/local classes** are unrelated, but students often declare a helper `record` inside `main` for stream
   examples (`localRecordNotSupported`); mention in the user documentation that it must be declared outside.

## 8. Implementation status (2026-12-23)

Implemented as planned (phases 0 to 5), tests: `StreamTest.java`, `PrimitiveStreamTest.java`, `CollectorsTest.java`,
`StreamInferenceTest.java`, `OptionalClassTest.java`, new blocks in `GenericsTest.java`, completion tests
("streams and collectors"), benchmark programs `intStream` and `streams`.

- Phase 0 found four compiler gaps, fixed in `InferenceContext`/`TermCodeGenerator` (see CLAUDE.md, generics):
  wildcard capture of `Collector<T, ?, R>` arguments, target types of pending arguments with unbound type
  parameters, order of pending arguments and lambdas, bound of a returned type parameter as target type of a lambda
  (`TreeMap::new` for `Supplier<M>`). Also: an unbound method reference whose receiver can't be cast to its class
  (`String::length` for `ToIntFunction<Integer>`) is now the compile error `methodReferenceReceiverDoesNotFit`
  instead of a ClassCastException at runtime.
- Speed: `IntStream.range(0, 1000000).filter(...).map(...).sum()` takes as long as with the former eager arrays (after
  replacing `asyncLoop` in the per-element paths by `PullLoop`).
- Further deviations/limitations: `joining` accepts `String` elements only (there is no `CharSequence`); iteration
  order of the maps of `groupingBy`/`toMap`/`toSet` is insertion order (IDE's `HashMap`); `iterator()` of primitive
  streams is an `Iterator<Integer>` etc. (no `PrimitiveIterator`); `Optional.toString()` now prints java's
  `Optional[x]`/`Optional.empty` (before: `Just x`/`Nothing`); a user class implementing `Stream` must implement all its methods (as in java; the test of issue #126 in
  `GenericsTest.java` no longer implements `Stream`).
- Added along the way: `Character.isLetter(int)` etc. (code point versions), `String.lines()`,
  `Pattern.splitAsStream`, `Random.ints/longs/doubles` (all overloads; sized streams know their size, no seed),
  `Collection.parallelStream()`, `UnaryOperator.identity()`, `BinaryOperator.minBy/maxBy`,
  `Arrays.stream` for `long[]`, `double[]` and ranges.
- Not done: a user documentation page (there is none in this repository; the deviations are in the `JRC` comments),
  a special debugger view of streams (they show as objects; `toString()` gives "... pipeline").

