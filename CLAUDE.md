# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A browser-only IDE for a large subset of Java (plus a small educational assembly language and Python): lexer, parser, type resolver, code generator, interpreter and debugger are all TypeScript running in the browser (Python programs are run by Pyodide, see "Python" below). It ships in two variants built from the same sources:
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
npx vitest run --config vitest.config.ts src/test/python/BasicsTest.py      # one Python test file
npx tsc                # type check only (noEmit)
```

The IDE dev server (`vite.config.ts`, `server.headers`) sends `Cross-Origin-Opener-Policy`/`Cross-Origin-Embedder-Policy`, so pages are cross-origin isolated (Python then uses SharedArrayBuffer, see "Python"). Consequences: everything loaded from other origins needs CORS or a `Cross-Origin-Resource-Policy` header (e.g. the VIDIS script in `index.html`), and worker scripts need the COEP header themselves. `vite.plugin-python.ts` copies `server.headers` onto every response, because vite leaves them off "304 Not Modified" responses (a page cached before the headers were added would otherwise stay non-isolated). For other configs (`npm run dev-embedded`) set `CROSS_ORIGIN_ISOLATION=1` to get the headers.

On Windows from Claude Code's Bash tool, run tests as described in "Running tests from the Bash tool" below.

`deploy`/`build-deploy` upload via SSH (`src/development/ZipAndUpload.js`) — don't run them unless asked. There is no active ESLint config (`eslint.config.js1` is disabled, and the ESLint packages are not installed). `tsconfig.json` has `strict: false` and `moduleResolution: "bundler"`.

TypeScript is 7.x, the native Go compiler: `tsc` is only a CLI. The `typescript` package has no JavaScript API (`import ... from "typescript"` yields nothing usable), so tools that need it (typescript-eslint, madge, ...) won't work with it. Since 7.0, `@types/*` packages are no longer loaded automatically (`types` defaults to `[]`), and package subpaths are resolved via their `exports` map (e.g. `three/examples/jsm/controls/OrbitControls.js` needs the `.js`).

## Tests

Tests are data-driven, not hand-written vitest cases:
- Every `src/test/java/*.java` file is a vitest test file of its own (`include` in `vitest.config.ts`), so the files run in parallel and are reported separately. The plugin `javaTestFilePlugin` in `vitest.config.ts` turns each `.java` file into a module that passes its source to `runJavaTestFile` in `src/test/JavaTestHarness.ts`. The harness splits the source at `/**::` markers. Each block is one test: the first comment line is the title, and an optional JSON object in the header comment gives `expectedOutput`, `expectedCompilationError(s)` (`{id, line}` — error ids from the compiler messages), `expectedWarnings` (array of `{id, line}`), and `libraries` (e.g. `["nrw"]`, `["niedersachsen"]`, `["gng"]`). `line` is relative to the block: the `/**::` line is line 1.
- Block bodies are top-level Java statements (main program) plus classes; they use the built-in `assertEquals`/`assertTrue`/... functions, which report through `ViteTestAssertions`. The test compiles with `JavaCompiler`, then runs via `Interpreter.runMainProgramSynchronously()`.
- While a block runs, the harness also checks every method return: the method's part of the thread stack must contain exactly `this`, parameters and local variables (the main program also holds the main class). Values left over by generated code or by runtime library methods fail the test with `Operand stack not balanced`.
- `src/test/AssemblyTests.test.ts` does the same for `src/test/assembly/*.asm`, but as a single test file.
- `src/test/python/*.py` work like the Java files (plugin `pythonTestFilePlugin`, harness `src/test/PythonTestHarness.ts`): blocks start with a docstring `"""::`, the first line after it is the title, an optional JSON object in the docstring gives `expectedOutput` (exact stdout), `expectedError` (`{type, line}`, uncaught exception; `line` relative to the block), `input` (lines returned by `input()`). Without `expectedError` the program must end without uncaught exception, so plain `assert` statements are the assertions. Programs run through the whole stack (PythonCompiler, Interpreter, PythonRuntime) with Pyodide loaded once per vitest worker from `node_modules/pyodide`, in process and in blocking mode "basic" (no pausing). Libraries a test imports are loaded before it runs (`PythonEngine.loadImportedPackages`) from `src/compiler/python/pyodide-packages` (`packageBaseUrl`), never from the CDN; libraries imported only while a program runs (computed names) can't be loaded in mode "basic".
- `vitest.config.ts` sets `isolate: false` and a `threads` pool with at most 4 workers, so each worker imports the compiler only once. Test files therefore share module state.
- To add a regression test for a compiler/runtime bug, add a `/**::` block to the fitting `.java` file in `src/test/java/`.
- Warnings are only checked in blocks that have `expectedWarnings`: then every warning must be listed and every listed warning must occur (`"expectedWarnings": []` asserts that there are no warnings). Without the field, warnings are ignored. Infos are never checked. Warnings without an `id` in `JavaCompilerMessages` get the id `"no id"`.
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

The code generator emits JavaScript source as a flat list of operations (`Code` in `codegenerator/Code.ts`: strings, `STEP` boundaries, `Label`s and jumps, source ranges, hooks); `link()` cuts it into `Step`s. Each `Step` is turned into a JS function via `new Function(thread, stack, stackBase, code)` (`src/compiler/common/interpreter/Step.ts`). A step returns the index of the next step, which makes single-stepping, breakpoints (swap `run` function), threads and speed control possible.

Terms compile to an `Expr` (`codegenerator/Expr.ts`): `pre` code to run first (may contain step boundaries, e.g. after calling a method with java calling convention, whose return value is then `__s.pop()`) plus a JS `value` expression, which is evaluated in the step where `pre` ends. Combine terms with `combine`/`apply` (template like `"Math.max(§1, §2)"`) rather than concatenating values: it keeps Java's left-to-right evaluation order by pushing earlier values onto the stack when a later term has `pre` code. Assignable terms whose location depends on other terms (`obj.field`, `a[i]`) carry a `place`, so assignments, `++`/`--` and compound assignments evaluate object and index before the right side. Statements compile to `Code` that starts with `STEP`; `toStatement` discards a term's value (`__s.pop()` becomes a `cleanup` op, which shares the next statement's step).

Compilation can also run in a web worker (`compiler/java/webworker/`). Monaco editor integrations (completion, hover, signature help, quickfixes, rename, references) live in `compiler/java/monacoproviders/` and work on the compiler's module/type data.

### Language-agnostic layer (`src/compiler/common/`)
`Compiler`, `Executable`, `Module`, `Error`, the `interpreter/` (`Interpreter`, `Scheduler`, `Thread`, `Program`, `Step`), `debugger/`, `repl/` (console window), `testrunner/`. Java, assembly (`src/compiler/assembly/`) and Python (`src/compiler/python/`) plug into this. Languages are registered in `ProgrammingLanguageManager` (`ProgrammingLanguageData` holds name, file suffix, monaco language id, workspace icons); assembly and Python are only offered for new workspaces if the settings `programmingLanguages.ByAssembly.enabled` / `programmingLanguages.Python.enabled` are "yes".

### Python (`src/compiler/python/`)
- Programs are executed by Pyodide (CPython compiled to WebAssembly) in a web worker per IDE instance (`runtime/worker/PythonWorker.ts` → `runtime/PythonEngine.ts`; main thread side `runtime/PythonWorkerHost.ts`). Python helper modules live in `runtime/scripts/*.py` (imported `?raw`, written into Pyodide's file system): `ide_runner.py` runs a program and prepares errors, `ide_debugger.py` implements breakpoints, pausing, single steps and paced execution with `sys.monitoring` (no overhead at full speed without breakpoints).
- The engine must block while paused or waiting for input. Blocking modes (`PythonProtocol.ts`): "sab" (SharedArrayBuffer + `Atomics.wait`, only on cross-origin isolated pages; the main thread reaches running Python through Pyodide's interrupt buffer: SIGINT stops, signal 10 makes a python signal handler read the control state), "jspi" (`pyodide.ffi.run_sync`, line events always on, the engine yields every ~30 ms to receive messages; ~4x slower), "basic" (neither: no pausing, no input, stop terminates the worker). Stop falls back to terminating the worker after 2 s; the next run loads a new one.
- Interpreter integration: a python program is one `PythonStep` whose run function calls `PythonRuntime.executeStep`. The thread carries the runtime in `Thread.externalRuntime` (`common/interpreter/ExternalRuntime.ts`); Interpreter and Scheduler delegate pause, step over/into/out, "pause at first statement" and the program pointer position to it, and the runtime calls `Interpreter.pauseAtExternalRuntimePosition()` when the program has stopped. At full speed the step function returns `ThreadState.yieldUntilNextTick` (polls once per timer tick); with a speed limit each interpreter step grants the engine a permit for one line ("paced mode"). Breakpoints are stored in `PythonModule` (not by swapping step functions) and forwarded to a running engine.
- If the start file ends with an expression statement (not a constant), `ide_runner.py` prints its `repr` unless it is `None` (like Python's interactive mode/Jupyter); `PythonCompiler` drops pyright's `reportUnusedExpression` warning for it.
- Python files without a dot in their name (in a Python workspace every file without known suffix is a Python file) are handed to Pyodide and pyright as `<name>.py`, so other files can import them (`PythonCompiler.#collectRunFiles`; not if `<name>.py` exists as well). `RunFile.path` is that path, `RunFile.displayPath` the name in the IDE (used for error links, call stack, traceback text); the engine adds a symlink `<name>` → `<name>.py` so that `open("<name>")` still works.
- Debugger view (`debugger/PythonDebugger.ts`): variables, watch, files, call stack. At a pause the engine only sends the call stack; the view requests variables, children of values (`ref`) and watch expressions with `PythonRuntime.requestDebugInfo` while the program stays paused (`DebugCommand.Request`, shared buffer `request` in mode "sab", `debugRequest` message in mode "jspi"), answered by `runtime/scripts/ide_inspect.py`. Values can be edited as in the Java view (request "set"): the entered text is a python expression, evaluated in the selected frame; then the whole view is refreshed. Only values in a replaceable place (variable, list element, dict value, attribute) whose short repr is complete get an `edit` id: reprlib's `fillvalue` is a sentinel character that marks omissions, so a truncated "..." never ends up in a new value.
- `PythonCompiler` doesn't compile: modules are always startable when not dirty (Python reports syntax errors itself). Errors/warnings come asynchronously from the language server browser-basedpyright (`languageserver/`, one worker per page, minimal JSON-RPC client; each IDE instance opens its files under `file:///ideN/`, each document is also created in pyright's virtual FS via `pyright/createFile` so imports between files resolve). Monaco providers (`monacoproviders/`) translate completion, hover, signature help, definition, references, highlights and rename to LSP requests. Syntax highlighting is monaco's built-in `python` language.
- Libraries (`libraries/PythonLibraries.ts`): Pyodide packages a program can import. They aren't activated per workspace (`workspace.settings.libraries`/embedded `libraries` are ignored for Python): `runtime/scripts/ide_imports.py` finds the imports of all project files with `ast` before the run, and a finder at the end of `sys.meta_path` loads libraries imported while the program runs (computed names, pandas importing matplotlib), which needs JSPI (`run_sync`), so programs run via `callPromising` whenever JSPI is available, also in mode "sab"; without JSPI such libraries are loaded after the run and the user is asked to start again. Their wheels (plus dependencies) lie in `src/compiler/python/pyodide-packages/` (~40 MB), downloaded from Pyodide's CDN by `node src/development/DownloadPyodidePackages.js`: run it after changing the libraries or updating the npm package `pyodide` (file names are given by `pyodide-lock.json`). The IDE never uses the CDN; the build copies the wheels unchanged to `assets/pyodide/` (`isPyodideAsset`, imported with `?url&no-inline` so that small wheels aren't inlined). The language server gets `__getattr__` stubs for them (`PythonLibraryStubs.ts`). `PythonLibrary.kind` is meant to be extended for libraries written in TypeScript.
- pygame (`runtime/pygame/`, `runtime/scripts/ide_pygame.py`; Pyodide package `pygame-ce`): SDL needs `screen`, `document` and a canvas, which a worker lacks; without them the first `pygame.init()`/`pygame.key.key_code()` is a fatal error that kills Pyodide, so `PygameEngineSupport` installs substitutes when the engine is created. `ide_pygame.py` is imported by a post import hook (`ide_imports.add_post_import_hook`) right after pygame's first import and replaces `display.set_mode/flip/update` (frames go as `ImageBitmap`s to the main thread, WebGL2 converts the raw surface), the event/key/mouse functions (input from the IDE: ring buffer `pygameEvents` in shared memory in mode "sab", messages otherwise), `time.Clock/wait/delay` (interruptible sleep) and `time.set_timer` (not implemented for WASM, emulated). `PygameScreen` (a `GraphicSystem` registered with `GraphicsManager`) shows the frames in `.jo_graphics` like Java's `World` and takes keys from `KeyboardManager` and mouse events from its canvas. pygame stays imported between runs; `ide_runner` calls `begin_run`/`end_run` (`pygame.quit()`). No sound (the mixer needs audio threads).
- `spritelibrary` (`runtime/scripts/spritelibrary.py`, library kind "ide": a module of the IDE, installed by `PythonEngine`; importing it loads pygame-ce): `spritelibrary.load(SpriteLibrary.Plattforms, 10)` returns the same image as Java's `new Sprite(x, y, SpriteLibrary.Plattforms, 10)` as `pygame.Surface`. The worker reads the IDE's spritesheet (`assets/graphics/spritesheet.png` + `.json.txt`, URLs in `EngineConfig.systemSpritesheet`) with a synchronous XMLHttpRequest the first time a program needs it (tests: `EngineResources.readBinary` reads files) and writes it into Pyodide's FS (`pygame.image.load` can't read a `BytesIO`); the workspace's spritesheet (`GraphicsManager.pixiSpritesheetData`/`pngImageData`) goes with the run request when it changed (`PythonHost.sentUserSpritesheet`). Functions of the JS module `ide_pygame_ctl` must return `undefined`, not `null`, for `None` (Pyodide converts `null` to `jsnull`).
- Build: Pyodide's runtime files are imported `?url` and keep their names in `assets/pyodide/` (`isPyodideAsset` in `vite.plugin-python.ts`), the pyright worker is an asset as well. In dev, `vite.plugin-python.ts` serves them unprocessed from `node_modules`. Workers are created with `createWorkerCrossOriginSafe` (`src/tools/WorkerTools.ts`) so the embedded IDE also works when loaded from another origin (its server must then allow CORS).
- `embedded_python.html` is the dev test page for the embedded variant.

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
