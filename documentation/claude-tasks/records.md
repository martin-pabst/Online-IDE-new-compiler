# Records, record patterns and exhaustive switch

## Summary

This plan adds records, record patterns in `instanceof` and `switch`, and exhaustive `switch` with them, all with
Java 21 semantics. Sealed classes and interfaces are deferred (D6): they get a clear error message for now, and
section 16 keeps what adding them later would take. The plan is split into phases 0-9 (sections 3-12), each naming
the files and lines to change. It also lists new compiler messages (section 13), deviations from Java (section 14)
and the order of work (section 15).

Main design decisions (details in section 2):

- **A record is a `JavaClass` with `isRecord`** (final, superclass `java.lang.Record`), not a new type kind. Most of
  the pipeline, the debugger and the class diagram then need no change.
- **The parser doesn't invent fields, accessors or the canonical constructor.** MemberBuilder builds them and
  MemberCodeGenerator compiles them, as it already does for standard constructors and `toJson`. Java can only tell
  which constructor is canonical once the parameter types are resolved. Only the compact constructor is a real AST
  node.
- **`equals`, `hashCode` and `toString` live in one runtime class `RecordClass`**, which works from the record's
  component list. Because `HashMap`/`HashSet` call `hashCode()`/`equals()` of classes which override them (bug 2.1,
  fixed 2026-12-23), records work as map keys without any special support in the collections.
- **No sealed types for now.** Students rarely use them, and records and record patterns don't depend on them.
  Without them, a switch over an interface or abstract class needs `default`, and exhaustiveness reduces to a simple
  rule (6.1). `sealed`, `non-sealed` and `permits` give one clear error (0.5) instead of confusing syntax errors.
- **Patterns:** one pattern model for both `switch` and `instanceof`, a new `PatternCodeGenerator` in the code
  generator chain, and a separate `Exhaustiveness.ts` whose interface already fits javac's algorithm for sealed
  hierarchies (16.6). `instanceof` becomes its own AST node, which also fixes `instanceof ArrayList<?>` (bug 8.12).

Problems in the existing code that the plan has to handle (details in section 1):

- **Top-level `final class`, `public final class` and `static class` don't parse** in files with a main program.
  Records at the top level of such files need the same fix, so this is phase 0.
- **Code completion would treat a record body as a method body.**
- **An exhaustive enum switch expression without `default` silently yields `undefined`** if no case matches. The
  plan throws `MatchException` instead.
- **Local records aren't possible yet,** because local classes aren't supported (bug 8.9).
- **`java.util.Objects` doesn't exist.** The plan lists it as an optional prerequisite (0.4). `Object.hashCode()`
  exists since 2026-12-23 (0.3).

Open questions (section 14):

- Should single-stepping skip the generated accessors and constructors?
- Should the class diagram show the generated members?
- Should `java.util.Objects` be implemented together with records?

---

Plan of 2026-12-22, revised 2026-12-23 (sealed types deferred). Target is the semantics of Java 21:

- records (JEP 395, JLS §8.10),
- record patterns in `instanceof` and `switch` (JEP 440, JLS §14.30),
- exhaustive `switch` with record patterns and enums, dominance of record patterns (JEP 441, JLS §14.11.1,
  §14.11.1.1),
- later: sealed classes and interfaces (JEP 409) and exhaustiveness over sealed hierarchies (section 16).

Numbers like 2.3 refer to items of this plan, "bug 8.12" to entries of [compiler-bugs.md](compiler-bugs.md). Related
entries there: 8.4 ("not supported: record patterns (no records), exhaustiveness by sealed types (no sealed
classes)"), 8.9 (local classes), 8.12 (`instanceof ArrayList<?>`), 2.1 and 8.29 (`hashCode`).

Contents:

1. Current state
2. Design decisions
3. Phase 0: prerequisites
4. Phase 1: records, parser and AST
5. Phase 2: records, types and TypeResolver
6. Phase 3: records, code generation and `java.lang.Record`
7. Phase 4: patterns, AST and parser
8. Phase 5: patterns, code generation
9. Phase 6: exhaustiveness and dominance
10. Phase 7: editor (highlighting, formatter, completion, hover, rename, outline, quickfixes)
11. Phase 8: debugger, visual debugger, console, class diagram, JSON
12. Phase 9: tests and documentation
13. New compiler messages
14. Deviations from Java, out of scope, open questions
15. Order of work
16. Later: sealed classes and interfaces

---

## 1. Current state

Verified on 2026-12-22 by reading the code and by compiling small probe programs (temporary vitest file).

- `record`, `sealed`, `non-sealed` and `permits` don't occur anywhere (lexer, parser, types, runtime). `yield` and
  `when` are contextual keywords: the lexer returns identifiers, the parser recognizes them by value
  ([StatementParser.ts:582](../../src/compiler/java/parser/StatementParser.ts#L582),
  [StatementParser.ts:669](../../src/compiler/java/parser/StatementParser.ts#L669)). Today `int record = 3;`,
  `class record {}` and `int sealed = 2, permits = 3, non = 5; println(non-sealed);` compile. Variables named like
  this have to keep working.
- Switch: `StatementCodeGenerator.compileSwitch`
  ([StatementCodeGenerator.ts:1017](../../src/compiler/java/codegenerator/StatementCodeGenerator.ts#L1017)) handles
  switch rules, type patterns with guards and `case null`. A switch counts as exhaustive if it has `default`, covers
  all enum constants, or has an unguarded unconditional type pattern (lines 1079-1180). Dominance only compares
  pattern types (`dominatingPatterns`). If an exhaustive switch without `default` finds no matching label at runtime,
  control jumps to the end (`noMatchLabel = endLabel`, line 1061). A switch expression then yields `undefined`.
- Patterns are only `ASTCasePattern` = `{type, identifier}` ([AST.ts:546](../../src/compiler/java/parser/AST.ts#L546)).
  The right operand of `instanceof` is parsed as a term (`parsePraefixSuffix`,
  [TermParser.ts:157-168](../../src/compiler/java/parser/TermParser.ts#L157-L168)), and the code generator expects a
  `StaticNonPrimitiveType` there
  ([BinopCastCodeGenerator.ts:432](../../src/compiler/java/codegenerator/BinopCastCodeGenerator.ts#L432)). That's why
  `o instanceof ArrayList<?>` doesn't parse (bug 8.12), and `o instanceof Point(int x, int y)` would be parsed as a
  method call.
- **Top-level type declarations in files with a main program**: `final class A {}`, `public final class A {}` and
  `static class A {}` give syntax errors (probe). `Parser.parse`
  ([Parser.ts:106-131](../../src/compiler/java/parser/Parser.ts#L106-L131)) only recognizes visibility modifiers,
  `abstract`, `class`, `interface` and `enum` at the start of a type declaration
  (`visibilityModifiersOrTopLevelTypeDeclaration`). A visibility modifier followed by anything else is taken as the
  start of a method. Records need the same recognition (`public record Point(...)`), so this has to be fixed first.
  Inside class bodies `final class` works.
- Local classes (classes in method bodies) aren't supported (bug 8.9, probe: `unexpectedToken class`). So local
  records, enums and interfaces aren't supported either.
- MemberBuilder already builds members that have no source code: standard constructors, `toJson`/`fromJson`, and the
  enum methods `values()`/`valueOf()`/`compareTo()`
  ([MemberBuilder.ts](../../src/compiler/java/TypeResolver/MemberBuilder.ts)).
  `MemberCodeGenerator.compileStandardConstructor`
  ([MemberCodeGenerator.ts:172](../../src/compiler/java/codegenerator/MemberCodeGenerator.ts#L172)) generates
  constructor code without an AST. Records follow this precedent.
- Any constructor of a class may assign its final fields (`TermCodeGenerator.isAssignable`,
  [TermCodeGenerator.ts:1258](../../src/compiler/java/codegenerator/TermCodeGenerator.ts#L1258)). Definite
  assignment of fields isn't checked.
- `String` fields have the type `string` (JavaScript strings, the parser replaces the type,
  [Parser.ts:460](../../src/compiler/java/parser/Parser.ts#L460)). Parameter and return types stay `String`
  (`StringClass` objects). Conversions between the two happen in `BinopCastCodeGenerator.conversion`.
- `Object.hashCode()` exists (identity hash code, `identityHashCode` in
  [ObjectClassStringClass.ts](../../src/compiler/java/runtime/system/javalang/ObjectClassStringClass.ts)).
  `HashMap`/`HashSet` (bug 2.1, fixed 2026-12-23) key their entries by `__internalHashCode()` (the value for String,
  wrappers and BigInteger, the object itself for everything else) and don't call anything for those. For keys of a
  class which overrides `hashCode()` (`hasUserDefinedHash` in `collections/HashIndex.ts`) they call `hashCode()` and
  `equals()` with the Java calling convention and keep buckets (`HashIndex`); `HashMap.get/put/containsKey/remove`,
  `HashSet.add/contains/remove`, `Set.of` and `Map.of` therefore have the Java calling convention. There is no
  `java.util.Objects`.
- Debugger: `DebuggerSymbolEntry.renderObject`
  ([DebuggerSymbolEntry.ts:283](../../src/compiler/common/debugger/DebuggerSymbolEntry.ts#L283)) uses
  `o._debugOutput()` if present, otherwise `ValueRenderer` (`{ x = 1, y = 2 }`). Its children are
  `getOwnAndInheritedFields()`.
- The formatter puts one space before and after every binary operator, so `non-sealed` would become `non - sealed`
  ([JavaFormatter.ts:339-382](../../src/compiler/java/monacoproviders/JavaFormatter.ts#L339-L382)). This only
  matters once sealed types are supported (16.7).
- Completion: `CursorContextAnalyzer.blockKind`
  ([CursorContextAnalyzer.ts:440-472](../../src/compiler/java/monacoproviders/completion/CursorContextAnalyzer.ts#L440-L472))
  classifies `record P(int x) {` as a method body, because the token before `(` isn't `new`.
  `classHeaderContext`/`isClassHeaderEnd` only know `class`, `interface` and `enum`.
- Syntax highlighting ([JavaLanguage.ts:173](../../src/compiler/java/JavaLanguage.ts#L173)) knows neither the new
  keywords nor `yield`/`when`.

---

## 2. Design decisions

**D1 A record is a `JavaClass` with `isRecord`.** It is a final class whose superclass is `java.lang.Record`. There
is no new type kind and no new `TokenType` for the declaration: `TypeScope`, DeclarationCollector, HeaderResolver,
the code generator, the debugger and the class diagram already handle `keywordClass`/`JavaClass`. The AST node is an
`ASTClassDefinitionNode` with `isRecord` and `recordComponents`.

**D2 Contextual keywords.** `record` stays an identifier, like `yield`/`when`; the parser recognizes a record header
only where a type declaration can start (1.2). `sealed`, `non-sealed` (the three tokens `non`, `-`, `sealed` without
whitespace between them) and `permits` stay identifiers as well; the parser recognizes them only in type
declarations, and only to report that sealed types aren't supported (0.5). There are no lexer changes.

**D3 The AST mirrors the source.** The parser doesn't invent fields, accessors or the canonical constructor.
MemberBuilder builds them as `JavaField`/`JavaMethod` without AST nodes, like the standard constructors, and
MemberCodeGenerator compiles their code, like `compileStandardConstructor`. Reasons:

- JLS defines the canonical constructor by its parameter *types*, which are only known after type resolution.
- Code working on the AST (outline, method ranges, completion, rename) doesn't see invented nodes.
- The implicit field assignments at the end of a compact constructor can be generated without conflicting with the
  rule that the compact constructor's body mustn't assign fields.

The compact constructor is the only member which becomes an AST method node, because it has a body in the source.
Its parameters are synthesized parameter nodes which share the components' type nodes.

**D4 `equals`/`hashCode`/`toString` live in the runtime class `RecordClass`** (`java.lang.Record`). They are
generic over the record's component metadata, with no generated Java code per record. They are library methods with
the Java calling convention, because they may call the components' user-defined `equals`/`toString` (via
`AsyncTools`). Explicitly declared methods override them as usual.

**D5 Value semantics in hash collections.** `RecordClass` overrides `hashCode()` and `equals()`, so
`HashSet<Point>` and `HashMap<Point, V>` behave as in Java through the generic mechanism of bug 2.1 (buckets by
`hashCode()`, comparison by `equals()`; `HashIndex`). No `__internalHashCode()` override and no synthetic key
string is needed, and explicit `equals`/`hashCode` of a record are respected. Records as keys (grid coordinates,
pairs) are one of the most common uses of records in teaching.
Cost: each access calls `hashCode()` and usually `equals()`, which loop over the components. If that turns out to be
too slow, `hasUserDefinedHash` could treat records which don't override `hashCode`/`equals` as value-keyed through a
synchronous key derived from the components (as an earlier version of this plan did); not planned.

**D6 No sealed types for now** (decided 2026-12-23). Students rarely use sealed classes and interfaces, and nothing
in records or record patterns depends on them. Leaving them out saves the trickiest parts of the original plan: the
`SealedChecker` phase, `permits` across files with incremental compilation, `non-sealed` in parser and formatter,
the pattern matrix algorithm with witnesses, and about ten compiler messages. The price: a switch over an interface
or abstract class needs `default` even if every implementation has a label, which makes record patterns somewhat
less attractive. To keep adding them later cheap:

- `Exhaustiveness.ts` has the interface javac's algorithm needs (6.1); adding sealed types replaces the function's
  body, not its call site (16.6);
- `sealed`, `non-sealed` and `permits` give one clear error (0.5). Programs from textbooks or the internet often use
  them together with records, and today they would get confusing syntax errors.

Section 16 keeps what the original plan said about sealed types.

**D7 One pattern model** for `switch` and `instanceof`: `ASTPattern` = type pattern | record pattern. There is one
pattern compiler (`compilePatternTest`), one exhaustiveness module (`Exhaustiveness.ts`, pure functions) and one
dominance function.

**D8 `instanceof` becomes an AST node of its own** (`ASTInstanceofNode`: term, type, optional pattern). Its right
side is parsed with `parseType`/`parsePattern`, which fixes bug 8.12 on the way.

**D9 Component values in record patterns.** For an implicit accessor the pattern reads the field directly: records
are final, so nobody can override the accessor, and the read is synchronous and needs no step. For an explicitly
declared accessor the pattern calls the accessor (Java calling convention), as JLS §14.30.2 demands.

**D10 `MatchException`.** A switch which is exhaustive without `default` throws `MatchException` if no label matches
(JLS §14.11.3, §15.28.2). This happens when a nested record pattern meets a `null` component:
`case Line(Point(var x1, var y1), Point p2)` makes a switch over `Line` exhaustive, but doesn't match
`new Line(null, p)` (such values are the "remainder" of JLS §14.11.1.1). It also replaces the silent `undefined` of
today's enum switch expressions.

---

## 3. Phase 0: prerequisites

**0.1 Top-level type declarations in main program files.** Add `Parser.isTypeDeclarationAhead()`. It skips modifiers
(`public`, `protected`, `private`, `abstract`, `final`, `static`, `sealed` and `non-sealed` (0.5), annotations) and
returns true if `class`, `interface`, `enum` or a record header (1.2) follows.

- Use it in `Parser.parse` *before* the branch for visibility modifiers, so that `public static void main(...)` stays
  a method and `final int x = 1;` stays a variable declaration.
- Use it in the loop condition of `parseMainProgramFragment`
  ([Parser.ts:252](../../src/compiler/java/parser/Parser.ts#L252)), so the main program stops before
  `final class`, `record` and `sealed interface` (0.5).
- `parseClassOrInterfaceOrEnum` ([Parser.ts:269](../../src/compiler/java/parser/Parser.ts#L269)) has to accept a
  record header after the modifiers (today `expect(Parser.classOrInterfaceOrEnum)`).
- `static` on a top-level type: Java forbids it. Report a clear error (`staticTopLevelType`) instead of today's
  syntax errors.
- Tests (in `ClassBasicsTest.java`): top-level `final class`, `public final class`, `abstract class`, followed and
  preceded by statements; `final int x = 3;` and `public static void main(String[] args)` keep working.

**0.2 `java.lang.MatchException`** extends `RuntimeException` (constructor `(String message, Throwable cause)`).
Register it in `SystemModule` next to `RuntimeExceptionClass`, add `SystemClassKeys.MatchException`, a JRC comment
and a helper for generated code (`Helpers.throwMatchException`, like `throwArithmeticException`).

**0.3 `Object.hashCode()` (bug 8.29): done 2026-12-23** together with bug 2.1. `ObjectClass` declares
`public int hashCode()` (Java calling convention, `_mj$hashCode$int$`), which returns `identityHashCode(o)`: a hidden
field `__identityHash` assigned lazily from an LCG (no `WeakMap`). String, the wrappers and BigInteger compute Java's
values. `Record.hashCode()` is an ordinary override as in Java.

**0.4 (optional) `java.util.Objects`:** `equals`, `hash(Object...)`, `hashCode`, `toString(Object)`,
`toString(Object, String)`, `requireNonNull(T)`, `requireNonNull(T, String)`, `isNull`, `nonNull`. Compact
constructors typically use `Objects.requireNonNull`, and hand-written record `equals`/`hashCode` use
`Objects.equals`/`Objects.hash`.

**0.5 `sealed`, `non-sealed` and `permits`: one clear error** (D6). Without this, `sealed interface Shape permits
Circle, Square {}` gives several syntax errors, and in a main program `non-sealed class Square ...` starts with the
expression `non - sealed`.

- `parseModifiers` ([Parser.ts:586](../../src/compiler/java/parser/Parser.ts#L586)) and `isTypeDeclarationAhead`
  (0.1) take the identifier `sealed`, and the identifiers `non`, `sealed` with a `-` between them and no whitespace
  (compare the ranges), as modifiers only if a type declaration follows: further modifiers, `class`, `interface`,
  `enum`, `abstract`, `@`, or a record header. Otherwise they are identifiers (a field of type `sealed` in a class
  body; `sealed = 4;` in the main program; `parseModifiers` isn't called for statements).
- `parseModifiers` reports `sealedTypesNotSupported` at the modifier's range and goes on as if it weren't there.
- `permits` in a class or interface header (the header loop of `parseClassDeclaration`,
  `while comesToken([extends, implements])`, and after `extends` in `parseInterfaceDeclaration`): report
  `sealedTypesNotSupported` at `permits`, then parse the list of types (`parseType`, separated by commas) and drop
  it.
- The declarations then compile as if the modifiers and the clause weren't there. A switch over the "sealed" type
  without `default` additionally gets `switchNotExhaustive`; that's acceptable.
- Tests (in `ClassBasicsTest.java`): `sealed interface Shape permits Circle, Square {}` with
  `final class Circle implements Shape {}` and `non-sealed class Square implements Shape {}`, once at the top level of
  a main program file and once nested in a class: only `sealedTypesNotSupported` errors (three). Unchanged:
  `int sealed = 2, permits = 3, non = 5; println(non-sealed);` prints `3`, and `sealed = 4;` is an assignment.

---

## 4. Phase 1: records, parser and AST

### 1.1 AST ([AST.ts](../../src/compiler/java/parser/AST.ts))

```ts
export interface ASTClassDefinitionNode {
    // ...
    /** record Point(int x, int y) {...} */
    isRecord?: boolean;
    /** components in declaration order: type (shared with the compact constructor's parameters), identifier, isEllipsis */
    recordComponents?: ASTParameterNode[];
}

export interface ASTMethodDeclarationNode {
    // ...
    /** compact canonical constructor of a record, e.g. Point { if (x < 0) throw ...; }; its parameters are copies of the components */
    isCompactConstructor?: boolean;
}
```

### 1.2 Recognizing a record declaration

`isRecordDeclarationAhead()` (TokenIterator):
`tt == identifier && value == "record" && lookahead(1).tt == identifier && lookahead(2).tt ∈ {leftBracket, lower}`.
Since Java 16 `record` is no valid type name, so `record foo(...)` is never a method returning a type `record`.

Places where type declarations may start:

- `Parser.parse` and `parseMainProgramFragment` (via `isTypeDeclarationAhead`, 0.1);
- `parseClassBody`, the body loops of `parseEnumDeclaration` and `parseInterfaceDeclaration`: in
  `case TokenType.identifier:` check for a record header before `parseFieldOrMethodDeclaration`;
- inside method bodies and blocks (`StatementParser.parseStatementOrExpression`): error `localRecordNotSupported`.
  Skip to the matching `}` so that the rest of the method parses. Local records follow once local classes (bug 8.9)
  exist.

Member records are implicitly static (JLS §8.10). Extend the rule in `parseClassOrInterfaceOrEnum`
([Parser.ts:276-281](../../src/compiler/java/parser/Parser.ts#L276-L281)) from interfaces and enums to records.
Inside interfaces they are also public, as now.

### 1.3 `parseRecordDeclaration(modifiers, identifier, parent, documentation)`

- `buildClassNode(...)`, `isRecord = true`, `isFinal = true`. An explicit `final` is redundant but allowed. Error
  for `abstract` (`recordCantBeAbstract`). `sealed`/`non-sealed` already got `sealedTypesNotSupported` (0.5).
- Type parameters: `parseGenericParameterDefinition()` (`record Pair<A, B>(A first, B second)`).
- Components: `(` [component {`,` component}] `)`; component = [annotations, collected and ignored] type [`...`]
  identifier.
  - Like `parseParameter` with `parseType(false)`, without the `String` → `string` replacement. MemberBuilder gives
    the component *field* the type `string` (2.3).
  - The parameter nodes get `trackMissingReadAccess = false`.
  - Errors: varargs not on the last component (`recordVarargsNotLast`), duplicate component names
    (`duplicateRecordComponent`), the names `clone`, `finalize`, `getClass`, `hashCode`, `notify`, `notifyAll`,
    `toString`, `wait` (`recordComponentNameNotAllowed`, JLS §8.10.1), `final` before a component (not allowed in
    Java).
- `extends Type`: error `recordCantExtend` (parse the type and skip it). `implements` as for classes.
- Body: `parseClassBody`, with checks while `currentClassOrInterface.isRecord`:
  - instance field declarations: error `recordCantHaveInstanceFields` (static fields are fine);
  - instance initializer blocks: error `recordCantHaveInstanceInitializer` (static initializers are fine);
  - compact constructor: in `parseFieldOrMethodDeclarationIntern`
    ([Parser.ts:434](../../src/compiler/java/parser/Parser.ts#L434)), the record's identifier followed by `{` →
    `parseCompactConstructor`. It builds a method node with `isConstructor`, `isCompactConstructor` and one
    synthesized `ASTParameterNode` per component: same identifier and identifierRange, the *same* type node object
    (TypeNodeResolver resolves it once, every holder sees `resolvedType`), `isEllipsis` copied,
    `trackMissingReadAccess = false`. The body is parsed by `parseStatementOrExpression`. A second compact
    constructor is reported by MemberBuilder's duplicate signature check.
  - Methods and other constructors need no change: explicit accessors and an explicit canonical constructor are
    recognized in MemberBuilder (2.3).
- Generic parameters of an enclosing generic class aren't visible inside a nested record (static context, as for
  static nested classes).

---

## 5. Phase 2: records, types and TypeResolver

### 2.1 Types

- `JavaClass` ([JavaClass.ts](../../src/compiler/java/types/JavaClass.ts)): `isRecord = false`.
- `IJavaClass.getRecordComponents(): JavaField[]` = `getFields().filter(f => f.isRecordComponent)`.
  `ParameterizedClassType.getFields()` substitutes the fields and keeps their order, so the component types of
  `Pair<String, Integer>` come out right.
- `JavaField`: `isRecordComponent?: boolean`, `recordAccessor?: JavaMethod` (used by the pattern compiler and
  rename).
- `JavaMethod`: `isCompactConstructor?`, `isCanonicalConstructor?`, `isImplicit?` (implicit accessor or implicit
  canonical constructor: no AST node, code by MemberCodeGenerator), `recordComponent?: JavaField` (implicit
  accessors).
- `JavaClass.getDeclaration()` ([JavaClass.ts:249](../../src/compiler/java/types/JavaClass.ts#L249)): for records
  `public record Point(int x, int y) implements Comparable<Point>`, without `extends Record`.
  `getCompletionItemDetail()`: `JCM.record()`.

### 2.2 DeclarationCollector and HeaderResolver

- `DeclarationCollector.createTypes`: `resolvedType.isRecord = klassNode.isRecord; resolvedType.isFinal = true`.
- `HeaderResolver.resolveClassExtendsImplements`
  ([HeaderResolver.ts:115](../../src/compiler/java/TypeResolver/HeaderResolver.ts#L115)): for records
  `klass.setExtends(<Record>)`. Get `Record` from the library type store by its runtime key
  (`SystemClassKeys.Record`), not by name resolution, so that a user class named `Record` doesn't interfere. Don't
  add `Record` to `NotShadowableTypeNames`: existing student programs may well have a class `Record`, e.g. for
  database rows.
- Component type nodes are ordinary type nodes collected by `parseType`. Their `parentTypeScope` is the record node,
  so the record's type parameters are visible. Nothing to do in TypeNodeResolver.

### 2.3 MemberBuilder ([MemberBuilder.ts](../../src/compiler/java/TypeResolver/MemberBuilder.ts))

The order in `run` matters:

1. `buildMethods` stays unchanged, apart from copying `methodNode.isCompactConstructor` to the method.
2. `buildRuntimeClassesAndTheirFields`: for records, *before* the fields of the body, one `JavaField` per component:
   private, final, `isRecordComponent`, `classEnum = javaClass`, identifierRange = the component's. Its type is the
   component type, except `String` → `string` (as for all String fields) and varargs → array type. The duplicate
   checks with the body's static fields share `fieldIdentifiers`/`staticFieldIdentifiers`. Register the field's
   usage position at the component: the field "is" the component for hover, references and rename.
3. New `buildRecordMembers(declarations)`, before `buildStandardConstructors`:
   - **Canonical constructor.** The compact constructor is canonical by definition. Otherwise look for the
     constructor whose parameter types are the same types as the components' (`TypeRelations.isSameType`; a varargs
     component needs a varargs parameter). Mark it `isCanonicalConstructor`.
     - Errors for an explicit canonical constructor: parameter names differ from the component names
       (`recordCanonicalConstructorParameterNames`, JLS §8.10.4.1); less accessible than the record
       (`recordCanonicalConstructorVisibility`). Simplification: error only if the constructor is private and the
       record isn't.
     - If there is none, create the implicit one: `JavaMethod` with the record's identifier and identifierRange, the
       record's visibility, one `JavaParameter` per component (type as written, so `String` stays `String`; varargs
       as ellipsis), `isConstructor`, `isCanonicalConstructor`, `isImplicit`, `returnParameterType = klass`.
   - **Accessors.** For each component, an own method with the component's name and no parameters is the explicit
     accessor. Errors: not public (`recordAccessorMustBePublic`), static, return type not the same as the component
     type (`recordAccessorReturnType`), type parameters. Without one, create the implicit accessor: public,
     identifierRange = the component's, return type = component type (`String` stays `String`),
     `recordComponent = field`, `isImplicit`. In both cases set `field.recordAccessor`.
   - Records always have a constructor now, so `buildStandardConstructors` (which only handles classes without
     constructors) skips them without further changes.
4. `addJsonMethods`: `extendsLibraryClass`/`extendsUserDefinedClass`
   ([MemberBuilder.ts:378](../../src/compiler/java/TypeResolver/MemberBuilder.ts#L378)) treat `Record` like
   `Object`, so records get `toJson`/`fromJson`.

### 2.4 InheritanceChecker

Nothing special. The implicit accessors are in `klass.methods` before it runs, so they implement interface methods
(`interface Named { String name(); }` with `record Person(String name) implements Named`) and get their runtime
names. Explicit `toString`/`equals`/`hashCode` override those of `Record`. Make sure `@Override` on an explicit
accessor is accepted (JLS §9.6.4.4) if an `@Override` check exists.

---

## 6. Phase 3: records, code generation and `java.lang.Record`

### 3.1 Runtime class `RecordClass`

New file `runtime/system/javalang/RecordClass.ts`, registered in `SystemModule`, `SystemClassKeys.Record =
"java.lang.Record"`, JRC comments in de/en:

```ts
static __javaDeclarations: LibraryDeclarations = [
    { type: "declaration", signature: "abstract class Record extends Object", comment: JRC.recordClassComment },
    { type: "method", signature: "protected Record()", native: RecordClass.prototype._constructor },
    { type: "method", signature: "public String toString()", java: RecordClass.prototype._mj$toString$String$, comment: JRC.recordToStringComment },
    { type: "method", signature: "public boolean equals(Object other)", java: RecordClass.prototype._mj$equals$boolean$Object, comment: JRC.recordEqualsComment },
    { type: "method", signature: "public int hashCode()", java: RecordClass.prototype._mj$hashCode$int$, comment: JRC.recordHashCodeComment },
];
```

The components come from `(this.getType() as JavaClass).getRecordComponents()`. Cache them per runtime class as
`{ internalName, type }[]`.

- **`toString`**: `Point[x=1, y=2.5]`. `asyncLoop` over the components:
  - `double`/`float` with `doubleToString`/`floatToString` (`JavaNumberToString.ts`), `char` as is, other primitive
    types with `"" + v`;
  - `string` fields as is, `null` → `"null"`;
  - references with `javaToString` (may run a user-defined `toString`). Arrays come out like `Arrays.toString`, not
    Java's `[I@1b6d3586` (deviation, as in bug 8.14).
- **`equals`**: false unless the runtime class is the same (`other?.constructor === this.constructor`). Then per
  component, stopping at the first difference:
  - `float`/`double` with `Object.is` (Java compares with `Double.compare`: `NaN` equals `NaN`, `0.0` doesn't equal
    `-0.0`);
  - other primitive types and `string` with `===`;
  - arrays by identity;
  - other references with `javaEquals` (null-safe; may call a user-defined `equals`).
- **`hashCode`**: `h = 31 * h + componentHash | 0`. Component hashes:
  - `int`/`short`/`byte` → the value, `char` → its char code, `boolean` → 1231/1237;
  - `long`/`double` → as `Long.hashCode`/`Double.hashCode` (already implemented in the wrappers, bugs 8.23/8.24);
  - `string` → `String.hashCode`, `null` → 0;
  - references → their `hashCode()` (Java calling convention, `asyncLoop`; with 0.3 every object has one).
- **No `__internalHashCode()` override:** `HashMap`/`HashSet` use `hashCode()` and `equals()` above (D5). Don't override
  `__internalHashCode` in `RecordClass`: `hasUserDefinedHash` only treats a class as hash-by-user-code while it
  inherits Object's `__internalHashCode`.
- **`_debugOutput()`** (synchronous, no Java code runs): `Point[x=1, y=2.5]`. Nested records recursively, other
  objects via `ValueRenderer`, cut at a maximum length. Used by the debugger (phase 8).

### 3.2 Implicit members (MemberCodeGenerator)

New `compileImplicitRecordMembers(klass)`, called in `CodeGenerator.compileInstancePart`
([CodeGenerator.ts:136](../../src/compiler/java/codegenerator/CodeGenerator.ts#L136)) next to
`compileStandardConstructors`.

- **Implicit canonical constructor**, modelled on `compileStandardConstructor`: a symbol table with the parameters.
  The code is the implicit `super()` call (constructor of `Record`), `instanceInitializerCall` (empty, records have no
  instance initializers), then `this.<field> = <parameter>` for each component, then `STEP, returnOp(THIS)`. All
  assignments are in one step with the record header's range. Then `installJavaStubs`.
- **Implicit accessor**: a program whose frame holds only `this`, code
  `[returnOp(<compileCast(term(THIS.<field>, field.type), accessor.returnParameterType, "implicit")>)]` with the
  component's range, then `installJavaStubs`. It is a leaf (no calls, no loops), so at full speed step fusion runs
  it without a frame (`StepFuser.buildLeaf`).
- Conversions between the `string` field and the `String` parameter/return type always go through `compileCast`
  (`BinopCastCodeGenerator.conversion`), never hand-written code. Use the markers (`THIS`,
  `Helpers.elementRelativeToStackbase`), never literal `this`/`__s[__sb + 1]` (step fusion rules).

### 3.3 Compact constructor

In `compileMethodBody` ([MemberCodeGenerator.ts:277](../../src/compiler/java/codegenerator/MemberCodeGenerator.ts#L277)):
after the body, if `method.isCompactConstructor` and the end is reachable, add the field assignments from the
parameters (which the body may have reassigned, e.g. `name = name.trim();`), then the usual epilogue `return this`.

Errors:

- assigning a component field in a compact constructor (`recordCompactConstructorAssignsField`):
  `TermCodeGenerator.isAssignable` returns false if `methodContext.isCompactConstructor`, with a specific message;
- `return` in a compact constructor (`recordCompactConstructorReturn`, JLS §8.10.4.2). Explicit canonical
  constructors may contain `return`.

### 3.4 Constructor rules

In `constructorPrologue` ([MemberCodeGenerator.ts:306](../../src/compiler/java/codegenerator/MemberCodeGenerator.ts#L306)),
using `explicitConstructorCall(body)`:

- a canonical constructor (explicit or compact) with `this(...)` or `super(...)`:
  `recordCanonicalConstructorCallsConstructor`;
- a non-canonical constructor whose first statement isn't `this(...)`: `recordConstructorMustCallThis`
  (JLS §8.10.4.2);
- `super(...)` in any record constructor: error.

### 3.5 (optional) Definite assignment in explicit canonical constructors

JLS §8.10.4.1 requires every component field to be definitely assigned at the end of an explicit canonical
constructor. Track the component fields in the `FlowAnalyzer` of canonical constructors: declare them unassigned at
the start, call `onWrite` on assignments to `this.x` (or `x` resolving to the field), check them at the end. Error
`recordFieldNotInitialized`. Without this check, a forgotten assignment silently leaves `0`/`null`.

---

## 7. Phase 4: patterns, AST and parser

### 4.1 AST

```ts
export type ASTPattern = ASTTypePatternNode | ASTRecordPatternNode;

/** case Circle c, o instanceof final String s, var x (only inside record patterns) */
export interface ASTTypePatternNode extends ASTNode {
    kind: TokenType.typePattern;
    type: ASTTypeNode;
    identifier: string;
    identifierRange: IRange;
    isFinal: boolean;
}

/** case Point(int x, var y), case Line(Point(var x1, var y1), Point p2), case Box<String>(var s) */
export interface ASTRecordPatternNode extends ASTNode {
    kind: TokenType.recordPattern;
    type: ASTTypeNode;
    components: ASTPattern[];
}

export interface ASTCaseNode { /* ... */ pattern?: ASTPattern; }      // replaces ASTCasePattern

/** term instanceof Type, term instanceof Type identifier, term instanceof RecordPattern */
export interface ASTInstanceofNode extends ASTTermNode {
    kind: TokenType.keywordInstanceof;
    term: ASTTermNode;
    operatorRange: IRange;
    type: ASTTypeNode;
    pattern?: ASTPattern;
}
```

New `TokenType`s in the AST node part of the enum: `typePattern`, `recordPattern`. `keywordInstanceof` serves as the
kind of the instanceof node. Its `instanceofVariables`/`negatedInstanceofVariables` work as for today's binary node:
they are lists already, and a record pattern contributes several variables.

### 4.2 Parser

- `parsePattern(nested: boolean)`: [`final`] type, then `(` → record pattern (components:
  `parsePattern(true)`, separated by commas, up to `)`), otherwise an identifier → type pattern. `var` is only
  allowed nested; the top-level error `varNotAllowedInPattern` exists.
- `isCasePatternAhead` ([StatementParser.ts:619](../../src/compiler/java/parser/StatementParser.ts#L619)): also true
  for a (qualified, possibly generic) type followed by `(`. A case constant can't be a method call, so
  `case Foo(...)` is always a record pattern.
- `parseSwitchLabel` ([StatementParser.ts:575-585](../../src/compiler/java/parser/StatementParser.ts#L575-L585)):
  `caseNode.pattern = this.parsePattern(false)`, guard as now.
- `instanceof` (`TermParser.parseBinary`, [TermParser.ts:157-170](../../src/compiler/java/parser/TermParser.ts#L157-L170)):
  parse the right side with `parseType(false)` instead of `parsePraefixSuffix()`. If `(` follows, it's a record
  pattern with this type; otherwise an optional identifier makes it a type pattern. Build an `ASTInstanceofNode`
  (`ASTNodeFactory.buildInstanceofNode`). `parseType` handles `ArrayList<?>`, arrays and qualified names, which fixes
  bug 8.12. Also allow `o instanceof final String s`. Check that `o instanceof String && b` and
  `o instanceof Integer i ? 1 : 2` still parse.
- Unnamed patterns `_` (Java 22) aren't part of Java 21, but are cheap to add later: a component pattern `_` matches
  everything and declares no variable.

---

## 8. Phase 5: patterns, code generation

### 5.1 New class `PatternCodeGenerator`

The inheritance chain becomes BinopCast → Term → **Pattern** → Statement → Member → InnerClass → CodeGenerator
(update the class comment of CodeGenerator and CLAUDE.md). `hiddenLocalVariable`
([StatementCodeGenerator.ts:103](../../src/compiler/java/codegenerator/StatementCodeGenerator.ts#L103)) moves here.
`compileInstanceOf` moves here from BinopCastCodeGenerator; `TermCodeGenerator.compileTerm` dispatches
`ASTInstanceofNode` to an abstract method (like `compileSwitchExpression`).

```ts
/**
 * Code that tests whether the value in input matches pattern and jumps to fail if it doesn't. Declares the pattern's
 * variables on the current stack frame and assigns them.
 * @param input stable javascript expression holding the value (hidden local variable or variable slot)
 * @param inputType static type of the value
 * @param isTopLevel pattern of a case label or of instanceof: null never matches (switch has tested null before);
 *        nested unconditional type patterns match null (JLS 14.30.2)
 */
compilePatternTest(pattern: ASTPattern, input: string, inputType: JavaType, fail: Label, isTopLevel: boolean):
    { code: Code, variables: JavaLocalVariable[] } | undefined
```

### 5.2 Rules

- **Type pattern T.**
  - T unconditional for `inputType` (erasure of `inputType` is a subtype of T's erasure, JLS §14.30.3): no test,
    `v = input`.
  - Otherwise `if((v = objectIfInstanceof(input, "key")) === null) jump fail`, as now.
  - A primitive T fits only a component of exactly that type (Java 21); otherwise `patternTypeNotCompatible`.
  - `var` takes the type `inputType`.
- **Record pattern R(p1, …, pn).**
  - Errors: R isn't a record (`recordPatternNeedsRecord`); R isn't castable from `inputType`
    (`patternTypeNotCompatible`); n isn't the number of components (`recordPatternWrongComponentCount`).
  - Test: `if((tmp = objectIfInstanceof(input, "R")) === null) jump fail`. A record pattern never matches `null`.
    `tmp` is a hidden local variable.
  - Component types: `getRecordComponents()` of the parameterized record type. For a generic record with a raw
    pattern type (`case Box(var v)`), take the parameterization from `inputType` if its declaration is R; otherwise
    use the raw type (erased component types). This simplifies JLS §18.5.5.
  - Component values: implicit accessor → `tmp.<field internal name>`, converted with `compileCast` (`string` →
    `String`). Explicit accessor → method call: compile `SyntheticNodes.methodCall(name, <synthetic node for tmp>,
    [], range)` with `compileTerm`. Its `pre` code may contain steps and `CALL_STEP`; `javaCall` takes care of that.
    Store the value in the slot of the component pattern's variable (type pattern) or in a further hidden local
    variable (nested record pattern), then recurse.
- **Variables.** One `JavaLocalVariable` per type pattern, added to the current stack frame (`addSymbol(...,
  "localVariable")`), `registerUsagePosition`. In the console of a paused program they are declarations, which aren't
  possible there (`noVariableDeclarationWhileProgramIsRunning`, as now).
- **Fast path (optional).** If no explicit accessor is involved, the whole test is a single JavaScript boolean
  expression, e.g. `(t = oii(x, "R")) !== null && ((v1 = t.$f_x), true) && ...`. Then `instanceof` stays a pure
  `Expr` without steps.

### 5.3 instanceof

- The left side has to be of reference type (`leftSideOfInstanceofError`), the right side a reference type
  (`rightSideOfInstanceofError`).
- Generic types: Java requires a reifiable type or a cast that isn't unchecked. Simplification: allow type arguments
  that are all `?`, and any type when the left type is a subtype (the pattern is unconditional then); otherwise
  error `instanceofTypeNotReifiable`.
- The pattern variables go to `ast.instanceofVariables` as now. Without pattern or on the fast path the result is
  an `Expr` value. On the general path it is
  `{ pre: [store left side in hidden variable, ...test, push true, jump end, fail:, push false, end:], value: __s.pop() }`,
  like the lazy `&&` in `compileConditional`.

### 5.4 switch

In `compileSwitch` ([StatementCodeGenerator.ts:1089-1149](../../src/compiler/java/codegenerator/StatementCodeGenerator.ts#L1089-L1149)),
`compilePatternTest(caseNode.pattern, sel, selectorType, nextTest, true)` replaces the code that is specific to
type patterns. Guards stay as they are. `patternVariables[index]` becomes a list, and the body's symbol table gets
all of them. Exhaustiveness and dominance: phase 6.

---

## 9. Phase 6: exhaustiveness and dominance

### 6.1 Module `codegenerator/Exhaustiveness.ts`

Pure functions, so they can be read and tested in isolation. Input: the selector type and the unguarded case
labels, converted to simplified patterns. The converter knows the type of each position (selector type, substituted
component types), so it decides which type patterns are unconditional (5.2) and turns them into `any`:

```ts
type P =
    | { kind: "any" }                                                // unconditional type pattern, var
    | { kind: "type", type: NonPrimitiveType }                       // type pattern that isn't unconditional
    | { kind: "record", record: IJavaClass, components: P[] }        // record pattern
    | { kind: "enum", enumType: JavaEnum, ordinal: number };         // enum constant label

/** Does every value of selectorType except null match at least one of the labels? */
export function checkExhaustiveness(labels: P[], selectorType: JavaType):
    { exhaustive: boolean, missingEnumConstants?: string[] }
```

Labels with a guard don't count, unless the guard is the constant `true` (JLS §14.11.1). `case null` doesn't count.
With `default` the switch is exhaustive anyway, and `checkExhaustiveness` isn't called.

Rule (without sealed types):

- A pattern p is **total** for a type t if p is `any`, or p is a record pattern of R, the erasure of t is R (for a type
  variable: the erasure of its bound), and every component pattern is total for the corresponding component type of
  t (substituted, e.g. `Box<String>`).
- The labels are exhaustive for the selector type T if one of them is total for T, or T is an enum and every constant
  has a label. Otherwise `missingEnumConstants` lists the constants without label (for enums).

Why this gives the same result as javac's pattern matrix algorithm (16.6) for programs without sealed types: that
algorithm only gains something by splitting a type into several parts. Without sealed types only an enum selector
splits into several parts (Java 21 has no constant patterns, so enum constants occur only as top-level labels). A
record splits into exactly one part, its components, so the record patterns cover a record type only if one of them
covers every component. Type patterns that aren't unconditional (kind `type`) never help without sealed types; they
are kept in `P` for 16.6.

Remainder: a total record pattern doesn't match a `null` component where a nested record pattern stands
(`case Line(Point(var x1, var y1), var b)` and `new Line(null, p)`). The switch is still exhaustive; at runtime it
throws `MatchException` (D10, 6.2).

### 6.2 Integration in `compileSwitch`

- `exhaustive = defaultIndex >= 0 || checkExhaustiveness(labels, selectorType).exhaustive`. This replaces the enum
  count ([StatementCodeGenerator.ts:1175](../../src/compiler/java/codegenerator/StatementCodeGenerator.ts#L1175)) and
  the `isTotal` logic: enum constants become labels of kind `enum`.
- Errors: keep `switchNotExhaustive`, add the variant `switchNotExhaustiveMissing(constants)` for enums ("e.g.
  `case BLUE` is missing").
- No-match code: if the switch is exhaustive without `default` (switch expressions and enhanced switch statements),
  `noMatchLabel` leads to `Helpers.throwMatchException(...)`. Classic switch statements keep jumping to the end.
  The flow analysis stays as it is.

### 6.3 Dominance (JLS §14.11.1)

`dominates(p, q)`:

- type pattern p dominates type pattern q if the erasure of q's type is a subtype of p's;
- type pattern p dominates record pattern q if q's record is a subtype of p's type;
- record pattern p dominates record pattern q if both have the same record and every component of p dominates
  q's component (`any`/`var`/unconditional components dominate everything);
- a record pattern never dominates a type pattern.

Only unguarded labels dominate (a guard that is the constant `true` counts as unguarded).
`dominatingPatterns: { type, line }[]` becomes a list of earlier unguarded patterns. The checks for constant labels
after type patterns and for patterns after `default` stay as they are.

### 6.4 (optional) Qualified enum constants as case labels

Java 21 allows qualified enum constants when the selector isn't the enum type, e.g. `case Color.RED ->` in a switch
over `Object` (with `default`). `compileCaseConstants` only handles enum constants if the selector is the enum
itself. This only needs `P.kind == "enum"` labels and an identity test (`sel === <constant>`). It matters most with
sealed types (`case Coin.HEADS ->` in a switch over a sealed interface that `Coin` implements), so it can wait for
section 16.

---

## 10. Phase 7: editor

**7.1 Highlighting** ([JavaLanguage.ts:173](../../src/compiler/java/JavaLanguage.ts#L173)): add `record`, `yield` and
`when` to `keywords` (monaco's own Java grammar does the same; a variable named `record` is then colored as keyword,
which is acceptable). `sealed`, `permits` and `non-sealed` follow with sealed types (16.7).

**7.2 Formatter**: no space between the record name and `(` of the component list (check the `leftBracket` rule).
Test in `FormatterTest.test.ts`.

**7.3 Completion**:

- `CursorContextAnalyzer`:
  - `blockKind`: `)` `{` where the token before the matching `(` is an identifier (or the `>` of type parameters)
    preceded by the identifier `record` → `"class"`. The compact constructor `Name {` in a record body →
    `"method"`.
  - `classHeaderContext`/`isClassHeaderEnd`: record headers (`record Name<T>(...) implements ...`; inside the
    component list types are expected, after `)` the keyword `implements`).
- `JavaCompletionService`: keyword item `implements` after a record header; the modifier `final` in class bodies and
  at the start of type declarations in the main program.
- `StatementSnippets` ([StatementSnippets.ts:166-187](../../src/compiler/java/monacoproviders/completion/StatementSnippets.ts#L166-L187)):
  `record ${1:Name}(${2:int x}) {\n\t$0\n}`, `final class`; nested `record` in class bodies.
- `ClassBodyGenerators`: no getter, setter or constructor items in records (components already have accessors and
  the canonical constructor); offer a compact constructor item `Name {\n\t$0\n}` instead.
- Tests in `JavaCompletionItemProvider.test.ts` (record header, compact constructor body, snippets).

**7.4 Hover, signature help, inlay hints**: `getDeclaration()` of records (2.1). Documentation of implicit members:
`JCM.recordAccessorDocumentation(component)` ("returns the value of the record component x") and
`JCM.recordCanonicalConstructorDocumentation`. Signature help and parameter name inlay hints for `new Point(1, 2)`
work through the canonical constructor's parameters.

**7.5 Definition, references, rename**:

- The field, the implicit accessor and the implicit constructor's parameters share the component's identifierRange,
  so "go to definition" of `p.x()` and of `x` in the compact constructor lands on the component.
- Renaming a component (JavaRenameProvider) has to rename the component, accessor calls `p.x()`, an explicit
  accessor declaration, accesses to the field, `x` in the compact constructor and the canonical constructor's
  parameters. Link the symbols (`JavaField.recordAccessor`, the parameters) and collect the usages of all of them;
  deduplicate the edits at the component's position.

**7.6 Outline** (`src/tools/outline/JavaOutlineBuilder.ts`, branch `outline`): kind `record` with its own icon,
components as children (properties), explicit members as for classes. Implicit members aren't in the AST, so there
is nothing to filter. Test in `Outline.test.ts`.

**7.7 Quickfix** (`monacoproviders/quickfix`, model `ReplaceTokenQuickfix`): `switchNotExhaustiveMissing` → "add
missing cases" with labels for the missing enum constants (`case BLUE -> ...`); `switchNotExhaustive` → "add
`default`".

---

## 11. Phase 8: debugger, visual debugger, console, class diagram, JSON

**8.1 Symbolic debugger**: `DebuggerSymbolEntry.renderObject` already uses `_debugOutput()`, so records get the
caption `Point[x=1, y=2]`. Their children are the component fields (`RecordClass` has no fields of its own). Editing
values: treat component fields like other final fields.

**8.2 ValueRenderer** ([ValueRenderer.ts:76](../../src/compiler/common/debugger/ValueRenderer.ts#L76)): use
`_debugOutput()` if present, so arrays and lists of records render as `[Point[x=1, y=2], ...]`.

**8.3 Stepping**: stepping into `new Point(1, 2)` shows the record header (range of the implicit canonical
constructor), stepping into an implicit accessor shows the component. That's acceptable. The alternative is to treat
implicit programs like library code (`Program.isLibraryCode`) so single steps skip them; decide after a GUI test.

**8.4 Visual debugger** (`JavaDataFetcher`, object graph): records are objects with fields, nothing has to change.
Check that the object captions use `toString`/`_debugOutput`. `PropertyDirections` matches the component names
(`left`, `right`, `next`), so trees built from records (`record Node(int value, Node left, Node right)`) are laid
out as trees. Optionally show "record" in the header of the object box.

**8.5 Console (JavaRepl)**: `new Point(1, 2)` shows `Point[x=1, y=2]` (test in `JavaRepl.test.ts`). Record
declarations in the console aren't possible, like classes. Record patterns in console statements of a paused program
declare variables, which isn't possible there (as for type patterns now).

**8.6 Class diagram** ([JavaClassDiagramProvider.ts:91-143](../../src/compiler/java/classdiagram/JavaClassDiagramProvider.ts#L91-L143)):

- stereotype `record`; fields = components;
- hide implicit accessors and the implicit canonical constructor (`isImplicit`), like `toJson`/`fromJson` now;
- never draw an inheritance arrow to `Record` (like `Object`).

Test in `JavaClassDiagramProvider.test.ts`.

**8.7 JSON**: `toJson`/`fromJson` for records (2.3, step 4). `JsonTool.fromJson` creates objects without calling a
constructor, so compact constructor validations don't run (deviation, document it).

**8.8 JUnit**: `assertEquals(expectedRecord, actualRecord)` uses `equals`. Add a test in
`JUnitTestFramework.test.ts` or a Java test block.

---

## 12. Phase 9: tests and documentation

Java test files (`/**::` blocks, see CLAUDE.md). Each block runs with fine and with fused steps, and the harness
checks `CALL_STEP` after calls and the operand stack at each return. This covers explicit accessor calls in
patterns automatically.

- **`src/test/java/RecordTest.java`**:
  - canonical constructor, accessors;
  - `toString` with `double`/`float`/`char`/`String`/`null`/nested record/array components;
  - `equals`/`hashCode`, also with `NaN` and `-0.0`; `HashSet`/`HashMap` with record keys;
  - generic records, varargs component, static fields and methods, nested records (implicitly static);
  - records implementing interfaces and `Comparable`;
  - explicit accessor, explicit canonical constructor, compact constructor that validates (throws
    `IllegalArgumentException`) and normalizes (reassigns a parameter), non-canonical constructor delegating with
    `this(...)`, explicit `toString`/`equals`;
  - records in the main program before and after statements; `record` still usable as variable name;
    `toJson`/`fromJson`.

  Errors: instance field, instance initializer, `extends`, `abstract`, field assignment and `return` in the compact
  constructor, accessor not public, wrong accessor return type, non-canonical constructor without `this(...)`,
  forbidden component names, `new Point(1)`, `p.x = 3`, varargs not last, local record.
- **`sealedTypesNotSupported`**: the blocks of 0.5 in `ClassBasicsTest.java`.
- **`src/test/java/RecordPatternTest.java`** (or new blocks in `SwitchRulesAndPatternsTest.java`):
  - `instanceof` with record patterns, also negated (`if (!(o instanceof Point(var x, var y))) return;`) and in
    `&&` chains; nested patterns, `var`, generic records; `null` never matches;
  - an explicit accessor is called (side-effect counter);
  - switch with record patterns and guards;
  - exhaustive without `default` (statement and expression): a total record pattern over its record type, nested
    record patterns whose components are total, a generic record (`Box<String>`), an enum switch expression;
  - `MatchException`: `case Line(Point(var x1, var y1), var b)` in a switch over `Line` with `new Line(null, p)`;
  - `instanceof ArrayList<?>` (bug 8.12).

  Errors: not exhaustive (a record pattern with a component that isn't total, e.g. `case Pair(String s, var b)` over
  `record Pair(Object a, Object b)`; a switch over an interface whose implementations all have a label; a missing enum
  constant named in the message), dominated record pattern, wrong number of components, record pattern on a
  non-record, primitive type mismatch.
- **Tests with TypeScript**: `JavaCompletionItemProvider.test.ts`, `FormatterTest.test.ts`, `Outline.test.ts`,
  `JavaClassDiagramProvider.test.ts`, `JavaRepl.test.ts`, optionally `Interpreter.test.ts` (stepping into implicit
  members).
- **GUI** (Playwright, `embedded_java.html`): debugger caption and children of a record, class diagram stereotype,
  hover on `p.x()`, completion in a record body.

Documentation:

- CLAUDE.md: records (MemberBuilder/MemberCodeGenerator, `RecordClass`), `PatternCodeGenerator` in the code
  generator chain, `Exhaustiveness`;
- compiler-bugs.md: notes at 8.4 (record patterns done, sealed types not supported) and 8.12;
- JCM/JRC entries, always de and en.

---

## 13. New compiler messages

All in `JavaCompilerMessages.ts` with `id`, de and en.

| id | when |
|---|---|
| `staticTopLevelType` | `static` before a top-level type |
| `sealedTypesNotSupported` | `sealed`, `non-sealed` or `permits` (0.5) |
| `localRecordNotSupported` | record (or other type) declared in a method body |
| `recordCantBeAbstract`, `recordCantExtend` | header modifiers and clauses |
| `recordVarargsNotLast`, `duplicateRecordComponent`, `recordComponentNameNotAllowed` | component list |
| `recordCantHaveInstanceFields`, `recordCantHaveInstanceInitializer` | record body |
| `recordCanonicalConstructorParameterNames`, `recordCanonicalConstructorVisibility` | explicit canonical constructor |
| `recordCanonicalConstructorCallsConstructor`, `recordConstructorMustCallThis` | constructor calls |
| `recordCompactConstructorAssignsField`, `recordCompactConstructorReturn` | compact constructor |
| `recordAccessorMustBePublic`, `recordAccessorReturnType` | explicit accessor |
| `recordFieldNotInitialized` | optional definite assignment check (3.5) |
| `recordPatternNeedsRecord`, `recordPatternWrongComponentCount` | record patterns |
| `instanceofTypeNotReifiable` | `o instanceof List<String>` |
| `switchNotExhaustiveMissing` | variant of `switchNotExhaustive` with the missing enum constants |

Existing messages that are reused: `patternTypeNotCompatible`, `caseLabelDominated`, `switchNotExhaustive`,
`varNotAllowedInPattern`, `cantExtendFinalClass` (`class X extends Point`), `multipleMethodsWithSameSignature`
(two canonical constructors).

---

## 14. Deviations from Java, out of scope, open questions

Deviations (document them in compiler-bugs.md once implemented):

- Generic record patterns without type arguments take the parameterization from the matched type, otherwise the raw
  type (simplified JLS §18.5.5).
- An exception thrown by an explicit accessor during pattern matching isn't wrapped in a `MatchException`.
- `toString` of array components looks like `Arrays.toString`.
- `fromJson` bypasses the canonical/compact constructor.

Out of scope:

- sealed classes and interfaces (D6, section 16): `sealed`, `non-sealed` and `permits` give an error, and a switch
  over a type hierarchy always needs `default`;
- local records (they need local classes, bug 8.9);
- unnamed patterns `_` and unnamed variables (Java 22; cheap to add later, see 4.2);
- primitive types in patterns (JEP 455);
- record patterns in enhanced `for` (preview in Java 20, dropped);
- reflection (`Class.isRecord()`, `getRecordComponents()`);
- annotations on components.

Open questions for the user:

- Should single steps skip implicit accessors and constructors (8.3)?
- Should the class diagram show implicit members at all (8.6)? Maybe as a setting in `classDiagram.*`.
- Implement `java.util.Objects` (0.4) together with records?

---

## 15. Order of work

Each step ends with `npx tsc` and all tests green (`npx vitest run --config vitest.config.ts`); commit after each.

1. Phase 0 (top-level type declarations, `MatchException`, `sealedTypesNotSupported`; 0.4 if wanted).
2. Phases 1-3 (records usable, with `RecordTest.java`), 8.1/8.2 (debugger captions).
3. Phases 4-5 (record patterns in `instanceof` and `switch`, bug 8.12).
4. Phase 6 (exhaustiveness and dominance; replaces the enum-only logic).
5. Phases 7 and 8 (editor, class diagram, console, JSON), GUI tests.
6. Documentation (CLAUDE.md, compiler-bugs.md).

---

## 16. Later: sealed classes and interfaces

Deferred on 2026-12-23 (D6). This section keeps what the plan of 2026-12-22 said about them, adapted to the plan
above. Target: JEP 409 (JLS §8.1.1.2, §8.1.6, §9.1.1.4, §9.1.4) and exhaustiveness over sealed hierarchies
(JEP 441). Line numbers are those of 2026-12-22; check them before starting.

What changes compared to the plan above:

- 0.5: the parser keeps recognizing the modifiers and the `permits` clause, but stores them instead of reporting
  `sealedTypesNotSupported`, which is removed (and its tests in `ClassBasicsTest.java` become sealed tests).
- 6.1: `checkExhaustiveness` gets the pattern matrix algorithm (16.6); its interface and the call site stay.
- 1.3: `sealed`/`non-sealed` on a record give `recordCantBeSealed`.

### 16.1 Parser

- `parseModifiers`: `sealed` → `isSealed`, `non-sealed` → `isNonSealed` (recognized as in 0.5).
- `permits`: the type list (`parseType`) goes to `node.permits`.
- AST: `ASTNodeWithModifiers.isSealed/isNonSealed`; `permits?: ASTTypeNode[]` on class and interface nodes.
- Errors at parse time: `sealed` together with `final` or `non-sealed`, `non-sealed` together with `final`
  (`conflictingSealedModifiers`); `sealed`/`non-sealed` on enums and records (`recordCantBeSealed`); `permits`
  without `sealed` (`permitsWithoutSealed`).

### 16.2 Types

`NonPrimitiveType` (relevant for `JavaClass` and `JavaInterface`): `isSealed`, `isNonSealed`,
`permittedSubtypes: NonPrimitiveType[]` (declarations), `hasExplicitPermits`. Parameterized types answer via
`TypeRelations.declarationOf`. `getDeclaration()` shows `sealed interface Shape permits Circle, Square`.

### 16.3 HeaderResolver

Resolve the `permits` type nodes like the `implements` nodes, store the declarations in `permittedSubtypes`. Error
if one isn't a class or interface.

### 16.4 New TypeResolver phase `SealedChecker`

Called in `TypeResolver.resolve` ([TypeResolver.ts](../../src/compiler/java/TypeResolver/TypeResolver.ts)) after
`CycleFinder` and `initFastExtendsImplementsLookup`. Add it to the phase list in the class comment there and in
CLAUDE.md.

1. For each class, interface, enum and record declaration S of this compilation (including anonymous classes and
   enum constant bodies, which are in `declarations.classes`), and each direct supertype P (extends, implements)
   with `P.isSealed`:
   - S is an anonymous class: `anonymousClassCantExtendSealed`;
   - P has a `permits` clause: S has to be in it, otherwise `notPermittedToExtendSealed(S, P)`;
   - P has no `permits` clause: S has to be declared in the same file (`S.module === P.module`), otherwise
     `sealedSubtypeInOtherFile(S, P)` (the message suggests a `permits` clause). Add S to `P.permittedSubtypes`;
   - S has to be `final`, `sealed` or `non-sealed`; records and enums are implicitly final, interfaces can only be
     `sealed`/`non-sealed`. Otherwise `subtypeOfSealedNeedsModifier`.
2. For each sealed P: without permitted subtypes `sealedWithoutSubtypes`; every explicitly permitted subtype needs P
   as direct supertype, otherwise `permittedSubtypeDoesntExtend(S, P)`.
3. A `non-sealed` type without a sealed direct supertype: `nonSealedWithoutSealedSupertype`.

Incremental compilation: implicitly permitted subtypes are always in P's module, so they are recomputed together
with P (only types of dirty modules are new objects with empty lists). An explicit `permits` clause references the
subtypes, so P's module depends on theirs and is recompiled with them. Verify with a test in
`JavaCompilerIncremental.test.ts`.

### 16.5 Functional interfaces and casts

- `MemberTypes.isFunctionalInterface`: a sealed interface is no functional interface (JLS §9.8). A lambda or method
  reference targeting one gets the existing "no functional interface" error.
- (optional) Java 17 refined the legality of casts with sealed types (JLS §5.1.6.1). This isn't needed for valid
  programs and can be added to `TypeRelations.isCastable` later.

### 16.6 Exhaustiveness: the pattern matrix algorithm

Replaces the rule of 6.1 inside `checkExhaustiveness`. Each row is one label, each column one value to match (as in
javac):

```ts
/** Does every combination of values of the types in columns match at least one row? */
function covers(rows: P[][], columns: JavaType[]): boolean {
    if (columns.length == 0) return rows.length > 0;
    if (rows.length == 0) return false;
    const [t, ...rest] = columns;

    // rows whose first pattern matches every value of t: only the other columns matter
    if (covers(rows.filter(r => matchesAll(r[0], t)).map(r => r.slice(1)), rest)) return true;

    // splitting t only helps if some row is specific in this column (this also guarantees termination)
    if (rows.every(r => matchesAll(r[0], t))) return false;

    const parts = split(t);         // undefined: t can't be split
    if (!parts) return false;
    return parts.every(part => covers(specialize(rows, part), [...part.columns, ...rest]));
}
```

- `matchesAll(p, t)`: p is `any`, or a type pattern whose type is a supertype of t's erasure.
- `split(t)`:
  - enum: one part per constant, without columns;
  - record (always final): one part whose columns are the component types (substituted for a parameterized t);
  - abstract sealed class or sealed interface: one part per permitted direct subtype D that is applicable
    (`TypeRelations.isCastable(t, D)`). The part's single column is D itself, so the recursion splits D further
    (sealed sub-interfaces, records, enums);
  - everything else is undefined: non-sealed types, a non-abstract sealed class (it may have instances of its own),
    open classes and interfaces, String, boxed types. A type variable splits like its class bound (JLS: a type
    variable is covered if its bound is covered).
- `specialize(rows, part)`:
  - enum constant c: rows whose first pattern is `any` or matches the enum, or is c → `r.slice(1)`; others are
    dropped;
  - record R with n components: `any`/matches R → `[any × n, ...r.slice(1)]`; record pattern of R →
    `[...p.components, ...r.slice(1)]`; others are dropped;
  - subtype D: `any` or `matchesAll(p, D)` → `[any, ...r.slice(1)]`; specific patterns that fit inside D (type
    pattern of a subtype of D, record pattern of a record that is a subtype of D, enum constant of D) → kept
    unchanged; others are dropped.
- Termination: each split either descends the finite sealed hierarchy or removes one level of nested record
  patterns from the rows that are specific in that column.
- Witness: let `covers` also return the first uncovered combination (e.g. `Square`, `Line(Point, Circle)`).
  `switchNotExhaustiveMissing` then names it ("e.g. `case Square s` is missing"), and the quickfix of 7.7 adds the
  missing cases from it.
- With qualified enum constants (6.4), enums in a sealed hierarchy become `enum` rows below the sealed type.

### 16.7 Editor and class diagram

- Highlighting (7.1): `sealed` and `permits` as keywords, a rule `[/non-sealed\b/, 'keyword']` before the identifier
  rules.
- Formatter: no spaces around `-` between the adjacent tokens `non` and `sealed` (today `non - sealed`, section 1).
  Test in `FormatterTest.test.ts`.
- Completion: after the header of a sealed class/interface the keyword `permits`, after `permits` types of the
  workspace (`classHeaderContext`); the modifiers `sealed` and `non-sealed` where `final` is offered (7.3); snippet
  `sealed interface ${1:Name} permits ${2:A}, ${3:B} {\n\t$0\n}`.
- Quickfixes: `subtypeOfSealedNeedsModifier` → insert `final` or `non-sealed`; `notPermittedToExtendSealed` → add the
  type to the `permits` clause.
- Class diagram (8.6): stereotypes `sealed interface`, `sealed` or `sealed abstract`.

### 16.8 Messages and tests

Messages: `conflictingSealedModifiers`, `permitsWithoutSealed`, `recordCantBeSealed`, `notPermittedToExtendSealed`,
`sealedSubtypeInOtherFile`, `subtypeOfSealedNeedsModifier`, `sealedWithoutSubtypes`, `permittedSubtypeDoesntExtend`,
`nonSealedWithoutSealedSupertype`, `anonymousClassCantExtendSealed`; `switchNotExhaustiveMissing` names witnesses.

Tests:

- **`src/test/java/SealedTest.java`**: sealed interfaces and classes with and without `permits`;
  `final`/`non-sealed`/`sealed` subtypes; records and enums as permitted subtypes; a multi-file block with explicit
  `permits` (`//:: file B.java`). Errors: not permitted, missing modifier, sealed without subtypes, `permits` without
  `sealed`, anonymous class, lambda for a sealed interface, subtype in another file without `permits`, `non-sealed`
  without sealed supertype, `sealed final`.
- **`RecordPatternTest.java`**: exhaustive switches over sealed hierarchies without `default` (statement and
  expression); a sealed sub-interface; record components of sealed types (`Pair(Shape a, Shape b)` with all 2×2
  combinations); enums in a sealed hierarchy. The error test "switch over an interface whose implementations all have
  a label" (phase 9) then needs a non-sealed interface.
- `JavaCompilerIncremental.test.ts` (sealed with explicit `permits` across files, then change the subtype's file),
  `FormatterTest.test.ts` (`non-sealed`), `JavaCompletionItemProvider.test.ts` (`permits`), class diagram
  stereotypes.
