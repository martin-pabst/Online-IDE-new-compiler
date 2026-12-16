import { ActorManager } from "../../java/runtime/graphics/ActorManager.ts";
import { IWorld } from "../../java/runtime/graphics/IWorld.ts";
import { IAssertionObserver } from "../../java/runtime/unittests/IAssertionObserver.ts";
import { BreakpointManager } from "../BreakpointManager.ts";
import { JavaDebugger } from "../../java/debugger/JavaDebugger.ts";
import { Executable } from "../Executable.ts";
import { IMain } from "../IMain.ts";
import { Module } from "../module/Module.ts";
import { ProgramPointerManager, ProgramPointerPositionInfo } from "../monacoproviders/ProgramPointerManager.ts";
import { ActionManager } from "./ActionManager.ts";
import { CodeReachedAssertions } from "./CodeReachedAssertions.ts";
import { EventManager } from "./EventManager";
import { ExceptionMarker } from "./ExceptionMarker.ts";
import { GraphicsManager } from "./GraphicsManager.ts";
import { IFilesManager as IFileManager } from "./IFilesManager.ts";
import { IInputManager } from "./IInputManager.ts";
import { DummyPrintManager, IPrintManager } from "./IPrintManager.ts";
import { KeyboardManager } from "./KeyboardManager.ts";
import { LoadController } from "./LoadController";
import { Scheduler, SetOneTimeBreakpointAtFirstVisibleLineMode } from "./Scheduler";
import { SchedulerExitState } from "./SchedulerExitState.ts";
import { SchedulerState } from "./SchedulerState.ts";
import { Thread } from "./Thread.ts";
import { ThreadState } from "./ThreadState.ts";
import { InterpreterMessages } from './InterpreterMessages.ts';
import { GUIFile } from "../../../client/workspace/File.ts";
import { GuiMessages } from "../../../client/main/gui/language/GuiMessages.ts";
import { ArrayClassSimulator } from "../../java/runtime/system/javalang/ArrayClassSimulator.ts";
import { JavaExecutable } from "../../java/JavaExecutable.ts";
import { Debugger } from "../debugger/Debugger.ts";
import type { IThrowable } from "./ThrowableType.ts";
import type { ExternalRuntime } from "./ExternalRuntime.ts";


type InterpreterEvents = "stop" | "done" | "resetRuntime" | "stateChanged" |
    "showProgramPointer" | "hideProgramPointer" | "afterExcecutableInitialized" | "start";

export class Interpreter {

    #loadController: LoadController;
    scheduler: Scheduler;

    isExternalTimer: boolean = false;
    #timerId: any;
    #timerIntervalMs: number = 33;

    executable?: Executable;

    assertionObserverList: IAssertionObserver[] = [];
    codeReachedAssertions: CodeReachedAssertions = new CodeReachedAssertions();

    // inputManager: InputManager;

    // keyboardTool: KeyboardTool;
    // gamepadTool: GamepadTool;

    printManager: IPrintManager;

    eventManager: EventManager<InterpreterEvents> = new EventManager();

    actorManager: ActorManager;

    exitStatus: number;
    exception: IThrowable | undefined;

    #objectStore: Map<string, any> = new Map();

    #actions: string[] = ["start", "pause", "stop", "stepOver",
        "stepInto", "stepOut", "restart"];


    /*
     * SchedulerState: not_initialized, running, paused, stopped, error
     * buttonActiveMatrix[button][i] tells if button is active at
     * SchedulerState i
     */
    #buttonActiveMatrix: { [buttonName: string]: boolean[] } = {
        "start": [false, false, true, true, true],
        "pause": [false, true, false, false, false],
        "stop": [false, true, true, false, false],
        "stepOver": [false, false, true, true, true],
        "stepInto": [false, false, true, true, true],
        "gotoCursor": [false, false, true, true, true],
        "stepOut": [false, false, true, false, false],
        "restart": [false, true, true, false, false]
    }

    static #ProgramPointerIndentifier = "ProgramPointer";
    static TimerCountIndentifier = "TimerCount";

    #mainThread?: Thread;
    public stepsPerSecondGoal: number | undefined = 1e8;
    public isMaxSpeed: boolean = true;

    public showTriangleAtProgramPointer: boolean = true;

    private speedBeforeProgramStart: {
        stepsPerSecond: number | undefined,
        isMaxSpeed: boolean
    } | undefined = undefined


    constructor(
        printManager?: IPrintManager,
        private actionManager?: ActionManager,
        public graphicsManager?: GraphicsManager,
        public keyboardManager?: KeyboardManager,
        public breakpointManager?: BreakpointManager,
        public programPointerManager?: ProgramPointerManager,
        public inputManager?: IInputManager,
        public fileManager?: IFileManager,
        public exceptionMarker?: ExceptionMarker,
        private main?: IMain
    ) {
        ArrayClassSimulator.prepareArrayPrototype();

        this.printManager = printManager || new DummyPrintManager();

        this.graphicsManager?.setInterpreter(this);

        this.#registerActions();

        this.actorManager = new ActorManager(this);

        if (breakpointManager) breakpointManager.attachToInterpreter(this);

        this.scheduler = new Scheduler(this);
        this.#loadController = new LoadController(this.scheduler, this);
        this.#initTimer();
        this.setStepsPerSecond(1e8, true);
        this.setState(SchedulerState.not_initialized);
    }

    setExecutable(executable: Executable | undefined) {
        if (!executable) return;
        this.executable = executable;
        // if (executable.mainModule || executable.hasTests()) {
        executable.compileToJavascript();
        if (executable.isCompiledToJavascript) {
            this.#init(executable);
            this.setState(SchedulerState.stopped);
            this.eventManager.fire("afterExcecutableInitialized", executable);
        } else {
            this.setState(SchedulerState.not_initialized);
        }
        // } else {
        //     this.setState(SchedulerState.not_initialized);
        // }
    }

    attachAssertionObserver(observer: IAssertionObserver) {
        this.assertionObserverList.push(observer);
    }

    detachAssertionObserver(observer: IAssertionObserver) {
        let index = this.assertionObserverList.indexOf(observer);
        if (index >= 0) this.assertionObserverList.splice(index, 1);
    }

    #detachAllAssertionObservers() {
        this.assertionObserverList = [];
    }

    #initTimer() {
        let that = this;
        let periodicFunction = () => {

            if (!that.isExternalTimer) {
                that.timerFunction(that.#timerIntervalMs);
            }

        }

        if (this.#timerId) clearInterval(this.#timerId);

        this.#timerId = setInterval(periodicFunction, this.#timerIntervalMs);

    }

    timerFunction(timerIntervalMs: number) {
        this.actorManager.callActMethods(33);
        this.#loadController.tick(timerIntervalMs);
    }

    /**
     * Stops the periodic timer of this interpreter. Needed in Node (headless use), where a
     * running interval keeps the process alive. The interpreter must not be used afterwards.
     */
    dispose() {
        if (this.#timerId) clearInterval(this.#timerId);
        this.#timerId = undefined;
    }

    executeOneStep(stepInto: boolean) {

        let externalRuntime = this.#getExternalRuntime();
        if (externalRuntime && this.scheduler.state == SchedulerState.paused) {
            // the external runtime pauses again on its own and then calls pauseAtExternalRuntimePosition
            externalRuntime.step(stepInto ? "into" : "over");
            this.hideProgrampointerPosition();
            this.setState(SchedulerState.running);
            return;
        }

        if (this.scheduler.state != SchedulerState.paused) {
            if (this.scheduler.state == SchedulerState.not_initialized) {
                return;
            }
            this.printManager.clear();
            this.resetRuntime();

            // init program stack and thereby set one-time breakpoint at first visible line:
            this.#init(this.executable!, undefined, stepInto ? "stepInto" : "stepOver");

            this.start(undefined, false);
            return;

            // // for java (and maybe other languages) the first step pushes the main object
            // // onto the stack. We want to execute it immediately...
            // if (this.scheduler.getNextStepPosition()?.range?.startLineNumber == -1) {
            //     // execute first step immediately...
            //     stepInto = false;
            // } else {
            //     // don't execute first step immediately:
            //     this.showProgramPointer(this.scheduler.getNextStepPosition());
            //     this.updateDebugger();
            //     this.setState(SchedulerState.paused);
            //     return;
            // }
        }
        // this.setState(SchedulerState.running);    // MaPa 26.03.2025: This broke step into...
        this.scheduler.runSingleStepKeepingThread(stepInto, () => {
            this.pause();
            this.showProgramPointer(this.scheduler.getNextStepPosition());
        });
    }

    showProgramPointer(_textPositionWithModule?: ProgramPointerPositionInfo, tag?: string) {
        if (this.programPointerManager) {
            if (!_textPositionWithModule) {

                _textPositionWithModule = this.scheduler.getNextStepPosition();

                if (!this.programPointerManager.fileIsCurrentlyShownInEditor((<Module>_textPositionWithModule?.programOrmoduleOrFile)?.file)) {
                    _textPositionWithModule = undefined;
                }

            }
            if (_textPositionWithModule?.range) {
                this.eventManager.fire("showProgramPointer");
                if (_textPositionWithModule.range.startLineNumber >= 0) {

                    this.programPointerManager.show(_textPositionWithModule, {
                        key: tag || Interpreter.#ProgramPointerIndentifier,
                        isWholeLine: true,
                        className: "jo_revealProgramPointer",
                        rulerColor: "#6fd61b",
                        minimapColor: "#6fd61b",
                        beforeContentClassName: this.showTriangleAtProgramPointer ? "jo_revealProgramPointerBefore" : undefined
                    })

                }
            } else {
                this.programPointerManager.hide(tag || Interpreter.#ProgramPointerIndentifier);
            }

        }
    }

    /**
     * External runtime of the currently running or paused program, if any (see ExternalRuntime)
     */
    #getExternalRuntime(): ExternalRuntime | undefined {
        if (!this.isRunningOrPaused()) return undefined;
        // a console statement runs in a thread of its own (see PythonRepl)
        let currentThread = this.scheduler.getCurrentThread();
        let thread = currentThread?.externalRuntime ? currentThread : this.#mainThread;
        if (!thread || thread.state == ThreadState.terminated || thread.state == ThreadState.terminatedWithException) return undefined;
        return thread.externalRuntime;
    }

    /**
     * Called by an external runtime (see ExternalRuntime) when its program has stopped at a statement
     * because of a pause request, a single step or a breakpoint.
     */
    pauseAtExternalRuntimePosition() {
        if (this.scheduler.state == SchedulerState.running) {
            this.#pauseIntern();
        } else if (this.scheduler.state == SchedulerState.paused) {
            this.showProgramPointer(this.scheduler.getNextStepPosition());
            this.updateDebugger();
        }
    }

    pause() {
        let externalRuntime = this.#getExternalRuntime();
        if (externalRuntime) {
            // pausing takes effect as soon as the runtime calls pauseAtExternalRuntimePosition
            if (this.scheduler.state == SchedulerState.running) externalRuntime.requestPause();
            return;
        }

        if (this.scheduler.getNextStepPosition()) {
            this.#pauseIntern();
        } else {
            if (this.hasActorsOrPAppletOrRunningTimers()) {
                this.scheduler.onStartingNextThreadCallback = () => {
                    this.#pauseIntern();
                }
            }
        }
    }

    #pauseIntern() {
        this.setState(SchedulerState.paused);
        this.scheduler.keepThread = true;
        this.scheduler.unmarkCurrentlyExecutedSingleStep();
        this.showProgramPointer(this.scheduler.getNextStepPosition());
        this.updateDebugger();
    }

    updateDebugger() {
        this.main?.getDebugger()?.updateView();
    }

    /**
     * Variante von Franz-Josef Färber
     * @param lineNo 
     * @returns 
     */
    #goto(lineNo: number) {
        const thread = this.scheduler.getCurrentThread()
        const programState = thread.currentProgramState

        if (this.main.getCurrentWorkspace().getCurrentlyEditedModule() != programState.program.module) {
            alert(InterpreterMessages.CantJumpToLine());
            return;
        }

        const stepNo = programState.currentStepList.find(s => s.range.startLineNumber <= lineNo && s.range.endLineNumber >= lineNo)?.index
        if (!stepNo) {
            alert(InterpreterMessages.CantJumpToLine());
            return;
        }

        programState.stepIndex = stepNo

        this.showProgramPointer(this.scheduler.getNextStepPosition(thread));
    }

    #gotoCursor() {

        let module = this.main.getCurrentWorkspace().getCurrentlyEditedModule()
        let lineNo = this.main.getMainEditor().getSelection().startLineNumber

        let step = module.findStep(lineNo);
        if (!step) {
            alert('Es gibt keinen ausführbaren Code an der Zeile des Cursors.')
            return;
        }

        if (this.scheduler.state != SchedulerState.paused) {
            if (this.scheduler.state == SchedulerState.not_initialized) {
                return;
            }
            this.printManager.clear();
            this.#init(this.executable!);
            this.resetRuntime();
        }

        step.setBreakpoint(lineNo, true);


        this.start(undefined, false);


    }

    stop(restart: boolean) {

        this.#startRequestCounter++;    // a start which waits for the compiler doesn't happen any more

        if(!restart && this.main.getSettings().getValue("editor.stopRunningProgramOnWhenEditingSourcecode") == "no"){
            this.main.getCompiler().forceRecompilation();
        }

        this.hideProgrampointerPosition();
        this.inputManager?.hide();

        // this.inputManager.hide();
        this.setState(SchedulerState.stopped);
        this.scheduler.unmarkCurrentlyExecutedSingleStep();

        // Beware: originally this was after this.getTimerClass().stopTimer();
        // if Bitmap caching doesn't work, we need two events...
        // if (this.worldHelper != null) {
        //     this.worldHelper.cacheAsBitmap();
        // }


        setTimeout(() => {
            this.hideProgrampointerPosition();
            if (restart) {
                this.startWhenCompiled();
            }
        }, 500);


    }

    #startRequestCounter: number = 0;

    /**
     * Like start, but waits until all edits are compiled: right after a keystroke the compiler hasn't run yet (it
     * waits for a short pause in typing) or is still running, and until it's done the edited module isn't startable.
     * Used by the start buttons and F5.
     */
    startWhenCompiled(fileToStart?: GUIFile, showProgramPointerBeforeFirstStep: boolean = false): Promise<void> {
        return this.#runWhenCompiled(() => this.start(fileToStart, true, showProgramPointerBeforeFirstStep));
    }

    /**
     * Calls action, which starts the program, as soon as all edits are compiled. A paused or running program isn't
     * started anew, so then action is called at once. Only the latest request is carried out: clicking twice starts
     * the program once, and stop cancels a waiting request.
     */
    async #runWhenCompiled(action: () => void): Promise<void> {
        const compiler = this.main?.getCompiler();
        if (!compiler || this.scheduler.state == SchedulerState.paused || this.scheduler.state == SchedulerState.running) {
            action();
            return;
        }

        const request = ++this.#startRequestCounter;
        await compiler.finishPendingCompilation();
        if (request == this.#startRequestCounter) action();
    }

    start(fileToStart?: GUIFile, resetRuntime: boolean = true, showProgramPointerBeforeFirstStep: boolean = false) {
        // this.main.getBottomDiv()?.console?.clearErrors();

        this.main?.getBottomDiv()?.errorManager?.hideAllErrorDecorations();
        this.keyboardManager?.clearPressedKeys();

        if (this.scheduler.state != SchedulerState.paused && this.executable && resetRuntime) {
            this.graphicsManager?.shrinkGraphicsDiv();
            this.printManager.clear();
            this.#init(this.executable, fileToStart);
            this.resetRuntime();
        }

        this.speedBeforeProgramStart = {
            stepsPerSecond: this.stepsPerSecondGoal,
            isMaxSpeed: this.isMaxSpeed
        };

        if (showProgramPointerBeforeFirstStep && this.stepsPerSecondGoal < 20) {
            this.showProgramPointer(this.scheduler.getNextStepPosition());
        } else {
            this.hideProgrampointerPosition();
        }

        this.scheduler.keepThread = false;
        this.scheduler.resetLastTimeExecutedTimestamps();

        this.setState(SchedulerState.running);

        // this.getTimerClass().startTimer();
    }

    runMainProgramSynchronously() {
        this.start();
        this.runREPLSynchronously();
    }

    runREPLSynchronously() {
        this.scheduler.runsSynchronously = true;
        this.scheduler.setState(SchedulerState.running);
        try {
            while (this.scheduler.state == SchedulerState.running) {
                if (this.scheduler.run(100) == SchedulerExitState.nothingMoreToDo) {
                    break;
                };
            }
        } finally {
            this.scheduler.runsSynchronously = false;
        }
    }

    #stepOut() {
        let externalRuntime = this.#getExternalRuntime();
        if (externalRuntime) {
            if (this.scheduler.state != SchedulerState.paused) return;
            externalRuntime.step("out");
            this.hideProgrampointerPosition();
            this.setState(SchedulerState.running);
            return;
        }

        this.scheduler.stepOut(() => {
            this.pause();
        })
        this.setState(SchedulerState.running);
    }

    #registerActions() {
        if (!this.actionManager) return;

        this.actionManager.registerAction("interpreter.start", ['F5'], InterpreterMessages.runProgram(),
            () => {
                if (this.actionManager!.isActive("interpreter.start")) {

                    this.startWhenCompiled(undefined, true);
                } else {
                    this.pause();
                }

            });

        this.actionManager.registerAction("interpreter.pause", ['F5'], InterpreterMessages.pause(),
            () => {
                if (this.actionManager!.isActive("interpreter.start")) {
                    this.startWhenCompiled();
                } else {
                    this.pause();
                }

            });

        this.actionManager.registerAction("interpreter.stop", [], InterpreterMessages.stop(),
            () => {
                if (this.main?.getRepl()?.state == "standalone") {
                    this.main?.getRepl().init(this.executable);
                    this.setState(SchedulerState.stopped);
                } else {
                    this.stop(false);
                }
            });

        this.actionManager.registerAction("interpreter.toggleBreakpoint", ['F9'], InterpreterMessages.toggleBreakpoint(),
            () => {
                this.breakpointManager.toggleBreakpoint(this.main.getMainEditor().getSelection().startLineNumber);
            });

        // when the program isn't paused, these start it in single step mode
        this.actionManager.registerAction("interpreter.stepOver", ['F10'], InterpreterMessages.stepOver(),
            () => {
                this.#runWhenCompiled(() => this.executeOneStep(false));
            });

        this.actionManager.registerAction("interpreter.stepInto", ['F11'], InterpreterMessages.stepInto(),
            () => {
                this.#runWhenCompiled(() => this.executeOneStep(true));
            });

        this.actionManager.registerAction("interpreter.stepOut", [], InterpreterMessages.stepOut(),
            () => {
                this.#stepOut();
            });

        this.actionManager.registerAction("interpreter.restart", [], InterpreterMessages.restart(),
            () => {
                this.stop(true);
                this.main?.getBottomDiv()?.console?.clear();
            });

        this.actionManager.registerAction("interpreter.goto", [], InterpreterMessages.goto(),
            () => {
                this.#goto(this.main.getMainEditor().getSelection().startLineNumber)
            });

        this.actionManager.registerAction("interpreter.gotoCursor", [], GuiMessages.ProgramGotoCursor(),
            () => {
                this.#gotoCursor()
            });
    }

    #executableHasTests(): boolean {
        return this.executable != null && this.executable.hasTests();
    }

    #findStartableModule(): Module | undefined {
        return this.executable?.findStartableModule(this.main?.getCurrentWorkspace()?.getCurrentlyEditedModule())
    }

    onFileSelected() {
        this.#enableButtonsAccordingToState(this.scheduler.state);
    }

    setState(state: SchedulerState) {
        if (state == SchedulerState.running) {
            this.exceptionMarker?.removeExceptionMarker();
            this.#focusOutputPanel();
        }

        if (state == SchedulerState.stopped) {
            this.hideProgrampointerPosition();
            this.eventManager.fire("stop");
            this.keyboardManager?.unsubscribeAllListeners();
            this.actorManager.clear();
            this.actorManager.registerKeyboardListeners(this);
            // TODO
            // this.closeAllWebsockets();
        }

        this.#enableButtonsAccordingToState(state);

        let runningStates: SchedulerState[] = [SchedulerState.paused, SchedulerState.running];
        if (runningStates.indexOf(this.scheduler.state) >= 0 && runningStates.indexOf(state) < 0) {
            this.keyboardManager?.unsubscribeAllListeners();
            if (this.main?.getRepl()?.state != "standalone") {
                this.main?.hideDebugger();
            }
        }

        if (runningStates.indexOf(this.scheduler.state) < 0 && runningStates.indexOf(state) >= 0) {
            this.main?.showDebugger();
            this.eventManager.fire("start");
        }

        this.eventManager.fire("stateChanged", this.scheduler.state, state);

        this.scheduler.setState(state);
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

    #enableButtonsAccordingToState(state: SchedulerState) {
        if (this.actionManager) {
            for (let actionId of this.#actions) {
                this.actionManager.setActive("interpreter." + actionId, this.#buttonActiveMatrix[actionId][state]);
            }

            if (this.main?.getRepl()?.state == "standalone") {
                this.actionManager.setActive("interpreter.stop", true);
            }

            const mainModule = this.#findStartableModule();
            const mainModuleExists = mainModule != null;
            let mainModuleExistsOrTestIsRunning = mainModuleExists || (state == 2 && this.scheduler.state <= 2);

            let buttonStartActive = this.#buttonActiveMatrix['start'][state];
            buttonStartActive = buttonStartActive && mainModuleExistsOrTestIsRunning;

            let buttonRestartActive = this.#buttonActiveMatrix['restart'][state];
            buttonRestartActive = buttonRestartActive && mainModuleExists;

            let buttonStepOverActive = this.#buttonActiveMatrix['stepOver'][state];
            buttonStepOverActive = buttonStepOverActive && mainModuleExistsOrTestIsRunning;

            let buttonStepIntoActive = this.#buttonActiveMatrix['stepInto'][state];
            buttonStepIntoActive = buttonStepIntoActive && mainModuleExistsOrTestIsRunning;

            let buttonGotoCursorActive = this.#buttonActiveMatrix['gotoCursor'][state];
            buttonGotoCursorActive = buttonGotoCursorActive && mainModuleExistsOrTestIsRunning;

            this.actionManager.showHideButtons("interpreter.start", buttonStartActive);
            this.actionManager.showHideButtons("interpreter.pause", !buttonStartActive);

            this.actionManager.setActive("interpreter.restart", buttonRestartActive);
            this.actionManager.setActive("interpreter.stepOver", buttonStepOverActive);
            this.actionManager.setActive("interpreter.stepInto", buttonStepIntoActive);
            this.actionManager.setActive("interpreter.gotoCursor", buttonGotoCursorActive);
            this.actionManager.setActive("interpreter.startTests", this.#executableHasTests() && state == SchedulerState.stopped);

            Object.values(SchedulerState).filter(v => typeof v == 'string').forEach((key) => {
                this.actionManager.setEditorContext("Scheduler_" + key, SchedulerState[key] == state);
            });

        }

        let startableFiles: GUIFile[] = [];
        if (this.executable) {
            for (let module of this.executable.getModuleManager().getModules()) {
                if (module.isStartable()) startableFiles.push(<GUIFile>module.file);
            }
        }
        this.main?.markFilesAsStartable(startableFiles, state >= 3);
    }

    resetRuntime() {
        this.eventManager.fire("resetRuntime");

        if (typeof this.speedBeforeProgramStart !== 'undefined') {
            this.setStepsPerSecond(this.speedBeforeProgramStart.stepsPerSecond, this.speedBeforeProgramStart.isMaxSpeed);
            this.speedBeforeProgramStart = undefined;
        }

        this.main?.getBottomDiv()?.console?.detachValues();
        this.printManager?.clear();

        // this.printManager.clear();
        // this.worldHelper?.destroyWorld();
        // this.processingHelper?.destroyWorld();
        // this.gngEreignisbehandlungHelper?.detachEvents();
        // this.gngEreignisbehandlungHelper = null;
    }

    #init(executable: Executable, fileToStart?: GUIFile, setOneTimeBreakpointAtFirstVisibleLine: SetOneTimeBreakpointAtFirstVisibleLineMode = "run") {
        // this.main.getBottomDiv()?.console?.clearErrors();
        // this.main.getBottomDiv()?.console?.clearExceptions();

        // /*
        //     As long as there is no startable new Version of current workspace we keep current compiled modules so
        //     that variables and objects defined/instantiated via console can be kept, too.
        // */
        // if (this.moduleStoreVersion != this.main.version && this.main.getCompiler().atLeastOneModuleIsStartable) {
        //     this.main.copyExecutableModuleStoreToInterpreter();
        //     this.main.getBottomDiv()?.console?.detachValues();  // detach values from console entries
        // }

        let mainModule = this.#findStartableModule();
        if (fileToStart) {
            for (let module of executable.getModuleManager().getModules()) {
                if (module.file == fileToStart) mainModule = module;
            }
        }

        this.setState(SchedulerState.stopped);
        this.programPointerManager?.hideAll();

        this.#mainThread = this.scheduler.init(executable, mainModule, setOneTimeBreakpointAtFirstVisibleLine);

        if (this.#mainThread) {
            if (executable instanceof JavaExecutable) {
                this.codeReachedAssertions.init(executable.getModuleManager());
            }
            this.#mainThread.maxStepsPerSecond = this.stepsPerSecondGoal;
            this.#mainThread.state = ThreadState.running; // this statement actually makes the program run
        }
    }

    hideProgrampointerPosition(tag?: string) {
        // this.programPointerManager?.hideAll();
        this.programPointerManager?.hide(tag || Interpreter.#ProgramPointerIndentifier);
        this.eventManager.fire("hideProgramPointer");
    }

    registerCodeReached(key: string) {
        this.codeReachedAssertions.registerAssertionReached(key);
    }

    isRunningOrPaused(): boolean {
        return this.scheduler.state == SchedulerState.running ||
            this.scheduler.state == SchedulerState.paused;
    }

    hasActorsOrPAppletOrRunningTimers(): boolean {
        if (this.retrieveObject("PAppletClass")) return true;

        let world: IWorld = this.retrieveObject("WorldClass");
        if (this.actorManager.hasActors() || world?.hasActors()) return true;
        if(world?.hasGUIElementsWithUserDefinedListeners) return true;

        // library "Zeichnen mit Java": running Timerflaeche or a last repaint pending
        if (this.retrieveObject("ZeichnenRuntime")?.keepsProgramAlive()) return true;

        let timerCount: number = this.retrieveObject(Interpreter.TimerCountIndentifier) || 0;
        return timerCount > 0;
    }

    setStepsPerSecondPerSpeedControl(value: number, isMaxSpeed: boolean) {
        this.speedBeforeProgramStart = undefined;
        this.setStepsPerSecond(value, isMaxSpeed);
    }

    setStepsPerSecond(value: number, isMaxSpeed: boolean) {
        this.stepsPerSecondGoal = isMaxSpeed ? undefined : value;
        this.isMaxSpeed = isMaxSpeed;
        if (this.#mainThread) {
            this.#mainThread.maxStepsPerSecond = isMaxSpeed ? undefined : value;
        }

        this.scheduler.setMaxSpeed(value, isMaxSpeed);

        if (!isMaxSpeed && this.stepsPerSecondGoal! > 20) {
            this.hideProgrampointerPosition();
        }
    }

    getStepsPerSecond(): number {
        return this.isMaxSpeed ? -1 : this.stepsPerSecondGoal!;
    }

    runsEmbedded(): boolean {
        return false; // TODO
    }

    storeObject(classIdentifier: string, object: any) {
        this.#objectStore.set(classIdentifier, object);
    }

    retrieveObject(classIdentifier: string) {
        return this.#objectStore.get(classIdentifier);
    }

    deleteObject(classIdentifier: string) {
        this.#objectStore.delete(classIdentifier);
    }

    getMain(): IMain | undefined {
        return this.main;
    }
}