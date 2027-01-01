import type { PyodideAPI } from "pyodide";
import {
    BlockingMode, CTL_CMD, CTL_CMD_READY, CTL_CONSUMED, CTL_PACED, CTL_PAUSE_REQUEST, CTL_PERMITS, CTL_POS_FILE,
    CTL_POS_LINE, CTL_REQUEST_LENGTH, CTL_SPEED, CTL_STDIN_LENGTH, CTL_STDIN_STATE, CTL_VERSION, CTL_WAKE, ControlState, DebugCommand,
    DebugRequest, DebugResponse, DebugVariable, FromEngine, MAX_FILES, MAX_LINES, ProgramError, ProjectFile, RunRequest, RunStatus, SharedBuffers, STDIN_EOF, STDIN_IDLE, STDIN_READY, SystemSpritesheetUrls,
    STDIN_WAITING, ToEngine
} from "./PythonProtocol";

import ideBasePy from "./scripts/ide_base.py?raw";
import ideDebuggerPy from "./scripts/ide_debugger.py?raw";
import ideImportsPy from "./scripts/ide_imports.py?raw";
import ideInspectPy from "./scripts/ide_inspect.py?raw";
import ideVisualPy from "./scripts/ide_visual.py?raw";
import idePytestPy from "./scripts/ide_pytest.py?raw";
import ideRunnerPy from "./scripts/ide_runner.py?raw";
import idePlotPy from "./scripts/ide_plot.py?raw";
import idePygamePy from "./scripts/ide_pygame.py?raw";
import spritelibraryPy from "./scripts/spritelibrary.py?raw";
import systemPy from "./scripts/system.py?raw";
import { PygameEngineSupport } from "./pygame/PygameEngineSupport";
import { SystemEngineSupport } from "./system/SystemEngineSupport";
import { PYTHON_API_NAMES, VisualDebuggerApi, VisualDebuggerApiError, VisualDebuggerApiMethod } from "../../common/debugger/visual/VisualDebuggerApi";
import { checkMarkCall, isMarkMethod } from "../../common/debugger/visual/VisualDebuggerMarks";

/** the package graphics2d (python modules in ./graphics, see PythonLibraries.ts) */
const graphics2dModules: Record<string, string> = import.meta.glob<string>("./graphics/*.py",
    { query: "?raw", import: "default", eager: true });

/** Graphics and Games (python modules in ./gng: the top level modules graphics_and_games_klassen and ide_gng and the
 * package intern, see PythonLibraries.ts); keys: "./gng/<path>" */
const gngModules: Record<string, string> = import.meta.glob<string>("./gng/**/*.py",
    { query: "?raw", import: "default", eager: true });

const IDE_MODULES = "/home/pyodide/.ide";
const PROJECT = "/home/pyodide/project";
/** files of user libraries, one folder per package (see ide_base.USERLIBS) */
const USER_LIBRARIES = "/home/pyodide/.userlibs";

/** value of a promise in mode "jspi" if the program has been stopped meanwhile (see ide_base.py) */
const STOP = "__ide_stop__";

type PendingKind = "command" | "input" | "permit" | "yield" | "sleep";

type RunResult = { status: RunStatus, error: ProgramError | null, statementCount: number | null, value?: DebugVariable | null };

/**
 * Files the engine reads while a program runs. They are read synchronously, because python can't wait for
 * promises in every blocking mode.
 */
export interface EngineResources {
    /** the IDE's spritesheet (see spritelibrary.py) */
    systemSpritesheet?: SystemSpritesheetUrls;
    /** font files for graphics2d: name ("sans", "sans-bold", "mono-italic", ...) -> url (see SystemFontUrls) */
    fonts?: Record<string, string>;
    /** names of the sounds of the library system (see system.py) */
    sounds?: string[];
    /** web worker: synchronous XMLHttpRequest, tests: file system */
    readBinary(url: string): Uint8Array;
}

/**
 * Runs python programs with pyodide. Lives inside the python web worker (see PythonWorker.ts); tests use it
 * in process (mode "basic").
 *
 * It provides the javascript module ide_ctl for the python helper modules in ./scripts and implements its
 * blocking functions for the three blocking modes (see PythonProtocol.ts).
 */
export class PythonEngine {

    #runId: number = -1;
    /** language of the IDE (messages of VisualDebugger.configure) */
    #languageId: string = "de";
    /** configuration of the visual debugger the current run builds */
    #visualDebuggerApi: VisualDebuggerApi = new VisualDebuggerApi(PYTHON_API_NAMES);
    #files: string[] = [];

    // mode "sab":
    #ctl?: Int32Array;
    #stdinBytes?: Uint8Array;
    #breakpoints?: Uint8Array;
    #requestBytes?: Uint8Array;
    #lastVersion: number = -1;
    // how many milliseconds Atomics.wait wakes up too late on average (see #sleep)
    #oversleep: number = 0;

    #pygame: PygameEngineSupport;
    #system: SystemEngineSupport;

    // modes "jspi" and "basic":
    #control: ControlState = { paced: false, pauseRequested: false, breakpoints: [], speed: -1 };
    #controlDirty: boolean = true;
    #permits: number = 0;
    #consumed: number = 0;
    #stopped: boolean = false;
    #pending?: { kind: PendingKind, resolve: (value: any) => void, timer?: any };

    // mode "sab": pyodide's interrupt buffer (SIGINT: stop, see PythonRuntime.#requestStop)
    #interrupt?: Int32Array;

    // packages imported while the program ran which couldn't be loaded then (see ide_imports.py)
    #deferredPackages: string[] = [];

    // files in the project folder as written by #writeProject (path -> text)
    #projectFiles: Map<string, string> = new Map();

    // a request for the console's namespace is being answered (see handleSessionRequest): nothing may block
    #answeringSessionRequest: boolean = false;

    // mode "jspi": requests of the debugger view the paused program hasn't answered yet, command received while
    // the program answered a request
    #debugRequests: DebugRequest[] = [];
    #queuedCommand?: DebugCommand;

    // output buffer
    #outputChunks: { stream: "stdout" | "stderr", text: string }[] = [];
    #outputLength: number = 0;
    #lastFlush: number = 0;

    /**
     * For tests (mode "basic"): lines returned by input()
     */
    inputQueue: string[] = [];

    /**
     * @param canSuspend JavaScript Promise Integration is available: programs are started with callPromising, so
     * python code can wait for promises (run_sync), e.g. while a library is loaded (see ide_imports.py)
     */
    private constructor(private pyodide: PyodideAPI, public readonly mode: BlockingMode, private canSuspend: boolean,
        private post: (message: FromEngine, transfer?: Transferable[]) => void, buffers?: SharedBuffers,
        resources?: EngineResources) {
        if (buffers) {
            this.#ctl = new Int32Array(buffers.control);
            this.#stdinBytes = new Uint8Array(buffers.stdin);
            this.#breakpoints = new Uint8Array(buffers.breakpoints);
            this.#requestBytes = new Uint8Array(buffers.request);
            this.#interrupt = new Int32Array(buffers.interrupt);
            pyodide.setInterruptBuffer(this.#interrupt);
        }
        this.#setupStreams();
        this.#registerIdeModule();
        this.#pygame = new PygameEngineSupport(pyodide, mode, post, this.#ctl, buffers?.pygameEvents, resources);
        this.#system = new SystemEngineSupport(pyodide, post, buffers?.system, resources?.sounds);
        this.#installHelperModules();
    }

    /**
     * Blocking mode: "sab" if buffers are given, otherwise "jspi" if available and allowed, otherwise "basic".
     */
    static async create(pyodide: PyodideAPI, buffers: SharedBuffers | undefined,
        post: (message: FromEngine, transfer?: Transferable[]) => void, allowJspi: boolean = true,
        resources?: EngineResources): Promise<PythonEngine> {
        const jspi = allowJspi && await PythonEngine.#jspiAvailable(pyodide);
        const mode: BlockingMode = buffers ? "sab" : jspi ? "jspi" : "basic";
        return new PythonEngine(pyodide, mode, jspi, post, buffers, resources);
    }

    static async #jspiAvailable(pyodide: PyodideAPI): Promise<boolean> {
        try {
            let f = pyodide.runPython("from pyodide.ffi import can_run_sync\ndef __ide_can_run_sync():\n    return can_run_sync()\n__ide_can_run_sync");
            let result = await f.callPromising();
            f.destroy();
            return result === true;
        } catch (e) {
            return false;
        }
    }

    getPythonVersion(): string {
        return this.pyodide.runPython("import sys\nsys.version.split()[0]");
    }

    #setupStreams() {
        const stdoutDecoder = new TextDecoder();
        const stderrDecoder = new TextDecoder();
        this.pyodide.setStdout({
            write: (bytes: Uint8Array) => {
                this.#write("stdout", stdoutDecoder.decode(bytes, { stream: true }));
                return bytes.length;
            }
        });
        this.pyodide.setStderr({
            write: (bytes: Uint8Array) => {
                this.#write("stderr", stderrDecoder.decode(bytes, { stream: true }));
                return bytes.length;
            }
        });
        if (this.mode == "sab") {
            this.pyodide.setStdin({ stdin: () => this.#readLineSab() ?? null });
        } else {
            this.pyodide.setStdin({ stdin: () => this.inputQueue.length > 0 ? this.inputQueue.shift() : null });
        }
    }

    #write(stream: "stdout" | "stderr", text: string) {
        if (text.length == 0) return;
        // SystemTools.get_print_log
        this.#system?.log(text);
        let last = this.#outputChunks[this.#outputChunks.length - 1];
        if (last && last.stream == stream) {
            last.text += text;
        } else {
            this.#outputChunks.push({ stream: stream, text: text });
        }
        this.#outputLength += text.length;
        // first output after a while is shown immediately, otherwise output is collected for some milliseconds.
        // Before blocking (pause, input, sleep, ...) and at the end of the program the buffer is flushed, in
        // mode "sab" the main thread additionally requests a flush periodically.
        if (this.#outputLength > 8192 || performance.now() - this.#lastFlush > 15) {
            this.flush();
        }
    }

    flush() {
        for (let chunk of this.#outputChunks) {
            this.post({ type: chunk.stream, runId: this.#runId, text: chunk.text });
        }
        this.#outputChunks = [];
        this.#outputLength = 0;
        this.#lastFlush = performance.now();
    }

    #installHelperModules() {
        let FS = this.pyodide.FS;
        FS.mkdirTree(IDE_MODULES);
        FS.mkdirTree(PROJECT);
        for (const [module, source] of [["ide_base", ideBasePy], ["ide_inspect", ideInspectPy], ["ide_debugger", ideDebuggerPy],
        ["ide_imports", ideImportsPy], ["ide_runner", ideRunnerPy], ["ide_plot", idePlotPy], ["ide_pygame", idePygamePy],
        ["ide_pytest", idePytestPy], ["ide_visual", ideVisualPy],
        // modules for the programs (see PythonLibraries.ts, kind "ide")
        ["spritelibrary", spritelibraryPy], ["system", systemPy]]) {
            FS.writeFile(`${IDE_MODULES}/${module}.py`, source);
        }
        FS.mkdirTree(`${IDE_MODULES}/graphics2d`);
        for (const [path, source] of Object.entries(graphics2dModules)) {
            FS.writeFile(`${IDE_MODULES}/graphics2d/${path.substring(path.lastIndexOf("/") + 1)}`, source);
        }
        for (const [path, source] of Object.entries(gngModules)) {
            const target = `${IDE_MODULES}/${path.substring("./gng/".length)}`;
            FS.mkdirTree(target.substring(0, target.lastIndexOf("/")));
            FS.writeFile(target, source);
        }
        this.pyodide.runPython(`import sys\nif "${IDE_MODULES}" not in sys.path:\n    sys.path.insert(0, "${IDE_MODULES}")\nimport ide_runner`);
    }

    #registerIdeModule() {
        this.pyodide.registerJsModule("ide_ctl", {
            mode: this.mode,
            flush: () => this.flush(),
            sleep: (ms: number) => this.#sleep(ms),
            readLine: (prompt: string) => this.#readLine(prompt),
            readControl: () => this.#readControl(),
            waitForPermit: (file: number, line: number) => this.#waitForPermit(file, line),
            waitForCommand: (snapshotJson: string) => this.#waitForCommand(snapshotJson),
            // requests of the debugger view while the program is paused (see ide_inspect.py)
            takeRequest: () => this.#takeRequest(),
            answerRequest: (responseJson: string) => {
                this.post({ type: "debugResponse", runId: this.#runId, response: JSON.parse(responseJson) });
                return this.#waitForCommand(undefined);
            },
            yieldToEventLoop: () => this.#yieldToEventLoop(),
            // library imported while the program runs (see ide_imports.py)
            loadPackages: (packagesJson: string) => this.#loadPackagesWhileRunning(JSON.parse(packagesJson)),
            deferPackages: (packagesJson: string) => {
                const packages: string[] = JSON.parse(packagesJson);
                this.#deferredPackages.push(...packages);
                this.post({ type: "packages", runId: this.#runId, event: "deferred", names: packages.join(", ") });
            },
            showImage: (data: any) => {
                const png: Uint8Array = data.toJs();
                data.destroy();
                this.post({ type: "image", runId: this.#runId, png: png }, [png.buffer]);
            },
            // test run: a test starts or has finished (TestEvent as json, see ide_pytest.py); its output comes first
            testEvent: (eventJson: string) => {
                this.flush();
                this.post({ type: "testEvent", runId: this.#runId, event: JSON.parse(eventJson) });
            },
            // VisualDebugger.set_type(...) etc. (see ide_visual.py): method name (camel case, see VisualDebuggerApi) and
            // arguments as json; returns the error message if a call is invalid. Methods that mark objects and array
            // elements are only checked here, the marks are kept in ide_visual.py.
            visualDebugger: (method: string, argsJson: string) => {
                try {
                    const args = JSON.parse(argsJson);
                    if (isMarkMethod(method)) {
                        checkMarkCall(PYTHON_API_NAMES, method, args);
                        return undefined;
                    }
                    const configuration = this.#visualDebuggerApi.call(<VisualDebuggerApiMethod>method, args);
                    this.post({ type: "visualDebugger", runId: this.#runId, configuration: JSON.stringify(configuration) });
                } catch (error) {
                    if (!(error instanceof VisualDebuggerApiError)) throw error;
                    return this.#languageId == "en" ? error.text.en : error.text.de;
                }
                // undefined, not null: pyodide converts null to jsnull, not to None
                return undefined;
            }
        });
    }

    // ---------------- blocking functions of module ide_ctl --------------------------------

    #sleep(ms: number): Promise<any> | undefined {
        if (this.#answeringSessionRequest) return undefined;
        const deadline = performance.now() + ms;
        switch (this.mode) {
            case "sab": {
                // Atomics.wait may wake up late (with a coarse system timer up to ~15 ms, so pygame's
                // clock.tick(60) would give only ~32 frames per second): it waits for the time left minus the
                // average lateness, the rest is busy waiting. Rare outliers (measured: median 0.5 ms, max 15 ms)
                // hardly change the average, so busy waiting stays short.
                const ctl = this.#ctl!;
                let left: number;
                while ((left = deadline - performance.now()) > 0 && Atomics.load(ctl, CTL_WAKE) == 0) {
                    const coarse = Math.min(left - this.#oversleep - 1, 100);
                    if (coarse > 0) {
                        const start = performance.now();
                        if (Atomics.wait(ctl, CTL_WAKE, 0, coarse) == "timed-out") {
                            const late = Math.max(0, performance.now() - start - coarse);
                            this.#oversleep = Math.min(this.#oversleep * 0.9 + late * 0.1, 20);
                        }
                    }
                    this.pyodide.checkInterrupt();
                }
                return undefined;
            }
            case "jspi":
                if (this.#stopped) return Promise.resolve(STOP);
                return new Promise(resolve => {
                    let timer = setTimeout(() => { this.#pending = undefined; resolve(undefined); }, ms);
                    this.#pending = { kind: "sleep", resolve: resolve, timer: timer };
                });
            case "basic":
                while (performance.now() < deadline) { /* busy waiting: nothing can block */ }
                return undefined;
        }
    }

    #readLine(prompt: string): Promise<any> | string | undefined {
        // no input while a request for the console's namespace is answered (EOFError)
        if (this.#answeringSessionRequest) return undefined;
        switch (this.mode) {
            case "sab":
                return this.#readLineSab(prompt);
            case "jspi":
                if (this.#stopped) return Promise.resolve(STOP);
                this.post({ type: "input", runId: this.#runId, prompt: prompt });
                return new Promise(resolve => {
                    this.#pending = { kind: "input", resolve: resolve };
                });
            case "basic":
                if (this.inputQueue.length > 0) return this.inputQueue.shift();
                return undefined;
        }
    }

    #readLineSab(prompt: string = ""): string | undefined {
        if (this.#answeringSessionRequest) return undefined;
        const ctl = this.#ctl!;
        Atomics.store(ctl, CTL_STDIN_STATE, STDIN_WAITING);
        this.post({ type: "input", runId: this.#runId, prompt: prompt });
        let state: number;
        while ((state = Atomics.load(ctl, CTL_STDIN_STATE)) == STDIN_WAITING) {
            Atomics.wait(ctl, CTL_STDIN_STATE, STDIN_WAITING, 100);
            this.pyodide.checkInterrupt();
        }
        Atomics.store(ctl, CTL_STDIN_STATE, STDIN_IDLE);
        if (state == STDIN_EOF) return undefined;
        const length = Atomics.load(ctl, CTL_STDIN_LENGTH);
        return new TextDecoder().decode(this.#stdinBytes!.slice(0, length));
    }

    /**
     * @returns control state as json string if it changed since last call, otherwise undefined
     */
    #readControl(): string | undefined {
        if (this.mode == "sab") {
            const ctl = this.#ctl!;
            const version = Atomics.load(ctl, CTL_VERSION);
            if (version == this.#lastVersion) return undefined;
            this.#lastVersion = version;
            const breakpoints: { file: number, line: number, once: boolean }[] = [];
            const bps = this.#breakpoints!;
            for (let file = 0; file < Math.min(this.#files.length, MAX_FILES); file++) {
                const offset = file * MAX_LINES;
                for (let line = 0; line < MAX_LINES; line++) {
                    const value = bps[offset + line];
                    if (value != 0) breakpoints.push({ file: file, line: line, once: value == 2 });
                }
            }
            const control: ControlState = {
                paced: Atomics.load(ctl, CTL_PACED) == 1,
                pauseRequested: Atomics.exchange(ctl, CTL_PAUSE_REQUEST, 0) == 1,
                breakpoints: breakpoints,
                speed: Atomics.load(ctl, CTL_SPEED)
            }
            return JSON.stringify(control);
        }

        if (!this.#controlDirty) return undefined;
        this.#controlDirty = false;
        const json = JSON.stringify(this.#control);
        this.#control.pauseRequested = false;
        return json;
    }

    /**
     * Paced mode: waits for permission to execute the line.
     * @returns true if permission is granted, otherwise control state (json string) or undefined: python
     * code has to check control state again (pause requested, paced mode switched off)
     */
    #waitForPermit(file: number, line: number): boolean | string | undefined | Promise<any> {
        switch (this.mode) {
            case "sab": {
                this.flush();
                const ctl = this.#ctl!;
                Atomics.store(ctl, CTL_POS_FILE, file);
                Atomics.store(ctl, CTL_POS_LINE, line);
                const versionAtStart = this.#lastVersion;
                while (true) {
                    const permits = Atomics.load(ctl, CTL_PERMITS);
                    if (permits > 0) {
                        if (Atomics.compareExchange(ctl, CTL_PERMITS, permits, permits - 1) == permits) {
                            Atomics.add(ctl, CTL_CONSUMED, 1);
                            return true;
                        }
                        continue;
                    }
                    if (Atomics.load(ctl, CTL_VERSION) != this.#lastVersion) {
                        // main thread changed control state (e.g. pause requested)
                        return this.#readControl();
                    }
                    if (this.#lastVersion != versionAtStart) {
                        // control state has been read meanwhile by signal handler (called by checkInterrupt)
                        return undefined;
                    }
                    Atomics.wait(ctl, CTL_PERMITS, 0, 100);
                    this.pyodide.checkInterrupt();
                }
            }
            case "jspi":
                if (this.#stopped) return Promise.resolve(STOP);
                if (this.#permits > 0) {
                    this.#permits--;
                    this.#consumed++;
                    return true;
                }
                this.flush();
                this.post({ type: "waitingForPermit", runId: this.#runId, file: file, line: line, consumed: this.#consumed });
                return new Promise(resolve => {
                    this.#pending = { kind: "permit", resolve: resolve };
                });
            case "basic":
                return true;
        }
    }

    /**
     * Program is paused: waits for the next command. DebugCommand.Request means that the debugger view sent a
     * request (see #takeRequest); the program answers it and calls this method again (answerRequest).
     * @param snapshotJson undefined: still the same pause (after answering a request)
     */
    #waitForCommand(snapshotJson: string | undefined): number | Promise<any> {
        this.flush();
        const snapshot = snapshotJson === undefined ? undefined : JSON.parse(snapshotJson);
        switch (this.mode) {
            case "sab": {
                const ctl = this.#ctl!;
                if (snapshot) {
                    Atomics.store(ctl, CTL_CMD_READY, 0);
                    this.post({ type: "paused", runId: this.#runId, snapshot: snapshot });
                }
                while (Atomics.load(ctl, CTL_CMD_READY) != 1) {
                    Atomics.wait(ctl, CTL_CMD_READY, 0, 100);
                    this.pyodide.checkInterrupt();
                }
                Atomics.store(ctl, CTL_CMD_READY, 0);
                const command = Atomics.load(ctl, CTL_CMD);
                if (command != DebugCommand.Request) this.post({ type: "resumed", runId: this.#runId });
                return command;
            }
            case "jspi":
                if (this.#stopped) return Promise.resolve(STOP);
                if (snapshot) this.post({ type: "paused", runId: this.#runId, snapshot: snapshot });
                if (this.#queuedCommand !== undefined) {
                    const command = this.#queuedCommand;
                    this.#queuedCommand = undefined;
                    this.post({ type: "resumed", runId: this.#runId });
                    return command;
                }
                if (this.#debugRequests.length > 0) return DebugCommand.Request;
                return new Promise(resolve => {
                    this.#pending = { kind: "command", resolve: resolve };
                });
            case "basic":
                return DebugCommand.Continue;
        }
    }

    /**
     * ide_ctl.takeRequest: the DebugRequest (json) the debugger view sent to the paused program
     */
    #takeRequest(): string {
        if (this.mode == "sab") {
            const length = Atomics.load(this.#ctl!, CTL_REQUEST_LENGTH);
            return new TextDecoder().decode(this.#requestBytes!.slice(0, length));
        }
        return JSON.stringify(this.#debugRequests.shift() ?? {});
    }

    #yieldToEventLoop(): Promise<any> | undefined {
        if (this.mode != "jspi") return undefined;
        if (this.#stopped) return Promise.resolve(STOP);
        return new Promise(resolve => {
            // setTimeout(0) would be throttled to 4 ms, a MessageChannel isn't
            const channel = new MessageChannel();
            channel.port1.onmessage = () => {
                channel.port1.close();
                resolve(this.#stopped ? STOP : this.#readControl());
            };
            channel.port2.postMessage(0);
        });
    }

    #resolvePending(kind: PendingKind | "any", value: any): boolean {
        const pending = this.#pending;
        if (!pending || (kind != "any" && pending.kind != kind)) return false;
        this.#pending = undefined;
        if (pending.timer) clearTimeout(pending.timer);
        pending.resolve(value);
        return true;
    }

    // ---------------- messages from main thread (modes "jspi" and "basic") ----------------

    handleMessage(message: ToEngine) {
        switch (message.type) {
            case "control":
                this.#control = message.control;
                this.#controlDirty = true;
                if (this.#pending?.kind == "permit" && (message.control.pauseRequested || !message.control.paced)) {
                    this.#resolvePending("permit", this.#readControl());
                }
                break;
            case "permits":
                this.#permits += message.count;
                if (this.#pending?.kind == "permit" && this.#permits > 0) {
                    this.#permits--;
                    this.#consumed++;
                    this.#resolvePending("permit", true);
                }
                break;
            case "command":
                if (message.runId == this.#runId) {
                    // requests the program hasn't answered yet are obsolete
                    this.#debugRequests = [];
                    if (this.#resolvePending("command", message.command)) {
                        this.post({ type: "resumed", runId: this.#runId });
                    } else {
                        // the program is answering a request of the debugger view
                        this.#queuedCommand = message.command;
                    }
                }
                break;
            case "debugRequest":
                if (message.runId == this.#runId) {
                    this.#debugRequests.push(message.request);
                    this.#resolvePending("command", DebugCommand.Request);
                }
                break;
            case "pygameEvents":
                this.#pygame.receiveEvents(message.runId, message.events);
                break;
            case "systemState":
                this.#system.receiveState(message.runId, message.state);
                break;
            case "input":
                if (message.runId == this.#runId) this.#resolvePending("input", message.text);
                break;
            case "stop":
                if (message.runId == this.#runId) {
                    this.#stopped = true;
                    this.#resolvePending("any", STOP);
                }
                break;
            case "sessionRequest":
                // the web worker queues it behind a running program (see PythonWorker.ts)
                this.handleSessionRequest(message.request);
                break;
        }
    }

    /**
     * Request for the console's namespace while no program runs (see handle_session_request in ide_runner.py). The
     * code it executes (watch expressions, __repr__ of the program's classes) can't wait for input or sleep: nobody
     * would answer.
     */
    handleSessionRequest(request: DebugRequest) {
        let response: DebugResponse;
        this.#answeringSessionRequest = true;
        try {
            const runner = this.pyodide.pyimport("ide_runner");
            try {
                response = JSON.parse(runner.handle_session_request(JSON.stringify(request)));
            } finally {
                runner.destroy();
            }
        } catch (err) {
            response = { id: request.id, error: String((err as Error)?.message ?? err) };
        } finally {
            this.#answeringSessionRequest = false;
        }
        this.post({ type: "sessionResponse", response: response });
    }

    // ---------------- running programs ----------------------------------------------------

    /**
     * Runs a program or a console statement: loads the libraries it imports, then executes it.
     */
    async run(request: RunRequest): Promise<void> {
        this.#prepare(request);
        try {
            // the imports of user libraries count as well
            const libraryFiles = (request.userLibraries ?? []).flatMap(l => l.files);
            await this.#loadPackages(this.#importedPackages([...request.files, ...libraryFiles], request.entry, request.libraryModules, request.statement,
                PythonEngine.#implicitImports(request)));
        } catch (err) {
            this.#done(this.#errorToResult(err));
            return;
        }
        this.#done(this.canSuspend ? await this.#executeAsync(request) : this.#executeSync(request));

        // libraries imported while the program ran which couldn't be loaded then: the next run finds them
        // (runs are executed one after the other, see PythonWorker.ts)
        const deferred = this.#deferredPackages;
        this.#deferredPackages = [];
        if (deferred.length > 0) {
            try {
                await this.#loadPackages(deferred);
            } catch (err) {
                console.error(err);
            }
        }
    }

    /**
     * Runs a program synchronously (mode "basic" or "sab"). Libraries have to be loaded before
     * (see loadImportedPackages). Used by tests.
     */
    runSynchronously(request: RunRequest) {
        this.#prepare(request);
        this.#done(this.#executeSync(request));
    }

    /**
     * Loads the libraries imported by the given files (for tests: runSynchronously can't load them).
     * @param testRun the files' tests are going to be run (pytest is needed then)
     */
    async loadImportedPackages(files: ProjectFile[], libraryModules: Record<string, string[]>, testRun: boolean = false) {
        await this.#loadPackages(this.#importedPackages(files, undefined, libraryModules, undefined, testRun ? ["pytest"] : []));
    }

    /**
     * Modules a run needs although its files don't import them: a test run is executed by pytest (see ide_pytest.py)
     */
    static #implicitImports(request: RunRequest): string[] {
        return request.tests ? ["pytest"] : [];
    }

    /**
     * pyodide packages of the libraries imported by the python files of the project and by the console statement
     * (see ide_imports.py)
     * @param implicitImports top level module names the run needs in addition
     */
    #importedPackages(files: ProjectFile[], entry: number | undefined, libraryModules: Record<string, string[]>,
        statement?: string, implicitImports: string[] = []): string[] {
        const sources = files.filter((file, index) => index == entry || file.path.endsWith(".py")).map(file => file.text);
        if (statement !== undefined) sources.push(statement);
        const ideImports = this.pyodide.pyimport("ide_imports");
        let moduleNames: string[];
        try {
            moduleNames = JSON.parse(ideImports.find_imports(JSON.stringify(sources)));
        } finally {
            ideImports.destroy();
        }
        const packages = new Set<string>();
        for (const name of moduleNames.concat(implicitImports)) {
            if (Object.hasOwn(libraryModules, name)) libraryModules[name].forEach(p => packages.add(p));
        }
        return Array.from(packages);
    }

    /**
     * ide_ctl.loadPackages: library imported while the program runs (see ide_imports.py)
     * @returns promise of STOP if the program has been stopped meanwhile
     */
    #loadPackagesWhileRunning(packages: string[]): Promise<string | undefined> {
        if (this.#stopped) return Promise.resolve(STOP);
        this.flush();
        return this.#loadPackages(packages)
            .catch(err => {
                this.post({ type: "packages", runId: this.#runId, event: "failed", names: packages.join(", "), details: String((err as Error)?.message ?? err) });
            })
            .then(() => this.#stopped ? STOP : undefined);
    }

    #prepare(request: RunRequest) {
        this.#runId = request.runId;
        if (request.languageId) this.#languageId = request.languageId;
        // each run builds a configuration of its own (VisualDebugger.set_type(...)...)
        this.#visualDebuggerApi = new VisualDebuggerApi(PYTHON_API_NAMES);
        this.#files = request.files.map(f => f.path);
        this.#control = request.control;
        this.#controlDirty = true;
        this.#lastVersion = -1;
        this.#permits = 0;
        this.#consumed = 0;
        this.#stopped = false;
        this.#pending = undefined;
        this.#deferredPackages = [];
        this.#debugRequests = [];
        this.#queuedCommand = undefined;
        this.#outputChunks = [];
        this.#outputLength = 0;
        this.#lastFlush = 0;
        this.#pygame.startRun(request.runId, request.userSpritesheet);
        this.#system.startRun(request.runId, request.systemState, request.ownSounds);
    }

    #requestJson(request: RunRequest): string {
        return JSON.stringify({
            files: this.#files, entry: request.entry, pauseAtStart: request.pauseAtStart,
            libraryModules: request.libraryModules,
            aliases: Object.fromEntries(request.files.filter(f => f.alias).map(f => [f.path, f.alias])),
            hidden: request.files.filter(f => f.hidden).map(f => f.path),
            writeProtected: request.files.filter(f => f.writeProtected).map(f => f.path),
            statement: request.statement, newSession: request.newSession, tests: request.tests,
            languageId: this.#languageId
        });
    }

    #executeSync(request: RunRequest): RunResult {
        if (this.#stopped) return this.#stoppedBeforeStart();
        try {
            this.#beforeRun(request);
            const runner = this.pyodide.pyimport("ide_runner");
            try {
                return this.#convertResult(runner.run(this.#requestJson(request)));
            } finally {
                runner.destroy();
            }
        } catch (err) {
            return this.#errorToResult(err);
        } finally {
            this.#afterRun();
        }
    }

    /**
     * Runs the program with callPromising, so that python code can wait for promises (run_sync): blocking
     * functions in mode "jspi", loading libraries while the program runs in all modes (see ide_imports.py).
     */
    async #executeAsync(request: RunRequest): Promise<RunResult> {
        if (this.#stopped) return this.#stoppedBeforeStart();
        try {
            this.#beforeRun(request);
            const runner = this.pyodide.pyimport("ide_runner");
            try {
                return this.#convertResult(await runner.run.callPromising(this.#requestJson(request)));
            } finally {
                runner.destroy();
            }
        } catch (err) {
            return this.#errorToResult(err);
        } finally {
            this.#afterRun();
        }
    }

    /**
     * The stop request arrived before the program started (e.g. while libraries were loaded): nothing is prepared
     * (#beforeRun may take long, e.g. importing matplotlib for ide_plot). Mode "sab": its SIGINT is still pending; it
     * mustn't interrupt the next python code (e.g. a request of the console).
     */
    #stoppedBeforeStart(): RunResult {
        if (this.#interrupt) Atomics.store(this.#interrupt, 0, 0);
        return { status: "stopped", error: null, statementCount: null };
    }

    #beforeRun(request: RunRequest) {
        this.#writeProject(request);
        // plt.show() has to send the diagrams to the IDE. If matplotlib is loaded while the program runs, its
        // diagrams are shown by #afterRun.
        if ("matplotlib" in this.pyodide.loadedPackages) this.pyodide.runPython("import ide_plot");
        this.post({ type: "started", runId: this.#runId });
    }

    #convertResult(result: any): RunResult {
        const [status, errorJson, count, valueJson] = result.toJs();
        result.destroy();
        return {
            status: status,
            error: errorJson ? JSON.parse(errorJson) : null,
            statementCount: typeof count == "number" ? count : null,
            value: valueJson ? JSON.parse(valueJson) : null
        }
    }

    #errorToResult(err: any): RunResult {
        const text = String((err as Error)?.message ?? err);
        if (text.includes("KeyboardInterrupt")) {
            return { status: "stopped", error: null, statementCount: null };
        }
        // error outside of the user's program (shouldn't happen)
        return {
            status: "error", statementCount: null,
            error: { type: "InternalError", message: text, file: null, line: null, column: null, traceback: String((err as Error)?.stack ?? err), frames: [] }
        };
    }

    #afterRun() {
        try {
            // diagrams still open at the end of the program (plt.show() forgotten)
            this.pyodide.runPython('import sys\nif "matplotlib.pyplot" in sys.modules:\n    import ide_plot\n    ide_plot.flush()');
        } catch (err) {
            this.#write("stderr", `${(err as Error)?.message ?? err}\n`);
        }
        this.flush();
        this.#pygame.endRun();
    }

    #done(result: RunResult) {
        this.post({
            type: "done", runId: this.#runId, status: result.status, error: result.error,
            statementCount: result.statementCount, value: result.value
        });
    }

    /**
     * Writes the files of the workspace into the project folder. A program starts with a fresh folder. A console
     * statement continues with the files of the previous run (the program may have written some): only files changed
     * in the IDE meanwhile are written.
     */
    #writeProject(request: RunRequest) {
        this.#writeUserLibraries(request);
        if (request.statement === undefined || request.newSession) {
            this.pyodide.runPython("import ide_runner\nide_runner.clear_project()");
            this.#projectFiles.clear();
        }
        const FS = this.pyodide.FS;
        for (const file of request.files) {
            if (this.#projectFiles.get(file.path) === file.text) continue;
            const path = `${PROJECT}/${file.path}`;
            const dir = path.slice(0, path.lastIndexOf("/"));
            FS.mkdirTree(dir);
            FS.writeFile(path, file.text);
            this.#projectFiles.set(file.path, file.text);
        }
        // python files without suffix are written as "<name>.py" (importable), the link lets open("<name>") find
        // them as well
        for (const file of request.files) {
            if (!file.alias) continue;
            try {
                FS.symlink(`${PROJECT}/${file.path}`, `${PROJECT}/${file.alias}`);
            } catch (err) {
                // path taken (e.g. by a folder of the same name): the file is still reachable as "<name>.py"
            }
        }
    }

    #userLibrariesKey: string = "";

    /**
     * Writes the files of the user libraries into their package folders (only if the set of library versions changed)
     */
    #writeUserLibraries(request: RunRequest) {
        const libraries = request.userLibraries ?? [];
        const key = libraries.map(l => l.pythonPackage + ":" + l.versionId).join(",");
        if (key === this.#userLibrariesKey) return;
        this.#userLibrariesKey = key;
        this.pyodide.runPython("import ide_runner\nide_runner.clear_user_libraries()");
        const FS = this.pyodide.FS;
        for (const library of libraries) {
            const base = `${USER_LIBRARIES}/${library.pythonPackage}`;
            FS.mkdirTree(base);
            let hasInit = false;
            for (const file of library.files) {
                const path = `${base}/${file.path}`;
                FS.mkdirTree(path.slice(0, path.lastIndexOf("/")));
                FS.writeFile(path, file.text);
                if (file.path == "__init__.py") hasInit = true;
            }
            // a regular package (namespace packages would work as well, but are easily shadowed)
            if (!hasInit) FS.writeFile(`${base}/__init__.py`, "");
        }
        this.pyodide.runPython("import importlib\nimportlib.invalidate_caches()");
    }

    async #loadPackages(packages: string[]) {
        const missing = packages.filter(p => !(p in this.pyodide.loadedPackages));
        if (missing.length == 0) return;

        const loadStart = performance.now();
        const failed: string[] = [];
        let failure = "";
        // A stop request can't take effect before the download has finished: the host doesn't count this time
        // against its stop timeout (terminating the engine would throw the download away). Pyodide installs the
        // packages with python code, which a stop request (SIGINT, mode "sab") mustn't interrupt: the interrupt
        // buffer is switched off meanwhile, a pending SIGINT takes effect afterwards.
        this.post({ type: "packageLoading", runId: this.#runId, loading: true });
        if (this.#interrupt) this.pyodide.setInterruptBuffer(undefined);
        try {
            await this.pyodide.loadPackage(missing, {
                checkIntegrity: false,
                messageCallback: (text: string) => {
                    const loading = text.match(/^Loading (.+)$/);
                    if (loading) this.post({ type: "packages", runId: this.#runId, event: "loading", names: loading[1] });
                },
                errorCallback: (text: string) => {
                    const name = text.match(/while loading (\S+?):/)?.[1];
                    if (name) failed.push(name);
                    else if (!failure && text.trim()) failure = text.trim();
                }
            });
        } finally {
            if (this.#interrupt) this.pyodide.setInterruptBuffer(this.#interrupt);
            this.post({ type: "packageLoading", runId: this.#runId, loading: false });
        }
        if (failed.length > 0 || failure) {
            this.post({ type: "packages", runId: this.#runId, event: "failed", names: failed.join(", "), details: failure });
        } else {
            const seconds = ((performance.now() - loadStart) / 1000).toFixed(1);
            this.post({ type: "packages", runId: this.#runId, event: "loaded", names: missing.join(", "), details: seconds });
        }
    }

}
