/**::
 * Streams are lazy: each element passes all stages before the next one is pulled
 * { "expectedOutput": "filter a\nfilter bb\nmap bb\nforEach BB\nfilter ccc\nmap ccc\nforEach CCC\n" }
 */
Stream.of("a", "bb", "ccc")
    .filter(s -> { println("filter " + s); return s.length() > 1; })
    .map(s -> { println("map " + s); return s.toUpperCase(); })
    .forEach(s -> println("forEach " + s));

/**::
 * findFirst pulls only the first element (peek shows the order of side effects)
 * { "expectedOutput": "peek a\nupper A\nA\n" }
 */
Optional<String> first = Stream.of("a", "b", "c").peek(x -> println("peek " + x)).map(String::toUpperCase)
    .peek(x -> println("upper " + x)).findFirst();
println(first.get());

/**::
 * Infinite sources: iterate and generate with limit, iterate with condition; the function of iterate is called lazily
 * { "expectedOutput": "[1, 2, 4, 8, 16]\n[1, 2, 3]\n3\n[1, 3, 9, 27, 81]\nf 1\nf 2\n3\n" }
 */
println(Stream.iterate(1, x -> x * 2).limit(5).toList());
int[] counter = {0};
println(Stream.generate(() -> ++counter[0]).limit(3).toList());
println(counter[0]);
println(Stream.iterate(1, x -> x <= 100, x -> x * 3).toList());
println(Stream.iterate(1, x -> { println("f " + x); return x + 1; }).limit(3).count());

/**::
 * anyMatch stops at the first match; allMatch, anyMatch, noneMatch of empty streams
 * { "expectedOutput": "check 1\ncheck 2\ntrue\ntrue false true\ntrue false\n" }
 */
boolean any = Stream.of(1, 2, 3, 4).peek(x -> println("check " + x)).anyMatch(x -> x == 2);
println(any);
println(Stream.<Integer>empty().allMatch(x -> false) + " " + Stream.<Integer>empty().anyMatch(x -> true) + " " + Stream.<Integer>empty().noneMatch(x -> true));
println(Stream.of(1, 2, 3).allMatch(x -> x > 0) + " " + Stream.of(1, 2, 3).noneMatch(x -> x > 2));

/**::
 * sorted needs all elements before it passes on the first one
 * { "expectedOutput": "before 3\nbefore 1\nbefore 2\nafter 1\n" }
 */
Stream.of(3, 1, 2).peek(x -> println("before " + x)).sorted().peek(x -> println("after " + x)).findFirst();

/**::
 * count() doesn't run the pipeline if the number of elements is known (as in java 9+)
 * { "expectedOutput": "3\npeek A\npeek B\npeek C\n3\n3\n" }
 */
List<String> list = List.of("A", "B", "C");
println(list.stream().peek(x -> println("peek " + x)).count());
println(list.stream().filter(x -> true).peek(x -> println("peek " + x)).count());
println(list.stream().map(x -> x + x).count());

/**::
 * Intermediate operations
 * { "expectedOutput": "[5, 3, 1]\n[fig, pear, apple]\n[pear, fig, apple]\n[2, 3, 4]\n[1, 2]\n[3, 4, 1]\n[1, 2, 3]\n[a, b, c]\n[1, 2, 2, 3, 3, 3]\n" }
 */
println(Stream.of(5, 3, 5, 1, 3).distinct().toList());
println(Stream.of("pear", "fig", "apple").sorted(Comparator.comparing(String::length)).toList());
println(Stream.of("pear", "fig", "apple").sorted(Comparator.reverseOrder()).toList());
println(Stream.of(1, 2, 3, 4, 5).skip(1).limit(3).toList());
println(Stream.of(1, 2, 3, 4, 1).takeWhile(x -> x < 3).toList());
println(Stream.of(1, 2, 3, 4, 1).dropWhile(x -> x < 3).toList());
println(Stream.of(List.of(1, 2), List.of(3), List.<Integer>of()).flatMap(l -> l.stream()).toList());
println(Stream.of("a,b", "c").flatMap(s -> Arrays.stream(s.split(","))).toList());
println(Stream.of(1, 2, 3).<Integer>mapMulti((x, consumer) -> { for (int i = 0; i < x; i++) consumer.accept(x); }).toList());

/**::
 * distinct uses equals and hashCode
 * { "expectedOutput": "2\n2\n" }
 */
println(Stream.of(new P(1, 2), new P(1, 2), new P(2, 1)).distinct().count());
println(Stream.of(new Q(1), new Q(1)).distinct().count());

record P(int x, int y) {}

class Q {
    int v;
    Q(int v) { this.v = v; }
}

/**::
 * sorted() of elements which aren't Comparable throws a ClassCastException
 * { "expectedOutput": "ClassCastException\n" }
 */
try {
    Stream.of(new Q(2), new Q(1)).sorted().toList();
} catch (ClassCastException e) {
    println("ClassCastException");
}

class Q {
    int v;
    Q(int v) { this.v = v; }
}

/**::
 * Terminal operations
 * { "expectedOutput": "108\nOptional[42]\nOptional.empty\n28\n4 42\n6\n4\n[4, 8, 16, 42]\n6 15\n42\n16 23 42 \n4;8;15;16;23;42;\n" }
 */
List<Integer> nums = List.of(4, 8, 15, 16, 23, 42);
println(nums.stream().reduce(0, (a, b) -> a + b));
println(nums.stream().reduce((a, b) -> b));
println(Stream.<Integer>empty().reduce(Integer::sum));
println(nums.stream().reduce(0, (acc, x) -> acc + x % 10, Integer::sum));
println(nums.stream().min(Comparator.naturalOrder()).get() + " " + nums.stream().max(Integer::compare).get());
println(nums.stream().count());
println(nums.stream().findAny().get());
ArrayList<Integer> collected = nums.stream().filter(x -> x % 2 == 0).collect(ArrayList::new, ArrayList::add, ArrayList::addAll);
println(collected);
Object[] objects = nums.stream().toArray();
println(objects.length + " " + objects[2]);
Integer[] boxes = nums.stream().toArray(Integer[]::new);
println(boxes[5]);
Iterator<Integer> it = nums.stream().filter(x -> x > 15).iterator();
while (it.hasNext()) print(it.next() + " ");
println();
nums.stream().forEachOrdered(x -> print(x + ";"));
println();

/**::
 * toArray(String[]::new) gives a String array
 * { "expectedOutput": "2 Bb 2 [A, Bb]\n" }
 */
String[] array = Stream.of("a", "bb").map(s -> s.substring(0, 1).toUpperCase() + s.substring(1)).toArray(String[]::new);
println(array.length + " " + array[1] + " " + array[1].length() + " " + Arrays.toString(array));

/**::
 * min and max keep the first of equal elements
 * { "expectedOutput": "bb c\n" }
 */
Comparator<String> byLength = Comparator.comparing(String::length);
println(Stream.of("bb", "ab", "c", "xy").max(byLength).get() + " " + Stream.of("ab", "c", "d").min(byLength).get());

/**::
 * Static methods of Stream
 * { "expectedOutput": "[x] [a, b] []\n2\n0 1\n[1, 2, 3]\n[p, q, r]\n" }
 */
println(Stream.of("x").toList() + " " + Stream.of("a", "b").toList() + " " + Stream.empty().toList());
String[] words = {"u", "v"};
println(Stream.of(words).count());
println(Stream.ofNullable(null).count() + " " + Stream.ofNullable("q").count());
println(Stream.concat(Stream.of(1, 2), Stream.of(3)).toList());
Stream.Builder<String> builder = Stream.builder();
builder.add("p").add("q");
builder.accept("r");
println(builder.build().toList());

/**::
 * A stream may be used only once
 * { "expectedOutput": "stream has already been operated upon or closed\nstream has already been operated upon or closed\n" }
 */
Stream<String> s = Stream.of("a", "b");
s.count();
try {
    s.count();
} catch (IllegalStateException e) {
    println(e.getMessage());
}
Stream<String> s2 = Stream.of("a");
s2.map(x -> x);
try {
    s2.filter(x -> true);
} catch (IllegalStateException e) {
    println(e.getMessage());
}

/**::
 * null elements
 * { "expectedOutput": "[a, b]\n[a, null]\n[a, -]\nNPE\n" }
 */
println(Stream.of("a", null, "b").filter(Objects::nonNull).toList());
println(Stream.of("a", null).toList());
println(Stream.of("a", null).map(x -> x == null ? "-" : x).collect(Collectors.toList()));
try {
    Stream.of(null, "a").findFirst();
} catch (NullPointerException e) {
    println("NPE");
}

/**::
 * Exception thrown inside a lambda function of a stream
 * { "expectedOutput": "10\n5\ncaught\nafter\n" }
 */
try {
    Stream.of(1, 2, 0, 4).map(x -> 10 / x).forEach(x -> println(x));
} catch (ArithmeticException e) {
    println("caught");
}
println("after");

/**::
 * Exceptions of library methods: limit with negative size, toList().add
 * { "expectedOutput": "-1\nunsupported\n" }
 */
try {
    Stream.of(1).limit(-1);
} catch (IllegalArgumentException e) {
    println(e.getMessage());
}
List<Integer> unmodifiable = Stream.of(1, 2).toList();
try {
    unmodifiable.add(3);
} catch (UnsupportedOperationException e) {
    println("unsupported");
}

/**::
 * Sources of streams: collections, maps, arrays
 * { "expectedOutput": "3\n[1, 2, 3]\n15\n[5]\n[a, b] [1, 2]\na=1,b=2\n[x]\n[1, 3, 5]\n2\n2\n[b, c]\n[2.5]\n" }
 */
ArrayList<String> al = new ArrayList<>();
al.add("a");
al.add("b");
Stream<String> late = al.stream();
al.add("c");
println(late.count());
LinkedList<Integer> ll = new LinkedList<>();
ll.add(3);
ll.add(1);
ll.add(2);
println(ll.stream().sorted().toList());
ArrayDeque<Integer> dq = new ArrayDeque<>();
dq.add(7);
dq.add(8);
println(dq.stream().mapToInt(x -> x).sum());
println(Set.of(5).stream().toList());
TreeMap<String, Integer> tm = new TreeMap<>();
tm.put("b", 2);
tm.put("a", 1);
println(tm.keySet().stream().toList() + " " + tm.values().stream().toList());
println(tm.entrySet().stream().map(e -> e.getKey() + "=" + e.getValue()).collect(Collectors.joining(",")));
HashMap<String, Integer> hm = new HashMap<>();
hm.put("x", 1);
println(hm.entrySet().stream().map(Map.Entry::getKey).toList());
PriorityQueue<Integer> pq = new PriorityQueue<>();
pq.add(5);
pq.add(1);
pq.add(3);
println(pq.stream().sorted().toList());
Stack<Integer> st = new Stack<>();
st.push(1);
st.push(2);
println(st.stream().count());
CopyOnWriteArrayList<Integer> cow = new CopyOnWriteArrayList<>();
cow.add(1);
cow.add(2);
println(cow.stream().count());
println(Arrays.stream(new String[]{"a", "b", "c", "d"}, 1, 3).toList());
println(Arrays.stream(new double[]{1.5, 2.5, 3.5}, 1, 2).boxed().toList());

/**::
 * onClose, close, parallel streams (executed sequentially)
 * { "expectedOutput": "1\nclosed\ntrue [2, 4, 6]\n" }
 */
Stream<String> s = Stream.of("a").onClose(() -> println("closed"));
println(s.count());
s.close();
s.close();
println(Stream.of(1).parallel().isParallel() + " " + List.of(1, 2, 3).parallelStream().map(x -> x * 2).toList());

/**::
 * Long pipelines don't overflow the javascript stack
 * { "expectedOutput": "50000\n4999950000\n" }
 */
ArrayList<Integer> big = new ArrayList<>();
for (int i = 0; i < 100000; i++) big.add(i);
println(big.stream().filter(x -> x % 2 == 0).map(x -> x / 2).distinct().count());
println(big.stream().mapToLong(x -> x).sum());

/**::
 * String.lines(), Pattern.splitAsStream
 * { "expectedOutput": "[a, , b]\n[x, y]\n0\n[1, 2, 3]\n" }
 */
println("a\n\nb\n".lines().toList());
println("x\r\ny".lines().toList());
println("".lines().count());
println(Pattern.compile(",").splitAsStream("1,2,3,,").toList());

/**::
 * UnaryOperator.identity, BinaryOperator.minBy and maxBy
 * { "expectedOutput": "[a, b]\nab\nbb\n" }
 */
println(Stream.of("a", "b").map(UnaryOperator.identity()).toList());
BinaryOperator<String> shorter = BinaryOperator.minBy(Comparator.comparing(String::length));
println(Stream.of("ab", "cd", "efg").reduce(shorter).get());
println(Stream.of("a", "bb", "cc").reduce(BinaryOperator.maxBy(Comparator.comparing(String::length))).get());
