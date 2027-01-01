import type { IMain } from "../../common/IMain";
import type { ExternalRuntime } from "../../common/interpreter/ExternalRuntime";
import type { Interpreter } from "../../common/interpreter/Interpreter";
import { Thread } from "../../common/interpreter/Thread";
import type { CompilerFile } from "../../common/module/CompilerFile";
import type { ProgramPointerPositionInfo } from "../../common/monacoproviders/ProgramPointerManager";
import type { DebugInfoSource } from "../debugger/DebugInfoSource";
import { PythonMessages } from "../language/PythonMessages";
import { currentLanguageId } from "../../../tools/language/LanguageManager";
import type { PythonModule } from "../PythonModule";
import type { PythonHost } from "./PythonHost";
import {
    BreakpointInfo, breakpointIndex, ControlState, CTL_CMD, CTL_CMD_READY, CTL_FRAME_PENDING, CTL_PACED, CTL_PAUSE_REQUEST,
    CTL_PERMITS, CTL_POS_FILE, CTL_POS_LINE, CTL_REQUEST_LENGTH, CTL_SPEED, CTL_STDIN_LENGTH, CTL_STDIN_STATE, CTL_VERSION, CTL_WAKE,
    DebugCommand, DebugRequest, DebugRequestWithoutId, DebugResponse, DebugVariable, FromEngine, MAX_FILES, MAX_LINES,
    PauseSnapshot, ProgramError, RunStatus, SIGATTENTION, SIGINT, STDIN_EOF, STDIN_READY, TestEvent, UserSpritesheet
} from "./PythonProtocol";
import { pythonErrorHtml, pythonErrorRange } from "./PythonErrorHtml";
import { PygameEventQueue } from "./pygame/PygameEventQueue";
import { PygameScreen } from "./pygame/PygameScreen";
import { SystemLibrarySupport } from "./system/SystemLibrarySupport";
import type { UserLibraryFiles } from "./PythonProtocol";

export type RunFile = {
    file: CompilerFile,
    /**
     * path relative to project folder. Python files without suffix get ".py" (see PythonCompiler.#collectRunFiles),
     * so that they can be imported.
     */
    path: string,
    /** path as shown in the IDE (differs from path if ".py" has been added) */
    displayPath: string,
    /** python files only */
    module?: PythonModule
};

type RuntimeState = "notStarted" | "starting" | "running" | "paused" | "done";

/** value: result of a console statement (null if there's nothing to show) */
export type DoneInfo = { status: RunStatus, error: ProgramError | null, statementCount: number | null, value?: DebugVariable | null };

/**
 * Console statement the runtime executes instead of a program (see PythonRepl)
 * @param newSession true: in a new namespace, otherwise in the namespace of the previous run or statement
 */
export type ConsoleStatement = { statement: string, newSession: boolean };

/**
 * Tests the runtime runs with pytest instead of a program (see PytestTestFramework, ide_pytest.py)
 * @param tests pytest node ids
 * @param onEvent called whenever a test starts or has finished
 */
export type PythonTestRun = { tests: string[], onEvent: (event: TestEvent) => void };

const STDERR_COLOR = 0xff6060;
const INFO_COLOR = 0x808080;

/** after a stop request: time until the engine is terminated if the program doesn't stop (see #armStopTimer) */
const STOP_TIMEOUT_MS = 2000;
const STOP_TIMEOUT_BASIC_MODE_MS = 300;
/** time the engine may spend loading libraries after a stop request (not counted against STOP_TIMEOUT_MS) */
const LIBRARY_LOADING_WAIT_LIMIT_MS = 60000;

/**
 * Executes one python program for the interpreter: the program's only step (PythonStep) calls executeStep
 * which drives the python engine (PythonWorkerHost/PythonEngine). Pausing, single steps and the program
 * pointer are handled via the ExternalRuntime interface.
 *
 * Speed: at maximum speed the program runs freely in the engine ("free mode"). With a speed limit
 * ("paced mode") the engine needs a permit for each line: each interpreter step grants one.
 *
 * Instead of a program it can execute a console statement (see PythonRepl): it runs like a program (output, input,
 * stop, breakpoints in the project's files), but ends with Thread.returnFromREPLProgram. Or it runs tests (see
 * PythonTestRun): like a program, but the results are reported to the test runner.
 *
 * All IDE instances of a page share the engine (see PythonHosts), which runs one program at a time: a runtime that
 * starts stops the runtimes of the other IDE instances first.
 */
export class PythonRuntime implements ExternalRuntime, DebugInfoSource {

    static #nextRunId = 1;
    readonly runId: number = PythonRuntime.#nextRunId++;

    /** runtimes of all IDE instances which have started and aren't done yet */
    static #activeRuntimes: Set<PythonRuntime> = new Set();

    #state: RuntimeState = "notStarted";
    #thread?: Thread;
    #pauseAtStart: boolean = false;
    #pauseRequestedBeforeStart: boolean = false;
    #position?: { file: number, line: number };
    #commandPending: boolean = false;
    #paced: boolean = false;
    /** speed the engine knows (see #currentSpeed) */
    #speed: number = -1;
    #permitsSent: number = 0;
    #permitsConsumed: number = 0;
    #permitsToSend: number = 0;
    #done?: DoneInfo;
    #stopRequested: boolean = false;
    #stopRequestedAt: number = 0;
    #stopTimer?: any;
    #lastAttention: number = 0;
    #basicModeHintShown: boolean = false;

    #listener = (message: FromEngine) => this.#onMessage(message);
    #breakpointListener = () => this.#sendControl(false);

    /** libraries imported while the program ran which couldn't be loaded then (see ide_imports.py) */
    #deferredLibraries: string[] = [];

    /** debugger view: state of the program at the current pause, requests (sent one after the other) */
    #snapshot?: PauseSnapshot;
    #debugRequests: { request: DebugRequest, resolve: (response: DebugResponse | undefined) => void }[] = [];
    #debugRequestInFlight?: { request: DebugRequest, resolve: (response: DebugResponse | undefined) => void };
    #nextDebugRequestId: number = 1;
    /** incremented whenever a console statement has been executed in the paused program (values may have changed) */
    #valuesVersion: number = 0;

    #doneWaiters: ((done: DoneInfo) => void)[] = [];

    /** display of a pygame program (created when the program opens it) */
    #pygameScreen?: PygameScreen;
    #pygameEventQueue?: PygameEventQueue;

    /** library system (SystemTools, Files, Gamepad, Sound), created when the run request is sent */
    #system?: SystemLibrarySupport;

    /**
     * @param libraryModules libraries the IDE provides: top level module name -> pyodide packages
     * (see PythonLibraryManager.getLibraryModules)
     * @param consoleStatement executed instead of the program starting with files[entry]
     * @param testRun tests executed instead of the program
     */
    /** user libraries the workspace uses (set by PythonCompiler) */
    userLibraries: UserLibraryFiles[] = [];

    constructor(private host: PythonHost, private interpreter: Interpreter, private files: RunFile[],
        private entry: number, private libraryModules: Record<string, string[]>, private main?: IMain,
        private consoleStatement?: ConsoleStatement, private testRun?: PythonTestRun) {
    }

    attach(thread: Thread) {
        this.#thread = thread;
        thread.externalRuntime = this;
        thread.callbackAfterTerminated = () => this.#requestStop();
    }

    // ----------------- ExternalRuntime -----------------------------------------------

    getCurrentPosition(): ProgramPointerPositionInfo | undefined {
        let position = this.#position;
        const shared = this.host.shared;
        if (this.#state == "running" && this.#paced && shared && this.host.mode == "sab") {
            const line = Atomics.load(shared.ctl, CTL_POS_LINE);
            position = line > 0 ? { file: Atomics.load(shared.ctl, CTL_POS_FILE), line: line } : undefined;
        }
        if (!position) return undefined;
        const runFile = this.files[position.file];
        if (!runFile) return undefined;
        return {
            programOrmoduleOrFile: runFile.file,
            range: { startLineNumber: position.line, startColumn: 1, endLineNumber: position.line, endColumn: 1 }
        };
    }

    requestPause(): void {
        if (this.host.status == "ready" && this.host.mode == "basic") {
            this.#showBasicModeHint();
            return;
        }
        switch (this.#state) {
            case "notStarted":
            case "starting":
                this.#pauseRequestedBeforeStart = true;
                break;
            case "running":
                this.#sendControl(true);
                break;
        }
    }

    step(kind: "into" | "over" | "out"): void {
        if (this.#state != "paused" || this.#commandPending) return;
        const command = kind == "into" ? DebugCommand.StepInto : kind == "over" ? DebugCommand.StepOver : DebugCommand.StepOut;
        this.#sendCommand(command);
    }

    pauseAtFirstStatement(): void {
        this.#pauseAtStart = true;
    }

    getExecutedStatementCount(): number | undefined {
        return this.#done?.statementCount ?? undefined;
    }

    // ----------------- result -----------------------------------------------------------

    /**
     * Resolves when the program (or console statement) has ended, also if it has been stopped.
     */
    whenDone(): Promise<DoneInfo> {
        if (this.#done) return Promise.resolve(this.#done);
        return new Promise(resolve => this.#doneWaiters.push(resolve));
    }

    /**
     * Prints an error of a console statement into the output if it occurred inside the project's files (with links
     * to the lines of the traceback). The console only shows its message.
     */
    printConsoleError(error: ProgramError) {
        if (error.frames.length > 0) this.#reportError(error);
    }

    // ----------------- debugger view (PythonDebugger) ---------------------------------

    /**
     * Stack of the paused program (undefined if it isn't paused)
     */
    getPauseSnapshot(): PauseSnapshot | undefined {
        return this.#isPausedForRequests() ? this.#snapshot : undefined;
    }

    getRunFile(index: number): RunFile | undefined {
        return this.files[index];
    }

    /**
     * Asks the paused program for variables, children of values or the value of a watch expression, or lets it
     * execute a console statement (see ide_inspect.py). Resolves with undefined if the program doesn't stay paused
     * until it answers.
     */
    requestDebugInfo(request: DebugRequestWithoutId): Promise<DebugResponse | undefined> {
        if (!this.#isPausedForRequests()) return Promise.resolve(undefined);
        const fullRequest = { ...request, id: this.#nextDebugRequestId++ } as DebugRequest;
        return new Promise(resolve => {
            this.#debugRequests.push({
                request: fullRequest, resolve: (response) => {
                    if (response && request.kind == "execute") this.#valuesVersion++;
                    resolve(response);
                }
            });
            this.#sendNextDebugRequest();
        });
    }

    /**
     * Changes whenever a console statement has been executed in the paused program: the debugger view shows the
     * values again.
     */
    getValuesVersion(): number {
        return this.#valuesVersion;
    }

    #isPausedForRequests(): boolean {
        return this.#state == "paused" && !this.#commandPending;
    }

    #sendNextDebugRequest() {
        if (this.#debugRequestInFlight || this.#debugRequests.length == 0) return;
        if (!this.#isPausedForRequests()) {
            this.#cancelDebugRequests();
            return;
        }
        const next = this.#debugRequests.shift()!;
        const shared = this.host.shared;
        if (this.host.mode == "sab" && shared) {
            const bytes = new TextEncoder().encode(JSON.stringify(next.request));
            if (bytes.length > shared.request.length) {
                next.resolve({ id: next.request.id, error: "too long" });
                this.#sendNextDebugRequest();
                return;
            }
            this.#debugRequestInFlight = next;
            shared.request.set(bytes);
            Atomics.store(shared.ctl, CTL_REQUEST_LENGTH, bytes.length);
            Atomics.store(shared.ctl, CTL_CMD, DebugCommand.Request);
            Atomics.store(shared.ctl, CTL_CMD_READY, 1);
            Atomics.notify(shared.ctl, CTL_CMD_READY);
        } else {
            this.#debugRequestInFlight = next;
            this.host.send({ type: "debugRequest", runId: this.runId, request: next.request });
        }
    }

    #onDebugResponse(response: DebugResponse) {
        const inFlight = this.#debugRequestInFlight;
        // responses to cancelled requests are ignored
        if (!inFlight || inFlight.request.id != response.id) return;
        this.#debugRequestInFlight = undefined;
        inFlight.resolve(response);
        this.#sendNextDebugRequest();
    }

    /**
     * The program continues (or ends): requests which haven't been answered yet won't be answered.
     */
    #cancelDebugRequests() {
        const requests = this.#debugRequests;
        const inFlight = this.#debugRequestInFlight;
        this.#debugRequests = [];
        this.#debugRequestInFlight = undefined;
        inFlight?.resolve(undefined);
        requests.forEach(r => r.resolve(undefined));
    }

    // ----------------- step function --------------------------------------------------

    /**
     * Called by the interpreter each time it executes the program's step (see PythonStep).
     */
    executeStep(thread: Thread): number {
        switch (this.#state) {
            case "notStarted":
                this.#start();
                break;
            case "paused":
                // scheduler runs again, but runtime is paused: continue button has been pressed
                if (!this.#commandPending) this.#sendCommand(DebugCommand.Continue);
                break;
            case "running":
                this.#updatePacedMode();
                if (this.#paced) {
                    if (this.#outstandingPermits() < this.#permitCap()) {
                        this.#grantPermit();
                        // execute next step in this time slice
                        return 0;
                    }
                } else if (this.host.mode == "sab" && performance.now() - this.#lastAttention > 100) {
                    // let the engine flush its output buffer
                    this.#attention();
                }
                break;
        }

        if (this.#state == "done") {
            this.#finish(thread);
            return 0;
        }

        thread.yieldUntilNextTick();
        return 0;
    }

    // ----------------- starting -------------------------------------------------------

    #start() {
        this.#state = "starting";
        this.#stopRunsOfOtherIdeInstances();
        PythonRuntime.#activeRuntimes.add(this);
        this.host.addListener(this.#listener);
        for (const runFile of this.files) runFile.module?.breakpointListeners.add(this.#breakpointListener);

        if (this.host.runsSynchronously && this.host.status == "ready") {
            this.#sendRun();
            return;
        }

        const wasReady = this.host.status == "ready";
        const startTime = performance.now();
        if (!wasReady) this.#printInfo(PythonMessages.loadingPython());
        // a stopped program's download continues (see #armStopTimer), this run starts afterwards
        if (this.host.loadingPackages) this.#printInfo(PythonMessages.waitingForLibraries());

        this.host.ensureReady().then(() => {
            if (!wasReady) {
                this.#printInfo(PythonMessages.pythonLoaded(this.host.pythonVersion ?? "", ((performance.now() - startTime) / 1000).toFixed(1)));
            }
            return this.host.whenIdle();
        }).then(() => {
            // the previous program may have been terminated forcibly, then the engine has to be loaded again
            return this.host.ensureReady();
        }).then(() => {
            if (this.#stopRequested) {
                this.#setDone({ status: "stopped", error: null, statementCount: null });
            } else {
                this.#sendRun();
            }
        }).catch((err) => {
            this.#printError(PythonMessages.pythonCouldNotBeLoaded(String(err?.message ?? err)));
            this.#setDone({ status: "error", error: null, statementCount: null });
        });
    }

    /**
     * The engine is shared by all IDE instances of the page and runs one program at a time: programs and console
     * statements of the other IDE instances are stopped (this runtime waits until the engine is idle, see #start).
     */
    #stopRunsOfOtherIdeInstances() {
        for (const runtime of Array.from(PythonRuntime.#activeRuntimes)) {
            if (runtime.host == this.host && runtime.interpreter != this.interpreter) runtime.#stopForOtherIdeInstance();
        }
    }

    #stopForOtherIdeInstance() {
        if (this.#state == "done" || this.#stopRequested) return;
        this.#printInfo(PythonMessages.stoppedForOtherEditor());
        // as the stop button does: the interpreter terminates the program's thread, which requests the stop
        // (see attach). Without IDE (tests) the runtime is stopped directly.
        if (this.main) this.interpreter.stop(false);
        this.#requestStop();
    }

    #sendRun() {
        this.#paced = this.#shouldBePaced();
        this.#speed = this.#currentSpeed();

        if (this.host.mode == "basic" && (this.#pauseAtStart || this.#pauseRequestedBeforeStart)) {
            this.#showBasicModeHint();
        }

        const control: ControlState = {
            paced: this.#paced,
            pauseRequested: this.#pauseRequestedBeforeStart,
            breakpoints: this.#collectBreakpoints(),
            speed: this.#speed
        };

        const shared = this.host.shared;
        if (this.host.mode == "sab" && shared) {
            shared.ctl.fill(0);
            Atomics.store(shared.interrupt, 0, 0);
            // the engine is idle: input events of the previous run are discarded
            shared.pygameEvents.fill(0);
            this.#pygameEventQueue = new PygameEventQueue(shared.pygameEvents);
            this.#writeSharedControl(control);
        }
        // mode "sab": writes the state of gamepads and microphone into shared memory, otherwise it's sent with the request
        this.#system = new SystemLibrarySupport(this.interpreter, this.host, this.runId, this.files);
        const systemState = this.#system.start();

        this.host.setBusy(this.runId);
        // a program run replaces the console's namespace, a console statement continues it or starts a new one
        this.host.namespaceOwner = this.interpreter;
        this.#state = "running";
        this.host.send({
            type: "run",
            request: {
                runId: this.runId,
                files: this.files.map(f => ({
                    path: f.path, text: f.file.getText(),
                    alias: f.displayPath != f.path ? f.displayPath : undefined,
                    hidden: f.file.isHiddenFromUser() || undefined,
                    writeProtected: f.file.isProtectedFromUser() || undefined
                })),
                entry: this.entry,
                userLibraries: this.userLibraries,
                libraryModules: this.libraryModules,
                pauseAtStart: this.#pauseAtStart,
                statement: this.consoleStatement?.statement,
                newSession: this.consoleStatement?.newSession,
                tests: this.testRun?.tests,
                control: control,
                userSpritesheet: this.#userSpritesheetForRun(),
                ownSounds: this.interpreter.soundPlayer.getOwnSoundNames(),
                systemState: systemState,
                languageId: currentLanguageId
            }
        });
    }

    /**
     * The sprite libraries of the workspace (the same GraphicsManager holds for java's Sprite class). They are only
     * sent if the engine hasn't got them yet.
     * @returns undefined: engine has got them already
     */
    #userSpritesheetForRun(): UserSpritesheet | null | undefined {
        const graphicsManager = this.interpreter.graphicsManager;
        const data = graphicsManager?.pixiSpritesheetData;
        const pixels = data && graphicsManager.pngImageData ? graphicsManager.pngImageData : null;
        if (pixels === this.host.sentUserSpritesheet) return undefined;
        this.host.sentUserSpritesheet = pixels;
        if (!pixels) return null;
        return { width: data.meta.size.w, height: data.meta.size.h, pixels: pixels, frames: JSON.stringify(data.frames) };
    }

    // ----------------- control state --------------------------------------------------

    #shouldBePaced(): boolean {
        return this.host.mode != "basic" && typeof this.#thread?.maxStepsPerSecond == "number";
    }

    /**
     * Speed slider or SystemTools.set_speed: switches paced mode on/off, tells the engine the new speed
     */
    #updatePacedMode() {
        const paced = this.#shouldBePaced();
        const speed = this.#currentSpeed();
        if (paced != this.#paced || speed != this.#speed) {
            this.#paced = paced;
            this.#speed = speed;
            this.#sendControl(false);
        }
    }

    /**
     * speed in lines per second as the program sees it (SystemTools.get_speed), -1: maximum speed
     */
    #currentSpeed(): number {
        const speed = this.interpreter.getStepsPerSecond();
        return speed < 0 ? -1 : Math.min(Math.round(speed), 2147483647);
    }

    #permitCap(): number {
        return Math.max(1, Math.ceil((this.#thread?.maxStepsPerSecond ?? 1) / 30));
    }

    #outstandingPermits(): number {
        if (this.host.mode == "sab" && this.host.shared) return Atomics.load(this.host.shared.ctl, CTL_PERMITS);
        return this.#permitsSent - this.#permitsConsumed;
    }

    #grantPermit() {
        if (this.host.mode == "sab" && this.host.shared) {
            Atomics.add(this.host.shared.ctl, CTL_PERMITS, 1);
            Atomics.notify(this.host.shared.ctl, CTL_PERMITS);
            return;
        }
        this.#permitsSent++;
        // all permits of this time slice are sent in one message
        if (this.#permitsToSend++ == 0) {
            queueMicrotask(() => {
                const count = this.#permitsToSend;
                this.#permitsToSend = 0;
                if (this.#state != "done") this.host.send({ type: "permits", count: count });
            });
        }
    }

    #collectBreakpoints(): BreakpointInfo[] {
        const breakpoints: BreakpointInfo[] = [];
        this.files.forEach((runFile, index) => {
            runFile.module?.breakpoints.forEach((once, line) => {
                breakpoints.push({ file: index, line: line, once: once });
            });
        });
        return breakpoints;
    }

    #writeSharedControl(control: ControlState) {
        const shared = this.host.shared!;
        for (let i = 0; i < Math.min(this.files.length, MAX_FILES); i++) {
            shared.breakpoints.fill(0, i * MAX_LINES, (i + 1) * MAX_LINES);
        }
        for (const bp of control.breakpoints) {
            const index = breakpointIndex(bp.file, bp.line);
            if (index >= 0) shared.breakpoints[index] = bp.once ? 2 : 1;
        }
        Atomics.store(shared.ctl, CTL_PACED, control.paced ? 1 : 0);
        Atomics.store(shared.ctl, CTL_SPEED, control.speed);
        if (control.pauseRequested) Atomics.store(shared.ctl, CTL_PAUSE_REQUEST, 1);
        Atomics.add(shared.ctl, CTL_VERSION, 1);
    }

    /**
     * Sends changed control state (breakpoints, paced mode, pause request) to the engine.
     */
    #sendControl(pauseRequested: boolean) {
        if (this.#state != "running" && this.#state != "paused") return;
        const control: ControlState = {
            paced: this.#paced, pauseRequested: pauseRequested, breakpoints: this.#collectBreakpoints(), speed: this.#speed
        };
        switch (this.host.mode) {
            case "sab":
                this.#writeSharedControl(control);
                Atomics.notify(this.host.shared!.ctl, CTL_PERMITS);
                this.#attention();
                break;
            case "jspi":
                this.host.send({ type: "control", control: control });
                break;
        }
    }

    /**
     * mode "sab": lets the engine call its python signal handler which reads control state and flushes output
     */
    #attention() {
        const shared = this.host.shared;
        if (!shared) return;
        this.#lastAttention = performance.now();
        // don't overwrite a pending stop request (SIGINT)
        Atomics.compareExchange(shared.interrupt, 0, 0, SIGATTENTION);
    }

    #sendCommand(command: DebugCommand) {
        this.#commandPending = true;
        this.#cancelDebugRequests();
        const shared = this.host.shared;
        if (this.host.mode == "sab" && shared) {
            Atomics.store(shared.ctl, CTL_CMD, command);
            Atomics.store(shared.ctl, CTL_CMD_READY, 1);
            Atomics.notify(shared.ctl, CTL_CMD_READY);
        } else {
            this.host.send({ type: "command", runId: this.runId, command: command });
        }
    }

    // ----------------- messages from engine ----------------------------------------------

    #onMessage(message: FromEngine) {
        if (message.type == "packageLoading") {
            // also packages of an earlier run (loaded after its end, see "deferred") delay this run's stop
            if (this.#stopTimer) this.#armStopTimer();
            return;
        }
        if (!("runId" in message) || message.runId != this.runId) return;
        if (this.#system?.handleMessage(message)) return;
        switch (message.type) {
            case "stdout":
                this.interpreter.printManager.print(message.text, false, undefined);
                break;
            case "stderr":
                this.interpreter.printManager.print(message.text, false, STDERR_COLOR);
                break;
            case "packages":
                switch (message.event) {
                    case "loading": this.#printInfo(PythonMessages.loadingPackages(message.names)); break;
                    case "loaded": this.#printInfo(PythonMessages.packagesLoaded(message.details ?? "")); break;
                    case "failed": this.#printError(PythonMessages.packagesFailed(message.names, message.details ?? "")); break;
                    // shown after the program's output (see #finish)
                    case "deferred": this.#deferredLibraries.push(message.names); break;
                }
                break;
            case "input":
                this.#readInput();
                break;
            case "image":
                this.#printImage(message.png);
                break;
            case "pygameDisplay":
                if (this.#pygameScreen) {
                    this.#pygameScreen.setSize(message.width, message.height);
                } else {
                    this.#createPygameScreen(message.width, message.height);
                }
                break;
            case "pygameFrame":
                this.#showPygameFrame(message.bitmap);
                break;
            case "pygameMouseVisible":
                this.#pygameScreen?.setMouseVisible(message.visible);
                break;
            case "pygameCursor":
                this.#pygameScreen?.setCursor(message.cursor);
                break;
            case "pygamePointerLock":
                this.#pygameScreen?.setPointerLock(message.locked);
                break;
            case "clipboard":
                navigator.clipboard?.writeText?.(message.text).catch(() => { /* no permission */ });
                break;
            case "download":
                PythonRuntime.#download(message.filename, message.data);
                break;
            case "testEvent":
                // output of the test has been printed already (the engine flushes it before the event)
                this.interpreter.printManager.flush();
                this.testRun?.onEvent(message.event);
                break;
            case "paused":
                this.#onPaused(message.snapshot);
                break;
            case "debugResponse":
                this.#onDebugResponse(message.response);
                break;
            case "visualDebugger":
                // built by the engine (an invalid call raises an error in the program)
                this.main?.getDebugger()?.visualDebugger?.configureFromProgram(message.configuration);
                break;
            case "resumed":
                if (this.#state == "paused") this.#state = "running";
                this.#commandPending = false;
                this.#position = undefined;
                this.#cancelDebugRequests();
                break;
            case "waitingForPermit":
                this.#position = { file: message.file, line: message.line };
                this.#permitsConsumed = message.consumed;
                break;
            case "done":
                this.#setDone(message);
                break;
            case "fatal":
                this.#printError(PythonMessages.internalError(message.error));
                break;
        }
    }

    #onPaused(snapshot: PauseSnapshot) {
        if (this.#state == "done") return;
        this.#state = "paused";
        this.#commandPending = false;
        this.#position = { file: snapshot.file, line: snapshot.line };
        this.#snapshot = snapshot;
        this.interpreter.printManager.flush();
        this.interpreter.pauseAtExternalRuntimePosition();
    }

    #readInput() {
        const inputManager = this.interpreter.inputManager;
        if (!inputManager) {
            this.#sendInput(undefined);
            return;
        }
        // the prompt has already been printed by python
        this.interpreter.printManager.flush();
        inputManager.readInput("", undefined, (value: string) => ({ convertedValue: value, errorMessage: undefined }),
            (value: string) => this.#sendInput(value));
    }

    #sendInput(text: string | undefined) {
        if (this.#state == "done") return;
        const shared = this.host.shared;
        if (this.host.mode == "sab" && shared) {
            if (text === undefined) {
                Atomics.store(shared.ctl, CTL_STDIN_STATE, STDIN_EOF);
            } else {
                const bytes = new TextEncoder().encode(text).slice(0, shared.stdin.length);
                shared.stdin.set(bytes);
                Atomics.store(shared.ctl, CTL_STDIN_LENGTH, bytes.length);
                Atomics.store(shared.ctl, CTL_STDIN_STATE, STDIN_READY);
            }
            Atomics.notify(shared.ctl, CTL_STDIN_STATE);
        } else {
            this.host.send({ type: "input", runId: this.runId, text: text });
        }
    }

    // ----------------- stopping and finishing --------------------------------------------

    #requestStop() {
        if (this.#state == "done" || this.#stopRequested) return;
        this.#stopRequested = true;

        switch (this.#state) {
            case "notStarted":
                this.#setDone({ status: "stopped", error: null, statementCount: null });
                return;
            case "starting":
                // run hasn't been sent yet, #start checks #stopRequested
                return;
        }

        const shared = this.host.shared;
        if (this.host.mode == "sab" && shared) {
            Atomics.store(shared.interrupt, 0, SIGINT);
            Atomics.store(shared.ctl, CTL_WAKE, 1);
            for (const index of [CTL_WAKE, CTL_CMD_READY, CTL_PERMITS, CTL_STDIN_STATE]) {
                Atomics.notify(shared.ctl, index);
            }
        }
        // mode "sab" as well: while the engine loads libraries it receives messages, so it doesn't start the program
        // afterwards (and a library imported while the program runs raises KeyboardInterrupt)
        this.host.send({ type: "stop", runId: this.runId });

        this.#stopRequestedAt = performance.now();
        this.#armStopTimer();
    }

    /**
     * Terminates the engine if it doesn't stop in time. Time the engine spends loading libraries doesn't count
     * (message "packageLoading", see #onMessage): the stop can't take effect before the download has finished, and
     * terminating the engine would throw the download away (and load pyodide anew). This wait is limited to
     * LIBRARY_LOADING_WAIT_LIMIT_MS, though.
     */
    #armStopTimer() {
        if (this.#stopTimer) clearTimeout(this.#stopTimer);
        this.#stopTimer = undefined;
        if (this.#state == "done") return;

        const waitedMs = performance.now() - this.#stopRequestedAt;
        if (this.host.loadingPackages && waitedMs < LIBRARY_LOADING_WAIT_LIMIT_MS) {
            this.#stopTimer = setTimeout(() => this.#armStopTimer(), LIBRARY_LOADING_WAIT_LIMIT_MS - waitedMs);
            return;
        }

        // a program in mode "basic" can't receive the stop message while running
        const timeout = this.host.mode == "basic" ? STOP_TIMEOUT_BASIC_MODE_MS : STOP_TIMEOUT_MS;
        this.#stopTimer = setTimeout(() => {
            if (this.#state == "done") return;
            this.host.terminate();
            if (this.host.mode != "basic") this.#printError(PythonMessages.programWasStoppedForcibly());
            this.#setDone({ status: "stopped", error: null, statementCount: null });
        }, timeout);
    }

    #setDone(done: DoneInfo) {
        if (this.#state == "done") return;
        this.#done = done;
        this.#state = "done";
        PythonRuntime.#activeRuntimes.delete(this);
        this.#position = undefined;
        this.#cancelDebugRequests();
        this.#system?.stop();
        if (this.#stopTimer) clearTimeout(this.#stopTimer);
        this.host.removeListener(this.#listener);
        for (const runFile of this.files) runFile.module?.breakpointListeners.delete(this.#breakpointListener);
        const waiters = this.#doneWaiters;
        this.#doneWaiters = [];
        waiters.forEach(waiter => waiter(done));
    }

    #finish(thread: Thread) {
        const done = this.#done!;
        if (this.consoleStatement) {
            if (done.status == "error" && done.error) this.printConsoleError(done.error);
        } else if (done.status == "error" && done.error && !this.testRun) {
            // test runs: the test runner shows errors (e.g. pytest couldn't be loaded) with the tests
            this.#reportError(done.error);
        }
        if (this.#deferredLibraries.length > 0) {
            this.#printInfo(PythonMessages.librariesLoadedAfterRun(this.#deferredLibraries.join(", ")));
        }
        if (this.consoleStatement) {
            // errors of console statements are shown in the console, the interpreter doesn't stop with an error
            thread.returnFromREPLProgram();
            return;
        }
        if (done.status == "error" && !this.testRun) {
            thread.terminate(true);
            return;
        }
        thread.return(undefined);
    }

    // ----------------- output ---------------------------------------------------------

    #printInfo(text: string) {
        this.interpreter.printManager.print(text, true, INFO_COLOR);
    }

    #printError(text: string) {
        this.interpreter.printManager.print(text, true, STDERR_COLOR);
    }

    #showBasicModeHint() {
        if (this.#basicModeHintShown) return;
        this.#basicModeHintShown = true;
        this.#printInfo(PythonMessages.noPauseInThisBrowser());
    }

    #printImage(png: Uint8Array) {
        const printManager = this.interpreter.printManager;
        if (printManager.isTestPrintManager()) return;
        const img = document.createElement("img");
        img.src = URL.createObjectURL(new Blob([<Uint8Array<ArrayBuffer>>png], { type: "image/png" }));
        img.style.maxWidth = "100%";
        img.style.display = "block";
        printManager.printHtmlElement(img);
    }

    // ----------------- pygame ---------------------------------------------------------

    /**
     * graphics2d: Bitmap.download_as_png_file
     */
    static #download(filename: string, data: Uint8Array) {
        if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") return;
        const a = document.createElement("a");
        a.download = filename;
        a.href = URL.createObjectURL(new Blob([<Uint8Array<ArrayBuffer>>data], { type: "application/octet-stream" }));
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }

    /**
     * The program opened pygame's display: it's shown in the graphics area (not in tests, which have none)
     */
    #createPygameScreen(width: number, height: number): PygameScreen | undefined {
        if (!this.interpreter.graphicsManager?.graphicsDiv) return undefined;
        this.#pygameScreen = new PygameScreen(this.interpreter, width, height, (events) => this.#sendPygameEvents(events));
        return this.#pygameScreen;
    }

    #showPygameFrame(bitmap: ImageBitmap) {
        const screen = this.#pygameScreen ?? this.#createPygameScreen(bitmap.width, bitmap.height);
        if (screen) {
            screen.showFrame(bitmap);
        } else {
            bitmap.close();
        }
        // the engine may send the next frame
        const shared = this.host.shared;
        if (this.host.mode == "sab" && shared) Atomics.store(shared.ctl, CTL_FRAME_PENDING, 0);
    }

    #sendPygameEvents(events: number[][]) {
        if (this.#state == "done") return;
        if (this.host.mode == "sab" && this.#pygameEventQueue) {
            for (const event of events) this.#pygameEventQueue.push(event);
        } else {
            this.host.send({ type: "pygameEvents", runId: this.runId, events: events.flat() });
        }
    }

    #reportError(error: ProgramError) {
        const printManager = this.interpreter.printManager;
        const errorFile = error.file != null ? this.files[error.file]?.file : undefined;
        const errorRange = pythonErrorRange(error.line, error.column);

        if (printManager.isTestPrintManager() || !this.main) {
            printManager.print(error.traceback || (error.message ? `${error.type}: ${error.message}` : error.type), true, STDERR_COLOR);
        } else {
            const outerDiv = pythonErrorHtml(error, index => this.files[index], this.main);
            outerDiv.style.marginTop = '10px';
            printManager.printHtmlElement(outerDiv);

            if (errorFile && errorRange) {
                this.interpreter.exceptionMarker?.markExceptionByFileAndRange(errorFile, errorRange);
            }
        }
    }
}
