/**::
 * Test casting primitive types
 */

char c = 'A';
int i = c;

assertEquals(65, i, "Casting char to int doesn't work.");
assertEquals(65, (int)c, "Casting char to int doesn't work.");

char c1 = (char)i;
assertEquals('A', c1, "Casting int to char doesn't work.");
assertEquals('A', (char)65, "Casting int to char doesn't work.");
assertEquals(77, (char)65 + 12, "Casting int to char doesn't work.");


/**::
 * modulo for chars
 */

char c = 'A';
assertEquals(5, c % 10, "char modulo int failed");
assertEquals(16, c % '1' ,"char modulo char failed");

/**::
 * Parenthesized constant expressions are constant expressions (implicit narrowing needs a constant)
 */
byte b = (100 + 27);
assertEquals(127, b, "byte b = (100 + 27)");
byte b2 = (3 + 4) * 2;
assertEquals(14, b2, "byte b2 = (3 + 4) * 2");
char c = ('A');
assertEquals('A', c, "char c = ('A')");

/**::
 * Conversions of char to other numeric types
 */
char c = 'a';
assertEquals(48.5, (double) c / 2, "(double) c / 2");
assertEquals(48.5, (float) c / 2, "(float) c / 2");
long l = c;
assertEquals(97L, l, "long l = c");
double d = c;
assertEquals(97.0, d, "double d = c");
assertEquals(48.5, d / 2, "double d = c; d / 2");
char e = (char) 233;
assertEquals(-23, (byte) e, "(byte) (char) 233");
assertEquals(233, (short) e, "(short) (char) 233");
assertEquals('a', (char) 97.9, "(char) 97.9");
assertTrue(c == 97, "char == int compares the char code");
assertTrue(c < 98, "char < int compares the char code");
assertTrue(c == 'a', "char == char");

/**::
 * double and float values are converted to strings like in java
 * { "expectedOutput": "1.0\n0.5\n2.0\n1.0E10\n" }
 */
println(1.0);
double half = 1.0 / 2;
println(half);
Double boxed = 2.0;
println(boxed);
println(1e10f);

assertEquals("1.0", "" + 1.0, "\"\" + 1.0");
double d = 3;
assertEquals("d = 3.0", "d = " + d, "double variable");
assertEquals("1.0E7", "" + 1e7, "1e7");
assertEquals("1.234E-5", "" + 1.234e-5, "1.234e-5");
assertEquals("0.001", "" + 0.001, "0.001");
assertEquals("1.0E-4", "" + 1e-4, "1e-4");
assertEquals("123456.789", "" + 123456.789, "123456.789");
assertEquals("-0.0", "" + (-0.0), "-0.0");
double zero = 0;
assertEquals("NaN", "" + zero / zero, "NaN");
assertEquals("-Infinity", "" + -1 / zero, "-Infinity");
float f = 0.1f;
assertEquals("0.1", "" + f, "float 0.1f");
assertEquals("0.3", "" + (0.1f + 0.2f), "0.1f + 0.2f");
assertEquals("2.0", "" + boxed, "boxed Double");
assertEquals("2.0", boxed.toString(), "Double.toString()");
Double nothing = null;
assertEquals("null", "" + nothing, "null Double");
assertEquals("1.0", String.valueOf(1.0), "String.valueOf(double)");
assertEquals("2.5", String.valueOf(2.5f), "String.valueOf(float)");
String s = "a";
s += 1.0;
assertEquals("a1.0", s, "String += double");
assertEquals("5 5", 5 + " " + 5L, "int and long are unchanged");

/**::
 * Floating point literals: 1.5 is a double, 1.5f a float; double constants are converted to float implicitly
 */
float half(float x) {
    return x / 2;
}
float third() {
    return 0.333;
}

assertEquals("123456.789", "" + 123456.789, "123456.789 is a double");
assertEquals("3.14159265358979", "" + 3.14159265358979, "pi is a double");
assertEquals("0.30000000000000004", "" + (0.1 + 0.2), "0.1 + 0.2");
assertTrue(0.1f + 0.2f == 0.3f, "float arithmetic is rounded to float");
assertEquals("1.0E10", "" + 1e10, "1e10 is a double");
assertEquals("0.1", "" + 0.1f, "0.1f");

float f = 1.5;
assertEquals("1.5", "" + f, "float f = 1.5");
float g = 0.1;
assertEquals("0.1", "" + g, "float g = 0.1 is rounded to float");
assertTrue(g == 0.1f, "float g = 0.1 equals 0.1f");
assertEquals("0.25", "" + half(0.5), "double constant as argument of a float parameter");
assertEquals("0.333", "" + third(), "double constant as return value of type float");
float big = 16777217;
assertEquals("1.6777216E7", "" + big, "int -> float rounds");

double d = 1.5d;
double e = 2D;
float m = 2F;
long n = 5l;
assertEquals("1.5 2.0 2.0 5", d + " " + e + " " + m + " " + n, "suffixes d, D, F, l");
assertEquals(-1.0, 0.5 -1.5, "minus after a double literal");
assertEquals(4L, 5L -1, "minus after a long literal");

/**::
 * double values which aren't constant need a cast to float
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 6}, {"id": "cantAssignValueToLocalVariable", "line": 7}, {"id": "cantAssignValueToLocalVariable", "line": 8}] }
 */
double d = 1.5;
float f = d;
float g = d * 0.5;
float h = 1e39;
float ok = (float) d;

/**::
 * Unboxing null throws a NullPointerException
 */
Object o = null;
try {
    int i = (int) o;
    fail("NullPointerException expected");
} catch (NullPointerException e) {
    assertCodeReached("NullPointerException");
}

/**::
 * char can't be converted to byte or short without cast
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 6}, {"id": "cantAssignValueToLocalVariable", "line": 7}] }
 */
char c = (char) 233;
byte b = c;
short s = c;
int i = c;
byte b2 = (byte) c;

/**::
 * System.currentTimeMillis() returns an int which fits into int range, so int arithmetic on it doesn't wrap around
 */
int lastTime = 0;
int now = System.currentTimeMillis();
assertTrue(now >= 0, "currentTimeMillis is not negative");
assertTrue(System.currentTimeMillis() - lastTime >= 0, "difference to an earlier time is not negative");
assertTrue(System.currentTimeMillis() - now >= 0, "time doesn't go backwards");

/**::
 * System.out.print and println format values as java does
 * { "expectedOutput": "100.0\n1.0\n1.0E7\n-0.0\n1.7976931348623157E308\n2.0|1.1\n0.1\n12345678901\nhi\nnull\nnull\nnullnull\n3\nc\n2.0\n2.5\n" }
 */
System.out.println(100.0);
System.out.println(1.0 / 3 * 3);
System.out.println(1e7);
System.out.println(-0.0);
System.out.println(Double.MAX_VALUE);
System.out.print(2.0);
System.out.print("|");
System.out.println(1.1f);
System.out.println((float) 0.1);
long l = 12345678901L;
System.out.println(l);
System.out.println(new char[]{'h', 'i'});
String s = null;
System.out.println(s);
String[] a = {null};
System.out.println(a[0]);
System.out.print(s);
System.out.print(a[0]);
System.out.println();
byte b = 3;
System.out.println(b);
System.out.println('c');
Double d = 2.0;
System.out.println(d);
Float f = 2.5f;
System.out.println(f);
