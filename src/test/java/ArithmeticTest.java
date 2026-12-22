/**::
 * Operator precedence
 */
print("Test!");

int a = 10;
int b = 20;

int c = b/a + 5;
assertEquals(7, c, "Precedence / before + not working.");

int n = 0;

double d = a + 3 / b * n;
assertEquals(10.0, d, "Operators with identical precedence are not evaluated left to right.");


/**::
 * Vector2
 */
Vector2 v1 = new Vector2(1, 2);
Vector2 v2 = new Vector2(3, 4);

assertTrue(v2.minus(v1).equals(new Vector2(2, 2)), "Vector2.minus");
assertTrue(v2.plus(v1).equals(new Vector2(4,6)), "Vector2.plus");
// plus, minus don't alter vectors but create new ones:
assertTrue(v1.equals(new Vector2(1,2)), "Vector2.minus does alter vector");
assertTrue(v2.equals(new Vector2(3,4)), "Vector2.minus does alter vector");

assertTrue(v1.add(v2).equals(new Vector2(4, 6)), "Vector2.add");
assertTrue(v1.equals(new Vector2(4, 6)), "Vector2.add doesn't alter vector");

Vector2 v3 = new Vector2(3, 4);
assertEquals(5, v3.getLength(), "Vector2.getLength()");
assertEquals(10, v3.scaledBy(2).getLength(), "Vector2.scaledBy");
assertTrue(v3.equals(new Vector2(3, 4)), "Vector2.scaledBy");
v3.scale(2);
assertTrue(v3.equals(new Vector2(6, 8)), "Vector2.scale");
v3.setLength(2);
assertEquals(2, v3.getLength(), "Vector2.setLength() and getLength()");

Vector2 v4 = new Vector2(3, 4);
assertTrue(v4.rotatedBy(90).equals(new Vector2(-4, 3)), "Vector2.rotatedBy");
assertTrue(v4.equals(new Vector2(3, 4)), "Vector2.rotatedBy doesn't alter vector");
v4.rotate(-90);
assertTrue(v4.equals(new Vector2(4, -3)), "Vector2.rotate");
assertEquals(1, v4.getUnitVector().getLength(), "Vector2 -> unit vector");


/**::
 * BigInteger
 */
BigInteger a = new BigInteger(50000000000L);
BigInteger product = a.multiply(new BigInteger(60000000000L));

assertEquals("3000000000000000000000", product.toString(), "BigInteger.multiply");
BigInteger quotient = product.divide(new BigInteger(7000000L));
assertEquals("428571428571428", quotient.toString(), "BigInteger.quotient");


BigInteger modPow = a.modPow(new BigInteger(12345), new BigInteger(537));
assertEquals("320", modPow.toString(), "BigInteger.quotient");

/**::
 * Floating point literals with exponent
 */
double a = 1e3;
assertEquals(1000.0, a, "1e3");
assertEquals(1500.0, 1.5E3, "1.5E3");
assertEquals(0.0025, 2.5e-3, "2.5e-3");
assertEquals(100.0, 1e+2, "1e+2");
assertEquals(2.5, 5e0 / 2, "5e0 is a double literal: no integer division");
assertEquals(0.1, 1e-1, "1e-1");

/**::
 * Chained assignments are right-associative
 */
int a = 0;
int b = 0;
int c = 3;
a = b = c;
assertEquals(3, a, "a = b = c: a");
assertEquals(3, b, "a = b = c: b");

a += b += 10;
assertEquals(13, b, "a += b += 10: b");
assertEquals(16, a, "a += b += 10: a");

int[] arr = new int[3];
arr[0] = arr[1] = arr[2] = 7;
assertEquals(21, arr[0] + arr[1] + arr[2], "arr[0] = arr[1] = arr[2] = 7");

int[] q = new int[3];
int k = 0;
q[k++] = q[k++] = 9;
assertEquals(9, q[0], "q[k++] = q[k++] = 9: q[0]");
assertEquals(9, q[1], "q[k++] = q[k++] = 9: q[1]");
assertEquals(0, q[2], "q[k++] = q[k++] = 9: q[2]");
assertEquals(2, k, "q[k++] = q[k++] = 9: k");

P p = new P();
p.x = p.y = 4;
assertEquals(8, p.x + p.y, "p.x = p.y = 4");

double d;
int i;
d = i = 5;
assertEquals(5.0, d, "d = i = 5");

String s = "x";
String t = s = "y";
assertEquals("y", t, "String t = s = \"y\"");

int e = 10;
int f;
e /= f = 5;
assertEquals(2, e, "e /= f = 5: e");
assertEquals(5, f, "e /= f = 5: f");

class P {
   int x;
   int y;
}

/**::
 * Repeated unary prefix operators; suffix operators bind tighter than prefix operators
 */
int x = 5;
int y = - -x;
assertEquals(5, y, "- -x");
assertEquals(-5, -(-(-x)), "-(-(-x))");
assertEquals(5, - - 5, "- - 5");
boolean t = !!true;
assertTrue(t, "!!true");
boolean f = !!!true;
assertFalse(f, "!!!true");
assertTrue(!!(x > 3), "!!(x > 3)");
assertEquals(6, -~x, "-~x");
assertEquals(4, ~-x, "~-x");

int z = -x++;
assertEquals(-5, z, "-x++");
assertEquals(6, x, "x after -x++");
int w = - --x;
assertEquals(-5, w, "- --x");
assertEquals(5, x, "x after - --x");

char c = 'a';
assertEquals(-97, -c, "-c is an int");

/**::
 * Bitwise operators &, | and ^ on integral and boolean operands
 */
int a = 5;
assertEquals(6, a ^ 3, "5 ^ 3");
assertEquals(1, a & 3, "5 & 3");
assertEquals(7, a | 3, "5 | 3");
int x = a ^ 3;
assertEquals(6, x, "int x = a ^ 3");

long big = 1L << 40;
assertEquals(1099511627776L, big, "1L << 40");
assertEquals(1099511627776L + 5, big | a, "long | int");
assertEquals(0L, big & a, "long & int");
assertEquals(1099511627776L, (big | 3L) ^ 3L, "long ^ long");
assertEquals(-1099511627777L, ~big, "~ on long");

boolean t = true;
boolean f = false;
assertTrue(t & t, "true & true");
assertFalse(t & f, "true & false");
assertTrue(t | f, "true | false");
assertFalse(f | f, "false | false");
assertTrue(t ^ f, "true ^ false");
assertFalse(t ^ t, "true ^ true");
assertEquals("true false true", (t & t) + " " + (t & f) + " " + (f | t), "& and | on booleans give booleans");

// & and | evaluate both operands
int count = 0;
boolean r = f & (count++ > 0);
assertEquals(1, count, "& evaluates its right operand");
r = t | (count++ > 0);
assertEquals(2, count, "| evaluates its right operand");

/**::
 * Compound assignment operators: all operators, result is converted to the type of the variable
 */
int i = 12;
i &= 10;
assertEquals(8, i, "&=");
i |= 1;
assertEquals(9, i, "|=");
i ^= 3;
assertEquals(10, i, "^=");
i <<= 2;
assertEquals(40, i, "<<=");
i >>= 1;
assertEquals(20, i, ">>=");
i = -16;
i >>>= 28;
assertEquals(15, i, ">>>=");
i = 7;
i /= 2;
assertEquals(3, i, "/= on int is an integer division");
i += 1.7;
assertEquals(4, i, "+= with double operand");
i *= 2.5;
assertEquals(10, i, "*= with double operand");
i %= 4;
assertEquals(2, i, "%=");
i -= 5;
assertEquals(-3, i, "-=");

boolean flag = true;
flag &= false;
assertFalse(flag, "&= on boolean");
flag |= true;
assertTrue(flag, "|= on boolean");
flag ^= true;
assertFalse(flag, "^= on boolean");

byte b = 10;
b += 120;
assertEquals(-126, b, "byte += wraps around");
b = 1;
b <<= 7;
assertEquals(-128, b, "byte <<= wraps around");
short s = 1;
s *= 40000;
assertEquals(-25536, s, "short *= wraps around");
char c = 'a';
c += 1;
assertEquals('b', c, "char += 1");

long l = 1;
l <<= 40;
assertEquals(1099511627776L, l, "long <<= 40");

Integer boxed = 5;
boxed += 3;
int unboxed = boxed;
assertEquals(8, unboxed, "Integer += 3");
boxed <<= 1;
unboxed = boxed;
assertEquals(16, unboxed, "Integer <<= 1");

int[] arr = {1, 2, 3};
int k = 0;
arr[k++] |= 4;
assertEquals(5, arr[0], "arr[k++] |= 4");
assertEquals(1, k, "index is evaluated once");

String str = "a";
str += 1;
str += 'b';
assertEquals("a1b", str, "String +=");

/**::
 * Division by zero: floating point division gives Infinity or NaN, integral division throws an ArithmeticException
 */
double d = 0;
assertTrue(1.0 / d > 1e308, "1.0 / 0.0 is Infinity");
double nan = 1.0 % d;
assertTrue(nan != nan, "1.0 % 0.0 is NaN");
float fl = 1.0f / 0;
assertTrue(fl > 1e38, "1.0f / 0 is Infinity");

int zero = 0;
int caught = 0;
try {
    int x = 5 / zero;
} catch (ArithmeticException e) {
    caught++;
}
try {
    int x = 5 / 0;
} catch (ArithmeticException e) {
    caught++;
}
try {
    int x = 5 % 0;
} catch (ArithmeticException e) {
    caught++;
}
try {
    long y = 5L / 0L;
} catch (ArithmeticException e) {
    caught++;
}
assertEquals(4, caught, "integral division by zero");

/**::
 * Shift operators: unary numeric promotion of the left operand, 64 bit shifts of long values
 */
char c = 'a';
int x = c << 1;
assertEquals(194, x, "char << 1");
assertEquals(48, c >> 1, "char >> 1");
byte b = 64;
int y = b << 2;
assertEquals(256, y, "byte << 2 is an int");
assertEquals(-1, -1 >>> 0, ">>> on int constants gives an int");
int m = -1;
assertEquals(2147483647, m >>> 1, "-1 >>> 1");
assertEquals(-1, m >>> 32, "shift distance is taken modulo 32");
long l = 1;
assertEquals(1099511627776L, l << 40, "long << 40");
assertEquals(1L, (l << 40) >> 40, "long >> 40");
long minusOne = -1;
assertEquals(-1L, minusOne >> 63, "long >> 63");
assertEquals(1L, minusOne >>> 63, "long >>> 63");
assertEquals(1L, l << 64, "shift distance of long is taken modulo 64");
assertEquals(4L, 1L << 2L, "long shift distance");

/**::
 * int arithmetic wraps around on overflow
 */
int max = Integer.MAX_VALUE;
int min = Integer.MIN_VALUE;
assertEquals(min, max + 1, "MAX_VALUE + 1");
assertEquals(max, min - 1, "MIN_VALUE - 1");
assertEquals(-2, max * 2, "MAX_VALUE * 2");
assertEquals(1, max * max, "MAX_VALUE * MAX_VALUE");
assertEquals(min, min / -1, "MIN_VALUE / -1");
assertEquals(min, -min, "-MIN_VALUE");
assertEquals(min, 2147483647 + 1, "constant folding");
int i = max;
i++;
assertEquals(min, i, "i++");
i = max;
i += 1;
assertEquals(min, i, "i += 1");
i = min;
--i;
assertEquals(max, i, "--i");

int hash = 0;
String text = "hello world";
for (int k = 0; k < text.length(); k++) hash = 31 * hash + text.charAt(k);
assertEquals(text.hashCode(), hash, "hash code computation overflows");

long l = max;
assertEquals(2147483648L, l + 1, "long doesn't wrap at 32 bits");
assertEquals(2147483648L, max + 1L, "int + long is a long");

/**::
 * ++ and -- on char, byte, short, float, long, double and boxed values
 */
char c = 'a';
c++;
assertEquals('b', c, "c++");
char d = c--;
assertEquals('b', d, "value of c--");
assertEquals('a', c, "c after c--");
assertEquals('b', ++c, "++c");
String abc = "";
for (char x = 'a'; x <= 'e'; x++) abc += x;
assertEquals("abcde", abc, "for loop with char variable");

byte b = 127;
b++;
assertEquals(-128, b, "byte 127 + 1");
byte b2 = -128;
byte old = b2--;
assertEquals(-128, old, "value of b2--");
assertEquals(127, b2, "b2 after b2--");
short s = 32767;
++s;
assertEquals(-32768, s, "short 32767 + 1");

float f = 0.1f;
float oldF = f++;
assertEquals("0.1", "" + oldF, "value of f++");
assertEquals("1.1", "" + f, "f after f++");

long l = 5;
l++;
assertEquals(6L, l, "long ++");
double dd = 1.5;
dd--;
assertEquals(0.5, dd, "double --");

Character ch = 'x';
ch++;
assertEquals("y", "" + ch, "Character ++");
Integer boxed = 1;
Integer oldBoxed = boxed++;
assertEquals("1 2", oldBoxed + " " + boxed, "Integer ++");

int[] arr = {1, 2};
int k = 0;
arr[k++]++;
assertEquals(2, arr[0], "arr[k++]++");
assertEquals(1, k, "index is evaluated once");

/**::
 * Binary numeric promotion: the result of operators on byte and short operands is an int
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 6}, {"id": "cantAssignValueToLocalVariable", "line": 8}, {"id": "cantAssignValueToLocalVariable", "line": 9}, {"id": "cantAssignValueToLocalVariable", "line": 10}] }
 */
byte b = 100;
byte c = b + b;
short s = 1;
short t = s * s;
byte d = -b;
byte e = b << 1;
int ok = b + b;
/**::
 * Integral double constants narrow implicitly to int and long
 */
int a = 1e3;
long l = 2.5e10;
int b = 2 * 3.0;
int fromFloat = 3f;
int withinTolerance = 1.000000000000001;
a += 1e2;
l -= 1e1;
int[] arr = {1e1, 2};
int[] sized = new int[1e2];
sized[1e1] = 7;
assertEquals(1000 + 100, a, "a");
assertEquals(25000000000L - 10, l, "l");
assertEquals(6, b, "b");
assertEquals(3, fromFloat, "float constant");
assertEquals(1, withinTolerance, "within tolerance");
assertEquals(10, arr[0], "arr");
assertEquals(100, sized.length, "array dimension");
assertEquals(7, sized[10], "array index");

/**::
 * Non-integral double constant is still an error
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 6}] }
 */
int ok = 1e3;
int bad = 1.5;

/**::
 * Integral double constants outside the destination range and outside the tolerance are errors
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 5}, {"id": "cantAssignValueToLocalVariable", "line": 6}, {"id": "integerValueExpected", "line": 7}, {"id": "indexMustHaveIntegerValue", "line": 8}] }
 */
int tooLargeForInt = 2147483648.0;
long tooLargeForLong = 9223372036854775808.0;
int[] badSize = new int[1.00000000000001e2];
int badIndex = badSize[0.5];

/**::
 * Integral double constants as method arguments and return values of int and long
 */
class Q {
  static int f(int x) { return x + 1; }
  static long g(long x) { return x; }
  static int h() { return 1e3; }
  static long k() { return 2e10; }
  static int o(int x) { return 1; }
  static int o(double x) { return 2; }
}
assertEquals(1001, Q.f(1e3), "arg int");
assertEquals(5, Q.g(5.0), "arg long");
assertEquals(1000, Q.h(), "return int");
assertEquals(20000000000L, Q.k(), "return long");
assertEquals(2, Q.o(1e3), "double overload stays preferred");

/**::
 * + and - directly before a number after char/string literals and ++/-- are binary operators
 * { "expectedOutput": "121 abc1 abc-1 -1 2 5 -2147483648 -2147483648 -1.5 -0.0 3 1\n" }
 */
int i = 3;
int x = 'z'-1;
String s = "abc"+1;
String s2 = "abc"+-1;
int y = i++-1;
int z = i--+1;
int m = Integer.MIN_VALUE;
long l = -9223372036854775808L;
byte b = -1;
switch (i) { case -1: System.out.print("no"); break; case +3: System.out.print(""); }
System.out.println(x + " " + s + " " + s2 + " " + b + " " + y + " " + z + " " + m + " " + -2147483648 + " " + -1.5 + " " + -0.0 + " " + (int)-3.5 * -1 + " " + (i - -2 - 4));

/**::
 * Integer literals: hexadecimal, octal and binary literals are two's complement values, underscores, leading zeros
 * { "expectedOutput": "255 5 15 -1 -2147483648 1000000 255 7 7.5 9.5 -1 4294967295 1500.5 1.0E10 240 1.0 2.0 8.0 -2147483648\n", "expectedWarnings": [] }
 */
System.out.println(0xFFL + " " + 0b101L + " " + 017L + " " + 0xFFFFFFFF + " " + 0x80000000 + " " + 1_000_000 + " " + 0xF_F + " " + 0_7 + " " + 07.5 + " " + 09.5 + " " + 0xFFFFFFFFFFFFFFFFL + " " + 0xFFFFFFFFL + " " + 1_500.5 + " " + 1e1_0 + " " + 0b1111_0000 + " " + 1.f + " " + 2. + " " + 08d + " " + - 2147483648);

/**::
 * Literals outside the range of their type, illegal digits and underscores
 * { "expectedCompilationErrors": [{"id": "integerLiteralTooLarge", "line": 5}, {"id": "illegalDigitInNumberLiteral", "line": 6}, {"id": "integerLiteralTooLarge", "line": 7}, {"id": "integerLiteralTooLarge", "line": 8}, {"id": "integerLiteralTooLarge", "line": 9}, {"id": "integerLiteralTooLarge", "line": 10}, {"id": "integerLiteralTooLarge", "line": 11}, {"id": "illegalUnderscoreInNumberLiteral", "line": 12}, {"id": "illegalUnderscoreInNumberLiteral", "line": 13}, {"id": "digitsExpectedInNumberLiteral", "line": 14}, {"id": "digitsExpectedInNumberLiteral", "line": 15}, {"id": "floatingPointLiteralOutOfRange", "line": 16}, {"id": "floatingPointLiteralOutOfRange", "line": 17}, {"id": "illegalDigitInNumberLiteral", "line": 18}, {"id": "integerLiteralTooLarge", "line": 19}] }
 */
int a = 2147483648;
int b = 08;
long c = 9223372036854775808L;
long d = -9223372036854775809L;
int e = 0x1_0000_0000;
int f = -(2147483648);
int g = 5 - 2147483648;
int h = 1_;
double i = 1._5;
int j = 0x;
double k = 1e;
double l = 1e400;
float m = 1e-50f;
int n = 0b102;
long o = 0x1_0000_0000_0000_0000L;

/**::
 * long literals that can't be stored exactly as javascript numbers are a warning
 * { "expectedWarnings": [{"id": "longLiteralNotExact", "line": 5}, {"id": "longLiteralNotExact", "line": 7}] }
 */
long a = 9007199254740993L;
long b = 9007199254740992L;
long c = 0x7FFFFFFFFFFFFFFFL;

/**::
 * Math: hypot, cbrt, floorMod, floorDiv, rint, sinh, cosh, tanh
 * { "expectedOutput": "5.0 3.0\n2 -2 -1 -1\n-3 -4 2 3\n2.0 4.0 -2.0 3.0\n0.0 1.0 0.0\nae ae\n" }
 */
println(Math.hypot(3, 4) + " " + Math.cbrt(27));
println(Math.floorMod(-7, 3) + " " + Math.floorMod(7, -3) + " " + Math.floorMod(-7, -3) + " " + (-7 % 3));
println(Math.floorDiv(-7, 3) + " " + Math.floorDiv(7, -2) + " " + Math.floorDiv(7, 3) + " " + Math.floorDiv(-7L, -2L));
println(Math.rint(2.5) + " " + Math.rint(3.5) + " " + Math.rint(-2.5) + " " + Math.rint(2.6));
println(Math.sinh(0) + " " + Math.cosh(0) + " " + Math.tanh(0));
try { Math.floorMod(1, 0); } catch (ArithmeticException e) { print("ae "); }
try { Math.floorDiv(1, 0); } catch (ArithmeticException e) { println("ae"); }
