/**::
 * Package declaration gives the classes of a file qualified names
 * { "expectedOutput": "graphs.util.Edge\nEdge\ngraphs.util.Edge$Weight\n" }
 */
package graphs.util;

Edge e = new Edge();
println(e.getClass().getName());
println(e.getClass().getSimpleName());
println(new Edge.Weight().getClass().getName());

class Edge {
   static class Weight {
   }
}

/**::
 * package is no keyword: it can still be used as identifier
 * { "expectedOutput": "3\n" }
 */
int package = 3;
println(package);

/**::
 * Classes of the workspace see each other by simple name regardless of their packages
 */
//:: file A.java
package a;

public class A {
   public int value() { return new B().value() + 1; }
}

//:: file B.java
package b;

public class B {
   public int value() { return 1; }
}

//:: file Main.java
assertEquals(2, new A().value(), "A uses B");
assertEquals(1, new b.B().value(), "qualified name of class of the workspace");

/**::
 * Package names starting with java are reserved
 * { "expectedCompilationError": {"id": "reservedPackageName", "line": 5} }
 */
package java.mine;

/**::
 * Real Java names of system classes and exceptions; imports of system packages
 * { "expectedOutput": "java.util.ArrayList\nrobot.Robot\njava.lang.ArithmeticException\njava.lang.RuntimeException\njava.lang.RuntimeException: m\n" }
 */
import java.util.ArrayList;
import java.util.*;

println(new ArrayList<String>().getClass().getName());
println(robot.Robot.class == null ? "" : "robot.Robot");
try {
   int x = 1 / 0;
} catch (ArithmeticException ex) {
   println(ex.getClass().getName());
}
println(new RuntimeException().toString());
println(new RuntimeException("m").toString());

/**::
 * Shadowed system class is reachable by its qualified name in expressions and declarations
 */
java.util.HashMap<String, Integer> map = new java.util.HashMap<>();
map.put("a", 1);
assertEquals(1, map.get("a"), "qualified generic type");
assertEquals(3, java.lang.Math.max(1, 3), "static method with qualified name");

class HashMap {
}
