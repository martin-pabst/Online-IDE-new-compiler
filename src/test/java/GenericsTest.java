/**::
 * Instantiate generic object
 */

ArrayList<String> list = new ArrayList<String>();
List<String> list1 = new ArrayList<>();

List<String> list2 = list;

list.add("First");
list.add("Second");

assertEquals("Second", list.get(1), "Error instantiating ArrayList<String>");
assertEquals("Second", list2.get(1), "Error assigning ArrayList<String> to List<String>");

/**::
 * Diamond operator: type arguments are inferred from local variable type (lambda parameters get inferred type)
 */

PriorityQueue<Integer> pq = new PriorityQueue<>((a, b) -> b - a);
pq.add(3);
pq.add(17);
pq.add(5);
assertEquals(17, pq.poll(), "Diamond: local variable of same class");

Queue<String> queue = new PriorityQueue<>((s1, s2) -> s1.length() - s2.length());
queue.add("ccc");
queue.add("a");
queue.add("bb");
assertEquals("a", queue.poll(), "Diamond: local variable of implemented interface");

// a % 10 only compiles if a has inferred type Integer
Collection<? super Integer> coll = new PriorityQueue<>((a, b) -> a % 10 - b % 10);
coll.add(29);
coll.add(31);
assertEquals("[31, 29]", coll.toString(), "Diamond: local variable with wildcard type argument");

PriorityQueue<Integer> fromList = new PriorityQueue<>(new ArrayList<>());
fromList.add(2);
assertEquals(1, fromList.size(), "Diamond: nested diamond operator as constructor parameter");

Object o = new ArrayList<>();
assertTrue(o != null, "Diamond: target type without type arguments");

Box<String> box = new Box<>(s -> s.toUpperCase() + "!");
assertEquals("HELLO!", box.apply("hello"), "Diamond: user defined generic class");

class Box<T> {
   Function<T, String> function;

   Box(Function<T, String> function) {
      this.function = function;
   }

   String apply(T value) {
      return function.apply(value);
   }
}

/**::
 * Diamond operator: type arguments are inferred in field initialization, assignment and return statement
 */

Scheduler scheduler = new Scheduler();
scheduler.jobs.add(new Job("write", 2));
scheduler.jobs.add(new Job("test", 1));
assertEquals("test", scheduler.jobs.poll().name, "Diamond: field initialization");

PriorityQueue<String> pq;
pq = new PriorityQueue<>((s1, s2) -> s2.compareTo(s1));
pq.add("Anna");
pq.add("Zoe");
assertEquals("Zoe", pq.poll(), "Diamond: assignment");

PriorityQueue<String> byLength = Scheduler.createQueueByLength();
byLength.add("ccc");
byLength.add("a");
assertEquals("a", byLength.poll(), "Diamond: return statement");

class Job {
   String name;
   int priority;

   Job(String name, int priority) {
      this.name = name;
      this.priority = priority;
   }
}

class Scheduler {
   PriorityQueue<Job> jobs = new PriorityQueue<>((j1, j2) -> j1.priority - j2.priority);

   static PriorityQueue<String> createQueueByLength() {
      return new PriorityQueue<>((s1, s2) -> s1.length() - s2.length());
   }
}

/**::
 * Wildcard with lower bound: primitive values can be passed to parameters of type ? super X
 */

Collection<? super Integer> coll = new ArrayList<Integer>();
coll.add(5);
coll.add(7);
assertEquals(2, coll.size(), "Collection<? super Integer>.add(int)");
assertTrue(coll.contains(7), "Collection<? super Integer>.contains(int)");

Comparator<? super Integer> comparator = (a, b) -> a - b;
assertTrue(comparator.compare(3, 5) < 0, "Comparator<? super Integer>.compare(int, int)");

/**::
 * Wildcard with upper bound: adding a value is not allowed (like in java)
 * { "expectedCompilationError": {"id": "wildcardParameterOnlyAcceptsNull", "line": 7}}
 */
ArrayList<Integer> integers = new ArrayList<>();
Collection<? extends Number> numbers = integers;
numbers.add(5);



/**::
 * Wildcard with lower bound which is an interface, an enum or a generic type parameter
 */
List<Object> objects = new ArrayList<>();
List<? super LowerBoundShape> shapes = objects;
shapes.add(new LowerBoundCircle());
assertEquals(1, objects.size(), "List<? super LowerBoundShape>");

List<Number> numbers = new ArrayList<>();
List<? super Integer> integers = numbers;
integers.add(4);
Collection<? super Integer> integerCollection = integers;
assertEquals(1, integerCollection.size(), "List<Number> -> List<? super Integer>");

List<? super LowerBoundColor> colors = new ArrayList<LowerBoundColor>();
colors.add(LowerBoundColor.RED);
assertEquals(1, colors.size(), "List<? super LowerBoundColor>");

LowerBoundBox<String> box = new LowerBoundBox<>();
List<Object> target = new ArrayList<>();
box.value = "abc";
box.copyTo(target);
assertEquals(1, target.size(), "copyTo(List<? super T>)");

enum LowerBoundColor { RED, GREEN }

interface LowerBoundShape { }

class LowerBoundCircle implements LowerBoundShape { }

class LowerBoundBox<T> {
   T value;

   void copyTo(List<? super T> list) {
      list.add(value);
   }
}

/**::
 * Wildcard with lower bound: type argument has to be a supertype of the lower bound
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 7}, {"id": "cantAssignValueToLocalVariable", "line": 10}]}
 */
List<Integer> integerList = new ArrayList<>();
List<String> stringList = new ArrayList<>();
List<? super Number> numbers = integerList;
List<? super Integer> integers = integerList;
List<? extends Number> extendsNumber = integerList;
List<? super Integer> integers2 = stringList;

/**::
 * Static fields, static methods and static initializers can't use generic type parameter of their class
 * { "expectedCompilationErrors": [{"id": "typeParameterInStaticContext", "line": 6}, {"id": "typeParameterInStaticContext", "line": 7}, {"id": "typeParameterInStaticContext", "line": 8}, {"id": "typeParameterInStaticContext", "line": 9}, {"id": "typeParameterInStaticContext", "line": 10}, {"id": "typeParameterInStaticContext", "line": 11}, {"id": "typeParameterInStaticContext", "line": 12}]}
 */
class Box<T> {
   static T field1;
   static List<T> field2;
   static T m1() { return null; }
   static List<? super T> m2() { return null; }
   static void m3(T t) { }
   static void m4() { T t = null; }
   static { T t = null; }
}

/**::
 * Generic type parameters remain usable in non-static members, generic static methods use their own type parameters
 */

Pair<String> p = new Pair<String>("a", "b");
assertEquals("b", p.getSecond(), "Instance method uses class type parameter");
assertEquals("x", Pair.identity("x"), "Static generic method uses own type parameter");
assertEquals(2, Pair.count(), "Static method without type parameter");

class Pair<T> {
   private static int counter = 0;
   private T first;
   private T second;

   Pair(T first, T second) {
      this.first = first;
      this.second = second;
      counter++;
      counter++;
   }

   T getSecond() {
      T result = second;
      return result;
   }

   static <T> T identity(T t) {
      return t;
   }

   static int count() {
      return counter;
   }
}

/**::
 * Generic methods: type parameters of the method can be used inside its return type and inside bounds of its type parameters
 */
List<String> l = GenericMethods.wrap("a");
assertEquals("a", l.get(0), "<E> List<E> wrap(E e)");

Map<String, Integer> m = GenericMethods.mapOf("x", 5);
assertEquals(5, m.get("x"), "<K, V> Map<K, V> mapOf(K k, V v)");

String[] arr = GenericMethods.make("a");
assertTrue(arr == null, "<E> E[] make(E e)");

assertEquals("b", GenericMethods.max("a", "b"), "<E extends Comparable<E>> E max(E a, E b) with String");
assertEquals(3, GenericMethods.max(1, 3), "<E extends Comparable<E>> E max(E a, E b) with Integer");

KeyHolder<String> h = new KeyHolder<>("k");
Map<String, Integer> m2 = h.pairWith(7);
assertEquals(7, m2.get("k"), "<U> Map<T, U> pairWith(U u) in generic class");

class GenericMethods {
   public static <E> List<E> wrap(E e) {
      List<E> list = new ArrayList<>();
      list.add(e);
      return list;
   }

   public static <K, V> Map<K, V> mapOf(K k, V v) {
      Map<K, V> map = new HashMap<>();
      map.put(k, v);
      return map;
   }

   public static <E> E[] make(E e) {
      return null;
   }

   public static <E extends Comparable<E>> E max(E a, E b) {
      return a.compareTo(b) > 0 ? a : b;
   }
}

class KeyHolder<T> {
   T key;

   KeyHolder(T key) {
      this.key = key;
   }

   <U> Map<T, U> pairWith(U u) {
      Map<T, U> map = new HashMap<>();
      map.put(key, u);
      return map;
   }
}

/**::
 * Wildcard with generic type parameter as upper bound (? extends T)
 */
WildcardBox<Number> b = new WildcardBox<>();
List<Integer> ints = new ArrayList<>();
ints.add(1);
ints.add(2);
b.addAll(ints);
assertEquals(2, b.items.size(), "void addAll(List<? extends T> other)");
Number n = b.firstOf(ints);
assertEquals(1, n.intValue(), "T firstOf(List<? extends T> l)");
assertEquals(3, b.sum(ints), "for (Number x : List<? extends Number>)");

List<String> strings = new ArrayList<>();
strings.add("x");
strings.add("y");
String s = WildcardMethods.firstOf(strings);
assertEquals("x", s, "<T> T firstOf(List<? extends T> list)");
assertEquals("y", WildcardMethods.maxOf(strings), "<T extends Comparable<T>> T maxOf(List<? extends T> list)");

class WildcardBox<T> {
   List<T> items = new ArrayList<>();

   void addAll(List<? extends T> other) {
      for (T t : other) {
         items.add(t);
      }
   }

   T firstOf(List<? extends T> l) {
      T first = l.get(0);
      return first;
   }

   int sum(List<? extends Number> numbers) {
      int sum = 0;
      for (Number x : numbers) {
         sum += x.intValue();
      }
      return sum;
   }
}

class WildcardMethods {
   static <T> T firstOf(List<? extends T> list) {
      return list.get(0);
   }

   static <T extends Comparable<T>> T maxOf(List<? extends T> list) {
      T max = list.get(0);
      for (T t : list) {
         if (t.compareTo(max) > 0) max = t;
      }
      return max;
   }
}

/**::
 * Wildcard with generic type parameter as upper bound: incompatible type argument
 * { "expectedCompilationError": {"id": "cantFindMethod", "line": 7}}
 */
IntegerSink<Integer> sink = new IntegerSink<>();
List<String> strs = new ArrayList<>();
sink.addAll(strs);

class IntegerSink<T> {
   void addAll(List<? extends T> other) { }
}

/**::
 * Issue #126: stream implemented by anonymous classes in generic and static methods, using LazyStream.this
 * { "expectedOutput": "v2 v4 v6 4\n6\n2\n", "expectedWarnings": [] }
 */
ArrayList<Integer> list = new ArrayList<>();
for (int i = 1; i <= 6; i++) list.add(i);
LazyStream.fromIterator(list.iterator()).filter(x -> x % 2 == 0).map(x -> "v" + x).forEach(x -> print(x + " "));
println(LazyStream.fromIterator(list.iterator()).filter(x -> x > 2).count());
println(LazyStream.fromIterator(list.iterator()).map(x -> new Option<>(x)).toArray().length);
LazyStream<Integer> stream = LazyStream.fromIterator(list.iterator());
println(stream.map(x -> x * 10).filter(x -> x > 40).count());

public class Option<T> {
   public final T value;
   public Option(T value) {
      this.value = value;
   }
}

public abstract class LazyStream<T> implements Iterator<T> {
   public void forEach(Consumer<? super T> action) {
      while (hasNext()) {
         action.accept(next());
      }
   }

   public long count() {
      long n = 0;
      while (hasNext()) {
         next();
         n++;
      }
      return n;
   }

   public Object[] toArray() {
      final Collection<T> collection = new ArrayList<>();
      forEach(collection::add);
      return collection.toArray();
   }

   public LazyStream<T> filter(Predicate<? super T> predicate) {
      return new LazyStream<T>() {
         private Option<T> current;

         @Override
         public boolean hasNext() {
            if (current != null) return true;
            while (LazyStream.this.hasNext()) {
               final T element = LazyStream.this.next();
               if (predicate.test(element)) {
                  current = new Option<>(element);
                  return true;
               }
            }
            return false;
         }

         @Override
         public T next() {
            if (current == null && !hasNext()) throw new NoSuchElementException();
            final var element = current.value;
            current = null;
            return element;
         }
      };
   }

   public <R> LazyStream<R> map(Function<? super T, ? extends R> mapper) {
      return new LazyStream<R>() {
         @Override
         public boolean hasNext() { return LazyStream.this.hasNext(); }

         @Override
         public R next() { return mapper.apply(LazyStream.this.next()); }
      };
   }

   public static <T> LazyStream<T> fromIterator(Iterator<? extends T> iterator) {
      return new LazyStream<T>() {
         @Override
         public boolean hasNext() { return iterator.hasNext(); }

         @Override
         public T next() { return iterator.next(); }
      };
   }
}

/**::
 * Issue #126: a value of type Option<T> must not be returned as T
 * { "expectedCompilationError": {"id": "wrongReturnValueType", "line": 18} }
 */
class BugOption<T> {
   public final T value;
   public BugOption(T value) { this.value = value; }
}

abstract class BugStream<T> implements Iterator<T> {
   BugStream<T> filter() {
      return new BugStream<T>() {
         private BugOption<T> current;
         public boolean hasNext() { return BugStream.this.hasNext(); }
         public T next() {
            final var element = current;
            current = null;
            return element;
         }
      };
   }
}

/**::
 * Values of generic classes, interfaces and primitive types don't fit into type parameter T of the class
 * { "expectedCompilationErrors": [{"id": "cantFindMethod", "line": 8}, {"id": "wrongReturnValueType", "line": 9}, {"id": "wrongReturnValueType", "line": 10}, {"id": "cantAssignValueToLocalVariable", "line": 11}, {"id": "wrongReturnValueType", "line": 12}] }
 */
class WrongHolder<T> {
   T value;
   void set(T t) { value = t; }
   void wrong() { set(new ArrayList<String>()); }
   T wrong2(List<T> list) { return list; }
   T wrong3(Runnable r) { return r; }
   T wrong4(Comparable<T> c) { T t = c; return t; }
   T wrong5() { return 5; }
}

/**::
 * Lambda functions for Function<? super T, ? extends R>: R is inferred from the returned value
 * { "expectedOutput": "7\nfalse\nc\nw3?\n11 21 " }
 */
WildcardBox<Integer> b = new WildcardBox<>(3);
b.map(i -> i * 2).each(x -> println(x + 1));
b.map(i -> i > 2).each(x -> println(!x));
b.map(i -> 'c').each(x -> println(x));
b.map(i -> "w" + i).each(x -> println(x + "?"));
List<Integer> numbers = new ArrayList<>();
numbers.add(1); numbers.add(2);
numbers.stream().map(x -> x * 10).forEach(x -> print(x + 1 + " "));

class WildcardBox<T> {
   T v;
   WildcardBox(T v) { this.v = v; }
   <R> WildcardBox<R> map(Function<? super T, ? extends R> m) { return new WildcardBox<R>(m.apply(v)); }
   void each(Consumer<? super T> c) { c.accept(v); }
}

/**::
 * Generic class implements method of generic interface with covariant return type
 * { "expectedOutput": "mybox\nmybox\n" }
 */
CovariantBox<String> box = new CovariantBox<>();
println(box.self().name());
CovariantBoxInterface<String> boxInterface = box;
println(boxInterface.self().name());

interface CovariantBoxInterface<T> { CovariantBoxInterface<T> self(); String name(); }

class CovariantBox<T> implements CovariantBoxInterface<T> {
   public CovariantBox<T> self() { return this; }
   public String name() { return "mybox"; }
}

/**::
 * P6 T inferred from two different argument types, first one returned
 * { "expectedOutput": "a\n" }
 */

Object o = Util.pick("a", 1);
println(o);
class Util { static <T> T pick(T a, T b) { return a; } }

/**::
 * P7 F-bounded generic method
 * { "expectedOutput": "b\n" }
 */

List<String> list = new ArrayList<>(); list.add("b"); list.add("a");
String m = Util.max(list);
println(m);
class Util { static <T extends Comparable<T>> T max(List<T> list) { T best = list.get(0); for (T t : list) if (t.compareTo(best) > 0) best = t; return best; } }

/**::
 * P8 nested generic types
 * { "expectedOutput": "3\n" }
 */

Map<String, List<Integer>> m = new HashMap<>();
m.put("a", new ArrayList<>());
m.get("a").add(3);
int x = m.get("a").get(0);
println(x);

/**::
 * P9 class extending generic class with concrete type argument
 * { "expectedOutput": "6\n" }
 */

IntList il = new IntList();
il.add(5);
int v = il.get(0);
List<Integer> li = il;
println(v + li.size());
class IntList extends ArrayList<Integer> {}

/**::
 * P10 wrong return type of inferred generic method
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 6}] }
 */

String s = Util.id(5);
class Util { static <T> T id(T t) { return t; } }

/**::
 * P11 generic method of generic class: method type parameter and class type parameter
 * { "expectedOutput": "4\n" }
 */

Pair<String> p = new Pair<>("xyz");
Integer n = p.combine(1, (s, i) -> s.length() + i);
println(n);
interface Combiner<X, Y> { Y combine(X x, Y y); }
class Pair<A> { A a; Pair(A a){this.a=a;} <B> B combine(B b, Combiner<A, B> f) { return f.combine(a, b); } }

/**::
 * P12 raw types
 * { "expectedOutput": "1\n" }
 */

List raw = new ArrayList<String>();
raw.add(5);
println(raw.size());

/**::
 * P13 generic method: same generic method used twice in one statement
 * { "expectedOutput": "ab\n" }
 */

String r = Util.id("a") + Util.id("b");
println(r);
class Util { static <T> T id(T t) { return t; } }

/**::
 * P14 wildcard ? extends: reading gives upper bound
 * { "expectedOutput": "3.5\n" }
 */

List<Double> ld = new ArrayList<>(); ld.add(3.5);
List<? extends Number> ln = ld;
Number nn = ln.get(0);
println(nn);

/**::
 * Library generic methods: Collections.sort with lambda, Arrays.asList, Optional.map chains, stream chains
 * { "expectedOutput": "c bb aaa\n6\nLENGTH 3\n20 40 " }
 */

List<String> words = new ArrayList<>();
words.add("aaa"); words.add("c"); words.add("bb");
Collections.sort(words, (a, b) -> a.length() - b.length());
println(words.get(0) + " " + words.get(1) + " " + words.get(2));

List<Integer> ints = Arrays.asList(1, 2, 3);
int sum = 0;
for (int i : ints) sum += i;
println(sum);

Optional<String> opt = Optional.of("abc").map(s -> s.length()).map(len -> "LENGTH " + len);
println(opt.orElse("none"));

List<Integer> numbers = new ArrayList<>();
numbers.add(1); numbers.add(2); numbers.add(3); numbers.add(4);
numbers.stream().map(x -> x * 10).filter(x -> x % 20 == 0).forEach(x -> print(x + " "));

/**::
 * User generic interface with default method, implemented by a generic class and by a lambda
 * { "expectedOutput": "[x]\n<y>\n[3]\n" }
 */

Formatter<String> f1 = new Brackets<>();
println(f1.formatTwice("x"));
Formatter<String> f2 = s -> "<" + s + ">";
println(f2.format("y"));
Formatter<Integer> f3 = new Brackets<>();
println(f3.formatTwice(3));

interface Formatter<T> {
   String format(T t);
   default String formatTwice(T t) { return format(t); }
}

class Brackets<T> implements Formatter<T> {
   public String format(T t) { return "[" + t + "]"; }
}

/**::
 * Non-static inner class of a generic class uses the type parameter of the outer class
 * { "expectedOutput": "a\nb\n" }
 */

MyList<String> l = new MyList<>();
l.add("a");
l.add("b");
String s0 = l.get(0);
println(s0);
println(l.get(1));

class MyList<T> {
   Node first;
   Node last;

   void add(T value) {
      Node node = new Node(value);
      if (first == null) { first = node; last = node; }
      else { last.next = node; last = node; }
   }

   T get(int index) {
      Node n = first;
      for (int i = 0; i < index; i++) n = n.next;
      return n.value;
   }

   class Node {
      T value;
      Node next;
      Node(T value) { this.value = value; }
   }
}

/**::
 * Class extends generic class with type argument which contains its own type parameter (A<T> extends B<List<T>>)
 * { "expectedOutput": "2\nx\n" }
 */

ListBox<String> lb = new ListBox<>();
List<String> content = new ArrayList<>();
content.add("x");
content.add("y");
lb.set(content);
println(lb.get().size());
println(lb.first());

class Box<T> {
   T value;
   void set(T t) { value = t; }
   T get() { return value; }
}

class ListBox<T> extends Box<List<T>> {
   T first() { return get().get(0); }
}

/**::
 * Enhanced for loop over List<? extends MyShape> and over user class implementing Iterable<String>
 * { "expectedOutput": "3.0\n12.0\nab\n" }
 */

List<Square> squares = new ArrayList<>();
squares.add(new Square(1));
squares.add(new Square(2));
squares.add(new Square(3));
println(Area.sumOfSides(squares) / 2);
println(Area.sumOfSides(squares) * 2);

Words w = new Words();
String all = "";
for (String s : w) all += s;
println(all);

interface MyShape { double side(); }

class Square implements MyShape {
   double s;
   Square(double s) { this.s = s; }
   public double side() { return s; }
}

class Area {
   static double sumOfSides(List<? extends MyShape> shapes) {
      double sum = 0;
      for (MyShape s : shapes) sum += s.side();
      return sum;
   }
}

class Words implements Iterable<String> {
   public Iterator<String> iterator() {
      List<String> l = new ArrayList<>();
      l.add("a");
      l.add("b");
      return l.iterator();
   }
}

/**::
 * Library methods returning This (fluent API) called on a subclass give the subclass type
 * { "expectedWarnings": [] }
 */

class MyRectangle extends Rectangle {
   void configure() {
      MyRectangle r = this.setFillColor(Color.red).setBorderColor(Color.blue);
      MyRectangle r2 = setFillColor(Color.green);
   }
}

/**::
 * Generic method of generic class whose bound mentions the class type parameter (<U extends T>)
 * { "expectedOutput": "2\n1.5\n" }
 */

Holder<Number> h = new Holder<>();
Integer two = 2;
h.put(two);
println(h.items.get(0));
List<Double> doubles = new ArrayList<>();
doubles.add(1.5);
h.putAll(doubles);
println(h.items.get(1));

class Holder<T> {
   List<T> items = new ArrayList<>();
   <U extends T> void putAll(List<U> list) {
      for (U u : list) items.add(u);
   }
   void put(T t) { items.add(t); }
}

/**::
 * Raw types inside bounds and supertypes get the bounds of the type parameters of their class
 * { "expectedOutput": "4\n" }
 */

Pair<String> p = new Pair<>();
p.set("abcd");
Size s = new Size();
println(s.of(p));

class Box<T extends Comparable<T>> {
   T value;
   void set(T t) { value = t; }
   T get() { return value; }
}

class Pair<T extends Comparable<T>> extends Box<T> { }

class Size {
   <B extends Box> int of(B box) { return box.get().toString().length(); }
}

/**::
 * P15 interface inheriting its single abstract method is a functional interface
 * { "expectedOutput": "x\n" }
 */

StringSupplier ss = () -> "x";
println(ss.get());
interface Getter<T> { T get(); }
interface StringSupplier extends Getter<String> {}

/**::
 * Members of wildcard-parameterized types: reading gives the upper bound, writing needs the lower bound
 * { "expectedOutput": "1 2.5 [1, 2.5, 7]\n3\nnull\n" }
 */

List<Number> numbers = new ArrayList<>();
Integer one = 1;
Double twoAndAHalf = 2.5;
numbers.add(one);
numbers.add(twoAndAHalf);
List<? super Integer> sink = numbers;
sink.add(7);
Object first = sink.get(0);
List<? extends Number> source = numbers;
Number second = source.get(1);
print(first + " " + second + " " + numbers + "\n");

List<?> unknown = numbers;
println(unknown.size());
List<?> nulls = new ArrayList<String>();
nulls.add(null);
println(nulls.get(0));

/**::
 * Wildcards: writing into a List<?> is only possible with null
 * { "expectedCompilationError": {"id": "wildcardParameterOnlyAcceptsNull", "line": 6} }
 */
List<?> unknown = new ArrayList<String>();
unknown.add("x");

/**::
 * Lambda functions for functional interfaces with wildcard type arguments get the bounds as parameter types
 * { "expectedOutput": "5\nfirst\n" }
 */
Consumer<? extends Number> c1 = n -> println(n.intValue() * 2);
Consumer<? super Integer> c2 = n -> println(n + 2);
c2.accept(3);
Function<? super String, ? extends Object> f = s -> s.substring(0, 5);
println(f.apply("first second"));

/**::
 * A type parameter can't have a lower bound (only wildcards can)
 * { "expectedCompilationError": {"id": "typeParameterWithSuperBound", "line": 5} }
 */
class Box<T super Integer> { }

/**::
 * Enhanced for loop over a class which extends ArrayList<Integer>: elements have type Integer
 * { "expectedOutput": "6\n" }
 */
IntList il = new IntList();
il.add(1); il.add(2); il.add(3);
int sum = 0;
for (int i : il) sum += i;
println(sum);
class IntList extends ArrayList<Integer> {}

/**::
 * P5 bound violation when calling generic method
 * { "expectedCompilationError": {"id": "typeArgumentDoesNotFitBound", "line": 6} }
 */

Util.f("x");
class Util { static <T extends Number> void f(T t) { println(t); } }

/**::
 * P6b T inferred from two different argument types (least upper bound), second one returned
 * { "expectedOutput": "true\n" }
 */

Object o = Util.second("a", 1);
println(o instanceof Integer);
class Util { static <T> T second(T a, T b) { return b; } }

/**::
 * Contradicting type arguments for the same type parameter
 * { "expectedCompilationError": {"id": "parameterContradictoryBound", "line": 7} }
 */
List<String> strings = new ArrayList<>();
List<Integer> ints = new ArrayList<>();
Util.both(strings, ints);
class Util { static <T> void both(List<T> a, List<T> b) { } }

/**::
 * Same generic method nested inside the lambda argument of a call of itself
 * { "expectedOutput": "[3, 5]\n4\n" }
 */
List<String> words = new ArrayList<>();
words.add("abc");
words.add("hello");
List<Integer> lengths = Util.map(words, w -> Util.map(Util.single(w), x -> x.length()).get(0));
println(lengths);
println(Util.map(Util.single(2), x -> Util.map(Util.single(x), y -> y * 2).get(0)).get(0));

class Util {
   static <T, R> List<R> map(List<T> list, Function<T, R> f) {
      List<R> result = new ArrayList<>();
      for (T t : list) result.add(f.apply(t));
      return result;
   }
   static <T> List<T> single(T t) {
      List<T> l = new ArrayList<>();
      l.add(t);
      return l;
   }
}

/**::
 * Generic method calls another generic method with a value of its own type parameter
 * { "expectedOutput": "x\nx\n" }
 */
println(Util.wrap("x"));
println(Util.twice("x").get(1));
class Util {
   static <T> T id(T t) { return t; }
   static <E> E wrap(E e) { return id(e); }
   static <T> T identity(T t) { return id(t); }
   static <T> List<T> twice(T t) {
      List<T> l = new ArrayList<>();
      l.add(identity(t));
      l.add(id(t));
      return l;
   }
}

/**::
 * Type parameter inferred from a lambda function's return value, also via method reference and with block body
 * { "expectedOutput": "3\nHELLO\n10\n" }
 */
Box<String> b = new Box<>("abc");
Box<Integer> length = b.map(s -> s.length());
println(length.value);
println(b.map(s -> "hello").map(String::toUpperCase).value);
Box<Integer> ten = b.map(s -> {
   int n = 0;
   for (int i = 0; i < 10; i++) n++;
   return n;
});
println(ten.value);

class Box<T> {
   T value;
   Box(T value) { this.value = value; }
   <R> Box<R> map(Function<? super T, ? extends R> f) { return new Box<>(f.apply(value)); }
}

/**::
 * P1 ArrayList<Integer> must not be assignable to List<String>
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 7}] }
 */

ArrayList<Integer> a = new ArrayList<>();
List<String> l = a;

/**::
 * P2 SubBox<Integer> must not be assignable to Box<String>
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 7}] }
 */

SubBox<Integer> s = new SubBox<>();
Box<String> b = s;
class Box<T> {}
class SubBox<T> extends Box<T> {}

/**::
 * P3 HashMap<Integer, Integer> must not be assignable to Map<? extends Number, String>
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 7}] }
 */

HashMap<Integer, Integer> h = new HashMap<>();
Map<? extends Number, String> m = h;

/**::
 * P4 two different static nested classes with same identifier are not compatible
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 6}] }
 */

A.X x = new B.X();
class A { static class X {} }
class B { static class X {} }

/**::
 * Raw types stay compatible with every parameterization, explicit casts may change type arguments
 * { "expectedOutput": "2 x 1\n" }
 */
List raw = new ArrayList<String>();
raw.add("x");
List<String> strings = raw;
strings.add("y");
Object o = strings;
List<String> back = (List<String>) o;
ArrayList<String> arrayList = (ArrayList<String>) back;
List<Object> objects = new ArrayList<>();
objects.add(1);
print(back.size() + " " + arrayList.get(0) + " " + objects.get(0) + "\n");

/**::
 * Type parameters which can't be inferred from the arguments are inferred from the target type
 * { "expectedOutput": "true true\n" }
 */
Optional<String> o1 = Optional.empty();
Optional<Integer> o2 = Maker.none();
print(o1.isEmpty() + " " + o2.isEmpty() + "\n");
class Maker {
   static <T> Optional<T> none() {
      return Optional.empty();
   }
}

/**::
 * Generic method with class type parameter in its parameter list, called on a parameterized type (runtime name of copies)
 * { "expectedOutput": "3\n" }
 */
Box<String> b = new Box<>("abc");
Integer n = b.apply("xyz", s -> s.length());
println(n);
class Box<T> {
   T value;
   Box(T value) { this.value = value; }
   <R> R apply(T t, Function<T, R> f) { return f.apply(t); }
}

/**::
 * Constructor of generic base class with type parameter in its parameter list (explicit and implicit super call)
 * { "expectedOutput": "abc 3\nxyz\n" }
 */
Sub s = new Sub("abc");
println(s.value + " " + s.size);
Sub2 s2 = new Sub2("xyz");
println(s2.value);
class Box<T> {
   T value;
   Box(T value) { this.value = value; }
}
class Sub extends Box<String> {
   int size = 3;
   Sub(String v) { super(v); }
}
class Sub2 extends Box<String> {
   int x = 1;
}

/**::
 * Method inherited from base class implements method of generic interface (different internal names)
 * { "expectedOutput": "b b b\n" }
 */
Getter<String> g = new C();
C c = new C();
B b = c;
print(g.get() + " " + c.get() + " " + b.get() + "\n");
interface Getter<T> { T get(); }
class B { public String get() { return "b"; } }
class C extends B implements Getter<String> { }

/**::
 * Diamond as argument: type arguments are inferred from the parameter type (lambda parameters get them, too)
 * { "expectedOutput": "2\n1\nx\n" }
 */
Util.f(new PriorityQueue<>((a, b) -> b - a));
Box b = new Box(new ArrayList<>());
b.l.add("x");
println(b.l.size());
Sub s = new Sub();
println(s.l.get(0));
class Util {
   static void f(PriorityQueue<Integer> pq) { pq.add(1); pq.add(2); println(pq.poll()); }
}
class Box {
   List<String> l;
   Box(List<String> l) { this.l = l; }
}
class Sub extends Box {
   Sub() { super(new ArrayList<>()); l.add("x"); }
}

/**::
 * Generic method call as argument: type parameters which the arguments don't determine are inferred from the parameter type
 * { "expectedOutput": "true\n0\n0\n2\nlist\nx\n" }
 */
Util.f(Optional.empty());
Util.g(Util.make());
Util.g(Util.wrap(Util.make()));
Util.v(new ArrayList<>(), Util.make());
Util.o(Util.make());
Util.p(Util.nothing());
class Util {
   static void f(Optional<String> o) { println(o.isEmpty()); }
   static void g(List<String> l) { println(l.size()); }
   static <T> List<T> make() { return new ArrayList<T>(); }
   static <T> List<T> wrap(List<T> l) { return l; }
   static void v(List<String>... lists) { println(lists.length); }
   static void o(Object o) { println("object"); }
   static void o(List<String> l) { println("list"); }
   static <T> T nothing() { return null; }
   static void p(String s) { println(s == null ? "x" : "y"); }
}

/**::
 * Target type of a call is used before its lambda arguments are compiled, also in argument position
 * { "expectedOutput": "[a, bb, ccc]\n[ccc, bb, a]\n[a, bb, ccc]\n" }
 */
List<String> list = new ArrayList<>();
list.add("ccc"); list.add("a"); list.add("bb");
list.sort(Util.comparing(s -> s.length()));
println(list);
Collections.sort(list, Util.comparing(s -> -s.length()));
println(list);
Comparator<String> c = Util.comparing(s -> s.length());
list.sort(c);
println(list);
class Util {
   static <T> Comparator<T> comparing(Function<T, Integer> key) { return (a, b) -> key.apply(a) - key.apply(b); }
}

/**::
 * Errors of generic method calls in argument position are reported
 * { "expectedCompilationErrors": [{"id": "typeArgumentDoesNotFitBound", "line": 5}] }
 */
Util.g(Util.make());
class Util {
   static void g(List<String> l) { println(l.size()); }
   static <T extends Number> List<T> make() { return new ArrayList<T>(); }
}

/**::
 * Inner class of a parameterized type: Outer<String>.Inner, outer.new Inner(), members seen through MyList<String>
 * { "expectedOutput": "x\na b\ny\nz\nx 5\n" }
 */
Outer<String> outer = new Outer<>("x");
Outer<String>.Inner inner = outer.new Inner();
String s = inner.get();
println(s);

MyList<String> l = new MyList<>();
l.add("a"); l.add("b");
String v1 = l.first.value;
MyList<String>.Node second = l.first.next;
println(v1 + " " + second.value);

Outer<String>.Holder h = outer.new Holder("y");
String hv = h.value;
println(hv);
String z = outer.new Holder("z").value;
println(z);
Outer<String>.Pair<Integer> p = outer.new Pair<>(5);
String pa = p.first();
Integer pb = p.second;
println(pa + " " + pb);

class MyList<T> {
   Node first;
   Node last;
   void add(T value) {
      Node node = new Node(value);
      if (first == null) { first = node; last = node; }
      else { last.next = node; last = node; }
   }
   class Node {
      T value;
      Node next;
      Node(T value) { this.value = value; }
   }
}
class Outer<T> {
   T t;
   Outer(T t) { this.t = t; }
   class Inner { T get() { return t; } }
   class Holder { T value; Holder(T value) { this.value = value; } }
   class Pair<U> { U second; Pair(U u) { second = u; } T first() { return t; } }
}

/**::
 * Inner class of a parameterized type: no static nested classes, the type arguments of the outer class have to fit
 * { "expectedCompilationErrors": [{"id": "staticTypeOfParameterizedType", "line": 6}, {"id": "cantAssignValueToLocalVariable", "line": 7}] }
 */
Outer<String> outer = new Outer<>("x");
Outer<String>.Nested n = null;
Outer<Integer>.Inner i = outer.inner();
class Outer<T> {
   T t;
   Outer(T t) { this.t = t; }
   class Inner { T get() { return t; } }
   Inner inner() { return new Inner(); }
   static class Nested { }
}

/**::
 * New-expressions with type arguments which don't fit to the type of the variable, field, parameter or return value
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 5}, {"id": "cantAssignValueToLocalVariable", "line": 6}, {"id": "cantCastType", "line": 8}, {"id": "cantFindMethod", "line": 9}, {"id": "cantAssignValueToLocalVariable", "line": 11}, {"id": "wrongReturnValueType", "line": 12}] }
 */
List<String> l = new ArrayList<Integer>();
Map<String, Integer> m = new HashMap<Integer, Integer>();
List<String> ok = new ArrayList<String>();
ok = new ArrayList<Integer>();
Util.f(new ArrayList<Integer>());
class Util {
   List<String> field = new ArrayList<Integer>();
   List<String> g() { return new ArrayList<Integer>(); }
   static void f(List<String> l) { }
}

/**::
 * New-expressions which fit: raw types, diamonds, subtypes, wildcards
 * { "expectedOutput": "ok\n", "expectedWarnings": [] }
 */
List<String> l1 = new ArrayList();
List<String> l2 = new ArrayList<>();
Collection<String> l3 = new ArrayList<String>();
List<? extends Number> l4 = new ArrayList<Integer>();
List<String> l5;
l5 = new ArrayList<>();
Object o = new ArrayList<Integer>();
Map<String, List<Integer>> m = new HashMap<String, List<Integer>>();
println("ok");

/**::
 * Target type gives the type argument also if the arguments determine it, if it fits (List<Number> l = Arrays.asList(1, 2))
 * { "expectedOutput": "3 2.5\n2\n" }
 */
List<Number> l = Arrays.asList(1, 2, 3);
List<Number> m = Arrays.asList(1, 2.5);
println(l.size() + " " + m.get(1));
Collection<Object> c = Util.pair("a", "b");
println(c.size());
class Util { static <T> List<T> pair(T a, T b) { List<T> l = new ArrayList<>(); l.add(a); l.add(b); return l; } }

/**::
 * Target type which doesn't fit to the type arguments determined by the arguments: the assignment is reported
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 5}, {"id": "cantAssignValueToLocalVariable", "line": 6}, {"id": "cantAssignValueToLocalVariable", "line": 7}] }
 */
List<String> l = Arrays.asList(1);
List<Object> w = Util.wrap(new ArrayList<String>());
List<Object> n = Util.numbers(5);
class Util {
   static <T> List<T> wrap(List<T> l) { return l; }
   static <T extends Number> List<T> numbers(T t) { return null; }
}

/**::
 * Explicit type arguments of generic methods: Util.<String>id(x), also with lambda and diamond arguments and this.<T>m()
 * { "expectedOutput": "x\n6\n2\n3\nhello\n0\n1\nfirst\n7\n" }
 */
String s = Util.<String>id("x");
println(s);
int n = Util.<Integer>id(5) + 1;
println(n);
List<Number> l = Util.<Number>listOf(1, 2.5);
println(l.size());
Integer len = Util.<String, Integer>map("abc", t -> t.length());
println(len);
Util.<String>show("hello");
List<String> e = Util.<List<String>>id(new ArrayList<>());
println(e.size());
List<Number> a = Arrays.<Number>asList(1);
println(a.size());
Box<String> box = new Box<>("first");
println(box.<String>convert(x -> x));
println(box.test());
class Util {
   static <T> T id(T t) { return t; }
   static <T> List<T> listOf(T... a) { List<T> l = new ArrayList<>(); for (T t : a) l.add(t); return l; }
   static <T, R> R map(T t, Function<T, R> f) { return f.apply(t); }
   static <T> void show(T t) { println(t); }
}
class Box<T> {
   T value;
   Box(T value) { this.value = value; }
   <R> R convert(Function<T, R> f) { return f.apply(value); }
   <U> U same(U u) { return u; }
   int test() { return this.<Integer>same(7); }
}

/**::
 * Explicit type arguments: arguments which don't fit, bounds, number of type arguments, primitive types, wildcards
 * { "expectedCompilationErrors": [{"id": "cantFindMethod", "line": 5}, {"id": "typeArgumentDoesNotFitBound", "line": 6}, {"id": "wrongNumberOfTypeArgumentsOfMethod", "line": 7}, {"id": "noPrimitiveTypeForGenericParameter", "line": 8}, {"id": "wildcardAsTypeArgumentOfMethod", "line": 9}] }
 */
Util.<String>id(5);
Util.<String>num("x");
Util.<String, Integer>id("x");
Util.<int>id(5);
Util.<?>id(5);
class Util {
   static <T> T id(T t) { return t; }
   static <T extends Number> void num(T t) { }
}

/**::
 * Explicit type arguments of non-generic methods are ignored (as in java)
 * { "expectedOutput": "1\n" }
 */
List<String> l = new ArrayList<>();
l.<Integer>add("x");
println(l.size());

/**::
 * Wildcard type arguments of arguments are captured: a type parameter inferred only from ? (or ? extends X) becomes this wildcard
 * { "expectedOutput": "3\n[x, y]\n7\n", "expectedWarnings": [] }
 */
List<? extends Number> numbers = List.of(3, 4);
Number n = Util.first(numbers);
println(n);
Agg<String, ?, List<String>> agg = Aggs.toList();
List<String> result = Util.run(List.of("x", "y"), agg);
println(result);
Box<?> box = new Box<>(7);
println(Util.unbox(box));

interface Agg<T, A, R> {
   A start();
   A add(A a, T t);
   R finish(A a);
}

class Aggs {
   static <T> Agg<T, ?, List<T>> toList() {
      return new Agg<T, ArrayList<T>, List<T>>() {
         public ArrayList<T> start() { return new ArrayList<>(); }
         public ArrayList<T> add(ArrayList<T> a, T t) { a.add(t); return a; }
         public List<T> finish(ArrayList<T> a) { return a; }
      };
   }
   static <T, U, A, R> Agg<T, ?, R> mapping(Function<? super T, ? extends U> f, Agg<? super U, A, R> downstream) {
      return null;
   }
   static <T, K, A, D> Agg<T, ?, Map<K, D>> grouping(Function<? super T, ? extends K> classifier, Agg<? super T, A, D> downstream) {
      return null;
   }
   static <T, K, D, A, M extends Map<K, D>> Agg<T, ?, M> grouping(Function<? super T, ? extends K> classifier, Supplier<M> mapFactory, Agg<? super T, A, D> downstream) {
      return null;
   }
}

class Util {
   static <T> T first(List<T> list) { return list.get(0); }
   static <A> Object unbox(Box<A> box) { return box.value; }
   static <T, A, R> R run(List<T> elements, Agg<? super T, A, R> agg) {
      A a = agg.start();
      for (T t : elements) a = agg.add(a, t);
      return agg.finish(a);
   }
   static <T, A, R> R collect(List<T> elements, Agg<? super T, A, R> agg) { return null; }
}

class Box<T> {
   T value;
   Box(T value) { this.value = value; }
}

/**::
 * Nested generic calls as arguments: a generic call whose type is only known after a lambda argument has been
 * compiled (Aggs.toList() needs U = String from p -> p.name()), type parameters of the bound of a type parameter
 * (M extends Map<K, D>) for a constructor reference
 * { "expectedOutput": "ok\n", "expectedWarnings": [] }
 */
List<P> ps = List.of(new P("a", 1));
Map<Integer, List<String>> m1 = Util.collect(ps, Aggs.grouping(p -> p.age(), Aggs.mapping(p -> p.name(), Aggs.toList())));
var m2 = Util.collect(ps, Aggs.grouping(P::age, TreeMap::new, Aggs.mapping(P::name, Aggs.toList())));
TreeMap<Integer, List<String>> m2Typed = m2;
var m3 = Util.collect(ps, Aggs.grouping(P::name, Aggs.mapping(p -> p.age() * 2, Aggs.toList())));
Map<String, List<Integer>> m3Typed = m3;
println("ok");

record P(String name, int age) {}

interface Agg<T, A, R> { }

class Aggs {
   static <T> Agg<T, ?, List<T>> toList() { return null; }
   static <T, U, A, R> Agg<T, ?, R> mapping(Function<? super T, ? extends U> f, Agg<? super U, A, R> downstream) { return null; }
   static <T, K, A, D> Agg<T, ?, Map<K, D>> grouping(Function<? super T, ? extends K> classifier, Agg<? super T, A, D> downstream) { return null; }
   static <T, K, D, A, M extends Map<K, D>> Agg<T, ?, M> grouping(Function<? super T, ? extends K> classifier, Supplier<M> mapFactory, Agg<? super T, A, D> downstream) { return null; }
}

class Util {
   static <T, A, R> R collect(List<T> elements, Agg<? super T, A, R> agg) { return null; }
}

/**::
 * Method reference to an instance method whose receiver doesn't fit to the first parameter of the function type
 * { "expectedCompilationErrors": [{"id": "methodReferenceReceiverDoesNotFit", "line": 5}] }
 */
Function<Integer, Integer> f = String::length;
