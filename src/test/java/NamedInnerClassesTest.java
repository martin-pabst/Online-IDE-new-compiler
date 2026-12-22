/**::
 * Test named inner classes
 */

A a = new A();
A.B b = a.getB();
assertEquals(10, b.getOuterI(), "Test outer class field access");
a.i = 20;
assertEquals(20, b.getOuterI(), "Test outer class field access");

A.B.C c1 = b.new A.B.C();
assertEquals(20, c1.getOuterI(), "Test outer class field access");
assertEquals(100, c1.getOuterJ(), "Test outer class field access");

A.B.C c2 = b.getC();
assertEquals(20, c2.getOuterI(), "Test outer class field access");
assertEquals(100, c2.getOuterJ(), "Test outer class field access");

class A {
   int i = 10;

   class B {

      int j = 100;

      int getOuterI(){
         return i;
      }

      C getC(){
        return new C();
      }

      class C {
        int getOuterJ(){
            return j;
        }

        int getOuterI(){
            return i;
        }
      }

   }

   B getB(){
      return new B();
   }


}

/**::
 * Inner class of generic class references itself and the outer class's generic type parameter
 */

Warteschlange<String> w = new Warteschlange<String>();
assertTrue(w.gibErsten() == null, "Empty queue");
w.neuenAufnehmen("a");
w.neuenAufnehmen("b");
w.neuenAufnehmen("c");
assertEquals("a", w.gibErsten(), "First element");
w.entferneErsten();
assertEquals("b", w.gibErsten(), "Second element");
w.entferneErsten();
assertEquals("c", w.gibErsten(), "Third element");
w.entferneErsten();
assertTrue(w.gibErsten() == null, "Queue empty again");

public class Warteschlange<Inhaltstyp> {

   private class Knoten {

      private Inhaltstyp inhalt;
      private Knoten naechster;

      public Knoten(Inhaltstyp pInhalt) {
         inhalt = pInhalt;
         naechster = null;
      }

      public Inhaltstyp getInhalt() {
         return inhalt;
      }

      public Knoten getNaechsten() {
         return naechster;
      }

      public void setNaechsten(Knoten pNaechster) {
         naechster = pNaechster;
      }

   }

   private Knoten ersterKnoten;

   public Inhaltstyp gibErsten() {
      if (ersterKnoten != null) {
         return ersterKnoten.getInhalt();
      }
      return null;
   }

   public void entferneErsten() {
      if (ersterKnoten != null) {
         ersterKnoten = ersterKnoten.getNaechsten();
      }
   }

   public void neuenAufnehmen(Inhaltstyp pNeuerInhalt) {
      Knoten neuerKnoten = new Knoten(pNeuerInhalt);
      if (ersterKnoten == null) {
         ersterKnoten = neuerKnoten;
      } else {
         Knoten aktuellerKnoten = ersterKnoten;
         while (aktuellerKnoten.getNaechsten() != null) {
            aktuellerKnoten = aktuellerKnoten.getNaechsten();
         }
         aktuellerKnoten.setNaechsten(neuerKnoten);
      }
   }

}

/**::
 * Deeply nested inner classes reference themselves, enclosing classes and siblings of enclosing classes by simple name
 */

Outer o = new Outer();
Outer.Middle m = o.createMiddle();
Outer.Middle.Inner i1 = m.createInner();
Outer.Middle.Inner i2 = m.createInner();
i1.next = i2;
assertTrue(i1.getNext() == i2, "Inner references own type");
assertTrue(i1.getMiddle() == m, "Inner references enclosing type");
assertTrue(i1.getOuter() == o, "Inner references outermost type");
assertEquals(42, i1.getSibling().value, "Inner references sibling of enclosing type");

class Outer {

   Middle createMiddle() {
      return new Middle();
   }

   Outer getOuterInstance() {
      return this;
   }

   static class Sibling {
      int value = 42;
   }

   class Middle {

      Inner createInner() {
         return new Inner();
      }

      Middle getThis() {
         return this;
      }

      class Inner {
         Inner next;

         Inner getNext() {
            return next;
         }

         Middle getMiddle() {
            return getThis();
         }

         Outer getOuter() {
            Outer outer = getOuterInstance();
            return outer;
         }

         Sibling getSibling() {
            return new Sibling();
         }
      }
   }

}

/**::
 * Static nested class can't reference generic type parameter of outer class
 * { "expectedCompilationError": {"id": "typeParameterInStaticContext", "line": 9}}
 */

class Container<T> {

   static class Holder {
      T value;
   }

}

/**::
 * Standard constructor of a non-static inner class passes its own arguments to the base class constructor
 */
StdOuter o = new StdOuter();
StdOuter.D d = o.make();
assertEquals(5, d.v, "first argument");
assertEquals(6, d.w, "second argument");
assertEquals(1, d.z, "field initializer");
assertEquals(10, d.outerValue(), "outer object");

class StdBase {
    int v;
    int w;
    StdBase(int v, int w) { this.v = v; this.w = w; }
}

class StdOuter {
    int ov = 10;
    class D extends StdBase {
        int z = 1;
        int outerValue() { return ov; }
    }
    D make() { return new D(5, 6); }
}

/**::
 * Enum nested in a class: values() and its constants
 */
EnumOuter o = new EnumOuter();
assertEquals(2, o.n(), "values() of nested enum");
assertTrue(EnumOuter.Dir.UP != null, "constant of nested enum");
assertEquals("DOWN", EnumOuter.Dir.DOWN.toString(), "toString of constant of nested enum");
assertEquals(1, EnumOuter.Dir.DOWN.ordinal(), "ordinal of constant of nested enum");

class EnumOuter {
    enum Dir { UP, DOWN }
    int n() { return Dir.values().length; }
}

/**::
 * Static fields of static nested classes with initial values that aren't constant
 */
assertTrue(StaticNestedOuter.N.l != null, "static field initializer of nested class");
StaticNestedOuter.N.l.add(3);
assertEquals(1, StaticNestedOuter.N.l.size(), "static field of nested class");
assertEquals(4, StaticNestedOuter.N.M.k, "static field of doubly nested class");
assertEquals(8, StaticNestedOuter.N.M.twice(), "static method of doubly nested class");

class StaticNestedOuter {
    static class N {
        static ArrayList<Integer> l = new ArrayList<>();
        static class M {
            static int k = Math.abs(-4);
            static int twice() { return 2 * k; }
        }
    }
}

/**::
 * Standard constructor of a static nested class whose base class is a nested class, too
 */
NestedBaseOuter.D d = new NestedBaseOuter.D(4);
assertEquals(4, d.v, "argument of base class constructor");
assertEquals(1, d.z, "field initializer");

class NestedBaseOuter {
    static class B {
        int v;
        B(int v) { this.v = v; }
    }
    static class D extends B {
        int z = 1;
    }
}

/**::
 * Class nested in an interface: field initializers and standard constructor
 */
InterfaceOuter.C c = new InterfaceOuter.C();
assertTrue(c.l != null, "field initializer");
InterfaceOuter.E e = new InterfaceOuter.E(3);
assertEquals(3, e.v, "standard constructor");
assertEquals(2, e.w, "field initializer of class with standard constructor");

interface InterfaceOuter {
    static class C {
        ArrayList<Integer> l = new ArrayList<>();
    }
    static class B {
        int v;
        B(int v) { this.v = v; }
    }
    static class E extends B {
        int w = Math.abs(-2);
    }
}


/**::
 * Standard constructor of a non-static inner class whose base class is a non-static inner class with a constructor
 * { "expectedOutput": "3 4 outer\n" }
 */
InnerBaseO o = new InnerBaseO();
InnerBaseO.I2 i = o.make();
println(i.a + " " + i.b + " " + i.outerName());
class InnerBaseO {
    String name = "outer";
    class I1 { int a; I1(int a) { this.a = a; } }
    class I2 extends I1 { int b = 4; String outerName() { return name; } }
    I2 make() { return new I2(3); }
}

/**::
 * Explicit super(...) and this(...) calls of constructors of non-static inner classes pass the enclosing object
 * { "expectedOutput": "8 outer\n9 outer\n10 outer\n11 outer\n" }
 */
SuperCallO o = new SuperCallO();
o.test();
class SuperCallO {
    String name = "outer";
    class I1 { int a; I1(int a) { this.a = a; } String n() { return name; } }
    class I3 extends I1 { I3() { super(8); } }
    class I4 extends I1 { I4() { this(9); } I4(int x) { super(x); } }
    class I5 extends I1 {
        I5() { super(10); }
        class Deep extends I1 { Deep() { super(11); } }
        void showDeep() { Deep d = new Deep(); println(d.a + " " + d.n()); }
    }
    void test() {
        I3 i3 = new I3(); println(i3.a + " " + i3.n());
        I4 i4 = new I4(); println(i4.a + " " + i4.n());
        I5 i5 = new I5(); println(i5.a + " " + i5.n());
        i5.showDeep();
    }
}


/**::
 * Inner class of an inner class, qualified by the inner class, inside the outermost class
 * { "expectedOutput": "11\n4\n" }
 */
new QualifiedO().test();
class QualifiedO {
    class I5 { class Deep { int a = 11; } }
    static class N2 { static class N3 { int k = 4; } }
    void test() {
        I5 i5 = new I5();
        I5.Deep d = i5.new Deep();
        println(d.a);
        N2.N3 x = new N2.N3();
        println(x.k);
    }
}

/**::
 * Fully qualified inner class of an inner class and nested static classes as types in the main program
 * { "expectedOutput": "11\n4\n" }
 */
QualifiedO o = new QualifiedO();
QualifiedO.I5 i5 = o.new I5();
QualifiedO.I5.Deep d = i5.new Deep();
println(d.a);
QualifiedO.N2.N3 x = new QualifiedO.N2.N3();
println(x.k);
class QualifiedO {
    class I5 { class Deep { int a = 11; } }
    static class N2 { static class N3 { int k = 4; } }
}


/**::
 * Classes nested in an interface are implicitly static, interfaces and enums nested in a class, too
 * { "expectedOutput": "5 5 7 B\n" }
 */
Shapes.Point p = new Shapes.Point(5);
Holder.Inner in = () -> 7;
println(p.x + " " + p.dist() + " " + in.get() + " " + Holder.Kind.B);
interface Shapes {
    int ORIGIN = 0;
    class Point {
        int x;
        Point(int x) { this.x = x; }
        int dist() { return x - ORIGIN; }
    }
}
class Holder {
    interface Inner { int get(); }
    enum Kind { A, B }
}

/**::
 * inner class calls private method of outer class
 * { "expectedOutput": "helper 1\n" }
 */
class Outer {
  private int x = 1;
  private String helper() { return "helper " + x; }
  class Inner { String call() { return helper(); } }
  String run() { return new Inner().call(); }
}
System.out.println(new Outer().run());

/**::
 * static nested class calls private static method of outer class and private method via object
 * { "expectedOutput": "s 1 o 2\n" }
 */
class Outer {
  private int v = 2;
  private static String s() { return "s 1"; }
  private String o() { return "o " + v; }
  static class Nested { String call(Outer out) { return s() + " " + out.o() + ""; } }
}
System.out.println(new Outer.Nested().call(new Outer()));

/**::
 * outer class reads private fields and calls private methods of inner classes
 * { "expectedOutput": "3 4 5 n\n" }
 */
class Outer {
  class Inner { private int a = 3; private int m() { return 4; } }
  static class Nested { private static int b = 5; private String n() { return "n"; } }
  String run() { Inner i = new Inner(); return i.a + " " + i.m() + " " + Nested.b + " " + new Nested().n(); }
}
System.out.println(new Outer().run());

/**::
 * sibling inner classes access each other's private members
 * { "expectedOutput": "7 8\n" }
 */
class Outer {
  static class A { private int a = 7; private int am() { return 8; } }
  static class B { String f(A x) { return x.a + " " + x.am(); } }
}
System.out.println(new Outer.B().f(new Outer.A()));

/**::
 * lambda and anonymous class call private method of enclosing class
 * { "expectedOutput": "p p\n" }
 */
class Outer {
  private String p() { return "p"; }
  String run() {
    S s = () -> p();
    Runnable r = new Runnable() { public void run() { System.out.print(p() + " "); } };
    r.run();
    return s.get();
  }
}
interface S { String get(); }
System.out.println(new Outer().run());

/**::
 * private method of outer class with same name as subclass method: no override
 * { "expectedOutput": "A.priv\n" }
 */
class Outer {
  private String priv() { return "A.priv"; }
  class Inner { String c() { return priv(); } }
}
class Sub extends Outer { private String priv() { return "B.priv"; } }
Sub s = new Sub();
System.out.println(s.new Inner().c());

/**::
 * private constructor of nested class called by outer class; private inner class used by outer class
 * { "expectedOutput": "9 10\n" }
 */
class Outer {
  static class Single { private int v; private Single(int v) { this.v = v; } }
  private class Hidden { private int w = 10; }
  String run() { return new Single(9).v + " " + new Hidden().w; }
}
System.out.println(new Outer().run());

/**::
 * private members of other top level classes stay inaccessible
 * { "expectedCompilationErrors": [{"id": "methodHasWrongVisibility", "line": 7}, {"id": "attributeHasWrongVisibility", "line": 8}, {"id": "methodHasWrongVisibility", "line": 11}] }
 */
class A { private int a; private void m() {} static class N { private void n() {} } }
class B {
  void f(A x) { x.m(); }
  int g(A x) { return x.a; }
}
class C extends A {
  void h(A.N n) { n.n(); }
}
