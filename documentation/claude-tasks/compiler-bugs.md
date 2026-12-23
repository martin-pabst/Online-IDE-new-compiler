# Bugs in the Java compiler, its type system and its runtime classes

Analysis of 2026-12-22. Method: about 250 small Java programs were compiled and run by the IDE's compiler and
interpreter (`JavaCompiler` + `Interpreter`, like `JavaTestHarness`) and by JDK 25 (compact source files), and the
outputs, exceptions and compile errors were compared. Every finding below was reproduced this way unless it is
marked as found by reading the code. The snippets are top level statements (main program) plus classes, as in
`src/test/java/*.java`.

Severity: **high** = wrong results or crashes in code that students write all the time, **medium** = wrong
results in less common code, **low** = deviations from Java that are less likely to matter.

Sections 1-6 are bugs. Section 7 lists checks that javac does and the IDE doesn't. Section 8 lists Java features
that are not supported and API that is missing. Neither of those is a bug, but they explain many compile errors
students will see.

---

## 1. Runtime library: output and strings

### 1.1 `System.out.println(double)` prints `100` instead of `100.0` (high)

**Fixed 2026-12-22:** `print`/`println` format `double`/`float` with `doubleToString`/`floatToString`, have
overloads for `long`, `float` and `char[]` (`null` array: NullPointerException) and print `null` for a `String` that
is `null`; `println()` has a method of its own. (`println(integerVariable)` with `null` still throws, see 3.1.)

```java
System.out.println(100.0);          // IDE: 100        Java: 100.0
System.out.println(1.0 / 3 * 3);    // IDE: 1          Java: 1.0
System.out.println(1e7);            // IDE: 10000000   Java: 1.0E7
System.out.println(-0.0);           // IDE: 0          Java: -0.0
System.out.println(Double.MAX_VALUE); // IDE: 1.7976931348623157e+308   Java: 1.7976931348623157E308
```

`PrintStreamClass._mn$print$void$double` / `_mn$println$void$double`
([SystemClass.ts:42-46, 74-82](../../src/compiler/java/runtime/system/javalang/SystemClass.ts#L42-L82)) use
`n + ""`. They have to use `doubleToString` from `JavaNumberToString.ts`. String concatenation (`"" + d`),
`String.valueOf(double)` and the collections' `toString` already format correctly, so only `print`/`println`
are affected, but every program that prints a computed `double` directly is.

The same declarations have more problems:
- No `float` overload: `System.out.println(1.1f)` prints `1.100000023841858` (Java: `1.1`),
  `(float) 0.1` prints `0.10000000149011612`. Needs `print(float)`/`println(float)` with `floatToString`.
- No `long` overload: a `long` goes to `println(double)` (fine as long as `n + ""` is used for it, but
  `println(double)` must not format longs as doubles once 1.1 is fixed: add `print(long)`/`println(long)`).
- No `char[]` overload: `System.out.println(new char[]{'h','i'})` prints `["h", "i"]` (Java: `hi`).
- `println((String) null)` prints an empty line, `print((String) null)` prints nothing (Java: `null`).
  `_mn$print$void$string/int/double/boolean` return early on `null` without calling `callback`
  (lines 36-50): harmless when generated code calls them (no callback), but it would stop a thread if a
  library method called them with a callback.

### 1.2 `String.replace` replaces only the first occurrence (high)

**Fixed 2026-12-22:** the templates of both string classes call `StringMethods` (`runtime/system/javalang/StringMethods.ts`,
reached via `StringClass.methods`): `replace` replaces every occurrence literally, `replaceAll`/`replaceFirst`
interpret the replacement as java does (`$n`, `${name}`, `\` escapes; IllegalArgumentException/IndexOutOfBoundsException
for invalid references).

```java
System.out.println("banana".replace('a', 'o'));   // IDE: bonana    Java: bonono
System.out.println("a.b.c".replace(".", "/"));    // IDE: a/b.c     Java: a/b/c
System.out.println("Hello".replace("o", "$&"));   // IDE: Hello     Java: Hell$&
```

Template `§1.value.replace(§2, §3)` ([ObjectClassStringClass.ts:139](../../src/compiler/java/runtime/system/javalang/ObjectClassStringClass.ts#L139),
[PrimitiveStringClass.ts:34](../../src/compiler/java/runtime/system/javalang/PrimitiveStringClass.ts#L34)):
JavaScript's `replace` with a string pattern replaces the first match only and interprets `$&`, `$1`, ... in the
replacement. Use `replaceAll(target, () => replacement)` (a replacement function avoids the `$` patterns).

`replaceAll`/`replaceFirst` pass the Java replacement string to JavaScript unchanged: `\$` (Java's escape for a
literal `$`) is not understood by JavaScript (found by reading the code).

### 1.3 `"literal".equals(objectOrNull)` crashes with an internal error (high)

**Fixed 2026-12-22:** `searchMethod` offers only the methods declared in `PrimitiveStringClass` for primitive strings
and doesn't apply the lenient conversion Object -> string to their `String` parameters, so `"x".equals(object)`,
`"x".getClass()`, ... are called on the boxed value (`searchMethodOfReceiver`).

```java
Object o = "quit";
System.out.println("quit".equals(o));     // IDE: Interner Fehler: TypeError: ("quit" ?? __t.NPE(...))._mj$equals$boolean$Object is not a function
System.out.println("x".equals(null));     // same crash
String n = null; "x".equals(n);           // works (argument type String)
```

Probably: the primitive type `string` (`PrimitiveStringClass`, declared `class string extends Object`) inherits
`Object.equals(Object)`. For an argument of type `Object` or `null`, `searchMethod` prefers it to `equals(string)`
(cost 2 for "to Object" vs. 3 for "to String", see 3.1) and calls this `java:` method on the unboxed JavaScript
string. The fallback in `TermCodeGenerator.searchMethodOfReceiver` (box the receiver, call `String`'s method) is
never reached because a method was found. The same probably holds for every other inherited `Object` method
called on a primitive string (`getClass()`, `wait()`, ...).

### 1.4 Templates are inserted without parentheses (high)

**Fixed 2026-12-22:** `TermCodeGenerator.methodTemplate` parenthesizes the result of every template of a non-void
method and every argument that isn't simple. `Boolean.parseBoolean`/`getBoolean` compared the `String` object with
`"true"` and were always false; they now compare its value, ignoring case.

```java
String[] arr = {"a"};
System.out.println("r=" + arr[0].equals("a"));          // IDE: "" (empty line)  Java: r=true
String s = "Hello";
System.out.println("" + s.equalsIgnoreCase("HELLO"));   // IDE: internal error "text.startsWith is not a function"
```

`TermCodeGenerator.invokeMethodOnReceiver` ([TermCodeGenerator.ts:1814-1824](../../src/compiler/java/codegenerator/TermCodeGenerator.ts#L1814-L1824))
splices `method.template` into the surrounding JavaScript expression without parentheses. Templates whose top
level operator binds weaker than the surrounding operator therefore change their meaning:
`"r=" + §1 == §2` is `("r=" + §1) == §2`, a boolean, which `println(String)` can't handle.
Affected templates (found with a grep for top level operators):
- `String.equals(string)`: `§1 == §2` ([PrimitiveStringClass.ts:22](../../src/compiler/java/runtime/system/javalang/PrimitiveStringClass.ts#L22)), used for strings in fields, array elements and literals.
- `equalsIgnoreCase`: `§1.value.toLocaleUpperCase() == §2.toLocaleUpperCase()` (ObjectClassStringClass.ts:128, PrimitiveStringClass.ts:23).
- `Boolean.parseBoolean`, `Boolean.getBoolean`: `§1 == "true"` (BooleanClass.ts).
- `LocalDateTime.getMonth()`: `§1.date.getMonth() + 1` (`2 * d.getMonth()` computes `2 * month0 + 1`).

Best fix: wrap the result of every template in parentheses in `invokeMethodOnReceiver` (and for static
methods in the `apply` call above it), instead of relying on each template.

### 1.5 Other String bugs (medium)

**Fixed 2026-12-22:** `substring` and `charAt` of primitive strings check their indices (new class
`StringIndexOutOfBoundsException`; a constant folding function that throws isn't folded, so `"abc".substring(4)`
throws at runtime), `split` as in java (also no captured groups in the result), `equalsIgnoreCase(null)` is false,
`contains(null)`/`concat(null)` throw a NullPointerException, `s += x` with `s == null` gives `"null" + x`,
`toCharArray`/`hashCode` work on UTF-16 units.

```java
"abc".substring(2, 1);     // IDE: ""     Java: StringIndexOutOfBoundsException
"abc".substring(4);        // IDE: ""     Java: StringIndexOutOfBoundsException
"abc".substring(-1, 2);    // IDE: "ab"   Java: StringIndexOutOfBoundsException
"a,b,,c,".split(",").length          // IDE: 5   Java: 4 (trailing empty strings are removed)
"a".equalsIgnoreCase(null)           // IDE: internal error (TypeError)   Java: false
"abc".contains(null), "abc".concat(null)   // IDE: no exception   Java: NullPointerException
String t = null; t += "a";           // IDE: NullPointerException   Java: "nulla"   (t = t + "a" works)
```

- `substring` uses JavaScript's `substring`, which swaps and clamps its arguments (lines 136-137 and
  PrimitiveStringClass.ts:31-32). Needs bounds checks like `charAt`.
- `split` ([ObjectClassStringClass.ts:198](../../src/compiler/java/runtime/system/javalang/ObjectClassStringClass.ts#L198))
  is JavaScript's `split`: trailing empty strings have to be removed.
- `s += x` for a local `String` variable holding `null` throws, `s = s + x` doesn't (cause not analyzed; the
  compound assignment of `String` seems to access the old value as object).
- `toCharArray()` and `hashCode()` use `Array.from(value)`, which splits into code points, `length()`/`charAt()`
  count UTF-16 units: for characters outside the BMP (emoji) they disagree with each other and with Java (found
  by reading the code).

---

## 2. Runtime library: collections, exceptions, wrappers

### 2.1 `HashMap` and `HashSet` ignore `equals`/`hashCode` of user classes (high)

```java
class P { int x, y; P(int x, int y) {...}
  public boolean equals(Object o) {...} public int hashCode() { return 31 * x + y; } }
Set<P> set = new HashSet<>(); set.add(new P(1, 2)); set.add(new P(1, 2));
System.out.println(set.size());                       // IDE: 2   Java: 1
Map<P, String> map = new HashMap<>(); map.put(new P(1, 2), "a");
System.out.println(map.get(new P(1, 2)));             // IDE: null   Java: a
```

`HashMapClass` and `HashSetClass` use `key.__internalHashCode()` as key of a JavaScript `Map`. For `String`,
wrappers, `Character`, `Boolean` this is the value, for every other object it is the object itself
([ObjectClassStringClass.ts:97](../../src/compiler/java/runtime/system/javalang/ObjectClassStringClass.ts#L97)).
User defined `equals`/`hashCode` are never called. (`ArrayList.contains/indexOf/remove` do call `equals`.)
Also, `Object` doesn't declare `hashCode()` at all, so `obj.hashCode()` only compiles for classes that declare it.
A fix needs buckets by `hashCode()` and comparison with `equals()`, both with the java calling convention.

**Fixed 2026-12-23:** `Object.hashCode()` exists (identity hash code, `identityHashCode`, assigned lazily). `HashMap.get/put/
containsKey/remove` and `HashSet.add/contains/remove/addAll/removeAll` use the java calling convention. Keys of classes
which don't override `hashCode()` (and `String`, wrappers, ...) still go straight to the JavaScript `Map` via
`__internalHashCode()` without any call (`hasUserDefinedHash` in `collections/HashIndex.ts`). Keys with an overridden
`hashCode()` are stored in the JS map under the first inserted key object, `HashIndex` holds buckets
`hashCode -> key objects` and finds the equal stored key with `equals()` (removals through views are cleaned lazily).
`Set.of`, `Set.copyOf` and `Map.of` use the java calling convention as well (static `java` methods of the interfaces, named
exactly like their internal names; `ImmutableCollections.of/copyOf` take the thread and a callback). Only the internal
synchronous `_put`/`_add` (for keys without user defined `hashCode()`) compare by identity.

### 2.2 `HashMap.put`, `remove`, `containsValue`, `keySet` (high)

**Fixed 2026-12-22:** all points below; `keySet()` is a view (`KeySetView` in `HashMapClass.ts`: removing removes
from the map, adding throws UnsupportedOperationException).

```java
Map<String, Integer> m = new HashMap<>(); m.put("one", 1);
System.out.println(m.put("one", 11));      // IDE: NullPointerException   Java: 1
System.out.println(m.containsValue(11));   // IDE: false                  Java: true
System.out.println(m.remove("one"));       // IDE: NullPointerException   Java: 11
Map<String, String> ms = new HashMap<>(); ms.put("a", "x");
System.out.println("" + ms.put("a", "y")); // IDE: undefined              Java: x
```

In [HashMapClass.ts](../../src/compiler/java/runtime/system/collections/HashMapClass.ts):
- `_put` (line 96) returns the internal record `{k, v}` instead of `oldValue.v` (and `undefined` instead of
  `null` for a new key; for the `null` key `this.map.get(null) || null` also returns the record).
- `_containsValue` (line 76) compares with `==`: two `Integer`/`String` objects with the same value are different
  objects. Must use `equals`.
- `_mj$remove$V$K` (line 185): if the key exists, it pushes the value and calls `callback`, then falls through,
  pushes `null` and calls `callback` a second time. For the key `null` it deletes `map.delete(hashCode)` with
  `hashCode` undefined; `_mj$remove$boolean$K$V` has the same `null` key problem.
- `_mj$keySet$Set$` (line 144): `if (callback) callback;` never calls the callback.
- `_get` (line 87) returns `?.v || null`, i.e. `null` for every falsy value (harmless as long as values are
  always objects).
- `keySet()` returns a copy: `m.keySet().remove(k)` doesn't change the map (Java: view).

The NullPointerExceptions in the snippet come from 3.1: `println(Integer)` chooses `println(int)`.

### 2.3 `IllegalStateException` is not a `RuntimeException` (high)

**Fixed 2026-12-22** (also the TypeScript base class of `NoSuchElementException`).

```java
try { throw new IllegalStateException(); } catch (RuntimeException e) { System.out.println("caught"); }
// IDE: uncaught IllegalStateException
```

[IllegalStateException.ts:7,12](../../src/compiler/java/runtime/system/javalang/IllegalStateException.ts#L7-L12):
`class IllegalStateException extends Exception` (and `extends ExceptionClass` in TypeScript). Must extend
`RuntimeException`. Consequence: `RuntimeException[] a = { new IllegalStateException() }` doesn't compile either.

### 2.4 Wrong exception classes and missing exceptions in collections (medium)

**Fixed 2026-12-22:** NoSuchElementException as in java; `Stack.search` returns the distance from the top (with
`equals`); iterators of `ArrayList`, `LinkedList`, `PriorityQueue` (`collections/ListIterator.ts`) and `HashSet`
throw NoSuchElementException after the last element. ConcurrentModificationException: enhanced for loops over
collections whose runtime class has the static property `CHECK_CONCURRENT_MODIFICATION` (`ArrayList`, `Vector`,
`Stack`, `LinkedList`, `PriorityQueue`) and these iterators throw it when the number of elements has changed, unless
the next index is the new size (as in java); `HashSet` (and `keySet()`) iterators when the size has changed. A
change which keeps the size (remove and add in the same iteration) isn't detected. `CopyOnWriteArrayList` iterates
over a copy, as in java. Found on the way: `LinkedList.push/pop` worked at the end of the list (java: at the
beginning, so `peek()` returned the wrong element).

```java
new LinkedList<Integer>().removeFirst();   // IDE: RuntimeException   Java: NoSuchElementException
                                           // also remove(), pop(), removeLast()
new ArrayList<Integer>().iterator().next(); // IDE: returns undefined  Java: NoSuchElementException
Stack<Integer> s = ...; s.push(1); s.push(2); s.push(3);
s.search(1)                                 // IDE: 0   Java: 3   (s.search(3): IDE 2, Java 1)
```

- [LinkedListClass.ts:86,199,206,234](../../src/compiler/java/runtime/system/collections/LinkedListClass.ts#L86)
  throw `RuntimeExceptionClass`, should be `NoSuchElementException`.
- The iterators of `ArrayList`, `HashSet`, `LinkedList`, `PriorityQueue` (`_mj$next$E$`) return the last element
  again (or `undefined`) after the end instead of throwing `NoSuchElementException`.
- `Stack.search` is declared with `_mj$indexOf$int$E` ([StackClass.ts:16](../../src/compiler/java/runtime/system/collections/StackClass.ts#L16)):
  Java returns the 1-based distance from the top, -1 if absent.
- No `ConcurrentModificationException` when a list or map is changed inside a for-each loop over it; the loop
  silently skips or visits elements.

### 2.5 `Math.floor`, `Math.ceil`, `Math.signum` return `int` (high)

```java
System.out.println("" + Math.floor(5.0) / 2);   // IDE: 2      Java: 2.5
System.out.println("" + Math.signum(0.5) / 2);  // IDE: 0      Java: 0.5
System.out.println("" + Math.floor(-0.5));      // IDE: -1     Java: -1.0
```

[MathClass.ts:26-28](../../src/compiler/java/runtime/system/javalang/MathClass.ts#L26-L28) declare
`public static int floor(double)`, `ceil`, `signum`. Java returns `double`, so integer division happens where
Java divides doubles, and `int x = Math.floor(d)` compiles although Java requires a cast (students then get
errors when they move to a real JDK). `Math.round(double)` returns `int` instead of `long` (less harmful).
`Math.floor(1e10)` yields an "int" outside the int range.

`Math.abs(int)` uses `Math.abs(§1)` without `| 0`: `Math.abs(Integer.MIN_VALUE)` is `2147483648`
(Java: `-2147483648`), an int value outside the int range (low).

### 2.6 Enums (medium)

**Fixed 2026-12-22:** `switch` on `null` throws a NullPointerException, `valueOf` throws IllegalArgumentException
(NullPointerException for `null`) and only finds constants (`EnumClass.valueOfName`), every enum type implements
`Comparable<E>` with `compareTo` (`JavaEnum.addCompareToMethod`, `EnumClass._compareTo`), so `Collections.sort` works
for lists of enum values. (`values()` without qualifier inside an enum still crashes the compiler, see 3.5.)

```java
Farbe f = null; switch (f) { case ROT: break; }   // IDE: internal error (TypeError reading 'ordinal')  Java: NPE
Farbe.valueOf("PINK")                              // IDE: null   Java: IllegalArgumentException
```

- `switch` on an enum compiles to `§1.ordinal` without null check
  ([StatementCodeGenerator.ts:860](../../src/compiler/java/codegenerator/StatementCodeGenerator.ts#L860)).
- `valueOf` ([JavaEnum.ts:122-126](../../src/compiler/java/types/JavaEnum.ts#L122-L126)) returns `null` for
  unknown names and reads `klass["$f_" + name]`, so `valueOf("someStaticField")` returns the value of a static
  field of the enum that is no constant.
- `Enum` doesn't implement `Comparable`, so `Farbe.A.compareTo(Farbe.C)` doesn't compile.

### 2.7 Throwable (low)

**Fixed 2026-12-22:** `getMessage()` returns `null` if there is no message, `toString()` is `name: message` whenever
the message isn't `null` (as in java, also for `""`), `throw null` throws a NullPointerException. (`println(exception)`
already printed `java.lang.RuntimeException: m`.)

```java
System.out.println(new RuntimeException("m"));        // IDE: m      Java: java.lang.RuntimeException: m
System.out.println(new Exception().getMessage());     // IDE: ""     Java: null
RuntimeException e = null; throw e;                    // IDE: "Interner Fehler: null"   Java: NullPointerException
```

---

## 3. Compiler: method resolution, scopes, static context

### 3.1 Overload resolution doesn't follow JLS 15.12.2 (high)

**Fixed 2026-12-22:** `searchMethod` resolves in java's phases (`checkApplicability`: strict, loose, variable arity;
the kind of each argument conversion comes from `BinopCastCodeGenerator.invocationConversionKind`) and chooses the
most specific method of the first phase with applicable methods (`isMoreSpecific`, generic methods via inference;
lambda arguments are not compared). Methods which need conversions java doesn't allow (`Object` -> `int`, `char` ->
`String`, `int` -> `Double`, lenient constants) form a fourth phase, decided by the old costs. Ambiguous calls are
reported (`ambiguousMethodCall`, e.g. `System.out.println(null)` as in java; exception for existing programs: `null` for
overloaded methods of the IDE's own classes, e.g. `shape.setBorderColor(null)`, see `isToleratedNullAmbiguity`). `Assertions` got the mixed overloads of
JUnit 5 (`assertEquals(int, Integer, ...)`, `assertEquals(Integer, int, ...)`, ...), otherwise `assertEquals(5,
list.get(0), "...")` would be ambiguous. On the way: an array passed to a varargs parameter is passed as it is
(fixed arity invocation, see 3.6), and a varargs method called without arguments for its varargs parameter gets an
empty array (it got nothing before: `sum()` threw a NullPointerException).

```java
Integer x = null;
System.out.println(x);           // IDE: NullPointerException   Java: null

String over(Object o) {...}  String over(String s) {...}
over(null)                       // IDE: Object    Java: String
String f(int i) {...}  String f(Object o) {...}
f(Integer.valueOf(5))            // IDE: int       Java: Object  (phase 1: no unboxing)
String g(Integer i) {...}  String g(long l) {...}
g(5)                             // IDE: Integer   Java: long    (phase 1: widening before boxing)
String v(int... a) {...}  String v(int a, int b) {...}
v(1, 2)                          // IDE: varargs   Java: fixed arity
```

`TermCodeGenerator.searchMethod` ([TermCodeGenerator.ts:1935-2072](../../src/compiler/java/codegenerator/TermCodeGenerator.ts#L1935-L2072))
chooses the candidate with the lowest "casts needed" score (to String 3, to Object 2, boxing+widening 1.5,
every other conversion including unboxing, boxing and primitive widening 1, varargs element 0). Ties are
decided by declaration order, ambiguities are never reported. Java's rules:
1. phase 1: only subtyping and primitive widening, no boxing/unboxing, no varargs; phase 2: with boxing/unboxing;
   phase 3: varargs; the first phase with an applicable method wins;
2. among the applicable methods of that phase the most specific one is chosen (`String` is more specific than
   `Object`); if there is none, the call is ambiguous (compile error).

The most visible effect: `System.out.println(integerVariable)` throws a NullPointerException when the variable
is `null`, because `println(int)` (unboxing) wins over `println(Object)`. `println(map.get(key))` with a missing
key is a typical case.

### 3.2 Private methods are dispatched virtually (high)

**Fixed 2026-12-22:** private instance methods of compiled classes get a runtime name unique per class
(`JavaMethod.privateMethodSuffix`, e.g. `_mj$priv$void$$$private_A`), so a method with the same signature in a
subclass doesn't replace them on the prototype chain and isn't treated as override. A private method that "overrides" a
non-private base method (weaker access, an error in java, see 7) still overrides it, as before.

```java
class A { private void priv() { println("A.priv"); } void callPriv() { priv(); } }
class B extends A { private void priv() { println("B.priv"); } }
new B().callPriv();              // IDE: B.priv   Java: A.priv
```

A private method gets the same runtime name as a method with the same signature in a subclass
(`JavaMethod.getInternalName` only depends on identifier and types,
[JavaMethod.ts:182](../../src/compiler/java/types/JavaMethod.ts#L182)), so the subclass' function on the
prototype chain is called. `InheritanceChecker` ([InheritanceChecker.ts:153-170](../../src/compiler/java/TypeResolver/InheritanceChecker.ts#L153-L170))
excludes private base methods only in the branch for covariant return types; with equal internal names they are
treated as overridden. Private methods need a runtime name unique per class (or a direct call via the
declaring class' prototype), and a subclass method must not be checked as override of a private method.

### 3.3 The catch parameter is visible after the catch block (high)

**Fixed 2026-12-22:** each catch clause has a symbol table of its own.

```java
try { ... } catch (RuntimeException e) { ... }
double e = 2.5;     // IDE: "double can't be assigned to a variable of type RuntimeException"
                    // in a method: "Die Variable e wurde zweifach deklariert" plus wrong type of e
```

[StatementCodeGenerator.ts:1206-1213](../../src/compiler/java/codegenerator/StatementCodeGenerator.ts#L1206-L1213):
`this.currentSymbolTable.addSymbol(exceptionVariable)` happens before `compileBlock` calls `enterBlock()`, so the
variable is added to the enclosing scope. It has to be added inside the catch block's scope. (`e` is the
usual name for both a catch parameter and a later local variable, so this is common.)

### 3.4 Static methods may read instance fields (medium)

**Fixed 2026-12-22:** reading an instance field without object where there is no object (static methods, lambdas and
anonymous classes in them, static nested classes reading fields of the outer class) is the error
`nonStaticFieldInStaticContext` (`TermCodeGenerator.isEnclosingObjectAvailable`).

```java
class A { int v = 1; static int s() { return v; } }
A.s();    // compiles; at runtime: Interner Fehler: TypeError: Cannot read properties of undefined (reading '$f_v')
```

[TermCodeGenerator.ts:1044](../../src/compiler/java/codegenerator/TermCodeGenerator.ts#L1044) reports
non-static fields only inside static initializers, not inside static methods. (Calling an instance method from a
static method is rejected, with the generic "no suitable method" message.)

### 3.5 Compiler crash: `values()`/`valueOf()` without qualifier inside an enum (high)

**Fixed 2026-12-22:** the synthesized methods have their `classEnumInterface`.

```java
enum F { A, B, C; int count() { return values().length; } }
// JavaCompiler.compileIfDirty throws TypeError: Cannot read properties of undefined (reading 'kind')
//   at classObject (GeneratedCode.ts:24) at invokeMethod (TermCodeGenerator.ts:1751)
```

`F.values()` works. The methods synthesized in `JavaEnum.addValuesMethod`
([JavaEnum.ts:109-135](../../src/compiler/java/types/JavaEnum.ts#L109-L135)) have no `classEnumInterface`, and
`invokeMethod` (static method called via an implicit `this`) reads `method.declaration.classEnumInterface`.
An exception during compilation breaks the whole compile run, not only this program.

### 3.6 Type system rejects valid programs (medium)

**Fixed 2026-12-22:**
- Array covariance worked already except for `String[]`, which is stored as `string[]` (elements are javascript
  strings; elements of `Object[]`, `T[]`, ... are objects, i.e. `StringClass` objects for Strings). Now `String[] <: T[]`
  for every supertype `T` of `String` (`TypeRelations.stringClass`), also in inference (`T[]` with `T = String`, e.g.
  `Arrays.asList(stringArray)` is a `List<String>`). The conversion gives a view of the same array
  (`runtime/StringArrayView.ts`, a `Proxy`: reading boxes, writing unboxes, other objects throw the new
  `ArrayStoreException`); `(String[]) objects` gives the array of a view, or the array itself if it contains only
  javascript strings and `null`, otherwise a ClassCastException. Deviations: `objects == strings` is `false` (two views
  of the same array are `==`); `ArrayStoreException` is only thrown for String arrays.
- `==`/`!=` between `String` and a reference type `String` is castable to (e.g. `Object`) compares like `==` between
  Strings (`JavaThread.StringValueOrObject`).
- `?:` follows JLS 15.25 (`TermCodeGenerator.numericOrBooleanConditionalType`: `char ? char : int constant` is `char`,
  `byte`/`short` is `short`, otherwise binary numeric promotion; reference operands of different types get the lub of
  the boxed types, `true ? 1 : null` is an `Integer`). `TypeRelations.lub` takes the most specific common interface.
- `(Object[]) null` and `(Object) new ...` are parsed as casts.
- `count(null, null)` for `int count(Object... a)` already worked (fixed with 3.1).

```java
Object[] objs = new String[2];          // IDE: String[] can't be assigned to Object[]   (array covariance)
Object o = "x"; String s = "x";
System.out.println(o == s);             // IDE: operator == not defined for Object and String
int sum(int... v) {...}
sum(new int[]{4, 5});                   // IDE: no suitable method   (array passed to varargs parameter)
Object c = true ? 1 : "s";              // IDE: operand types too different (Java: lub type)
System.out.println(true ? 'x' : 0);     // IDE: 120   Java: x   (char ? char : int constant has type char)
```

- Array covariance is missing in `TypeRelations.isSubtype` (Java: `S[] <: T[]` if `S <: T` for reference types).
  (`ArrayStoreException` would then be needed, too.)
- `==`/`!=` between `Object` and `String` (and probably between `String` and any other supertype) is rejected.
- Varargs: an argument of the array type itself is not accepted (JLS 15.12.2.2/3, phase 1/2). **Fixed with 3.1**
  (as long as the array type is the parameter type itself: `String[]` for `Object...` needs array covariance).
  `count(null, null)` and the cast `(Object[]) null` don't work (the latter is a parser error).
- `?:` with operands of different reference types or `char`/int constant doesn't follow JLS 15.25.

### 3.7 Main program: `final` local variables (medium)

**Fixed 2026-12-22:** `final` variables of the main program are final fields of the main class (assigned only by their
initialization; as final fields they may be case labels). A `final` local variable of primitive type or `String` with a
constant initializer is a constant variable (`JavaLocalVariable.constantValue`): reading it gives the constant.

```java
final int K = 3;            // as statement of the main program: "Erwartet wird: Bezeichner - Gefunden wurde: final"
int f(int d) { final int K = 3; switch (d) { case K: return 1; } return 0; }
                            // "case K": "Nach case dürfen nur konstante Ausdrücke stehen"
```

A local `final` variable with constant initializer is a constant variable in Java and may be a case label.

---

## 4. Lexer: literals and escapes

### 4.1 `+`/`-` directly before a number is lexed as sign after char/string literals and `++`/`--` (high)

**Fixed 2026-12-22:** the lexer never lexes a sign as part of a number; unary minus and constant folding give the same
values (`-2147483648` is `-(2147483648) | 0`). As in java, `(Integer) -1` is no cast any more (only casts to
primitive types may be followed by unary `+`/`-`).

```java
int x = 'z'-1;          // IDE: syntax error   Java: 121
String s = "abc"+1;     // IDE: syntax error   Java: abc1
int y = i++-1;          // IDE: syntax error
int z = i--+1;          // IDE: syntax error
```

[Lexer.ts:364-366, 456-458](../../src/compiler/java/lexer/Lexer.ts#L364-L366) decide by the previous token
whether `-1` is a negative literal. The list for `+` lacks `stringLiteral`, the list for `-` lacks `charLiteral`,
both lack the postfix operators `++`/`--`. Simplest fix: never lex the sign as part of the literal; the parser's unary
minus plus constant folding gives the same value (special case: `-2147483648` and
`-9223372036854775808L`, whose positive part is out of range).

### 4.2 Integer literals (medium)

**Fixed 2026-12-22:** `Lexer.lexNumber` computes integer values with `BigInt`: hexadecimal, octal and binary literals
are two's complement values of 32/64 bits (`0xFFFFFFFF` is `-1`, `0xFFFFFFFFFFFFFFFFL` is `-1L`), larger ones and
decimal literals above 2147483647 / 2^63-1 are the error `integerLiteralTooLarge`. `2147483648` and
`9223372036854775808L` are only allowed as operand of unary minus (`Token.isMinValueMagnitude`, checked in
`TermParser`). `08`/`0b12` are the error `illegalDigitInNumberLiteral`, but `08.5`, `07.5` are decimal doubles as in
java. Underscores between digits work (`illegalUnderscoreInNumberLiteral` otherwise), as does `1.` (a double).
Further errors: missing digits (`0x`, `1e`), floating point literals that are infinite or round to 0 (`1e400`,
`1e-50f`). A `long` literal that a javascript number can't hold exactly (above 2^53) is the warning
`longLiteralNotExact`. (Still: `long` values above 2^53 are converted to strings like javascript numbers,
`-9223372036854775808L` prints as `-9223372036854776000`.)

```java
System.out.println(0xFFL);         // IDE: NaN    Java: 255
System.out.println(0b101L);        // IDE: 101    Java: 5
System.out.println(017L);          // IDE: 17     Java: 15
System.out.println(0x7FFFFFFFFFFFFFFFL); // IDE: 7
System.out.println(0xFFFFFFFF);    // IDE: 4294967295   Java: -1
System.out.println(0x80000000);    // IDE: 2147483648   Java: -2147483648
int x = 2147483648;                // IDE: compiles, x holds 2147483648   Java: "integer number too large"
int y = 08;                        // IDE: 8   Java: error (illegal digit in octal literal)
int z = 1_000_000;                 // IDE: syntax error
```

`Lexer.lexNumber` ([Lexer.ts:873-972](../../src/compiler/java/lexer/Lexer.ts#L873-L972)):
- line 971: `long` literals are parsed with `Number.parseFloat(base)`, which ignores the radix.
- hex, octal and binary `int` literals are not converted to 32 bit two's complement (`| 0`).
- no range check: decimal `int` literals above 2147483647 (except as operand of unary minus) and `long` literals
  above 2^63-1 must be errors; `long` literals above 2^53 lose precision silently (documented limitation of
  `long`, but a warning would help).
- `08`/`09` become decimal.
- underscores in literals (Java 7) are not supported.

### 4.3 Escape sequences (medium)

**Fixed 2026-12-22:** char and string literals share `Lexer.parseStringLiteralEscapeCharacter`: `\b \f \s`, octal
escapes, `\u` with any number of `u` and upper or lower case hex digits (javac translates unicode escapes before
lexing, so `"\u0022"` ends a string there; here it is an escape for `"`). Found on the way: all lexer errors ended at
line 10, column 10.

```java
char c = '\u0041';     // IDE: "Die Escape-Sequenz \u gibt es nicht"
char z = '\0';         // IDE: error      (octal escape, very common for "empty" chars)
char o = '\101';       // IDE: error
String s = "\u00C4";   // IDE: error (only lowercase hex digits are accepted)
```

- `lexCharacterConstant` ([Lexer.ts:634-660](../../src/compiler/java/lexer/Lexer.ts#L634-L660)) only knows the
  entries of `EscapeSequenceList` (`\n \r \t \" \' \\`), no `\u`.
- `parseStringLiteralEscapeCharacter` ([Lexer.ts:782-806](../../src/compiler/java/lexer/Lexer.ts#L782-L806))
  accepts `\u` with lowercase hex digits only (`"abcdef0123456789"`).
- Missing everywhere: `\b`, `\f`, `\s`, octal escapes `\0` ... `\377`.

---

## 5. Smaller deviations in arithmetic

- `Integer`/`Double` `==` compares values: `Integer a = 1000, b = 1000; a == b` is `true` (Java: `false`),
  `new String("abc") == "abc"` is `true` (Java: `false`). Possibly intended for beginners, but it hides
  the classic `==` vs. `equals` mistake (low).
- `long` is a JavaScript number (documented): `1L << 62`, `Long.MAX_VALUE`, products above 2^53 are imprecise;
  `Long.MAX_VALUE` is 2^53-1 (low, known).
- Static initializers of all classes run at program start in dependency order, not lazily on first use; cyclic
  static initialization (`A.X = B.Y + 1; B.Y = A.X + 1`) is a compile error (Java: allowed, result `2 1`) (low,
  by design according to CLAUDE.md).
- Default `toString()` of objects doesn't have the form `ClassName@hash` (low).

---

## 6. Accessibility

- `protected` members are only accessible in subclasses. In Java they are also accessible in the same package,
  and all classes of a workspace are in one package, so `a.p()` with a protected `p` must compile in any class
  (medium).
- Inner classes can't call private methods of their outer class (`helper()` inside `Inner`; private fields work),
  the outer class can't read private fields of its inner classes (already listed in `todo.md` as "existing
  problem") (medium).
  **Fixed 2026-12-22:** private members and constructors are accessible inside the whole top level class that
  encloses their declaration (JLS 6.6.1, `VisibilityTools.isPrivateMemberAccessible`, used by `searchMethod`, field
  access and code completion): inner/nested classes, lambdas and anonymous classes use private members of enclosing
  classes, enclosing classes those of their nested classes, nested classes those of their siblings. Classes of a main
  program are top level classes.

---

## 7. Missing compile errors (javac rejects, IDE accepts)

Most of them are lenient on purpose or reported as warnings; listed so that the decision is explicit.

| Code | IDE |
|---|---|
| reading a local variable that is not definitely assigned | warning only, value `0`; in the main program not even a warning |
| unreachable statement after `return`/`throw`/`while(true)` | warning only |
| local variable shadows a local variable / lambda parameter / catch parameter | warning only |
| `switch` with duplicate `case` labels | accepted |
| override with weaker access (`private void m()` overriding `public void m()`) | accepted |
| instance method overriding a static method | accepted |
| expression statements like `x + 1;` or `x > 0 ? 1 : 2;` | accepted |
| lambda reading a local variable that is not effectively final | accepted |
| `s instanceof Integer`, `(Integer) s` with `String s` | accepted, ClassCastException at runtime |
| static method reading an instance field | error since 3.4 was fixed |
| `int x = 2147483648;`, `int y = 08;` | error since 4.2 was fixed |
| `int r = Math.round(3.6);`, `int f = Math.floor(d);` | accepted (see 2.5) |

---

## 8. Not supported / missing API (no bugs, for reference)

Language features that don't compile:

- **8.1** `throws` clauses in method declarations
- **8.2** labeled statements and `break label`/`continue label`
- **8.3** `case ... ->`, switch expressions, `yield`
  **Implemented 2026-12-22** (together with 8.4): switch rules (`case 1, 2 -> expression; | block | throw`), switch
  expressions (also with statement groups and `yield`; standalone type as in JLS 15.28.1, with a target type the values
  are converted to it), `yield` as contextual keyword. Errors: mixed `:`/`->` labels, `yield` outside of a switch
  expression, `break`/`continue`/`return` leaving a switch expression, a branch of a switch expression completing
  without value, switch expressions which aren't exhaustive (default, all enum constants or an unguarded total pattern).
  Code: `StatementCodeGenerator.compileSwitch` (classic switch statements still go through
  `compileClassicSwitchStatement`). Found on the way: case labels of enums with fields compared with wrong ordinals
  (the position in `JavaEnum.fields` was used, now `JavaField.enumOrdinal`).
- **8.4** pattern matching in `switch`
  **Implemented 2026-12-22:** type patterns with optional guard (`case Circle c when c.r > 3 ->`), `case null`,
  `case null, default`, selectors of any reference type, constants and patterns mixed (`Integer` selector). Errors:
  dominated labels (also patterns after `default`), pattern types the selector can't have, falling through into a
  pattern, switch statements with patterns or `case null` which aren't exhaustive. Without `case null` a `null`
  selector throws a NullPointerException. Not supported: record patterns (no records), exhaustiveness by sealed types
  (no sealed classes), unnamed patterns `_`, primitive types in patterns. In the console of a paused program pattern
  variables are variable declarations, which aren't possible there.
  **Records and record patterns implemented 2026-12-23** (plan: [records.md](records.md)): records (also generic,
  nested, with varargs component, compact/explicit canonical and non-canonical constructors, explicit accessors,
  `equals`/`hashCode`/`toString` of `java.lang.Record`, records as `HashMap`/`HashSet` keys), record patterns in
  `instanceof` and `switch` (nested, `var`, generic records), exhaustive switches without `default` over records and
  enums (`MatchException` if a nested record pattern meets a `null` component; an exhaustive enum switch expression
  without matching label threw nothing and yielded `undefined` before), dominance of record patterns, `case`
  labels missing in enum switches named in the error message (with quickfix), `java.util.Objects`. Sealed classes and
  interfaces are still not supported: `sealed`, `non-sealed` and `permits` give the error `sealedTypesNotSupported`,
  and a switch over an interface or abstract class needs `default`. Deviations from Java:
  - a generic record pattern without type arguments (`case Box(var v)`) takes the parameterization from the matched
    type if it is the record, otherwise the raw type (simplified JLS §18.5.5);
  - an exception thrown by an explicitly declared accessor during pattern matching isn't wrapped in a `MatchException`;
  - `toString` of record components which are arrays looks like `Arrays.toString` (Java: `[I@1b6d3586`);
  - `fromJson` creates records without calling their canonical/compact constructor, so its checks don't run;
  - plain `instanceof` and its top level type patterns don't check whether a value of the left type can be of the
    right type at all (as before; `t instanceof Integer` with a class `Test` compiles), record patterns and `case`
    patterns do;
  - local records (records declared in a method body, see 8.9) are reported as `localRecordNotSupported`, local
    classes, interfaces and enums as `localClassNotSupported`.
  Found on the way: top level `final class`, `public final class` and `static class` (now the error
  `staticTopLevelType`) didn't parse in files with a main program.
- **8.5** static interface methods
  **Implemented 2026-12-22:** interfaces may declare static methods with body (also generic ones); as in java they
  aren't inherited by implementing classes (`K.f()` and `f()` inside `K` are errors) and don't count as abstract
  methods of functional interfaces. A static or default interface method without body is an error now (before it
  compiled silently).
- **8.6** `Interface.super.m()`
  **Implemented 2026-12-22:** `I.super` (`TermCodeGenerator.compileQualifiedSuper`) is `this` seen as the direct
  superinterface `I` (with the type arguments of the implements/extends clause), also inside lambda functions and in
  default methods of sub-interfaces; the call goes to the default method's code on the interface's runtime class
  (`classes["I"].prototype.m.call(this, ...)`, like `super.m()`). Errors: `I` isn't a direct superinterface,
  the method isn't a default method (abstract, static or a method of `Object`), static context. Not supported:
  `Outer.super.m()` for the base class of an enclosing class, method references `I.super::m`.
- **8.7** enum constants with class bodies
  **Implemented 2026-12-22** (together with 8.8): a body is an anonymous class nested in the enum (static context, no
  enclosing object) whose base type is the enum (`JavaClass.enumConstantIdentifier`; `JavaEnum` offers what a
  `JavaClass` needs of its base class). The static initializer of the enum creates the constant as object of the
  body's class, calls the enum's constructor and then the body's instance initializer
  (`CodeGenerator.compileEnumValueConstruction`), so the instance initializers of bodies are compiled before the
  static parts. Abstract methods of the enum (own ones or interface methods the enum doesn't implement) have to be
  implemented by the bodies of all constants (error `enumConstantMustImplementAbstractMethods`, also for constants
  without body). As in java, private members of the enum aren't inherited by the bodies. Deviation: the bodies'
  classes are named `$AnonymousInnerClass<n>` (`getClass().getName()`: `Op$$AnonymousInnerClass0`, java: `Op$1`).
  Found on the way: methods and anonymous classes inside enums had the enclosing class (not the enum) as scope;
  `enum E { ; ... }` (no constants) didn't parse.
- **8.8** `enum ... implements`
  **Implemented 2026-12-22:** `HeaderResolver.resolveEnumImplements`; the InheritanceChecker checks enums before the
  classes (`checkEnum`: default methods, runtime names of implementing methods, abstract copies of interface methods
  the enum doesn't implement). Enums are now registered as subtypes of their interfaces and of `Comparable` at runtime
  (`instanceof`, casts).
- **8.9** local classes
- **8.10** several variables in the for-init (`for (int i = 0, j = 10; ...)`) and several update expressions
  (`i++, j--`)
  **Implemented 2026-12-22:** declarations of several variables already worked; lists of statement expressions in the
  for-init (`for (i = 0, j = 10; ...)`) and in the update part are parsed (`ASTForLoopNode.firstStatements`,
  `lastStatements`).
- **8.11** `int[]::new`
  **Implemented 2026-12-22:** array constructor references of any dimension and element type (`int[][]::new`,
  `String[]::new`) are compiled like `n -> new T[n]` (`ASTMethodReferenceNode.arrayType`,
  `InnerClassCodeGenerator.compileMethodReference`); a functional interface whose method doesn't have exactly one
  parameter is the error `arrayConstructorReferenceNeedsOneParameter`.
- **8.12** `instanceof ArrayList<?>`
  **Implemented 2026-12-23** (with records): `instanceof` is an AST node of its own whose right side is parsed as a
  type or pattern (`ASTInstanceofNode`), so `o instanceof ArrayList<?>`, `o instanceof final String s` and record
  patterns parse. Types with type arguments other than `?` give `instanceofTypeNotReifiable`, unless the test is
  unconditional.

Frequently used API that is missing:

**Implemented 2026-12-22:** 8.13-8.31 except 8.29. Library methods which call java methods (compareTo, equals, toString,
lambdas) several times use the helpers in `runtime/system/AsyncTools.ts` (`asyncLoop`, `asyncSort`, `compareWith`,
`javaEquals`, `javaToString`, `collectionElements`); objects which implement library interfaces (comparators returned
by `Comparator.comparing`, map entries, ...) are created with `implementInterface`. Found on the way:
- static methods of library interfaces counted as abstract methods (a lambda for `Comparator` had to "implement"
  `comparing`); `InheritanceChecker` skips them now. Static methods of library interfaces have to be `native` (or
  `java` with exactly the internal name), `LibraryDeclarationParser` doesn't assign `java` functions of interfaces.
- library classes only got the default methods of the interfaces they implement directly (`LinkedList` lacked
  `Queue.element()`, `Queue` being a super-interface of `Deque`); now also those of the super-interfaces.
- overload resolution didn't consider the arity of lambda functions and method references (JLS 15.12.2.1,
  `TermCodeGenerator.isPotentiallyCompatible`): `thenComparing(p -> p.name)` chose `thenComparing(Comparator)`.
- inference: explicitly typed lambda parameters give bounds (`Comparator.comparing((String s) -> s.length())`), and
  type arguments of the target type which aren't type variables are reduced (`Comparator<Map.Entry<K, V>>` for
  `Comparator<? super Map.Entry<String, Integer>>`, `InferenceContext.addTargetTypeArgument`).
- `ArrayList.add` via the `Collection` interface returned `undefined` (false); `Long.parseLong` wasn't static and
  accepted `"12x"`; `Double.parseDouble("x")` was NaN instead of a NumberFormatException; `Character.isLetter` etc.
  only knew a fixed list of letters (now unicode).

- **8.13** `StringBuilder` (and `StringBuffer`): `append` of all types, `insert`, `reverse`, `delete`, `deleteCharAt`,
  `replace`, `setCharAt`, `setLength`, `indexOf`, `substring`, `compareTo`, ... (`javalang/StringBuilderClass.ts`)
- **8.14** `Arrays.toString/deepToString/sort/fill/equals/copyOf/copyOfRange/binarySearch/stream` for all primitive
  types and objects. `sort(Object[])` and `sort(T[], Comparator)` are stable. Deviation: `toString(Object[])` shows
  nested arrays like `deepToString` (java: `[I@1b6d3586`).
- **8.15** `List.of`, `Set.of`, `Map.of` (up to 10 pairs), `List.copyOf`, `Set.copyOf`, `Map.entry`: unmodifiable,
  no null elements, no duplicates in `Set.of`/`Map.of` (`collections/ImmutableCollections.ts`; their classes are
  subclasses of `ArrayList`/`HashSet`/`HashMap`, so `getClass()` shows these)
- **8.16** `Map` default methods `getOrDefault`, `putIfAbsent`, `merge`, `computeIfAbsent`, `computeIfPresent`,
  `compute`, `replace`; `entrySet()` (a view: `setValue` and removing write through), `Map.Entry` with
  `comparingByKey/comparingByValue`, `new HashMap<>(map)`
- **8.17** `TreeMap` (natural ordering or comparator, `firstKey`, `floorKey`, `ceilingEntry`, `pollFirstEntry`, ...,
  `keySet`/`entrySet` as sorted views; no `headMap`/`tailMap`/`subMap`), `ArrayDeque` (no null elements);
  `Deque.pollFirst/pollLast/offerFirst/offerLast/getFirst/getLast`, `Queue.element`
- **8.18** `Supplier`, `BiFunction`, `UnaryOperator`, `BinaryOperator`, `BiPredicate`, `IntFunction`, `ToIntFunction`,
  `ToDoubleFunction`, `IntPredicate`, `IntUnaryOperator`, `IntBinaryOperator`, `IntConsumer`;
  `Function.andThen/compose/identity`, `Predicate.negate/and/or/not`
- **8.19** `Comparator.comparing` (also with key comparator), `comparingInt`, `comparingDouble`, `naturalOrder`,
  `reverseOrder`, `reversed`, `thenComparing` (comparator or key), `thenComparingInt`, `thenComparingDouble`
- **8.20** `Collections.max/min` (with and without comparator), `reverse`, `swap`, `frequency`, `fill`, `addAll`,
  `reverseOrder`, `nCopies`, `emptyList`, `unmodifiableList` (deviation: a copy, not a view)
- **8.21** `String.strip/stripLeading/stripTrailing/isBlank/repeat/join/chars`; `chars()` returns the new class
  `IntStream` (`range`, `rangeClosed`, `of`, `filter`, `map`, `mapToObj`, `boxed`, `sum`, `count`, ...; no
  `min/max/average`, which would need `OptionalInt`)
- **8.22** `Integer.toBinaryString/toHexString/toOctalString` (two's complement for negative numbers)
- **8.23** `Integer.compare/max/min/sum/signum/abs/bitCount/numberOfLeadingZeros/numberOfTrailingZeros/highestOneBit/
  lowestOneBit/reverse`, `hashCode()`
- **8.24** `Double.NaN/isNaN/isInfinite/isFinite/compare/max/min/sum/toString`, `hashCode()`
- **8.25** `Long.parseLong` (static, NumberFormatException as in java), `Long.compare/max/min/sum/signum/toString/
  toBinaryString/toHexString`
- **8.26** `Character.isWhitespace/isSpaceChar/isAlphabetic/getNumericValue/digit/forDigit/toString/compare`,
  `MIN_VALUE`, `MAX_VALUE`
- **8.27** `Math.hypot/cbrt/floorMod/floorDiv/rint/sinh/cosh/tanh`
- **8.28** `getClass().getSimpleName()` (worked already, test added)
- **8.29** `Object.hashCode()` (see 2.1)
- **8.30** `Throwable.getCause()`, `initCause`, `getLocalizedMessage`; the message of `new Exception(cause)` is
  `cause.toString()` as in java
- **8.31** `Error` (`StackOverflowError` extends it now), `ArrayIndexOutOfBoundsException` (thrown by array accesses),
  `NegativeArraySizeException` (thrown by `new int[-1]`)

The generics part of the type system held up well: all tested invalid generic programs (invariance, wildcards,
bounds, inference conflicts, raw types) were rejected and all valid ones (bridge methods, generic subclasses,
wildcards, explicit type arguments, recursive bounds) ran correctly.
