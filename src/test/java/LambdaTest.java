/**::
 * Lambda syntax variants: no parameters, one parameter without brackets, typed parameters, expression and block body
 */

Supplier fortyTwo = () -> 42;
assertEquals(42, fortyTwo.get(), "lambda without parameters");

IntOperation doubleIt = x -> x * 2;
assertEquals(14, doubleIt.apply(7), "one parameter without brackets");

IntOperation square = (x) -> x * x;
assertEquals(49, square.apply(7), "one parameter with brackets");

IntBinaryOperation add = (int a, int b) -> a + b;
assertEquals(5, add.apply(2, 3), "typed parameters");

IntBinaryOperation max = (a, b) -> {
   if (a > b) {
      return a;
   }
   return b;
};
assertEquals(9, max.apply(9, 4), "block body with several statements");
assertEquals(8, max.apply(3, 8), "block body with several statements");

interface Supplier {
   int get();
}

interface IntOperation {
   int apply(int x);
}

interface IntBinaryOperation {
   int apply(int a, int b);
}

/**::
 * Lambdas with built-in functional interfaces Function, Predicate, Consumer, BiConsumer, Comparator and Runnable
 */

Function<Integer, Integer> plusOne = n -> n + 1;
assertEquals(6, plusOne.apply(5), "Function<Integer, Integer>");

Function<String, Integer> length = s -> s.length();
assertEquals(5, length.apply("Hello"), "Function<String, Integer>");

Predicate<String> isEmpty = s -> s.length() == 0;
assertTrue(isEmpty.test(""), "Predicate<String>");
assertFalse(isEmpty.test("x"), "Predicate<String>");

ArrayList<String> collected = new ArrayList<>();
Consumer<String> collector = s -> {
   collected.add(s);
};
collector.accept("a");
collector.accept("b");
assertEquals(2, collected.size(), "Consumer<String>");

HashMap<String, Integer> map = new HashMap<>();
BiConsumer<String, Integer> putter = (k, v) -> {
   map.put(k, v);
};
putter.accept("one", 1);
assertEquals(1, map.get("one"), "BiConsumer<String, Integer>");

Comparator<String> byLength = (s1, s2) -> s1.length() - s2.length();
assertTrue(byLength.compare("ab", "abc") < 0, "Comparator<String>");

int[] runCount = {0};
Runnable r = () -> {
   runCount[0]++;
};
r.run();
r.run();
assertEquals(2, runCount[0], "Runnable");

/**::
 * Lambdas capture local variables, parameters and fields of the enclosing object
 */

int base = 10;
IntOperation addBase = x -> x + base;
assertEquals(15, addBase.apply(5), "capture local variable");

Multiplier m = new Multiplier(3);
IntOperation times = m.createOperation(2);
assertEquals(30, times.apply(5), "capture parameter of enclosing method and field of enclosing object");

m.factor = 4;
assertEquals(40, times.apply(5), "lambda reads current value of field of enclosing object");

assertEquals(12, m.applyTwice(x -> x + m.factor), "lambda passed as parameter");

Holder h = new Holder();
Runnable incrementer = () -> {
   h.value++;
};
incrementer.run();
incrementer.run();
assertEquals(2, h.value, "lambda changes field of captured object");

interface IntOperation {
   int apply(int x);
}

class Holder {
   int value = 0;
}

class Multiplier {
   int factor;

   Multiplier(int factor) {
      this.factor = factor;
   }

   IntOperation createOperation(int extra) {
      IntOperation op = x -> x * factor * extra;
      return op;
   }

   int applyTwice(IntOperation op) {
      return op.apply(op.apply(4));
   }
}

/**::
 * Lambda inside a method calls methods of the enclosing object
 */

Greeter g = new Greeter("Hello");
assertEquals("Hello Anna!", g.greeting().apply("Anna"), "lambda calls method of enclosing object");

class Greeter {
   String word;

   Greeter(String word) {
      this.word = word;
   }

   String punctuate(String s) {
      return s + "!";
   }

   Function<String, String> greeting() {
      Function<String, String> f = name -> punctuate(word + " " + name);
      return f;
   }
}

/**::
 * Each lambda created inside a loop captures its own value
 */

ArrayList<Supplier> suppliers = new ArrayList<>();
for (int i = 0; i < 3; i++) {
   int copy = i;
   suppliers.add(() -> copy * 10);
}
assertEquals(0, suppliers.get(0).get(), "first lambda");
assertEquals(10, suppliers.get(1).get(), "second lambda");
assertEquals(20, suppliers.get(2).get(), "third lambda");

interface Supplier {
   int get();
}

/**::
 * Lambdas returned from methods (higher order functions)
 */

IntOperation add5 = makeAdder(5);
IntOperation add7 = makeAdder(7);
assertEquals(15, add5.apply(10), "lambda returned from method");
assertEquals(17, add7.apply(10), "second lambda returned from same method has its own captured value");

IntOperation composed = compose(add5, x -> x * 2);
assertEquals(30, composed.apply(10), "composition of lambdas");

IntOperation makeAdder(int n) {
   IntOperation adder = x -> x + n;
   return adder;
}

IntOperation compose(IntOperation f, IntOperation g) {
   IntOperation composition = x -> g.apply(f.apply(x));
   return composition;
}

interface IntOperation {
   int apply(int x);
}

/**::
 * Lambda expression directly inside return statement
 */

assertEquals(35, new Factory().times7().apply(5), "return lambda without captured variables");
assertEquals(15, new Factory().adder(5).apply(10), "return lambda which captures parameter");
assertEquals(12, timesThree().apply(4), "top level method returns lambda");

IntOperation timesThree() {
   return x -> x * 3;
}

interface IntOperation {
   int apply(int x);
}

class Factory {
   IntOperation times7() {
      return x -> x * 7;
   }

   IntOperation adder(int n) {
      return x -> x + n;
   }
}

/**::
 * Lambda returning lambda
 */

CurriedAdder curriedAdd = a -> b -> a + b;
IntOperation add3 = curriedAdd.add(3);
assertEquals(7, add3.apply(4), "lambda returning lambda");
assertEquals(13, curriedAdd.add(10).apply(3), "lambda returning lambda");

interface IntOperation {
   int apply(int x);
}

interface CurriedAdder {
   IntOperation add(int a);
}

/**::
 * Lambdas stored in fields and collections
 */

Calculator calc = new Calculator();
assertEquals(7, calc.calculate("+", 3, 4), "lambda stored in HashMap");
assertEquals(12, calc.calculate("*", 3, 4), "lambda stored in HashMap");
assertEquals(-1, calc.calculate("-", 3, 4), "lambda stored in HashMap");
assertEquals(9, calc.defaultOperation.apply(4, 5), "lambda in field initializer");

IntOperation[] ops = new IntOperation[2];
ops[0] = x -> x + 1;
ops[1] = x -> x * x;
assertEquals(16, ops[1].apply(ops[0].apply(3)), "lambdas stored in array elements");

interface IntOperation {
   int apply(int x);
}

interface BinaryOperation {
   int apply(int a, int b);
}

class Calculator {
   HashMap<String, BinaryOperation> operations = new HashMap<>();
   BinaryOperation defaultOperation = (a, b) -> a + b;

   Calculator() {
      operations.put("+", (a, b) -> a + b);
      operations.put("-", (a, b) -> a - b);
      operations.put("*", (a, b) -> a * b);
   }

   int calculate(String operator, int a, int b) {
      return operations.get(operator).apply(a, b);
   }
}

/**::
 * Lambdas inside array literal
 */

IntOperation[] ops = {x -> x + 1, x -> x * x, x -> -x};
assertEquals(3, ops.length, "length of array literal with lambdas");
int value = 3;
for (IntOperation op : ops) {
   value = op.apply(value);
}
assertEquals(-16, value, "lambdas stored in array literal");

interface IntOperation {
   int apply(int x);
}

/**::
 * Generic functional interface and functional interface with default method
 */

Transformer<String, Integer> parser = s -> Integer.parseInt(s);
assertEquals(42, parser.transform("42"), "generic functional interface");

Transformer<Integer, String> stars = n -> {
   String s = "";
   for (int i = 0; i < n; i++) s = s + "*";
   return s;
};
assertEquals("***", stars.transform(3), "generic functional interface with block body");

Check positive = n -> n > 0;
assertTrue(positive.check(5), "lambda implements abstract method");
assertTrue(positive.negate(-5), "default method of functional interface calls lambda");

interface Transformer<T, R> {
   R transform(T t);
}

interface Check {
   boolean check(int n);

   default boolean negate(int n) {
      return !check(n);
   }
}

/**::
 * Lambdas with collections: forEach, sort and stream
 */

ArrayList<String> names = new ArrayList<>();
names.add("Charlie");
names.add("Al");
names.add("Bob");

ArrayList<String> upper = new ArrayList<>();
names.forEach(name -> {
   upper.add(name.toUpperCase());
});
assertEquals("CHARLIE", upper.get(0), "forEach with lambda");

names.sort((a, b) -> a.length() - b.length());
assertEquals("Al", names.get(0), "sort with lambda");
assertEquals("Charlie", names.get(2), "sort with lambda");

assertEquals(2, names.stream().filter(n -> n.length() <= 3).count(), "stream filter with lambda");

/**::
 * Lambda with expression body for functional interface with return type void
 */

Counter counter = new Counter();
Runnable increment = () -> counter.increment();
increment.run();
increment.run();
assertEquals(2, counter.value, "expression body calls method with return type void");

ArrayList<String> list = new ArrayList<>();
Consumer<String> adder = s -> list.add(s);
adder.accept("x");
assertEquals(1, list.size(), "expression body calls method with return value which is discarded");

class Counter {
   int value = 0;

   void increment() {
      value++;
   }
}

/**::
 * Error: lambda has wrong number of parameters
 * { "expectedCompilationError": {"id": "lambdaFunctionWrongParameterCount", "line": 5}}
 */
IntOperation op = (a, b) -> a + b;

interface IntOperation {
   int apply(int x);
}

/**::
 * Error: lambda is assigned to variable whose type is no functional interface
 * { "expectedCompilationError": {"id": "lambdaFunctionHereNotPossible", "line": 5}}
 */
String s = x -> x;

/**::
 * Error: type of lambda parameter doesn't fit to functional interface
 * { "expectedCompilationError": {"id": "lambdaFunctionWrongParameterType", "line": 5}}
 */
IntOperation op = (String x) -> 1;

interface IntOperation {
   int apply(int x);
}

/**::
 * Error: lambda returns value of wrong type
 * { "expectedCompilationError": {"id": "wrongReturnValueType", "line": 5}}
 */
IntOperation op = x -> "text";

interface IntOperation {
   int apply(int x);
}

/**::
 * Error: lambda with block body misses return statement
 * { "expectedCompilationError": {"id": "returnStatementMissing"}}
 */
IntOperation op = x -> {
   int y = x * 2;
};

interface IntOperation {
   int apply(int x);
}

/**::
 * print/println as expression body of a lambda whose functional interface method returns void
 * { "expectedOutput": "Hello\n42 ", "expectedWarnings": [] }
 */
Runnable r = () -> println("Hello");
r.run();

IntPrinter p = x -> print(x + " ");
p.printInt(42);

interface IntPrinter {
   void printInt(int x);
}

/**::
 * Several lambda functions which capture variables in one statement
 */
interface NumberSupplier {
    int get();
}

int combine(NumberSupplier a, NumberSupplier b) { return a.get() * 10 + b.get(); }

int x = 1;
int y = 2;
assertEquals(12, combine(() -> x, () -> y), "each lambda function gets its own class");

/**::
 * Method references to static methods, to instance methods of the first parameter and to constructors
 * { "expectedOutput": "4 3 6 |PEAR FIG BANANA |banana pear\n42\n1\n7\ntrue false\nAda nobody\n1\n5\n" }
 */
List<String> words = new ArrayList<>();
words.add("pear"); words.add("fig"); words.add("banana");
words.stream().map(String::length).forEach(n -> print(n + " "));
print("|");
words.stream().map(String::toUpperCase).forEach(w -> print(w + " "));
print("|");
words.sort(String::compareTo);
println(words.get(0) + " " + words.get(2));

Function<String, Integer> parse = Integer::parseInt;
println(parse.apply("41") + 1);

List<Integer> numbers = new ArrayList<>();
numbers.add(3); numbers.add(4); numbers.add(7);
println(numbers.stream().filter(RefUtil::isEven).count());
Comparator<Integer> descending = RefUtil::compareDescending;
numbers.sort(descending);
println(numbers.get(0));
Predicate<String> empty = String::isEmpty;
println(empty.test("") + " " + empty.test("x"));

Function<String, RefPerson> create = RefPerson::new;
RefFactory<RefPerson> noName = RefPerson::new;
println(create.apply("Ada").name + " " + noName.create().name);
RefFactory<ArrayList<String>> listFactory = ArrayList::new;
ArrayList<String> list = listFactory.create();
list.add("x");
println(list.size());

List<String> twoWords = new ArrayList<>();
twoWords.add("ab"); twoWords.add("cde");
List<Integer> lengths = RefUtil.mapAll(twoWords, String::length);
println(lengths.get(0) + lengths.get(1));

interface RefFactory<T> { T create(); }

class RefPerson {
   String name;
   RefPerson() { name = "nobody"; }
   RefPerson(String name) { this.name = name; }
}

class RefUtil {
   static boolean isEven(int n) { return n % 2 == 0; }
   static int compareDescending(Integer a, Integer b) { return b - a; }
   static <T, R> List<R> mapAll(List<T> list, Function<T, R> f) {
      List<R> result = new ArrayList<>();
      for (T t : list) result.add(f.apply(t));
      return result;
   }
}

/**::
 * Method references to instance methods of an object: the object is evaluated only once
 * { "expectedOutput": "2\n2\n1 2\n0ab\n1ab\nP:a\nP:b\nPrinter a\nPrinter b\nSub a\nSub b\ntrue false\n" }
 */
ArrayList<String> source = new ArrayList<>();
source.add("a"); source.add("b");
Collection<String> collection = new ArrayList<>();
source.forEach(collection::add);
println(collection.size());

RefCounter counter = new RefCounter();
source.forEach(counter::count);
println(counter.n);

RefHolder holder = new RefHolder();
Consumer<String> consumer = holder.next()::count;
consumer.accept("x"); consumer.accept("y");
println(holder.calls + " " + holder.counter.n);

for (int i = 0; i < 2; i++) {
   RefText text = new RefText("" + i);
   source.forEach(text::append);
   println(text.text);
}

new RefPrinter().run(source);
new RefSubPrinter().run2(source);

String s = "hello";
Function<String, Boolean> startsWith = s::startsWith;
println(startsWith.apply("he") + " " + startsWith.apply("x"));

class RefCounter {
   int n = 0;
   void count(String s) { n++; }
}
class RefHolder {
   int calls = 0;
   RefCounter counter = new RefCounter();
   RefCounter next() { calls++; return counter; }
}
class RefText {
   String text;
   RefText(String start) { text = start; }
   void append(String s) { text += s; }
}
class RefPrinter {
   String prefix = "P:";
   void show(String s) { println(prefix + s); }
   void describe(String s) { println("Printer " + s); }
   void run(List<String> list) { list.forEach(this::show); }
}
class RefSubPrinter extends RefPrinter {
   void describe(String s) { println("Sub " + s); }
   void run2(List<String> list) { list.forEach(super::describe); list.forEach(this::describe); }
}

/**::
 * Method reference with object null throws NullPointerException when it is evaluated
 */
String nothing = null;
try {
   Predicate<String> p = nothing::equals;
   fail("NullPointerException expected");
} catch (NullPointerException e) {
   assertCodeReached("NullPointerException when method reference is evaluated");
}

/**::
 * Method references are only possible where a functional interface is expected
 * { "expectedCompilationErrors": [{"id": "methodReferenceHereNotPossible", "line": 6}, {"id": "cantFindMethod", "line": 7}, {"id": "constructorReferenceNeedsClass", "line": 8}] }
 */
ArrayList<String> list = new ArrayList<>();
Object o = String::length;
list.forEach(list::nonExisting);
Function<String, Integer> f = list::new;


/**::
 * break and continue inside a lambda body don't jump out of the enclosing loop
 * { "expectedCompilationErrors": [{"id": "breakNotExpected", "line": 6}, {"id": "continueNotExpected", "line": 7}] }
 */
for (int i = 0; i < 3; i++) {
    Runnable r = () -> { break; };
    Runnable s = () -> { continue; };
}

/**::
 * Loops inside a lambda body inside a loop
 */
int total = 0;
for (int i = 0; i < 3; i++) {
    Function<Integer, Integer> f = (n) -> {
        int s = 0;
        for (int j = 0; j < 10; j++) {
            if (j == n) break;
            s += j;
        }
        return s;
    };
    total += f.apply(4);
    if (i == 1) break;
}
assertEquals(12, total, "break in lambda body leaves the loop in the lambda body");


/**::
 * Casts of lambda functions and method references: the cast type is their target type
 * { "expectedOutput": "3\n4\n6\n8\n123!\n" }
 */
println(((Function<Integer, Integer>) n -> n + 1).apply(2));
println(((Function<String, Integer>) String::length).apply("abcd"));
Object o = (Function<Integer, Integer>) (n -> n * 3);
println(((Function<Integer, Integer>) o).apply(2));
Runnable r = (() -> println(8));
r.run();
ArrayList<Integer> list = new ArrayList<>();
list.add(1); list.add(2); list.add(3);
list.forEach((e -> print(e)));
println("!");

/**::
 * A lambda function can't be cast to a type which isn't a functional interface
 * { "expectedCompilationError": {"id": "lambdaFunctionHereNotPossible", "line": 5} }
 */
Object o = (String) (x -> x);


/**::
 * Objects of lambda functions are instances of their functional interface (instanceof, casts at runtime)
 * { "expectedOutput": "true false\n\n5\n" }
 */
Function<Integer, Integer> f = n -> n + 1;
Object o = f;
print(o instanceof Function);
println(" " + (o instanceof Runnable));
println();
Function<Integer, Integer> g = (Function<Integer, Integer>) o;
println(g.apply(4));


/**::
 * Array constructor references: int[]::new, String[]::new, int[][]::new
 * { "expectedOutput": "3 0\n4 x null\n2 null\n5\n" }
 */
Function<Integer, int[]> f = int[]::new;
int[] a = f.apply(3);
println(a.length + " " + a[0]);

Function<Integer, String[]> g = String[]::new;
String[] sa = g.apply(4);
sa[0] = "x";
println(sa.length + " " + sa[0] + " " + sa[1]);

IntArrayMaker mk = int[][]::new;
int[][] m = mk.make(2);
println(m.length + " " + m[0]);

Function<Integer, java.lang.String[]> h = java.lang.String[]::new;
println(h.apply(5).length);

interface IntArrayMaker { int[][] make(int n); }


/**::
 * An array constructor reference needs a functional interface whose method has one parameter
 * { "expectedCompilationErrors": [{"id": "arrayConstructorReferenceNeedsOneParameter", "line": 5}] }
 */
Maker m = int[]::new;
interface Maker { int[] make(); }

/**::
 * Functional interfaces: Supplier, BiFunction, UnaryOperator, BinaryOperator, BiPredicate, int specializations
 * { "expectedOutput": "sup 7 HI 12 true\nx3 9 true 6 [3]\n11 11 false true true\n" }
 */
Supplier<String> sup = () -> "sup";
BiFunction<Integer, Integer, Integer> add = (x, y) -> x + y;
UnaryOperator<String> upper = s -> s.toUpperCase();
BinaryOperator<Integer> mul = (x, y) -> x * y;
BiPredicate<String, Integer> hasLength = (s, n) -> s.length() == n;
println(sup.get() + " " + add.apply(3, 4) + " " + upper.apply("hi") + " " + mul.apply(3, 4) + " " + hasLength.test("abc", 3));
IntFunction<String> f = i -> "x" + i;
ToIntFunction<String> len = s -> s.length() * 3;
IntPredicate even = i -> i % 2 == 0;
IntUnaryOperator twice = i -> 2 * i;
IntBinaryOperator plus = (a, b) -> a + b;
List<Integer> list = new ArrayList<>();
IntConsumer collect = i -> list.add(i);
collect.accept(3);
println(f.apply(3) + " " + len.applyAsInt("abc") + " " + even.test(4) + " " + twice.applyAsInt(plus.applyAsInt(1, 2)) + " " + list);
Function<Integer, Integer> inc = x -> x + 1;
Function<Integer, Integer> dbl = x -> x * 2;
Predicate<String> empty = s -> s.isEmpty();
println(inc.apply(10) + " " + inc.andThen(dbl).compose(dbl).apply(5) / 2 + " " + empty.negate().test("") + " " + empty.or(s -> s.length() > 2).test("abc") + " " + Predicate.not(empty).and(s -> true).test("a"));

/**::
 * Comparator: comparing, thenComparing, reversed, comparingInt, comparingDouble, naturalOrder, reverseOrder
 * { "expectedOutput": "[a, bb, ccc]\n[ccc, bb, a]\n[Bob 20, Eve 20, Al 30]\n[Al 30, Bob 20, Eve 20]\n[Al 30, Eve 20, Bob 20]\n[1, 2, 3] [3, 2, 1]\n[Bob 20, Eve 20, Al 30]\n" }
 */
List<String> l = new ArrayList<>(List.of("bb", "a", "ccc"));
l.sort(Comparator.comparing(x -> x.length()));
println(l);
l.sort(Comparator.comparing((String x) -> x.length()).reversed());
println(l);
List<P> ps = new ArrayList<>(List.of(new P("Eve", 20), new P("Al", 30), new P("Bob", 20)));
ps.sort(Comparator.comparingInt((P p) -> p.age).thenComparing(p -> p.name));
println(ps);
ps.sort(Comparator.comparing(P::getName));
println(ps);
Comparator<P> byAge = (a, b) -> a.age - b.age;
ps.sort(byAge.reversed().thenComparing(Comparator.comparing(P::getName).reversed()));
println(ps);
List<Integer> n = new ArrayList<>(List.of(3, 1, 2));
n.sort(Comparator.naturalOrder());
String sorted = n.toString();
n.sort(Comparator.reverseOrder());
println(sorted + " " + n);
ps.sort(Comparator.comparingDouble((P p) -> p.age * 1.5).thenComparing(P::getName));
println(ps);
class P {
    String name; int age;
    P(String name, int age) { this.name = name; this.age = age; }
    String getName() { return name; }
    public String toString() { return name + " " + age; }
}

/**::
 * Overload resolution: lambda functions and method references only fit to functional interfaces of the same arity
 * { "expectedOutput": "runnable function bifunction\nfunction static bifunction\n" }
 */
println(m(() -> {}) + " " + m(x -> x) + " " + m((x, y) -> x));
println(m(Q::twice) + " " + n(Q::sum) + " " + p(Q::plus));
String m(Runnable r) { return "runnable"; }
String m(Function<Integer, Integer> f) { return "function"; }
String m(BiFunction<Integer, Integer, Integer> f) { return "bifunction"; }
String n(Supplier<Integer> s) { return "supplier"; }
String n(BinaryOperator<Integer> f) { return "static"; }
String p(Function<Q, Integer> f) { return "function"; }
String p(BiFunction<Q, Integer, Integer> f) { return "bifunction"; }
class Q {
    int v;
    static int sum(int a, int b) { return a + b; }
    static int twice(int a) { return 2 * a; }
    Integer plus(Integer other) { return v + other; }
}
