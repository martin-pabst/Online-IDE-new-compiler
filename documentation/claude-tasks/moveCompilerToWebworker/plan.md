# Plan: running the Java compiler in a web worker

## Overview

This plan is based on reading the code only: nothing was measured or prototyped yet, which is why the plan starts
with a measuring phase.

**Main finding:** sending the steps and the generated classes back to the main thread isn't enough. The main thread
also needs the full type model: the REPL evaluates hover and watch expressions synchronously against the paused
method's symbol table, the debugger, monaco providers, class diagram and test runner read it, and the runtime itself
checks casts and `instanceof` through `getType().fastExtendsImplements`.

**Recommendation:** the worker compiles and the main thread keeps a mirror of the result.
- The worker builds its own library types from serialized `__javaDeclarations` and compiles as today. It returns a
  data-only model in which every generated class is only *described*.
- The main thread restores the prototypes, so the objects are `JavaClass`, `JavaMethod`, … again, and swaps
  references to library objects for its own. To make that possible, both sides number their library objects in the
  same order and compare a fingerprint.
- A `RuntimeClassBuilder` on the main thread then builds the runtime classes and creates the step functions lazily.
  All consumers stay unchanged.

**Where the suggestions in the task needed adjusting:**
- The compiler doesn't have to become pure data. Functions and closures in the model, ES `#private` fields and
  runtime classes created during compilation have to go; the type classes can stay classes.
- Runtime classes aren't only touched by the code generator: `MemberBuilder` and `InheritanceChecker` create and
  change them, too.
- Lambdas without captured variables even get an instance at compile time (`lambdaObjectN`).
- Library declarations can't be serialized as they are: `native`/`java` and `comment` are functions,
  `constantFoldingFunction` sometimes uses module-level functions, `BooleanClass.TRUE/FALSE` are objects, and enum
  values are runtime objects.
- The worker bundle has to avoid `SystemModule` (185 imports, including pixi, three.js and p5) and the monaco value
  imports in the compiler core.

**How it's staged:** phases 1–4 are refactorings that work without a worker. A round-trip test mode sends every
Java test through `structuredClone` and back, which should catch most hidden closures and private fields early.
After phase 4 there is a go/no-go check: if rebuilding the model on the main thread costs too much compared with
compiling, the worker isn't worth building as planned.

The unused `BaseWebworker`/`WebworkerWrapper` helpers have bugs: message ids are `NaN`, async return values throw
`DataCloneError`, and errors are never passed back. The plan suggests a typed protocol like `PythonProtocol.ts`
instead.

## 0. Summary

Moving lexer, parser, `TypeResolver` and `CodeGenerator` into a web worker is feasible. But the steps aren't the
only thing that has to come back from the worker: **the compiler's output is the data model of the whole IDE**.
Besides the interpreter, the monaco providers, the debugger, the REPL (which has to evaluate hover and watch
expressions *synchronously*), the class diagram, the test runner, the disassembler and even the runtime library
(`ObjectClass.getType()` in casts and `instanceof`) read types, members, symbol tables and usage positions on the
main thread.

Recommended architecture: **the worker compiles and the main thread keeps a mirror of the result.**
- The worker builds its own library types from serialized library declarations and compiles as today. It returns
  a model that contains only data: types, members, symbol tables, positions, errors, programs with the steps'
  source code, and *declarative descriptions* of the runtime classes.
- The main thread rehydrates this model: it restores the prototypes, so the objects are instances of `JavaClass`,
  `JavaMethod`, ... again, and it replaces references to library objects with its own library objects. Then it
  builds the runtime classes and the step functions. All consumers keep working unchanged.

Most of the work is refactoring that can be done and tested **without a worker**: a "round-trip mode" of the test
harness sends every Java test through serialization (`structuredClone`) and back. The worker itself is a small
final step. A go/no-go checkpoint after phase 4 measures whether rehydration on the main thread is cheap enough
compared to compiling.

## 1. Findings

### 1.1 What exists

- `src/compiler/java/webworker/JavaWebworkerCompiler.ts` / `JavaWebworkerCompilerController.ts` are empty stubs.
  Problems: the controller imports the worker class as a value (it should be `import type`), and it uses
  `new Worker` instead of `createWorkerCrossOriginSafe` (`src/tools/WorkerTools.ts`), so the embedded IDE breaks
  when it's loaded from another origin.
- `src/tools/webworker/BaseWebWorker.ts` / `WebworkerWrapper.ts` (proxy RPC, nothing else uses them) have bugs:
  - `BaseWebworker` never initializes `lastId`, so all message ids are `NaN` and collide in the `Map`.
  - Neither class awaits return values. When a method is async, it posts a `Promise`, which throws `DataCloneError`.
  - Exceptions are not passed back, so the caller's promise never settles.
  - `WebworkerWrapper` calls the caller's methods with the wrapper as `this`.

  For the compiler, an explicit typed protocol like `src/compiler/python/runtime/PythonProtocol.ts` is clearer
  than the proxy RPC.
- Precedent for workers in this code base: `PythonWorkerHost` (`?worker&url` + `createWorkerCrossOriginSafe`,
  worker as a separate asset, also in the embedded build).

### 1.2 Who reads the compiler's output on the main thread

| Consumer | Reads | Notes |
|---|---|---|
| Interpreter/Scheduler | `Program`s and `Step`s, runtime classes (`classObjectRegistry`), `staticInitializationSequence`, main method stub (`JavaCompiledModule.startMainProgram`) | `JavaExecutable` computes the static-init and DI order from `module.ast` |
| Runtime library | `runtimeClass.type` → `Thread.CheckCast/Instanceof` (`fastExtendsImplements`), class objects, `JsonTool` (fields of the type), `ActorClass._registerListeners` (`isEmpty` flag on method stubs) | so the runtime needs real type objects |
| Debugger | `program.symbolTable`, `getSymbolsOnStackframeForDebugger`, field lists and types for values, `findSteps`/`Step.setBreakpoint` | |
| REPL (`JavaRepl`) | compiles console statements against the typestores and against the **symbol table of the paused method** | `executeSynchronously` is called by `JavaHoverProvider` (hover while paused) and `DebuggerWatchSection` and has to be synchronous |
| Monaco providers | usage trackers, `typePositions`, `methodCallPositions`, symbol tables, inlay hints, quickfixes, `colorInformation`, errors | completion/signature help also use `JavaRepl.compileForCodeAssistance` in the console |
| Others | `JavaClassDiagramProvider`, `JUnitTestFramework` (`getTestMethods`, annotations), `Disassembler` (`getCodeFragments`, `step.innerClass`), `GenerateGetterAndSetterQuickfixHelper` (`module.ast`), `SemicolonInserter` | |

This is why the "language server" option (2.2) is so expensive, and why the main thread needs the full model.

### 1.3 Things in the compiler's output that are not data

1. **Runtime classes are created and changed during type resolution and code generation:**
   - `MemberBuilder.buildRuntimeClassesAndTheirFields` (`initRuntimeClass`, `JavaEnum.addValuesMethod`).
   - `InheritanceChecker.checkIfInterfacesAreImplementedAndSupplementDefaultMethods`: a closure copies default
     methods from prototype to prototype. It reads the prototype to decide whether the code already exists, and
     pushes the closure onto `JavaMethod.callbackAfterCodeGeneration`.
   - `CodeGenerator.insertJsonMethods` (`toJson`/`fromJson` functions).
   - `InnerClassCodeGenerator.compileFieldDeclaration`: initial values on the class (static fields) and on the
     prototype (instance fields).
   - `buildStandardConstructors` and `compileMethodDeclaration`: stub closures that reference `method.program`,
     stored under the runtime, internal and bridge names, plus the `isEmpty` flag; they run
     `callbackAfterCodeGeneration`.
   - `compileAnonymousInnerClass` / `compileLambdaFunction`:
     - They first build a provisional class, then a final class that closes over `invisibleFieldIdentifiers`
       and copies the provisional class with `Object.assign`.
     - Hooks store the class on the step (`innerClassN`, `$AnonymousInnerClassN`, `step.innerClass`).
     - For lambdas without captured state, they even create **an instance at compile time** (`lambdaObjectN`).
2. **Step / Program:** `Step.run` (functions), the private field `#originalRun`, dynamic step properties (see
   above), and `Program.#stepsMultiple`. ES private fields (`#x`) don't survive a transfer: after
   `Object.setPrototypeOf`, every access to them throws a `TypeError`.
3. `hook()` ops (`codegenerator/Code.ts`) are closures, but `link()` runs them in the worker, so they're harmless
   as long as they only write data (`catchBlockInfoList` already does, `CatchBlockInfo` is plain data).
4. `JavaMethod.callbackAfterCodeGeneration`; on library members only: `constantFoldingFunction` and
   `documentation` (`() => string` from `JRC`).
5. `JavaCompiledModule.file` (`CompilerFile` holds a monaco model) and the `moduleManager` back reference.
6. Singletons compared by identity: `EmptyRange.instance` (e.g. `Step.setRangeStartIfUndefined`),
   `ThisType.this()`, and the primitive types of the `SystemModule`.

### 1.4 Library declarations (`__javaDeclarations`)

There are 202 classes with 2263 declarations (1444 of them have `JRC` comments). Your idea of serializing only the
declarations and building the types inside the worker works, with these caveats:
- `native`/`java` are functions. The worker only needs to know whether they exist
  (`hasImplementationWithNativeCallingConvention`, ...). Installing them into the TS class is runtime binding and
  belongs to the main thread.
- `comment` is a lambda. The worker doesn't need it: hover and completion read the main thread's library objects.
- `constantFoldingFunction` (`MathClass`, `PrimitiveStringClass`): some of them close over module functions
  (`compareTo`), so `Function.toString()` is no option. Move them into a pure module the worker can import, and
  reference them by key.
- `constantValue` is mostly primitive, but `BooleanClass.TRUE/FALSE` are objects. Enum values come from
  `klass.values` (`EnumClass` instances) and become `JavaField.initialValue`.
- `LibraryDeclarationParser` also reads the TS classes themselves:
  - the base enum type via the TS prototype chain (`Object.getPrototypeOf(Object.getPrototypeOf(klass)).type`);
  - `klass.isPrimitiveTypeWrapper`;
  - `klass.name`.
- Templates are already plain strings (they're computed when the module loads, e.g. `StringClass.compareStrings.name`).

### 1.5 What the worker would import

- `SystemModule` imports 185 modules: all runtime classes, including pixi, three.js and p5 classes. Some of them
  need the DOM when they're loaded, and they would bloat the worker bundle.
- Value imports of `monaco-editor` in `JavaCompiledModule`, `StatementParser`, `TokenIterator`, `CompilerFile`,
  `BreakpointManager` and `Quickfix`. They are mostly used only as types.
- The code generator imports:
  - `ObjectClass` (for `ObjectClass.prototype.beforeEnteringSynchronizedBlock.name`);
  - `Thread` (`Helpers` builds its strings from `Thread.prototype.X.name`);
  - `SystemModule` (`instanceof` in `insertJsonMethods`);
  - `JsonTool`;
  - `SettingsStore` (client code). Only two settings are read:
    `compiler.equalityOperatorForStringsCompares` and `compiler.shadowedSymbolErrorLevel`.
- Compiler messages use `lm()`, so the worker needs the current UI language.

### 1.6 Global state

- `TypeFactory` caches, and `TypeFactory.objectType ??= ...` (the first library manager wins).
- `resetRegisterCounter()` and other counters.

In the worker this is harmless. In the round-trip test mode, however, the worker side and the main side run in one
process (and vitest runs with `isolate: false`), so this state has to be set per compilation instead of once.

## 2. Options

### 2.1 Worker compiles, main thread mirrors the model (recommended)
- All consumers stay as they are, including the synchronous REPL.
- Cost: the transfer itself plus rehydration on the main thread, which is linear in the size of the model. It is
  much cheaper than compiling, as long as the AST and the tokens stay in the worker and steps become functions
  lazily.

### 2.2 Worker as a language server (as with pyright for Python)
- The main thread would only get the executable, and every provider would ask the worker.
- Not recommended now:
  - All providers would have to be rewritten.
  - REPL and watch/hover evaluation need types and symbol tables synchronously.
  - The runtime needs type objects anyway.
- Possible later, step by step (phase 7). `JavaCompletionService` already doesn't need `IMain`.

### 2.3 Worker only for error markers, main thread compiles on demand
- Doubles the CPU work, and the main thread still blocks whenever it compiles. Rejected.

### 2.4 How this relates to the suggestions in the task
- *"Refactor the compiler to use only serializable data structures":* only partly needed. The type classes can
  stay classes, because prototypes are restored after the transfer. What has to go are functions/closures in the
  model (1.3), ES private fields in transferred classes, and runtime classes during compilation.
- *"Serialize `__javaDeclarations`":* yes, with the caveats in 1.4.
- *"Serialize steps before `compileToJavascriptFunction`":* yes. In addition, the step attachments (classes of
  lambdas and anonymous classes) must become data.
- *"Generate the javascript classes on the main thread":* yes. The code generator only describes them
  (`RuntimeClassDescriptor`), and a `RuntimeClassBuilder` on the main thread builds them. `MemberBuilder` and
  `InheritanceChecker` have to stop touching runtime classes, too.
- *"Library classes have to be compiled once on the main thread":* yes. The worker builds its own library model
  from the same data, and both models must be **isomorphic**, which is checked with a fingerprint (3.3).

## 3. Target architecture

```
 main thread                                             worker
 ───────────                                             ──────
 JavaCompiler (facade, same API/events)
   │ init: language, settings snapshot,
   │       LibraryClassSource[] ───────────────────────▶ library model built from data
   │                                                      (+ library object table, fingerprint)
   │ compile: changed texts + versions ────────────────▶ Lexer → Parser → TypeResolver → CodeGenerator
   │                                                      (+ quickfix helpers), cancellable
   │ ◀──────────────── result: errors + data-only model (types, members, symbol tables, positions,
   │                   programs with step source, RuntimeClassDescriptors, step attachments)
   ▼
 ModelRehydrator (restore prototypes, swizzle library/singleton/file refs)
 RuntimeClassBuilder (runtime classes, stubs, lambda objects, step attachments)
 Step functions (lazily, one new Function per program)
 → JavaExecutable, error markers, "compilationFinishedWithNewExecutable"
```

### 3.1 Worker
- Holds a `JavaModuleManager` across compilations, like today's main thread.
- Holds its own `CompilerFile` replacement (id, name, text, version).
- Gets a `CompilerSettings` snapshot instead of `SettingsStore`.
- Keeps `CompilingProgressManager` only to stay cancellable: `interruptIfNeeded` yields, sees a newer request or a
  cancel request, and throws `CompilingProgressManagerException` (the code for that is already there, commented
  out). On cross-origin isolated pages, a `SharedArrayBuffer` flag can replace yielding.
- Runs the post-compile helpers that need the AST (`GenerateGetterAndSetterQuickfixHelper`, `SemicolonInserter`
  if it needs AST/tokens) and transfers their quickfixes.

### 3.2 Protocol (`compiler/java/webworker/JavaCompilerProtocol.ts`)
- Main → worker:
  - `init {language, settings, librarySources, libraryFingerprint}`
  - `setLibraries` / `setSettings` / `setLanguage`
  - `compile {requestId, changedFiles: {id, name, text, version}[], removedFileIds}`
  - `cancel {requestId}`
- Worker → main:
  - `compiled {requestId, compiledVersions, model}`
  - `cancelled` / `internalError {message, stack}`
  - optional: `errors {requestId, errorsPerFile}`, sent before the large model so that error markers show up
    sooner.
- One worker per `JavaCompiler` instance in v1. With many embedded IDEs on one page, one shared worker with a
  session per instance and one library model per library set is worth it later (as `PythonHosts.getHost()` does).

### 3.3 Library model on both sides
- `LibraryClassSource` (data only): name, name of the TS superclass, declarations without functions/comments
  (flags instead), `constantFoldingKey`, JSON-safe constant values, enum value names/ordinals,
  `isPrimitiveTypeWrapper`. The main thread builds it once per library set from the TS classes.
- `LibraryDeclarationParser` is split in two:
  - type building, whose input is `LibraryClassSource` (main thread and worker);
  - `LibraryRuntimeBinder` (main thread only): installs native/java functions and wrapper functions, constants,
    enum values, `klass.type` and `runtimeClass`.
- **Library object table:** a deterministic walk over the library model, starting from the typestore in insertion
  order, numbers every object: types, methods, parameters, fields, type variables, and parameterized/array types
  created while parsing. Both sides compute the same table, and the worker sends its fingerprint (count plus a hash
  of kinds and identifiers). If the fingerprints differ, fall back to compiling in process and log it.

### 3.4 Transfer format
- A `TransferableClasses` registry (class id → constructor, excluded fields, e.g. `runtimeClass`, `ast`, `tokens`,
  `run`, `file`).
- The worker side (`ModelSerializer`):
  - tags every object of a registered class;
  - replaces library objects with `{$lib: index}`, singletons with `{$singleton: "EmptyRange" | ...}`, and files
    with `{$file: id}`;
  - stops with a precise path on any function or unregistered class instance, in dev builds and in tests.
- `postMessage` uses structured clone, which keeps cycles, shared references and `Map`s keyed by objects (usage
  trackers). There is no need to write a graph encoder.
- The main side (`ModelRehydrator`): one walk that restores prototypes with `Object.setPrototypeOf`, resolves
  `$lib`/`$singleton`/`$file`, and sets back references (`module.moduleManager`).
- Not transferred: AST and tokens. The few main thread users get data computed in the worker instead:
  - `JavaExecutable`: the static-init order (top-level types in declaration order, `staticConstructorsDependOn`)
    and the `@Inject` dependencies;
  - `getClassWithStartableMainMethod`: a precomputed flag;
  - `mainClass` → its type.
- Rule for transferred classes: no ES private fields (`#x` → `private _x`), and no functions in instance fields.

### 3.5 Runtime class descriptors
`NonPrimitiveType.runtimeClassDescriptor`, data only:
- kind (class/enum/interface/lambda/anonymous), base type;
- static and prototype field values;
- method stubs: `{names[], method, isStatic, convention: "java" | "constructor", isEmpty}`;
- default method copies: `{fromInterface, name}`;
- `json: boolean`, `enumValuesMethod: boolean`;
- for lambdas/anonymous classes: `invisibleFieldIdentifiers`, `hasOuterParameter`.

Step attachments are data, too: `step.classAttachments: {property, type, instantiate}[]`.

`RuntimeClassBuilder` (main thread):
- builds the runtime classes of the given modules in dependency order (base classes and interfaces first);
- installs the stubs;
- copies default methods;
- creates the instances of lambdas without captured state;
- resolves the step attachments;
- sets `runtimeClass.type`;
- fills the `classObjectRegistry`.

The in-process compiler, the REPL (`JavaReplCodeGenerator`) and the test runner use the same builder, so there is
only one code path.

### 3.6 Programs and steps
- Steps travel with `codeAsString`, range, `catchBlockInfoList` and `finallyBlockIndex`.
- The main thread creates the step functions lazily, when a program is first pushed (`Thread.pushProgram`), or in
  one `new Function` per program that returns all its step functions. Thousands of separate `new Function` calls
  are expensive.
- `Step.setBreakpoint` must work on steps that don't have a function yet (compile before swapping `run`).

### 3.7 Versions, dirty flags, running programs
- `Module.setDirty(false)` currently uses the file's *current* version. In worker mode it must store the version
  that was sent (`compiledVersions`).
- Only one compilation runs at a time. A new edit cancels the running compilation or queues behind it
  (`triggerCompile` keeps its timing).
- While a program is running, rehydration and runtime class building are postponed until it stops (as today,
  depending on `editor.stopRunningProgramOnWhenEditingSourcecode`). Error markers may be updated earlier.
- The main thread applies the result module by module and yields in between (`CompilingProgressManager` on the
  main thread).

### 3.8 Modes
- Setting `compiler.java.runInWebworker` (default "no" until the GUI tests pass).
- If the worker can't be created or reports a fingerprint mismatch or an internal error, fall back to compiling in
  process.
- Tests compile in process; round-trip mode (phase 4) also covers the transfer.

## 4. Phases

Every phase can be merged on its own and leaves all tests green.

**Phase 0: baseline**
- Log per-phase times (lex/parse, TypeResolver phases, codegen, `compileToJavascriptFunctions`, class registry,
  markers) on a large workspace, e.g. a large student project or a generated one.
- Set targets: typing in a large project must not block for more than ~50 ms on the main thread.

**Phase 1: runtime classes from descriptors (no worker yet)**
- Add `RuntimeClassDescriptor`, step attachments and `RuntimeClassBuilder`.
- Remove all `runtimeClass` writes and reads from `MemberBuilder`, `InheritanceChecker`, `CodeGenerator` and
  `InnerClassCodeGenerator`, together with `callbackAfterCodeGeneration`.
  - `InheritanceChecker` decides "default method code exists" from the method data, not from the prototype.
- `JavaCompiler.compileIfDirty`, `JavaRepl` and `JUnitTestFramework` call the builder.
- Verify: all Java tests, completion tests, and GUI checks of the disassembler, `Actor` listeners (`isEmpty`),
  `toJson`/`fromJson`, lambdas, anonymous classes, default methods, enums and DI.

**Phase 2: library model from data**
- Add `LibraryClassSource`, `describeLibraryClass(klass)`, split `LibraryDeclarationParser` into type building and
  `LibraryRuntimeBinder`, and add `ConstantFoldingFunctions.ts`.
- Decide how to handle non-JSON constant values (e.g. treat them as non-constant on both sides, so that the code
  doesn't depend on the mode) and library enum constants (check whether they can end up in `snippet.constant` or
  in generated code).
- Add `LibraryObjectTable` and its fingerprint.
- Test: model A from the TS classes, model B from `structuredClone(sources)` → identical tables.

**Phase 3: compiler core that can run in a worker**
- Replace the monaco value imports with `import type`.
- `SettingsStore` → `CompilerSettings`.
- `Helpers`/`ObjectClass` names → string constants, plus a unit test that compares them with
  `Thread.prototype.X.name`.
- Replace `instanceof SystemModule` with a flag.
- Separate the types of the system module (primitive types, `string`) from its list of runtime classes.
- Worker entry `JavaCompilerWorker.ts` plus a vitest test with `// @vitest-environment node` that imports it; it
  fails if a module needs the DOM when it's loaded.
- Build check: the worker chunk contains no pixi, three, p5 or monaco, within a size budget.

**Phase 4: model transfer and round-trip mode**
- `TransferableClasses`, `ModelSerializer`, `ModelRehydrator`; remove private fields from transferred classes; add
  the data that replaces the AST (3.4).
- Make the global state from 1.6 per compilation.
- `JavaTestHarness` round-trip mode (env variable or a second vitest project): compile with the worker-side
  library model → serialize → `structuredClone` → rehydrate against the main model → `RuntimeClassBuilder` → run.
  All Java tests and completion tests (on the rehydrated module) run through it.
- **Go/no-go:** on the large workspace, measure serialize, clone, rehydrate and build against the compile time
  from phase 0. If the main thread's share is too high: leave out more (e.g. send inlay hints and quickfixes
  lazily), rehydrate lazily, or pull phase 6 forward.

**Phase 5: worker and protocol**
- `JavaCompilerProtocol.ts`, `JavaCompilerWorkerHost` (`?worker&url` + `createWorkerCrossOriginSafe`), the
  `JavaCompiler` facade with the setting and the fallback, versions/cancellation (3.7), chunked apply and lazy step
  functions.
- Fix or delete `BaseWebworker`/`WebworkerWrapper` and the stubs in `webworker/`.
- Embedded build: the worker is a separate asset; the embedded JS/CSS file names stay unchanged; check loading
  from another origin.
- Playwright GUI tests (IDE and embedded):
  - typing in a large project stays responsive;
  - start, stop, step, breakpoints;
  - REPL, hover and watch while paused;
  - class diagram, test runner, rename/references;
  - switching libraries and languages.

**Phase 6: incremental transfer**
- Send only the modules that were compiled again. References to objects of unchanged modules use persistent ids
  (an object table per module on both sides, like the library table).
- First list the cases where compiling dirty modules changes objects of clean modules
  (e.g. `registerChildType`, `staticConstructorsDependOn`).

**Phase 7 (optional): code intelligence in the worker**
- Move providers into the worker one at a time, starting with completion, to make the mirror smaller.

## 5. Tests
- All existing Java and completion tests, in process **and** in round-trip mode (phase 4 on).
- Unit tests: library tables are isomorphic; `Helpers` constants; the worker entry loads without a DOM; the
  serializer rejects functions and unregistered classes.
- Playwright for the worker, cross-origin loading of the embedded IDE, and GUI behavior.

## 6. Risks and open questions
- **Rehydration might eat up the gain** → measure early (phase 4). AST/tokens stay in the worker; step functions
  are created lazily; transfer becomes incremental (phase 6).
- **Memory:** the model exists twice (worker plus mirror). Check with several embedded IDEs on one page.
- **Hidden closures, private fields and global state** will turn up. The round-trip mode catches most of them
  before a worker exists.
- **Identity:** structured clone keeps identity within a message. Code that compares objects of the model with
  `==` across compilations needs the persistent ids from phase 6.
- **Library enum constants and object constants** (1.4) have to be decided in phase 2.
- **Determinism of the library table:** same declarations and same order on both sides. Changing the library
  selection (`setLibraries`) means a new init in the worker.
- **Debugging:** compiler exceptions now happen in the worker. `internalError` has to carry the stack and the file
  to the main thread's console, as `Program.compileToJavascriptFunctions` does today.
