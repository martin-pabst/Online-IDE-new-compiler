import { GuiMessages } from "../../../client/main/gui/language/GuiMessages.ts";
import { GUIFile } from "../../../client/workspace/File.ts";
import { BreakpointManager } from "../BreakpointManager.ts";
import { Executable } from "../Executable.ts";
import { IMain } from "../IMain.ts";
import { InterpreterMessages as ProgramMessages } from "../language/InterpreterMessages.ts";
import { Module } from "../module/Module.ts";
import { ProgramPointerManager, ProgramPointerPositionInfo } from "../monacoproviders/ProgramPointerManager.ts";
import { RequiredResources } from "./RequiredResources.ts";
import { ActionManager } from "./ActionManager.ts";
import { getActiveControls, isStartButtonVisible, type ControlButtonsInfo } from "./ControlButtons.ts";
import { EventManager } from "./EventManager";
import { ExceptionMarker } from "./ExceptionMarker.ts";
import { ExceptionPrinter } from "./ExceptionPrinter.ts";
import type { ExternalRuntime } from "./ExternalRuntime.ts";
import { GraphicsManager } from "./GraphicsManager.ts";
import type { IAssertionObserver } from "./IAssertionObserver.ts";
import { IFilesManager as IFileManager } from "./IFilesManager.ts";
import { IInputManager } from "./IInputManager.ts";
import { InterpreterMessages } from './InterpreterMessages.ts';
import { DummyPrintManager, IPrintManager } from "./IPrintManager.ts";
import { KeyboardManager } from "./KeyboardManager.ts";
import type { LanguageRuntime } from "./LanguageRuntime.ts";
import { RunLoop } from "./RunLoop.ts";
import { Scheduler, type StartMode } from "./Scheduler";
import type { Program } from "./Program.ts";
import { SchedulerState } from "./SchedulerState.ts";
import type { Thread } from "./Thread.ts";
import type { Throwable } from "./ThrowableType.ts";
import { SoundPlayer } from "../../../tools/SoundPlayer";


type InterpreterEvents = "stop" | "done" | "resetRuntime" | "stateChanged" |
    "showProgramPointer" | "hideProgramPointer" | "afterExcecutableInitialized" | "start" |
    /** The program has executed steps at a speed which allows to show each of them (see isSlow). */
    "slowStepsExecuted" |
    "speedChanged";

/** All of them are optional: tests run without GUI. */
export type InterpreterComponents = {
    printManager?: IPrintManager,
    actionManager?: ActionManager,
    graphicsManager?: GraphicsManager,
    keyboardManager?: KeyboardManager,
    breakpointManager?: BreakpointManager,
    programPointerManager?: ProgramPointerManager,
    inputManager?: IInputManager,
    fileManager?: IFileManager,
    exceptionMarker?: ExceptionMarker,
    main?: IMain
}

/** see StepFuser */
export type StepFusionOptions = {
    enabled: boolean,
    /** false: fuse steps even if several threads are ready, so race conditions hardly ever occur */
    onlyWithSingleReadyThread: boolean
}

/** Below this speed the program pointer and the debugger view show each step. */
const MAX_STEPS_PER_SECOND_WITH_PROGRAM_POINTER = 20;

const PROGRAM_POINTER = "ProgramPointer";

/**
 * Starts, pauses and stops programs and tells the rest of the IDE about it. The program itself is executed by RunLoop,
 * Scheduler and Thread.
 */
export class Interpreter {

    scheduler: Scheduler;
    runLoop: RunLoop;

    executable?: Executable;
    languageRuntime?: LanguageRuntime;

    printManager: IPrintManager;
    graphicsManager?: GraphicsManager;
    keyboardManager?: KeyboardManager;
    breakpointManager?: BreakpointManager;
    programPointerManager?: ProgramPointerManager;
    inputManager?: IInputManager;
    fileManager?: IFileManager;
    exceptionMarker?: ExceptionMarker;
    /** plays the built-in sounds and the own ones of the workspace */
    readonly soundPlayer: SoundPlayer = new SoundPlayer(text => this.printManager.print(text, true, 0xff0000));
    private actionManager?: ActionManager;
    private main?: IMain;

    eventManager: EventManager<InterpreterEvents> = new EventManager();

    assertionObserverList: IAssertionObserver[] = [];

    /** parameter of System.exit if the program has called it */
    exitStatus: number | undefined;

    /** exception which has ended the program */
    exception: Throwable | undefined;

    /** see storeObject */
    #objectStore: Map<string, any> = new Map();

    public showTriangleAtProgramPointer: boolean = true;

    /** taken from the settings whenever the program starts or continues */
    stepFusionOptions: StepFusionOptions = { enabled: true, onlyWithSingleReadyThread: true };

    /**
     * false (default): code of user libraries runs at full speed and single steps don't stop in it (like the step
     * filters of Java debuggers); true: library code behaves like the program's own code. Setting
     * debugger.stepIntoLibraries.
     */
    stepIntoLibraries: boolean = false;

    constructor(components: InterpreterComponents = {}) {
        this.printManager = components.printManager ?? new DummyPrintManager();
        this.actionManager = components.actionManager;
        this.graphicsManager = components.graphicsManager;
        this.keyboardManager = components.keyboardManager;
        this.breakpointManager = components.breakpointManager;
        this.programPointerManager = components.programPointerManager;
        this.inputManager = components.inputManager;
        this.fileManager = components.fileManager;
        this.exceptionMarker = components.exceptionMarker;
        this.main = components.main;

        this.scheduler = new Scheduler(this);
        this.runLoop = new RunLoop(this);

        this.graphicsManager?.setInterpreter(this);
        this.breakpointManager?.attachToInterpreter(this);

        this.#registerActions();
        this.#updateButtons();
    }

    getMain(): IMain | undefined {
        return this.main;
    }

    runsEmbedded(): boolean {
        return !!this.main?.isEmbedded();
    }

    setExecutable(executable: Executable | undefined) {
        if (!executable) return;

        const previousRuntime = this.languageRuntime;
        this.executable = executable;
        this.languageRuntime = executable.getLanguageRuntime(this);
        if (previousRuntime != this.languageRuntime) previousRuntime?.onProgramStopped?.();

        executable.compileToJavascript();
        if (executable.isCompiledToJavascript) {
            this.#setState(SchedulerState.stopped);
            this.#hideAllProgramPointers();
            this.scheduler.setExecutable(executable);
            this.eventManager.fire("afterExcecutableInitialized", executable);
        } else {
            this.terminateProgram();
            this.#setState(SchedulerState.not_initialized);
        }
    }

    /**
     * The user has logged out: there's nothing to start any more.
     */
    reset() {
        this.terminateProgram();
        this.#setState(SchedulerState.not_initialized);
    }

    // ----------------- state ----------------------------------------------------------

    #state: SchedulerState = SchedulerState.not_initialized;

    /** time the program has been running so far (without pauses) */
    #runningTimeMs: number = 0;
    #runningSince: number = 0;

    get state(): SchedulerState {
        return this.#state;
    }

    isRunningOrPaused(): boolean {
        return this.#state == SchedulerState.running || this.#state == SchedulerState.paused;
    }

    /**
     * The only place where the state changes (except for #executeMarkedStep). The methods which call it are the transitions:
     * start..., pause, step..., stop, onProgramFinished, ...
     * @param withMessage program ends: print its execution time
     */
    #setState(newState: SchedulerState, withMessage: boolean = true) {
        const oldState = this.#state;
        const wasRunningOrPaused = this.isRunningOrPaused();
        this.#state = newState;
        const programHasEnded = newState == SchedulerState.stopped || newState == SchedulerState.error;

        if (oldState == SchedulerState.running) this.#runningTimeMs += performance.now() - this.#runningSince;
        if (newState == SchedulerState.running) {
            this.#readStepFusionOptions();
            this.#runningSince = performance.now();
            this.exceptionMarker?.removeExceptionMarker();
            this.#showOutputIfOutlineIsOpen();
            this.#focusOutputPanel();
        }

        if (programHasEnded) {
            this.hideProgrampointerPosition();
            this.eventManager.fire("stop");
            this.keyboardManager?.unsubscribeAllListeners();
            this.languageRuntime?.onProgramStopped?.();
        }

        this.#updateButtons();

        if (wasRunningOrPaused && !this.isRunningOrPaused()) {
            if (this.main?.getRepl()?.state != "standalone") this.main?.hideDebugger();
        } else if (!wasRunningOrPaused && this.isRunningOrPaused()) {
            this.main?.showDebugger();
            this.eventManager.fire("start");
        }

        this.eventManager.fire("stateChanged", oldState, newState);

        if (programHasEnded) {
            if (withMessage && oldState == SchedulerState.running) this.#printExecutionTime();
            this.scheduler.terminateAllThreads();
        }

        this.runLoop.setTimerActive(newState == SchedulerState.running);
    }

    #readStepFusionOptions() {
        const settings = this.main?.getSettings();
        if (!settings) return;
        this.stepFusionOptions = {
            enabled: settings.getValue("compiler.optimize.fuseSteps") != "no",
            onlyWithSingleReadyThread: settings.getValue("compiler.optimize.fuseStepsOnlyWithSingleThread") != "no"
        };
        this.stepIntoLibraries = settings.getValue("debugger.stepIntoLibraries") == "yes";
    }

    #printExecutionTime() {
        if (this.printManager.isTestPrintManager()) return;

        // the interpreter's own steps only drive an external runtime
        const externalRuntime = this.scheduler.mainThread?.externalRuntime;
        const stepCount = externalRuntime ? externalRuntime.getExecutedStatementCount?.() : this.scheduler.stepCountSinceStartOfProgram;

        let message = `${ProgramMessages.ExecutionTime()}: ${Math.round(this.#runningTimeMs * 100) / 100} ms`;
        if (typeof stepCount == "number") {
            const stepsPerSecond = Math.round(stepCount / this.#runningTimeMs * 1000);
            const formatted = stepsPerSecond < 1e6 ? stepsPerSecond : Math.trunc(stepsPerSecond / 1e3) / 1e3 + " million";
            message += `, ${stepCount} steps, ${formatted} steps/s`;
        }

        this.printManager.stopLogging();
        this.printManager.print("", true, undefined);
        this.printManager.print(message, true, undefined);
    }

    /** a started program shows its output: switch from the outline tab to the output tab */
    #showOutputIfOutlineIsOpen() {
        const rightDiv = this.main?.getRightDiv();
        if (rightDiv?.outlineTab?.isActive()) rightDiv.outputTab?.show();
    }

    /**
     * When a program starts, keyboard input should go to the program (and not into the editor's source code).
     * The embedded IDE only takes the focus from its own editor, never from other elements of the page.
     */
    #focusOutputPanel() {
        if (!this.main) return;
        const outputPanel = this.main.getRightDiv()?.outputTab?.bodyDiv;
        if (!outputPanel || outputPanel.contains(document.activeElement)) return;
        if (this.main.isEmbedded() && !this.main.getMainEditor()?.hasWidgetFocus()) return;
        outputPanel.focus({ preventScroll: true });
    }

    // ----------------- start ----------------------------------------------------------

    /** incremented whenever a start which waits for something (see #runWhenCompiled, stop) is outdated */
    #startRequestCounter: number = 0;

    /**
     * Like start, but waits until all edits are compiled: right after a keystroke the compiler hasn't run yet (it
     * waits for a short pause in typing) or is still running, and until it's done the edited module isn't startable.
     * Also waits for resources which are still loading (see RequiredResources).
     * Used by the start buttons and F5.
     */
    startWhenCompiled(fileToStart?: GUIFile, showProgramPointerBeforeFirstStep: boolean = false): Promise<void> {
        return this.#runWhenCompiled(() => this.start(fileToStart, showProgramPointerBeforeFirstStep));
    }

    /**
     * Calls action, which starts the program, as soon as all resources are loaded and all edits are compiled. A paused or running program isn't
     * started anew, so then action is called at once. Only the latest request is carried out: clicking twice starts
     * the program once, and stop cancels a waiting request.
     */
    async #runWhenCompiled(action: () => void): Promise<void> {
        const compiler = this.main?.getCompiler();
        if (this.isRunningOrPaused()) {
            action();
            return;
        }

        const resources = RequiredResources.whenLoaded();
        if (!compiler && !resources) {
            action();
            return;
        }

        const request = ++this.#startRequestCounter;
        if (resources) await resources;
        await compiler?.finishPendingCompilation();
        if (request == this.#startRequestCounter) action();
    }

    /**
     * Starts the program or continues a paused one.
     */
    start(fileToStart?: GUIFile, showProgramPointerBeforeFirstStep: boolean = false) {
        if (this.#state == SchedulerState.paused) {
            this.#continueProgram(showProgramPointerBeforeFirstStep);
        } else if (this.#prepareRun("run", fileToStart)) {
            this.#startPreparedRun(showProgramPointerBeforeFirstStep);
        }
    }

    /**
     * Prepares a new run of the program, see Scheduler.init.
     * @returns false if there's nothing to start
     */
    #prepareRun(startMode: StartMode, fileToStart?: GUIFile): boolean {
        const executable = this.executable;
        if (!executable || this.#state == SchedulerState.not_initialized) return false;

        this.graphicsManager?.shrinkGraphicsDiv();
        // sounds of the previous run: when a program ends normally, they play to the end
        this.soundPlayer.stopAll();
        this.#setState(SchedulerState.stopped);
        this.#hideAllProgramPointers();
        // (before Scheduler.init, which may set a breakpoint: the breakpoints are written into the programs anew)
        this.resetRuntime();

        const mainModule = fileToStart ? executable.getModuleManager().getModules().find(module => module.file == fileToStart) : undefined;
        const mainThread = this.scheduler.init(executable, mainModule ?? this.#findStartableModule(), startMode);
        if (!mainThread || mainThread.frames.length == 0) return false;

        this.languageRuntime?.onProgramInitialized?.(executable);
        mainThread.start();
        return true;
    }

    #startPreparedRun(showProgramPointerBeforeFirstStep: boolean = false) {
        this.#startRequestCounter++;
        this.main?.getBottomDiv()?.errorManager?.hideAllErrorDecorations();
        this.keyboardManager?.clearPressedKeys();

        this.exitStatus = undefined;
        this.exception = undefined;
        this.#runningTimeMs = 0;
        this.#speedBeforeProgramStart = { stepsPerSecond: this.stepsPerSecondGoal, isMaxSpeed: this.isMaxSpeed };
        this.runLoop.reset();

        this.#showProgramPointerIfSlow(showProgramPointerBeforeFirstStep);
        this.#setState(SchedulerState.running);
    }

    #showProgramPointerIfSlow(beforeFirstStep: boolean) {
        if (beforeFirstStep && this.stepsPerSecondGoal! < MAX_STEPS_PER_SECOND_WITH_PROGRAM_POINTER) {
            this.showProgramPointer(this.scheduler.getCurrentThread()?.getCurrentPosition());
        } else {
            this.hideProgrampointerPosition();
        }
    }

    /**
     * Runs a test.
     * @param mainThread see Scheduler.initTestAndReturnMainThread
     */
    startTest(mainThread: Thread) {
        mainThread.start();
        this.#startPreparedRun();
    }

    #continueProgram(showProgramPointerBeforeFirstStep: boolean = false) {
        this.keyboardManager?.clearPressedKeys();
        this.#showProgramPointerIfSlow(showProgramPointerBeforeFirstStep);
        this.scheduler.getCurrentThread()?.skipBreakpointAtCurrentPosition();
        this.scheduler.releaseKeptThread();
        this.scheduler.resetLastTimeExecutedTimestamps();
        this.#setState(SchedulerState.running);
    }

    /**
     * Removes everything the last run has left behind (graphics, output, ...).
     */
    resetRuntime() {
        this.eventManager.fire("resetRuntime");

        if (this.#speedBeforeProgramStart) {
            this.setStepsPerSecond(this.#speedBeforeProgramStart.stepsPerSecond, this.#speedBeforeProgramStart.isMaxSpeed);
            this.#speedBeforeProgramStart = undefined;
        }

        this.main?.getBottomDiv()?.console?.detachValues();
        this.printManager.clear();
    }

    #findStartableModule(): Module | undefined {
        return this.executable?.findStartableModule(this.main?.getCurrentWorkspace()?.getCurrentlyEditedModule()) ?? undefined;
    }

    // ----------------- pause, single steps --------------------------------------------

    /**
     * Pauses the running program at the current position of the current thread.
     */
    pause() {
        if (this.#state != SchedulerState.running) return;

        const externalRuntime = this.#getExternalRuntime();
        if (externalRuntime) {
            // pausing takes effect as soon as the runtime calls pauseAtExternalRuntimePosition
            externalRuntime.requestPause();
        } else if (this.scheduler.getCurrentThread()?.getCurrentPosition()) {
            this.#pauseAtCurrentPosition();
        } else {
            this.scheduler.pauseWhenNextThreadStarts = true;
        }
    }

    #pauseAtCurrentPosition() {
        this.#setState(SchedulerState.paused);
        this.scheduler.keepCurrentThread();
        const thread = this.scheduler.getCurrentThread();
        thread?.unmarkStep();
        this.showProgramPointer(thread?.getCurrentPosition());
        this.updateDebugger();
    }

    /**
     * Called by an external runtime (see ExternalRuntime) when its program has stopped at a statement
     * because of a pause request, a single step or a breakpoint.
     */
    pauseAtExternalRuntimePosition() {
        if (this.#state == SchedulerState.running) {
            this.#pauseAtCurrentPosition();
        } else if (this.#state == SchedulerState.paused) {
            this.showProgramPointer(this.scheduler.getCurrentThread()?.getCurrentPosition());
            this.updateDebugger();
        }
    }

    /**
     * External runtime of the currently running or paused program, if any (see ExternalRuntime)
     */
    #getExternalRuntime(): ExternalRuntime | undefined {
        if (!this.isRunningOrPaused()) return undefined;
        // a console statement runs in a thread of its own (see PythonRepl)
        const currentThread = this.scheduler.getCurrentThread();
        const thread = currentThread?.externalRuntime ? currentThread : this.scheduler.mainThread;
        if (!thread || thread.isTerminated()) return undefined;
        return thread.externalRuntime;
    }

    /**
     * Step into, step over: if no program is paused, it starts and stops at its first statement.
     */
    executeOneStep(stepInto: boolean) {
        if (this.#state == SchedulerState.paused) {
            this.#executeStep(stepInto ? "into" : "over");
        } else if (this.#state != SchedulerState.running && this.#prepareRun(stepInto ? "stepInto" : "stepOver")) {
            this.#startPreparedRun();
        }
    }

    #executeStep(kind: "into" | "over" | "out") {
        if (this.#state != SchedulerState.paused) return;

        const externalRuntime = this.#getExternalRuntime();
        if (externalRuntime) {
            // the external runtime pauses again on its own and then calls pauseAtExternalRuntimePosition
            externalRuntime.step(kind);
            this.hideProgrampointerPosition();
            this.#setState(SchedulerState.running);
            return;
        }

        this.scheduler.keepCurrentThread();
        const thread = this.scheduler.getCurrentThread();
        if (!thread) return;

        thread.skipBreakpointAtCurrentPosition();
        switch (kind) {
            case "into": thread.markStepInto(); break;
            case "over": thread.markStepOver(); break;
            case "out": thread.markStepOut(); break;
        }
        this.#executeMarkedStep();
    }

    /**
     * Most single steps only take a moment. They are executed at once, and the rest of the IDE doesn't get to know that
     * the program is running in the meantime: otherwise buttons and debugger view would flicker.
     */
    #executeMarkedStep() {
        this.#state = SchedulerState.running;
        this.#runningSince = performance.now();
        this.scheduler.run(1000);

        // The step takes longer, e.g. because it calls a method with a long running loop or waits for something.
        if (this.state == SchedulerState.running) {
            this.hideProgrampointerPosition();
            this.#state = SchedulerState.paused;
            this.#setState(SchedulerState.running);
        }
    }

    /**
     * Continues the paused program in another line of the current method (author: Franz-Josef Färber)
     */
    #goto(lineNo: number) {
        const frame = this.scheduler.getCurrentThread()?.currentFrame;
        if (this.#state != SchedulerState.paused || !frame?.nextStep) return;

        const step = frame.program.findStep(lineNo);

        if (!step || step.enclosingBlock !== frame.nextStep.enclosingBlock
            || this.main?.getCurrentWorkspace()?.getCurrentlyEditedModule() != frame.program.module) {
            alert(InterpreterMessages.CantJumpToLine());
            return;
        }

        frame.stepIndex = step.index;
        this.showProgramPointer(this.scheduler.getCurrentThread()!.getCurrentPosition());
    }

    /**
     * Starts or continues the program until it reaches the line with the cursor.
     */
    #gotoCursor() {
        if (this.#state == SchedulerState.running) return;

        const module = this.main?.getCurrentWorkspace()?.getCurrentlyEditedModule();
        const lineNo = this.main?.getMainEditor().getSelection()?.startLineNumber;
        const step = lineNo === undefined ? undefined : module?.findStep(lineNo);
        if (!step) {
            alert(InterpreterMessages.NoCodeAtCursor());
            return;
        }

        if (this.#state == SchedulerState.paused) {
            step.setBreakpoint(lineNo!, true);
            this.#continueProgram();
        } else if (this.#prepareRun("run")) {
            step.setBreakpoint(lineNo!, true);
            this.#startPreparedRun();
        }
    }

    // ----------------- stop -----------------------------------------------------------

    /**
     * Stop button
     * @param restart true: start the program again
     */
    stop(restart: boolean) {
        const request = ++this.#startRequestCounter;    // a start which waits for the compiler doesn't happen any more

        if (!restart && this.main?.getSettings().getValue("editor.stopRunningProgramOnWhenEditingSourcecode") == "no") {
            this.main.getCompiler().forceRecompilation();
        }

        this.inputManager?.hide();
        this.#setState(SchedulerState.stopped);

        setTimeout(() => {
            if (request != this.#startRequestCounter) return;   // the program has been started or stopped again
            this.hideProgrampointerPosition();
            if (restart) this.startWhenCompiled();
        }, 500);
    }

    /**
     * Stops a running or paused program because something else is to be executed.
     */
    terminateProgram() {
        if (this.isRunningOrPaused()) this.#setState(SchedulerState.stopped);
    }

    /**
     * The program calls System.exit
     */
    exit(status: number) {
        this.printManager.print(InterpreterMessages.ExitedWithStatus(status), true, undefined);
        this.exitStatus = status;
        this.stop(false);
        this.#notifyProgramFinished();
    }

    /**
     * Called by the scheduler when the last thread has ended or when an exception hasn't been caught.
     */
    onProgramFinished(withException: boolean) {
        if (!this.isRunningOrPaused()) return;      // e.g. after System.exit
        this.#setState(withException ? SchedulerState.error : SchedulerState.stopped);
        this.#notifyProgramFinished();
    }

    #notifyProgramFinished() {
        const isTestRun = this.scheduler.isTestRun();
        this.scheduler.takeCallbackAfterProgramFinished()?.();
        if (!isTestRun) this.eventManager.fire("done");
    }

    /**
     * Is the program still running although it has no threads, e.g. because there are actors?
     */
    keepsRunningWithoutThreads(): boolean {
        return !!this.languageRuntime?.keepsProgramRunning?.();
    }

    /**
     * Called by a thread when its program doesn't catch an exception
     */
    showUncaughtException(exception: Throwable) {
        this.exception = exception;
        ExceptionPrinter.printWithLinks(exception, exception.stacktrace, this.printManager, this.main);
        this.exceptionMarker?.markException(exception, exception.step);
    }

    // ----------------- running without timer, console statements ----------------------

    /**
     * Starts the program and runs it until it ends or waits for something (tests)
     */
    runMainProgramSynchronously() {
        this.start();
        this.runSynchronously();
    }

    /**
     * Runs the started program until it is paused, ends or waits for something.
     */
    runSynchronously() {
        while (this.#state == SchedulerState.running) {
            if (!this.scheduler.run(100).moreToDo) break;
        }
    }

    /**
     * Executes a console statement which has been prepared in a thread (see JavaRepl, PythonRepl).
     */
    startReplStatement() {
        this.#setState(SchedulerState.running);
    }

    /**
     * Called by the console when its statement has been executed.
     * @param previousState state before the statement
     */
    endReplStatement(previousState: SchedulerState) {
        this.scheduler.retrieveThreads();
        this.#setState(previousState, false);
    }

    /**
     * Executes a console statement which has been prepared in a thread without telling the rest of the IDE, e.g. to
     * show the value of a variable in a tooltip.
     */
    runReplStatementSynchronously() {
        const state = this.#state;
        const callback = this.scheduler.callbackAfterReplProgramFinished;
        this.scheduler.callbackAfterReplProgramFinished = () => {
            this.#state = state;        // otherwise the paused program would continue
            callback?.();
        }

        this.#state = SchedulerState.running;
        try {
            this.runSynchronously();
        } finally {
            this.#state = state;
        }
    }

    // ----------------- speed ----------------------------------------------------------

    /** undefined: no limit */
    public stepsPerSecondGoal: number | undefined = undefined;
    public isMaxSpeed: boolean = true;

    /** The program may change the speed, this is the one the user has chosen. */
    #speedBeforeProgramStart?: { stepsPerSecond: number | undefined, isMaxSpeed: boolean };

    setStepsPerSecondPerSpeedControl(value: number, isMaxSpeed: boolean) {
        this.setStepsPerSecond(value, isMaxSpeed);
        if (this.#speedBeforeProgramStart) this.#speedBeforeProgramStart = { stepsPerSecond: value, isMaxSpeed: isMaxSpeed };
    }

    setStepsPerSecond(value: number | undefined, isMaxSpeed: boolean) {
        this.stepsPerSecondGoal = isMaxSpeed ? undefined : value;
        this.isMaxSpeed = isMaxSpeed;
        this.scheduler.setMaxSpeed(this.stepsPerSecondGoal);

        if (!isMaxSpeed && this.stepsPerSecondGoal! > MAX_STEPS_PER_SECOND_WITH_PROGRAM_POINTER) {
            this.hideProgrampointerPosition();
        }
        this.eventManager.fire("speedChanged");
    }

    getStepsPerSecond(): number {
        return this.isMaxSpeed ? -1 : this.stepsPerSecondGoal!;
    }

    /** Is the speed so low (at most 20 steps/s) that each step can be shown? */
    isSlow(): boolean {
        return !this.isMaxSpeed && this.stepsPerSecondGoal! <= MAX_STEPS_PER_SECOND_WITH_PROGRAM_POINTER;
    }

    /**
     * Code which runs at full speed in slow programs and in which single steps don't stop: files hidden from the user
     * and (unless the user wants to see it) user libraries
     */
    isSteppedOver(program: Program | undefined): boolean {
        return !!program && (program.isHiddenCode || program.isLibraryCode && !this.stepIntoLibraries);
    }

    /**
     * Called by the scheduler when a thread with speed limit has executed steps
     */
    showProgressOfSlowThread(thread: Thread) {
        // The thread has just entered code of a user library or of a hidden file, which runs at full speed: the program
        // pointer stays at the call (step over), neither the editor nor the debugger show this code.
        if (this.isSteppedOver(thread.currentFrame?.program)) return;

        if (thread.maxStepsPerSecond! < MAX_STEPS_PER_SECOND_WITH_PROGRAM_POINTER) {
            this.showProgramPointer(thread.getCurrentPosition());
            this.updateDebugger();
        } else {
            this.hideProgrampointerPosition();
        }

        if (thread.maxStepsPerSecond! <= MAX_STEPS_PER_SECOND_WITH_PROGRAM_POINTER) this.eventManager.fire("slowStepsExecuted");
    }

    // ----------------- program pointer, debugger --------------------------------------

    /** tags of the program pointers which are visible at the moment */
    #visibleProgramPointers: Set<string> = new Set();

    /**
     * @param position undefined: position of the current thread if its file is shown in the editor
     * @param tag there may be several program pointers, each of them has its own tag
     */
    showProgramPointer(position?: ProgramPointerPositionInfo, tag: string = PROGRAM_POINTER) {
        if (!this.programPointerManager) return;

        if (!position) {
            position = this.scheduler.getCurrentThread()?.getCurrentPosition();
            if (!this.programPointerManager.fileIsCurrentlyShownInEditor((<Module>position?.programOrmoduleOrFile)?.file)) position = undefined;
        }
        if (!position?.range) {
            this.hideProgrampointerPosition(tag);
            return;
        }

        this.eventManager.fire("showProgramPointer");
        if (!(position.range.startLineNumber >= 0)) return;     // e.g. undefined: step without position in the source code

        this.#visibleProgramPointers.add(tag);
        this.programPointerManager.show(position, {
            key: tag,
            isWholeLine: true,
            className: "jo_revealProgramPointer",
            rulerColor: "#6fd61b",
            minimapColor: "#6fd61b",
            beforeContentClassName: this.showTriangleAtProgramPointer ? "jo_revealProgramPointerBefore" : undefined
        });
    }

    hideProgrampointerPosition(tag: string = PROGRAM_POINTER) {
        if (!this.#visibleProgramPointers.delete(tag)) return;
        this.programPointerManager?.hide(tag);
        this.eventManager.fire("hideProgramPointer");
    }

    #hideAllProgramPointers() {
        this.#visibleProgramPointers.clear();
        this.programPointerManager?.hideAll();
    }

    /**
     * @param terminatedThread thread which has just ended (see Debugger.updateView)
     */
    updateDebugger(terminatedThread?: Thread) {
        const debugger_ = this.main?.getDebugger();
        debugger_?.updateView(terminatedThread);
        debugger_?.visualDebugger?.onDebuggerViewUpdated();
    }

    // ----------------- actions, buttons -----------------------------------------------

    #registerActions() {
        const register = (name: string, keys: string[], text: string, action: () => void) =>
            this.actionManager?.registerAction("interpreter." + name, keys, text, action);

        // both actions have the same key
        const startOrPause = (showProgramPointerBeforeFirstStep: boolean) => {
            if (this.actionManager!.isActive("interpreter.start")) {
                this.startWhenCompiled(undefined, showProgramPointerBeforeFirstStep);
            } else if (!this.inputManager?.isWaitingForInput()) {
                // While the program waits for input, a click on the pause button is most likely the second click of
                // a double click on the start button (both are at the same place). Pausing then would leave the input
                // field open, and after the input the program wouldn't go on.
                this.pause();
            }
        }
        register("start", ['F5'], InterpreterMessages.runProgram(), () => startOrPause(true));
        register("pause", ['F5'], InterpreterMessages.pause(), () => startOrPause(false));

        register("stop", [], InterpreterMessages.stop(), () => {
            this.soundPlayer.stopAll();
            const repl = this.main?.getRepl();
            if (repl?.state == "standalone") {
                repl.init(this.executable);
                this.#setState(SchedulerState.stopped);
            } else {
                this.stop(false);
            }
        });

        register("toggleBreakpoint", ['F9'], InterpreterMessages.toggleBreakpoint(),
            () => this.breakpointManager?.toggleBreakpoint(this.main!.getMainEditor().getSelection()!.startLineNumber));

        // when the program isn't paused, these start it in single step mode
        register("stepOver", ['F10'], InterpreterMessages.stepOver(), () => this.#runWhenCompiled(() => this.executeOneStep(false)));
        register("stepInto", ['F11'], InterpreterMessages.stepInto(), () => this.#runWhenCompiled(() => this.executeOneStep(true)));
        register("stepOut", [], InterpreterMessages.stepOut(), () => this.#executeStep("out"));

        register("restart", [], InterpreterMessages.restart(), () => {
            this.soundPlayer.stopAll();
            this.stop(true);
            this.main?.getBottomDiv()?.console?.clear();
        });

        register("goto", [], InterpreterMessages.goto(), () => this.#goto(this.main!.getMainEditor().getSelection()!.startLineNumber));
        register("gotoCursor", [], GuiMessages.ProgramGotoCursor(), () => this.#runWhenCompiled(() => this.#gotoCursor()));
    }

    onFileSelected() {
        this.#updateButtons();
    }

    #updateButtons() {
        if (this.actionManager) {
            const info: ControlButtonsInfo = {
                state: this.#state,
                hasStartableModule: this.#findStartableModule() != undefined,
                hasTests: !!this.executable?.hasTests(),
                consoleIsStandalone: this.main?.getRepl()?.state == "standalone"
            };

            for (const [action, isActive] of Object.entries(getActiveControls(info))) {
                this.actionManager.setActive("interpreter." + action, isActive);
            }

            this.actionManager.showHideButtons("interpreter.start", isStartButtonVisible(info));
            this.actionManager.showHideButtons("interpreter.pause", !isStartButtonVisible(info));

            Object.values(SchedulerState).filter(v => typeof v == 'string').forEach((key) => {
                this.actionManager!.setEditorContext("Scheduler_" + key, SchedulerState[key] == this.#state);
            });
        }

        const startableFiles = (this.executable?.getModuleManager().getModules() ?? []).filter(m => m.isStartable()).map(m => <GUIFile>m.file);
        this.main?.markFilesAsStartable(startableFiles, this.#state == SchedulerState.stopped || this.#state == SchedulerState.error);
    }

    // ----------------- store of the runtime library -----------------------------------

    /**
     * Objects which exist once per program run, e.g. the World
     */
    storeObject(classIdentifier: string, object: any) {
        this.#objectStore.set(classIdentifier, object);
    }

    retrieveObject(classIdentifier: string) {
        return this.#objectStore.get(classIdentifier);
    }

    deleteObject(classIdentifier: string) {
        this.#objectStore.delete(classIdentifier);
    }

    // ----------------- assertions -----------------------------------------------------

    attachAssertionObserver(observer: IAssertionObserver) {
        this.assertionObserverList.push(observer);
    }

    detachAssertionObserver(observer: IAssertionObserver) {
        const index = this.assertionObserverList.indexOf(observer);
        if (index >= 0) this.assertionObserverList.splice(index, 1);
    }

}
