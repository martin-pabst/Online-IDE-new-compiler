/**::
 * Test array literals in field initialization
 */

A a = new A();
a.test();
A b = new A();
b.array[2] = 20;

a.test();
assertEquals(20, b.array[2], "Test if array literal in field initialization is created anew for every object.");

class A {
   int[] array = {1, plus(7, 2), 7 + 4};

   String names[] = {"Charles", "Lucy", "Emma"};

   void test(){
      assertEquals(11, array[2], "Test array literal in field initialization.");
      assertEquals(9, array[1], "Test array literal in field initialization.");
      assertEquals("Charles", names[0], "Test array literal with alternative type syntax");
   }

   int plus(int a, int b){
    return a + b;
   }

}

/**::
 * Test multi-dimensional array literals
 */

int[][] testArray = {{1, 2}, {3, 4}};

assertEquals(2, testArray.length, "Test length of array literal");

String s = "" + testArray;

assertEquals("[[1, 2], [3, 4]]", s, "Cast from array to string doesn't work.");

int[][][] threeDimensional = {testArray, testArray};

String s1 = "" + threeDimensional;
assertEquals("[[[1, 2], [3, 4]], [[1, 2], [3, 4]]]", "" + threeDimensional, "Cast from array to string doesn't work.");

// cast arrays of objects to string:
class Test {

   int i;

   Test(int i) {
      this.i = i;
   }

   String toString() {
      return "Zahl: " + i;
   }
}

Test[] a1 = { new Test(0), new Test(1), new Test(2) };

Test[][] a2 = { a1, a1 };

String a1String = "" + a1;
String a2String = "" + a2;

assertEquals("[Zahl: 0, Zahl: 1, Zahl: 2]", a1String, "Casting array of objects to string doesn't work.");
assertEquals("[[Zahl: 0, Zahl: 1, Zahl: 2], [Zahl: 0, Zahl: 1, Zahl: 2]]", a2String, "Casting array of objects to string doesn't work.");

/**::
 * new array whose last dimensions have no length: elements are null
 * { "expectedOutput": "[null, null]\nnpe\n7\n0\n" }
 */
int[][] a = new int[2][];
println(a);
assertTrue(a[0] == null && a[1] == null, "arrays in the second dimension don't exist yet");
try { println(a[0].length); } catch (NullPointerException e) { println("npe"); }
a[1] = new int[3];
a[1][2] = 7;
println(a[1][2]);
println(a[1][0]);

String[][][] s = new String[2][3][];
assertEquals(3, s[1].length, "second dimension has a length");
assertTrue(s[1][2] == null, "third dimension doesn't");
s[1][2] = new String[]{"x"};
assertEquals("x", s[1][2][0], "third dimension");

/**::
 * Error: array dimension with length after a dimension without length
 * { "expectedCompilationError": {"id": "arrayLengthAfterDimensionWithoutLength", "line": 5}}
 */
int[][][] a = new int[2][][3];

/**::
 * Array covariance: a String array seen as Object[] is the same array
 * { "expectedOutput": "a b\nnull\nx\ntrue\n1true1\ncaught java.lang.Integer\n2\n" }
 */
String[] sa = {"a", "b"};
Object[] objs = sa;
System.out.println(objs[0] + " " + objs[1].toString());
Object[] objs2 = new String[2];
System.out.println(objs2[0]);
objs[0] = "x";
System.out.println(sa[0]);
String[] back = (String[]) objs;
System.out.println(back == sa);
System.out.println(sa[0].length() + "" + objs[1].equals("b") + objs[1].toString().length());
try { objs[1] = 5; } catch (ArrayStoreException e) { System.out.println("caught " + e.getMessage()); }
System.out.println(objs.length);

/**::
 * Array covariance: String arrays as arguments for Object[], T[] and Object...
 * { "expectedOutput": "a,b,\n[a, b]\n2 a\nb-a\nab\n" }
 */
String[] sa = {"a", "b"};
printAll(sa);
List<String> l = Arrays.asList(sa);
System.out.println(l);
System.out.println(l.size() + " " + l.get(0));
System.out.println(String.format("%2$s-%1$s", sa));
swap(sa);
System.out.println(sa[1] + sa[0]);
void printAll(Object[] a) { for (Object o : a) System.out.print(o + ","); System.out.println(); }
<T> void swap(T[] a) { T h = a[0]; a[0] = a[1]; a[1] = h; }

/**::
 * Array covariance: two-dimensional String arrays and casts to String[]
 * { "expectedOutput": "c\nd\nClassCastException\ntrue\n" }
 */
String[][] s2 = {{"a", "b"}, {"c", "d"}};
Object[][] o2 = s2;
System.out.println(o2[1][0]);
Object[] o1 = s2;
String[] row = (String[]) o1[1];
System.out.println(row[1]);
Object[] plain = {"x", "y"};
try { String[] s = (String[]) plain; System.out.println(s[0]); } catch (ClassCastException e) { System.out.println("ClassCastException"); }
Object[] n = (Object[]) null;
Object o = (Object) new Integer[2];
System.out.println(n == null);
