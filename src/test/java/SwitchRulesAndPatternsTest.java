/**::
 * switch statement with switch rules: no fall-through, several constants per label
 * { "expectedOutput": "one two-three two-three other end\n" }
 */
for (int i = 1; i <= 4; i++) {
  switch (i) {
    case 1 -> System.out.print("one ");
    case 2, 3 -> { System.out.print("two-three "); }
    default -> System.out.print("other ");
  }
}
System.out.println("end");

/**::
 * switch expression with int, String and enum selectors
 * { "expectedOutput": "10 20 0 | 1 2 3 | warm cold\n" }
 */
enum Season { SPRING, SUMMER, AUTUMN, WINTER }
String r = "";
for (int i = 1; i <= 3; i++) {
  int v = switch (i) { case 1 -> 10; case 2 -> 20; default -> 0; };
  r += v + " ";
}
r += "| ";
for (String s : new String[]{"a", "b", "c"}) {
  r += switch (s) { case "a" -> 1; case "b" -> 2; default -> 3; } + " ";
}
r += "| ";
Season se = Season.SUMMER;
String w = switch (se) { case SPRING, SUMMER -> "warm"; case AUTUMN, WINTER -> "cold"; };
r += w + " " + switch (Season.WINTER) { case SUMMER -> "warm"; default -> "cold"; };
System.out.println(r);

/**::
 * yield in blocks of switch rules and in statement groups of switch expressions
 * { "expectedOutput": "6 neg 100\n" }
 */
int f(int x) {
  return switch (x) {
    case 0 -> 100;
    default -> {
      if (x < 0) yield -1;
      int sum = 0;
      for (int i = 1; i <= x; i++) sum += i;
      yield sum;
    }
  };
}
String g(int x) {
  return switch (x) {
    case -1:
      yield "neg";
    default:
      yield "other";
  };
}
System.out.println(f(3) + " " + g(f(-5)) + " " + f(0));

/**::
 * switch expression: type of standalone expression, target type, method calls in values
 * { "expectedOutput": "2.5 1.0 x 65 abc true\n" }
 */
double d = switch (2) { case 1 -> 1; default -> 2.5; };
Object o = switch (1) { case 1 -> 1.0; default -> "s"; };
char c = switch (3) { case 3 -> 'x'; default -> 'y'; };
int code = switch ("A") { case "A" -> 'A'; default -> 0; };
String text(String s) { return s + "c"; }
String s = switch (5) { case 5 -> text("ab"); default -> "no"; };
boolean b = switch (s.length()) { case 3 -> true; default -> false; };
System.out.println(d + " " + o + " " + c + " " + code + " " + s + " " + b);

/**::
 * pattern matching in switch with guards and null
 * { "expectedOutput": "big circle 5.0|small circle|square 2.0|null!|string hello|other 42|\n" }
 */
interface Shape { }
class Circle implements Shape { double r; Circle(double r) { this.r = r; } }
class Square implements Shape { double a; Square(double a) { this.a = a; } }
String describe(Object o) {
  return switch (o) {
    case null -> "null!";
    case Circle c when c.r > 3 -> "big circle " + c.r;
    case Circle c -> "small circle";
    case Square sq -> "square " + sq.a;
    case String str -> "string " + str;
    default -> "other " + o;
  };
}
Object[] objects = { new Circle(5), new Circle(1), new Square(2), null, "hello", 42 };
for (Object o : objects) System.out.print(describe(o) + "|");
System.out.println();

/**::
 * pattern switch statement with total pattern, guard calling a method
 * { "expectedOutput": "long word: elephant\nshort: cat\nnumber 7\nobject\n" }
 */
boolean isLong(String s) { return s.length() > 5; }
void show(Object o) {
  switch (o) {
    case String s when isLong(s) -> System.out.println("long word: " + s);
    case String s -> System.out.println("short: " + s);
    case Integer i -> System.out.println("number " + i);
    case Object x -> System.out.println("object");
  }
}
show("elephant"); show("cat"); show(7); show(new Object());

/**::
 * switch without case null throws NullPointerException
 * { "expectedOutput": "NPE NPE\n" }
 */
String s = null;
try { int x = switch (s) { case "a" -> 1; default -> 2; }; } catch (NullPointerException e) { System.out.print("NPE "); }
Object o = null;
try { switch (o) { case String str -> System.out.print("s"); default -> System.out.print("d"); } } catch (NullPointerException e) { System.out.println("NPE"); }

/**::
 * case null, default and Integer selector with constants and patterns
 * { "expectedOutput": "nd nd one big 50 small\n" }
 */
String h(Integer i) {
  return switch (i) {
    case 1 -> "one";
    case Integer j when j > 10 -> "big " + j;
    case null, default -> "nd";
  };
}
String k(Integer i) {
  return switch (i) {
    case Integer j when j > 100 -> "huge";
    case Integer j -> "small";
  };
}
System.out.println(h(null) + " " + h(5) + " " + h(1) + " " + h(50) + " " + k(3));

/**::
 * yield inside nested statements, switch statement inside switch expression, try/finally
 * { "expectedOutput": "f 3 x\n" }
 */
int m(int a) {
  return switch (a) {
    case 1 -> {
      try {
        if (a == 1) yield 3;
        yield 4;
      } finally {
        System.out.print("f ");
      }
    }
    default -> {
      switch (a) {
        case 2: yield 20;
        default: break;
      }
      yield 0;
    }
  };
}
String n(int a) {
  String result = "";
  for (int i = 0; i < 3; i++) {
    result = switch (i) { case 0 -> { int q = 0; while (q < 10) { q++; if (q == 5) break; } yield "y"; } default -> "x"; };
  }
  return result;
}
System.out.println(m(1) + " " + n(1));

/**::
 * switch expression inside expressions: evaluation order and nested switch expressions
 * { "expectedOutput": "a b c 123\n" }
 */
String log = "";
int v(String s, int x) { log += s + " "; return x; }
int total = v("a", 100) + switch (v("b", 2)) { case 2 -> switch (v("c", 1)) { case 1 -> 20; default -> 0; }; default -> 0; } + 3;
System.out.println(log + total);

/**::
 * enum with fields in switch statements (ordinals) and exhaustive enum switch expression
 * { "expectedOutput": "g g 2\n" }
 */
enum Col { RED(1), GREEN(2), BLUE(3); private int v; Col(int v) { this.v = v; } int v() { return v; } }
Col c = Col.GREEN;
switch (c) { case RED: System.out.print("r "); break; case GREEN: System.out.print("g "); break; case BLUE: System.out.print("b "); break; }
switch (c) { case RED -> System.out.print("r "); case GREEN -> System.out.print("g "); case BLUE -> System.out.print("b "); }
int val = switch (c) { case RED -> 1; case GREEN -> c.v(); case BLUE -> 3; };
System.out.println(val);

/**::
 * yield as identifier and lambda in switch rule
 * { "expectedOutput": "3 10\n" }
 */
int yield = 2;
yield = yield + 1;
interface F { int apply(int x); }
F fn = switch (yield) { case 3 -> x -> x * 5; default -> x -> x; };
System.out.println(yield + " " + fn.apply(2));

/**::
 * switch in class field initializer and lambda body
 * { "expectedOutput": "7 9\n" }
 */
interface G { int g(int x); }
class A {
  int f = switch (3) { case 3 -> 7; default -> 0; };
  G lam = x -> switch (x) { case 1 -> 9; default -> 0; };
}
A a = new A();
System.out.println(a.f + " " + a.lam.g(1));

/**::
 * errors: not exhaustive, yield outside, return/break inside switch expression, mixed labels
 * { "expectedCompilationErrors": [{"id": "switchNotExhaustive", "line": 5}, {"id": "yieldOutsideOfSwitchExpression", "line": 6}, {"id": "jumpOutOfSwitchExpression", "line": 8}, {"id": "switchExpressionBranchWithoutValue", "line": 9}, {"id": "mixedSwitchLabelKinds", "line": 10}, {"id": "jumpOutOfSwitchExpression", "line": 12}] }
 */
int x = switch (3) { case 1 -> 1; };
void p() { yield 3; }
int q(int y) {
  int r = switch (y) { case 1 -> { return 3; } default -> 0; };
  int z = switch (y) { case 1 -> { System.out.println(); } default -> 0; };
  switch (y) { case 1 -> System.out.println(); case 2: break; }
  while (true) {
    r = switch (y) { case 1 -> { break; } default -> 0; };
  }
}

/**::
 * errors: dominated labels, incompatible pattern, fall through into pattern, enum not exhaustive
 * { "expectedCompilationErrors": [{"id": "caseLabelDominated", "line": 11}, {"id": "patternTypeNotCompatible", "line": 14}, {"id": "fallThroughIntoPattern", "line": 17}, {"id": "switchNotExhaustiveMissing", "line": 20}, {"id": "caseLabelDominated", "line": 22}, {"id": "caseLabelDominated", "line": 25}] }
 */
enum E { A, B }
interface Animal { }
class Dog implements Animal { }
void t(Object o, String s, E e, Integer i) {
  switch (o) {
    case Animal an -> System.out.println();
    case Dog d -> System.out.println();
    default -> {}
  }
  switch (s) { case Integer n -> {} default -> {} }
  switch (o) {
    case String a: System.out.println();
    case Integer b: break;
    default: break;
  }
  int k = switch (e) { case A -> 1; };
  switch (i) {
    case Integer j -> {} case 1 -> {}
  }
  switch (o) {
    default -> {} case String str -> {}
  }
}

/**::
 * println (print statement of the main program) in switch rules of switch statements
 * { "expectedOutput": "one\nother\n" }
 */
for (int i = 1; i <= 2; i++) {
  switch (i) { case 1 -> println("one"); default -> println("other"); }
}

/**::
 * println has no value, so it can't be the value of a switch expression
 * { "expectedCompilationErrors": [{"id": "switchExpressionValueExpected", "line": 5}] }
 */
int x = switch (1) { case 1 -> println("a"); default -> 0; };

/**::
 * switch statement over Object with patterns has to be exhaustive
 * { "expectedCompilationErrors": [{"id": "switchNotExhaustive", "line": 6}] }
 */
Object o = "a";
switch (o) {
  case String s -> System.out.println(s);
  case Integer i -> System.out.println(i);
}
