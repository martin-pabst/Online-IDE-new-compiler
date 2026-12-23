/**::
 * Collectors for lists, strings and numbers
 * { "expectedOutput": "[apple, banana, cherry, avocado, blueberry]\n4\napplebananacherryavocadoblueberry\napple, banana, cherry, avocado, blueberry\n<apple, banana, cherry, avocado, blueberry>\n[]\n5\n33\n6.6\n1.0\n33000000000\n0.0\nOptional[apple]\nOptional[cherry]\nOptional.empty\n" }
 */
List<String> words = List.of("apple", "banana", "cherry", "avocado", "blueberry");
println(words.stream().collect(Collectors.toList()));
println(words.stream().map(w -> w.length()).collect(Collectors.toSet()).size());
println(words.stream().collect(Collectors.joining()));
println(words.stream().collect(Collectors.joining(", ")));
println(words.stream().collect(Collectors.joining(", ", "<", ">")));
println(Stream.<String>empty().collect(Collectors.joining(", ", "[", "]")));
println(words.stream().collect(Collectors.counting()));
println(words.stream().collect(Collectors.summingInt(String::length)));
println(words.stream().collect(Collectors.averagingInt(String::length)));
println(Stream.generate(() -> "x").limit(10).collect(Collectors.summingDouble(w -> 0.1)));
println(words.stream().collect(Collectors.summingLong(w -> 1000000000L * w.length())));
println(Stream.<String>empty().collect(Collectors.averagingInt(String::length)));
println(words.stream().collect(Collectors.minBy(Comparator.comparing(String::length))));
println(words.stream().collect(Collectors.maxBy(Comparator.naturalOrder())));
println(Stream.<String>empty().collect(Collectors.maxBy(Comparator.naturalOrder())));

/**::
 * groupingBy with map factory and downstream collectors, nested groupingBy
 * { "expectedOutput": "{Berlin=2, Bonn=1, Köln=1}\n2 Bob\n{17=Bob+Dan, 31=Ann, 45=Cem}\n{adult={Berlin=[Ann, Cem]}, minor={Bonn=[Bob], Köln=[Dan]}}\n" }
 */
List<Person> ps = List.of(new Person("Ann", "Berlin", 31), new Person("Bob", "Bonn", 17), new Person("Cem", "Berlin", 45), new Person("Dan", "Köln", 17));
println(ps.stream().collect(Collectors.groupingBy(Person::city, TreeMap::new, Collectors.counting())));
Map<String, List<Person>> byCity = ps.stream().collect(Collectors.groupingBy(Person::city));
println(byCity.get("Berlin").size() + " " + byCity.get("Bonn").get(0).name());
println(ps.stream().collect(Collectors.groupingBy(Person::age, TreeMap::new, Collectors.mapping(Person::name, Collectors.joining("+")))));
println(ps.stream().collect(Collectors.groupingBy(p -> p.age() >= 18 ? "adult" : "minor", TreeMap::new,
    Collectors.groupingBy(Person::city, TreeMap::new, Collectors.mapping(Person::name, Collectors.toList())))));

record Person(String name, String city, int age) {}

/**::
 * Downstream collectors: averaging, summing, filtering, collectingAndThen, maxBy, flatMapping, reducing
 * { "expectedOutput": "{Berlin=38.0, Bonn=17.0, Köln=17.0}\n{Berlin=76, Bonn=17, Köln=17}\n{Berlin=1, Bonn=0, Köln=0}\n4\nCem\n[1, 2, 3]\n110\nOptional[45]\n110\n" }
 */
List<Person> ps = List.of(new Person("Ann", "Berlin", 31), new Person("Bob", "Bonn", 17), new Person("Cem", "Berlin", 45), new Person("Dan", "Köln", 17));
println(ps.stream().collect(Collectors.groupingBy(Person::city, TreeMap::new, Collectors.averagingInt(Person::age))));
println(ps.stream().collect(Collectors.groupingBy(Person::city, TreeMap::new, Collectors.summingInt(Person::age))));
println(ps.stream().collect(Collectors.groupingBy(Person::city, TreeMap::new, Collectors.filtering(p -> p.age() > 40, Collectors.counting()))));
println(ps.stream().collect(Collectors.collectingAndThen(Collectors.toList(), List::size)));
println(ps.stream().collect(Collectors.groupingBy(Person::city, TreeMap::new, Collectors.maxBy(Comparator.comparingInt(Person::age)))).get("Berlin").get().name());
println(Stream.of(List.of(1, 2), List.of(3)).collect(Collectors.flatMapping(l -> l.stream(), Collectors.toList())));
println(ps.stream().collect(Collectors.reducing(0, Person::age, Integer::sum)));
println(ps.stream().map(Person::age).collect(Collectors.reducing(Integer::max)));
println(ps.stream().map(Person::age).collect(Collectors.reducing(0, Integer::sum)));

record Person(String name, String city, int age) {}

/**::
 * partitioningBy: the map has the keys false and true (in this order), also for empty streams
 * { "expectedOutput": "{false=[1, 3, 5], true=[2, 4, 6]}\n[2, 4, 6]\n{false=[], true=[]}\n{false=6, true=0}\n" }
 */
Map<Boolean, List<Integer>> parts = IntStream.rangeClosed(1, 6).boxed().collect(Collectors.partitioningBy(x -> x % 2 == 0));
println(parts);
println(parts.get(true));
println(Stream.<Integer>empty().collect(Collectors.partitioningBy(x -> x > 0)));
println(Stream.of(1, 2, 3).collect(Collectors.partitioningBy(x -> x > 5, Collectors.summingInt(x -> x))));

/**::
 * toMap: merge function, map factory, duplicate keys, null values, unmodifiable map
 * { "expectedOutput": "{a=1, bb=2, cc=2}\n{1=a|a, 2=bb|cc}\nDuplicate key x (attempted merging values x1 and x2)\nNPE\n{k=7}\nunmodifiable\n" }
 */
println(Stream.of("bb", "a", "cc").collect(Collectors.toMap(s -> s, String::length, (x, y) -> x, TreeMap::new)));
println(Stream.of("bb", "a", "cc", "a").collect(Collectors.toMap(String::length, s -> s, (x, y) -> x + "|" + y, TreeMap::new)));
try {
    Stream.of("x1", "y", "x2").collect(Collectors.toMap(s -> s.substring(0, 1), s -> s));
} catch (IllegalStateException e) {
    println(e.getMessage());
}
try {
    Stream.of("x").collect(Collectors.toMap(s -> s, s -> null));
} catch (NullPointerException e) {
    println("NPE");
}
Map<String, Integer> um = Stream.of("k").collect(Collectors.toUnmodifiableMap(s -> s, s -> 7));
println(um);
try {
    um.put("z", 1);
} catch (UnsupportedOperationException e) {
    println("unmodifiable");
}

/**::
 * toSet, toUnmodifiableList, toUnmodifiableSet, toCollection
 * { "expectedOutput": "3 true\nunmodifiable list\n2\nq\nNPE\n" }
 */
Set<Integer> set = Stream.of(3, 1, 3, 2).collect(Collectors.toSet());
println(set.size() + " " + set.contains(3));
List<Integer> ul = Stream.of(1, 2).collect(Collectors.toUnmodifiableList());
try {
    ul.add(3);
} catch (UnsupportedOperationException e) {
    println("unmodifiable list");
}
println(Stream.of(1, 1, 2).collect(Collectors.toUnmodifiableSet()).size());
LinkedList<String> linked = Stream.of("p", "q").collect(Collectors.toCollection(LinkedList::new));
println(linked.getLast());
try {
    Stream.of("a", null).collect(Collectors.toUnmodifiableList());
} catch (NullPointerException e) {
    println("NPE");
}

/**::
 * summarizingInt, teeing
 * { "expectedOutput": "IntSummaryStatistics{count=2, sum=4, min=1, average=2.000000, max=3}\n10/4\n" }
 */
println(Stream.of("a", "bbb").collect(Collectors.summarizingInt(String::length)));
println(Stream.of(1, 2, 3, 4).collect(Collectors.teeing(Collectors.counting(), Collectors.summingInt(x -> x), (count, sum) -> sum + "/" + count)));

/**::
 * Collector.of and a class implementing Collector
 * { "expectedOutput": "xyz\n[1, 2]\n2\n{1=2}\n" }
 */
Collector<String, StringBuilder, String> concat = Collector.of(StringBuilder::new, (sb, s) -> sb.append(s), (a, b) -> a.append(b), StringBuilder::toString);
println(Stream.of("x", "y", "z").collect(concat));
Collector<Integer, ArrayList<Integer>, ArrayList<Integer>> toArrayList = Collector.of(ArrayList::new, ArrayList::add, (a, b) -> { a.addAll(b); return a; });
println(Stream.of(1, 2).collect(toArrayList));
println(Stream.of("a", "b").collect(new CountingCollector()));
println(Stream.of("a", "b").collect(Collectors.groupingBy(s -> s.length(), Collectors.mapping(s -> s, new CountingCollector()))));

class CountingCollector implements Collector<String, int[], Integer> {
    public Supplier<int[]> supplier() { return () -> new int[1]; }
    public BiConsumer<int[], String> accumulator() { return (a, s) -> a[0]++; }
    public BinaryOperator<int[]> combiner() { return (a, b) -> { a[0] += b[0]; return a; }; }
    public Function<int[], Integer> finisher() { return a -> a[0]; }
    public Set<Collector.Characteristics> characteristics() { return Set.of(); }
}

/**::
 * Exception in a lambda function of a collector
 * { "expectedOutput": "caught\n" }
 */
try {
    Stream.of(1, 0).collect(Collectors.groupingBy(x -> 10 / x));
} catch (ArithmeticException e) {
    println("caught");
}
