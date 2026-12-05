# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A browser-only IDE for a large subset of Java (plus a small educational assembly language): lexer, parser, type resolver, code generator, interpreter and debugger are all TypeScript running in the browser. It ships in two variants built from the same sources:
- **Online-IDE** (`index.html`, entry `src/client/main/`): school IDE that talks to a separate backend server (not in this repo) via `/servlet/...`.
- **Embedded-IDE** (`embedded_java.html`, entry `src/client/embedded/`): standalone, embeddable in arbitrary web pages; built as `dist-embedded/online-ide-embedded.js/.css`.

UI texts, comments and the README are mostly German; user-facing strings are bilingual (see i18n below).

## Commands

```
npm run dev            # Vite dev server on http://localhost:3000 (proxies /servlet, /sprites to a backend on localhost:5500)
npm run build          # tsc type check + IDE build (dist/) + embedded build
npm run build-ide      # tsc + IDE build only
npm test               # vitest (jsdom), watch mode - never returns, don't use from the Bash tool
npx vitest run --config vitest.config.ts                         # run all tests once
npx vitest run --config vitest.config.ts src/test/java/ArithmeticTest.java   # one Java test file
npx tsc                # type check only (noEmit)
```

On Windows from Claude Code's Bash tool, run tests as described in "Running tests from the Bash tool" below.

`deploy`/`build-deploy` upload via SSH (`src/development/ZipAndUpload.js`) — don't run them unless asked. There is no active ESLint config (`eslint.config.js1` is disabled, and the ESLint packages are not installed). `tsconfig.json` has `strict: false` and `moduleResolution: "bundler"`.

TypeScript is 7.x, the native Go compiler: `tsc` is only a CLI. The `typescript` package has no JavaScript API (`import ... from "typescript"` yields nothing usable), so tools that need it (typescript-eslint, madge, ...) won't work with it. Since 7.0, `@types/*` packages are no longer loaded automatically (`types` defaults to `[]`), and package subpaths are resolved via their `exports` map (e.g. `three/examples/jsm/controls/OrbitControls.js` needs the `.js`).

## Tests

Tests are data-driven, not hand-written vitest cases:
- Every `src/test/java/*.java` file is a vitest test file of its own (`include` in `vitest.config.ts`), so the files run in parallel and are reported separately. The plugin `javaTestFilePlugin` in `vitest.config.ts` turns each `.java` file into a module that passes its source to `runJavaTestFile` in `src/test/JavaTestHarness.ts`. The harness splits the source at `/**::` markers. Each block is one test: the first comment line is the title, and an optional JSON object in the header comment gives `expectedOutput`, `expectedCompilationError(s)` (`{id, line}` — error ids from the compiler messages), `expectedWarnings` (array of `{id, line}`), and `libraries` (e.g. `["nrw"]`, `["niedersachsen"]`, `["gng"]`). `line` is relative to the block: the `/**::` line is line 1.
- Block bodies are top-level Java statements (main program) plus classes; they use the built-in `assertEquals`/`assertTrue`/... functions, which report through `ViteTestAssertions`. The test compiles with `JavaCompiler`, then runs via `Interpreter.runMainProgramSynchronously()`.
- While a block runs, the harness also checks every method return: the method's part of the thread stack must contain exactly `this`, parameters and local variables (the main program also holds the main class). Values left over by generated code or by runtime library methods fail the test with `Operand stack not balanced`.
- `src/test/AssemblyTests.test.ts` does the same for `src/test/assembly/*.asm`, but as a single test file.
- `vitest.config.ts` sets `isolate: false` and a `threads` pool with at most 4 workers, so each worker imports the compiler only once. Test files therefore share module state.
- To add a regression test for a compiler/runtime bug, add a `/**::` block to the fitting `.java` file in `src/test/java/`.
- Warnings are only checked in blocks that have `expectedWarnings`: then every warning must be listed and every listed warning must occur (`"expectedWarnings": []` asserts that there are no warnings). Without the field, warnings are ignored. Infos are never checked. Warnings without an `id` in `JavaCompilerMessages` get the id `"no id"`.
- Code completion is tested without browser: `complete(code)` in `src/test/CompletionTestHarness.ts` compiles code with the cursor marked by `§` and calls `JavaCompletionItemProvider` (stubbed `IMain`); `apply(label)` returns the code after inserting an item like monaco does (snippet parsing and indentation with the IDE's settings). Tests: `src/test/JavaCompletionItemProvider.test.ts`; a test of a known but unfixed bug is named `known bug: ...` and uses `{ fails: true }` (see `documentation/claude-tasks/JavaCompletionItemProvider.md`). Prefer this over Playwright for completion behavior.
- For other checks (e.g. infos, message texts), write a temporary `src/test/Tmp*.test.ts` and delete it afterwards. It must import `"../compiler/common/interpreter/Interpreter"` before `JavaCompiler`, otherwise an import cycle fails with `Class extends value undefined is not a constructor`.

### Running tests from the Bash tool (Windows, Git Bash)

Use exactly this pattern (put the output file in the session's scratchpad directory):

```
cd "$(git rev-parse --show-toplevel | sed 's#^\([a-zA-Z]\):#/\U\1#')" && NO_COLOR=1 FORCE_COLOR=0 npx vitest run --config vitest.config.ts src/test/java/SwitchCaseConstructsTest.java > <scratchpad>/vitest.txt 2>&1; echo exit=$?
grep -E "FAIL|Test Files|Tests " <scratchpad>/vitest.txt
```

- **Uppercase drive letter:** the repo lives on different drives depending on the machine (`C:\Vorhaben\...` at work, `D:\Vorhaben\...` at home), so don't hard-code the drive. The `cd "$(git rev-parse --show-toplevel | sed ...)"` prefix changes to the repo root with an uppercase drive letter (`/C/...` or `/D/...`) on either machine. If vitest instead starts in the default working directory with a lowercase drive letter (`c:\...` / `d:\...`), it loads `@vitest/runner` twice (e.g. `file:///c:/` and `file:///C:/`). Every suite then fails with `Cannot read properties of undefined (reading 'test')` / `No test suite found`, and not a single test has run.
- **No non-ASCII characters in Bash tool commands** (e.g. ✓, ×): the command fails with exit code 127 before it runs. vitest marks tests with ✓/×, so grep for ASCII text instead.
- **Reading results:** `exit=0` means all passed. Each failed test is listed as `FAIL  src/test/java/<name>.java > <title>`. The reason is in the `stdout | src/test/java/<name>.java > <title>` (or `stderr | ...`) block printed earlier. It shows unexpected compiler errors with line numbers, `Expected Error with id ... on line ...`, or assertion messages; read it with the Grep tool or `grep -A`.
- `NO_COLOR=1 FORCE_COLOR=0` turns off ANSI color codes, which would otherwise break grep patterns. The output has one line per test, so redirect it to a file instead of piping it.
- File arguments filter by path substring (`src/test/java/LoopTest.java`, or just `LoopTest`; several are allowed). `-t` additionally filters by test name, which is the title of the `/**::` block. Leave out the file argument to run all suites (about 15 s).
- Use playwright to execute GUI Tests: start dev server on port 3000, then URL http://localhost:3000/embedded_java.html for embedded version and http://localhost:3000/index.html for full GUI version. For full GUI version use username and password given in file @intern\keys\dev-credentials.md


## Architecture

### Compiler pipeline (`src/compiler/java/`)
`JavaCompiler.compileIfDirty()` runs per module (one module per file, only dirty ones re-lexed/parsed):
`lexer/Lexer` → `parser/Parser` (AST) → `TypeResolver/TypeResolver` (resolves types across all modules + library modules) → `codegenerator/CodeGenerator` (with `StatementCodeGenerator`, `TermCodeGenerator`, `BinopCastCodeGenerator`, `InnerClassCodeGenerator`) → `JavaExecutable`.

`TypeResolver.resolve()` only orchestrates phases, one class each: `ImportResolver` → `DeclarationCollector` (types and type variables exist) → `HeaderResolver` (bounds and supertypes, before all other type nodes, so raw types get their final type arguments) → `CycleFinder` → `TypeNodeResolver` (all other type nodes; also used alone for REPL statements) → `MemberBuilder` (methods, fields, runtime classes) → `InheritanceChecker` (default methods, abstract/interface methods, overrides, runtime names) → `WellFormednessChecker` (type arguments vs. bounds) → `DIValidator`. The phases change the AST only by storing results (`resolvedType`, `method`, `resolvedField`).

The code generator emits JavaScript source as a flat list of operations (`Code` in `codegenerator/Code.ts`: strings, `STEP` boundaries, `Label`s and jumps, source ranges, hooks); `link()` cuts it into `Step`s. Each `Step` is turned into a JS function via `new Function(thread, stack, stackBase, code)` (`src/compiler/common/interpreter/Step.ts`). A step returns the index of the next step, which makes single-stepping, breakpoints (swap `run` function), threads and speed control possible.

Terms compile to an `Expr` (`codegenerator/Expr.ts`): `pre` code to run first (may contain step boundaries, e.g. after calling a method with java calling convention, whose return value is then `__s.pop()`) plus a JS `value` expression, which is evaluated in the step where `pre` ends. Combine terms with `combine`/`apply` (template like `"Math.max(§1, §2)"`) rather than concatenating values: it keeps Java's left-to-right evaluation order by pushing earlier values onto the stack when a later term has `pre` code. Assignable terms whose location depends on other terms (`obj.field`, `a[i]`) carry a `place`, so assignments, `++`/`--` and compound assignments evaluate object and index before the right side. Statements compile to `Code` that starts with `STEP`; `toStatement` discards a term's value (`__s.pop()` becomes a `cleanup` op, which shares the next statement's step).

Compilation can also run in a web worker (`compiler/java/webworker/`). Monaco editor integrations (completion, hover, signature help, quickfixes, rename, references) live in `compiler/java/monacoproviders/` and work on the compiler's module/type data. Code completion: `JavaCompletionItemProvider` only adapts monaco to `completion/JavaCompletionService`, which needs no `IMain`: `CursorContextAnalyzer` lexes the text up to the cursor and returns a `CursorContext` (`none`/`member`/`afterNew`/`classHeader`/`annotation`/`identifier`); the item sources (`MemberCompletions`, `TypeCompletions`, `StatementSnippets` data table, `ClassBodyGenerators`, `AnnotationCompletions`) build items only via `CompletionItemFactory`, and `CompletionRanking` is the only place that sets `sortText`. The type classes don't build monaco items.

### Types and generics (`src/compiler/java/types/`)
Every `JavaType` has a `kind` tag; algorithms switch on it instead of using `instanceof`. Declarations (`JavaClass`, `JavaInterface`, `JavaEnum`) are filled while resolving; all other types are immutable values. `List<String>` is a `ParameterizedInterfaceType` (`genericDeclaration` + `typeArguments` + derived `substitution`; `isRaw` for raw types, which stay compatible with every parameterization). `Outer<String>.Inner` is a `ParameterizedClassType` with `parameterizedOuterType` `Outer<String>`; inside `Outer<T>`, the declaration `Inner` stands for `Outer<T>.Inner` (`TypeFactory.implicitOuterType`), so `Substitution` turns it into `Outer<String>.Inner` for members seen through `Outer<String>`. A `TypeVariable` has `bounds` (Object if there is no class bound). A `WildcardType` (`?`, `? extends X`, `? super X`) is deliberately no `JavaType`: it may only be a type argument. Every rule about generics exists once, in `types/generics/`:
- `TypeFactory`: the only place that creates parameterized, raw, array and wildcard types; caches them (cleared before each compilation). `TypeFactory`, `Substitution` and `TypeRelations` import type classes only with `import type` (the type classes register their constructors), so every type class may use them without import cycles. Keep it that way.
- `Substitution`: replaces type variables. Members of `List<? extends Number>` follow "poor man's capture": reading (`get`) gives `Number`, writing (`add`) gets the null type, so only `null` fits; `? super Integer` writes `Integer`. Inside type arguments wildcards stay. So no expression ever has a wildcard type.
- `TypeRelations`: `isSameType` (structural), `isSubtype`, `contains`, `isCastable`, `asSuper`, `lub`. `NonPrimitiveType.canImplicitlyCastTo/canExplicitlyCastTo` delegate to it; `BinopCastCodeGenerator.canCastTo` adds primitive conversions, boxing (also followed by widening: `Number n = 5`) and unboxing.
- `MemberTypes`: fields/methods of parameterized types, `functionType`/`isFunctionalInterface` (JLS §9.8/9.9) for lambdas, `elementTypeOfIterable` for enhanced for loops.
- `InferenceContext`: type arguments of one call of a generic method (bounds from arguments, then lub/upper/declared bound, checked against declared bounds). Explicit type arguments (`Util.<String>id(x)`, `ASTMethodCallNode.typeArguments`) are fixed equal bounds; `searchMethod` then checks the arguments against the substituted parameter types instead of inferring. `TermCodeGenerator.searchMethod` creates one per generic candidate; `completeArgumentsAndInferTypes` then adds the target type of the call (`compileTermWithTargetType`, or the parameter type if the call is an argument): all its bounds for variables the arguments don't determine, for the others only an equal bound that fits (`List<Number> l = Arrays.asList(1, 2)`), and compiles the arguments which need their parameter type with the variables inferred so far: lambda arguments, whose return statements collect value types (`JavaMethod.lambdaReturnTypes`), and pending arguments. A diamond or a generic method call whose type depends on its target type is a pending argument (`PendingArgument`) when it is an argument of another call: overload resolution only sees a provisional raw type, the rest is compiled with the parameter type as target type.

Runtime method names: a copy of a method (for a parameterized type, an inferred call, a lambda, an inherited default method) keeps its `declaration`; `getRuntimeName()` is the declaration's internal name, or the name of the method it overrides/implements (only `InheritanceChecker` sets that via `setRuntimeNameFrom`, plus bridge names).

### Language-agnostic layer (`src/compiler/common/`)
`Compiler`, `Executable`, `Module`, `Error`, the `interpreter/` (`Interpreter`, `Scheduler`, `Thread`, `Program`, `Step`), `debugger/`, `repl/` (console window), `testrunner/`. Both Java and assembly (`src/compiler/assembly/`) plug into this.

### Runtime library (`src/compiler/java/runtime/`)
Java library classes are TypeScript classes (named `XxxClass`, extending `ObjectClass`) that declare their Java API in a static `__javaDeclarations: LibraryDeclarations` array of Java signature strings:
- `native:` → plain synchronous TS function, called directly from generated code.
- `java:` → step-aware method with signature `(t: Thread, callback, ...args)` that pushes its result onto `t.s`; used when the method may call back into user Java code (e.g. `toString`). Such TS methods follow the mangled naming scheme `_mj$<name>$<ReturnType>$<ParamTypes>` (e.g. `_mj$toString$String$`).
- Every declaration has a `comment` pointing to a `JRC.*` entry.
- New core classes must be registered in `runtime/system/SystemModule.ts`. Optional libraries (`gng`, `nrw`, `niedersachsen`, plus always-on `DatabaseModule`) are separate modules selected by `JavaLibraryManager`.

Graphics uses pixi.js (2D), three.js (3D, `graphics/3d`), p5 (`graphics/processing`).

### i18n
User-visible strings are lambdas returning `lm({"de": ..., "en": ...})` (`src/tools/language/LanguageManager.ts`). Compiler errors: `compiler/java/language/JavaCompilerMessages.ts`; library docs: `JavaRuntimeLibraryComments.ts` (`JRC`); client strings under `src/client/**/language/`. Always provide both `de` and `en`.

### Client (`src/client/`)
`main/` (Online-IDE: `Main.ts`, `MainBase.ts` shared interface, GUI, login, exams in `pruefung/`), `embedded/` (`MainEmbedded`, `EmbeddedStarter`, IndexedDB storage), `communication/` (server requests, push websocket), `workspace/`, `repository/` (group-work repositories, sync), `libraries/java/` (client-dependent library classes such as database). `src/tools/` holds shared helpers (HTML/DOM tools, treeview component, sql.js database worker).

### Build-time constants
`vite.config-common.ts` defines `APP_VERSION` and `BUILD_DATE`, and strips code under the `DEBUG:` label (`build.rolldownOptions.transform.dropLabels`) in builds.

### Vite 8 (Rolldown/Oxc) pitfalls
- Vite 8 transpiles TS with Oxc and bundles with Rolldown (esbuild is not installed). Don't combine `import { X } from ...` with `declare var X` in the same file: Oxc then drops the import and `X` is undefined at runtime, which tsc doesn't notice.
- Lightning CSS minifies the CSS and fails the build on an `@namespace` rule that isn't at the start of the merged CSS file, so don't use `@namespace` in CSS.
- Chunking uses `output.codeSplitting.groups` (Rolldown's replacement for `manualChunks`). The embedded build must keep producing exactly one `online-ide-embedded.js` and one `online-ide-embedded.css`, because embedding pages (`public/includeIDE.js`) load these by name.
