/**::
 * Test Optional class
 */

Optional<String> o1 = Optional.empty();
Optional<String> o2 = Optional.of("ABCD");

assertTrue(o1.isEmpty(), "Optional.empty() should be empty");
assertFalse(o2.isEmpty(), "Optional.of(\"ABCD\") should not be empty");


assertEquals("ELSE", o1.orElse("ELSE"), "Return else value when o1 is empty.");
assertEquals("ABCD", o2.orElse("ELSE"), "Return actual value when o2 is not empty.");

o1.ifPresent((v) -> {fail("This should never be called since o1 is empty");});
o2.ifPresent((v) -> {assertCodeReached("This should be reached."); assertEquals("ABCD", v, "Function parameter should equal content of o2.");});

assertEquals("Optional.empty", o1.toString(), "Optional.empty() should have string representation \"Optional.empty\"");
assertEquals("Optional[ABCD]", o2.toString(), "Optional.(\"ABCD\") should have string representation \"Optional[ABCD]\"");



Optional<String> o3 = o2.map((e) -> {return e.toLowerCase();});
assertEquals("Optional[abcd]",o3.toString(), "Function maps content of Optional.");
assertEquals(Optional.empty(),o1.map((e) -> {return e.toLowerCase();}), "Function maps empty optional to empty optional.");

assertEquals("Optional[ABCDABCD]",o2.flatMap((e) -> {return Optional.of(e+e);}).toString(), "Function maps empty optional to empty optional.");

/**::
 * Optional: get, isPresent, orElseGet, orElseThrow, ofNullable, filter, or, ifPresentOrElse, stream, equals, hashCode
 * { "expectedOutput": "ABCD true false\nlazy\ndefault ABCD\nOptional.empty Optional[x]\nOptional[ABCD] Optional.empty\nOptional[other] Optional[ABCD]\npresent ABCD\nempty\n1 0\ntrue false true\n0 true\nOptional.empty\n" }
 */
Optional<String> o = Optional.of("ABCD");
Optional<String> e = Optional.empty();
println(o.get() + " " + o.isPresent() + " " + e.isPresent());
println(e.orElseGet(() -> "lazy"));
println(o.orElseGet(() -> "never") .equals("ABCD") ? "default ABCD" : "wrong");
println(Optional.ofNullable(null) + " " + Optional.ofNullable("x"));
println(o.filter(s -> s.startsWith("A")) + " " + o.filter(s -> s.startsWith("B")));
println(e.or(() -> Optional.of("other")) + " " + o.or(() -> Optional.of("other")));
o.ifPresentOrElse(s -> println("present " + s), () -> println("empty"));
e.ifPresentOrElse(s -> println("present " + s), () -> println("empty"));
println(o.stream().count() + " " + e.stream().count());
println(o.equals(Optional.of("ABCD")) + " " + o.equals(e) + " " + (o.hashCode() == "ABCD".hashCode()));
println(e.hashCode() + " " + e.equals(Optional.empty()));
println(o.map(s -> (String) null));

/**::
 * Optional: get and orElseThrow on an empty Optional throw NoSuchElementException
 * { "expectedOutput": "No value present\nNo value present\nmissing\n" }
 */
Optional<String> e = Optional.empty();
try {
    e.get();
} catch (NoSuchElementException ex) {
    println(ex.getMessage());
}
try {
    e.orElseThrow();
} catch (NoSuchElementException ex) {
    println(ex.getMessage());
}
try {
    e.orElseThrow(() -> new IllegalArgumentException("missing"));
} catch (IllegalArgumentException ex) {
    println(ex.getMessage());
}

/**::
 * Optional.of(null) throws a NullPointerException
 * { "expectedOutput": "NPE\n" }
 */
try {
    Optional<String> o = Optional.of(null);
} catch (NullPointerException ex) {
    println("NPE");
}

/**::
 * OptionalInt, OptionalLong, OptionalDouble
 * { "expectedOutput": "OptionalInt[5] OptionalInt.empty\n5 7 3\nOptionalDouble[2.5] OptionalLong[12]\ntrue false\nint 5\nnothing\n1\n" }
 */
OptionalInt i = OptionalInt.of(5);
OptionalInt n = OptionalInt.empty();
println(i + " " + n);
println(i.getAsInt() + " " + n.orElse(7) + " " + n.orElseGet(() -> 3));
println(OptionalDouble.of(2.5) + " " + OptionalLong.of(12));
println(i.equals(OptionalInt.of(5)) + " " + i.equals(n));
i.ifPresent(v -> println("int " + v));
n.ifPresentOrElse(v -> println("int " + v), () -> println("nothing"));
println(i.stream().count());

/**::
 * OptionalInt.getAsInt on an empty OptionalInt throws NoSuchElementException
 * { "expectedOutput": "No value present\n" }
 */
try {
    OptionalInt.empty().getAsInt();
} catch (NoSuchElementException ex) {
    println(ex.getMessage());
}
