/**::
 * Pattern.matches, matcher.matches and lookingAt
 */
import java.util.regex.*;

assertTrue(Pattern.matches("[a-c]+\\d", "abca1"), "check 1");
assertFalse(Pattern.matches("[a-c]+\\d", "abca1x"), "check 2");

Pattern p = Pattern.compile("(\\d+)-(\\d+)");
Matcher m = p.matcher("12-345");
assertTrue(m.matches(), "check 3");
assertEquals(2, m.groupCount(), "check 4");
assertEquals("12", m.group(1), "check 5");
assertEquals("345", m.group(2), "check 6");
assertEquals("12-345", m.group(), "check 7");
assertEquals(0, m.start(), "check 8");
assertEquals(6, m.end(), "check 9");
assertEquals(3, m.start(2), "check 10");
assertEquals(6, m.end(2), "check 11");
assertEquals("(\\d+)-(\\d+)", p.pattern(), "check 12");
assertEquals("(\\d+)-(\\d+)", p.toString(), "check 13");

Matcher m2 = p.matcher("12-345 rest");
assertFalse(m2.matches(), "check 14");
assertTrue(m2.lookingAt(), "check 15");
assertEquals("12-345", m2.group(), "check 16");

/**::
 * Matcher.find loop and groups
 */
import java.util.regex.Matcher;
import java.util.regex.Pattern;

Matcher m = Pattern.compile("(\\w)(\\d)?").matcher("a1 b c3");
String result = "";
while (m.find()) {
    result += m.group() + "|" + m.group(1) + "|" + m.group(2) + "|" + m.start() + "-" + m.end() + ";";
}
assertEquals("a1|a|1|0-2;b|b|null|3-4;c3|c|3|5-7;", result, "check 17");

m.reset();
assertTrue(m.find(), "check 18");
assertEquals("a1", m.group(), "check 19");
assertTrue(m.find(3), "check 20");
assertEquals("b", m.group(), "check 21");

Matcher e = Pattern.compile("x*").matcher("ab");
int count = 0;
while (e.find()) count++;
assertEquals(3, count, "check 22");

/**::
 * Named groups, flags and replace
 */
import java.util.regex.*;

Matcher m = Pattern.compile("(?<year>\\d{4})-(?<month>\\d\\d)").matcher("on 2024-05!");
assertTrue(m.find(), "check 23");
assertEquals("2024", m.group("year"), "check 24");
assertEquals("05", m.group("month"), "check 25");
assertEquals(3, m.start("year"), "check 26");

Pattern ci = Pattern.compile("hello", Pattern.CASE_INSENSITIVE);
assertTrue(ci.matcher("HeLLo").matches(), "check 27");
assertEquals(2, ci.flags(), "check 28");
assertTrue(Pattern.compile("(?i)hello").matcher("HELLO").matches(), "check 29");

assertTrue(Pattern.compile("a.b", Pattern.DOTALL).matcher("a\nb").matches(), "check 30");
assertFalse(Pattern.compile("a.b").matcher("a\nb").matches(), "check 31");
assertTrue(Pattern.compile("^b$", Pattern.MULTILINE).matcher("a\nb\nc").find(), "check 32");

assertEquals("a#b#", Pattern.compile("\\d+").matcher("a12b3").replaceAll("#"), "check 33");
assertEquals("a#b3", Pattern.compile("\\d+").matcher("a12b3").replaceFirst("#"), "check 34");
assertEquals("12-a", Pattern.compile("(\\w)-(\\d+)").matcher("a-12").replaceAll("$2-$1"), "check 35");
assertEquals("a1+", Pattern.compile("\\++").matcher("a1+++").replaceAll("+"), "check 36");
assertEquals("a.b", Pattern.compile(Pattern.quote(".")).matcher("a.b").find() ? "a.b" : "no", "check 37");
assertFalse(Pattern.compile(Pattern.quote(".")).matcher("ab").find(), "check 38");

/**::
 * Pattern.split
 */
import java.util.regex.Pattern;

Pattern p = Pattern.compile("\\s*,\\s*");
String[] parts = p.split("a , b,c,,");
assertEquals(3, parts.length, "check 39");
assertEquals("b", parts[1], "check 40");
assertEquals(5, p.split("a , b,c,,", -1).length, "check 41");
assertEquals(2, p.split("a,b,c", 2).length, "check 42");
assertEquals("b,c", p.split("a,b,c", 2)[1], "check 43");
assertEquals(1, p.split("abc").length, "check 44");
assertEquals(3, Pattern.compile("").split("abc").length, "check 45");

/**::
 * Exceptions
 * {"expectedOutput": "ok\nok\nok\nok\n"}
 */
import java.util.regex.*;

try {
    Pattern.compile("(abc");
    fail("expected PatternSyntaxException");
} catch (PatternSyntaxException e) {
    System.out.println("ok");
}

try {
    Pattern.compile("a").matcher("a").group();
    fail("expected IllegalStateException");
} catch (IllegalStateException e) {
    System.out.println("ok");
}

Matcher m = Pattern.compile("(a)").matcher("a");
m.matches();
try {
    m.group(2);
    fail("expected IndexOutOfBoundsException");
} catch (IndexOutOfBoundsException e) {
    System.out.println("ok");
}
try {
    m.group("x");
    fail("expected IllegalArgumentException");
} catch (IllegalArgumentException e) {
    System.out.println("ok");
}
