/**::
 * Types nested in an anonymous class aren't supported
 * { "expectedCompilationErrors": [{"id": "nestedTypeInAnonymousClassNotSupported", "line": 6}, {"id": "nestedTypeInAnonymousClassNotSupported", "line": 7}, {"id": "nestedTypeInAnonymousClassNotSupported", "line": 8}, {"id": "nestedTypeInAnonymousClassNotSupported", "line": 9}] }
 */
Object o = new Object() {
   class B { int x = 1; }
   interface I { }
   enum E { P }
   record R(int x) { }
};

/**::
 * Static fields and static initializer blocks of an anonymous class aren't supported
 * { "expectedCompilationErrors": [{"id": "staticFieldInAnonymousClassNotSupported", "line": 8}, {"id": "staticFieldInAnonymousClassNotSupported", "line": 9}, {"id": "staticInitializerInAnonymousClassNotSupported", "line": 10}] }
 */
class A {
   void m() {
      Runnable r = new Runnable() {
         static int g = 5;
         static final int K = 6;
         static { println("a"); }
         public void run() { }
      };
   }
}

/**::
 * Supported members of anonymous classes
 * { "expectedOutput": "6 9 3" }
 */
new Object() {
   int x = 3;
   Runnable r = new Runnable() { public void run() { print(" 9 "); } };
   static int g() { return 6; }
   void f() { print(g()); r.run(); print(x); }
}.f();

/**::
 * Body of an enum constant: static field and nested class
 * { "expectedOutput": "83" }
 */
enum E {
   A {
      static int g = 8;
      class B { int h() { return 3; } }
      void f() { print(g); print(new B().h()); }
   };
   void f() { }
}
E.A.f();
