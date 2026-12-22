/**::
 * StringBuilder: append of all types, chaining, toString, string concatenation, println
 * { "expectedOutput": "ab1c2.0true1.5null9[x]\nab1c2.0true1.5null9[x] 22\n" }
 */
StringBuilder sb = new StringBuilder("ab");
List<String> list = new ArrayList<>();
list.add("x");
Integer nothing = null;
sb.append(1).append('c').append(2.0).append(true).append(1.5f).append(nothing).append(9L).append(list);
println(sb);
println(sb.toString() + " " + sb.length());

/**::
 * StringBuilder: insert, reverse, delete, deleteCharAt, replace, setCharAt, setLength, indexOf, substring, charAt
 * { "expectedOutput": "Xhello\nollehX\noeh\nZehX!\nZe\n3 -1 1\nb bca c\n" }
 */
StringBuilder sb = new StringBuilder("hello");
sb.insert(0, 'X');
println(sb);
sb.reverse();
println(sb);
sb.delete(1, 3).deleteCharAt(0);
sb.insert(0, "o");
println(sb.replace(0, 0, "").toString().substring(0, 2) + sb.charAt(2));
sb.setCharAt(0, 'Z');
sb.append('!');
println(sb);
sb.setLength(2);
println(sb);
StringBuilder t = new StringBuilder("abcab");
println(t.indexOf("ab", 1) + " " + t.indexOf("x") + " " + t.lastIndexOf("b", 3));
println(t.substring(1, 2) + " " + t.substring(1, 4) + " " + t.charAt(2));

/**::
 * StringBuilder: exceptions, equals is identity, compareTo, StringBuffer
 * { "expectedOutput": "sioobe\nsioobe\nfalse true\n-1\n12\n" }
 */
StringBuilder sb = new StringBuilder("abc");
try { sb.charAt(3); } catch (StringIndexOutOfBoundsException e) { println("sioobe"); }
try { sb.insert(4, "x"); } catch (IndexOutOfBoundsException e) { println("sioobe"); }
StringBuilder other = new StringBuilder("abc");
println(sb.equals(other) + " " + sb.equals(sb));
println(sb.compareTo(new StringBuilder("abd")));
StringBuffer buffer = new StringBuffer();
buffer.append(1).append(2);
println(buffer);

/**::
 * StringBuilder in a loop
 * { "expectedOutput": "0, 1, 2, 3, 4\n" }
 */
StringBuilder sb = new StringBuilder();
for (int i = 0; i < 5; i++) {
    if (sb.length() > 0) sb.append(", ");
    sb.append(i);
}
System.out.println(sb.toString());
