/**::
 * List.of, Set.of, Map.of, copyOf: unmodifiable, no null elements, no duplicates in Set.of and Map.of
 * { "expectedOutput": "[3, 1, 2] 3 1\nuoe uoe uoe uoe\nnpe\ntrue 2\niae\nuoe\n2 null 0\niae\n[a, b]\nuoe\n" }
 */
List<Integer> l = List.of(3, 1, 2);
println(l + " " + l.size() + " " + l.get(1));
try { l.add(4); } catch (UnsupportedOperationException e) { print("uoe "); }
try { l.set(0, 4); } catch (UnsupportedOperationException e) { print("uoe "); }
try { l.remove(0); } catch (UnsupportedOperationException e) { print("uoe "); }
try { l.sort(null); } catch (UnsupportedOperationException e) { println("uoe"); }
try { List.of("a", null); } catch (NullPointerException e) { println("npe"); }
Set<String> s = Set.of("x", "y");
println(s.contains("x") + " " + s.size());
try { Set.of("x", "x"); } catch (IllegalArgumentException e) { println("iae"); }
try { s.add("z"); } catch (UnsupportedOperationException e) { println("uoe"); }
Map<String, Integer> m = Map.of("one", 1, "two", 2);
println(m.get("two") + " " + m.get("three") + " " + Map.of().size());
try { Map.of("a", 1, "a", 2); } catch (IllegalArgumentException e) { println("iae"); }
List<String> source = new ArrayList<>();
source.add("a"); source.add("b");
List<String> copy = List.copyOf(source);
source.add("c");
println(copy);
try { m.put("three", 3); } catch (UnsupportedOperationException e) { println("uoe"); }

/**::
 * Collections.max, min, reverse, swap, frequency, fill, addAll, reverseOrder, nCopies, emptyList
 * { "expectedOutput": "9 2 2\nccc a\n[9, 2, 9, 4]\n[4, 2, 9, 9]\n[9, 9, 4, 2]\n[9, 9, 4, 2, 7, 8] true\n[0, 0, 0, 0, 0, 0]\n[x, x, x] 0\nnsee\n" }
 */
List<Integer> li = new ArrayList<>(List.of(4, 9, 2, 9));
println(Collections.max(li) + " " + Collections.min(li) + " " + Collections.frequency(li, 9));
List<String> words = List.of("bb", "a", "ccc");
println(Collections.max(words, Comparator.comparing(String::length)) + " " + Collections.min(words));
Collections.reverse(li);
println(li);
Collections.swap(li, 0, 3);
println(li);
li.sort(Collections.reverseOrder());
println(li);
boolean changed = Collections.addAll(li, 7, 8);
println(li + " " + changed);
Collections.fill(li, 0);
println(li);
println(Collections.nCopies(3, "x") + " " + Collections.emptyList().size());
try { Collections.max(new ArrayList<Integer>()); } catch (NoSuchElementException e) { println("nsee"); }

/**::
 * Collections with lists of classes declared in java code (compareTo, equals)
 * { "expectedOutput": "P7 P1 2\n[P1, P7, P3]\n" }
 */
List<P> ps = new ArrayList<>();
ps.add(new P(3)); ps.add(new P(7)); ps.add(new P(1));
println(Collections.max(ps) + " " + Collections.min(ps) + " " + Collections.frequency(List.of(new P(1), new P(2), new P(1)), new P(1)));
Collections.reverse(ps);
println(ps);
class P implements Comparable<P> {
    int v;
    P(int v) { this.v = v; }
    public int compareTo(P o) { return v - o.v; }
    public boolean equals(Object o) { return o instanceof P p && p.v == v; }
    public String toString() { return "P" + v; }
}

/**::
 * TreeMap: sorted keys, navigation methods, views, comparator, keys of classes declared in java code
 * { "expectedOutput": "{apple=1, fig=2, pear=3} apple pear 2 false\napple,fig,pear,\napple=10;fig=20;pear=30;\napple fig pear null\n{apple=15, pear=30} 2\n{3=c, 2=b, 1=a}\n{P2=2, P5=3}\napple=15 pear=30 {}\n{b=2}\n" }
 */
TreeMap<String, Integer> tm = new TreeMap<>();
tm.put("pear", 3); tm.put("apple", 1); tm.put("fig", 2);
println(tm + " " + tm.firstKey() + " " + tm.lastKey() + " " + tm.get("fig") + " " + tm.containsKey("x"));
for (String k : tm.keySet()) print(k + ",");
println();
for (Map.Entry<String, Integer> e : tm.entrySet()) {
    e.setValue(e.getValue() * 10);
    print(e.getKey() + "=" + e.getValue() + ";");
}
println();
println(tm.floorKey("b") + " " + tm.ceilingKey("b") + " " + tm.higherKey("fig") + " " + tm.lowerKey("apple"));
tm.remove("fig");
tm.merge("apple", 5, Integer::sum);
println(tm + " " + tm.size());
TreeMap<Integer, String> rev = new TreeMap<>(Comparator.reverseOrder());
rev.put(1, "a"); rev.put(3, "c"); rev.put(2, "b");
println(rev);
Map<P, Integer> pm = new TreeMap<>();
pm.put(new P(5), 1); pm.put(new P(2), 2); pm.put(new P(5), 3);
println(pm);
println(tm.pollFirstEntry() + " " + tm.pollLastEntry() + " " + tm);
TreeMap<String, Integer> t2 = new TreeMap<>(Map.of("b", 2, "a", 1));
t2.keySet().remove("a");
println(t2);
class P implements Comparable<P> {
    int v;
    P(int v) { this.v = v; }
    public int compareTo(P o) { return v - o.v; }
    public String toString() { return "P" + v; }
}

/**::
 * TreeMap: null keys and empty maps
 * { "expectedOutput": "npe\nnsee\nnull\n" }
 */
TreeMap<String, Integer> tm = new TreeMap<>();
try { tm.put(null, 1); } catch (NullPointerException e) { println("npe"); }
try { tm.firstKey(); } catch (NoSuchElementException e) { println("nsee"); }
println(tm.firstEntry());

/**::
 * ArrayDeque as stack and queue, Deque methods of LinkedList
 * { "expectedOutput": "[0, 2, 1, 3] 0 3 0 2\nbaa\nnpe\n2 1 2\nnull nsee\n" }
 */
ArrayDeque<Integer> dq = new ArrayDeque<>();
dq.push(1); dq.push(2); dq.offerLast(3); dq.addFirst(0);
println(dq + " " + dq.peek() + " " + dq.pollLast() + " " + dq.pop() + " " + dq.size());
Deque<String> stack = new ArrayDeque<>();
stack.push("a"); stack.push("b");
println(stack.pop() + stack.peek() + stack.getFirst());
try { dq.add(null); } catch (NullPointerException e) { println("npe"); }
LinkedList<Integer> ll = new LinkedList<>();
ll.add(1); ll.add(2);
println(ll.getLast() + " " + ll.pollFirst() + " " + ll.element());
Queue<Integer> q = new ArrayDeque<>();
print(q.poll() + " ");
try { q.element(); } catch (NoSuchElementException e) { println("nsee"); }

/**::
 * Collections.shuffle: every order of an ArrayList is about equally likely
 */
List<Integer> arrayList = new ArrayList<>();
int[] count = new int[222];
for (int i = 0; i < 6000; i++) {
   arrayList.clear();
   arrayList.add(0);
   arrayList.add(1);
   arrayList.add(2);
   Collections.shuffle(arrayList);
   int a = arrayList.get(0);
   int b = arrayList.get(1);
   int c = arrayList.get(2);
   count[100 * a + 10 * b + c]++;
}
// expected: 1000 each
for (int order : new int[]{12, 21, 102, 120, 201, 210}) {
   assertTrue(count[order] > 800 && count[order] < 1200, "order " + order + " occurs " + count[order] + " times");
}

/**::
 * Collections.shuffle of an immutable list
 * { "expectedOutput": "unsupported [a]" }
 */
try {
   Collections.shuffle(List.of("a", "b"));
} catch (UnsupportedOperationException e) {
   print("unsupported ");
}

List<String> single = List.of("a");
Collections.shuffle(single);
print(single);

/**::
 * LinkedList is a List and a Deque
 * { "expectedOutput": "[a, b, c][c, b, a][c, x, y, b, a][a, b, c, x, y]truetruefalse" }
 */
List<String> list = new LinkedList<>();
list.add("c");
list.add("a");
list.add("b");

Collections.sort(list);
print(list);
Collections.reverse(list);
print(list);

ArrayList<String> more = new ArrayList<>();
more.add("x");
more.add("y");
list.addAll(1, more);
print(list);

sortList(list);
print(list);

Object o = list;
print(o instanceof List);
print(o instanceof Deque);

Object deque = new ArrayDeque<String>();
print(deque instanceof List);

Collections.shuffle(list);
assertEquals(5, list.size(), "size after shuffle");
assertTrue(list.contains("x"), "element after shuffle");

Deque<String> queue = new LinkedList<>();
queue.addFirst("first");
assertEquals("first", queue.peek(), "LinkedList as Deque");

void sortList(List<String> strings) {
   strings.sort(null);
}
