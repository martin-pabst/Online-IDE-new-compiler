/**::
 * Test if...else
 */
String g = "";
String u = "";
for(int i = 1; i <= 10; i++){
    if(i % 2 == 0) g += "" + i; else u += "" + i;
}

assertEquals("246810", g, "if...else not working.");
assertEquals("13579", u, "if...else not working.");

String g1 = "";
String u1 = "";

for(int i = 1; i <= 10; i++){
    if(i % 2 == 0){
      g1 += "" + i; 
    } else { 
      u1 += "" + i;
    }
}

assertEquals("246810", g1, "if...else not working (version with {}).");
assertEquals("13579", u1, "if...else not working (version with {}).");

/**::
 * test the ternary operator
 * { "expectedOutput": "12\n14\nx\nx\n12y\n14y\n16y\n18y\n" }
 */

String f1(String s){
   fail("Function f1 called with argument: " + s);
   return s;
}

String f2(String s){
   return s;
}

for(int i = 12; i <= 14; i += 2){
    println(i % 2 == 0 ? i + "" : f1(i + ""));
}

for(int i = 16; i <= 18; i += 2){
    println(i % 2 != 0 ? f1(i + "") : "x");
}

for(int i = 12; i <= 14; i += 2){
    println(i % 2 != 0 ? i + "" : f2(i + "y"));
}

for(int i = 16; i <= 18; i += 2){
    println(i % 2 == 0 ? f2(i + "y") : "x");
}

/**::
 * Chained ternary operators are right-associative
 */
String name(int v) {
    return v == 1 ? "one" : v == 2 ? "two" : "many";
}
assertEquals("one", name(1), "1");
assertEquals("two", name(2), "2");
assertEquals("many", name(3), "3");

int v = 3;
int n = (v == 1 ? 10 : v == 2 ? 20 : v == 3 ? 30 : 0) + 1;
assertEquals(31, n, "ternary chain in brackets");

assertEquals(2, true ? false ? 1 : 2 : 3, "nesting in the middle part");
boolean b = false;
int x = b ? 1 : 2;
assertEquals(2, x, "x = b ? 1 : 2");
x = b ? 5 : v > 2 ? 6 : 7;
assertEquals(6, x, "assignment of a ternary chain");
String s = v > 2 ? v > 5 ? "big" : "medium" : "small";
assertEquals("medium", s, "nested ternary in the middle part");

switch (v) {
    case 1 + 2:
        x = b ? 10 : 20;
        break;
    default:
        x = 0;
}
assertEquals(20, x, "colon of case label after a term");

/**::
 * Missing colon after ternary operator
 * { "expectedCompilationError": {"id": "colonExpectedAfterTernaryOperator", "line": 6} }
 */
boolean b = true;
int x = b ? 1;



/**::
 * Type of conditional expressions (JLS 15.25)
 * { "expectedOutput": "1\nx\nA\n1\nnull\n2.5\n3\n[a]\n" }
 */
Object c = true ? 1 : "s";
System.out.println(c);
System.out.println(true ? 'x' : 0);
char ch = false ? 'x' : 65;
System.out.println(ch);
Object c2 = false ? "s" : 1;
System.out.println(c2);
Integer n = true ? null : 1;
System.out.println(n);
System.out.println(false ? 1 : 2.5);
byte by = 3; short sh = 4;
System.out.println(true ? by : sh);
J j = true ? new A() : new B();
System.out.println(j.m());
interface I { }
interface J extends I { String m(); }
class A implements J { public String m() { return "[a]"; } }
class B implements J { public String m() { return "b"; } }
