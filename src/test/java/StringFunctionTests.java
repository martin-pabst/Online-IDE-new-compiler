/**::
 * Test String functions for primitive string literals
 */
assertEquals("1234".length(), 4, "Wrong string literal length.");
assertEquals("Das ist ein Test Test".indexOf("Test"), 12, "string literal indexOf not working.");
assertEquals("Das ist ein Test Test".indexOf("x"), -1, "string literal indexOf not working.");
assertEquals("Das ist ein Test und noch ein Test".indexOf("Test", 3), 12, "string literal indexOf not working.");
assertEquals("Das ist ein Test und noch ein Test".indexOf("Test", 13), 30, "string literal indexOf not working.");
assertEquals("Das ist ein Test und noch ein Test".indexOf('T'), 12, "string literal indexOf not working.");
assertEquals("Das ist ein Test und noch ein Test".indexOf('T', 3), 12, "string literal indexOf not working.");
assertEquals("Das ist ein Test und noch ein Test".indexOf('T', 14), 30, "string literal indexOf not working.");
assertEquals("Martin".charAt(2), 'r', "string literal charAt not working.");
assertEquals("Alpha".compareTo("Beta"), -1, "string literal compareTo not working.");
assertEquals("Alpha".compareTo("Alpha"), 0, "string literal compareTo not working.");
assertEquals("Alpha".compareTo("alpha"), -32, "string literal compareTo not working.");
assertEquals("Alpha".compareToIgnoreCase("alpha"), 0, "string literal compareToIgnoreCase not working.");
assertEquals("Alpha".concat("beta"), "Alphabeta", "string literal concat not working.");

String other = "beta";
assertEquals("Alpha".concat(other), "Alphabeta", "string literal concat not working.");

assertTrue("Alpha".contains("ph"), "string literal contains not working.");
assertFalse("Alpha".contains("Ph"), "string literal contains not working.");
assertTrue("Alpha".endsWith("pha"), "string literal endsWith not working.");
assertFalse("Alpha".endsWith("Pha"), "string literal endsWith not working.");
assertTrue("Alpha".startsWith("Alph"), "string literal startsWith not working.");
assertFalse("Alpha".startsWith("alph"), "string literal startsWith not working.");

assertTrue("Alpha".equals("Alpha"), "string literal equals not working.");
assertTrue("Alpha".equalsIgnoreCase("alpha"), "string literal equals not working.");
assertTrue("".isEmpty(), "string literal isEmpty not working.");
assertFalse(other.isEmpty(), "string literal isEmpty not working.");

assertEquals("Das ist ein Test und noch ein Test".lastIndexOf("Test"), 30, "string literal lastIndexOf not working.");
assertEquals("Das ist ein Test und noch ein Test".lastIndexOf("Test", 20), 12, "string literal lastIndexOf not working.");

assertEquals("ABCÄÖÜß".toLowerCase(), "abcäöüß", "string literal toLowerCase not working");
assertEquals("abcäöü".toUpperCase(), "ABCÄÖÜ", "string literal toUpperCase not working");

assertEquals("Das ist ein Test".substring(4), "ist ein Test", "string literal substring not working");
assertEquals("Das ist ein Test".substring(4, 7), "ist", "string literal substring not working");

assertEquals("   Das ist ein Test   \n".trim(), "Das ist ein Test", "string literal trim not working");
assertEquals("Das ist und ist und ist nicht wahr.".replace("ist", "war"), "Das war und war und war nicht wahr.", "string literal replace not working.");
assertEquals("Das ist und ist und ist nicht wahr.".replaceAll("ist", "war"), "Das war und war und war nicht wahr.", "string literal replace not working.");
assertTrue("12.08.2022".matches("\\d\\d\\.\\d\\d\\.\\d\\d\\d\\d"), "string literal matches not working.");
assertEquals("12.08.2022, 01.01.2023".replaceFirst("\\d\\d\\.\\d\\d\\.\\d\\d\\d\\d", "date"), "date, 01.01.2023", "string literal matches not working.");
assertEquals("Das ist und ist und ist nicht wahr.".split("ist").length, 4, "string literal split not working.");

/**::
 * Test String functions for String objects
 */
String s1 = "1234";
assertEquals(s1.length(), 4, "Wrong string literal length.");

String s2 = "Das ist ein Test";
assertEquals(s2.indexOf("Test"), 12, "String object indexOf not working.");
assertEquals(s2.indexOf("x"), -1, "String object indexOf not working.");

String s3 = "Das ist ein Test und noch ein Test";
assertEquals(s3.indexOf("Test", 3), 12, "String object indexOf not working.");
assertEquals(s3.indexOf("Test", 13), 30, "String object indexOf not working.");
assertEquals(s3.indexOf('T'), 12, "String object indexOf not working.");
assertEquals(s3.indexOf('T', 3), 12, "String object indexOf not working.");
assertEquals(s3.indexOf('T', 14), 30, "String object indexOf not working.");
assertEquals(s3.charAt(2), 's', "String object charAt not working.");
assertEquals("Alpha".compareTo("Beta"), -1, "String object compareTo not working.");
assertEquals("Alpha".compareTo("Alpha"), 0, "String object compareTo not working.");
assertEquals("Alpha".compareTo("alpha"), -32, "String object compareTo not working.");
assertEquals("Alpha".compareToIgnoreCase("alpha"), 0, "String object compareToIgnoreCase not working.");
assertEquals("Alpha".concat("beta"), "Alphabeta", "String object concat not working.");

String alpha = "Alpha";
String other = "beta";
assertEquals("Alpha".concat(other), "Alphabeta", "String object concat not working.");

assertEquals('h', alpha.toCharArray()[3], "String.toCharArray() doesn't work.");

assertTrue(alpha.contains("ph"), "String object contains not working.");
assertFalse(alpha.contains("Ph"), "String object contains not working.");
assertTrue(alpha.endsWith("pha"), "String object endsWith not working.");
assertFalse(alpha.endsWith("Pha"), "String object endsWith not working.");
assertTrue(alpha.startsWith("Alph"), "String object startsWith not working.");
assertFalse(alpha.startsWith("alph"), "String object startsWith not working.");

assertTrue(alpha.equals("Alpha"), "String object equals not working.");
assertTrue(alpha.equalsIgnoreCase("alpha"), "String object equals not working.");

String emptyString = "";
assertTrue(emptyString.isEmpty(), "String object isEmpty not working.");
assertFalse(other.isEmpty(), "String object isEmpty not working.");

assertEquals(s3.lastIndexOf("Test"), 30, "String object lastIndexOf not working.");
assertEquals(s3.lastIndexOf("Test", 20), 12, "String object lastIndexOf not working.");

assertEquals(s2.substring(4), "ist ein Test", "String object substring not working");
assertEquals(s2.substring(4, 7), "ist", "String object substring not working");

/**::
 * Test String < string and += operator
 */

String t = "Test";
t = "NewTest";
assertEquals(t, "NewTest", "Assigning a string literal to a String variable doesn't work...");
if(t < "Zest") t += t;

assertEquals(t, "NewTestNewTest", "if-clause gone wrong...");



/**::
 * String.format, String.formatted and System.out.printf
 * { "expectedOutput": "Preis:   3.50 EUR\nMax is 12 years old.\n" }
 */
assertEquals("42", String.format("%d", 42), "String.format with %d not working.");
assertEquals("   42|42   |00042", String.format("%5d|%-5d|%05d", 42, 42, 42), "String.format with width and flags not working.");
assertEquals("2.68", String.format("%.2f", 2.675), "String.format with %.2f not working.");
assertEquals("1,234,567", String.format("%,d", 1234567), "String.format with grouping not working.");
assertEquals("Max is 12 years old.", String.format("%s is %d years old.", "Max", 12), "String.format with %s and %d not working.");
assertEquals("true A ff 1.234568e+04", String.format("%b %c %x %e", true, "A".charAt(0), 255, 12345.678), "String.format with %b %c %x %e not working.");
assertEquals("b a", String.format("%2$s %1$s", "a", "b"), "String.format with explicit argument index not working.");
assertEquals("100%", String.format("100%%"), "String.format without arguments not working.");
assertEquals("x is 3", "%s is %d".formatted("x", 3), "String.formatted not working.");

Person p = new Person("Anna");
assertEquals("Person Anna!", String.format("%s!", p), "String.format does not call toString() of user objects.");
assertEquals(" Person Anna|", String.format("%12s|", p), "String.format with width and user objects not working.");
assertEquals("null", String.format("%s", p.getFriend()), "String.format with null object not working.");
assertEquals("Anna and Person Bob", String.format("%s and %s", p.name, p.getBob()), "String.format with several user objects not working.");

System.out.printf("Preis: %6.2f EUR%n", 3.5);
System.out.printf("%s is %d years old.%n", "Max", 12);

class Person {
   String name;

   Person(String name) {
      this.name = name;
   }

   Person getFriend() {
      return null;
   }

   Person getBob() {
      return new Person("Bob");
   }

   public String toString() {
      return "Person " + name;
   }
}


/**::
 * IllegalFormatException is thrown for incompatible format specifiers and missing arguments
 */
boolean caught = false;
try {
   String s = String.format("%d", "x");
} catch (IllegalFormatException e) {
   caught = true;
   assertTrue(e.getMessage().startsWith("IllegalFormatConversionException"), "Wrong message: " + e.getMessage());
}
assertTrue(caught, "IllegalFormatException expected for %d with a String argument.");

caught = false;
try {
   String s = String.format("%s %s", "x");
} catch (IllegalArgumentException e) {
   caught = true;
}
assertTrue(caught, "IllegalFormatException (an IllegalArgumentException) expected for missing arguments.");

caught = false;
try {
   System.out.printf("%q");
} catch (RuntimeException e) {
   caught = true;
}
assertTrue(caught, "IllegalFormatException (a RuntimeException) expected for an unknown conversion.");

/**::
 * Operator += for String variables with right operand of any type
 */
String s = "";
s += 5;
s += 'c';
s += true;
s += 2L;
s += "|";
Integer boxed = 7;
s += boxed;
s += new Fraction(1, 2);
assertEquals("5ctrue2|71/2", s, "String += int, char, boolean, long, Integer, Object");

String t = "x";
for (int i = 0; i < 3; i++) t += i;
assertEquals("x012", t, "String += int in loop");

class Fraction {
   int n;
   int d;
   Fraction(int n, int d) { this.n = n; this.d = d; }
   public String toString() { return n + "/" + d; }
}

/**::
 * Operator += for String variables with right operand of type Object (holding no String), Character, boxed null
 */
String v = "a";
Object o = new Integer(2);
v += o;
o = "x";
v += o;
o = null;
v += o;
assertEquals("a2xnull", v, "String += Object holding Integer, String and null");

String w = "";
Character c = 'c';
w += c;
Integer n = null;
w += n;
assertEquals("cnull", w, "String += Character and Integer holding null");

Holder<Integer> h = new Holder<>();
h.add(new Integer(7), 8);
assertEquals("7|8", h.s, "String field += Object and generic type parameter");

class Holder<T> {
   String s = "";
   void add(Object o, T t) {
      s += o;
      s += "|";
      s += t;
   }
}

/**::
 * String.compareTo returns the same values as in Java: difference of the first differing chars, else difference of the lengths
 */
int compare(String s1, String s2) {
   return s1.compareTo(s2);
}

<T extends Comparable<T>> int compareGeneric(T a, T b) {
   return a.compareTo(b);
}

// String variables (no constant folding)
assertEquals(-1, compare("a", "b"), "compareTo of String variables");
assertEquals(1, compare("b", "a"), "compareTo of String variables");
assertEquals(32, compare("a", "A"), "compareTo of String variables");
assertEquals(-32, compare("A", "a"), "compareTo of String variables");
assertEquals(-32, compare("Anna", "anna"), "compareTo of String variables");
assertEquals(25, compare("Zoo", "Alm"), "compareTo of String variables");
assertEquals(-25, compare("Alm", "Zoo"), "compareTo of String variables");
assertEquals(0, compare("Z", "Z"), "compareTo of String variables");
assertEquals(-2, compare("ab", "abcd"), "compareTo: prefix gives difference of lengths");
assertEquals(3, compare("abcd", "a"), "compareTo: prefix gives difference of lengths");
assertEquals(-5, compare("", "Hallo"), "compareTo: empty string");
assertEquals(131, compare("äpfel", "apfel"), "compareTo: umlaut");

// String literals (constant folding)
assertEquals(32, "a".compareTo("A"), "compareTo of String literals");
assertEquals(-32, "Anna".compareTo("anna"), "compareTo of String literals");
assertEquals(-25, "Alm".compareTo("Zoo"), "compareTo of String literals");
assertEquals(-2, "ab".compareTo("abcd"), "compareTo of String literals");

// via Comparable<String> (method of class String with java calling convention)
assertEquals(32, compareGeneric("a", "A"), "compareTo via Comparable");
assertEquals(-25, compareGeneric("Alm", "Zoo"), "compareTo via Comparable");
assertEquals(2, compareGeneric("abcd", "ab"), "compareTo via Comparable");

// natural ordering: uppercase letters before lowercase letters
ArrayList<String> names = new ArrayList<>();
names.add("anton");
names.add("Charlie");
names.add("Bert");
Collections.sort(names);
assertEquals("[Bert, Charlie, anton]", names.toString(), "Collections.sort uses String.compareTo");

String nullString = null;
boolean npeThrown = false;
try {
   int x = "a".compareTo(nullString);
} catch (NullPointerException e) {
   npeThrown = true;
}
assertTrue(npeThrown, "compareTo(null) throws NullPointerException");

/**::
 * String.compareToIgnoreCase returns the same values as in Java: difference of the first chars that differ after toUpperCase and toLowerCase
 */
int compareIgnoreCase(String s1, String s2) {
   return s1.compareToIgnoreCase(s2);
}

// String variables (no constant folding)
assertEquals(0, compareIgnoreCase("Alpha", "aLPHA"), "compareToIgnoreCase of String variables");
assertEquals(-1, compareIgnoreCase("a", "B"), "compareToIgnoreCase of String variables");
assertEquals(1, compareIgnoreCase("B", "a"), "compareToIgnoreCase of String variables");
assertEquals(25, compareIgnoreCase("Zoo", "alm"), "compareToIgnoreCase of String variables");
assertEquals(-1, compareIgnoreCase("abc", "ABCD"), "compareToIgnoreCase: prefix gives difference of lengths");
assertEquals(-6, compareIgnoreCase("[", "A"), "compareToIgnoreCase: difference of the lowercase chars");
assertEquals(108, compareIgnoreCase("Straße", "STRASSE"), "compareToIgnoreCase: sharp s is not converted to SS");
assertEquals(0, compareIgnoreCase("Äpfel", "äPFEL"), "compareToIgnoreCase: umlauts");

// String literals (constant folding)
assertEquals(0, "Hallo".compareToIgnoreCase("HALLO"), "compareToIgnoreCase of String literals");
assertEquals(-6, "[".compareToIgnoreCase("a"), "compareToIgnoreCase of String literals");

// String objects
ArrayList<String> words = new ArrayList<>();
words.add("anton");
words.add("Charlie");
words.add("bert");
words.add("[x]");
assertEquals(-1, words.get(0).compareToIgnoreCase(words.get(2)), "compareToIgnoreCase of String objects");
Collections.sort(words, (a, b) -> a.compareToIgnoreCase(b));
assertEquals("[[x], anton, bert, Charlie]", words.toString(), "sort with compareToIgnoreCase");

String nullString = null;
boolean npeThrown = false;
try {
   int x = "a".compareToIgnoreCase(nullString);
} catch (NullPointerException e) {
   npeThrown = true;
}
assertTrue(npeThrown, "compareToIgnoreCase(null) throws NullPointerException");

/**::
 * replace replaces every occurrence, replaceAll and replaceFirst interpret replacement strings as java does
 */
String banana = "banana";
String[] fruits = {"banana"};
assertEquals("bonono", "banana".replace('a', 'o'), "replace(char, char) of literal");
assertEquals("bonono", banana.replace('a', 'o'), "replace(char, char) of String object");
assertEquals("bonono", fruits[0].replace('a', 'o'), "replace(char, char) of array element");
assertEquals("a/b/c", "a.b.c".replace(".", "/"), "replace doesn't use regular expressions");
assertEquals("Hell$&", "Hello".replace("o", "$&"), "replace: $ has no special meaning");
assertEquals("b$1$1a", banana.replace("an", "$1"), "replace: $ has no special meaning");
assertEquals("-a-b-", "ab".replace("", "-"), "replace of the empty string");
assertEquals("a$b$", "a1b2".replaceAll("[0-9]", "\\$"), "replaceAll: \\$ is a literal $");
assertEquals("a<1>b<2>", "a1b2".replaceAll("([0-9])", "<$1>"), "replaceAll: $1 is the first group");
assertEquals("b<a>n<a>n<a>", banana.replaceAll("(a)", "<$1>"), "replaceAll of String object");
assertEquals("b$xanana", banana.replaceFirst("(a)", "\\$x$1"), "replaceFirst");
assertEquals("x-y", "y-x".replaceAll("(?<first>\\w)-(?<second>\\w)", "${second}-${first}"), "replaceAll with named groups");
try {
    banana.replaceAll("a", "$");
    fail("replaceAll with $ at the end has to throw an exception");
} catch (IllegalArgumentException e) {
    assertEquals("Illegal group reference: group index is missing", e.getMessage(), "message");
}
try {
    banana.replaceAll("a", "$2");
    fail("replaceAll with reference to group which doesn't exist has to throw an exception");
} catch (IndexOutOfBoundsException e) {
    assertEquals("No group 2", e.getMessage(), "message");
}

/**::
 * String.equals with an argument of type Object or null (inherited methods of primitive strings)
 * { "expectedOutput": "true\nfalse\nfalse\ntrue\nfalse\ntrue\n" }
 */
Object o = "quit";
System.out.println("quit".equals(o));
System.out.println("x".equals(null));
String n = null;
System.out.println("x".equals(n));
String[] arr = {"quit"};
System.out.println(arr[0].equals(o));
Object other = new Object();
System.out.println("quit".equals(other));
System.out.println("x".getClass() == "y".getClass());

/**::
 * Method templates in expressions with operators of other precedence
 * { "expectedOutput": "r=true\ntrue\ntrue false\ntrue\nfalse\n" }
 */
String[] arr = {"a"};
System.out.println("r=" + arr[0].equals("a"));
String s = "Hello";
System.out.println("" + s.equalsIgnoreCase("HELLO"));
System.out.println(Boolean.parseBoolean("TRUE") + " " + Boolean.parseBoolean("yes"));
boolean c = true;
System.out.println("a".equals(c ? "a" : "b"));
System.out.println(!"a".equals("a"));

/**::
 * substring checks its indices, split removes trailing empty strings, null arguments
 */
String s = "abc";
try {
    s.substring(2, 1);
    fail("substring(2, 1)");
} catch (StringIndexOutOfBoundsException e) {
    assertEquals("begin 2, end 1, length 3", e.getMessage(), "message of StringIndexOutOfBoundsException");
}
try {
    s.substring(4);
    fail("substring(4)");
} catch (IndexOutOfBoundsException e) {
}
try {
    s.substring(-1, 2);
    fail("substring(-1, 2)");
} catch (StringIndexOutOfBoundsException e) {
}
try {
    "abc".substring(4);         // constant folding must not throw at compile time
    fail("substring(4) of literal");
} catch (StringIndexOutOfBoundsException e) {
}
try {
    "abc".charAt(3);
    fail("charAt(3) of literal");
} catch (IndexOutOfBoundsException e) {
}
assertEquals("", s.substring(3), "substring(length)");
assertEquals("bc", s.substring(1, 3), "substring(1, 3)");
assertEquals(4, "a,b,,c,".split(",").length, "split removes trailing empty strings");
String t = "a,b,,c,,";
assertEquals(4, t.split(",").length, "split removes trailing empty strings");
assertEquals(0, ",,".split(",").length, "split without non-empty strings");
assertEquals(1, "".split(",").length, "split of empty string");
assertEquals(2, "a1b".split("(\\d)").length, "split doesn't return groups");
assertEquals(3, "abc".split("").length, "split with empty regex");
assertEquals("", ",a".split(",")[0], "split: leading empty string");
assertFalse("a".equalsIgnoreCase(null), "equalsIgnoreCase(null) of literal");
String a = "a";
assertFalse(a.equalsIgnoreCase(null), "equalsIgnoreCase(null) of String object");
try {
    "abc".contains(null);
    fail("contains(null)");
} catch (NullPointerException e) {
}
try {
    s.concat(null);
    fail("concat(null)");
} catch (NullPointerException e) {
}
String u = null;
u += "a";
assertEquals("nulla", u, "String += for null");
assertEquals(3, "x\ud83d\ude00".toCharArray().length, "toCharArray counts UTF-16 units");
assertEquals(1888219, "x\ud83d\ude00".hashCode(), "hashCode of string with surrogate pair");

/**::
 * == between Object and String compares like == between Strings
 * { "expectedOutput": "true\nfalse true false false\n" }
 */
Object o = "x"; String s = "x"; Object p = new Object(); Object cs = "y";
System.out.println(o == s);
System.out.println((o != s) + " " + (s == o) + " " + (p == s) + " " + (cs == s));

/**::
 * Escape sequences: unicode (also upper case hex digits), octal, \b, \f, \s
 * { "expectedOutput": "A 0 65 Ä a b|c d 19 Ä€ 8 1 63 S 3 true\n" }
 */
char c = '\u0041';
char z = '\0';
char o = '\101';
String s = "\u00C4";
String t = "a\sb|c\td";
String u = "\uu00c4\u20AC";
String v = "\b\f";
String w = "\377\400";
System.out.println(c + " " + (int) z + " " + (int) o + " " + s + " " + t.replace('\t', ' ') + " " + "\11".length() + (int) '\11' + " " + u + " " + (int) '\10' + " " + (int) v.charAt(1) / 12 + " " + (int) '\77' + " " + "\123" + " " + w.length() + " " + (w.charAt(1) == ' ' && w.charAt(2) == '0'));

/**::
 * Unknown escape sequence
 * { "expectedCompilationError": { "id": "unknownEscapeSequence", "line": 5 } }
 */
String s = "\q";

/**::
 * String: strip, stripLeading, stripTrailing, isBlank, repeat, join, chars
 * { "expectedOutput": "[hi][hi  ][  hi]\nfalse true true\nababab|\niae\na-b-null x+y\n2 [104, 105]\n" }
 */
String s = "  hi  ";
println("[" + s.strip() + "][" + s.stripLeading() + "][" + s.stripTrailing() + "]");
println(s.isBlank() + " " + " \t\n".isBlank() + " " + "".isBlank());
println("ab".repeat(3) + "|" + "x".repeat(0));
try { "a".repeat(-1); } catch (IllegalArgumentException e) { println("iae"); }
String nothing = null;
println(String.join("-", "a", "b", nothing) + " " + String.join("+", List.of("x", "y")));
println("hello".chars().filter(c -> c == 'l').count() + " " + Arrays.toString("hi".chars().toArray()));

/**::
 * String methods on String objects (not literals)
 * { "expectedOutput": "[ab] true xx a,b\n" }
 */
List<String> l = new ArrayList<>();
l.add(" ab ");
l.add("  ");
String a = l.get(0);
Object o = l.get(1);
String b = (String) o;
println("[" + a.strip() + "] " + b.isBlank() + " " + "x".repeat(2) + " " + String.join(",", new String[]{"a", "b"}));
