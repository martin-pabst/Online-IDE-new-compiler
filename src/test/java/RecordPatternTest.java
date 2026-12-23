/**::
 * instanceof with record patterns: nested patterns, var, negation, && chains, null never matches
 * { "expectedOutput": "3 4\n1 2 3 4\nnot a point\nnull no\n7\n" }
 */
record Point(int x, int y) { }
record Line(Point start, Point end) { }

Object o = new Point(3, 4);
if (o instanceof Point(int x, int y)) System.out.println(x + " " + y);

Object l = new Line(new Point(1, 2), new Point(3, 4));
if (l instanceof Line(Point(var x1, var y1), Point(int x2, int y2))) {
  System.out.println(x1 + " " + y1 + " " + x2 + " " + y2);
}

void check(Object obj) {
  if (!(obj instanceof Point(var a, var b))) {
    System.out.println("not a point");
    return;
  }
  System.out.println(a + b);
}
check("text");

Object n = null;
System.out.println(n instanceof Point(var a, var b) ? "null yes" : "null no");

if (o instanceof Point(var x, var y) && x + y == 7) System.out.println(x + y);

/**::
 * instanceof: generic records, type patterns as components, record components of type String
 * { "expectedOutput": "hello 5\nbox of 3\nAnna 30\nno\n" }
 */
record Box<T>(T content) { }
record Person(String name, int age) { }

Box<String> b = new Box<>("hello");
if (b instanceof Box<String>(var s)) System.out.println(s + " " + s.length());

Object o = new Box<Integer>(3);
if (o instanceof Box(Integer i)) System.out.println("box of " + i);

Object p = new Person("Anna", 30);
if (p instanceof Person(String name, int age)) System.out.println(name + " " + age);

Object q = new Box<String>("x");
System.out.println(q instanceof Box(Integer i) ? "yes" : "no");

/**::
 * Explicitly declared accessors are called by record patterns, implicit ones aren't
 * { "expectedOutput": "2 X 1\n" }
 */
int calls = 0;
record Name(String value, int length) {
  public String value() {
    counter++;
    return value.toUpperCase();
  }
  static int counter = 0;
}

Object o = new Name("x", 1);
if (o instanceof Name(String v, int len)) {
  if (o instanceof Name(var w, var k)) {
    System.out.println(Name.counter + " " + v + " " + len);
  }
}

/**::
 * switch with record patterns and guards
 * { "expectedOutput": "origin|on x axis 3|diagonal 2|point 1 5|line from 0 0|other|\n" }
 */
record Point(int x, int y) { }
record Line(Point start, Point end) { }

String describe(Object o) {
  return switch (o) {
    case Point(int x, int y) when x == 0 && y == 0 -> "origin";
    case Point(int x, int y) when y == 0 -> "on x axis " + x;
    case Point(int x, int y) when x == y -> "diagonal " + x;
    case Point(int x, int y) -> "point " + x + " " + y;
    case Line(Point(var x, var y), Point end) -> "line from " + x + " " + y;
    default -> "other";
  };
}
String s = "";
for (Object o : new Object[]{new Point(0, 0), new Point(3, 0), new Point(2, 2), new Point(1, 5), new Line(new Point(0, 0), new Point(1, 1)), "x"}) {
  s += describe(o) + "|";
}
System.out.println(s);

/**::
 * Exhaustive switch without default: total record pattern, nested total patterns, generic record, enum
 * { "expectedOutput": "5 4 2 hello warm\n" }
 */
record Point(int x, int y) { }
record Line(Point start, Point end) { }
record Box<T>(T content) { }
enum Season { SPRING, SUMMER, AUTUMN, WINTER }

int sum(Point p) {
  return switch (p) {
    case Point(int x, int y) -> x + y;
  };
}
int length(Line l) {
  switch (l) {
    case Line(Point(var x1, var y1), Point(var x2, var y2)) -> { return Math.abs(x2 - x1) + Math.abs(y2 - y1); }
  }
}
String unbox(Box<String> b) {
  return switch (b) {
    case Box<String>(String s) -> s;
  };
}
String temperature(Season s) {
  return switch (s) {
    case SPRING, SUMMER -> "warm";
    case AUTUMN, WINTER -> "cold";
  };
}
int count(Object o) {
  return switch (o) {
    case Point p -> 2;
    case Object other -> 0;
  };
}
System.out.println(sum(new Point(2, 3)) + " " + length(new Line(new Point(0, 0), new Point(1, 3))) + " " + count(new Point(1, 1)) + " " + unbox(new Box<>("hello")) + " " + temperature(Season.SUMMER));

/**::
 * MatchException: a nested record pattern doesn't match a null component
 * { "expectedOutput": "MatchException\nnull end\n" }
 */
record Point(int x, int y) { }
record Line(Point start, Point end) { }

String describe(Line l) {
  return switch (l) {
    case Line(Point(var x1, var y1), var end) -> "from " + x1;
  };
}
try {
  describe(new Line(null, new Point(1, 1)));
} catch (MatchException e) {
  System.out.println("MatchException");
}
// a nested type pattern (var, Point p) matches null
String endOf(Line l) {
  return switch (l) {
    case Line(var start, Point end) -> end == null ? "null end" : "end";
  };
}
System.out.println(endOf(new Line(new Point(1, 1), null)));

/**::
 * instanceof with wildcard type arguments (bug 8.12) and with final type pattern
 * { "expectedOutput": "list 2\nfalse\nabc\n" }
 */
Object o = new ArrayList<String>();
((ArrayList<String>) o).add("a");
((ArrayList<String>) o).add("b");
if (o instanceof ArrayList<?> list) System.out.println("list " + list.size());
System.out.println(o instanceof HashMap<?, ?>);
Object s = "abc";
if (s instanceof final String t) System.out.println(t);

/**::
 * Errors: not exhaustive (component not total, interface whose implementations all have labels, missing enum constant)
 * { "expectedCompilationErrors": [{"id": "switchNotExhaustive", "line": 12}, {"id": "switchNotExhaustive", "line": 17}, {"id": "switchNotExhaustiveMissing", "line": 23}] }
 */
record Pair(Object a, Object b) { }
interface Shape { }
record Circle(double r) implements Shape { }
record Square(double a) implements Shape { }
enum Color { RED, GREEN, BLUE }

int f(Pair p) {
  return switch (p) {
    case Pair(String s, var b) -> 1;
  };
}
double area(Shape s) {
  return switch (s) {
    case Circle c -> 3 * c.r() * c.r();
    case Square q -> q.a() * q.a();
  };
}
String g(Color c) {
  return switch (c) {
    case RED -> "r";
    case GREEN -> "g";
  };
}

/**::
 * Errors: dominated record pattern, wrong number of components, record pattern of a non-record, primitive type mismatch,
 * not reifiable type in instanceof
 * { "expectedCompilationErrors": [{"id": "caseLabelDominated", "line": 12}, {"id": "recordPatternWrongComponentCount", "line": 17}, {"id": "recordPatternNeedsRecord", "line": 18}, {"id": "patternTypeNotCompatible", "line": 19}, {"id": "instanceofTypeNotReifiable", "line": 21}] }
 */
record Point(int x, int y) { }
class NoRecord { }

String f(Object o) {
  return switch (o) {
    case Point(var x, var y) -> "point";
    case Point(int x, int y) when x > 0 -> "positive";
    default -> "other";
  };
}
void g(Object o) {
  if (o instanceof Point(var x)) { }
  if (o instanceof NoRecord(var a)) { }
  if (o instanceof Point(double x, int y)) { }
  ArrayList<String> list = new ArrayList<>();
  if (o instanceof ArrayList<String> l) { }
}
