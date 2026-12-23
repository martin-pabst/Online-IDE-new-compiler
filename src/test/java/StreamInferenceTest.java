/**::
 * Typical stream expressions infer the types java infers (acceptance examples of documentation/claude-tasks/stream-api.md)
 * { "expectedOutput": "[Cem, Ann]\n{Berlin=[Ann, Cem], Bonn=[Bob]}\n{false=1, true=2}\n{Ann=31, Bob=17, Cem=45}\nIntSummaryStatistics{count=3, sum=93, min=17, average=31.000000, max=45}\nCem\n[Berlin, Bonn]\n31.0\n[x1, x2, x3, x4, x5]\n1023\n8.0\na\n5\n", "expectedWarnings": [] }
 */
List<Person> ps = List.of(new Person("Ann", "Berlin", 31), new Person("Bob", "Bonn", 17), new Person("Cem", "Berlin", 45));

List<String> a1 = ps.stream().filter(p -> p.age() >= 18).map(Person::name).sorted(Comparator.reverseOrder()).toList();
TreeMap<String, List<String>> a2 = ps.stream().collect(Collectors.groupingBy(Person::city, TreeMap::new, Collectors.mapping(Person::name, Collectors.toList())));
Map<Boolean, Long> a3 = ps.stream().collect(Collectors.partitioningBy(p -> p.age() >= 18, Collectors.counting()));
Map<String, Integer> a4 = ps.stream().collect(Collectors.toMap(Person::name, Person::age));
IntSummaryStatistics a5 = ps.stream().mapToInt(Person::age).summaryStatistics();
String a6 = ps.stream().max(Comparator.comparingInt(Person::age)).map(Person::name).orElse("-");
String a7 = ps.stream().map(Person::city).distinct().collect(Collectors.joining(", ", "[", "]"));
double a8 = ps.stream().collect(Collectors.averagingInt(Person::age));
List<String> a9 = IntStream.rangeClosed(1, 5).mapToObj(i -> "x" + i).collect(Collectors.toList());
int a10 = Stream.iterate(1, x -> x * 2).limit(10).reduce(0, Integer::sum);
double a11 = Arrays.stream(new double[]{1.5, 2.5}).map(d -> d * 2).sum();
String a12 = Stream.of("b", "a", "c").sorted().findFirst().get();
long a13 = "hello".chars().filter(Character::isLetter).count();

println(a1);
println(a2);
println(a3);
println(a4);
println(a5);
println(a6);
println(a7);
println(a8);
println(a9);
println(a10);
println(a11);
println(a12);
println(a13);

record Person(String name, String city, int age) {}

/**::
 * Types of collect results declared with var: nested generic calls as arguments of generic calls
 * { "expectedOutput": "2\n[Ann, Cem]\n45\n3\n[3, 3, 3]\n", "expectedWarnings": [] }
 */
List<Person> ps = List.of(new Person("Ann", "Berlin", 31), new Person("Bob", "Bonn", 17), new Person("Cem", "Berlin", 45));

var m1 = ps.stream().collect(Collectors.groupingBy(Person::city, Collectors.counting()));
Map<String, Long> m1Typed = m1;
println(m1Typed.get("Berlin"));

var m2 = ps.stream().collect(Collectors.groupingBy(p -> p.city(), Collectors.mapping(p -> p.name(), Collectors.toList())));
Map<String, List<String>> m2Typed = m2;
println(m2Typed.get("Berlin"));

var m3 = ps.stream().collect(Collectors.groupingBy(Person::city, TreeMap::new, Collectors.maxBy(Comparator.comparingInt(Person::age))));
TreeMap<String, Optional<Person>> m3Typed = m3;
println(m3Typed.get("Berlin").get().age());

var l1 = ps.stream().map(Person::name).map(String::length).filter(n -> n > 2).toList();
List<Integer> l1Typed = l1;
println(l1Typed.get(0));

var l2 = ps.stream().collect(Collectors.mapping(p -> p.name().length(), Collectors.toList()));
List<Integer> l2Typed = l2;
println(l2Typed);

record Person(String name, String city, int age) {}

/**::
 * A collector for another element type is a compile error, not an internal error
 * { "expectedCompilationError": {"id": "methodReferenceReceiverDoesNotFit", "line": 5} }
 */
Stream.of(1, 2).collect(Collectors.summingInt(String::length));
