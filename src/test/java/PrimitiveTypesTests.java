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

double d = 65.9;
assertEquals('A', (char)d, "Casting double to char doesn't truncate.");
assertEquals('A', (char)65.9, "Casting a double constant to char doesn't truncate.");
assertEquals('B', (char)(d + 1), "Casting a double expression to char doesn't work.");
float f = 66.5f;
assertEquals('B', (char)f, "Casting float to char doesn't work.");


/**::
 * modulo for chars
 */

char c = 'A';
assertEquals(5, c % 10, "char modulo int failed");
assertEquals(16, c % '1' ,"char modulo char failed");

/**::
 * int arithmetic overflows like in the java virtual machine
 */
assertEquals(2147483647, Integer.MAX_VALUE, "Integer.MAX_VALUE");
assertEquals(-2147483648, Integer.MIN_VALUE, "Integer.MIN_VALUE");

// binary operators:
int max = Integer.MAX_VALUE;
int min = Integer.MIN_VALUE;
assertEquals(min, max + 1, "int addition doesn't overflow");
assertEquals(max, min - 1, "int subtraction doesn't overflow");
assertEquals(1410065408, 100000 * 100000, "int multiplication doesn't overflow");
assertEquals(min, min / -1, "int division doesn't overflow");
assertEquals(0, min % -1, "int modulo doesn't overflow");

// ... and with constant folding at compile time:
assertEquals(min, 2147483647 + 1, "folded int addition doesn't overflow");
assertEquals(1410065408, 100000 * 100000, "folded int multiplication doesn't overflow");

// unary minus:
assertEquals(min, -min, "-Integer.MIN_VALUE doesn't overflow");

// assignment operators:
int a = max;
a += 1;
assertEquals(min, a, "+= doesn't overflow");
a = max;
a *= 2;
assertEquals(-2, a, "*= doesn't overflow");
a = min;
a -= 1;
assertEquals(max, a, "-= doesn't overflow");

// ++ and --:
int b = max;
b++;
assertEquals(min, b, "++ doesn't overflow");
b = max;
assertEquals(max, b++, "suffix ++ returns wrong value");
assertEquals(min, b, "suffix ++ doesn't overflow");
b = min;
assertEquals(min, b--, "suffix -- returns wrong value");
assertEquals(max, b, "suffix -- doesn't overflow");
b = min;
--b;
assertEquals(max, b, "prefix -- doesn't overflow");

// long and double don't overflow at 32 bits:
long l = 3000000000L;
assertEquals(3000000001L, l + 1, "long addition overflows at 32 bits");
double d = 2147483647.0;
assertEquals(2147483648.0, d + 1, "double addition overflows at 32 bits");


/**::
 * casting to byte, short and int keeps the lowest bits
 */
int i = 200;
byte b = (byte)i;
assertEquals(-56, b, "cast int -> byte");

i = -200;
b = (byte)i;
assertEquals(56, b, "cast negative int -> byte");

i = 70000;
short s = (short)i;
assertEquals(4464, s, "cast int -> short");

byte bConstant = (byte)200;
assertEquals(-56, bConstant, "cast of int constant -> byte");
short sConstant = (short)70000;
assertEquals(4464, sConstant, "cast of int constant -> short");

long l = 4294967296L + 7;
i = (int)l;
assertEquals(7, i, "cast long -> int");

double d = 3.99;
i = (int)d;
assertEquals(3, i, "cast double -> int truncates towards zero");
d = -3.99;
i = (int)d;
assertEquals(-3, i, "cast negative double -> int truncates towards zero");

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
