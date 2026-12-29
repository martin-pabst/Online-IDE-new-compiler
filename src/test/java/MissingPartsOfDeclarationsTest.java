/**::
 * Final local variable without type
 * { "expectedCompilationErrors": [{"id": "identifierExpected", "line": 6}, {"id": "typeNotDefined", "line": 6}] }
 */
int f() {
   final x = 3;
   return 1;
}

/**::
 * Final variable of a for loop without type
 * { "expectedCompilationErrors": [{"id": "identifierExpected", "line": 7}, {"id": "typeNotDefined", "line": 7}] }
 */
class A {
   void f() {
      for (final i = 0; ; ) { }
   }
}

/**::
 * New array without length and elements
 * { "expectedCompilationErrors": [{"id": "expectedOtherToken", "line": 5}, {"id": "firstArrayDimensionMustNotBeZero", "line": 6}] }
 */
int[] a = new int[];
int[] b = new int[ ];

/**::
 * New array with superfluous identifier in front of its elements
 * { "expectedCompilationErrors": [{"id": "expectedOtherToken", "line": 5}, {"id": "semicolonExpected", "line": 5}] }
 */
for (int o : new int[]Integer{1}) { }

/**::
 * New array: space between square brackets
 */
int[][] a = new int[3][ ];
assertEquals(3, a.length, "length");
assertTrue(a[1] == null, "elements are created later");

/**::
 * Static method of an anonymous class uses a local variable of the enclosing method
 * { "expectedCompilationErrors": [{"id": "outerLocalVariableInStaticContext", "line": 8}, {"id": "outerLocalVariableInStaticContext", "line": 9}] }
 */
void m() {
   int n = 4;
   Object o = new Object() {
      static int g() { return n; }
      static void h() { Runnable r = () -> println(n); }
   };
}

/**::
 * Allowed uses of local variables of enclosing methods, also inside static methods
 * { "expectedOutput": "1234" }
 */
class A {
   static void m() {
      int n = 1;
      Runnable r = () -> {
         int k = 2;
         Runnable q = () -> print("" + n + k);
         q.run();
      };
      r.run();
      new Object() {
         void f() {
            int l = 3;
            Runnable p = () -> print("" + (n + 2) + (l + 1));
            p.run();
         }
      }.f();
   }
}
A.m();
