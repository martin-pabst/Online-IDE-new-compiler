/**::
 * Class extends itself
 * { "expectedCompilationError": {"id": "cycleInInheritenceHierarchy", "line": 5} }
 */
class A extends A { }

/**::
 * Nested class extends itself
 * { "expectedCompilationError": {"id": "cycleInInheritenceHierarchy", "line": 6} }
 */
class Outer {
   class Inner extends Inner { }
}

/**::
 * Nested interfaces extend each other
 * { "expectedCompilationErrors": [{"id": "cycleInInheritenceHierarchy", "line": 6}, {"id": "cycleInInheritenceHierarchy", "line": 7}] }
 */
class Outer {
   interface I extends J { }
   interface J extends I { }
}

/**::
 * Cycle of generic classes, each round would give a new parameterized type
 * { "expectedCompilationErrors": [{"id": "cycleInInheritenceHierarchy", "line": 5}, {"id": "cycleInInheritenceHierarchy", "line": 6}] }
 */
class A<T> extends B<List<T>> { }
class B<T> extends A<T> { }

/**::
 * Cycle of generic interfaces, each round would give a new parameterized type
 * { "expectedCompilationErrors": [{"id": "cycleInInheritenceHierarchy", "line": 5}, {"id": "cycleInInheritenceHierarchy", "line": 6}] }
 */
interface I<T> extends J<I<I<T>>> { }
interface J<T> extends I<T> { }

/**::
 * Type parameters bounded by each other
 * { "expectedCompilationErrors": [{"id": "cyclicTypeParameterBounds", "line": 5}] }
 */
class A<T extends U, U extends T> { T t; }

/**::
 * Type parameter of a method bounded by itself
 * { "expectedCompilationErrors": [{"id": "cyclicTypeParameterBounds", "line": 5}] }
 */
<T extends T> void f(T t) { }

/**::
 * No cycles: nested class extends its outer class, recursive bound, bound by another type parameter
 * { "expectedOutput": "7" }
 */
class Outer {
   int x = 7;
   static class Inner extends Outer { }
}
class Box<T extends Comparable<T>, U extends T> {
   T t;
}
Box<Integer, Integer> box = new Box<>();
System.out.print(new Outer.Inner().x);
