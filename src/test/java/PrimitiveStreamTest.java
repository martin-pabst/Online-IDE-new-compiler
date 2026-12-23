/**::
 * IntStream: sources, intermediate and terminal operations
 * { "expectedOutput": "10 15\n[1, 2, 3]\n3\nOptionalDouble[5.5]\nOptionalDouble.empty\nOptionalInt[9] OptionalInt[2] OptionalInt.empty\n[1, 4, 9]\n2\n[1, 3, 9, 27]\n[0, 4, 8]\n56 OptionalInt[-1]\n#0#1#2#3\ntrue false true\nOptionalInt[7] OptionalInt.empty\n" }
 */
println(IntStream.range(0, 5).sum() + " " + IntStream.rangeClosed(1, 5).sum());
println(IntStream.of(3, 1, 2).sorted().boxed().toList());
println(IntStream.of(1, 2, 2, 3).distinct().count());
println(IntStream.rangeClosed(1, 10).average());
println(IntStream.empty().average());
println(IntStream.of(4, 9, 2).max() + " " + IntStream.of(4, 9, 2).min() + " " + IntStream.empty().max());
println(IntStream.of(1, 2, 3).map(x -> x * x).boxed().collect(Collectors.toList()));
println(IntStream.of(1, 2, 3, 4).filter(x -> x % 2 == 0).toArray().length);
println(Arrays.toString(IntStream.iterate(1, x -> x * 3).limit(4).toArray()));
println(Arrays.toString(IntStream.iterate(0, x -> x < 10, x -> x + 4).toArray()));
println(IntStream.of(5, 6).reduce(0, (a, b) -> a * 10 + b) + " " + IntStream.of(5, 6).reduce((a, b) -> a - b));
println(IntStream.range(0, 4).mapToObj(i -> "#" + i).collect(Collectors.joining()));
println(IntStream.of(1, 2).anyMatch(x -> x > 1) + " " + IntStream.of(1, 2).allMatch(x -> x > 1) + " " + IntStream.of(1, 2).noneMatch(x -> x > 5));
println(IntStream.of(7, 8).findFirst() + " " + IntStream.empty().findAny());

/**::
 * Summary statistics
 * { "expectedOutput": "IntSummaryStatistics{count=3, sum=27, min=4, average=9.000000, max=15}\n3 27 4 15 9.0\nIntSummaryStatistics{count=0, sum=0, min=2147483647, average=0.000000, max=-2147483648}\nDoubleSummaryStatistics{count=2, sum=4.000000, min=1.500000, average=2.000000, max=2.500000}\nLongSummaryStatistics{count=2, sum=30, min=10, average=15.000000, max=20}\n-1 3 1.0\n" }
 */
IntSummaryStatistics stats = IntStream.of(4, 8, 15).summaryStatistics();
println(stats);
println(stats.getCount() + " " + stats.getSum() + " " + stats.getMin() + " " + stats.getMax() + " " + stats.getAverage());
println(IntStream.empty().summaryStatistics());
println(DoubleStream.of(1.5, 2.5).summaryStatistics());
println(LongStream.of(10, 20).summaryStatistics());
IntSummaryStatistics manual = new IntSummaryStatistics();
manual.accept(3);
manual.accept(-1);
println(manual.getMin() + " " + manual.getMax() + " " + manual.getAverage());

/**::
 * IntStream.sum wraps around like int arithmetic, average and asLongStream don't
 * { "expectedOutput": "-2147483648\n1.073741824E9\n2147483648\n" }
 */
println(IntStream.of(Integer.MAX_VALUE, 1).sum());
println(IntStream.of(Integer.MAX_VALUE, 1).average().getAsDouble());
println(IntStream.of(Integer.MAX_VALUE, 1).asLongStream().sum());

/**::
 * Conversions between streams
 * { "expectedOutput": "[0.5, 1.0, 1.5]\n9.0\n6000000000\n[2, 4, 6]\n3\n4\n[1, 2, 3]\n1.5\nOptionalLong[2]\n[1, 10, 2, 20]\n6\n" }
 */
println(IntStream.range(1, 4).asDoubleStream().map(x -> x / 2).boxed().toList());
println(IntStream.range(1, 4).mapToDouble(x -> x * 1.5).sum());
println(IntStream.range(1, 4).mapToLong(x -> x * 1000000000L).sum());
println(LongStream.rangeClosed(1, 3).mapToInt(x -> (int) x * 2).boxed().toList());
println(DoubleStream.of(1.7, 2.2).mapToInt(d -> (int) d).sum());
println(DoubleStream.of(1.7, 2.2).mapToLong(d -> Math.round(d)).sum());
println(Stream.of("a", "bb", "ccc").mapToInt(String::length).boxed().toList());
println(Stream.of("a", "bb").mapToDouble(s -> s.length() / 2.0).sum());
println(Stream.of(1, 2).mapToLong(x -> x).max());
println(IntStream.of(1, 2).flatMap(x -> IntStream.of(x, x * 10)).boxed().toList());
println(Stream.of(List.of(1, 2), List.of(3)).flatMapToInt(l -> l.stream().mapToInt(x -> x)).sum());

/**::
 * DoubleStream: sum and average with compensation (as in java), NaN, sorting
 * { "expectedOutput": "1.0\n0.6\n0.19999999999999998\n[-1.0, 2.0, 3.5]\nOptionalDouble[NaN]\nOptionalDouble.empty\n" }
 */
println(DoubleStream.generate(() -> 0.1).limit(10).sum());
println(DoubleStream.of(0.1, 0.2, 0.3).sum());
println(DoubleStream.of(0.1, 0.2, 0.3).average().getAsDouble());
println(DoubleStream.of(3.5, -1.0, 2.0).sorted().boxed().toList());
println(DoubleStream.of(1.0, Double.NaN, 0.0).max());
println(DoubleStream.empty().max());

/**::
 * LongStream
 * { "expectedOutput": "10 24\n[3, 5]\nOptionalDouble[15.0]\n" }
 */
println(LongStream.range(0, 5).sum() + " " + LongStream.rangeClosed(1, 4).reduce(1, (a, b) -> a * b));
println(LongStream.of(5, 3).sorted().boxed().toList());
println(LongStream.of(10, 20).average());

/**::
 * collect with supplier, accumulator and combiner
 * { "expectedOutput": "012\n" }
 */
StringBuilder sb = IntStream.range(0, 3).collect(StringBuilder::new, (b, i) -> b.append(i), (b1, b2) -> b1.append(b2));
println(sb);

/**::
 * String.chars()
 * { "expectedOutput": "10\nbcd\n1\n" }
 */
println("hello world".chars().filter(Character::isLetter).count());
println("abc".chars().map(c -> c + 1).mapToObj(c -> String.valueOf((char) c)).collect(Collectors.joining()));
println("Hello".chars().filter(Character::isUpperCase).count());

/**::
 * iterator, peek, limit on an infinite stream, skip, takeWhile, dropWhile
 * { "expectedOutput": "3\n1 2 3 4 5 6 9\n[7, 8, 9] 3 [8, 9]\n" }
 */
Iterator<Integer> it = IntStream.range(0, 3).iterator();
int total = 0;
while (it.hasNext()) total += it.next();
println(total);
println(IntStream.iterate(1, i -> i + 1).peek(i -> print(i + " ")).filter(i -> i % 3 == 0).limit(2).sum());
println(IntStream.range(0, 10).skip(7).boxed().toList() + " " + IntStream.range(0, 10).takeWhile(i -> i < 3).count() + " " + IntStream.range(0, 10).dropWhile(i -> i < 8).boxed().toList());

/**::
 * Arrays.stream for int, long and double arrays
 * { "expectedOutput": "6 30 2.5\n5\n" }
 */
int[] ints = {1, 2, 3};
println(Arrays.stream(ints).sum() + " " + Arrays.stream(new long[]{10, 20}).sum() + " " + Arrays.stream(new double[]{0.5, 1.0, 1.0}).sum());
println(Arrays.stream(new int[]{1, 2, 3, 4}, 1, 3).sum());

/**::
 * Large IntStream pipeline
 * { "expectedOutput": "-836891211\n333334\n" }
 */
println(IntStream.range(0, 1000000).filter(i -> i % 3 == 0).sum());
println(IntStream.range(0, 1000000).filter(i -> i % 3 == 0).count());

/**::
 * Random.ints, longs, doubles: values in range, sized and unlimited streams
 * { "expectedOutput": "5\ntrue 4\n10\ntrue true\ntrue\n3 4 2\n5 0\ntrue true\n" }
 */
Random r = new Random();
println(r.ints(5).count());
println(r.ints(1000, 3, 7).allMatch(x -> x >= 3 && x < 7) + " " + r.ints(1000, 3, 7).distinct().count());
println(r.ints(3, 7).limit(10).count());
println(r.doubles(100).allMatch(d -> d >= 0 && d < 1) + " " + r.doubles(100, -2.5, 2.5).allMatch(d -> d >= -2.5 && d < 2.5));
println(r.longs(50, 10000000000L, 10000000005L).allMatch(x -> x >= 10000000000L && x < 10000000005L));
println(r.longs().limit(3).count() + " " + r.ints().limit(4).count() + " " + r.doubles().limit(2).count());
int[] counter = {0};
println(r.ints(5).peek(x -> counter[0]++).count() + " " + counter[0]);
println(r.ints().limit(1000).anyMatch(x -> x < 0) + " " + r.ints().limit(1000).anyMatch(x -> x > 1000000));

/**::
 * Random.ints with negative size or empty range throws an IllegalArgumentException (when the stream is created)
 * { "expectedOutput": "size must be non-negative\nbound must be greater than origin\nbound must be greater than origin\n" }
 */
Random r = new Random();
try {
    r.ints(-1);
} catch (IllegalArgumentException e) {
    println(e.getMessage());
}
try {
    r.ints(5, 5);
} catch (IllegalArgumentException e) {
    println(e.getMessage());
}
try {
    r.doubles(10, 2.0, 1.0);
} catch (IllegalArgumentException e) {
    println(e.getMessage());
}
