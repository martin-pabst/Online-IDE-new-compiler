/**::
 * HashMap-functions
 * { "expectedOutput": "Martin: 74\nGerhard: 75\nMona: 76\n"}
 */

HashMap<String, Integer> hm = new HashMap<>();

hm.put("Martin", 74);
hm.put("Gerhard", 75);
hm.put("Mona", 76);

assertEquals(null, hm.get("Test"), "HashMap.get");
assertEquals(75, hm.get("Gerhard"), "HashMap.get");
assertEquals(3, hm.size(), "HashMap.size");

hm.forEach((k, v) -> {
      println(k + ": " + v);
});

/**::
 * toString of HashMap like java: null keys and values, toString methods of classes in java code, arrays, large maps
 * { "expectedOutput": "{}\n{a=1, b=null}\n{null=x}\n{k=P1, l=P2}\n{a=[1, 2]}\nm: {a=1, b=null}\n5000 52780\n" }
 */
Map<String, Integer> m = new HashMap<>();
println(m);
m.put("a", 1);
m.put("b", null);
println(m);
Map<String, String> n = new HashMap<>();
n.put(null, "x");
println(n);
Map<String, P> p = new HashMap<>();
p.put("k", new P(1));
p.put("l", new P(2));
println(p);
Map<String, int[]> arrays = new HashMap<>();
arrays.put("a", new int[]{1, 2});
println(arrays);
println("m: " + m);
Map<Integer, Integer> big = new HashMap<>();
for (int i = 0; i < 5000; i++) big.put(i, i);
String s = big.toString();
println(big.size() + " " + s.length());
class P {
   int i;
   P(int i) { this.i = i; }
   public String toString() { return "P" + i; }
}