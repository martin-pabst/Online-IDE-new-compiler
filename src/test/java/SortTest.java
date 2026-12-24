/**::
 * Sort ArrayList with java Comparator
 * { "expectedOutput": "abcdf" }
 */

ArrayList<String> list = new ArrayList<>();

list.add("c");
list.add("b");
list.add("a");
list.add("f");
list.add("d");

class StringComparator implements Comparator<String> {
   int compare(String s1, String s2){
      return s1.compareTo(s2);
   }
}

list.sort(new StringComparator());

list.forEach((s) -> {print(s);});

/**::
 * Collections.sort with variables of interface type List (generic method type parameter is inferred from List<T>)
 */
List<String> strings = new ArrayList<>();
strings.add("c");
strings.add("a");
strings.add("b");

Collections.sort(strings);
assertEquals("[a, b, c]", strings.toString(), "Collections.sort(List<String>)");

Collections.sort(strings, (a, b) -> b.compareTo(a));
assertEquals("[c, b, a]", strings.toString(), "Collections.sort(List<String>, lambda)");

Comparator<String> naturalOrder = (a, b) -> a.compareTo(b);
Collections.sort(strings, naturalOrder);
assertEquals("[a, b, c]", strings.toString(), "Collections.sort(List<String>, Comparator<String>)");

List<Integer> integers = new ArrayList<>();
integers.add(3);
integers.add(1);
integers.add(2);
Collections.sort(integers, (a, b) -> b - a);
assertEquals("[3, 2, 1]", integers.toString(), "Collections.sort(List<Integer>, lambda)");

List<SortTestRole> roles = new ArrayList<>();
roles.add(SortTestRole.WEREWOLF);
roles.add(SortTestRole.VILLAGER);
roles.add(SortTestRole.SEER);
Collections.sort(roles, (a, b) -> a.ordinal() - b.ordinal());
assertEquals("[VILLAGER, WEREWOLF, SEER]", roles.toString(), "Collections.sort(List<enum>, lambda)");

enum SortTestRole { VILLAGER, WEREWOLF, SEER }

/**::
 * list.sort with a library comparator on long sorted lists doesn't overflow the stack
 */
ArrayList<Integer> arrayList = new ArrayList<>();
LinkedList<Integer> linkedList = new LinkedList<>();
for (int i = 0; i < 5000; i++) {
   arrayList.add(i);
   linkedList.add(i);
}

arrayList.sort(Comparator.reverseOrder());
linkedList.sort(Comparator.reverseOrder());

assertEquals(4999, arrayList.get(0).intValue(), "arrayList.get(0)");
assertEquals(0, arrayList.get(4999).intValue(), "arrayList.get(4999)");
assertEquals(4999, linkedList.get(0).intValue(), "linkedList.get(0)");
assertEquals(0, linkedList.get(4999).intValue(), "linkedList.get(4999)");

/**::
 * list.sort is stable and accepts null (natural ordering)
 * { "expectedOutput": "[bb, a, cc, d][a, bb, cc, d]" }
 */
ArrayList<String> words = new ArrayList<>();
words.add("bb");
words.add("a");
words.add("cc");
words.add("d");

words.sort((x, y) -> 0);
print(words);

words.sort(null);
print(words);

/**::
 * Collections.sort calls the sort method of the list
 * { "expectedOutput": "immutable own sort" }
 */
try {
   Collections.sort(List.of("b", "a"), (x, y) -> x.compareTo(y));
} catch (UnsupportedOperationException e) {
   print("immutable ");
}

class MyList extends ArrayList<String> {
   void sort(Comparator<? super String> comparator) {
      print("own sort");
   }
}

Collections.sort(new MyList(), (x, y) -> 0);

/**::
 * default method sort of a class which implements List itself
 * { "expectedOutput": "[a, b][bb, a, cc, d][a, bb, cc, d][d, cc, bb, a]5000" }
 */
class OwnList<E> implements List<E> {
   ArrayList<E> data = new ArrayList<>();
   boolean add(E e) { return data.add(e); }
   E get(int index) { return data.get(index); }
   E set(int index, E e) { return data.set(index, e); }
   int size() { return data.size(); }
   String toString() { return data.toString(); }

   void add(int index, E e) { }
   boolean addAll(Collection<? extends E> c) { return false; }
   boolean addAll(int index, Collection<? extends E> c) { return false; }
   void clear() { }
   boolean contains(E e) { return false; }
   boolean containsAll(Collection<?> c) { return false; }
   int indexOf(E e) { return -1; }
   boolean isEmpty() { return data.isEmpty(); }
   Iterator<E> iterator() { return data.iterator(); }
   E remove(int index) { return null; }
   boolean remove(E e) { return false; }
   boolean removeAll(Collection<?> c) { return false; }
   Object[] toArray() { return data.toArray(); }
   <T> T[] toArray(T[] a) { return data.toArray(a); }
   Stream<E> stream() { return data.stream(); }
}

OwnList<String> two = new OwnList<>();
two.add("b");
two.add("a");
two.sort((x, y) -> x.compareTo(y));
print(two);

OwnList<String> words = new OwnList<>();
words.add("bb");
words.add("a");
words.add("cc");
words.add("d");

words.sort((x, y) -> 0);
print(words);
words.sort(null);
print(words);
Collections.sort(words, Comparator.reverseOrder());
print(words);

OwnList<Integer> numbers = new OwnList<>();
for (int i = 0; i < 5000; i++) numbers.add(i);
numbers.sort(Comparator.reverseOrder());
numbers.sort(Comparator.naturalOrder());
print(numbers.get(4999) + 1);

// shuffle works through get and set of the list: every order is about equally likely
int[] count = new int[222];
for (int i = 0; i < 3000; i++) {
   OwnList<Integer> three = new OwnList<>();
   three.add(0);
   three.add(1);
   three.add(2);
   Collections.shuffle(three);
   count[100 * three.get(0) + 10 * three.get(1) + three.get(2)]++;
}
// expected: 500 each
for (int order : new int[]{12, 21, 102, 120, 201, 210}) {
   assertTrue(count[order] > 380 && count[order] < 620, "order " + order + " occurs " + count[order] + " times");
}

Collections.shuffle(numbers);
numbers.sort(null);
assertEquals(5000, numbers.size(), "size after shuffle");
for (int i = 0; i < 5000; i++) assertTrue(numbers.get(i) == i, "element " + i);
