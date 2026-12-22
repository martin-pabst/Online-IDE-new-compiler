/**::
 * Arrays.toString and deepToString for arrays of all types
 * { "expectedOutput": "[1, 2, 3]\n[1.0, 2.5]\n[1.5]\n[a, b]\n[true, false]\n[x, null]\n[[1, 2], [3]]\nnull\n[]\n" }
 */
println(Arrays.toString(new int[]{1, 2, 3}));
println(Arrays.toString(new double[]{1, 2.5}));
println(Arrays.toString(new float[]{1.5f}));
println(Arrays.toString(new char[]{'a', 'b'}));
println(Arrays.toString(new boolean[]{true, false}));
println(Arrays.toString(new String[]{"x", null}));
println(Arrays.deepToString(new int[][]{{1, 2}, {3}}));
int[] nothing = null;
println(Arrays.toString(nothing));
println(Arrays.toString(new long[0]));

/**::
 * Arrays.sort: primitive types, ranges, objects (natural ordering, stable with comparator)
 * { "expectedOutput": "[-3, 1, 2, 5]\n[-0.0, 0.0, 1.5, NaN]\n[a, b, c]\n[5, 1, 2, 9]\n[ant, bee, cat]\n[P1a, P1b, P2a]\n[cat, bee, ant]\n" }
 */
int[] a = {5, 2, -3, 1};
Arrays.sort(a);
println(Arrays.toString(a));
double[] d = {Double.NaN, 1.5, 0.0, -0.0};
Arrays.sort(d);
println(Arrays.toString(d));
char[] c = {'c', 'a', 'b'};
Arrays.sort(c);
println(Arrays.toString(c));
int[] r = {5, 9, 2, 1};
Arrays.sort(r, 1, 4);
Arrays.sort(r, 1, 3);
println(Arrays.toString(new int[]{r[0], r[1], r[2], r[3]}));
String[] s = {"cat", "ant", "bee"};
Arrays.sort(s);
println(Arrays.toString(s));
P[] p = {new P(2, "a"), new P(1, "a"), new P(1, "b")};
Arrays.sort(p, (x, y) -> x.n - y.n);
println(Arrays.toString(p));
Arrays.sort(s, Comparator.reverseOrder());
println(Arrays.toString(s));
class P {
    int n; String t;
    P(int n, String t) { this.n = n; this.t = t; }
    public String toString() { return "P" + n + t; }
}

/**::
 * Arrays.fill, equals, copyOf, copyOfRange, binarySearch
 * { "expectedOutput": "[7, 7, 7]\n[0, 4, 4, 0]\ntrue false true false\ntrue\n[1, 2, 0, 0] [1]\n[b, c] [x, null]\n2 -3\n" }
 */
int[] a = new int[3];
Arrays.fill(a, 7);
println(Arrays.toString(a));
int[] b = new int[4];
Arrays.fill(b, 1, 3, 4);
println(Arrays.toString(b));
println(Arrays.equals(new int[]{1, 2}, new int[]{1, 2}) + " " + Arrays.equals(new int[]{1}, new int[]{2}) + " " + Arrays.equals(new double[]{Double.NaN}, new double[]{Double.NaN}) + " " + Arrays.equals(new double[]{0.0}, new double[]{-0.0}));
println(Arrays.equals(new String[]{"a", "b"}, new String[]{"a", "b"}));
println(Arrays.toString(Arrays.copyOf(new int[]{1, 2}, 4)) + " " + Arrays.toString(Arrays.copyOf(new int[]{1, 2}, 1)));
String[] s = {"a", "b", "c"};
String[] part = Arrays.copyOfRange(s, 1, 3);
String[] longer = Arrays.copyOf(new String[]{"x"}, 2);
println(Arrays.toString(part) + " " + Arrays.toString(longer));
int[] sorted = {1, 3, 5, 7};
println(Arrays.binarySearch(sorted, 5) + " " + Arrays.binarySearch(sorted, 4));

/**::
 * Arrays: exceptions and streams
 * { "expectedOutput": "iae\naioobe\nnase\n10 3\n2\n" }
 */
int[] a = {3, 1, 2};
try { Arrays.sort(a, 2, 1); } catch (IllegalArgumentException e) { println("iae"); }
try { Arrays.fill(a, 0, 4, 1); } catch (ArrayIndexOutOfBoundsException e) { println("aioobe"); }
try { Arrays.copyOf(a, -1); } catch (NegativeArraySizeException e) { println("nase"); }
println(Arrays.stream(new int[]{1, 2, 3, 4}).sum() + " " + Arrays.stream(a).count());
println(Arrays.stream(new String[]{"a", "bb", "cc"}).filter(x -> x.length() == 2).count());
