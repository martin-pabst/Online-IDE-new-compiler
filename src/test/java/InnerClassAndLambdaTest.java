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


/**::
 * Lambda functions and anonymous classes nested in each other read local variables of a method further out
 * { "expectedOutput": "42\n43\n44\n45\n" }
 */
new CaptureHolder().run(42);

class CaptureHolder {
    void run(int x) {
        int y = x + 2;
        Runnable r = new Runnable() {
            public void run() {
                int dummy = 7;
                Function<Integer, Integer> f = (n) -> n + x;
                println(f.apply(0));
                Runnable inner = new Runnable() {
                    public void run() { int dummy2 = 8; println(x + 1); }
                };
                inner.run();
            }
        };
        r.run();
        Function<Integer, Integer> outer = (a) -> {
            int dummy = 9;
            Function<Integer, Integer> g = (b) -> b + y;
            return g.apply(a);
        };
        println(outer.apply(0));
        Runnable twice = () -> {
            int dummy = 10;
            Runnable once = () -> println(y + 1);
            once.run();
        };
        twice.run();
    }
}


/**::
 * Anonymous class in an instance method: constructor arguments, captured variables and field initializers
 * { "expectedOutput": "5 7 9\n" }
 */
AnonymousTester t = new AnonymousTester();
t.run(7);
class AnonymousBase { int b; AnonymousBase(int b) { this.b = b; } String show() { return "" + b; } }
class AnonymousTester {
    int nine = 9;
    void run(int seven) {
        AnonymousBase x = new AnonymousBase(5) {
            int f = seven;
            String show() { return b + " " + f + " " + nine; }
        };
        println(x.show());
    }
}
