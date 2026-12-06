# JavaCompletionItemProvider: testing without browser, bugs and suggestions

Date: 2026-12-05, starting point commit `4b2cb9ff`. Line numbers refer to
[JavaCompletionItemProvider.ts](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts) at that commit.

Task:
- a) find a way to test JavaCompletionItemProvider that costs far fewer AI tokens than Playwright,
- b) analyze JavaCompletionItemProvider and suggest how to write it more cleanly and how to improve it.
- c) (second session) implement the suggestions of sections 2 and 3.

Status: **implemented** (2026-12-05, not committed yet). Sections 2 and 3 describe the code before the rewrite; their
line numbers refer to commit `4b2cb9ff`. See the implementation notes below for what changed.

---

## Implementation notes (2026-12-05)

All steps of 3.5 (including the optional step 5) and the improvements of 3.4 are done. All 19 bugs of section 2 are
fixed, and their tests are normal tests now. The whole suite (467 tests) and `npm run build` pass.

### New structure

[JavaCompletionItemProvider.ts](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts) is a monaco
adapter of 78 lines (before: 1102). It finds the module (editor or console), builds a `CompletionRequest` and
resolves documentation lazily (`resolveCompletionItem`). Everything else lives in
[monacoproviders/completion/](../../src/compiler/java/monacoproviders/completion/):

| File | Purpose |
|------|---------|
| `CompletionRequest.ts` | `CompletionRequest`, `CompletionSettings`, and the `CursorContext` union (`none`, `member`, `afterNew`, `classHeader`, `annotation`, `identifier`) |
| `CursorContextAnalyzer.ts` | finds the context: lexes the text up to the cursor, decides by tokens (previous token, enclosing blocks, class header), uses the module only for types and symbol tables |
| `JavaCompletionService.ts` | `complete(request)`: dispatches on `context.kind`, combines the sources, removes duplicates |
| `CompletionItemFactory.ts` | creates all items; retrigger commands; method labels and snippets (moved from `JavaMethod`); lazy documentation |
| `CompletionRanking.ts` | the only place for `sortText`: category, then depth (inheritance depth), then label |
| `MemberCompletions.ts` | members of a type by `kind` (moved from the type classes); one item per overload; class literal only after a class identifier |
| `TypeCompletions.ts` | types and packages (moved from `JavaTypeStore`); after `new` instantiable classes (the expected type's subclasses first), and interfaces and abstract classes as anonymous class (`AnonymousClassGenerator`; ranked last, except the expected type itself) |
| `StatementSnippets.ts` | data table of keywords and statement snippets with conditions (`when`), plus for-each items for visible arrays/Iterables |
| `ClassBodyGenerators.ts` | getters, setters, constructor, override/implement; `AccessorGenerator` is shared with `GenerateGetterAndSetterQuickfix`; `AnonymousClassGenerator`: code after `new` for interfaces and abstract classes (type arguments from the expected type or as placeholders, constructor arguments as placeholders, a stub with a TODO placeholder for each method to implement) |
| `AnnotationCompletions.ts` | annotations that fit the declaration after the cursor |
| `VisibleVariables.ts` | local variables declared before the cursor, fields, unused names |

Removed from the type model: `getCompletionItems` from `NonPrimitiveType` and 8 type classes,
`JavaTypeStore.getTypeCompletionItems` and its wrappers in both module managers, `JavaSymbolTable.getLocalVariableCompletionItems`,
`JavaMethod.getCompletionLabel/getCompletionSnippet`, and the `monaco` imports of these classes. `JavaTypeStore.getAllTypes`
is public now.

### Fixes outside the completion code

- **Lexer:** the `@` token and the identifier following it started one column too early (`@Test` at the start of a file
  got column 0). This also shifted error ranges on annotations. `Lexer.lexAnnotation` uses the right column now.
- **Bug 9:** `return value;` in a void method reported "return value not expected" without compiling the term, so the
  term had no types (no completion, no hover) and errors inside it were missing. A void expression lambda `e -> e` is
  such a statement. `StatementCodeGenerator.compileReturnStatement` compiles the term before reporting the error.
- **Bug 17:** a class without constructor gets copies of the base class constructors (`buildStandardConstructors`).
  They keep the identifierRange of the base constructor, so the old check (`line != -1`) took them for explicit
  constructors. Explicit constructors are now recognized by `method.declaration === method`.
- **Getter/setter quickfix:** uses `AccessorGenerator` (same code as completion), indents like the class body with the
  editor's indentation unit, offers no setter for final fields, and has bilingual titles. As before, it exists only for
  fields of top-level classes.

### Differences from the plan and decisions

- The analyzer lexes the current text up to the cursor instead of using `module.tokens`, which may lag one keystroke
  behind (e.g. the dot just typed is missing there). The "place" (statement, expression, class body) also comes from
  tokens; the symbol table only gives variables, members and static-ness. A place `topLevel` isn't needed: outside of
  classes the main program's symbol table applies (it covers the whole file).
- **Performance** (measured with the harness on a 2700-line file): about 8 ms per request, 85% of it lexing; building
  the ~200 type items takes about 1 ms. So type items are not cached. Requests are rarer now anyway (see trigger
  characters).
- **Trigger characters** are `' '`, `'.'`, `'@'`. While typing identifiers, monaco's `quickSuggestions` (Editor.ts)
  opens the widget and refilters without asking the provider again. Verified in the embedded IDE with Playwright
  (letters, dot, space after `new`). Side effect: inside comments, the provider now returns nothing and monaco shows
  its word-based suggestions instead, as it already did inside strings. If that's unwanted, set
  `quickSuggestions: { other: "on", comments: "off", strings: "off" }` in Editor.ts.
- Editor.ts sets `suggest.localityBonus: true`, so monaco ranks words near the cursor before `sortText` (e.g. `String`
  first after `List<String> l = new `). That's an editor setting, not the ranking code.
- Output changes: getters and setters are inserted with `public` and without trailing blank lines (same as the
  quickfix) and get a code preview as documentation; enum constants are labeled with their identifier only;
  annotations are inserted without line break; `this` inserts `this.` at the beginning of a statement and `this`
  inside expressions; `return` inserts `return;` in void methods.
- Not done: override snippets don't add `@Override` (as before). Known limitations: an instance initializer block
  `{ ... }` in a class body counts as class body; `case x -> { ... }` blocks count as lambda bodies (no `break`
  offered); variables of the main program declared after the cursor are still offered (they are fields of the main
  class).

---

## 1. Testing without browser (task a)

### What exists now

- [src/test/CompletionTestHarness.ts](../../src/test/CompletionTestHarness.ts): `complete(code, options)` takes Java code with
  the cursor marked by `§`. It compiles the code like the IDE does while the user types (`JavaCompiler`, same libraries),
  creates a real monaco text model and calls `provideCompletionItems` with a small stub of `IMain`. There is no browser, no
  dev server and no GUI.
- [src/test/JavaCompletionItemProvider.test.ts](../../src/test/JavaCompletionItemProvider.test.ts): 55 tests (after
  the implementation). Convention for bugs found later: a test named `known bug: ...` and marked `{ fails: true }`
  passes as long as the bug exists. When the bug is fixed, vitest reports its test as failing; then change
  `{ fails: true }` to a normal test. (The first session had 19 such tests, one per bug of section 2; all are fixed.)

Running the file takes about 7 s (mostly importing the compiler); the whole suite takes about 15 s:

```
cd "$(git rev-parse --show-toplevel | sed 's#^\([a-zA-Z]\):#/\U\1#')" && NO_COLOR=1 FORCE_COLOR=0 npx vitest run --config vitest.config.ts src/test/JavaCompletionItemProvider.test.ts > <scratchpad>/vitest.txt 2>&1; echo exit=$?
grep -E "FAIL|Test Files|Tests " <scratchpad>/vitest.txt
```

### API of the harness

```ts
let r = await complete(`
    class A {
       int x;
       g§
    }
`, { notYetCompiled: 1 });

r.items                // monaco.languages.CompletionItem[] | undefined (undefined: provider returned nothing)
r.labels               // all labels
r.visibleLabels        // labels the user would see (approximation of monaco's filtering, see "Limits")
r.item("int getX()")   // the one item with this label (error message lists the labels if there is none)
r.apply("int getX()")  // code after the user picked this item (see below)
r.summary(true)        // short one-line description: "9 visible items: override getClass() | int getX() | ..."
r.documentation("int getX()")   // documentation, resolved lazily like monaco does

expectCompletions(r, { contains: [...], notContains: [...], visibleOnly: true });

let { compiler, module } = await compile(code);    // compile only, e.g. to test quickfixes
let model = createModelLikeIDE(code);              // monaco model with the IDE's indentation settings
```

- Test code is dedented (`dedent`), so it can be written as an indented template literal. Use 3 spaces for indentation,
  as the IDE does.
- `apply(label)` inserts the item the way monaco's suggest controller does. It uses monaco's `SnippetParser` and
  `SnippetSession.adjustWhitespace` with the IDE's indentation settings (tabSize 3, spaces). So tests can check the exact
  generated code, including indentation, for getters, setters, constructors and overrides. Placeholders keep their default
  text, tab stops vanish, and trailing whitespace is removed.
- Options:
  - `triggerCharacter`: by default the character left of the cursor, if it is a trigger character (that's what happens
    while typing); `null` means Ctrl+Space.
  - `settings`: overrides `SettingDefaultValues`, e.g. `"editor.contextSensitiveHelp.StructureStatements": "false"`.
  - `libraries`: e.g. `["nrw"]`.
  - `fileName`.
  - `notYetCompiled: n`: the last n characters before the cursor are not compiled yet. In the IDE the provider accepts a
    compilation that lags one version behind. So completion after typing `s.` usually sees the compilation of `s`.
  - `console: true`: the stub makes the provider take its console (REPL) path, with the compiled module as REPL module.
- `expectCompletions` reports only the missing or unexpected labels plus a 30-label summary, not hundreds of items. This
  keeps failing tests cheap to read.

### Recipe for exploring a situation (cheap for AI)

Write a temporary `src/test/TmpCompletion.test.ts` that prints compact results between markers. Run it, read only the
lines between the markers with `sed -n '/BEGIN/,/END/p'`, then delete it. One run with 20–30 cases costs about 7 s and a
few hundred tokens of output, while Playwright needs several snapshots or screenshots per case.

```ts
import { test } from 'vitest';
import { complete } from './CompletionTestHarness';
test("explore", async () => {
    let r = await complete(`String s = "abc";\ns.su§`);
    console.log("BEGIN\n" + r.summary(true) + "\n" + r.apply("substring(int beginIndex)") + "\nEND");
});
```

### Limits (Playwright is still needed for these)

- `visibleLabels` approximates monaco's fuzzy filter by a case-insensitive prefix match on `filterText ?? label`. Monaco's
  fuzzy score also matches e.g. `sbs` → `substring`, and monaco sorts by score before `sortText`. The order in which the
  user sees items is not tested.
- Console (REPL): the option `console` tests the provider's console path and the console rules, but with the module
  of a normal compilation, not with `JavaRepl`'s module.
- `waitTillCompilationFinished` (when the module is more than one version ahead), the commands that items trigger
  (`editor.action.triggerSuggest`, `triggerParameterHints`), when monaco opens the widget (`quickSuggestions`,
  trigger characters) and the rendering of the suggest widget.
- The same approach (compile, stub `IMain`, real model) works for `JavaSignatureHelpProvider`, `JavaHoverProvider` and
  the quickfixes. Splitting the provider as suggested in section 3 would remove the need for the `IMain` stub.

---

## 2. Bugs found with the harness

All fixed (see implementation notes). Line numbers refer to the provider before the rewrite.

| # | Bug | Cause |
|---|-----|-------|
| 1 | Completion inside comments (`// za§` offers `zahl` and 200 types) | `isStringLiteral` ([L151-188](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L151-L188)) only checks `TokenType.stringLiteral`. Comments are tokens too (`TokenType.comment`). |
| 2 | Completion inside char literals (`'a§'`) | same, `TokenType.charLiteral` |
| 3 | A line starting with an annotation gets only annotation items (`@Test void f() { ... za§ }` offers nothing) | [L277](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L277): `varOrClassMatch[0]` is the whole line, not the character before the identifier |
| 4 | No completion when the dot starts the line (method chains over several lines: `l.stream()\n   .§`) | [L563-564](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L563-L564) looks up the type at the dot's column, but the type position is stored at the end of the expression on the previous line |
| 5 | Identifier ending with `new` (`renew §`) shows the class list for `new` | regex `/.*(new )(...)$/` ([L76](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L76)) has no word boundary |
| 6 | After `new`, interfaces and non-instantiable classes are offered; picking `List` inserts `new List<>()` | `JavaTypeStore.getTypeCompletionItems(afterNew = true)` doesn't filter |
| 7 | `class` is offered after an instance (`s.class`, `this.class`, `t.class`) | `JavaClass.getCompletionItems` adds all static fields, including the pseudo field `class`, also when `onlyStatic` is false |
| 8 | Overloads with the same parameter names are merged: `Math.ab§` shows only `abs(int a)`, while `String.indexOf` shows 4 overloads | `deleteDoublesWithIdenticalInsertText` ([L541](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L541)) removes items with the same snippet, and `JavaMethod.getCompletionSnippet` uses only parameter names |
| 9 | No completion for the parameter of a void expression lambda (`l.forEach(e -> e.§)`), also with a lagging compilation. `filter(s -> s.st§)` and block lambdas work. | not in the provider: no type position is recorded for `e`; cause not investigated |
| 10 | Fields are not offered in field initializers (`int b = fe§`) | members are only added if `methodContext != null` ([L316](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L316)); see the commented-out TODO at L395 |
| 11 | Getter/setter is offered although it already exists | [L498](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L498), [L520](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L520) compare with `"get" + "x"` instead of `"getX"` |
| 12 | Setter documentation shows `return x;` | copy & paste in [L530](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L530) |
| 13 | Setter is offered for `final` fields (doesn't compile) | filter in [L519-521](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L519-L521) |
| 14 | Getter/setter in an inner class is inserted with the indentation of a top-level class | range starts at column 0 (an invalid column, monaco clamps it to 1) and the text starts with a hard-coded `\t` ([L495](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L495), [L504](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L504)) |
| 15 | Constructor snippet is indented wrongly and contains tabs among the spaces (the IDE indents with 3 spaces) | [L1044-1051](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L1044-L1051): text starts with `\t` although the range starts after the line's indentation; the line breaks are inside the placeholders |
| 16 | Constructor snippet leaves out `final` fields without initializer, although they must be initialized there | `!f.isFinal()` in [L1040](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L1040) |
| 17 | No constructor snippet if the base class has no parameterless constructor (where a snippet with `super(...)` would help most) | cause not investigated |
| 18 | `final` methods are offered for overriding (`override getClass()`, `wait()`, `notify()`, `notifyAll()`) | filter in [L981](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L981) only checks `isAbstract`, `program == null` and the `onMouse`/`onKey`/`onChange` prefixes; also static methods such as `fromJson` are offered |
| 19 | Interface methods are labeled `override` instead of `implement` | [L1008](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L1008) uses `m.isAbstract`, which is false for interface methods |

Found by reading the code, without a test:

- `isConsole` ([L28](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L28)) is never set to `true`.
  So the console gets the class, interface and enum snippets and the statement snippets meant for the editor. One provider
  instance serves both the editor and the console, so this must be a per-request value, not a field.
- `upvoteItemsWithSameFirstCharacterCasing` ([L1077-1087](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L1077-L1087))
  gives `a_` (sorted first) to items whose first-letter case *differs* from the input, so it does the opposite of what its
  name says. Its effect is small: monaco sorts by fuzzy score first, and that score already prefers matching case.
  `sortText` only decides between equal scores. It also produces `sortText` values such as `a_undefined`.
- `isStringLiteral`'s binary search ([L162-186](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L162-L186))
  returns `false` as soon as the middle index doesn't change, so it never examines token 0, and it guards against an
  endless loop with a watchdog. A plain binary search, or `tokens.find`, would be simpler and correct.
- `hasFirstCharacterLowerCase` ([L1094](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L1094)) is
  identical to `hasFirstCharacterUpperCase` (unused). `s.length < 0` (L1090, L1095) is never true.
- The `Object` type comes from the interpreter's class registry
  ([L588](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L588)) instead of
  `compiler.libraryModuleManager.typestore.getType("Object")`.
- The comment at [L326](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L326) ("don't show class
  completion items in main class") contradicts the code below it. The filtering happens in `JavaClass.getCompletionItems`
  (`isMainClass`).
- The statement snippet `for(int i = 0; ...)` always uses `i`, also where `i` already exists (duplicate variable).

---

## 3. Analysis and suggestions for a cleaner structure (task b)

### 3.1 Current structure

```
provideCompletionItems            find main and module (console or editor), wait for compilation,
                                  regexes on the text from the start of the file up to the cursor:
 ├─ "new X"            → getCompletionItemsAfterNew        types with "(...)" / "<>(...)"
 ├─ trigger " "        → getCompletionItemsAfterClass      extends / implements / {}
 ├─ ".X"               → getCompletionItemsAfterDot        members of type at dot (instanceof cascade)
 └─ identifier         → getCompletionItemsInsideIdentifier
       ├─ "@"            → getAnnotationCompletionItems
       ├─ class body     → getOverridableMethodsCompletion, getConstructorCompletion, getGetter, getSetter
       ├─ local variables, types (library + own), class members, this/super, assert methods
       ├─ getKeywordCompletion  (~270 lines of object literals)
       └─ dedupe, upvote, filter "void"/"string"/"args"
```

Completion items are also built in `JavaClass`, `JavaEnum`, `JavaInterface`, `TypeVariable`, `JavaPackage`,
`StaticNonPrimitiveType`, `JavaTypeStore` and `JavaSymbolTable`.

### 3.2 Problems

1. **Context detection with regexes on raw text.** `textUntilPosition` is the whole file up to the cursor. Four regexes
   with `.*...$` run on it on every keystroke, because all letters are trigger characters. They don't know about comments,
   char literals or line breaks (bugs 1–5). The compiler already has the token list (`module.tokens`, including comments).
   Tokens give the cursor context exactly: the token at or before the cursor, the previous non-comment token (`.`, `new`,
   `@`, `class`), and whether the cursor is inside a literal or comment.
2. **Mixed responsibilities.** One class finds the module through `IMain` (console vs. editor, waiting for the compiler),
   analyzes the context, builds the items, ranks them and filters them. `IMain` is used only for: the module, the compiler,
   two settings and the `Object` type. Without it, the core would be a pure function
   `(module, compiler, settings, text, position, trigger) → items`. That function could be tested without stubs.
3. **Repetition.** About 40 object literals repeat `insertTextRules: InsertAsSnippet`, `kind: Snippet`, `range`, and
   `command: { id: "editor.action.triggerSuggest", title: '123', arguments: [] }`. `getGetter` and `getSetter` are
   copies of each other, which is how the bugs in L498/L520/L530 arose. Getter and setter code is generated a third time,
   differently (with `public`, other indentation), in `GenerateGetterAndSetterQuickfix.ts`.
4. **Ranking scattered over the code.** `sortText` is set to `"aaa" + label` (local variables), `"aa" + label` (members),
   `"_aaa"` (constructor), `"aelse"`, `"aaa" + identifier` (annotations), and then prefixed with `a_`/`b_` by the
   (inverted) casing upvote. Some values come from `JavaClass` (`sortText: method.identifier`). Nobody can tell from the
   code which category comes first.
5. **Post-hoc filtering by label.** Items are created and then removed by label or text: `label != 'string'`,
   `label !== 'void'`, `filterText != 'args'`, and `['args', '$main', 'fromJson', 'class']` in `JavaClass`. Two dedupe
   passes are run (L332 is O(n²) with ~250 items, plus L401). It would be clearer not to create these items at all.
6. **`instanceof` cascades** ([L574-620](../../src/compiler/java/monacoproviders/JavaCompletionItemProvider.ts#L574-L620),
   L284, L440). CLAUDE.md says: switch on `type.kind`. `kind` would also make it obvious which kinds are not handled
   (`"this"`, `"parameterizedInterface"` only via `IJavaInterface`, ...).
7. **Monaco items are built inside the type model.** `getCompletionItems(visibilityUpTo, leftBracketAlreadyThere,
   identifierAndBracketAfterCursor, rangeToReplace, methodContext, onlyStatic)` exists in 8 type classes; most of them
   ignore `identifierAndBracketAfterCursor`. Labels are inconsistent: `x` for class fields, but `Farbe ROT` and
   `Class<Farbe> class` for enum fields. The rules for which members appear are spread over these classes (bugs 7, 8).
8. **Dead code and leftovers:** `first`, `isConsole`, `hasFirstCharacterLowerCase`, unused `token` and `zeroLengthRange`
   outside two branches. The symbol table is computed twice (L65 and L126). There are commented-out blocks (L54, L122,
   L249, L261-265, L373-398, L1063-1068), `title: '123'`, `getPraefix: String` (the boxed type), `//@ts-ignore` for
   `insertText`, `ConcatArray` return types, and `Promise.resolve(...)` wrappers inside an `async` method.
9. **Performance.** Every keystroke inside an identifier builds about 200 type items, and each calls
   `type.getDocumentation()`. Monaco supports `resolveCompletionItem` to load documentation lazily, only for the selected
   item. The type items change only when the program is compiled again, so they could be cached per compilation and
   cloned with the new range. Measure before optimizing. With the harness, a loop over `complete()` on a large file is
   enough.

### 3.3 Proposed design

```
JavaCompletionItemProvider          monaco adapter, ~50 lines
  provideCompletionItems(model, position, context)
    → find main/module (editor or console), wait for compilation if needed
    → JavaCompletionService.complete(request)

JavaCompletionService               pure, no IMain, no monaco editor; tested directly
  complete(request: CompletionRequest): CompletionItem[]
    1. context = CursorContextAnalyzer.analyze(module.tokens, lineText, position, symbolTable)
    2. items   = switch (context.kind) { ... item sources ... }
    3. Ranking.apply(items, context)            one place for sortText

item sources (small, each with its own tests):
  MemberCompletions        members of a type, visibility, static/instance, overloads
  TypeCompletions          types (cached per compilation), afterNew: only instantiable classes
  StatementSnippets        data table (see below)
  ClassBodyGenerators      getter/setter/constructor/override/implement; shares code with the getter/setter quickfix
  AnnotationCompletions
CompletionItemFactory      snippet(), keyword(), method(), field(), type(); constants for the retrigger commands
```

The context is a discriminated union. All later decisions are made on it, not on text:

```ts
type CursorContext =
    | { kind: "none" }                                              // comment, string/char literal, text block
    | { kind: "member", receiverType: JavaType, isStatic: boolean, prefix: string }   // a.b§, also a\n.b§
    | { kind: "afterNew", prefix: string }
    | { kind: "classHeader", insideTypeParameters: boolean }        // class A §
    | { kind: "annotation", target: "class" | "method" | "field" | "mainMethod" | undefined, prefix: string }
    | { kind: "identifier", prefix: string,
        place: "topLevel" | "classBody" | "statement" | "fieldInitializer", symbolTable, ... };

type CompletionRequest = {
    module: JavaCompiledModule, compiler: JavaCompiler, lineText: string, position: IPosition,
    triggerCharacter?: string, isConsole: boolean,
    settings: { statementSnippets: boolean, constructorSnippet: boolean }
};
```

The ranges (prefix before the cursor, plus identifier and `(` after it) are computed once by the analyzer instead of in four
places.

Statement and keyword snippets become data instead of 270 lines of literals:

```ts
const statementSnippets: SnippetDefinition[] = [
    { label: "while(Bedingung){Anweisungen}", filterText: "while", insertText: "while($1){\n\t$0\n}", detail: () => "while-loop",
      places: ["statement"], retrigger: "suggest", onlyIfSetting: "statementSnippets" },
    { label: "return", insertText: "return ", places: ["statement"], onlyInMethod: true },
    ...
];
```

`ClassBodyGenerators` should build snippets without their own indentation and let monaco indent them
(`adjustWhitespace`), with a range that starts at the identifier. That fixes bugs 14 and 15 for inner classes too.

The type classes would then only enumerate members (`getFields()`, `getAllMethods()`, visibility). Moving the monaco item
creation out of the 8 type classes is the largest step and can come last.

### 3.4 Functional improvements

- Keywords that are missing: `true`, `false`, `break`/`continue` (only inside loops/switch), `new`, `else if`, `do ...
  while`, `try ... catch`, `throw`, `final`, `var`. `instanceof` should only be offered after an expression, not at the
  start of a statement.
- An enhanced for snippet for each collection or array variable in scope (`for (String e : liste) { }`). This is very
  useful for students.
- The counting `for` snippet should use a free variable name (`i`, `j`, `k`).
- Overloads: either one item per overload (labels with their types) or one item `abs(…)` with "4 overloads" in its
  details. Showing one specific signature for all of them is misleading (bug 8).
- After `new`, offer only instantiable classes. For interfaces, offer implementing classes or an anonymous class.
- Constructor snippet with `super(...)` when the base class needs arguments (bug 17), and with the uninitialized final
  fields (bug 16).
- Overriding: also offer concrete methods of the user's own base classes (currently only abstract ones and library
  methods). Never offer final, static or private methods.
- Console: use a per-request `isConsole`, and in the console offer neither class, interface and enum snippets nor
  modifiers.
- Lazy documentation via `resolveCompletionItem` (see 3.2 item 9).
- Letters as trigger characters overlap with `quickSuggestions: true` (Editor.ts L88). Check whether `' .@'` is enough;
  this saves provider calls.

### 3.5 Suggested order

1. Fix the small bugs that don't need restructuring (11, 12, 13, 16, 18, 19, `class` after an instance, `isConsole`,
   the upvote). For each, change its `test.fails` to `test`.
2. Introduce `CursorContextAnalyzer` (token-based) and `CompletionRequest`/`JavaCompletionService`. Then the provider
   becomes a thin adapter. This fixes bugs 1–5 and 10. Test the analyzer with its own small tests (`code with § →
   expected context`).
3. Add `CompletionItemFactory` and the snippet data tables, and remove the dead code.
4. Centralize ranking.
5. Optional: move monaco item creation out of the type classes and merge the getter/setter generation with the
   quickfix.

The tests in `JavaCompletionItemProvider.test.ts` stay unchanged through steps 2–5, because they only use
`provideCompletionItems`. That makes them a safety net for the refactoring.
