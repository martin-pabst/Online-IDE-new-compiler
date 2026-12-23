/**::
 * Class without constructor: default constructor, default values and initial values of fields
 */

Defaults d = new Defaults();
assertEquals(0, d.i, "default value of int field");
assertEquals(0.0, d.dbl, "default value of double field");
assertFalse(d.b, "default value of boolean field");
assertTrue(d.s == null, "default value of String field");
assertTrue(d.o == null, "default value of object field");
assertEquals(0, d.c, "default value of char field");
assertEquals(42, d.initialized, "field with initial value");
assertEquals("Hello", d.greeting, "String field with initial value");
assertEquals(84, d.computed, "initial value which depends on other field");

class Defaults {
   int i;
   double dbl;
   boolean b;
   String s;
   Object o;
   char c;
   int initialized = 42;
   String greeting = "Hello";
   int computed = initialized * 2;
}

/**::
 * Constructors with and without arguments, overloaded constructors
 */

Rect r1 = new Rect();
assertEquals(1, r1.width, "constructor without arguments");
assertEquals(1, r1.height, "constructor without arguments");

Rect r2 = new Rect(5);
assertEquals(5, r2.width, "constructor with one argument");
assertEquals(5, r2.height, "constructor with one argument");

Rect r3 = new Rect(3, 4);
assertEquals(3, r3.width, "constructor with two arguments");
assertEquals(4, r3.height, "constructor with two arguments");
assertEquals(12, r3.area(), "method uses fields set in constructor");

Rect r4 = new Rect(r3);
assertEquals(3, r4.width, "copy constructor");
r4.width = 10;
assertEquals(3, r3.width, "copy is independent of original");

assertEquals(4, Rect.count, "constructors increment static counter");

class Rect {
   static int count = 0;
   int width;
   int height;

   Rect() {
      this(1, 1);
   }

   Rect(int side) {
      this(side, side);
   }

   Rect(int width, int height) {
      this.width = width;
      this.height = height;
      count++;
   }

   Rect(Rect other) {
      this(other.width, other.height);
   }

   int area() {
      return width * height;
   }
}

/**::
 * Order of initialization: field initializers and instance initializer blocks run before the constructor body
 * { "expectedOutput": "field initializer\ninitializer block\nconstructor: 2\n" }
 */

Order o = new Order();

class Order {
   int value = log("field initializer", 1);

   {
      println("initializer block");
      value++;
   }

   Order() {
      println("constructor: " + value);
   }

   int log(String message, int v) {
      println(message);
      return v;
   }
}

/**::
 * Static initializer block and static fields shared by all objects
 */

assertEquals(100, IdGenerator.start, "static initializer block");
IdGenerator g1 = new IdGenerator();
IdGenerator g2 = new IdGenerator();
assertEquals(100, g1.id, "first id");
assertEquals(101, g2.id, "second id");
assertEquals(102, IdGenerator.next, "static field shared by all objects");

class IdGenerator {
   static int start;
   static int next;
   int id;

   static {
      start = 100;
      next = start;
   }

   IdGenerator() {
      id = next;
      next++;
   }
}

/**::
 * this: parameters shadow fields, this as parameter and as return value
 */

Node n1 = new Node("first");
Node n2 = new Node("second");
n1.append(n2);
assertTrue(n1.next == n2, "this.next = next");
assertTrue(n2.previous == n1, "this passed as argument to other object");
assertEquals("second", n1.next.name, "field access over reference");
assertTrue(n1.self() == n1, "return this");
assertEquals("first", n1.setName("first").name, "this.name = name");
assertEquals("renamed", n1.setName("renamed").name, "method returns this");

class Node {
   String name;
   Node next;
   Node previous;

   Node(String name) {
      this.name = name;
   }

   void append(Node next) {
      this.next = next;
      next.setPrevious(this);
   }

   void setPrevious(Node previous) {
      this.previous = previous;
   }

   Node self() {
      return this;
   }

   Node setName(String name) {
      this.name = name;
      return this;
   }
}

/**::
 * Subclass constructor implicitly calls parameterless constructor of base class
 * { "expectedOutput": "Animal()\nMammal()\nDog()\n" }
 */

Dog dog = new Dog();

class Animal {
   Animal() {
      println("Animal()");
   }
}

class Mammal extends Animal {
   Mammal() {
      println("Mammal()");
   }
}

class Dog extends Mammal {
   Dog() {
      println("Dog()");
   }
}

/**::
 * Subclass without constructor calls parameterless constructor of base class
 * { "expectedOutput": "Base()\n" }
 */

Derived d = new Derived();
assertEquals(7, d.value, "field initialized in base class constructor");
assertEquals(8, d.other, "field of subclass");

class Base {
   int value;

   Base() {
      value = 7;
      println("Base()");
   }
}

class Derived extends Base {
   int other = 8;
}

/**::
 * super(...) calls constructor of base class with arguments
 */

Employee e = new Employee("Ada", 36, 5000);
assertEquals("Ada", e.name, "field set by base class constructor");
assertEquals(36, e.age, "field set by base class constructor");
assertEquals(5000, e.salary, "field set by subclass constructor");
assertEquals("Ada (36), salary: 5000", e.toString(), "overridden toString calls super.toString()");
assertEquals("Ada (36), salary: 5000", "" + e, "overridden toString used in string concatenation");

class Person {
   String name;
   int age;

   Person(String name, int age) {
      this.name = name;
      this.age = age;
   }

   public String toString() {
      return name + " (" + age + ")";
   }
}

class Employee extends Person {
   int salary;

   Employee(String name, int age, int salary) {
      super(name, age);
      this.salary = salary;
   }

   public String toString() {
      return super.toString() + ", salary: " + salary;
   }
}

/**::
 * Subclasses inherit fields and methods, overridden methods are called dynamically
 */

Figure2[] shapes = {new Disc(1), new Square(2), new Square(3)};
double sum = 0;
for (Figure2 shape : shapes) {
   sum += shape.area();
}
assertEquals(Math.PI + 4 + 9, sum, "overridden method called via base class reference");

Figure2 s = new Square(2);
assertEquals("Square with area 4", s.describe(), "base class method calls overridden method");
assertEquals("Square", s.name, "inherited field set by base class constructor");
assertEquals(2, ((Square) s).side, "field of subclass");
assertEquals("Figure2", new Figure2("Figure2").describe().substring(0, 7), "base class method on base class object");

class Figure2 {
   String name;

   Figure2(String name) {
      this.name = name;
   }

   double area() {
      return 0;
   }

   String describe() {
      return name + " with area " + (int) area();
   }
}

class Disc extends Figure2 {
   double radius;

   Disc(double radius) {
      super("Disc");
      this.radius = radius;
   }

   double area() {
      return Math.PI * radius * radius;
   }
}

class Square extends Figure2 {
   int side;

   Square(int side) {
      super("Square");
      this.side = side;
   }

   double area() {
      return side * side;
   }
}

/**::
 * Method of base class calls overridden method of subclass (template method), super.method() calls base class version
 */

Beverage tea = new Tea();
assertEquals("boil water, steep tea, add lemon", tea.prepare(), "template method calls overridden methods");
Beverage coffee = new Coffee();
assertEquals("boil water, brew coffee, add milk and sugar", coffee.prepare(), "super.addCondiments() inside overriding method");

abstract class Beverage {
   String prepare() {
      return "boil water, " + brew() + ", " + addCondiments();
   }

   abstract String brew();

   String addCondiments() {
      return "add milk";
   }
}

class Tea extends Beverage {
   String brew() {
      return "steep tea";
   }

   String addCondiments() {
      return "add lemon";
   }
}

class Coffee extends Beverage {
   String brew() {
      return "brew coffee";
   }

   String addCondiments() {
      return super.addCondiments() + " and sugar";
   }
}

/**::
 * Protected fields and methods are accessible in subclasses
 */

Car car = new Car();
car.drive(50);
car.drive(30);
assertEquals(80, car.getKilometers(), "subclass uses protected field of base class");
assertEquals("Car: 80 km", car.report(), "subclass calls protected method of base class");

class Vehicle {
   protected int kilometers = 0;

   protected String format() {
      return kilometers + " km";
   }

   int getKilometers() {
      return kilometers;
   }
}

class Car extends Vehicle {
   void drive(int km) {
      kilometers += km;
   }

   String report() {
      return "Car: " + format();
   }
}

/**::
 * Interfaces with default methods, class implementing several interfaces
 */

Duck duck = new Duck();
assertEquals("Duck flies", duck.fly(), "method of first interface");
assertEquals("Duck swims", duck.swim(), "method of second interface");
assertEquals("Duck flies and lands", duck.flyAndLand(), "default method calls implemented method");

Flyer f = duck;
assertEquals("Duck flies", f.fly(), "method called via interface reference");

interface Flyer {
   String fly();

   default String flyAndLand() {
      return fly() + " and lands";
   }
}

interface Swimmer {
   String swim();
}

class Duck implements Flyer, Swimmer {
   public String fly() {
      return "Duck flies";
   }

   public String swim() {
      return "Duck swims";
   }
}

/**::
 * Overridden equals method
 */

Money m1 = new Money(5, "EUR");
Money m2 = new Money(5, "EUR");
Money m3 = new Money(5, "USD");
assertTrue(m1.equals(m2), "equals with same values");
assertFalse(m1.equals(m3), "equals with different values");
assertFalse(m1 == m2, "== compares references");
assertFalse(m1.equals("5 EUR"), "equals with object of other class");

class Money {
   int amount;
   String currency;

   Money(int amount, String currency) {
      this.amount = amount;
      this.currency = currency;
   }

   public boolean equals(Object o) {
      if (!(o instanceof Money)) return false;
      Money other = (Money) o;
      return amount == other.amount && currency.equals(other.currency);
   }
}

/**::
 * Overridden method called from base class constructor sees subclass fields with default values
 * { "expectedOutput": "Sub.init: 0\nSub(): 5\n" }
 */

new Sub();

class Super {
   Super() {
      init();
   }

   void init() {
      println("Super.init");
   }
}

class Sub extends Super {
   int x = 5;

   Sub() {
      println("Sub(): " + x);
   }

   void init() {
      println("Sub.init: " + x);
   }
}

/**::
 * Error: constructor with wrong parameters
 * { "expectedCompilationError": {"id": "cantFindConstructor", "line": 5}}
 */
Box b = new Box("wrong");

class Box {
   Box(int size) { }
}

/**::
 * Error: no parameterless constructor exists if another constructor is declared
 * { "expectedCompilationError": {"id": "cantFindConstructor", "line": 5}}
 */
Box b = new Box();

class Box {
   Box(int size) { }
}

/**::
 * Error: subclass constructor has to call super(...) if base class has no parameterless constructor
 * { "expectedCompilationError": {"id": "superCallInConstructorMissing"}}
 */

class Base {
   Base(int x) { }
}

class Derived extends Base {
   Derived() {
      int y = 1;
   }
}

/**::
 * Error: super(...) has to be first statement in constructor
 * { "expectedCompilationErrors": [{"id": "superCallInsideConstructorAfterFirstStatement", "line": 13}, {"id": "superCallInConstructorMissing", "line": 11}]}
 */

class Base {
   Base(int x) { }
}

class Derived extends Base {
   Derived() {
      int y = 1;
      super(y);
   }
}

/**::
 * Error: this(...) has to be first statement in constructor
 * { "expectedCompilationError": {"id": "thisCallInsideConstructorAfterFirstStatement", "line": 11}}
 */

class A {
   A(int x) { }

   A() {
      int y = 1;
      this(y);
   }
}

/**::
 * Error: objects of abstract classes can't be instantiated
 * { "expectedCompilationError": {"id": "cantInstantiateFromAbstractClass", "line": 5}}
 */
Figure f = new Figure();

abstract class Figure {
   abstract double area();
}

/**::
 * Error: subclass has to implement abstract methods of base class
 * { "expectedCompilationError": {"id": "abstractMethodsNotImplemented"}}
 */

abstract class Figure {
   abstract double area();
}

class Hexagon extends Figure {
}

/**::
 * Abstract class doesn't have to implement the methods of its interface; they can be called on it
 * { "expectedOutput": "MySquare: 9\n" }
 */
MySquare s = new MySquare(3);
Figure f = s;
Measurable m = s;
assertEquals(9, f.area(), "Call of interface method via abstract class");
assertEquals(9, m.area(), "Call of interface method via interface");
println(f.describe());

// subclass declared before its abstract base class
class MySquare extends Figure {
   int a;
   MySquare(int a) { this.a = a; }
   public int area() { return a * a; }
   public String name() { return "MySquare"; }
}

interface Measurable {
   int area();
   String name();
}

abstract class Figure implements Measurable {
   // calls interface methods which this abstract class doesn't implement
   public String describe() { return name() + ": " + area(); }
}

/**::
 * Error: concrete subclass has to implement the interface methods its abstract base classes don't implement
 * { "expectedCompilationError": {"id": "abstractMethodsNotImplemented", "line": 15}}
 */
interface Measurable {
   int area();
}

abstract class Figure implements Measurable {
}

abstract class Shape2D extends Figure {
}

class Hexagon extends Shape2D {
}

/**::
 * Abstract class implementing generic interfaces without implementing their methods
 */
ArrayList<Item> items = new ArrayList<>();
items.add(new Item(3));
items.add(new Item(1));
items.add(new Item(2));
Collections.sort(items);
assertEquals(1, items.get(0).value, "Collections.sort calls compareTo implemented in subclass");
assertEquals(3, items.get(2).value, "Collections.sort calls compareTo implemented in subclass");
assertTrue(items.get(0).isSmallerThan(items.get(1)), "Abstract class calls compareTo of Comparable<Base>");

Item item = new Item(7);
assertEquals("77", item.twice(), "Abstract class calls method of generic user interface");
Converter<String> converter = item;
assertEquals("7", converter.convert(), "Call via generic interface");

class Item extends Base {
   Item(int value) { this.value = value; }
   public int compareTo(Base other) { return value - other.value; }
   public String convert() { return "" + value; }
}

interface Converter<T> {
   T convert();
}

abstract class Base implements Comparable<Base>, Converter<String> {
   int value;
   boolean isSmallerThan(Base other) { return compareTo(other) < 0; }
   String twice() { return convert() + convert(); }
}

/**::
 * Generic abstract class implementing a generic interface without implementing its method
 */
NamedBox box = new NamedBox();
assertEquals("box!", box.shout(), "Generic abstract class calls interface method");
Supplier2<String> supplier = box;
assertEquals("box", supplier.supply(), "Call via generic interface");

class NamedBox extends Box<String> {
   public String supply() { return "box"; }
   String shout() { return first() + "!"; }
}

interface Supplier2<T> {
   T supply();
}

abstract class Box<T> implements Supplier2<T> {
   T first() { return supply(); }
}

/**::
 * Error: class has to implement the methods of the super-interfaces of its interfaces
 * { "expectedCompilationError": {"id": "interfaceMethodsNotImplemented", "line": 11}}
 */
interface HasName {
   String name();
}

interface HasNameAndAge extends HasName { }

class Pupil implements HasNameAndAge { }

/**::
 * Methods and default methods of super-interfaces
 */
Pupil p = new Pupil();
HasNameAndAge hnaa = p;
HasName hn = p;
assertEquals("Max", hn.name(), "Call via super-interface");
assertEquals("Max", hnaa.name(), "Call of super-interface method via sub-interface");
assertEquals(15, hnaa.age(), "Call of sub-interface method");
assertEquals("Hello Max", p.greet(), "Default method of super-interface via class");
assertEquals("Hello Max", hnaa.greet(), "Default method of super-interface via sub-interface");
Describable d = p;
assertEquals("Max (15)", d.describe(), "Default method of sub-interface implements method of super-interface");

class Pupil implements HasNameAndAge {
   public String name() { return "Max"; }
   public int age() { return 15; }
}

interface Describable {
   String describe();
}

interface HasName extends Describable {
   String name();
   default String greet() { return "Hello " + name(); }
}

interface HasNameAndAge extends HasName {
   int age();
   default String describe() { return name() + " (" + age() + ")"; }
}

/**::
 * Interface inherited via two sub-interfaces (diamond)
 */
Machine m = new Machine();
assertEquals("Device on", m.info(), "Default method of common super-interface");
Movable mo = m;
Switchable sw = m;
assertEquals("on", mo.state(), "Call via first sub-interface");
assertEquals("Device on", sw.info(), "Default method via second sub-interface");

class Machine implements Movable, Switchable {
   public String state() { return "on"; }
}

interface Device {
   String state();
   default String info() { return "Device " + state(); }
}

interface Movable extends Device { }

interface Switchable extends Device { }

/**::
 * Generic super-interface
 */
TextBox t = new TextBox();
Container<String> c = t;
TextContainer tc = t;
assertEquals("text", c.get(), "Call via generic super-interface");
assertEquals("text", tc.get(), "Call via sub-interface");
assertEquals("text!", tc.loud(), "Default method of generic super-interface");

class TextBox implements TextContainer {
   public String get() { return "text"; }
}

interface Container<T> {
   T get();
   default String loud() { return get() + "!"; }
}

interface TextContainer extends Container<String> { }

/**::
 * Default methods of generic interface, also with type parameter in signature and with lambda
 */
TextBox t = new TextBox();
assertEquals("text!", t.loud(), "Default method via class");
assertEquals("text", t.self(), "Default method with type parameter as return type via class");
assertEquals("Y", t.echo("Y"), "Default method with type parameter as parameter type via class");
Container<String> c = t;
assertEquals("text!", c.loud(), "Default method via interface");
assertEquals("text", c.self(), "Default method with type parameter as return type via interface");
assertEquals("X", c.echo("X"), "Default method with type parameter as parameter type via interface");

Container<Integer> lambda = () -> 42;
assertEquals("42!", lambda.loud(), "Default method of lambda object");
assertEquals(42, lambda.self(), "Default method with type parameter of lambda object");

class TextBox implements Container<String> {
   public String get() { return "text"; }
}

interface Container<T> {
   T get();
   default String loud() { return get() + "!"; }
   default T self() { return get(); }
   default T echo(T value) { return value; }
}

/**::
 * Error: interface with generic super-interface can't cast to variant with other type argument
 * { "expectedCompilationError": {"id": "cantAssignValueToLocalVariable", "line": 7}}
 */
TextContainer tc = new TextBox();
Container<String> c1 = tc;
Container<Integer> c2 = tc;

class TextBox implements TextContainer {
   public String get() { return "text"; }
}

interface Container<T> {
   T get();
}

interface TextContainer extends Container<String> { }

/**::
 * Abstract class implementing a sub-interface calls a method of the super-interface
 */
assertEquals(1, new Impl().g(), "Abstract class calls method of super-interface");

class Impl extends AbstractBase {
   public int f() { return 1; }
}

interface Fi {
   int f();
}

interface Gi extends Fi { }

abstract class AbstractBase implements Gi {
   int g() { return f(); }
}

/**::
 * Error: concrete subclass of abstract class has to implement methods of super-interface
 * { "expectedCompilationError": {"id": "abstractMethodsNotImplemented", "line": 13}}
 */
interface Fi {
   int f();
}

interface Gi extends Fi { }

abstract class AbstractBase implements Gi { }

class Impl extends AbstractBase { }

/**::
 * Error: final classes can't be subclassed (nested classes)
 * { "expectedCompilationError": {"id": "cantExtendFinalClass"}}
 */

class Outer {
   final class Constant {
   }

   class Variable extends Constant {
   }
}
/**::
 * Explicit super(...) call: field initializers and initializer blocks of subclass run after the base class constructor
 * { "expectedOutput": "Base(3)\nshow: 0 null\nfield initializer\ninitializer block\nDerived(): 7 text\n" }
 */

new Derived();

class Base {
   Base(int x) {
      println("Base(" + x + ")");
      show();
   }

   void show() { }
}

class Derived extends Base {
   int value = compute();
   String name = "text";

   {
      println("initializer block");
   }

   Derived() {
      super(3);
      println("Derived(): " + value + " " + name);
   }

   int compute() {
      println("field initializer");
      return 7;
   }

   void show() {
      println("show: " + value + " " + name);
   }
}

/**::
 * Field initializer of inner class uses field of outer object
 */

Outer outer = new Outer();
assertEquals(15, outer.createInner().value, "field initializer of inner class reads field of outer object");

class Outer {
   int base = 10;

   Inner createInner() {
      return new Inner(5);
   }

   class Inner {
      int value = base;

      Inner(int add) {
         value += add;
      }
   }
}

/**::
 * Own class shadows class of the API with same identifier (here: class Robot of package robot)
 */
Robot r = new Robot();
assertEquals("mine", r.name(), "own class Robot");
robot.Robot other = null;
assertTrue(other == null, "qualified name finds API class");

class Robot {
   String name() { return "mine"; }
}

/**::
 * Own class shadows class of the java library; qualified name still finds the library class
 */
Stack s = new Stack();
s.push(1);
assertEquals(1, s.size(), "own Stack");
java.util.Stack<String> js = new java.util.Stack<>();
js.push("a");
js.push("b");
assertEquals("b", js.peek(), "java.util.Stack");
assertEquals("java.util.Stack", js.getClass().getName(), "getName of library class");
assertEquals("Stack", s.getClass().getName(), "getName of own class");
assertEquals("Stack", js.getClass().getSimpleName(), "getSimpleName");
java.util.ArrayList<Integer> list = new java.util.ArrayList<>();
list.add(7); list.add(3);
java.util.Collections.sort(list);
assertEquals(3, list.get(0), "static method via qualified name");

class Stack {
   int n = 0;
   void push(int i) { n++; }
   int size() { return n; }
}

/**::
 * Error: own class with identifier of a type the compiler uses implicitly (here: String)
 * { "expectedCompilationError": {"id": "typenameUsedInLibrary", "line": 5}}
 */
class String {
}

/**::
 * Method with covariant return type implements abstract method of base class (issue #125)
 * { "expectedWarnings": [] }
 */
CovBase b = new CovSub();
assertEquals("CovSub", b.create().name(), "call via base class reference");

CovSub s = new CovSub();
CovSub created = s.create();
assertEquals("CovSub", created.name(), "call via subclass reference yields subclass type");

abstract class CovBase {
   abstract CovBase create();

   String name() {
      return "CovBase";
   }
}

class CovSub extends CovBase {
   @Override
   CovSub create() {
      return new CovSub();
   }

   String name() {
      return "CovSub";
   }
}

/**::
 * Methods with covariant return types are called dynamically, also over several levels and via super
 */
Level1 o1 = new Level1();
assertEquals("Level1", o1.copy().name(), "base class object");
Level1 o2 = new Level2();
assertEquals("Level2", o2.copy().name(), "Level2 object via Level1 reference");
Level1 o3 = new Level3();
assertEquals("Level3", o3.copy().name(), "Level3 object via Level1 reference");
Level2 o4 = new Level3();
Level2 copy4 = o4.copy();
assertEquals("Level3", copy4.name(), "Level3 object via Level2 reference");
Level3 o5 = new Level3();
Level3 copy5 = o5.copy();
assertEquals("Level3", copy5.name(), "Level3 object via Level3 reference");
assertEquals("Level2", o5.copyOfSuper().name(), "super.copy()");
Level1 o6 = new Level4();
assertEquals("Level3", o6.copy().name(), "subclass without overriding method inherits it");

class Level1 {
   Level1 copy() {
      return new Level1();
   }

   String name() {
      return "Level1";
   }
}

class Level2 extends Level1 {
   Level2 copy() {
      return new Level2();
   }

   String name() {
      return "Level2";
   }
}

class Level3 extends Level2 {
   Level3 copy() {
      return new Level3();
   }

   Level2 copyOfSuper() {
      return super.copy();
   }

   String name() {
      return "Level3";
   }
}

class Level4 extends Level3 {
}

/**::
 * Method with covariant return type overrides method of base class and implements interface method with other return type
 */
CovI i1 = new CovC("");
assertEquals("CovC.get", ((CovA) i1.get()).label, "CovC object via interface reference");
CovA a1 = new CovC("");
assertEquals("CovC.get", a1.get().label, "CovC object via base class reference");
CovI i2 = new CovD("");
assertEquals("CovD.get", ((CovA) i2.get()).label, "CovD object via interface reference");
CovA a2 = new CovD("");
assertEquals("CovD.get", a2.get().label, "CovD object via base class reference");
CovC c2 = new CovD("");
assertEquals("CovD.get", c2.get().label, "CovD object via CovC reference");

interface CovI {
   Object get();
}

class CovA {
   String label;

   CovA(String label) {
      this.label = label;
   }

   CovA get() {
      return new CovA("CovA.get");
   }
}

class CovC extends CovA implements CovI {
   CovC(String label) {
      super(label);
   }

   CovC get() {
      return new CovC("CovC.get");
   }
}

class CovD extends CovC {
   CovD(String label) {
      super(label);
   }

   CovD get() {
      return new CovD("CovD.get");
   }
}

/**::
 * Covariant return types: interface method inherited by abstract class, generic base class, arrays
 */
Copyable c1 = new Letter();
assertEquals("Letter", ((Letter) c1.copy()).kind(), "via interface reference");
Doc d1 = new Letter();
assertEquals("Letter", ((Letter) d1.copy()).kind(), "via abstract class reference");

Holder<String> h = new StringHolder("x");
assertEquals("S:x", (String) h.get(), "generic base class");

ArrA arr = new ArrB();
assertEquals(2, arr.items().length, "array return type");
assertEquals("b", ((ArrItem) arr.items()[1]).name, "array return type");

interface Copyable {
   Object copy();
}

abstract class Doc implements Copyable {
}

class Letter extends Doc {
   Letter copy() {
      return new Letter();
   }

   String kind() {
      return "Letter";
   }
}

class Holder<T> {
   T value;

   Holder(T value) {
      this.value = value;
   }

   Object get() {
      return value;
   }
}

class StringHolder extends Holder<String> {
   StringHolder(String value) {
      super(value);
   }

   String get() {
      return "S:" + value;
   }
}

class ArrA {
   Object[] items() {
      return new Object[0];
   }
}

class ArrB extends ArrA {
   ArrItem[] items() {
      return new ArrItem[]{new ArrItem("a"), new ArrItem("b")};
   }
}

class ArrItem {
   String name;

   ArrItem(String name) {
      this.name = name;
   }
}

/**::
 * Method with same signature as library method with return type string (Thread.getName) doesn't cause errors
 */
MyNamedThread t = new MyNamedThread();
assertEquals("mine", t.getName(), "own method");

class MyNamedThread extends Thread {
   String getName() {
      return "mine";
   }
}

/**::
 * Error: overriding method with incompatible return type
 * { "expectedCompilationErrors": [{"id": "overridingMethodHasIncompatibleReturnType", "line": 12}, {"id": "overridingMethodHasIncompatibleReturnType", "line": 13}, {"id": "overridingMethodHasIncompatibleReturnType", "line": 14}, {"id": "overridingMethodHasIncompatibleReturnType", "line": 22}]}
 */
class RetA {
   int value() { return 1; }
   RetA self() { return this; }
   String text() { return ""; }
}

class RetB extends RetA {
   double value() { return 2; }
   String self() { return ""; }
   void text() { }
}

class RetC extends RetA {
   RetC self() { return this; }
}

class RetD extends RetC {
   RetA self() { return this; }
}

/**::
 * @Override at methods which implement interface methods (directly, inherited, generic, default methods, anonymous classes)
 * { "expectedOutput": "anon\n-1\nsub2\n", "expectedWarnings": [{"id": "overrideAnnotationNotNecessary", "line": 43}] }
 */
Runnable r = new Runnable() {
   @Override public void run() { println("anon"); }
};
r.run();
Comparator<String> cmp = new Comparator<String>() {
   @Override public int compare(String a, String b) { return a.compareTo(b); }
};
println(cmp.compare("a", "b"));
println(new OvSub2().get());

interface OvI1 { void a(); }
interface OvI2 extends OvI1 { void b(); }
abstract class OvBase implements OvI2 { }
class OvSub extends OvBase {
   @Override public void a() { }
   @Override public void b() { }
}
class OvDirect implements Runnable, Comparable<OvDirect> {
   @Override public void run() { }
   @Override public int compareTo(OvDirect o) { return 0; }
   @Override public String toString() { return "D"; }
}
interface OvG<T> {
   <R> OvG<R> map(Function<? super T, ? extends R> f);
   T get();
}
abstract class OvGImpl<T> implements OvG<T> {
   @Override public <R> OvG<R> map(Function<? super T, ? extends R> f) { return null; }
}
abstract class OvSub1 implements OvG<String> { }
class OvSub2 extends OvSub1 {
   @Override public String get() { return "sub2"; }
   @Override public <R> OvG<R> map(Function<? super String, ? extends R> f) { return null; }
}
interface OvD { default void d() { } }
class OvDImpl implements OvD { @Override public void d() { } }
class OvWrong implements Runnable {
   public void run() { }
   @Override public void runn() { }
}

/**::
 * Own methods whose identifiers start with fail or assert
 */
int failCount() {
    return 3;
}
assertEquals(3, failCount(), "failCount()");
Counter counter = new Counter();
assertEquals(4, counter.failures(), "counter.failures()");
assertEquals(5, counter.assertSomething(), "counter.assertSomething()");
assertEquals(9, counter.sum(), "counter.sum()");

class Counter {
    int failures() {
        return 4;
    }
    int assertSomething() {
        return 5;
    }
    int sum() {
        assertTrue(true, "assertion inside class");
        return failures() + assertSomething();
    }
}

/**::
 * Final fields can only be assigned in the constructors of their class, static final fields only by their initializer
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToTerm", "line": 6}, {"id": "cantAssignValueToTerm", "line": 13}, {"id": "cantAssignValueToTerm", "line": 16}, {"id": "cantAssignValueToTerm", "line": 22}] }
 */
FinalA a = new FinalA(3);
a.x = 5;

class FinalA {
    final int x;
    static final int Y = 5;
    FinalA(int x) {
        this.x = x;
        Y = 6;
    }
    void set() {
        this.x = 4;
    }
}
class FinalB extends FinalA {
    FinalB() {
        super(1);
        x = 2;
    }
}


/**::
 * A call of a base class method on super in a constructor is no super(...) call: the implicit super() call and the field initializers still run
 */
SuperFooB b = new SuperFooB();
assertEquals(5, b.x, "base class constructor has run");
assertEquals(7, b.y, "field initializer has run");

class SuperFooA {
    int x;
    SuperFooA() { x = 5; }
    void foo() { }
}

class SuperFooB extends SuperFooA {
    int y = 7;
    SuperFooB() { super.foo(); }
}

/**::
 * A duplicate type declaration doesn't keep the following types from being compiled
 * { "expectedCompilationErrors": [{"id": "typenameAlreadyInUse", "line": 6}, {"id": "cantAssignValueToLocalVariable", "line": 7}] }
 */
class D1 {}
class D1 {}
class D2 { void m() { int i = "x"; } }

/**::
 * Fields of interfaces are implicitly public static final
 */
assertEquals(5, ConstantsJ.X, "constant of interface");
assertEquals(6, new ConstantsK().get(), "constant of implemented interface");

interface ConstantsJ { int X = 5; }
class ConstantsK implements ConstantsJ { int get() { return X + 1; } }

/**::
 * Local variables of a static initializer block get slots of their own
 */
assertEquals(10, StaticBlockSum.sum, "sum computed in static initializer block");
assertEquals(3, StaticBlockSum.other, "second static initializer block");

class StaticBlockSum {
    static int sum;
    static int other;
    static { int s = 0; for (int i = 1; i <= 4; i++) s += i; sum = s; }
    static { int a = 1; int b = 2; other = a + b; }
}

/**::
 * Local variables of an instance initializer block don't overwrite the parameters of the constructor
 */
InitBlockK k = new InitBlockK(5);
assertEquals(7, k.a, "instance initializer block");
assertEquals(5, k.b, "constructor parameter");
InitBlockK k2 = new InitBlockK(1, 2);
assertEquals(7, k2.a, "instance initializer block (2nd constructor)");
assertEquals(3, k2.b, "constructor parameters (2nd constructor)");

class InitBlockK {
    int a;
    int b;
    { int t = 7; a = t; }
    InitBlockK(int p) { b = p; }
    InitBlockK(int p, int q) { int r = p + q; b = r; }
}


/**::
 * Static initializers run in the order of their dependencies, independent of the order of declaration
 * { "expectedOutput": "5\n6\n7\n" }
 */
println(StaticOrderB.b);
println(StaticOrderA.a);
println(StaticOrderC.c);
class StaticOrderB { static int b = new ArrayList<Integer>().size() + 5; }
class StaticOrderC { static int c; static { c = StaticOrderA.a + 1; } }
class StaticOrderA { static int a = StaticOrderB.b + 1; }


/**::
 * Standard constructors of a class hierarchy which is declared subclass first
 * { "expectedOutput": "a1 b2 c3 5\na1 b2 6\n" }
 */
StdChainC c = new StdChainC(5);
println(c.s + " " + c.c + " " + c.v);
StdChainD d = new StdChainD(6);
println(d.s + " " + d.v);
class StdChainD extends StdChainB { }
class StdChainC extends StdChainB { String c = "c3"; }
class StdChainB extends StdChainA { String b = "b2"; StdChainB(int v) { super(v); s = s + " " + b; } }
class StdChainA { String a = "a1"; String s; int v; StdChainA(int v) { this.v = v; s = a; } }

/**::
 * Standard constructor of a subclass of a parameterized class
 * { "expectedOutput": "hi 1 2\n" }
 */
StdGenericD d = new StdGenericD("hi");
println(d.t + " " + d.z + " " + d.w);
class StdGenericBase<T> { T t; int w = 2; StdGenericBase(T t) { this.t = t; } }
class StdGenericD extends StdGenericBase<String> { int z = 1; }

/**::
 * toJson and fromJson of a nested class and of a subclass
 * { "expectedOutput": "3 4\n7\n" }
 */
JsonOuter.N n = new JsonOuter.N();
n.x = 3; n.y = 4;
JsonOuter.N m = JsonOuter.N.fromJson(n.toJson());
println(m.x + " " + m.y);
JsonSub s = new JsonSub();
s.q = 7;
JsonSub s2 = JsonSub.fromJson(s.toJson());
println(s2.q);
class JsonOuter { static class N { int x; int y; } }
class JsonSuper { int p; }
class JsonSub extends JsonSuper { int q; }

/**::
 * Enum with constructor, field initializer and instance initializer block
 * { "expectedOutput": "RED 1 10 11\nGREEN 2 10 12\n" }
 */
for (Hue c : Hue.values()) println(c + " " + c.n + " " + c.k + " " + c.sum);
enum Hue {
    RED(1), GREEN(2);
    int n;
    int k = 10;
    int sum;
    { sum = k; }
    private Hue(int n) { this.n = n; sum += n; }
}

/**::
 * Constructor calling another one with this(...): the instance initializer runs once, in the called constructor
 * { "expectedOutput": "6 2 3 1\n" }
 */
ThisCallT t = new ThisCallT();
println(t.x + " " + t.y + " " + t.z + " " + t.initializerRuns);
class ThisCallT {
    int x;
    int y = 2;
    int z;
    int initializerRuns;
    { int q = 3; z = q; initializerRuns++; }
    ThisCallT() { this(6); }
    ThisCallT(int x) { this.x = x; }
}

/**::
 * Explicit super(...) call whose argument is a lambda function, then the instance initializer
 * { "expectedOutput": "10 4\n" }
 */
SuperLambdaK k = new SuperLambdaK();
println(k.v + " " + k.w);
class SuperLambdaJ { int v; SuperLambdaJ(Function<Integer, Integer> f) { v = f.apply(5); } }
class SuperLambdaK extends SuperLambdaJ { int w = 4; SuperLambdaK() { super(n -> n * 2); } }

/**::
 * Constants of interfaces as case labels
 * { "expectedOutput": "two\n" }
 */
int a = 2;
switch (a) {
    case Consts.ONE: println("one"); break;
    case Consts.TWO: println("two"); break;
}
interface Consts { int ONE = 1; int TWO = 2; }


/**::
 * Enum constructors without visibility modifier are implicitly private
 * { "expectedOutput": "2 3\n" }
 */
println(Size.SMALL.n + " " + Size.LARGE.n);
enum Size {
    SMALL(2), LARGE(3);
    int n;
    Size(int n) { this.n = n; }
}

/**::
 * Enum constructors must not be public or protected
 * { "expectedCompilationErrors": [{"id": "enumConstructorsMustBePrivate", "line": 9}, {"id": "enumConstructorsMustBePrivate", "line": 10}] }
 */
println(Level.LOW);
enum Level {
    LOW(1), HIGH("x");
    int n;
    public Level(int n) { this.n = n; }
    protected Level(String s) { n = 0; }
}

/**::
 * Enums: switch on null, valueOf of unknown names, compareTo and Comparable
 * { "expectedOutput": "npe\nNo enum constant Farbe.PINK\niae\nGRUEN\n-2\n2\n[ROT, GRUEN, BLAU]\n" }
 */
Farbe f = null;
try {
    switch (f) {
        case ROT: System.out.println("rot"); break;
    }
} catch (NullPointerException e) {
    System.out.println("npe");
}
try {
    System.out.println(Farbe.valueOf("PINK"));
} catch (IllegalArgumentException e) {
    System.out.println(e.getMessage());
}
try {
    System.out.println(Farbe.valueOf("zaehler"));
} catch (IllegalArgumentException e) {
    System.out.println("iae");
}
System.out.println(Farbe.valueOf("GRUEN"));
System.out.println(Farbe.ROT.compareTo(Farbe.BLAU));
Comparable<Farbe> c = Farbe.BLAU;
System.out.println(c.compareTo(Farbe.ROT));
ArrayList<Farbe> list = new ArrayList<>();
list.add(Farbe.BLAU); list.add(Farbe.ROT); list.add(Farbe.GRUEN);
Collections.sort(list);
System.out.println(list);

enum Farbe {
    ROT, GRUEN, BLAU;
    static int zaehler = 3;
}

/**::
 * Private methods aren't overridden (a method with the same signature in a subclass doesn't replace them)
 * { "expectedOutput": "A.priv\nA.priv\nB.priv\nC.priv\nA.priv\nE.m\n" }
 */
new B().callPriv();
new C().callPriv();
new B().priv();
new C().callPrivC();
new D().callPriv();
new E().callM();
class A {
   private void priv() { System.out.println("A.priv"); }
   void callPriv() { priv(); }
   public void m() { System.out.println("A.m"); }
   void callM() { m(); }
}
class B extends A { public void priv() { System.out.println("B.priv"); } }
class C extends A { private void priv() { System.out.println("C.priv"); } void callPrivC() { priv(); } }
class D extends B { }
// weaker access than the overridden method (an error in java): it still overrides
class E extends A { private void m() { System.out.println("E.m"); } }

/**::
 * Static method must not read instance fields
 * { "expectedCompilationError": { "id": "nonStaticFieldInStaticContext", "line": 8 } }
 */
A.s();
class A { int v = 1;
   static int s() {
      return v;
   }
}

/**::
 * Lambda in static method must not read instance fields
 * { "expectedCompilationError": { "id": "nonStaticFieldInStaticContext", "line": 8 } }
 */
A.s();
class A { int v = 1;
   static void s() {
      Runnable r = () -> System.out.println(v);
   }
}

/**::
 * Static nested class must not read instance fields of the outer class
 * { "expectedCompilationError": { "id": "nonStaticFieldInStaticContext", "line": 8 } }
 */
class A { int v = 1;
   static class B {
      int get() {
         return v;
      }
   }
}

/**::
 * Instance fields in non-static contexts
 * { "expectedOutput": "1 1 1 5\n1\n" }
 */
new A().t();
class A { int v = 1; static int sv = 5;
   class B { int get() { return v; } }
   void t() {
      Function<Integer, Integer> s = x -> v;
      Runnable r = new Runnable() { public void run() { System.out.println(v + " " + s.apply(0) + " " + get2() + " " + sv); } };
      r.run(); System.out.println(new B().get());
   }
   int get2() { return v; }
}

/**::
 * values() and valueOf() without qualifier inside an enum
 * { "expectedOutput": "3 B\n" }
 */
System.out.println(F.A.count() + " " + F.A.byName("B"));
enum F { A, B, C;
   int count() { return values().length; }
   F byName(String n) { return valueOf(n); }
}


/**::
 * Enum implementing interfaces
 * { "expectedOutput": "9.0 4.0\nshape b\ntrue true\n4.0\n13.0\n" }
 */
Shape sh = Sq.B;
println(sh.area() + " " + Sq.A.area());
Named n = Sq.B;
println(n.describe());
Object o = Sq.A;
println((o instanceof Shape) + " " + (o instanceof Named));
println(((Shape) o).area());
List<Shape> shapes = new ArrayList<>();
shapes.add(Sq.A);
shapes.add(Sq.B);
double total = 0;
for (Shape s : shapes) total += s.area();
println(total);

interface Shape { double area(); }
interface Named {
   String label();
   default String describe() { return "shape " + label(); }
}
enum Sq implements Shape, Named {
   A(2), B(3);
   private double side;
   Sq(double side) { this.side = side; }
   public double area() { return side * side; }
   public String label() { return name().toLowerCase(); }
}


/**::
 * An enum has to implement the methods of its interfaces (or the bodies of all its constants)
 * { "expectedCompilationErrors": [{"id": "enumConstantMustImplementAbstractMethods", "line": 7}, {"id": "onlyInterfacesAfterImplements", "line": 9}] }
 */
interface Shape { double area(); }
enum Sq implements Shape {
   A, B
}
enum T implements Object { X }


/**::
 * Enum constants with class bodies
 * { "expectedOutput": "PLUS + 7 0 [+]\ntimes * 12 1 [*]\n2 0\ntimes!\ntrue false\nwoof meow ... \nHello Hallo\n" }
 */
for (Op o : Op.values()) {
   println(o + " " + o.symbol + " " + o.apply(3, 4) + " " + o.ordinal() + " " + o.sym());
}
Op.TIMES.apply(2, 2);
println(Op.TIMES.count() + " " + Op.PLUS.count());

Op op = Op.valueOf("TIMES");
switch (op) {
   case PLUS -> println("plus");
   case TIMES -> println("times!");
}
println((op == Op.TIMES) + " " + (Op.PLUS.getClass() == Op.TIMES.getClass()));

for (Animal a : Animal.values()) print(a.sound() + " ");
println();

Greeter gr = Lang.EN;
println(gr.greet() + " " + Lang.DE.greet());

enum Op {
   PLUS("+") {
      int apply(int a, int b) { return a + b; }
   },
   TIMES("*") {
      int calls = 0;
      int apply(int a, int b) { calls++; return helper(a) * b; }
      int helper(int a) { return a; }
      int count() { return calls; }
      public String toString() { return "times"; }
   };
   final String symbol;
   Op(String symbol) { this.symbol = symbol; }
   abstract int apply(int a, int b);
   int count() { return 0; }
   String sym() { return "[" + symbol + "]"; }
}

enum Animal {
   DOG { String sound() { return "woof"; } },
   CAT { String sound() { return "meow"; } },
   FISH;
   String sound() { return "..."; }
}

interface Greeter { String greet(); }
enum Lang implements Greeter {
   DE { public String greet() { return "Hallo"; } },
   EN { public String greet() { return "Hello"; } };
}


/**::
 * Enum constants have to implement the abstract methods of their enum
 * { "expectedCompilationErrors": [{"id": "enumConstantMustImplementAbstractMethods", "line": 6}, {"id": "enumConstantMustImplementAbstractMethods", "line": 7}] }
 */
enum Op {
   PLUS,
   MINUS { int f() { return 1; } },
   TIMES { int apply(int a) { return a; } };
   abstract int apply(int a);
}


/**::
 * Enums implementing generic interfaces, super and this in the bodies of enum constants
 * { "expectedOutput": "5 6\n[c, b, a]\n7\ndog: woof DOG\nX1 Y\n" }
 */
Conv<Integer> c = IntConv.I;
Conv<Integer> d = IntConv.J;
println(c.conv("5") + " " + d.conv("5"));
List<String> l = new ArrayList<>();
l.add("b"); l.add("a"); l.add("c");
l.sort(Cmp.REVERSE);
println(l);
Function<Integer, Integer> f = Fn.INC;
println(f.apply(6));
println(Animal.DOG.sound() + " " + Animal.DOG.self());
println(Outer.E.X.f() + " " + Outer.E.Y.f());

interface Conv<T> { T conv(String s); }
enum IntConv implements Conv<Integer> {
   I, J { public Integer conv(String s) { return super.conv(s) + 1; } };
   public Integer conv(String s) { return Integer.parseInt(s); }
}
enum Cmp implements Comparator<String> {
   REVERSE { public int compare(String a, String b) { return b.compareTo(a); } };
}
enum Fn implements Function<Integer, Integer> {
   INC { public Integer apply(Integer x) { return x + 1; } };
}
enum Animal {
   DOG {
      String sound() { return "dog: " + super.sound(); }
      Animal self() { return this; }
   },
   CAT;
   String sound() { return "woof"; }
   Animal self() { return null; }
}
class Outer {
   enum E {
      X { String f() { Function<Integer, String> g = i -> name() + i; return g.apply(1); } },
      Y;
      String f() { return name(); }
   }
}


/**::
 * Private members of an enum aren't inherited by the bodies of its constants
 * { "expectedCompilationErrors": [{"id": "nonStaticFieldInStaticContext", "line": 6}] }
 */
enum P {
   A { int g() { return v; } };
   private int v = 1;
   int g() { return 0; }
}

/**::
 * getClass().getSimpleName() and getName() for classes, nested classes and library classes
 * { "expectedOutput": "P Q P$Q ArrayList java.util.ArrayList String\n" }
 */
println(new P().getClass().getSimpleName() + " " + new P.Q().getClass().getSimpleName() + " " + new P.Q().getClass().getName() + " " + new ArrayList<String>().getClass().getSimpleName() + " " + new ArrayList<String>().getClass().getName() + " " + "x".getClass().getSimpleName());
class P { static class Q { } }

/**::
 * static interface methods
 * { "expectedOutput": "5\n12\n7\n4\n[a, b]\n" }
 */
import java.util.*;

interface Op {
   int C = 3;
   int apply(int a, int b);
   static Op plus() { return (a, b) -> a + b; }
   static int doIt(Op op, int a, int b) { return op.apply(a, b); }
   static int twice(int a) { return doIt(plus(), a, a); }
   static <T> List<T> listOf(T a, T b) { List<T> l = new ArrayList<>(); l.add(a); l.add(b); return l; }
}
class Times implements Op {
   public int apply(int a, int b) { return a * b; }
}
// a functional interface may have static methods
Op minus = (a, b) -> a - b;
System.out.println(Op.plus().apply(2, 3));
System.out.println(Op.doIt(new Times(), 3, 4));
System.out.println(minus.apply(10, Op.C));
System.out.println(Op.twice(2));
List<String> l = Op.listOf("a", "b");
System.out.println(l);

/**::
 * static interface methods aren't inherited and need a body
 * { "expectedCompilationErrors": [{"id": "noSemicolonAsMethodBody", "line": 9}, {"id": "methodNeedsMethodBody", "line": 9}, {"id": "cantFindMethod", "line": 12}, {"id": "cantFindMethod", "line": 14}] }
 */
interface I {
   static int f() { return 1; }
}
interface J {
   static void g();
}
class K implements I {
   int h() { return f(); }
}
System.out.println(K.f());

/**::
 * top level final, public final and abstract classes before and after statements of the main program
 * { "expectedOutput": "1 3 A B 7\n" }
 */
final int x = 1;
System.out.print(x + " ");
final class A { String name() { return "A"; } }
public final class B { String name() { return "B"; } }
int y = 3;
System.out.print(y + " ");
abstract class Shape { abstract int area(); }
class Square extends Shape { int area() { return 7; } }
System.out.println(new A().name() + " " + new B().name() + " " + new Square().area());

/**::
 * static isn't allowed in front of a top level class
 * { "expectedCompilationErrors": [{"id": "staticTopLevelType", "line": 5}] }
 */
static class A { }
A a = new A();

/**::
 * sealed, non-sealed and permits aren't supported (yet): one error for each, the types work as without them
 * { "expectedOutput": "circle square", "expectedCompilationErrors": [{"id": "sealedTypesNotSupported", "line": 5}, {"id": "sealedTypesNotSupported", "line": 5}, {"id": "sealedTypesNotSupported", "line": 7}] }
 */
sealed interface Shape permits Circle, Square { String name(); }
final class Circle implements Shape { public String name() { return "circle"; } }
non-sealed class Square implements Shape { public String name() { return "square"; } }
Shape s = new Circle();
System.out.print(s.name() + " " + new Square().name());

/**::
 * sealed, non-sealed and permits in a class: errors
 * { "expectedCompilationErrors": [{"id": "sealedTypesNotSupported", "line": 6}, {"id": "sealedTypesNotSupported", "line": 6}, {"id": "sealedTypesNotSupported", "line": 8}, {"id": "sealedTypesNotSupported", "line": 9}, {"id": "sealedTypesNotSupported", "line": 9}] }
 */
class Outer {
   sealed interface Shape permits Circle, Square { }
   final class Circle implements Shape { }
   non-sealed class Square implements Shape { }
   sealed abstract class Base permits Derived { }
   final class Derived extends Base { }
}

/**::
 * sealed, permits and non as identifiers
 * { "expectedOutput": "3 4 2\n" }
 */
int sealed = 2, permits = 3, non = 5;
System.out.print(non-sealed + " ");
sealed = 4;
System.out.print(sealed + " ");
class C {
   int sealed = 2;
   int get() { return sealed; }
}
System.out.println(new C().get());
