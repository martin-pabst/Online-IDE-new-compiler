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

/**::
 * put and remove return the previous value, containsValue uses equals, keySet is a view of the keys
 */
Map<String, Integer> m = new HashMap<>();
m.put("one", 1);
assertEquals("1", "" + m.put("one", 11), "put returns the previous value");
assertEquals("null", "" + m.put("two", 2), "put returns null for a new key");
assertTrue(m.containsValue(11), "containsValue compares with equals");
assertFalse(m.containsValue(1), "containsValue");
assertEquals("11", "" + m.remove("one"), "remove returns the value");
assertEquals("null", "" + m.remove("one"), "remove returns null if there is no such key");
assertEquals(1, m.size(), "size after remove");

Map<String, String> ms = new HashMap<>();
ms.put("a", "x");
assertEquals("x", ms.put("a", "y"), "put returns the previous value");
ms.put(null, "n");
assertEquals("n", ms.put(null, "n2"), "put with key null returns the previous value");
assertEquals("n2", ms.remove(null), "remove with key null");
assertFalse(ms.containsKey(null), "key null has been removed");
assertTrue(ms.remove("a", "y"), "remove(key, value)");
assertTrue(ms.isEmpty(), "map is empty");

Map<String, Boolean> mb = new HashMap<>();
mb.put("f", false);
assertEquals("false", "" + mb.get("f"), "get returns false values");

Map<String, P> mp = new HashMap<>();
mp.put("a", new P(1));
assertTrue(mp.containsValue(new P(1)), "containsValue calls equals of user class");
assertFalse(mp.containsValue(new P(2)), "containsValue calls equals of user class");

Map<String, Integer> view = new HashMap<>();
view.put("a", 1);
view.put("b", 2);
Set<String> keys = view.keySet();
assertEquals(2, keys.size(), "keySet size");
keys.remove("a");
assertFalse(view.containsKey("a"), "removing a key from keySet removes it from the map");
view.put("c", 3);
assertTrue(keys.contains("c"), "keySet sees new keys of the map");
try {
    keys.add("d");
    fail("adding to keySet");
} catch (UnsupportedOperationException e) {
}

class P {
    int x;
    P(int x) { this.x = x; }
    public boolean equals(Object o) {
        return o instanceof P && ((P) o).x == x;
    }
}

/**::
 * Map: getOrDefault, putIfAbsent, merge, computeIfAbsent, computeIfPresent, compute, replace
 * { "expectedOutput": "1 5\n{a=21, c=10}\nnull 21 3\n{a=21, c=10, d=7, e=3}\n{x=[4, 5]}\n{a=22, c=10, d=7, e=3}\n{a=22, c=10, e=3, f=1}\nnull 22\n" }
 */
Map<String, Integer> m = new HashMap<>();
m.put("a", 1);
println(m.getOrDefault("a", 5) + " " + m.getOrDefault("b", 5));
m.merge("a", 10, Integer::sum);
m.merge("a", 10, (x, y) -> x + y);
m.merge("c", 10, Integer::sum);
println(m);
m.computeIfAbsent("d", k -> k.length() * 7);
println(m.putIfAbsent("e", 3) + " " + m.putIfAbsent("a", 99) + " " + m.get("e"));
println(m);
Map<String, List<Integer>> g = new HashMap<>();
g.computeIfAbsent("x", k -> new ArrayList<>()).add(4);
g.computeIfAbsent("x", k -> new ArrayList<>()).add(5);
println(g);
m.computeIfPresent("a", (k, v) -> v + 1);
m.computeIfPresent("zz", (k, v) -> 100);
println(m);
m.compute("d", (k, v) -> null);
m.compute("f", (k, v) -> v == null ? 1 : v + 1);
println(m);
println(m.replace("nothing", 1) + " " + m.replace("a", 0));

/**::
 * Map.entrySet: iteration, setValue writes through, removing via the set, sorting entries
 * { "expectedOutput": "a->1 b->2 c->3 \n{a=10, b=20, c=30}\n{a=10, c=30}\n[c=30, a=10]\n[a=10, c=30]\n" }
 */
Map<String, Integer> m = new HashMap<>();
m.put("a", 1); m.put("b", 2); m.put("c", 3);
for (Map.Entry<String, Integer> e : m.entrySet()) {
    print(e.getKey() + "->" + e.getValue() + " ");
    e.setValue(e.getValue() * 10);
}
println();
println(m);
Map.Entry<String, Integer> toRemove = null;
for (Map.Entry<String, Integer> e : m.entrySet()) if (e.getKey().equals("b")) toRemove = e;
m.entrySet().remove(toRemove);
println(m);
List<Map.Entry<String, Integer>> entries = new ArrayList<>(m.entrySet());
entries.sort(Map.Entry.comparingByValue(Comparator.reverseOrder()));
println(entries);
entries.sort(Map.Entry.comparingByKey());
println(entries);

/**::
 * HashMap copy constructor, Map.entry, entries of a map of classes declared in java code
 * { "expectedOutput": "{a=1, b=2} true\nk=v\n2\n" }
 */
Map<String, Integer> m = new HashMap<>();
m.put("a", 1); m.put("b", 2);
Map<String, Integer> copy = new HashMap<>(m);
m.put("c", 3);
println(copy + " " + copy.containsKey("b"));
Map.Entry<String, String> e = Map.entry("k", "v");
println(e);
Map<String, Integer> fromTree = new HashMap<>(new TreeMap<>(copy));
println(fromTree.size());
