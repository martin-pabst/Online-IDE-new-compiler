/**::
 * HashSet - Test
 * { "expectedOutput": "AnnaBertaCharlieDennis" }
 */

Set<String> s = new HashSet<String>();

s.add("Anna");
s.add("Berta");
s.add("Charlie");
s.add("Dennis");
s.add("Dennis");

assertEquals(4, s.size(), "HashSet.size");

assertTrue(s.contains("Berta"), "HashSet.contains");
assertFalse(s.contains("Tim"), "HashSet.contains");

s.forEach(element -> {print(element);});


ArrayList<String> list = new ArrayList<>();
list.add("Anna");
list.add("Charlie");
list.add("Dennis");

assertTrue(s.containsAll(list), "HashSet.containsAll");

list.add("Martin");
assertFalse(s.containsAll(list), "HashSet.containsAll");

s.addAll(list);
assertTrue(s.contains("Martin"), "HashSet.addAll");

s.remove("Dennis");
assertFalse(s.contains("Dennis"), "HashSet.remove");
assertTrue(s.remove("Anna"), "HashSet.remove returns true if set contained element");
assertFalse(s.remove("Anna"), "HashSet.remove returns false if set didn't contain element");
s.add("Anna");

s.removeAll(list);
assertTrue(s.contains("Berta"), "HashSet.removeAll");
assertFalse(s.contains("Martin"), "HashSet.removeAll");

/**::
 * HashSet.stream
 */
HashSet<String> s = new HashSet<>();
s.add("Anna");
s.add("Berta");
s.add("Charlie");
s.add("Berta");

assertEquals(3, s.stream().count(), "HashSet.stream().count");
assertEquals(2, s.stream().filter(e -> e.length() > 4).count(), "HashSet.stream().filter");
assertEquals(1, s.stream().map(e -> e.length()).filter(n -> n == 4).count(), "HashSet.stream().map");

Collection<String> c = s;
assertEquals(3, c.stream().count(), "HashSet.stream() via Collection");

/**::
 * HashSet with elements of a class which overrides equals and hashCode
 * { "expectedOutput": "1\ntrue\nfalse\n2\n" }
 */
class P {
    int x, y;
    P(int x, int y) { this.x = x; this.y = y; }
    public boolean equals(Object o) {
        if (!(o instanceof P)) return false;
        P p = (P) o;
        return p.x == x && p.y == y;
    }
    public int hashCode() { return 31 * x + y; }
}
Set<P> set = new HashSet<>();
assertTrue(set.add(new P(1, 2)), "t1");
assertFalse(set.add(new P(1, 2)), "t2");
println(set.size());
println(set.contains(new P(1, 2)));
println(set.contains(new P(2, 1)));
set.add(new P(0, 33));
Set<P> other = new HashSet<>();
other.add(new P(1, 2));
other.add(new P(1, 2));
set.removeAll(other);
assertEquals(1, set.size(), "t3");
set.addAll(other);
println(set.size());
assertTrue(set.remove(new P(0, 33)), "t4");
assertFalse(set.contains(new P(0, 33)), "t5");

/**::
 * Set.of, Set.copyOf and Map.of with elements/keys of a class which overrides equals and hashCode
 * { "expectedOutput": "true\nfalse\ntrue\nb\n2\n" }
 */
class P {
    int x;
    P(int x) { this.x = x; }
    public boolean equals(Object o) { return o instanceof P && ((P) o).x == x; }
    public int hashCode() { return x; }
}
Set<P> s = Set.of(new P(1), new P(2));
println(s.contains(new P(1)));
println(s.contains(new P(3)));
Set<P> c = Set.copyOf(java.util.List.of(new P(1), new P(1)));
println(c.size() == 1);
Map<P, String> m = Map.of(new P(1), "a", new P(2), "b");
println(m.get(new P(2)));
println(m.size());
boolean thrown = false;
try { Set.of(new P(1), new P(1)); } catch (IllegalArgumentException e) { thrown = true; }
assertTrue(thrown, "Set.of with duplicate elements");
thrown = false;
try { Map.of(new P(1), "a", new P(1), "b"); } catch (IllegalArgumentException e) { thrown = true; }
assertTrue(thrown, "Map.of with duplicate keys");
