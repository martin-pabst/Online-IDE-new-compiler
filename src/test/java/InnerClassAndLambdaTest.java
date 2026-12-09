/**::
 * anonymous class
 */
class Value {int n = 0;}

Value v = new Value();

Runnable r = new Runnable(){
    void run(){
        v.n = 10;
    }
};

r.run();

assertEquals(10, v.n, "Access to local variable outside inner class");


/**::
 * inner class
 */

class Test {
    int i = 10;
    int j = 20;

    class Inner {
        int timesTen(int a){
            return a * i;
        }

        void alterJ(){
            j = 30;
        }
    }

    void run(){
        Inner inner = new Inner();
        assertEquals(50, inner.timesTen(5), "read access to field from outer class");

        inner.alterJ();
        assertEquals(30, j, "write access to field from inner class");
    }

}

new Test().run();


/**::
 * Lambda function
 */
interface FunctionalInterface1 {
    int times(int a, int b);
}

class Test2 {
    int calc(FunctionalInterface1 f1, int a, int b){
        return f1.times(a, b);
    }
}

int result = new Test2().calc((x, y) -> {return x * y;}, 5, 4);
assertEquals(20, result, "Lambda function test");

int k = 10;
int result2 = new Test2().calc((x, y) -> {return x * y * k;}, 5, 4);
assertEquals(200, result2, "Lambda function access to local variables outside");





/**::
 * this inside a lambda is the object around it
 */
interface Giver<T> {
    T give();
}

interface Action {
    void act();
}

class Counter {
    private int count = 3;

    private int twice() {
        return 2 * this.count;
    }

    void check() {
        Giver<Integer> field = () -> this.count;
        Giver<Integer> method = () -> this.twice();
        Giver<Counter> self = () -> this;
        Giver<Integer> nested = () -> {
            Giver<Integer> inner = () -> this.count + 1;
            return inner.give();
        };
        Action change = () -> { this.count = 7; };

        assertEquals(3, field.give(), "field through this in a lambda");
        assertEquals(6, method.give(), "method through this in a lambda");
        assertTrue(self.give() == this, "this in a lambda is the enclosing object");
        assertEquals(4, nested.give(), "this in a lambda inside a lambda");
        change.act();
        assertEquals(7, this.count, "writing a field through this in a lambda");

        // an anonymous class keeps a this of its own
        Giver<Object> anonymous = new Giver<Object>() {
            public Object give() {
                return this;
            }
        };
        assertTrue(anonymous.give() != this, "this in an anonymous class is that object");
    }
}

new Counter().check();


/**::
 * an expression lambda for a void method may be any expression statement
 */
interface Act {
    void act();
}

class Box {
    int n = 0;

    int bump() {
        n++;
        return n;
    }
}

Box b = new Box();
Act set = () -> b.n = 7;
set.act();
assertEquals(7, b.n, "assignment as the body of a void lambda");

Act increment = () -> b.n++;
increment.act();
assertEquals(8, b.n, "increment as the body of a void lambda");

Act call = () -> b.bump();
call.act();
assertEquals(9, b.n, "a call whose value is not used");


/**::
 * a lambda as the value of a return statement
 */
interface Number3 {
    int get();
}

interface Maker {
    Number3 make();
}

class Factory {
    Number3 three() {
        return () -> 3;
    }
}

assertEquals(3, new Factory().three().get(), "lambda returned from a method");

Maker maker = () -> () -> 4;
assertEquals(4, maker.make().get(), "lambda returning a lambda");

Maker blockMaker = () -> { return () -> 5; };
assertEquals(5, blockMaker.make().get(), "lambda returning a lambda from a block");


/**::
 * a value alone is not a statement, so it cannot be the body of a void lambda
 * { "expectedCompilationError": {"id": "returnValueNotExpected", "line": 9} }
 */
interface Act2 {
    void act();
}

Act2 nothing = () -> 5;


/**::
 * anonymous class with constructor arguments, created in an instance method
 */
class Labeled {
    String label;
    int amount;

    Labeled(String label, int amount) {
        this.label = label;
        this.amount = amount;
    }

    String describe() {
        return label + amount;
    }
}

class Builder {
    Labeled build() {
        return new Labeled("apples", 3) {
            String describe() {
                return "anonymous " + label + amount;
            }
        };
    }
}

Builder b = new Builder();
assertEquals("anonymous apples3", b.build().describe(), "anonymous class gets the constructor arguments, not the outer object");

/**::
 * Anonymous classes in static methods and static field initializers have no enclosing object
 * { "expectedOutput": "static field 10\nhelper 4\n14\ngeneric g\n" }
 */
StaticAnonymous.C.run();
StaticAnonymous.make(4).run();
StaticAnonymous.generic("g").run();

class StaticAnonymous {
   static int counter = 10;
   static Runnable C = new Runnable() {
      public void run() { println("static field " + counter); }
   };
   static void helper(int v) { println("helper " + v); }
   static Runnable make(int v) {
      return new Runnable() {
         public void run() { helper(v); println(counter + v); }
      };
   }
   static <T> Runnable generic(T t) {
      return new Runnable() {
         T copy = t;
         public void run() { println("generic " + copy); }
      };
   }
}

/**::
 * Anonymous classes see the generic type parameters of the enclosing method
 * { "expectedOutput": "s\n6\n" }
 */
println(new GenericAnonymous().m("s").get());
println(GenericAnonymous.sm(5).get() + 1);

interface AnonymousGetter<R> { R get(); }

class GenericAnonymous {
   <R> AnonymousGetter<R> m(R value) {
      Runnable first = new Runnable() { public void run() { } };
      AnonymousGetter<R> g = new AnonymousGetter<R>() {
         public R get() { return value; }
      };
      R local = value;
      return g;
   }
   static <T> AnonymousGetter<T> sm(T value) {
      return new AnonymousGetter<T>() {
         public T get() { return value; }
      };
   }
}

/**::
 * Nested anonymous classes, captured local variables in initializers and calls of methods of enclosing classes
 * { "expectedOutput": "5 7\ninit i4 i\nfoo\nfoo\nhelper 1\nhelper 2\nhelper 3\n" }
 */
new NestedAnonymous().m("i");

class NestedAnonymous {
   int x = 5;
   static void helper(int v) { println("helper " + v); }
   void foo() { println("foo"); }
   class Inner { void call() { helper(1); } }
   void m(String t) {
      int n = 4;
      Runnable r1 = new Runnable() {
         int y = 7;
         public void run() {
            Runnable r2 = new Runnable() {
               public void run() { println(x + " " + y); }
            };
            r2.run();
         }
      };
      r1.run();
      Runnable r3 = new Runnable() {
         String copy;
         String copy2 = t;
         { copy = t + n; }
         public void run() { println("init " + copy + " " + copy2); }
      };
      r3.run();
      Runnable l = () -> foo();
      l.run();
      Runnable a = new Runnable() { public void run() { foo(); } };
      a.run();
      new Inner().call();
      Runnable a2 = new Runnable() { public void run() { helper(2); } };
      a2.run();
      Runnable l2 = () -> helper(3);
      l2.run();
   }
}
