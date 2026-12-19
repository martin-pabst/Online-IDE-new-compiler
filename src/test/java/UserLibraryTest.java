/**::
 * Public class of a user library is usable by its simple name
 */
Graph g = new Graph();
g.addNode("a");
g.addNode("b");
assertEquals(2, g.size(), "library class");
assertEquals("mylib.Graph", g.getClass().getName(), "java name with package");
assertEquals("Graph", g.getClass().getSimpleName(), "simple name");

//:: library mylib/Graph.java
package mylib;

public class Graph {
   private ArrayList<Node> nodes = new ArrayList<>();

   public void addNode(String name) {
      nodes.add(new Node(name));
   }

   public int size() {
      return nodes.size();
   }
}

//:: library mylib/Node.java
package mylib;

class Node {
   String name;
   Node(String name) { this.name = name; }
}

/**::
 * Classes of a user library without modifier public are not visible from the workspace
 * { "expectedCompilationError": {"id": "typeNotDefined", "line": 5} }
 */
Node n = null;

//:: library mylib/Node.java
package mylib;

class Node {
}

/**::
 * Qualified name of a public library class; non-public classes are not reachable by qualified name either
 * { "expectedCompilationError": {"id": "typeNotDefined", "line": 7} }
 */
mylib.Graph g = new mylib.Graph();
assertEquals(0, g.size(), "qualified name");
mylib.Node n = null;

//:: library mylib/Graph.java
package mylib;

public class Graph {
   public int size() { return 0; }
}

class Node {
}

/**::
 * Own class of the workspace shadows class of user library, which shadows system class
 */
Stack s = new Stack();
assertEquals("library stack", s.describe(), "library class shadows system class");
Graph g = new Graph();
assertEquals("own graph", g.describe(), "own class shadows library class");
java.util.Stack<Integer> js = new java.util.Stack<>();
js.push(4);
assertEquals(4, js.peek(), "system class by qualified name");
mylib.Graph lg = new mylib.Graph();
assertEquals("library graph", lg.describe(), "library class by qualified name");

class Graph {
   String describe() { return "own graph"; }
}

//:: library mylib/Stack.java
package mylib;

public class Stack {
   public String describe() { return "library stack"; }
}

//:: library mylib/Graph.java
package mylib;

public class Graph {
   public String describe() { return "library graph"; }
}

/**::
 * Two libraries export the same simple name: the simple name is ambiguous, the qualified names work
 * { "expectedCompilationError": {"id": "typeNameAmbiguous", "line": 5} }
 */
Graph g = null;
liba.Graph a = new liba.Graph();
libb.Graph b = new libb.Graph();
assertEquals("a", a.name(), "liba");
assertEquals("b", b.name(), "libb");

//:: library liba/Graph.java
package liba;
public class Graph { public String name() { return "a"; } }

//:: library libb/Graph.java
package libb;
public class Graph { public String name() { return "b"; } }

/**::
 * Internal classes with the same name in two libraries and in the workspace don't collide at runtime
 */
assertEquals("a", new GraphA().nodeName(), "liba uses its own Node");
assertEquals("b", new GraphB().nodeName(), "libb uses its own Node");
assertEquals("own", new Node().name(), "workspace uses its own Node");
Object o = new GraphA().node();
assertTrue(!(o instanceof Node), "Node of liba is no Node of the workspace");

class Node {
   String name() { return "own"; }
}

//:: library liba/GraphA.java
public class GraphA {
   public String nodeName() { return new Node().name(); }
   public Object node() { return new Node(); }
}
class Node {
   String name() { return "a"; }
}

//:: library libb/GraphB.java
public class GraphB {
   public String nodeName() { return new Node().name(); }
}
class Node {
   String name() { return "b"; }
}

/**::
 * getName of a library class without package; library classes are usable by simple name
 * { "expectedOutput": "Graph\n" }
 */
println(new Graph().getClass().getName());

//:: library mylib/Graph.java
public class Graph {
}

/**::
 * Main program, statements and test methods of library files are ignored in the workspace
 * { "expectedOutput": "workspace\n" }
 */
println("workspace");
assertEquals(3, Tools.three(), "static method of library class");

//:: library mylib/Tools.java
println("library main program must not run");

public class Tools {
   public static int three() { return 3; }

   @Test
   void testThree() {
      assertEquals(4, three(), "test of the library");
   }
}

/**::
 * Methods of the main program of library files are not visible in the workspace
 * { "expectedCompilationError": {"id": "cantFindMethod", "line": 5} }
 */
helper();

//:: library mylib/Tools.java
void helper() {
}

public class Tools {
}

/**::
 * Library code doesn't see the classes of the workspace
 * { "expectedCompilationError": {"id": "typeNotDefined", "line": 10} }
 */
class Helper {
}

//:: library mylib/Tools.java
public class Tools {
   Helper h;
}

/**::
 * Static initializers of library classes run; inheritance, overriding and exceptions across the library boundary
 */
assertEquals(42, Constants.ANSWER, "static initializer");
Shape s = new Square(3);
assertEquals(9.0, s.area(), "workspace class overrides library method");
assertEquals("area: 9.0", s.describe(), "library method calls overridden method");
try {
   Shape.check(-1);
   assertTrue(false, "exception expected");
} catch (ShapeException e) {
   assertEquals("negative", e.getMessage(), "library exception caught in workspace");
   assertEquals("geometry.ShapeException: negative", e.toString(), "toString with java name");
}
Comparable<Shape> c = new Square(1);
assertTrue(c.compareTo(new Square(2)) < 0, "library class implements system interface");

class Square extends Shape {
   double side;
   Square(double side) { this.side = side; }
   public double area() { return side * side; }
}

//:: library geometry/Shape.java
package geometry;

public abstract class Shape implements Comparable<Shape> {
   public abstract double area();

   public String describe() {
      return "area: " + area();
   }

   public int compareTo(Shape other) {
      return area() < other.area() ? -1 : (area() > other.area() ? 1 : 0);
   }

   public static void check(double value) {
      if (value < 0) throw new ShapeException("negative");
   }
}

//:: library geometry/ShapeException.java
package geometry;

public class ShapeException extends RuntimeException {
   public ShapeException(String message) { super(message); }
}

//:: library geometry/Constants.java
package geometry;

public class Constants {
   public static int ANSWER;
   static {
      ANSWER = 42;
   }
}

/**::
 * import of library classes
 */
import geometry.*;
import tools.Calc;

assertEquals(5, Calc.add(2, 3), "single type import");
assertEquals(1, new Point().x, "on demand import");

//:: library geometry/Point.java
package geometry;
public class Point { public int x = 1; }

//:: library tools/Calc.java
package tools;
public class Calc { public static int add(int a, int b) { return a + b; } }

/**::
 * Members of library classes without visibility modifier are internal to the library
 * { "expectedCompilationErrors": [{"id": "libraryInternalMember", "line": 7}, {"id": "libraryInternalMember", "line": 8}] }
 */
Counter c = new Counter();
c.increment();
int a = c.count;
c.reset();
assertEquals(1, c.get(), "public method");

//:: library mylib/Counter.java
public class Counter {
   int count;
   public Counter() { }
   public void increment() { count++; helper(); }
   public int get() { return count; }
   void reset() { count = 0; }
   void helper() { }
}
