/**::
 * ArrayList-functions
 */

ArrayList<String> list = new ArrayList<>();

list.add("Anton");
list.add("Bonny");
list.add("Charlie");
list.add("Dennis");
list.add("Emma");

assertEquals(2, list.indexOf("Charlie"), "ArrayList.indexOf not working.");

list.remove("Charlie");

assertTrue(list.contains("Bonny"), "ArrayList.contains");
assertFalse(list.contains("Bonnyx"), "ArrayList.contains");

Collection<String> coll = list;
assertTrue(coll.contains("Dennis"), "Collection.contains");
assertFalse(coll.contains("Dennisx"), "Collection.contains");

ArrayList<String> list2 = new ArrayList<>();

list2.add("Bonny");
list2.add("Emma");

assertTrue(list.containsAll(list2), "ArrayList.containsAll");

list2.add("Tony");
assertFalse(list.containsAll(list2), "ArrayList.containsAll");


/**::
 * LinkedList-functions
 */

LinkedList<String> list3 = new LinkedList<>();

list3.add("Bonny");
list3.addFirst("Anton");
list3.addLast("Charlie");
list3.add("Dennis");
list3.add("Emma");

assertEquals("[Anton, Bonny, Charlie, Dennis, Emma]", list3.toString(), "LinkedList.add/addFirst/addLast/toString not working.");

list3.remove("Charlie");

assertTrue(list3.contains("Bonny"), "LinkedList.contains");
assertFalse(list3.contains("Charlie"), "LinkedList.contains");

assertEquals("Anton", list3.peekFirst(), "LinkedList.peekFirst");
assertEquals("Emma", list3.peekLast(), "LinkedList.peekLast");
assertEquals("[Anton, Bonny, Dennis, Emma]", list3.toString(), "LinkedList.peekFirst/peekLast not working.");

assertEquals("Anton", list3.removeFirst(), "LinkedList.removeFirst");
assertEquals("Emma", list3.removeLast(), "LinkedList.removeLast");
assertEquals("[Bonny, Dennis]", list3.toString(), "LinkedList.removeFirst/removeLast not working.");

// as in java, push and pop work at the beginning of the list
assertEquals("Bonny", list3.pop(), "LinkedList.pop");
assertEquals("[Dennis]", list3.toString(), "LinkedList.pop not working.");

list3.push("Martin");
list3.push("Claudia");
list3.push("Martin");
assertEquals("[Martin, Claudia, Martin, Dennis]", list3.toString(), "LinkedList.push not working.");
assertEquals("Martin", list3.peek(), "LinkedList.peek after push not working.");

assertTrue(list3.removeFirstOccurrence("Martin"), "LinkedList.removeFirstOccurrence");
assertEquals("[Claudia, Martin, Dennis]", list3.toString(), "LinkedList.removeFirstOccurrence not working.");

assertFalse(list3.removeFirstOccurrence("Edith"), "LinkedList.removeFirstOccurrence");

list3.push("Veronika");
list3.push("Martin");

assertTrue(list3.removeLastOccurrence("Martin"), "LinkedList.removeLastOccurrence");
assertEquals("[Martin, Veronika, Claudia, Dennis]", list3.toString(), "LinkedList.removeLastOccurrence not working.");

assertFalse(list3.removeLastOccurrence("Edith"), "LinkedList.removeLastOccurrence");

list3.clear();
list3.add("Bonny");
list3.add("Claudia");
list3.add("Martin");
list3.add("Veronika");

Iterator<String> it = list3.descendingIterator();
String text = "";
for (Iterator<String> iter = list3.descendingIterator(); iter.hasNext(); ) {
    String element = iter.next();
    text += element + ", ";
}

assertEquals("Veronika, Martin, Claudia, Bonny, ", text, "LinkedList.descendingIterator not working.");

list3.add(2, "Dennis");
assertEquals("[Bonny, Claudia, Dennis, Martin, Veronika]", list3.toString(), "LinkedList.add(index, element) not working.");

assertEquals("Martin", list3.get(3), "LinkedList.get(index) not working.");
assertEquals("Martin", list3.remove(3), "LinkedList.remove(index) not working.");
assertEquals("[Bonny, Claudia, Dennis, Veronika]", list3.toString(), "LinkedList.add(index, element) not working.");

assertEquals(2, list3.indexOf("Dennis"), "LinkedList.indexOf(element) not working.");
assertEquals("Dennis", list3.set(2, "Klaus"), "LinkedList.set(index, element) not working.");
assertEquals("[Bonny, Claudia, Klaus, Veronika]", list3.toString(), "LinkedList.set(index, element) not working.");

list3.sort((a, b) -> {
      return -a.compareTo(b);
   });

assertEquals("[Veronika, Klaus, Claudia, Bonny]", list3.toString(), "LinkedList.sort(comparator) not working.");



/**::
 * Stack tests
 */

Stack<String> stack = new Stack<>();

stack.add("Anton");
stack.add("Bonny");
stack.push("Charlie");
stack.push("Dennis");
stack.push("Emma");

assertEquals(2, stack.indexOf("Charlie"), "Stack.indexOf not working.");
assertEquals(3, stack.search("Charlie"), "Stack.search not working.");      // 1-based distance from the top
assertEquals(1, stack.search("Emma"), "Stack.search not working.");
assertEquals(-1, stack.search("Xaver"), "Stack.search not working.");

stack.remove("Charlie");

assertTrue(stack.contains("Bonny"), "Stack.contains");
assertEquals("Emma", stack.peek(), "Stack.peek");
assertFalse(stack.contains("Bonnyx"), "Stack.contains");

Collection<String> coll = stack;
assertTrue(coll.contains("Dennis"), "Collection.contains");
assertFalse(coll.contains("Dennisx"), "Collection.contains");

Stack<String> stack2 = new Stack<>();

stack2.add("Bonny");
stack2.add("Emma");

assertTrue(stack.containsAll(stack2), "Stack.containsAll");

stack2.add("Tony");
assertFalse(stack.containsAll(stack2), "Stack.containsAll");

stack.push("Zach");
assertEquals("Zach", stack.pop(), "Stack.pop()");
assertFalse(stack.contains("Zach"), "Stack.pop()");


/**::
 * Collections.shuffle with List of enum values and List of Strings
 */
List<ShuffleTestRole> roles = new ArrayList<>();
roles.add(ShuffleTestRole.WEREWOLF);
roles.add(ShuffleTestRole.VILLAGER);

Collections.shuffle(roles);
assertEquals(2, roles.size(), "Collections.shuffle(List<enum>)");
assertTrue(roles.contains(ShuffleTestRole.WEREWOLF), "Collections.shuffle(List<enum>)");
assertTrue(roles.contains(ShuffleTestRole.VILLAGER), "Collections.shuffle(List<enum>)");

List<String> players = new ArrayList<>();
Collections.shuffle(players);
players.add("Kaspar");
players.add("Theo");
Collections.shuffle(players);
assertEquals(2, players.size(), "Collections.shuffle(List<String>)");

List<?> rolesWildcard = roles;
List<? extends Object> rolesExtendsObject = roles;
List<? extends Enum> rolesExtendsEnum = roles;
assertEquals(2, rolesExtendsEnum.size(), "List<enum> assigned to List<? extends Enum>");

List<? super ShuffleTestRole> rolesSuper = roles;
rolesSuper.add(ShuffleTestRole.WEREWOLF);
assertEquals(3, roles.size(), "List<? super enum>.add(enum)");

enum ShuffleTestRole { WEREWOLF, VILLAGER }

/**::
 * LinkedList.stream
 */
LinkedList<String> list = new LinkedList<>();
list.add("Anna");
list.add("Berta");
list.add("Charlie");

assertEquals(3, list.stream().count(), "LinkedList.stream().count");
assertEquals(2, list.stream().filter(e -> e.length() > 4).count(), "LinkedList.stream().filter");
assertEquals(1, list.stream().map(e -> e.length()).filter(n -> n == 7).count(), "LinkedList.stream().map");

Collection<String> c = list;
assertEquals(3, c.stream().count(), "LinkedList.stream() via Collection");
Deque<String> d = list;
assertEquals(3, d.stream().count(), "LinkedList.stream() via Deque");

Object[] elements = list.stream().toArray();
list.add("Dora");
assertEquals(3, elements.length, "LinkedList.stream() is a snapshot");

/**::
 * CopyOnWriteArrayList.stream
 */
CopyOnWriteArrayList<String> list = new CopyOnWriteArrayList<>();
list.add("Anna");
list.add("Berta");
list.add("Charlie");

assertEquals(3, list.stream().count(), "CopyOnWriteArrayList.stream().count");
assertEquals(2, list.stream().filter(e -> e.length() > 4).count(), "CopyOnWriteArrayList.stream().filter");

List<String> l = list;
assertEquals(3, l.stream().count(), "CopyOnWriteArrayList.stream() via List");

Stream<String> stream = list.stream();
list.add("Dora");
assertEquals(3, stream.count(), "CopyOnWriteArrayList.stream() is a snapshot");
assertEquals(4, list.stream().count(), "CopyOnWriteArrayList.stream() after add");

/**::
 * toString of collections prints the elements like java (strings without quotes), arrays keep their format
 * { "expectedOutput": "[a, b]\n[a, b]\n[]\n[c]\n[d]\n[e]\n[e, null]\n[[1, 2]]\nx[a, b]\n" }
 */
List<String> list = new ArrayList<>();
list.add("a"); list.add("b");
println(list);
System.out.println(list);
println(new ArrayList<String>());
LinkedList<String> linked = new LinkedList<>();
linked.add("c");
println(linked);
Set<String> set = new HashSet<>();
set.add("d");
println(set);
PriorityQueue<String> pq = new PriorityQueue<>();
pq.add("e");
println(pq);
List<String> withNull = new ArrayList<>();
withNull.add("e"); withNull.add(null);
println(withNull);
List<int[]> arrays = new ArrayList<>();
arrays.add(new int[]{1, 2});
println(arrays);
println("x" + list);

/**::
 * NoSuchElementException of empty lists and of iterators after the last element
 * { "expectedOutput": "1 2 3 4 5 6 7 8 9 " }
 */
try { new LinkedList<Integer>().removeFirst(); } catch (NoSuchElementException e) { System.out.print("1 "); }
try { new LinkedList<Integer>().remove(); } catch (NoSuchElementException e) { System.out.print("2 "); }
try { new LinkedList<Integer>().pop(); } catch (NoSuchElementException e) { System.out.print("3 "); }
try { new LinkedList<Integer>().removeLast(); } catch (NoSuchElementException e) { System.out.print("4 "); }
try { new ArrayList<Integer>().iterator().next(); } catch (NoSuchElementException e) { System.out.print("5 "); }
try { new HashSet<Integer>().iterator().next(); } catch (NoSuchElementException e) { System.out.print("6 "); }
try { new LinkedList<Integer>().iterator().next(); } catch (NoSuchElementException e) { System.out.print("7 "); }
try { new PriorityQueue<Integer>().iterator().next(); } catch (NoSuchElementException e) { System.out.print("8 "); }
try { new LinkedList<Integer>().descendingIterator().next(); } catch (RuntimeException e) { System.out.print("9 "); }

/**::
 * ConcurrentModificationException when a collection is changed in an enhanced for loop over it
 * { "expectedOutput": "cme1 cme2 cme3 cme4 cme5 [1, 3] cow [1, 2, 3, 4] " }
 */
ArrayList<Integer> list = new ArrayList<>();
list.add(1); list.add(2); list.add(3);
try { for (Integer i : list) { list.add(5); } } catch (ConcurrentModificationException e) { System.out.print("cme1 "); }

List<String> names = new ArrayList<>();
names.add("a"); names.add("b"); names.add("c");
try { for (String s : names) { if (s.equals("a")) names.remove(s); } } catch (ConcurrentModificationException e) { System.out.print("cme2 "); }

LinkedList<String> linked = new LinkedList<>();
linked.add("a"); linked.add("b"); linked.add("c");
try { for (String s : linked) { linked.addFirst("x"); } } catch (ConcurrentModificationException e) { System.out.print("cme3 "); }

HashMap<String, Integer> hm = new HashMap<>();
hm.put("a", 1); hm.put("b", 2);
try { for (String k : hm.keySet()) { hm.put("c" + k, 3); } } catch (ConcurrentModificationException e) { System.out.print("cme4 "); }

ArrayList<Integer> other = new ArrayList<>();
other.add(1); other.add(2);
try { for (Integer i : other) { other.addAll(list); } } catch (ConcurrentModificationException e) { System.out.print("cme5 "); }

// as in java: removing the second to last element ends the loop without exception
ArrayList<String> numbers = new ArrayList<>();
numbers.add("1"); numbers.add("2"); numbers.add("3");
for (String i : numbers) { if (i.equals("2")) numbers.remove(i); }
System.out.print(numbers + " ");

CopyOnWriteArrayList<Integer> cow = new CopyOnWriteArrayList<>();
cow.add(1); cow.add(2);
for (Integer i : cow) { cow.add(i + 2); }
System.out.print("cow ");
Iterator<Integer> it = cow.iterator();
cow.add(5);
String s = "[";
while (it.hasNext()) { s += it.next(); if (it.hasNext()) s += ", "; }
System.out.print(s + "] ");

/**::
 * LinkedList: push and pop work at the beginning, addAll(this) and Stack.search
 */
LinkedList<String> l = new LinkedList<>();
l.push("a");
l.push("b");
assertEquals("b", l.peek(), "peek returns the element pushed last");
assertEquals("b", l.pop(), "pop returns the element pushed last");
l.addAll(l);
assertEquals("[a, a]", l.toString(), "addAll(this)");
Stack<P> stack = new Stack<>();
stack.push(new P(1)); stack.push(new P(2)); stack.push(new P(3));
assertEquals(3, stack.search(new P(1)), "Stack.search calls equals");
assertEquals(1, stack.search(new P(3)), "Stack.search calls equals");
assertEquals(-1, stack.search(new P(4)), "Stack.search calls equals");

class P {
    int x;
    P(int x) { this.x = x; }
    public boolean equals(Object o) {
        return o instanceof P && ((P) o).x == x;
    }
}
