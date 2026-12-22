/**::
 * Test this keyword
 */

A1 a1 = new A1();
assertTrue(a1.equalsThis(a1), "keyword this with equal-operator not working.");
assertFalse(a1.equalsThis("Test"), "keyword this with equal-operator not working.");
a1.testFieldAccess();
a1.testMethodCall();


class A1 {
    int x = 12;

    void testFieldAccess(){
        assertEquals(12, this.x, "Fieldaccess with this-keyword not working.");
    }

    boolean equalsThis(Object o){
        return o == this;
    }

    void methodToCall(){
        assertCodeReached("Method call with keyword this not working.");
    }

    void testMethodCall(){
        this.methodToCall();
    }

}


/**::
 * Test method call with keyword super
 */

new C().testMethodCall();
new C().testFieldAccess();

class A {
   int x = 1;
   String getName(){
      return "A";
   }
}

class B extends A {
    int x = 2;
   String getName(){
      return "B";
   }
}

class C extends B {
    int x = 3;
   String getName(){
      return "C";
   }

   void testMethodCall(){
      assertEquals("C", getName(), "Normal method call not working.");
      assertEquals("B", super.getName(), "Method call with super keyword not working.");
      assertEquals("A", super.super.getName(), "Method call with super.super not working.");
   }

   void testFieldAccess(){
      assertEquals(3, x, "Normal field access not working.");
      assertEquals(2, super.x, "Field access with super keyword not working.");
      assertEquals(1, super.super.x, "Field access with super.super not working.");
   }

}


/**::
 * This and super to call other constructors
 * { "expectedOutput": "B: 14\nA: 12\nA1\n" }
 */
new A();

class A extends B {
   A(){
      this(12);
      println("A1");
   }

   A(int x){
      super(x + 2);
      println("A: " + x);
   }
}

class B {
   B(int y){
      println("B: " + y);
   }
}

/**::
 * Qualified this (Outer.this) in inner classes, anonymous classes and lambda functions
 * { "expectedOutput": "1 2 2\nouter inner\n1 2 3\nouter inner 3\n10\n" }
 */
new QualifiedOuter().test();

class QualifiedOuter {
   int x = 1;
   String name() { return "outer"; }
   class Inner {
      int x = 2;
      String name() { return "inner"; }
      void show() {
         println(QualifiedOuter.this.x + " " + Inner.this.x + " " + this.x);
         println(QualifiedOuter.this.name() + " " + Inner.this.name());
         Runnable r = new Runnable() {
            int x = 3;
            public void run() {
               println(QualifiedOuter.this.x + " " + Inner.this.x + " " + this.x);
               Runnable r2 = () -> println(QualifiedOuter.this.name() + " " + Inner.this.name() + " " + this.x);
               r2.run();
               QualifiedOuter.this.x = 10;
            }
         };
         r.run();
         println(QualifiedOuter.this.x);
      }
   }
   void test() { new Inner().show(); }
}

/**::
 * this inside a lambda function denotes the enclosing object
 */
new LambdaThis().m();

interface ThisSupplier { Object get(); }

class LambdaThis {
   int x = 3;
   void m() {
      ThisSupplier s = () -> this;
      assertTrue(s.get() == this, "this in lambda function");
      Runnable r = () -> assertEquals(3, this.x, "field access via this in lambda function");
      r.run();
   }
}

/**::
 * Qualified this is only possible inside the named class and if there is an enclosing object
 * { "expectedCompilationErrors": [{"id": "qualifiedThisInStaticContext", "line": 7}, {"id": "qualifiedThisInStaticContext", "line": 9}, {"id": "qualifiedThisNotEnclosingClass", "line": 10}] }
 */
class QualifiedErrors {
   static class Nested {
      void m() { Object o = QualifiedErrors.this; }
   }
   static void s() { Object o = QualifiedErrors.this; }
   void n() { Object o = String.this; }
}

/**::
 * Interface.super.m() calls the default method of a direct superinterface
 * { "expectedOutput": "A hello\nB hello\nC\nx!\nx!\nbase:sub\n" }
 */
interface A { default String hello() { return "A hello"; } }
interface B { default String hello() { return "B hello"; } }
class C implements A, B {
   public String hello() { return A.super.hello() + "\n" + B.super.hello() + "\nC"; }
}
System.out.println(new C().hello());

// generic superinterface, inside lambda functions
interface Box<T> { T get(); default String show(T t) { return t + "!"; } }
class SBox implements Box<String> {
   public String get() { return "x"; }
   public String show(String t) {
      java.util.function.Supplier<String> s = () -> Box.super.show(t);
      return s.get();
   }
   void viaLambda() { Runnable r = () -> System.out.println(Box.super.show(get())); r.run(); }
}
SBox b = new SBox();
System.out.println(b.show(b.get()));
b.viaLambda();

// default method of a sub-interface calls the one of its super-interface
interface Base { default String name() { return "base:" + kind(); } String kind(); }
interface Sub extends Base { default String name() { return Base.super.name(); } }
class Impl implements Sub { public String kind() { return "sub"; } }
System.out.println(new Impl().name());

/**::
 * Interface.super: only direct superinterfaces, only default methods, no static context
 * { "expectedCompilationErrors": [{"id": "qualifiedSuperNeedsDirectSuperinterface", "line": 10}, {"id": "qualifiedSuperCanOnlyCallDefaultMethods", "line": 11}, {"id": "qualifiedSuperCanOnlyCallDefaultMethods", "line": 12}, {"id": "qualifiedSuperCanOnlyCallDefaultMethods", "line": 13}, {"id": "qualifiedSuperInStaticContext", "line": 15}] }
 */
interface P { void p(); default void q() {} static void s() {} }
interface Q extends P {}
class R implements Q {
   public void p() {}
   void t() {
      P.super.q();
      Q.super.p();
      Q.super.toString();
      Q.super.s();
   }
   static void v() { Q.super.q(); }
}
