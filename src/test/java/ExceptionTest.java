/**::
 * Test correct handling of exceptions
 * { "expectedOutput": "finally-block reached\nCode in catch block reached!\nAfter exception handling\n" }
 */

Test t = new Test();

t.t1();

class Test {
   void t1() {
      t2();
   }

   void t2() {
      try {
         t3();
         println("This statement must not be reached.");
      } catch(Exception ex){
         assertCodeReached("Code inside catch block not reached!");
         println("Code in catch block reached!");
      }
      assertCodeReached("Code after exception handling not reached!");
      println("After exception handling");
   }

   void t3() {
    try {
      throw new Exception("Hello!");
      println("This statement must not be reached.");

    } finally {
      println("finally-block reached");
      assertCodeReached("Code in finally block not reached!");
    }
   }

}

/**::
 * try-catch statement returns if try block and all catch blocks return
 */
assertEquals(5, checkedDivide(10, 2), "try block returns");
assertEquals(-1, checkedDivide(10, 0), "catch block returns");

int checkedDivide(int a, int b) {
   try {
      if (b == 0) throw new ArithmeticException("division by zero");
      return a / b;
   } catch (ArithmeticException e) {
      return -1;
   }
}

/**::
 * Missing return: catch block doesn't return
 * { "expectedCompilationError": {"id": "returnStatementMissing", "line": 7}}
 */

class A {
   int f(int a, int b) {
      try {
         return a / b;
      } catch (ArithmeticException e) {
         println("division by zero");
      }
   }
}

/**::
 * try statement is the first statement of another try block: outer catch block catches
 * { "expectedOutput": "outer" }
 */
try {
   try { throw new RuntimeException("a"); }
   catch (ArithmeticException e) { print("inner"); }
} catch (RuntimeException e) { print("outer"); }

/**::
 * try statement is the first statement of another try block: inner catch block rethrows
 * { "expectedOutput": "inner\nouter\n" }
 */
try {
   try { throw new RuntimeException("a"); }
   catch (RuntimeException e) { println("inner"); throw e; }
} catch (RuntimeException e) { println("outer"); }

/**::
 * try-finally inside try-catch in the same method: local variables are still there in the catch block
 * { "expectedOutput": "start\nfinally\ncaught 5\nafter\n" }
 */
new P1().m();
class P1 {
   void m() {
      int x = 5;
      try {
         println("start");
         try { throw new RuntimeException("a"); } finally { println("finally"); }
      } catch (RuntimeException e) { println("caught " + x); }
      println("after");
   }
}

/**::
 * return statement in try block with finally block
 * { "expectedOutput": "finally\n1\n" }
 */
println(f());
int f() { try { return 1; } finally { println("finally"); } }

/**::
 * return statement: value is computed before the finally blocks run
 * { "expectedOutput": "inner 2\nouter 3\n1\n" }
 */
println(f());
int f() {
   int x = 1;
   try {
      try { return x; } finally { x = 2; println("inner " + x); }
   } finally {
      x = 3;
      println("outer " + x);
   }
}

/**::
 * return statements in catch and finally blocks
 * { "expectedOutput": "finally\n2\n3\n4\n" }
 */
println(inCatch());
println(inFinally());
println(inFinallyAfterException());

int inCatch() {
   try { throw new RuntimeException("a"); }
   catch (RuntimeException e) { return 2; }
   finally { println("finally"); }
}

int inFinally() {
   try { return 1; } finally { return 3; }
}

int inFinallyAfterException() {
   try { throw new RuntimeException("a"); } finally { return 4; }
}

/**::
 * return statement without value in try block with finally block: constructor, void method, lambda function
 * { "expectedOutput": "constructor\nmethod 7\nlambda\n" }
 */
new P().m();
Runnable r = () -> { try { return; } finally { println("lambda"); } };
r.run();

class P {
   int x;
   P() { x = 7; try { return; } finally { println("constructor"); } }
   void m() { try { if (x == 7) return; println("not reached"); } finally { println("method " + x); } }
}

/**::
 * break and continue leave a try block: its catch block must not catch later exceptions
 * { "expectedOutput": "outer caught\nouter caught\n" }
 */
for (int k = 0; k < 2; k++) {
   try {
      for (int i = 0; i < 3; i++) {
         try { if (k == 0) break; else continue; } catch (RuntimeException e) { println("inner caught"); }
      }
      throw new RuntimeException("x");
   } catch (RuntimeException e) { println("outer caught"); }
}

/**::
 * break and continue run the finally blocks of the try blocks they leave
 * { "expectedOutput": "a0 b0 a1 b1 a2 b2 c end" }
 */
try {
   for (int i = 0; i < 5; i++) {
      try {
         try {
            if (i == 2) break;
            if (i < 2) continue;
            print("not reached");
         } finally { print("a" + i + " "); }
      } finally { print("b" + i + " "); }
   }
} finally { print("c "); }
print("end");

/**::
 * break and continue in finally and catch blocks
 * { "expectedOutput": "catch0 finally0 catch1 finally1 end" }
 */
for (int i = 0; i < 5; i++) {
   try { throw new RuntimeException("a"); }
   catch (RuntimeException e) { print("catch" + i + " "); if (i == 0) continue; }
   finally { print("finally" + i + " "); if (i == 1) break; }
}
print("end");

/**::
 * break out of a switch statement inside a try block doesn't leave the try block
 * { "expectedOutput": "two\ncaught\nfinally\n" }
 */
int z = 2;
try {
   switch (z) {
      case 1: println("one"); break;
      case 2: println("two"); break;
      default: println("other");
   }
   throw new RuntimeException("a");
} catch (RuntimeException e) { println("caught"); } finally { println("finally"); }

/**::
 * exception thrown in a catch block whose try statement has a finally block
 * { "expectedOutput": "start\ncatch\nfinally\nouter b\n" }
 */
try {
   println("start");
   try { throw new RuntimeException("a"); }
   catch (RuntimeException e) { println("catch"); throw new RuntimeException("b"); }
   finally { println("finally"); }
} catch (RuntimeException e) { println("outer " + e.getMessage()); }

/**::
 * exception thrown in a finally block replaces the pending one
 * { "expectedOutput": "c" }
 */
try {
   try { throw new RuntimeException("a"); } finally { throw new RuntimeException("c"); }
} catch (RuntimeException e) { print(e.getMessage()); }

/**::
 * exception passes finally blocks of several methods
 * { "expectedOutput": "f3\nf2\nf1\ncaught 3 1\ncaught 3 2\n" }
 */
class Q {
   int n = 0;
   void f1() { try { f2(); } finally { println("f1"); } }
   void f2() { int a = 3; try { f3(); } finally { if (n == 0) println("f2"); n = n + 1; } }
   void f3() { try { throw new RuntimeException("a"); } finally { if (n == 0) println("f3"); } }
}
Q q = new Q();
int local = 3;
for (int i = 0; i < 2; i++) {
   try { if (i == 0) q.f1(); else q.f2(); } catch (Exception e) { println("caught " + local + " " + q.n); }
}

/**::
 * try-catch statement inside a finally block while an exception is pending
 * { "expectedOutput": "inner\nouter a\n" }
 */
try {
   try { throw new RuntimeException("a"); }
   finally {
      try { throw new RuntimeException("b"); } catch (RuntimeException e) { println("inner"); }
   }
} catch (RuntimeException e) { println("outer " + e.getMessage()); }

/**::
 * the first fitting catch block catches
 * { "expectedOutput": "arithmetic\nruntime\nmulti\n" }
 */
for (int i = 0; i < 3; i++) {
   try {
      if (i == 0) throw new ArithmeticException("a");
      if (i == 1) throw new RuntimeException("a");
      throw new NullPointerException("a");
   } catch (ArithmeticException e) { println("arithmetic"); }
   catch (NullPointerException | ClassCastException e) { println("multi"); }
   catch (RuntimeException e) { println("runtime"); }
}

/**::
 * exceptions in a loop
 * { "expectedOutput": "1000 1000" }
 */
int caught = 0;
int finallyCount = 0;
for (int i = 0; i < 1000; i++) {
   try { int a = i / (i - i); } catch (ArithmeticException e) { caught++; } finally { finallyCount++; }
}
print(caught + " " + finallyCount);

/**::
 * NullPointerException when accessing elements of arrays which are null
 * { "expectedOutput": "npe1\nnpe2\nnpe3\nnpe4\nnpe5\nnpe6\n" }
 */
int[] a = null;
try { println(a[0]); } catch (NullPointerException e) { println("npe1"); }
try { a[0] = 1; } catch (NullPointerException e) { println("npe2"); }
String[] s = null;
try { println(s[0]); } catch (NullPointerException e) { println("npe3"); }
int[][] b = new int[2][2];
b[1] = null;
int[] row = b[1];
try { println(b[1][0]); } catch (NullPointerException e) { println("npe4"); }
try { b[1][0] += 5; } catch (NullPointerException e) { println("npe5"); }
String[][] t = new String[2][2];
t[1] = null;
try { t[1][0] = "a"; } catch (NullPointerException e) { println("npe6"); }
assertEquals(null, t[0][1], "elements which are null can be read");
assertTrue(row == null, "elements which are null can be read");

/**::
 * IndexOutOfBoundsException when reading and writing array elements
 * { "expectedOutput": "e1\ne2\ne3\ne4\ne5\ne6\n" }
 */
int[] a = new int[3];
try { println(a[3]); } catch (IndexOutOfBoundsException e) { println("e1"); }
try { a[-1] = 1; } catch (IndexOutOfBoundsException e) { println("e2"); }
String[] s = new String[3];
try { println(s[3]); } catch (IndexOutOfBoundsException e) { println("e3"); }
try { s[3] = "a"; } catch (IndexOutOfBoundsException e) { println("e4"); }
int[][] b = new int[2][2];
try { b[2][0] = 1; } catch (IndexOutOfBoundsException e) { println("e5"); }
String[][][] t = new String[2][2][2];
try { t[1][1][2] = "a"; } catch (IndexOutOfBoundsException e) { println("e6"); }

/**::
 * assertThrows returns the thrown exception
 * { "expectedOutput": "a\n" }
 */
class T {
   void doIt() { int local = 3; try { throw new IllegalArgumentException("a"); } finally { local = 4; } }
}
Throwable x = Assertions.assertThrows(IllegalArgumentException.class, () -> { new T().doIt(); }, "Message!");
println(x.getMessage());

/**::
 * user defined exceptions are caught by catch blocks for their base classes
 * { "expectedOutput": "1\n2\n3\n4\n" }
 */
class MyException extends RuntimeException { MyException(String s) { super(s); } }
class SpecialException extends MyException { SpecialException(String s) { super(s); } }
class Outer {
   static class NestedException extends MyException { NestedException(String s) { super(s); } }
   void f() { throw new NestedException("a"); }
}
try { throw new MyException("a"); } catch (MyException e) { println("1"); }
try { throw new MyException("a"); } catch (RuntimeException e) { println("2"); }
try { throw new SpecialException("a"); } catch (MyException e) { println("3"); }
try { new Outer().f(); } catch (MyException e) { println("4"); }

/**::
 * endless recursion: StackOverflowError
 * { "expectedOutput": "caught\nfinally 0\nnot caught by Exception\nstill works 10\n" }
 */
int endless(int n) { return endless(n + 1) + 1; }
int sum(int n) { return n == 0 ? 0 : n + sum(n - 1); }
void withFinally() { int x = 0; try { endless(0); } finally { println("finally " + x); } }

try { endless(0); } catch (StackOverflowError e) { println("caught"); }
try {
   try { withFinally(); } catch (Exception e) { println("caught by Exception"); }
} catch (Throwable t) { println("not caught by Exception"); }
println("still works " + sum(4));

/**::
 * deep recursion which ends
 */
int depth(int n) { return n == 0 ? 0 : 1 + depth(n - 1); }
assertEquals(500000, depth(500000), "recursion with 500000 calls inside each other");

/**::
 * IllegalStateException is a RuntimeException
 * { "expectedOutput": "caught\n1\n" }
 */
try {
    throw new IllegalStateException();
} catch (RuntimeException e) {
    System.out.println("caught");
}
RuntimeException[] a = { new IllegalStateException() };
System.out.println(a.length);

/**::
 * toString and getMessage of exceptions, throw null
 * { "expectedOutput": "java.lang.RuntimeException: m\njava.lang.RuntimeException\nnull\nx\n\njava.lang.IllegalArgumentException: x\nnpe\n" }
 */
System.out.println(new RuntimeException("m"));
System.out.println(new RuntimeException());
System.out.println(new Exception().getMessage());
System.out.println(new Exception("x").getMessage());
System.out.println(new Exception("").getMessage());
System.out.println("" + new IllegalArgumentException("x"));
try {
    RuntimeException e = null;
    throw e;
} catch (NullPointerException e) {
    System.out.println("npe");
}

/**::
 * The catch parameter is only visible in its catch block (main program)
 * { "expectedOutput": "caught\n2.5\n" }
 */
try { throw new RuntimeException(); } catch (RuntimeException e) { System.out.println("caught"); }
double e = 2.5;
System.out.println(e);

/**::
 * The catch parameter is only visible in its catch block (method)
 * { "expectedOutput": "caught\ncaught2\n3\n" }
 */
new A().m();
class A {
   void m() {
      try { throw new RuntimeException(); } catch (RuntimeException e) { System.out.println("caught"); }
      try { throw new RuntimeException(); } catch (RuntimeException e) { System.out.println("caught2"); }
      int e = 3;
      System.out.println(e);
   }
}

/**::
 * Error is no Exception; StackOverflowError is an Error; getCause, initCause, message of an exception constructed with a cause
 * { "expectedOutput": "java.lang.Error: err\nerror caught\ninner java.lang.RuntimeException: inner\nnull c\n" }
 */
try {
    try { throw new Error("err"); } catch (Exception e) { println("wrong"); }
} catch (Error e) {
    println(e);
}
try { f(); } catch (Error e) { println("error caught"); }
Exception ex = new Exception(new RuntimeException("inner"));
println(ex.getCause().getMessage() + " " + ex.getMessage());
RuntimeException r = new RuntimeException();
println(r.getCause() + " " + r.initCause(new Exception("c")).getCause().getMessage());
void f() { f(); }

/**::
 * ArrayIndexOutOfBoundsException and NegativeArraySizeException
 * { "expectedOutput": "aioobe\nioobe\nnase\n" }
 */
int[] a = new int[3];
try { a[3] = 1; } catch (ArrayIndexOutOfBoundsException e) { println("aioobe"); }
try { int x = a[-1]; } catch (IndexOutOfBoundsException e) { println("ioobe"); }
int n = -2;
try { int[] b = new int[n]; } catch (NegativeArraySizeException e) { println("nase"); }
