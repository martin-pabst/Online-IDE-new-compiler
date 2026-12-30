# Python support in the Online-IDE

This document describes how Python was integrated into the IDE: which parts are involved, how the IDE,
**Pyodide** (CPython compiled to WebAssembly) and **browser-basedpyright** (the Python language server) are
wired together, and what happens in typical scenarios (start, stop, pause, single steps, input, graphical
output).

All Python-specific code lives in `src/compiler/python/`. A few small, language-independent hooks were added
to the common interpreter layer (`src/compiler/common/interpreter/`), see section 3.

---

## 1. Overview

Java and assembly programs are executed by the IDE's own interpreter: the compiler generates JavaScript
"steps" and the `Scheduler` calls them. Python programs are different: they are executed by Pyodide, i.e. by a
real CPython interpreter. Pyodide runs in a **web worker**, so an endless loop in a student's program can't
freeze the page. The interpreter of the IDE still "runs" the program, but its only step does nothing more than
drive the worker.

Editor support (errors, completion, hover, rename, ...) doesn't come from an own compiler either, but from
**basedpyright**, which runs in a second web worker and speaks the Language Server Protocol (LSP).

```
 Main thread (page)                                               Web workers
 ──────────────────                                               ───────────

 PythonLanguage ──registers──> Monaco providers ─┐
        │                    (completion, hover, │  LSP requests (JSON-RPC
        │                     rename, ...)       │  via postMessage)
        ▼                                        ▼
 PythonCompiler ──documents──> PythonDocuments ──> PythonLanguageServer ═══> pyright.worker.js
   │    ▲                                              │                    (browser-basedpyright)
   │    └──────── diagnostics (module.errors) <────────┘
   │
   │ creates
   ▼
 PythonExecutable ── PythonModule ── PythonStep
                                         │ run function
 Interpreter / Scheduler ── Thread ──────┘
        ▲                    │ externalRuntime
        │ pauseAtExternal-   ▼
        │ RuntimePosition  PythonRuntime ── PythonWorkerHost ═══> PythonWorker.ts
        └──────────────────(one per run)    (one per page)        └─ PythonEngine
                                │                                     ├─ Pyodide
                                │  messages + SharedArrayBuffer       ├─ module ide_ctl (JS)
                                └─────────────────────────────────────┘  └─ ide_runner.py,
                                                                            ide_debugger.py, ...
```

| Part | File(s) | Task |
|---|---|---|
| Language | `PythonLanguage.ts` | registers Monaco providers, creates one `PythonCompiler` per IDE instance, shows/hides tabs, lists the libraries in the workspace settings |
| "Compiler" | `PythonCompiler.ts`, `PythonModule.ts`, `PythonExecutable.ts` | keeps one module per `.py` file, syncs files with the language server, creates executables and runtimes |
| Language server | `languageserver/*` | starts basedpyright, JSON-RPC client, document synchronisation, library stubs |
| Monaco providers | `monacoproviders/*` | translate Monaco requests into LSP requests |
| Runtime (main thread) | `runtime/PythonRuntime.ts`, `PythonWorkerHost.ts`, `PythonHosts.ts` | one `PythonRuntime` per program run; implements the interpreter's `ExternalRuntime` interface |
| Engine (worker) | `runtime/worker/PythonWorker.ts`, `runtime/PythonEngine.ts` | loads Pyodide, runs programs, implements the blocking functions of module `ide_ctl` |
| Python helpers | `runtime/scripts/*.py` | `ide_runner.py` (run, errors, `input`, `sleep`), `ide_imports.py` (loads imported libraries), `ide_inspect.py` (data for the debugger view), `ide_debugger.py` (breakpoints, stepping, pause, paced mode), `ide_plot.py` (matplotlib), `ide_pygame.py` (pygame, see 6.7) |
| Protocol | `runtime/PythonProtocol.ts` | message types and shared memory layout between main thread and engine |
| Libraries | `libraries/*` | catalogue of the Pyodide packages programs can import |
| Debugger view | `debugger/PythonDebugger.ts` | variables, watch expressions, files and call stack of the paused program (see 6.8) |
| Console (REPL) | `repl/PythonRepl.ts`, `repl/PythonReplValuePresenter.ts` | executes statements typed into the console tab (see 6.9) |

---

## 2. Registration as a programming language

`ProgrammingLanguageData` got an entry for Python. It uses Monaco's built-in `python` language (Monarch
tokenizer, indentation rules after `:`), so syntax highlighting needs no own code:

```ts
Python: {
    name: "Python",
    // monaco's built-in python language (Monarch tokenizer, indentation rules)
    monacoLanguageSelector: "python",
    fileEndingWithOutDot: "py",
    translatedName: () => "Python",
    workspaceCssClass: (withRepository: boolean) => withRepository ? "img_workspace-python-repository" : "img_workspace-python"
}
```

`ProgrammingLanguageManager` instantiates `PythonLanguage` like the other languages and offers it for new
workspaces only if the user setting `programmingLanguages.Python.enabled` is `"yes"` (default `"no"`, like
assembly). `FileTypeManager` maps `.py` to the icon `img_file-python`, `Main`/`MainEmbedded` create a
`PythonDebugger` for debugger type `"python"`.

The constructor of `PythonLanguage` runs once per page (also for pages which never use Python), so it is
cheap: it only registers the Monaco providers and the factory for engine hosts. Pyodide and the language server
are loaded when a Python workspace is opened (`enable`):

```ts
public enable(main: IMain) {
    // hide tabs Python doesn't use: disassembler ("Code"), memory (the console, test runner and class diagram
    // tabs are shown because PythonLanguage registers a repl, a test framework and a class diagram provider,
    // see 6.9 - 6.11)
    ...
    (<PythonCompiler>this.getCompiler(main)).enableLanguageServer();

    // load pyodide in the background so that the first program starts quickly (only once per page: all IDE
    // instances share the engine)
    setTimeout(() => {
        if (main.getCurrentProgrammingLanguage() == this) {
            PythonHosts.getHost()?.ensureReady().catch(() => { });
        }
    }, 1500);
}
```

---

## 3. Integration into the interpreter

### 3.1 One step that drives an external runtime

The interpreter (`Interpreter`, `Scheduler`, `Thread`) works with `Program`s consisting of `Step`s; each step
is a JavaScript function returning the index of the next step. For Python, a program has exactly **one**
step, the `PythonStep`. It contains no generated code; it calls the `PythonRuntime` of the thread:

```ts
export class PythonStep extends Step {

    constructor(module: PythonModule) {
        super(0, module);
        this.run = (thread: Thread) => {
            const runtime = thread.externalRuntime as PythonRuntime | undefined;
            if (!runtime) return 0;
            return runtime.executeStep(thread);
        }
    }

    setBreakpoint(lineNumber: number, clearBreakpointAfterReached: boolean = false) {
        (<PythonModule>this.module).setBreakpoint(lineNumber, clearBreakpointAfterReached);
    }
    ...
}
```

`PythonModule.startMainProgram` (called by `Scheduler.init` when a program starts) wraps this step into a
`Program` and creates the runtime for this run:

```ts
startMainProgram(thread: Thread, setOneTimeBreakpointAtFirstVisibleLine: boolean): boolean {
    const program = new Program(this, undefined, "Main.main");
    // there's no generated code to compile:
    this.programsToCompileToFunctions.length = 0;
    program.addStep(this.step);

    const runtime = this.compiler.createRuntime(this, thread);
    if (!runtime) return false;
    if (setOneTimeBreakpointAtFirstVisibleLine) runtime.pauseAtFirstStatement();

    thread.pushProgram(program);
    return true;
}
```

### 3.2 The `ExternalRuntime` hook

The interpreter can't single-step a program that runs elsewhere. So a thread can carry an `ExternalRuntime`
(`common/interpreter/ExternalRuntime.ts`), and `Interpreter` and `Scheduler` delegate everything related to
the program position to it:

```ts
export interface ExternalRuntime {
    getCurrentPosition(): ProgramPointerPositionInfo | undefined;   // for the program pointer
    requestPause(): void;                                            // pause button
    step(kind: "into" | "over" | "out"): void;                       // step buttons while paused
    pauseAtFirstStatement(): void;                                   // start via "step into/over"
    getExecutedStatementCount?(): number | undefined;                // execution time message
}
```

```ts
// PythonRuntime.attach
thread.externalRuntime = this;
thread.callbackAfterTerminated = () => this.#requestStop();
```

The changes in the common layer are small:

```ts
// Thread.getCurrentPosition: the program pointer asks the runtime
if (this.externalRuntime) return this.externalRuntime.getCurrentPosition();

// Interpreter.pause
const externalRuntime = this.#getExternalRuntime();
if (externalRuntime) {
    // pausing takes effect as soon as the runtime calls pauseAtExternalRuntimePosition
    externalRuntime.requestPause();
}

// Interpreter: called by the runtime when the program has stopped at a statement
pauseAtExternalRuntimePosition() {
    if (this.#state == SchedulerState.running) {
        this.#pauseAtCurrentPosition();       // state "paused", program pointer, debugger view
    } else if (this.#state == SchedulerState.paused) {
        this.showProgramPointer(this.scheduler.getCurrentThread()?.getCurrentPosition());
        this.updateDebugger();
    }
}
```

`Interpreter.#executeStep` (step into/over/out) calls `externalRuntime.step(...)` when the program is paused,
and `Scheduler.init` calls `externalRuntime.pauseAtFirstStatement()` when a program is started by "step into".

### 3.3 Not wasting the main thread: `yieldUntilNextTick`

While Python runs at full speed in the worker, the step function has nothing to do. If it simply returned,
the `RunLoop` would call it thousands of times per timer tick. Therefore it calls `thread.yieldUntilNextTick()`: then
`Thread.run` returns `RunResult.yieldUntilNextTick`, and the scheduler stops executing steps until the next tick (every
33 ms).

So in free-running mode `PythonRuntime.executeStep` is called about 30 times per second; it notices finished
programs, speed changes and (in mode "sab") triggers the engine to flush its output buffer.

---

## 4. Pyodide: engine, worker and blocking modes

### 4.1 Worker and engine

`PythonWorkerHost` (main thread) creates the worker and sends it the configuration. All IDE instances of a page
share one worker (`PythonHosts.getHost()`): pages with many embedded IDEs would otherwise load Pyodide once per IDE
(~80 MB each, plus its libraries). The engine runs one program at a time, so when a program or console statement
starts, `PythonRuntime.#stopRunsOfOtherIdeInstances` stops the runs of the other IDE instances first (like their
stop button, with a hint in their output), and the new run waits until the engine is idle (`whenIdle`). Java
programs of other IDE instances keep running. The console's namespace and the project folder belong to the IDE
instance that ran last (`PythonHost.namespaceOwner`, set when a run is sent): another instance's console starts
with an empty namespace then, and doesn't request values of a namespace it doesn't own (see 6.9).
Pyodide's runtime files are imported with `?url`, so Vite delivers them in dev mode and copies them into the
build (`assets/pyodide/`, without hashes because Pyodide expects fixed names in one folder):

```ts
import pythonWorkerUrl from "./worker/PythonWorker?worker&url";
import pyodideAsmMjsUrl from "pyodide/pyodide.asm.mjs?url";
import "pyodide/pyodide.asm.wasm?url";
import "pyodide/python_stdlib.zip?url";
import "pyodide/pyodide-lock.json?url";
...
// SharedArrayBuffer (and Atomics.wait in the worker) are only available on cross-origin isolated pages
let useSharedBuffers = typeof SharedArrayBuffer !== "undefined" && globalThis.crossOriginIsolated === true;
...
const config: EngineConfig = {
    indexURL: new URL("./", new URL(pyodideAsmMjsUrl, document.baseURI)).href,
    // libraries (numpy, ...): wheels in src/compiler/python/pyodide-packages, imported with
    // import.meta.glob("../pyodide-packages/*.{whl,zip}", { query: "?url&no-inline", ... })
    packageBaseUrl: pyodidePackageUrls.length > 0 ? folderOf(pyodidePackageUrls[0]) : indexURL,
    mode: useSharedBuffers ? "sab" : "jspi",
    buffers: this.#buffers
};
worker.postMessage({ type: "init", config: config });
```

The worker (`PythonWorker.ts`) only loads Pyodide and forwards messages to `PythonEngine`. The engine is
environment independent: tests use it in process (`PythonInProcessHost`).

```ts
const pyodide = await loadPyodide({ indexURL: config.indexURL, packageBaseUrl: config.packageBaseUrl });
engine = await PythonEngine.create(pyodide, config.buffers, post, config.mode != "basic");
```

When created, the engine writes the Python helper modules (`ide_base.py`, `ide_runner.py`, `ide_imports.py`,
`ide_inspect.py`, `ide_debugger.py`, `ide_plot.py`, imported with `?raw`) into Pyodide's file system, redirects stdout/stderr and registers the
JavaScript module **`ide_ctl`**, through which the Python helpers talk to the engine:

```ts
this.pyodide.registerJsModule("ide_ctl", {
    mode: this.mode,
    flush: () => this.flush(),
    sleep: (ms: number) => this.#sleep(ms),
    readLine: (prompt: string) => this.#readLine(prompt),
    readControl: () => this.#readControl(),
    waitForPermit: (file: number, line: number) => this.#waitForPermit(file, line),
    waitForCommand: (snapshotJson: string) => this.#waitForCommand(snapshotJson),
    yieldToEventLoop: () => this.#yieldToEventLoop(),
    showImage: (data: any) => { ... }
});
```

### 4.2 Blocking modes

The central problem: while a program is paused, waits for input or (with limited speed) for permission to
execute the next line, the Python interpreter must **block** – but JavaScript in a worker can't simply wait for
a message while Python is on the call stack. There are three solutions, chosen automatically:

| Mode | Requirement | How Python blocks | How the main thread reaches running Python |
|---|---|---|---|
| `sab` | page is cross-origin isolated (COOP/COEP headers) | `Atomics.wait` on a `SharedArrayBuffer` | writes into shared memory and into Pyodide's **interrupt buffer** |
| `jspi` | browser supports JavaScript Promise Integration (Chrome/Edge) | `pyodide.ffi.run_sync(promise)` suspends the WebAssembly stack, the worker's event loop keeps running | messages, processed when Python yields (every ~30 ms) |
| `basic` | neither | can't block: no pausing, no breakpoints, no `input()` | only `worker.terminate()` |

The Python helpers don't need to know the mode. Every blocking `ide_ctl` function returns a value (mode
"sab"/"basic") or a promise (mode "jspi"), and `ide_base.block` waits for it:

```python
if MODE == "jspi":
    from pyodide.ffi import run_sync

    def block(value):
        """Waits for a promise returned by an ide_ctl function (which may also return a value directly)."""
        if value is None or isinstance(value, (bool, int, float, str)):
            return value
        result = run_sync(value)
        if isinstance(result, str) and result == STOP:
            raise KeyboardInterrupt
        return result
else:
    def block(value):
        return value
```

In mode "sab" the shared memory has this layout (`PythonProtocol.ts`):

```ts
export const CTL_CMD_READY = 0;     // 1: command for paused program is ready
export const CTL_CMD = 1;           // DebugCommand
export const CTL_PERMITS = 2;       // paced mode: number of lines the program may execute
export const CTL_VERSION = 3;       // incremented by main thread whenever control state changes
export const CTL_PAUSE_REQUEST = 4; // 1: pause at next line
export const CTL_PACED = 5;         // 1: paced mode (execute lines only with permit)
export const CTL_POS_FILE = 6;      // position of the line the program waits at (paced mode)
export const CTL_POS_LINE = 7;
export const CTL_WAKE = 8;          // 1: wake up from sleep (program is stopped)
export const CTL_STDIN_STATE = 9;
...
/** signal numbers written into pyodide's interrupt buffer */
export const SIGINT = 2;        // KeyboardInterrupt -> stops the program
export const SIGATTENTION = 10; // SIGUSR1: python signal handler reads control state (breakpoints, pause request, ...)
```

Plus a byte array with one byte per (file, line) for breakpoints and a buffer for input lines.

Pyodide checks its interrupt buffer regularly while Python code runs. Value 2 raises `KeyboardInterrupt`, any
other value calls the Python **signal handler** for that signal number. The IDE uses signal 10 to get the
attention of a running program at any time (see "Pause").

### 4.3 Debugger implementation with `sys.monitoring`

Breakpoints, stepping, pausing and limited speed are implemented in `ide_debugger.py` with `sys.monitoring`
(PEP 669, Python 3.12+). Line events are only switched on when they are needed:

```python
def _configure() -> None:
    """Switches line events on/off depending on control state and re-enables disabled lines."""
    need = MODE == "jspi" or S.step_mode != 0 or S.paced or S.pause_requested or len(S.breakpoints) > 0
    if need != S.events_on:
        M.set_events(TOOL, LINE if need else 0)
        S.events_on = need
    if need:
        M.restart_events()
```

- **Full speed, no breakpoints:** no events at all, the program runs at native Pyodide speed.
- **Full speed with breakpoints:** each line is reported once; lines without a breakpoint return
  `sys.monitoring.DISABLE` and are never reported again (until `restart_events()`), so the overhead is almost
  zero.
- **Stepping, paced mode, pause request:** every line of the user's files is reported.
- **Mode "jspi":** events are always on, because the program has to yield regularly to receive messages
  (in measurements about 9 times slower in tight loops).

The line callback decides whether to stop (excerpt):

```python
def _on_line_intern(code, line):
    index = S.file_index.get(code.co_filename)
    if index is None:
        return DISABLE      # library code: never stop there
    ...
    step_mode = S.step_mode
    stop = False
    if step_mode == STEP_INTO:
        stop = True
    elif step_mode == STEP_OVER:
        stop = _depth(sys._getframe(1)) <= S.target_depth
    elif step_mode == STEP_OUT:
        stop = _depth(sys._getframe(1)) < S.target_depth

    key = (index, line)
    if not stop and key in S.breakpoints:
        stop = True
        ...
    if not stop and S.pause_requested:
        stop = True

    if stop:
        _pause(sys._getframe(1), index, line)
        return None

    if S.paced:
        ...   # wait for permission to execute this line (see "Speed")
        return None

    if MODE == "jspi" or step_mode != 0:
        return None

    # full speed: only lines with breakpoints need further events
    return DISABLE
```

`_depth` counts the frames of the user's files on the call stack; it is the basis of step over/out.

---

## 5. Language server: browser-basedpyright

### 5.1 Starting the server

`browser-basedpyright` ships one self-contained worker script (`dist/pyright.worker.js`, ~18 MB including
typeshed). There is one instance per page (`PythonLanguageServer`), shared by all IDE instances. After the boot
message it speaks LSP as JSON-RPC over `postMessage`; `JsonRpcConnection.ts` is a minimal client for that
(Monaco's own LSP client can't be used: it syncs *all* Monaco models, including Java files, and writes markers
directly instead of using the IDE's error list).

```ts
const worker = createWorkerCrossOriginSafe(pyrightWorkerUrl, { name: "python-language-server" });
worker.onmessage = (event) => this.#connection.handleMessage(event.data);
worker.postMessage({ type: "browser/boot", mode: "foreground" });

const result = await this.#connection.request("initialize", {
    processId: null,
    rootUri: "file:///",
    capabilities: { textDocument: { completion: {...}, hover: {...}, signatureHelp: {...}, rename: {...}, ... } },
    initializationOptions: {
        files: getPythonLibraryStubFiles()      // stubs for numpy, matplotlib, ... (see 5.4)
    }
});
this.#connection.notify("initialized", {});
```

Pyright asks for its settings with `workspace/configuration` (e.g. `typeCheckingMode: "standard"`,
`autoImportCompletions: false`), and it starts background analysis workers by posting `browser/newWorker`
messages, which the page answers by creating a second worker with the same script.

### 5.2 Documents

Each IDE instance gets its own folder in the server (`file:///ide1/`, `file:///ide2/`, ...), so several
embedded IDEs on one page don't interfere. `PythonDocuments` keeps the Python files of the current workspace
open and sends the full text after changes:

```ts
sync(file: CompilerFile) {
    const document = this.#documents.get(file);
    if (!document) return;
    const text = file.getText();
    if (text == document.text) return;
    document.text = text;
    document.version++;
    this.server.changeDocument(document.uri, text, document.version);
}
```

The browser build of pyright resolves imports only against its in-memory file system, which doesn't contain
open documents. So each document is also created there with the custom notification `pyright/createFile`;
this makes `from helper import greet` resolve to the workspace's file `helper.py`:

```ts
openDocument(uri: string, text: string, version: number, listener: DiagnosticsListener) {
    this.#diagnosticsListeners.set(uri, listener);
    this.#ready.then(() => {
        this.#connection.notify("pyright/createFile", { uri: uri });
        this.#connection.notify("textDocument/didOpen", { textDocument: { uri: uri, languageId: "python", version: version, text: text } });
    });
}
```

`PythonCompiler.compileIfDirty` (triggered by every edit, 300 ms debounce) calls `documents.setFiles(...)`,
which opens new files, closes deleted ones and syncs changed ones. Switching to a workspace of another
language closes all documents (`PythonLanguage.disable`).

### 5.3 Diagnostics: errors without a compiler

Python code isn't compiled by the IDE. `PythonCompiler.compileIfDirty` only marks modules as not dirty and
creates a new `PythonExecutable`. Errors arrive asynchronously as `textDocument/publishDiagnostics` and are
converted into the IDE's `Error` objects, so error markers, the error list and error counts work as for Java:

```ts
#onDiagnostics(file: CompilerFile, diagnostics: LspDiagnostic[]) {
    const module = this.#moduleManager.getModule(file);
    if (!module) return;

    module.errors = diagnostics
        .filter(d => (d.severity ?? 1) <= 3)
        .map(d => ({
            id: d.code !== undefined ? String(d.code) : "python",
            level: PythonCompiler.#toErrorLevel(d.severity),
            message: d.message,
            range: PythonCompiler.lspRangeToRange(d.range)
        }));

    if (file instanceof GUIFile && file.hasMonacoModel()) {
        this.errorMarker?.markErrorsOfModule(module);
    }

    // error list and error counts: only once for a bunch of diagnostics
    clearTimeout(this.#errorDisplayTimer);
    this.#errorDisplayTimer = setTimeout(() => this.main?.refreshErrorDisplay(), 100);
}
```

`IMain.refreshErrorDisplay()` was added for this (diagnostics must not create a new executable, which would
restart a running program in the embedded IDE). Python modules are startable even with reported errors
(`PythonModule.isStartable()` only checks "not dirty"): pyright's type errors don't prevent execution, and
syntax errors are reported by Python itself at runtime.

### 5.4 Monaco providers

Each provider finds the IDE instance and document of the Monaco model, sends pending changes and then the
request:

```ts
protected getDocumentContext(model: monaco.editor.ITextModel): DocumentContext | undefined {
    const server = PythonLanguageServer.getInstanceIfStarted();
    if (!server) return undefined;
    for (const main of this.language.mains) {
        const documents = (<PythonCompiler>this.language.getCompiler(main))?.getDocuments();
        const file = documents?.findFileByModel(model);
        if (file) {
            documents.sync(file);
            ...
            return { server: server, documents: documents, file: file, uri: uri };
        }
    }
}

// PythonCompletionItemProvider
const result = await documentContext.server.request("textDocument/completion", {
    textDocument: { uri: documentContext.uri },
    position: this.toLspPosition(position),
    context: { triggerKind: ..., triggerCharacter: context.triggerCharacter }
});
```

Implemented: completion (+ resolve), hover, signature help, definition, references, document highlights,
rename (across files). LSP positions are 0-based, Monaco positions 1-based; locations in typeshed stubs (no
Monaco model) are ignored.

Libraries like numpy aren't installed in the language server's (non-existent) Python environment. To avoid
"Import could not be resolved" errors, `PythonLibraryStubs.ts` adds minimal stubs for all catalogue libraries
as typeshed third-party stubs (`/typeshed-fallback/stubs/online-ide-numpy/numpy/__init__.pyi`, ...):

```python
from typing import Any

def __getattr__(name: str) -> Any: ...
```

---

## 6. Scenarios

### 6.1 Program start

1. **Start button** → `Interpreter.start()` → `#init()` → `Scheduler.init()` → `PythonModule.startMainProgram()`:
   a thread with the `PythonStep` and a new `PythonRuntime` (state `notStarted`). Which file is started is
   decided as for Java (`Executable.findStartableModule`: the file in the editor, or the one whose start icon
   was clicked).
2. The scheduler runs and calls the step → `PythonRuntime.executeStep()` → `#start()`:

   ```ts
   const wasReady = this.host.status == "ready";
   if (!wasReady) this.#printInfo(PythonMessages.loadingPython());

   this.host.ensureReady().then(() => {        // loads Pyodide in the worker (1-2 s, usually preloaded)
       ...
       return this.host.whenIdle();             // a previous run must have ended
   }).then(() => {
       // the previous program may have been terminated forcibly, then the engine has to be loaded again
       return this.host.ensureReady();
   }).then(() => {
       if (this.#stopRequested) { ... } else { this.#sendRun(); }
   });
   ```

3. `#sendRun()` resets the shared memory and sends all files of the workspace (also data files, e.g. `.csv`),
   the index of the start file, the libraries the IDE provides (top level module name -> Pyodide packages, see
   section 7) and the control state (speed mode, breakpoints):

   ```ts
   this.host.send({
       type: "run",
       request: {
           runId: this.runId,
           files: this.files.map(f => ({ path: f.path, text: f.file.getText() })),
           entry: this.entry,
           libraryModules: this.libraryModules,
           pauseAtStart: this.#pauseAtStart,
           control: control
       }
   });
   ```

4. In the worker, `PythonEngine.run()` loads the libraries the project imports (see section 7), writes the files
   into `/home/pyodide/project/` and calls `ide_runner.run()`: with `callPromising` (stack switching) whenever
   JSPI is available (always in mode "jspi", in mode "sab" in Chromium browsers), otherwise synchronously.
   `callPromising` lets Python code wait for promises with `run_sync`: the blocking functions of mode "jspi" and
   libraries loaded while the program runs need it.
5. `ide_runner.run()` compiles and executes the start file with a fresh namespace (`__name__ == "__main__"`),
   which afterwards is the console's namespace (see 6.9):

   ```python
   namespace = {"__name__": "__main__", "__file__": path, "__builtins__": builtins}
   _new_console(namespace)
   try:
       try:
           code, last_expression = _compile(path)
           ide_debugger.start(file_paths, bool(request["pauseAtStart"]))
           try:
               exec(code, namespace)
               if last_expression is not None:
                   value = eval(last_expression, namespace)
                   if value is not None:
                       print(repr(value))
           finally:
               ide_debugger.stop()
               ...
           status = "finished"
       except SystemExit as exit_exception:
           status = "exited"
           ...
       return [status, None, ide_debugger.statement_count(), None]
   except KeyboardInterrupt:
       return ["stopped", None, None, None]
   except BaseException as error:  # everything else is an error in the user's program
       return ["error", json.dumps(describe_error(error)), None, None]
   ```

   The fourth element is the value of a console statement (see 6.9). `describe_error` (`ide_base.py`) reduces the
   traceback to lines of project files.

   If the program ends with an expression statement, `_compile` parses the file with `ast` and compiles this
   expression separately (mode "eval"); its value is printed with `repr` unless it is `None`, like in Python's
   interactive mode or in Jupyter notebooks (example: a program ending with `f100` prints the list). Constants
   aren't printed, because a string at the end of a program is usually commented out code. Both code objects
   belong to the start file, so breakpoints, single steps and tracebacks work as before. Pyright reports such an
   expression as unused (`reportUnusedExpression`); `PythonCompiler` drops this warning if the expression is the
   last statement of a file.

6. **Output:** Pyodide's stdout/stderr go to the engine, which collects them for up to 15 ms and posts
   `stdout`/`stderr` messages; the runtime prints them with the interpreter's `PrintManager` (stderr in red).
   There are two buffers: Python's `sys.stdout` is line buffered (`print(a, end=",")` stays in it until the next
   newline), and the engine collects output before posting it. Before every blocking operation (pause, single
   step, input, sleep, waiting for a permit in paced mode) and at each periodic yield, `ide_base.flush_output()`
   empties both; in mode "sab" the runtime additionally triggers this every 100 ms via the attention signal:

   ```python
   def flush_output() -> None:
       for stream in (sys.stdout, sys.stderr):
           try:
               stream.flush()
           except Exception:
               # e.g. "reentrant call" if a signal handler interrupted a write
               pass
       ide_ctl.flush()
   ```
7. **End:** the engine posts `done` (status, error, number of executed statements). The runtime stores it, and
   at the next tick `executeStep` calls `#finish`:

   ```ts
   #finish(thread: Thread) {
       const done = this.#done!;
       if (done.status == "error") {
           if (done.error) this.#reportError(done.error);
           thread.terminate(true);      // with exception
           return;
       }
       thread.return(undefined);
   }
   ```

   The scheduler sees the terminated thread and stops the interpreter as for Java. For uncaught exceptions
   `#reportError` prints the error with clickable frames ("in f (Datei main.py, Zeile 2)") and marks the line in
   the editor (`exceptionMarker`). If a library was imported while the program ran and couldn't be loaded then
   (see section 7), a hint asks the user to start the program again.

### 6.2 Program stop

The stop button calls `Interpreter.stop()`. The scheduler sets all threads to `terminated`, which calls the
thread's `callbackAfterTerminated`, i.e. `PythonRuntime.#requestStop()`:

```ts
const shared = this.host.shared;
if (this.host.mode == "sab" && shared) {
    Atomics.store(shared.interrupt, 0, SIGINT);
    Atomics.store(shared.ctl, CTL_WAKE, 1);
    for (const index of [CTL_WAKE, CTL_CMD_READY, CTL_PERMITS, CTL_STDIN_STATE]) {
        Atomics.notify(shared.ctl, index);
    }
}
// mode "sab" as well: while the engine loads libraries it receives messages
this.host.send({ type: "stop", runId: this.runId });

this.#stopRequestedAt = performance.now();
this.#armStopTimer();     // terminates the engine after 2 s (mode "basic": 0.3 s), see "Fallback"
```

- **Mode "sab":** `SIGINT` in the interrupt buffer raises `KeyboardInterrupt` wherever the program is. If it
  waits (pause, input, sleep, permit), the `Atomics.notify` wakes it, and the wait loops call
  `pyodide.checkInterrupt()`, which raises the exception inside the waiting `ide_ctl` function.
- **Mode "jspi":** the `stop` message resolves a pending promise with the value `STOP`, or the next periodic
  yield returns `STOP`; `block()` then raises `KeyboardInterrupt`.
- `ide_runner.run` catches the `KeyboardInterrupt` and returns status `"stopped"`.
- **Fallback:** a program that ignores the interrupt (e.g. catches `KeyboardInterrupt` inside `time.sleep()`) or
  hangs in C code is killed after 2 s with `worker.terminate()`; the message "Das Python-Programm reagierte
  nicht und wurde abgebrochen." is printed and the next run loads a fresh engine (`ensureReady()` after
  `whenIdle()` in `#start`). CPython's Emscripten build polls the interrupt buffer only periodically (measured:
  a loop whose body is one numpy call needs up to ~50 iterations to stop), so loops of long C calls often reach
  the fallback.
- **Libraries:** a stop can't take effect before a library download has finished, and terminating the engine
  would throw the download away. `PythonEngine.#loadPackages` posts `packageLoading` (true/false) around
  `pyodide.loadPackage`; the host keeps the state (`PythonHost.loadingPackages`) and `#armStopTimer` doesn't run
  the 2 s timeout while it is true (at most `LIBRARY_LOADING_WAIT_LIMIT_MS` = 60 s), it starts anew when loading
  ends. Pyodide installs the packages with python code, so the engine switches the interrupt buffer off meanwhile
  (`setInterruptBuffer(undefined)`): a pending `SIGINT` takes effect afterwards instead of interrupting the
  installation. The engine has got the `stop` message meanwhile (`#stopped`), so it doesn't start the program
  (`#stoppedBeforeStart`, which also clears the pending `SIGINT`), and an import while the program runs raises
  `KeyboardInterrupt` after loading. A program started meanwhile waits for the download (hint
  "Warte, bis die Bibliotheken des vorherigen Programms fertig geladen sind ...").

### 6.3 Pause

1. The pause button calls `Interpreter.pause()`, which delegates to `externalRuntime.requestPause()`. The
   interpreter stays in state "running" until the program has really stopped.
2. `PythonRuntime.#sendControl(true)` publishes the request. In mode "sab":

   ```ts
   this.#writeSharedControl(control);                    // CTL_PAUSE_REQUEST = 1, CTL_VERSION++
   Atomics.notify(this.host.shared!.ctl, CTL_PERMITS);   // wakes a program waiting for a permit
   this.#attention();                                    // interrupt buffer = SIGATTENTION (10)
   ```

3. A program running at full speed has no line events switched on. But Pyodide sees signal 10 in the interrupt
   buffer and calls the Python signal handler, which reads the new control state and switches line events on:

   ```python
   def _attention(signum, frame) -> None:
       """Signal handler (mode "sab"): main thread changed control state or wants buffered output."""
       flush_output()
       if S.active:
           control = ide_ctl.readControl()
           if control is not None:
               _apply_control(control)
               _configure()
   ```

   (Mode "jspi": the request arrives as `control` message and is picked up at the next periodic yield.)
4. At the next line of a user file, `_on_line_intern` sees `pause_requested` and calls `_pause`, which sends a
   snapshot (file, line, call stack) and blocks:

   ```python
   def _pause(frame, index: int, line: int) -> None:
       flush_output()
       snapshot = json.dumps({"file": index, "line": line, "stack": _stack(frame)})
       command = int(block(ide_ctl.waitForCommand(snapshot)))
       S.pause_requested = False
       S.step_mode = 0 if command == CONTINUE else command
       S.target_depth = _depth(frame)
       # breakpoints or speed may have changed while the program was paused:
       _apply_control(ide_ctl.readControl())
       S.pause_requested = False
       _configure()
   ```

   ```ts
   // PythonEngine.#waitForCommand, mode "sab"
   Atomics.store(ctl, CTL_CMD_READY, 0);
   this.post({ type: "paused", runId: this.#runId, snapshot: snapshot });
   while (Atomics.load(ctl, CTL_CMD_READY) != 1) {
       Atomics.wait(ctl, CTL_CMD_READY, 0, 100);
       this.pyodide.checkInterrupt();
   }
   Atomics.store(ctl, CTL_CMD_READY, 0);
   this.post({ type: "resumed", runId: this.#runId });
   return Atomics.load(ctl, CTL_CMD);
   ```

5. On the main thread the `paused` message reaches `PythonRuntime.#onPaused`, which stores the position and
   tells the interpreter; now the interpreter switches to "paused", shows the program pointer (via
   `getCurrentPosition()`) and the debugger view:

   ```ts
   #onPaused(snapshot: PauseSnapshot) {
       if (this.#state == "done") return;
       this.#state = "paused";
       this.#commandPending = false;
       this.#position = { file: snapshot.file, line: snapshot.line };
       this.interpreter.printManager.flush();
       this.interpreter.pauseAtExternalRuntimePosition();
   }
   ```

6. **Continue** (start button while paused): `Interpreter.start()` sets the state to "running", the scheduler
   calls the step again, and `executeStep` in state `paused` sends `DebugCommand.Continue` (in mode "sab":
   `CTL_CMD`, `CTL_CMD_READY = 1`, `Atomics.notify`).

Breakpoints work the same way, they are only a different reason to stop in `_on_line_intern`. The
`BreakpointManager` doesn't know about Python: it calls `module.findStep(line).setBreakpoint(line)` as for Java,
`PythonStep` forwards this to the `PythonModule`, whose listeners make the running `PythonRuntime` send the
new breakpoint list (shared memory + attention signal, or a `control` message). Thus breakpoints can be set
and removed while the program runs. "Goto cursor" uses a one-time breakpoint.

### 6.4 Step into, step over, step out

**While paused:** `Interpreter.#executeStep(kind)` delegates to the runtime and lets the interpreter run
until the program stops again:

```ts
const externalRuntime = this.#getExternalRuntime();
if (externalRuntime) {
    // the external runtime pauses again on its own and then calls pauseAtExternalRuntimePosition
    externalRuntime.step(kind);
    this.hideProgrampointerPosition();
    this.#setState(SchedulerState.running);
    return;
}
```

`PythonRuntime.step()` sends `StepInto`, `StepOver` or `StepOut` as command. `_pause` returns with
`S.step_mode` set and `S.target_depth` = number of user frames at the current position, and `_configure()`
switches line events on for all lines. The next stop is decided in `_on_line_intern`:

- **step into:** stop at the very next line of a user file (also inside called functions, also in other files
  of the workspace, e.g. `helper.py`),
- **step over:** stop at the next line with `depth <= target_depth`, i.e. not inside functions called from the
  current line,
- **step out:** stop at the next line with `depth < target_depth`, i.e. in the caller.

Library code (Pyodide's standard library, numpy, ...) is never entered: its lines return `DISABLE`. Then the
program pauses again exactly as in 6.3, steps 4-5.

**From the stopped state:** "step over" starts the program with `startMainProgram(thread, true)`, "step into" via
`Scheduler.init`, which calls `externalRuntime.pauseAtFirstStatement()`. Both set `pauseAtStart` in the run
request, and `ide_debugger.start()` begins with `step_mode = STEP_INTO`, so the program pauses at its first
line.

### 6.5 Speed control and program pointer

If the speed slider isn't at maximum, `thread.maxStepsPerSecond` is set and the runtime switches the engine to
**paced mode**: each line needs a permit, and each interpreter step grants one. Thereby the scheduler's existing
speed control determines how many Python lines per second are executed:

```ts
// PythonRuntime.executeStep, state "running"
this.#updatePacedMode();
if (this.#paced) {
    if (this.#outstandingPermits() < this.#permitCap()) {
        this.#grantPermit();          // mode "sab": Atomics.add(ctl, CTL_PERMITS, 1) + notify
        // execute next step in this time slice
        return 0;
    }
}
```

In the worker, `_on_line_intern` calls `ide_ctl.waitForPermit(file, line)` for each line. In mode "sab" this
publishes the position in shared memory and waits for a permit:

```ts
Atomics.store(ctl, CTL_POS_FILE, file);
Atomics.store(ctl, CTL_POS_LINE, line);
...
const permits = Atomics.load(ctl, CTL_PERMITS);
if (permits > 0) {
    if (Atomics.compareExchange(ctl, CTL_PERMITS, permits, permits - 1) == permits) {
        Atomics.add(ctl, CTL_CONSUMED, 1);
        return true;
    }
    continue;
}
...
Atomics.wait(ctl, CTL_PERMITS, 0, 100);
```

Below 20 steps/s the scheduler shows the program pointer after each step, as for Java. For Python it asks
`getCurrentPosition()`, which reads the position directly from shared memory (mode "sab") or takes it from the
last `waitingForPermit` message (mode "jspi"). In mode "jspi" permits are sent as `permits` messages (one
message per time slice).

### 6.6 Input

`ide_runner.py` replaces `builtins.input`. The prompt is printed by Python itself, then the program blocks:

```python
def _input(prompt="") -> str:
    """Replaces input(): the IDE shows an input field in its output area."""
    prompt = str(prompt)
    if prompt:
        sys.stdout.write(prompt)
    flush_output()
    line = block(ide_ctl.readLine(prompt))
    if line is None:
        raise EOFError("EOF when reading a line")
    return str(line)
```

The engine posts an `input` message and waits (`CTL_STDIN_STATE`). The runtime shows the IDE's input field
(`InputManager.readInput`, the same one as for Java's `Input` class) and writes the entered line into the
stdin buffer:

```ts
const bytes = new TextEncoder().encode(text).slice(0, shared.stdin.length);
shared.stdin.set(bytes);
Atomics.store(shared.ctl, CTL_STDIN_LENGTH, bytes.length);
Atomics.store(shared.ctl, CTL_STDIN_STATE, STDIN_READY);
Atomics.notify(shared.ctl, CTL_STDIN_STATE);
```

`time.sleep()` is replaced the same way, so a sleeping program can be stopped immediately.

### 6.7 Graphical output

At the moment graphical output means **diagrams with matplotlib**. A worker has no window, so `ide_plot.py`
(imported before each run once matplotlib is loaded) switches matplotlib to the in-memory backend "Agg" and
replaces `plt.show()`:

```python
matplotlib.use("Agg")
import matplotlib.pyplot as plt

def show(*args, **kwargs) -> None:
    for number in plt.get_fignums():
        buffer = io.BytesIO()
        plt.figure(number).savefig(buffer, format="png", dpi=100, bbox_inches="tight")
        ide_ctl.showImage(buffer.getvalue())
    plt.close("all")

plt.show = show
```

The engine transfers the PNG bytes to the main thread without copying, the runtime shows them as image in the
output area:

```ts
// PythonEngine (ide_ctl.showImage)
const png: Uint8Array = data.toJs();
data.destroy();
this.post({ type: "image", runId: this.#runId, png: png }, [png.buffer]);

// PythonRuntime
const img = document.createElement("img");
img.src = URL.createObjectURL(new Blob([png], { type: "image/png" }));
img.style.maxWidth = "100%";
printManager.printHtmlElement(img);
```

Diagrams still open at the end of the program (`plt.show()` forgotten) are shown by `ide_plot.flush()`. If
matplotlib is loaded while the program runs (e.g. by `DataFrame.plot()` in pandas, see section 7), `ide_plot`
hasn't replaced `plt.show()` yet; `ide_runner.py` sets `MPLBACKEND=Agg`, so such diagrams are drawn as well and
shown by `flush()` at the end of the program.
(`PrintManager.printHtmlElement` was fixed for this: text printed after an HTML element now appears below it.)

#### pygame

pygame programs (Pyodide package `pygame-ce`, imported as `pygame`) show their display in the graphics area, at the
same place as the `World` of Java programs, scaled to fit it. Keyboard and mouse input of the IDE become pygame
events. The approach follows the template project (`python-test`).

```
 Main thread                                          Python worker
 ───────────                                          ─────────────
 PythonRuntime ── PygameScreen (GraphicSystem)        PythonEngine ── PygameEngineSupport (js module ide_pygame_ctl)
   ▲   │            ├─ canvas in .jo_graphics            ▲                 ├─ SDL environment: screen, document, canvas
   │   │            ├─ KeyboardManager listeners         │                 ├─ GlPresenter: surface -> ImageBitmap
   │   │            └─ pointer/wheel listeners           │                 └─ input events (ring buffer / messages)
   │   │ input events (ring buffer "pygameEvents"        │
   │   └──────────── in mode "sab", messages otherwise) ─┘        ide_pygame.py: replaces pygame.display.flip, ...
   └──── "pygameDisplay", "pygameFrame" (ImageBitmap) ───────────
```

**SDL in a web worker.** pygame contains SDL, compiled for web pages. Without `screen`, `document` and a canvas,
the first call of `pygame.init()` (or even `pygame.key.key_code()`) is a *fatal* error that kills Pyodide. So
`PygameEngineSupport` installs substitutes as soon as the engine is created, for all programs: a `screen` object,
a minimal fake `document` (only if there's none; Pyodide's own environment checks need `window` as well, so they
aren't affected) and an invisible canvas (`pyodide.canvas.setCanvas2D`, an `OffscreenCanvas`, in tests a fake
object). SDL creates its window framebuffer there, but pygame's frames never go there.

**Adapting pygame.** `ide_runner.py` registers a post import hook (`ide_imports.add_post_import_hook`): a finder at
the beginning of `sys.meta_path` wraps the loader of `pygame`, so `ide_pygame.py` is imported right after pygame has
been imported for the first time, however it's imported (also by a computed name while the program runs). pygame
stays imported for later runs; `ide_runner` calls `ide_pygame.begin_run()` before and `end_run()` (`pygame.quit()`,
fresh input state) after each run. `ide_pygame.py` replaces:

| pygame function | replacement |
|---|---|
| `display.set_mode` | original, then `ide_pygame_ctl.displayOpened(width, height)`: the IDE shows a black canvas |
| `display.flip`, `display.update` | send the whole display surface (rectangles of `update` are ignored) |
| `event.get/poll/peek/pump/clear` | first post the IDE's input events and due timer events |
| `event.wait` | poll + interruptible sleep (the original would block in C forever) |
| `key.get_pressed/get_mods/set_repeat/start_text_input/...` | state of the IDE's input |
| `mouse.get_pos/get_pressed/get_rel/set_visible/get_focused` | state of the IDE's input; `set_visible` hides the cursor over the canvas |
| `time.Clock`, `time.wait/delay` | sleep through `ide_ctl.sleep` (stop button works; the original blocks in C) |
| `time.set_timer` | emulated (pygame raises `NotImplementedError` on WASM): timers fire when events are fetched |

**Frames.** `flip()` sends the raw pixels of the display surface (a `memoryview` of `surface.get_buffer()`, no
copy) to `ide_pygame_ctl.presentRaw`. `GlPresenter` uploads them as WebGL2 texture; its shader sorts the color
channels (`get_masks()`), and `transferToImageBitmap()` gives the frame, which is posted (transferred) to the main
thread as `pygameFrame`. Without WebGL2 in workers the RGBA bytes of `pygame.image.tobytes` are drawn into a 2D
`OffscreenCanvas` instead. Without `OffscreenCanvas` (tests) no frames are sent. A frame is skipped while the main
thread hasn't shown the previous one (`CTL_FRAME_PENDING` in mode "sab"; in the other modes messages reach the engine
only when python waits, so at most one frame per 15 ms is sent). `PygameScreen.showFrame` shows it with a
`bitmaprenderer` context (no copy). After each run (`PythonEngine.#afterRun`) `PygameEngineSupport.endRun` releases
the WebGL context (`WEBGL_lose_context`) and the 2D canvas, otherwise each engine would keep ~45 MB of graphics
memory as long as it lives (12 embedded IDEs on one page: ~550 MB). The last frame stays visible (the main thread's
`ImageBitmap` doesn't depend on the context); the next run's first frame creates a new `GlPresenter`.

**Input.** `PygameScreen` registers key listeners at the IDE's `KeyboardManager` (which now passes the browser's
`KeyboardEvent` along; they are removed when the program stops) and pointer/wheel listeners at its canvas.
`PygameKeys.ts` converts `KeyboardEvent.code`/`key` into SDL's key codes (`pygame.K_a == 97`, `pygame.K_UP == 2^30 + 82`)
and scancodes, plus the text for `event.unicode`. Mouse coordinates are converted into display pixels. The events
(`PygameInput`, 5 numbers each, see `PygameEventQueue.ts`) go through the ring buffer `pygameEvents` in shared memory
(mode "sab", read even while python runs) or as `pygameEvents` messages; `ide_pygame.handle_input` turns them into
`KEYDOWN`/`KEYUP` (repeats only with `key.set_repeat`), `TEXTINPUT`, `MOUSEMOTION`, `MOUSEBUTTONDOWN/UP`,
`MOUSEWHEEL` (plus buttons 4/5 like pygame 2), `WINDOWENTER/LEAVE`; when the browser window loses the focus, all
pressed keys and buttons are released.

**Timing.** `clock.tick(60)` sleeps with `Atomics.wait` in mode "sab", which may wake up late (rarely up to ~15 ms).
`PythonEngine.#sleep` waits for the time left minus the average lateness and busy-waits the rest (~57-60 frames/s
measured).

**Libraries imported by pygame.** pygame imports numpy if it's there (for `pygame.surfarray`). The post import hook
declares numpy as *optional import*: while pygame is imported, `LibraryFinder` doesn't load it (otherwise every
pygame program would load numpy, and browsers without JSPI would print the "start the program again" hint). If a
program imports numpy itself, numpy is loaded before the run and `begin_run` imports `pygame.surfarray` if it's
missing.

**Language server.** The stubs (`PythonLibraryStubs.ts`) declare all names of `pygame.locals` and `pygame`
(`PygameStubNames.ts`, generated from `dir()` of pygame-ce 2.5.7), so `from pygame.locals import *` defines `QUIT`,
`K_UP`, ...; pyright's `reportWildcardImportFromLibrary` is switched off.

**Sprite libraries.** A program in the browser can't load image files from the computer. Instead, the IDE module
`spritelibrary` (`runtime/scripts/spritelibrary.py`) gives the images of the sprite libraries, the same ones java
programs get with `new Sprite(x, y, SpriteLibrary.Platforms, 10)`:

```python
import pygame
import spritelibrary
from spritelibrary import SpriteLibrary

image = spritelibrary.load(SpriteLibrary.Platforms, 10)    # pygame.Surface with transparency
```

`SpriteLibrary` is an object whose attributes are the identifiers of the sprite libraries
(`SpriteLibrary.Platforms == "Platforms"`): the IDE's ones and the ones of the workspace (sprite manager). As in
java, the IDE's spritesheet is searched first. Unknown libraries and indices raise errors that list what exists.

- **IDE's spritesheet** (`assets/graphics/spritesheet.png`, 2773 x 2391 pixels, frames `"Platforms#10"` in
  `spritesheet.json.txt`): `PythonWorkerHost` passes the URLs in `EngineConfig.systemSpritesheet`. The first time a
  program needs it, `ide_pygame_ctl.systemSpritesheet()` reads both files with a synchronous XMLHttpRequest
  (allowed in web workers, works in all blocking modes) and writes them into pyodide's file system; python reads the
  frames and decodes the png with `pygame.image.load` (~0.1 s; it can't read from a `BytesIO` in pyodide). The
  sheet stays loaded in the worker. Tests read the files from disk (`EngineResources.readBinary`).
- **Workspace's spritesheet**: `GraphicsManager` holds it for java's `Sprite` (`pixiSpritesheetData`, decoded RGBA
  pixels in `pngImageData`). `PythonRuntime` sends it with the run request (`RunRequest.userSpritesheet`) when it
  differs from what the engine has got (`PythonHost.sentUserSpritesheet`); python creates the surface with
  `pygame.image.frombytes` when it changes.
- `spritelibrary` is in the library catalogue with kind `"ide"` (module of the IDE, `packages`: what it needs), so
  importing it loads pygame-ce before the program starts. Its language server stub declares the 25 names of java's
  enum `SpriteLibrary` (from `SpriteLibrary.js`) for completion and finds the workspace's ones via `__getattr__`.

**Not supported:** sound (`pygame.mixer` needs audio threads, which the WebAssembly build doesn't have), loading
images and fonts from files of the workspace (workspace files are text; use `spritelibrary` for images), window
title (`set_caption` is ignored).

Other interactive graphics (turtle, a `World` like Java's) aren't implemented yet. Libraries written in TypeScript
can be registered in the engine with `pyodide.registerJsModule` (like `ide_ctl`); `PythonLibrary.kind` is prepared
for such libraries.

### 6.8 Debugger view

`PythonDebugger` is shown while a program runs (in the online IDE instead of the project explorer, in the
embedded IDE in the tab "Debugger"). It has the accordion sections of the Java debugger:

- **Variablen/Variables:** variables of the selected stack frame. In a function these are its local variables
  plus a folder "Globale Variablen" with the module's global variables; on module level the global variables.
  Imports, functions and classes aren't shown. Lists, tuples, sets, dicts and objects of the program's own
  classes can be expanded (at most 100 children, then "n weitere ..."). Objects without own `__repr__` are
  shown as `Point(x=1, y=2)`.
- **Beobachten/Watch:** expressions added with "+" are evaluated in the selected stack frame at each pause;
  errors are shown in red (`NameError: ...`). Results can be expanded like variables.
- **Dateien/Files:** only in the online IDE (the embedded IDE shows its own file list), see `Debugger.initFileTreeview`.
- **Call stack:** frames of project files, innermost first (`total:9`, `Hauptprogramm:15`; frames in other
  files than the start file show the file name). Clicking an entry selects its frame: variables and watch
  expressions are shown for it and its line is marked in the editor.

Values that changed since the previous pause blink (`jo_debugger_pulse`), and nodes stay expanded across
single steps. Both work with a path per node (e.g. `v:2:total/values/[0]`: depth and function of the frame,
then names).

**Data from the paused program.** At a pause the engine only sends the call stack (`PauseSnapshot`). Everything
else is requested while the program stays paused, similar to the Debug Adapter Protocol:

```ts
// DebugRequest (PythonProtocol.ts), answered by ide_inspect.py
{ id, kind: "frame", frame }                 // variables of a stack frame
{ id, kind: "children", ref }                // elements/attributes of an expandable value
{ id, kind: "evaluate", expression, frame }  // watch expression
```

A described value is `{ name, value, type, ref }`: `value` is a short repr (`reprlib`), `ref > 0` means
that it has children. The `Inspector` (one per pause) keeps the objects behind the references, so they are
valid only during this pause.

`PythonRuntime.requestDebugInfo` sends one request after the other. In mode "sab" it writes the request into
the shared buffer `request` (`CTL_REQUEST_LENGTH`) and sends the command `DebugCommand.Request` like a
normal command; in mode "jspi" it sends a `debugRequest` message, which resolves the pending command promise
with `Request`. The paused program answers in a loop:

```python
# ide_debugger._pause
command = int(block(ide_ctl.waitForCommand(snapshot)))
while command == REQUEST:
    response = inspector.handle(str(ide_ctl.takeRequest()))
    command = int(block(ide_ctl.answerRequest(response)))   # posts debugResponse, waits again
```

`Request` doesn't post "resumed", so the runtime stays paused. When the user continues or steps, the runtime
cancels open requests (they resolve with `undefined`); a request the engine hasn't taken yet is overwritten by
the command in mode "sab", in mode "jspi" a command arriving while the program answers a request is queued.
Expressions and `__repr__` methods run inside the `sys.monitoring` callback, where no line events are
reported, so they can't hit breakpoints.

After console statements executed while no program runs, the view shows the variables of the console's
namespace instead (no call stack, see 6.9). Its data source is an interface, `DebugInfoSource`
(`requestDebugInfo`), implemented by `PythonRuntime` (paused program) and `PythonRepl` (console's namespace).
A console statement executed in the paused program increments `PythonRuntime.getValuesVersion()`, so the
view shows the values again although the pause (`PauseSnapshot`) is the same.

### 6.9 Console (REPL)

`PythonLanguage` registers a `PythonRepl` (`ProgrammingLanguage.registerRepl`), so the console tab is shown for
Python workspaces (`MyConsole.adaptToRepl`). The console only uses the abstract `Repl` and its
`ReplValuePresenter`; where a statement is executed depends on the interpreter's state:

| State | Where | How |
|---|---|---|
| program paused | stack frame selected in the debugger view | `DebugRequest` `{ kind: "execute", statement, frame }`, answered by `ide_inspect.py` like a watch expression |
| no program runs ("standalone") | console's namespace | like a program run: `RunRequest.statement` |
| program runs | - | error message: the engine is busy |

A statement may consist of several statements (Shift+Enter). If it ends with an expression whose value isn't
`None`, this value is the result, as in Python's interactive mode (`ide_inspect.execute_statement`); it's
described like a variable of the debugger view (`DebugVariable`: short repr, `ref` for its children).

**The console's namespace.** `ide_runner.py` keeps it in an `Inspector` whose `namespace` takes the place of the
stack frames. Each program run replaces it by the namespace of the program's main module (as in IDLE), even if
the program fails or is stopped, so the user can inspect the program's variables afterwards. `PythonRepl` asks
for a new, empty namespace (`RunRequest.newSession`) after the stop button was pressed in state "standalone"
(`Repl.init`), after switching workspaces and when another IDE instance of the page has used the shared engine
meanwhile (`PythonHost.namespaceOwner`, see 4.1; the consoles then also stop requesting values of the old
namespace); modules of the project are imported anew then. Otherwise
modules imported in the console stay imported, and the project folder keeps the files the program has written:
the engine writes only files changed in the IDE meanwhile (`PythonEngine.#writeProject`).

**Standalone statements** run like programs, so output, `input()`, `time.sleep`, the speed, the stop button and
breakpoints in functions of the project's files work as usual. `PythonRepl.#executeStandalone` creates a thread
of its own with the console's program (one `PythonStep` of a `PythonModule` for `<console>`), whose
`PythonRuntime` gets the statement (`PythonCompiler.createConsoleRuntime`). As in the Java console, the
interpreter's other threads are set aside meanwhile (`Scheduler.saveAllThreadsBut`), and the runtime ends with
`Thread.returnFromREPLProgram`: the scheduler calls `callbackAfterReplProgramFinished`, which restores the
interpreter's state without the message "execution time" (`Interpreter.endReplStatement`). `Interpreter.#getExternalRuntime` prefers the current
thread's runtime, so pause and single steps work in functions the statement calls. While the statement runs, the
repl's state is "none" (the stop button stops it); afterwards it's "standalone": the debugger view stays visible
and shows the console's namespace, and the stop button discards it. Editing the program hides the debugger
view again (`compilationFinishedWithNewExecutable`), but keeps the namespace.

Errors are shown in the console (`NameError: ...`); if they occurred inside the project's files, their traceback
is printed into the output with links (`PythonRuntime.printConsoleError`).

**Values in the console** (`PythonConsoleValue`) know where their children can be requested and how long their
`ref` is valid: values computed in a paused program as long as it stays at the same pause, values of the
console's namespace as long as it isn't replaced (`PythonRepl.getSession()`). Children of the namespace's values
(and the debugger view after standalone statements) are requested with the message `sessionRequest`, which the
worker answers when no program runs (`PythonEngine.handleSessionRequest` → `ide_runner.handle_session_request`).
Such a request can't wait: `input()` raises `EOFError` and `sleep` returns at once. A request taking longer than
3 s (e.g. an endless loop in a watch expression) is interrupted with SIGINT in mode "sab", otherwise the worker
is terminated.

**Mode "jspi".** Lines of console code (`<console>`) are no lines of the project, but they yield to the
worker's event loop every 128 lines (`ide_debugger._on_line_intern`), so the stop button works. Loops on a single
line (`while True: pass`) don't report a line event per iteration, they are stopped by terminating the worker
after 2 s (as in programs).

### 6.10 Test runner

`PythonLanguage` registers a `PytestTestFramework` (`testrunner/`), the Python part of the language-agnostic
test runner (`common/testrunner/TestRunner`: tree, output, progress bar, start buttons in the editor's margin).
Tests are run by **pytest** (library `pytest`, Pyodide package with its dependencies, ~2 MB), which also runs
**unittest** tests.

**Finding tests without running code.** The test runner needs the tests right after each edit (tree and start
buttons). pytest would have to import the files, i.e. execute their top level code (`input()`, game loops,
`pygame.display.set_mode`), and it would need the engine, which may be busy with a program of this or another IDE
instance. So the IDE finds the tests statically: `PythonTestScanner` is a small tokenizer (strings including
f-strings with nested replacement fields, comments, brackets, line continuations, indentation) that finds the
functions and classes at module level, the bases, methods and nested classes of classes and the aliases of
imports. Definitions inside functions and inside `if __name__ == "__main__":` are ignored. `PythonModule.getTestScan`
caches the result per text. `PythonTestFinder` then applies pytest's default rules to the scans of all files:

- functions at module level whose name starts with `test`,
- classes whose name starts with `Test` without constructor (`__init__`/`__new__`, also inherited) and without
  `__test__ = False`, with their `test*` methods (also inherited ones) and nested test classes,
- subclasses of `unittest.TestCase` (any name, also indirect ones via base classes in other files, also via
  aliases: `import unittest as ut`, `from unittest import TestCase as TC`) with their `test*` methods.

Base classes are resolved by name across all files of the workspace. `conftest.py` contains no tests. The tree
has one group per file (identifier: module name, `sub/test_x.py` → `sub.test_x`), groups for test classes and a
`PythonTestCase` per test function or method, which carries its pytest node id (`test_x.py::TestKlasse::test_a`,
based on `RunFile.path`, so files without suffix are `<name>.py`). The start button is on the `def`/`class`
line (not for inherited methods). These lines are foldable in Python and the button lies where Monaco shows its
folding icon, so `TestRunner` keeps Monaco's folding controller from toggling the region when a start button is
clicked. A test function with parameters (`pytest.mark.parametrize`) is one test: its result combines its
parameter sets. `PythonExecutable.hasTests` uses the finder as well (action "run all tests").

The finder can disagree with pytest (e.g. a test function defined conditionally); pytest has the last word:
tests it doesn't find are reported as failed with a hint (`TestFailure.kind` "notFound").

**One run for all tests.** `TestFramework.runTests` (optional, language-agnostic) runs a selection of tests at
once and reports each test to a `TestRunListener`; without it the `TestRunner` calls `TestCase.run` per test (Java).
pytest needs ~100 ms per session even for a single test, so `PytestTestFramework.runTests` runs all selected tests
in one session: like a program, in a thread of the interpreter (`Scheduler.initTestAndReturnMainThread`, as Java's
tests) whose `PythonRuntime` gets the node ids (`PythonCompiler.createTestRuntime`, `RunRequest.tests`). So output
(`print` goes to the output area, pytest's capturing is off), `input()`, the stop button and breakpoints work in
tests. A running program is stopped first (the engine runs one program at a time).

The engine loads the library pytest for every test run (`PythonEngine.#implicitImports`), so unittest-only
workspaces need no `import pytest`. `ide_runner.run` hands the test run to `ide_pytest.run_tests` (pytest is
imported before the debugger is activated: line events would slow its import down), which calls `pytest.main`
with the files of the tests and the plugin `_TestRun`:

- `-c os.devnull --rootdir <project>`: configuration files of the workspace are ignored (e.g. `-x` or
  `--capture=fd` in `addopts` would keep results from the IDE); `-p no:cacheprovider`; `-s` (no capturing);
  `--continue-on-collection-errors` (a file that can't be imported mustn't stop the other files' tests).
- The plugin selects the requested tests (`pytest_collection_modifyitems`): requesting node ids directly would
  abort the whole session if pytest doesn't know one of them.
- It sends `{"kind": "started"}` when a test's first item starts and `{"kind": "finished", "report"}` when its
  last item has finished (`ide_ctl.testEvent` → message `testEvent` → `PythonTestRun.onEvent`). Output is flushed
  before each event, so it appears in the right order.
- Failures (`TestFailure`) come from `pytest_exception_interact`, which gets the real exception, also for files
  that couldn't be collected (`CollectError.__cause__`): `describe_error` reduces it to frames of project files.
  Assertions: `pytest_assertrepr_compare` records the operands of a failed `==` in an `assert` (actual = left,
  expected = right, pytest's convention); for unittest the arguments of the `assert*Equal` method the test called
  are read from its frame (first = actual, as in Python's documentation: `assertEqual('foo'.upper(), 'FOO')`).
  pytest's hints for the command line ("Use -v to get more diff") are removed.
- Skipped tests, xfail and xpass are notes (`TestReport.notes`), shown below the test without failing it.
- pytest's terminal reporter writes into a `StringIO`: `sys.stdout` is replaced until the plugin's
  `pytest_configure` (`trylast`), after pytest created its reporter. (`-p no:terminal` isn't possible: the
  explanation of failed assertions needs the reporter's terminal writer.)
- A stop request (`KeyboardInterrupt`) ends `pytest.main` with exit code `INTERRUPTED`: the run's status is
  "stopped", the test running then is reported as stopped, the others stay unexecuted.

`PytestTestFramework` turns the reports into the html of `TestFailureHtml` (assertion with expected/actual value
and a link to the line; exception with the frames' links, built by `pythonErrorHtml`, which `PythonRuntime` uses
for program errors too). Each test run gets a new, empty console namespace.

`documentation/claude-tasks/build_python_testrunner.md` explains why tests are found statically and why pytest
is loaded only when needed.

### 6.11 Class diagram

`PythonLanguage` registers a `PythonClassDiagramProvider` (`classdiagram/`), the Python part of the
language-agnostic class diagram (`client/main/gui/diagrams/classdiagram/ClassDiagram`: boxes, layout, arrows,
stored positions; interface `common/classdiagram/ClassDiagramProvider`). Like the tests, the classes are found
statically, right after each edit and independent of the engine: `PythonClassScanner` works on the logical lines
of `PythonTokenizer` (the tokenizer shared with `PythonTestScanner`), `PythonModule.getClassScan` caches the
result per text. It finds

- classes at module level, also inside `if`/`try` blocks (`if __name__ == "__main__":`), and nested classes
  (box `Outer.Inner`); classes inside functions are ignored,
- bases, metaclass, decorators, docstrings (part of the tooltips),
- methods with parameters, type hints and decorators (`self`/`cls` aren't shown, a `@staticmethod` has no such
  parameter); `__init__` is the constructor, `@overload` variants replace the implementation, `@property`
  methods are shown as attributes (setters/deleters not at all),
- attributes: names assigned in the class body (`x = 0`, `x: int = 0`, `x: int`, also enum members and dataclass
  fields) and attributes of `self` assigned in methods (`self.x = ...`, `self.x: int = ...`, tuple assignments,
  single-line suites like `if a: self.x = 1`). Their type is the type hint, otherwise the type of the first
  assigned value which tells it: literals (`0` → `int`, `[]` → `list`, `{}` → `dict`, `"a"` → `str`), calls of
  builtins (`input()` → `str`, `set()` → `set`), calls of classes (`Ball(1, 2)` → `Ball`; a callee counts as class
  if it is a class of the workspace or a library or starts with an uppercase letter) and parameters with type hint
  (`self.name = name` with `name: str`). `self.balls.append(Ball())` (or `.add`) makes `self.balls = []` a
  `list[Ball]`.

Visibility follows the naming convention: `_name` protected, `__name` private (name mangling), other names (also
`__dunder__` methods) public. Stereotypes: subclasses of `typing.Protocol` are `<<interface>>` (their methods are
abstract; classes that name a protocol as base realize it: dashed arrow), subclasses of `Enum` (also indirect ones)
are `<<enumeration>>` (members without type), classes with `@abstractmethod`s, `ABC` as base or `ABCMeta` as
metaclass are `<<abstract>>`. Relations: inheritance (realization for protocols) and composition for every class
named in the type of an attribute (type hint, `list[Ball]`, `Ball | None`, `"Ball"`, inferred type, appended
values); properties don't count. Types are written like Python's type hints (`name: str`, `move(dx: int) : None`)
if setting `classDiagram.typeConvention` is "languageDependent" ("Java style for Java, Pascal style for Python";
`ClassDiagramProvider.typeConvention` is "pascal"). Its default is "java".

Names are resolved like Python does, but leniently: nested classes of the class, classes of the file, imports (also
aliases, `module.Class`, `package.module.Class`, re-exports and star imports; a module is matched by its name
relative to the project folder or by its end, so relative imports work), and finally any class of the workspace
with this name (imports in student programs are often incomplete).

**System classes** (diagram menu "Systemklassen einblenden"): classes of the IDE's libraries which the workspace's
classes extend or use as attribute type, directly or via other system classes; gray, without source position.
Their members come from the libraries' stubs for the language server (`getExplicitPythonModuleStub`: graphics2d,
system, Graphics and Games), read by the same scanner (cached per user language: the docstrings are translated).
Other bases (e.g. `Exception`, `pygame.sprite.Sprite`) get an empty gray box; `object`, `Generic`, `Protocol`,
`ABC`, the enum classes, `NamedTuple` and `TypedDict` don't.

The diagram is refreshed after each "compilation" (`compilationFinishedWithNewExecutable`), i.e. not while a
program runs. Tests: `src/test/PythonClassDiagram.test.ts`.

---

## 7. Libraries

`libraries/PythonLibraries.ts` lists the libraries the IDE provides (numpy, matplotlib, pandas, scipy, sympy,
networkx, Pillow, scikit-learn, pytest, pygame, and the IDE's own libraries spritelibrary, graphics2d, system and
Graphics and Games). They don't have to be activated: the engine loads a library when a program
imports it (pytest also for every test run, see 6.10). The workspace settings dialog only lists them; `workspace.settings.libraries` and `libraries` in the
configuration of an embedded IDE are ignored for Python (`PythonCompiler.setLibraries` does nothing).

`PythonLibraryManager.getLibraryModules()` maps the top level module names of the libraries (`importNames`) to
their Pyodide packages, e.g. `"PIL" -> ["pillow"]`. The runtime sends this map with every run request.
`ide_imports.py` uses it in two ways:

1. **Before the program starts**, `ide_imports.find_imports` parses every `.py` file of the project (and the
   start file) with Python's `ast` module and collects the top level names of `import x.y`, `from x.y import z`
   (not relative imports) and of calls `importlib.import_module("x")` / `__import__("x")` with a string literal.
   Imports inside functions, `if` or `try` blocks count as well. Files with syntax errors are skipped (the run
   reports the error). The engine loads the packages of the names found in the map.
2. **While the program runs**, `LibraryFinder` (the last entry of `sys.meta_path`, so Python asks it only for
   modules no other finder has found) handles imports the scan can't see: computed module names
   (`importlib.import_module(name)`) and imports inside libraries (pandas imports matplotlib only when
   `DataFrame.plot()` is called, `sympy.plot` does the same). If the module belongs to a library, it loads the
   packages and returns the module's spec:

   ```python
   if not can_run_sync():
       # the program can't wait for the library: it's loaded after the program has ended
       ide_ctl.deferPackages(packages_json)
       return None
   flush_output()
   if run_sync(ide_ctl.loadPackages(packages_json)) == STOP:
       raise KeyboardInterrupt
   importlib.invalidate_caches()
   return importlib.machinery.PathFinder.find_spec(fullname)
   ```

   Waiting for `loadPackage` needs JSPI (`run_sync`), which is why the engine starts programs with
   `callPromising` in mode "sab" as well when JSPI is available. Without JSPI (Firefox, Safari) the import fails
   with `ModuleNotFoundError`; the engine loads the packages after the program has ended (the next run is
   queued behind this), and the runtime prints a hint to start the program again (`PythonMessages.librariesLoadedAfterRun`).

Packages are only loaded if they aren't loaded yet; they stay loaded in the worker for all later runs:

```ts
// PythonEngine.#loadPackages
const missing = packages.filter(p => !(p in this.pyodide.loadedPackages));
...
await this.pyodide.loadPackage(missing, { checkIntegrity: false, messageCallback: ..., errorCallback: ... });
```

The npm package `pyodide` contains only the interpreter and the standard library. The wheels of the libraries
and of their dependencies (32 files, ~44 MB) lie in `src/compiler/python/pyodide-packages/`; the IDE never loads
anything from Pyodide's CDN. `node src/development/DownloadPyodidePackages.js` fills this folder: it takes the
package names from `PythonLibraries.ts`, adds their dependencies according to `node_modules/pyodide/pyodide-lock.json`,
downloads missing wheels from the CDN of the installed Pyodide version, checks their sha256 hashes and deletes
wheels that are no longer needed. Run it after changing the libraries or updating the npm package `pyodide`
(the file names in `pyodide-lock.json` change with each version).

`PythonWorkerHost` imports all wheels with `import.meta.glob(..., { query: "?url&no-inline" })`: in the dev server
they are served from `/src/compiler/python/pyodide-packages/`, the build copies them unchanged next to Pyodide's
runtime files (`assets/pyodide/`, see `isPyodideAsset`; `no-inline` keeps Vite from inlining wheels smaller than
`assetsInlineLimit` as data URLs). `packageBaseUrl` is the folder of these URLs. The test harness passes the
folder as `packageBaseUrl` as well (in Node, Pyodide would otherwise download missing packages from its CDN).

### 7.1 The library `system`

`system` (`runtime/scripts/system.py`, kind `"ide"`, no Pyodide packages) gives Python programs the Java classes
`SystemTools`, `Files`, `Gamepad` and `Sound` with Python names:

```python
from system import *

SystemTools.set_speed(5)                  # like the speed slider (lines per second, negative: maximum)
Files.append("log.txt", "done\n")         # changes the file of the workspace
if Gamepad.is_button_down(0, 1):
    Sound.play_sound(Sound.short_bell)
SystemTools.pause(1000)
```

`SystemTools.getStepCount` and `SystemTools.addKeyListener` of the Java class have been left out: counting all
lines needs line events (slow), and Python programmers don't use key listeners.

Most of this needs the main thread (output, speed, workspace, audio, gamepads, microphone). The engine
side `system/SystemEngineSupport.ts` registers the JavaScript module `ide_system_ctl`; the main thread side
`system/SystemLibrarySupport.ts` is created by `PythonRuntime` for each run:

| Python | how |
|---|---|
| `clear_screen`, `play_sound`, `stop_all_sounds`, `Files.write/append` | messages `clearScreen`, `playSound`, `stopAllSounds`, `writeFile` (the main thread calls `printManager.clear()`, `interpreter.soundPlayer`, `CompilerFile.setText`); `Files` also writes the file in Pyodide's file system, so the program reads the new content at once |
| `Files.read` | reads the file in `/home/pyodide/project/` (`ide_base.RUN_FILES` maps the IDE's paths to these paths; as in Java the bare file name is enough) |
| `set_speed` | message `setSpeed` → `interpreter.setStepsPerSecond`; `ide_debugger.set_speed` switches paced mode on/off at once |
| `get_speed` | `ControlState.speed` (`CTL_SPEED` in mode "sab"); `PythonRuntime.#updatePacedMode` sends it whenever the speed changes |
| `Gamepad.*`, `Sound.get_volume` | the state at the program's start comes with the run request (mode "sab": shared buffer `system`). The first call sends `systemInput`, from then on the main thread polls once per animation frame and writes the state into the shared buffer (mode "sab") or sends `systemState` messages when it changes |
| `start_logging_print_output`, `get_print_log` | the engine keeps the log: all output passes `PythonEngine.#write` |

The names of the built-in sounds (`SoundTools.sounds`) come with `EngineConfig.sounds`, those of the workspace's own
sounds (menu "Eigene Sounds zum Workspace hinzufügen...") with each run request (`RunRequest.ownSounds`), because the
module stays loaded when the workspace changes. The attributes of class `Sound` are therefore looked up dynamically
(metaclass `_SoundConstants`). The language server stub (`languageserver/SystemStub.ts`) declares all of them, with the
documentation of the Java classes (`JRC`); when the own sounds change, `PythonLanguageServer.setOwnSounds` replaces it.
Sounds go on when the program ends; the stop button, a restart and changing the workspace stop them.
Tests: `src/test/python/SystemTest.py`.

### 7.2 The library Graphics and Games

Graphics and Games (Klaus Reinold, [informatikschulbuch.de](https://informatikschulbuch.de/jahrgangsstufe-9-uebersicht/objektorientierte-modellierung-und-programmierung),
documentation at gng4py.informatikschulbuch.de) is the German teaching library of the textbook (Rechteck, Kreis,
Dreieck, Text, Figur, Turtle, Ereignisbehandlung). It's registered as library `graphics_and_games` (kind `"ide"`,
package `pygame-ce`) under the module names of the original, so the textbook's templates run unchanged:

```python
from graphics_and_games_klassen import Figur, Rechteck   # also: from graphics_and_games_klassen import *
from intern.zeichenfenster import Zeichenfenster
```

The modules lie in `runtime/gng/` and are written to `/home/pyodide/.ide/` keeping their paths (top level modules
`graphics_and_games_klassen` and `ide_gng`, package `intern`):

- `ide_gng.py`: the original's `intern/zeichenfenster.py` (version of May 2026: held keys call `TasteGedrueckt`
  in every tick), adapted to the IDE. `Zeichenfenster` and the internal classes live here, so that a folder
  `intern` of the user's project can't replace them for `graphics_and_games_klassen`.
- `graphics_and_games_klassen.py`: the original's wrapper classes, nearly unchanged (`from ide_gng import *`).
- `intern/zeichenfenster.py`: re-exports `ide_gng` (`__all__`).

`Zeichenfenster` is reachable like in the original: the templates import it from `intern.zeichenfenster`
(`Zeichenfenster().Pausieren()`, `Zeichenfenster().Darstellen()`), and the original's `graphics_and_games_klassen`
has no `__all__`, so `from graphics_and_games_klassen import *` defines `Zeichenfenster` and the colors (`ROT`, ...)
as well. It isn't predefined without import.

The original runs its main loop (events, `TasteGedrueckt`, `AktionAusfuehren` if started, drawing; `FPS` ticks per
second, 4 by default) in a thread. There are no threads in Pyodide, so `ide_gng` runs this loop (`_Takt`) like
graphics2d runs its game loop: while the main program waits (`ide_base.SLEEP_HOOK`) and in `after_main` (adapter
in `ide_runner._ADAPTERS`) as long as an observer's class overrides `AktionAusfuehren`, `TasteGedrueckt` or
`MausGeklickt` (`_hat_akteure`; the original's window stays open until it's closed). Frames: see the docstring of
`ide_gng.py`.

Timing details the templates depend on: like in the original, changes of objects (positions, sizes) are applied when
the window is drawn, i.e. at the end of each tick and in `Figur.Gehen`/`FensterNeuZeichnen`, so collision tests inside
a tick see the state of the last frame (in template 4_7_A10 Florian picks the flower on his start cell only because of
that). Outside ticks (main program) collision tests apply pending changes first, because the original's thread draws
concurrently.

Bugs of the original fixed: `sichtbar=False` in constructors, `Text.TextVerkleinern`, invisible texts were drawn,
`Turtle.EnthaeltFarbe`, a 5x5 square at (0, 0) for each turtle, keys released before the next tick were lost (or
raised `ValueError`), `Figur.Darstellen()`; `Zeichenfenster.Darstellen` (used by template 4_7_A00) is
`FensterNeuZeichnen`; the default width of `Dreieck` is 100 (was 1001).

Language server: real stubs in `languageserver/GraphicsAndGamesStub.ts` (German docstrings of the original;
`intern.zeichenfenster` is a submodule in `SUBMODULES`). The parameters of `TasteGedrueckt` and `MausGeklickt` are
positional-only, so overrides with other parameter names (`MausGeklickt(self, x, y, button)`) are no errors.
Tests: `src/test/python/GraphicsAndGamesTest.py` (includes two templates verbatim).

---

## 8. Build, dev server and deployment

- `vite.plugin-python.ts`: in the dev server, serves Pyodide's and pyright's files unprocessed from
  `node_modules` (Vite's import analysis must not touch them), and copies `server.headers` onto every response
  (Vite leaves them off "304 Not Modified" responses and off files served by other middlewares).
- `isPyodideAsset` keeps Pyodide's file names in the build (`assets/pyodide/...`); the IDE build and the
  embedded build both contain the Python worker, Pyodide and the pyright worker as separate assets.
- `src/tools/WorkerTools.ts`: workers are created through a blob URL if the script comes from another origin
  (the embedded IDE is usually loaded from another server than the page that embeds it).
- **Cross-origin isolation:** for mode "sab" the page needs `Cross-Origin-Opener-Policy: same-origin` and
  `Cross-Origin-Embedder-Policy: require-corp` (`vite.config.ts` sends them in the dev server). Then all
  resources from other origins need CORS or a `Cross-Origin-Resource-Policy` header, and worker scripts need
  the COEP header themselves. Without the headers, Chrome/Edge use mode "jspi", other browsers mode "basic".

---

## 9. Tests

`src/test/python/*.py` are vitest test files like the Java tests (plugin `pythonTestFilePlugin`, harness
`src/test/PythonTestHarness.ts`). Blocks start with `"""::`, an optional JSON object gives `expectedOutput`,
`expectedError` or `input`:

```python
"""::
input() reads lines given by the test
{"input": ["Alice", "42"], "expectedOutput": "Name? Age? Alice is 42 years old.\n"}
"""
name = input("Name? ")
age = int(input("Age? "))
print(f"{name} is {age} years old.")
```

The programs run through the whole stack (`PythonCompiler`, `Interpreter`, `PythonRuntime`, `PythonEngine`), with
Pyodide in process (`PythonInProcessHost`, mode "basic", loaded once per vitest worker from
`node_modules/pyodide`). The harness loads the libraries a test program imports before it runs
(`PythonEngine.loadImportedPackages`), because `runSynchronously` can't wait for them; libraries imported while
the program runs can't be loaded in mode "basic". Pausing, stepping, paced mode and loading libraries while the
program runs need a browser and were tested manually with Playwright, as was the debugger view.
`DebuggerViewTest.py` tests its Python side (`ide_inspect.py`) directly.

The console is tested on both levels: `ConsoleTest.py` tests `ide_inspect.py` (request "execute" in a stack
frame, the console's namespace), `src/test/PythonRepl.test.ts` executes console statements through `PythonRepl`
after program runs (namespace, values and their children, errors, files, requests for the namespace). The
interpreter's timer drives the statements there, so these tests are asynchronous. Statements in a paused program
need a browser (mode "basic" can't pause).

The test runner (6.10): `src/test/PythonTestFinder.test.ts` tests which tests are found (node ids, start buttons;
no Pyodide needed), `src/test/PytestTestFramework.test.ts` runs tests with pytest through the whole stack and
checks what the test runner gets (events, results, texts of failures). Breakpoints in tests and stopping a test
were tested with Playwright in modes "sab" and "jspi".
