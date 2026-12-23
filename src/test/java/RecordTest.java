/**::
 * Record: canonical constructor, accessors, toString
 * { "expectedOutput": "1 2\nPoint[x=1, y=2]\n" }
 */
record Point(int x, int y) { }

Point p = new Point(1, 2);
System.out.println(p.x() + " " + p.y());
System.out.println(p);

/**::
 * toString with double, float, char, String, null, nested record and array components
 * { "expectedOutput": "R[d=2.5, f=1.0, c=x, s=abc, n=null, p=P[a=1], a=[1, 2], da=[1.0, 2.5]]\n" }
 */
record P(int a) { }
record R(double d, float f, char c, String s, String n, P p, int[] a, double[] da) { }

System.out.println(new R(2.5, 1f, 'x', "abc", null, new P(1), new int[]{1, 2}, new double[]{1, 2.5}));

/**::
 * equals and hashCode: by components, NaN equals NaN, 0.0 doesn't equal -0.0
 */
record Point(int x, int y) { }
record D(double d) { }
record S(String s, Point p) { }

assertTrue(new Point(1, 2).equals(new Point(1, 2)), "new Point(1, 2).equals(new Point(1, 2))");
assertFalse(new Point(1, 2).equals(new Point(2, 1)), "new Point(1, 2).equals(new Point(2, 1))");
assertFalse(new Point(1, 2).equals(null), "new Point(1, 2).equals(null)");
assertFalse(new Point(1, 2).equals("Point[x=1, y=2]"), "new Point(1, 2).equals('Point[x=1, y=2]')");
assertEquals(new Point(1, 2).hashCode(), new Point(1, 2).hashCode(), "new Point(1, 2).hashCode(), new Point(1, 2).hashCode()");
assertTrue(new D(Double.NaN).equals(new D(Double.NaN)), "new D(Double.NaN).equals(new D(Double.NaN))");
assertFalse(new D(0.0).equals(new D(-0.0)), "new D(0.0).equals(new D(-0.0))");
assertTrue(new S("a", new Point(3, 4)).equals(new S("a", new Point(3, 4))), "new S('a', new Point(3, 4)).equals(new S('a', new Point(3, 4)))");
assertFalse(new S("a", new Point(3, 4)).equals(new S("b", new Point(3, 4))), "new S('a', new Point(3, 4)).equals(new S('b', new Point(3, 4)))");
assertEquals(new S("a", new Point(3, 4)).hashCode(), new S("a", new Point(3, 4)).hashCode(), "new S('a', new Point(3, 4)).hashCode(), new S('a', new Point(3, 4)).hashCode()");
assertEquals(31 * 1 + 2, new Point(1, 2).hashCode(), "31 * 1 + 2, new Point(1, 2).hashCode()");

/**::
 * Records as keys of HashMap and elements of HashSet
 * { "expectedOutput": "2 true wall\n" }
 */
record Cell(int row, int column) { }

HashSet<Cell> visited = new HashSet<>();
visited.add(new Cell(1, 2));
visited.add(new Cell(1, 2));
visited.add(new Cell(2, 1));
HashMap<Cell, String> map = new HashMap<>();
map.put(new Cell(0, 0), "wall");
System.out.println(visited.size() + " " + visited.contains(new Cell(2, 1)) + " " + map.get(new Cell(0, 0)));

/**::
 * Generic records, varargs component, static fields and methods
 * { "expectedOutput": "Pair[first=a, second=1] a 1\n3 6\n2 origin\n" }
 */
record Pair<A, B>(A first, B second) { }
record Numbers(int... values) {
  int sum() {
    int s = 0;
    for (int v : values) s += v;
    return s;
  }
}
record Point(int x, int y) {
  static int count = 0;
  static final Point ORIGIN = new Point(0, 0);
  static Point of(int x, int y) {
    count++;
    return new Point(x, y);
  }
  String describe() { return this.equals(ORIGIN) ? "origin" : "point"; }
}

Pair<String, Integer> pair = new Pair<>("a", 1);
String first = pair.first();
int second = pair.second();
System.out.println(pair + " " + first + " " + second);
Numbers n = new Numbers(1, 2, 3);
System.out.println(n.values().length + " " + n.sum());
Point.of(1, 1);
System.out.println(Point.of(2, 2).x() + " " + Point.of(0, 0).describe());

/**::
 * Nested records are implicitly static; records implement interfaces and Comparable
 * { "expectedOutput": "Anna Bob Clara\nAnna\n" }
 */
interface Named { String name(); }
class Outer {
  record Person(String name, int age) implements Named, Comparable<Person> {
    public int compareTo(Person other) { return name.compareTo(other.name); }
  }
}

ArrayList<Outer.Person> people = new ArrayList<>();
people.add(new Outer.Person("Clara", 30));
people.add(new Outer.Person("Anna", 25));
people.add(new Outer.Person("Bob", 40));
Collections.sort(people);
String s = "";
for (Outer.Person p : people) s += p.name() + " ";
System.out.println(s.trim());
Named named = people.get(0);
System.out.println(named.name());

/**::
 * Explicit accessor, explicit canonical constructor, explicit toString and equals
 * { "expectedOutput": "ANNA\nAge 3\nName[anna]\ntrue\n" }
 */
record Name(String value) {
  public String value() { return value.toUpperCase(); }
  public String toString() { return "Name[" + value + "]"; }
}
record Age(int years) {
  public Age(int years) {
    if (years < 0) years = 0;
    this.years = years;
  }
  public boolean equals(Object o) { return o instanceof Age a && a.years == years; }
  public String toString() { return "Age " + years; }
}

System.out.println(new Name("anna").value());
System.out.println(new Age(3));
System.out.println(new Name("anna"));
System.out.println(new Age(-5).equals(new Age(0)));

/**::
 * Compact constructor: validation and normalization; non-canonical constructor delegating with this(...)
 * { "expectedOutput": "Range[low=1, high=5] Range[low=0, high=0] Person[name=Anna, age=0]\nIllegalArgumentException: low > high\n" }
 */
record Range(int low, int high) {
  Range {
    if (low > high) throw new IllegalArgumentException("low > high");
  }
  Range() {
    this(0, 0);
  }
}
record Person(String name, int age) {
  Person {
    name = name.trim();
    if (age < 0) age = 0;
  }
}

System.out.println(new Range(1, 5) + " " + new Range() + " " + new Person("  Anna ", -3));
try {
  new Range(5, 1);
} catch (IllegalArgumentException e) {
  System.out.println("IllegalArgumentException: " + e.getMessage());
}

/**::
 * Records in the main program before and after statements; record as identifier; toJson/fromJson
 * { "expectedOutput": "3\n4\ntrue\n" }
 */
int record = 3;
System.out.println(record);
record Point(int x, int y) { }
record++;
System.out.println(record);
Point p = new Point(1, 2);
String json = p.toJson();
Point q = Point.fromJson(json);
System.out.println(p.equals(q));

/**::
 * Record with field of type String: accessor returns String object, == with literal, string methods
 * { "expectedOutput": "5 true ANNA\n" }
 */
record Person(String name) { }
Person p = new Person("Anna" + 1);
String n = p.name();
System.out.println(n.length() + " " + p.name().equals("Anna1") + " " + p.name().substring(0, 4).toUpperCase());

/**::
 * Errors: instance field, instance initializer, extends, abstract, forbidden component names, final component,
 * varargs not last, duplicate component
 * { "expectedCompilationErrors": [{"id": "recordCantHaveInstanceFields", "line": 7}, {"id": "recordCantHaveInstanceInitializer", "line": 8}, {"id": "recordCantExtend", "line": 10}, {"id": "recordCantBeAbstract", "line": 11}, {"id": "recordComponentNameNotAllowed", "line": 12}, {"id": "recordComponentCantBeFinal", "line": 13}, {"id": "recordVarargsNotLast", "line": 14}, {"id": "duplicateRecordComponent", "line": 15}] }
 */
record A(int x) {
  int y;
  { }
}
record B(int x) extends Object { }
abstract record C(int x) { }
record D(int hashCode) { }
record E(final int x) { }
record F(int... a, int b) { }
record G(int x, int x) { }

/**::
 * Errors: field assignment and return in compact constructor, accessor not public, wrong accessor return type,
 * non-canonical constructor without this(...), canonical constructor with wrong parameter names
 * { "expectedCompilationErrors": [{"id": "recordCompactConstructorAssignsField", "line": 8}, {"id": "recordCompactConstructorReturn", "line": 9}, {"id": "recordAccessorMustBePublic", "line": 13}, {"id": "recordAccessorReturnType", "line": 16}, {"id": "recordConstructorMustCallThis", "line": 19}, {"id": "recordCanonicalConstructorParameterNames", "line": 22}] }
 */
record A(int x) {
  A {
    this.x = 3;
    return;
  }
}
record B(int x) {
  int x() { return x; }
}
record C(int x) {
  public long x() { return x; }
}
record D(int x) {
  D(String s) { }
}
record E(int x) {
  public E(int y) { this.x = y; }
}

/**::
 * Errors: wrong number of arguments for the canonical constructor, assignment to a record field (private), local record,
 * explicit canonical constructor which doesn't assign a field
 * { "expectedCompilationErrors": [{"id": "cantFindConstructor", "line": 8}, {"id": "attributeHasWrongVisibility", "line": 9}, {"id": "localRecordNotSupported", "line": 11}, {"id": "recordFieldNotInitialized", "line": 15}] }
 */
record Point(int x, int y) { }
void f() {
  Point p = new Point(1);
  p.x = 3;
  if (true) {
    record Inner(int a) { }
  }
}
record Half(int a, int b) {
  Half(int a, int b) { this.a = a; }
}

/**::
 * assertEquals compares records with equals; ArrayList.contains/indexOf use equals, too
 * { "expectedOutput": "true 1\n" }
 */
record Point(int x, int y) { }
assertEquals(new Point(1, 2), new Point(1, 2), "records with equal components are equal");
ArrayList<Point> points = new ArrayList<>();
points.add(new Point(0, 0));
points.add(new Point(1, 2));
System.out.println(points.contains(new Point(1, 2)) + " " + points.indexOf(new Point(1, 2)));

/**::
 * java.util.Objects in a compact constructor and in hand-written equals/hashCode; @Override on an explicit accessor
 * { "expectedOutput": "true true 0 null x Ann\nNullPointerException name\n", "expectedWarnings": [] }
 */
record Person(String name, int age) {
  Person {
    Objects.requireNonNull(name, "name");
  }
  @Override
  public String name() { return name; }
}
class Pt {
  int x;
  int y;
  Pt(int x, int y) { this.x = x; this.y = y; }
  public boolean equals(Object o) { return o instanceof Pt p && x == p.x && y == p.y; }
  public int hashCode() { return Objects.hash(x, y); }
}
System.out.println(Objects.equals(new Pt(1, 2), new Pt(1, 2)) + " " + (new Pt(1, 2).hashCode() == 994) + " " + Objects.hashCode(null) + " " + Objects.toString(null) + " " + Objects.toString(null, "x") + " " + new Person("Ann", 3).name());
try {
  new Person(null, 3);
} catch (NullPointerException e) {
  System.out.println("NullPointerException " + e.getMessage());
}
