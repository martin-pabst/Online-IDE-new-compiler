/**
 * Programs whose steps are fused at full speed, see src/compiler/common/interpreter/StepFuser.ts. (Each java test runs with
 * fine steps and with fused steps. The results, the step counts and the stack traces have to be the same.)
 */

/**::
 * Variables of the main program in loops, also if they are accessible in another way
 * {"expectedOutput": "4950 100\n30 30\n2 3\n"}
 */
int sum = 0;
int count = 0;
for (int i = 0; i < 100; i++) { sum += i; count++; }
println(sum + " " + count);

class Box { int sum = 0; Box other; }
Box box = new Box();
box.other = box;
for (int i = 0; i < 10; i++) { box.sum++; box.other.sum += 2; }
println(box.sum + " " + box.other.sum);

int a = 1, b = 2;
for (int i = 0; i < 3; i++) { (a) = b; b = 5 - (a); }
println(a + " " + b);


/**::
 * Fields of this in loops: other references to the same object
 */
class Counter {
   int n = 0;
   int m = 0;
   void viaOther(Counter other) {
      for (int i = 0; i < 10; i++) { this.n++; other.n++; m += n; }
   }
   void viaThis() {
      for (int i = 0; i < 10; i++) { this.n++; n += 2; --this.n; }
   }
   void viaLocalVariable() {
      var me = this;
      for (int i = 0; i < 10; i++) { n++; me.n = me.n * 2 - n; }
   }
   String viaJson() {
      String s = "";
      for (int i = 0; i < 3; i++) { n = i; s = toJson(); }
      return s;
   }
}
Counter c = new Counter();
c.viaOther(c);
assertEquals(20, c.n, "n after viaOther");
assertEquals(110, c.m, "m after viaOther");
c.viaOther(new Counter());
assertEquals(30, c.n, "n after viaOther with another object");
c.viaThis();
assertEquals(50, c.n, "n after viaThis");
c.viaLocalVariable();
assertEquals(60, c.n, "n after viaLocalVariable");
assertTrue(c.viaJson().contains("2"), "toJson has to see the current values");


/**::
 * Fields of an enclosing object and of this with the same name
 */
class Outer {
   int x = 0;
   int y = 0;
   class Inner {
      int x = 0;
      void count() {
         for (int i = 0; i < 5; i++) { x++; Outer.this.x += 10; y += x; }
      }
   }
   void test() {
      Inner inner = new Inner();
      inner.count();
      inner.count();
      assertEquals(10, inner.x, "inner x");
      assertEquals(100, x, "outer x");
      assertEquals(55, y, "outer y");
   }
}
new Outer().test();


/**::
 * break, continue, switch and nested loops
 * {"expectedOutput": "0 1 3 4 6 7 | 46 | abcbccdd | 12\n"}
 */
String s = "";
for (int i = 0; i < 10; i++) {
   if (i % 3 == 2) continue;
   if (i > 7) break;
   s += i + " ";
}
int n = 0;
for (int i = 0; ; i++) {
   int j = 0;
   while (true) {
      if (j++ > i) break;
      if (j == 2) continue;
      n += j;
   }
   if (i > 4) break;
}
String t = "";
for (int i = 0; i < 4; i++) {
   switch (i) {
      case 0: t += "a";
      case 1: t += "b";
      case 2: t += "c"; break;
      default: t += "d";
   }
}
t += "d";
int k = 0;
do { k += 2; if (k == 4) continue; k++; } while (k < 10);
println(s + "| " + n + " | " + t + " | " + k);


/**::
 * Exceptions in loops: variables have their current values in catch and finally blocks
 * {"expectedOutput": "5 3 0\n5 3 25\n5 4 30\n"}
 */
class A {
   int field = 0;
   int f(int[] a) {
      int local = 0;
      int finallyCount = 0;
      try {
         for (int i = 0; i < 10; i++) {
            local++;
            field += a[i];
         }
      } catch (IndexOutOfBoundsException e) {
         println(local + " " + field + " " + finallyCount);
      }
      field = 3;
      local = 0;
      try {
         while (true) {
            try {
               local++;
               if (local == 5) throw new RuntimeException("a");
            } finally {
               finallyCount += local + 2;
            }
         }
      } catch (RuntimeException e) {
         println(local + " " + field + " " + finallyCount);
      }
      for (int i = 0; i < 4; i++) {
         try {
            if (i == 2) return finallyCount;
         } finally {
            field = i + 2;
         }
      }
      return -1;
   }
}
A a1 = new A();
int result = a1.f(new int[]{1, 1, 1, 0});
println(5 + " " + a1.field + " " + (result + 5));


/**::
 * Small methods: conditions, local variables, changed parameters, return values
 */
class Leaf {
   int x = 5;
   String name;
   int conditional(int p) { if (p > 3) return x; int q = p * 2; p = q + 1; return p + q; }
   boolean isBig() { return x > 3 && name == null; }
   String getName() { return name; }
   void setName(String name) { this.name = name; }
   int inc() { return ++x; }
   static int twice(int a) { return 2 * a; }
   Leaf self() { return this; }
}
Leaf leaf = new Leaf();
int total = 0;
for (int i = 0; i < 6; i++) total += leaf.conditional(i) + Leaf.twice(i);
assertEquals(1 + 5 + 9 + 13 + 5 + 5 + 30, total, "sum of the return values");
assertTrue(leaf.isBig(), "isBig");
assertTrue(leaf.getName() == null, "return value null");
leaf.self().setName("abc");
assertEquals("abc", leaf.self().getName(), "getName");
assertEquals(13, leaf.inc() + leaf.inc(), "inc");


/**::
 * Small methods: overridden ones, default methods, lambda functions, constructors of inner classes
 * {"expectedOutput": "1.0 4.0 hello default 7 12 3\n"}
 */
interface Figure { double area(); default String text() { return "default"; } }
class Square implements Figure { double a; Square(double a) { this.a = a; } public double area() { return a * a; } public String text() { return "hello"; } }
class Unit implements Figure { public double area() { return 1; } }
class Holder {
   int base = 5;
   class Part { int v; Part(int v) { this.v = v + base; } int get() { return v; } }
   int make() { return new Part(2).get(); }
}
Figure[] shapes = {new Unit(), new Square(2)};
String line = "";
for (int i = 0; i < 2; i++) line += shapes[i].area() + " ";
for (int i = 1; i >= 0; i--) line += shapes[i].text() + " ";
line += new Holder().make() + " ";
int offset = 10;
Function<Integer, Integer> add = v -> v + offset;
line += add.apply(2) + " ";
interface Source { int get(); }
Source three = () -> 3;
println(line + three.get());


/**::
 * Exceptions in small methods: the stack trace contains them, the caller catches them
 * {"expectedOutput": "ArithmeticException\nleaf\n"}
 */
class Thrower {
   int divide(int a, int b) { return a / b; }
   int check(int a) { if (a > 1) throw new RuntimeException("leaf"); return a; }
}
Thrower thrower = new Thrower();
try { for (int i = 3; i > -5; i--) thrower.divide(10, i); } catch (ArithmeticException e) { println("ArithmeticException"); }
try { for (int i = 0; i < 5; i++) thrower.check(i); } catch (RuntimeException e) { println(e.getMessage()); }


/**::
 * instanceof with pattern variable in a loop
 * {"expectedOutput": "ab 15\n"}
 */
class Animal { }
class Dog extends Animal { String name = "a"; }
class Cat extends Animal { int lives = 7; }
Animal[] animals = {new Dog(), new Cat(), null, new Dog(), new Cat()};
String names = "";
int lives = 1;
for (int i = 0; i < animals.length; i++) {
   if (animals[i] instanceof Dog d) { names += d.name; d.name = "b"; }
   else if (animals[i] instanceof Cat c && c.lives > 3) { lives += c.lives; }
}
println("ab".equals(names + "b") || names.equals("aa") ? "ab " + lives : names);


/**::
 * Strings which look like generated code
 * {"expectedOutput": "__s[__sb + 1] .$f_n let x = 1; 10\n"}
 */
int n = 0;
String code = "";
for (int i = 0; i < 10; i++) { n++; code = "__s[__sb + 1] .$f_n let x = 1; "; }
println(code + n);


/**::
 * Locks and assertions in loops
 */
class Account {
   int balance = 0;
   synchronized void deposit(int d) { balance += d; }
   void depositTwice(int d) { for (int i = 0; i < 2; i++) { synchronized (this) { deposit(d); } } }
   public boolean equals(Object o) { return o instanceof Account a && a.balance == balance; }
}
Account account1 = new Account();
Account account2 = new Account();
for (int i = 1; i < 10; i++) {
   account1.depositTwice(i);
   account2.deposit(2 * i);
   assertEquals(i * (i + 1), account1.balance, "balance");
   assertEquals(account2, account1, "equals is a method of the program");
   assertTrue(account1.balance > 0, "positive");
}
