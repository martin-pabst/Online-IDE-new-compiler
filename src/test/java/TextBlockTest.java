/**::
 * Text block: closing quotes at the end of the last line
 */
String s = """
   abc
   def""";
assertEquals("abc\ndef", s, "text in front of the closing quotes");
String t = """
   abc""";
assertEquals("abc", t, "single line");

/**::
 * Text block: closing quotes on a line of their own
 */
String s = """
   abc
     def
   """;
assertEquals("abc\n  def\n", s, "indentation of the closing quotes is removed");
String t = """
     abc
   """;
assertEquals("  abc\n", t, "closing quotes indented less than the text");
String u = """
   abc
         """;
assertEquals("abc\n", u, "closing quotes indented more than the text");
String v = """
   """;
assertEquals("", v, "empty text block");

/**::
 * Text block: character after an escape sequence
 */
String s = """
   a\nbc\td\\e\"f
   \tx\u0041y\101z
   \\""";
assertEquals("a\nbc\td\\e\"f\n\txAyAz\n\\", s, "escape sequences");

/**::
 * Text block: blank lines, quotes, code after the text block
 */
String s = """
   a "b" ""c

   d
   """ + "e"; int n = 5;
assertEquals("a \"b\" \"\"c\n\nd\ne", s, "blank line and quotes");
assertEquals(5, n, "code after the text block");

/**::
 * Unterminated string: the lines of the following errors are correct
 * { "expectedCompilationErrors": [{"id": "endOfLineInsideStringLiteral", "line": 5}, {"id": "identifierNotKnown", "line": 6}] }
 */
String s = "abc
int x = unknown;

/**::
 * Text block: whitespace at the end of lines, backslash at the end of a line
 */
String s = """
   abc   
   def \s
   ghi\t
   """;
assertEquals("abc\ndef  \nghi\t\n", s, "whitespace at the end of lines is removed, escape sequences aren't");
String t = """
   one \
   line\
   """;
assertEquals("one line", t, "lines joined by a backslash");

/**::
 * Text block: line numbers after a joined line
 * { "expectedCompilationErrors": [{"id": "identifierNotKnown", "line": 9}] }
 */
String t = """
   one \
   line
   """;
int n = unknown;
