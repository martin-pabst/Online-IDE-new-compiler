import { Executable } from "../Executable.ts";
import { Module } from "../module/Module.ts";
import type { Interpreter } from "./Interpreter";
import type { Program } from "./Program";
import { SchedulerState } from "./SchedulerState.ts";
import { KlassObjectRegistry } from "./StepFunction.ts";
import { Thread } from "./Thread";
import { RunResult } from "./ThreadState.ts";

/**
 * How a program starts: run, or stop at the first statement which can be shown to the user. "stepInto" also stops in
 * static initializers.
 */
export type StartMode = "run" | "stepInto" | "stepOver";

export type SchedulerRunResult = {
    stepsExecuted: number,
    /** false: there's nothing to do until the next timer tick */
    moreToDo: boolean
}

/**
 * Distributes computing time among the threads of the program and reports to the interpreter when the program has
 * ended, has reached a breakpoint, ...
 */
export class Scheduler {

    /** Threads which can execute steps */
    #ready: Thread[] = [];

    /** Threads which wait for something (see Thread.block) */
    #blocked: Set<Thread> = new Set();

    /** Position of the current thread in #ready. If it has been removed: position of the next one */
    #index: number = 0;

    /** Thread which is running or has run last */
    #currentThread?: Thread;

    /**
     * While the user steps through a thread, only this thread runs as long as it isn't blocked, and the program pointer
     * stays inside of it.
     */
    #keptThread?: Thread;

    /**
     * While a console statement is executed, the other threads are set aside (see saveAllThreadsBut).
     */
    #storedThreads?: { ready: Thread[], blocked: Set<Thread> };

    classObjectRegistry: KlassObjectRegistry = {};

    stepCountSinceStartOfProgram: number = 0;

    /**
     * Pause button has been pressed while there was no thread (e.g. between two calls of act methods): pause as soon as
     * there is one, because its position is shown to the user.
     */
    pauseWhenNextThreadStarts: boolean = false;

    callbackAfterReplProgramFinished?: () => void;

    /** true while a test runs (see initTestAndReturnMainThread) */
    #isTestRun: boolean = false;

    #callbackAfterProgramFinished?: () => void;

    mainThread?: Thread;

    constructor(public interpreter: Interpreter) {
    }

    // ----------------- running --------------------------------------------------------

    /**
     * Executes steps of the threads, one thread after the other. This is the middle one of three nested loops:
     * RunLoop.tick calls Scheduler.run calls Thread.run.
     */
    run(maxNumberOfSteps: number): SchedulerRunResult {

        if (this.pauseWhenNextThreadStarts && this.#isRunning() && this.getCurrentThread()?.getCurrentPosition()) {
            this.pauseWhenNextThreadStarts = false;
            this.interpreter.pause();
        }

        const stepsPerThread = Math.ceil(maxNumberOfSteps / Math.max(this.#ready.length, 1));
        let stepsExecuted = 0;
        let idleThreads = 0;        // threads in a row which weren't allowed to execute a step

        while (stepsExecuted < maxNumberOfSteps && this.#isRunning()) {

            const thread = this.#nextThread();
            if (!thread || idleThreads >= this.#ready.length) return { stepsExecuted: stepsExecuted, moreToDo: false };
            this.#currentThread = thread;

            // code of user libraries runs at full speed; the thread stops when it enters or leaves library code, so
            // that callbacks into the program's own code (e.g. act() called by a library) run with the speed limit
            const libraryCodeAtFullSpeed = !this.interpreter.stepIntoLibraries && !!thread.maxStepsPerSecond && thread.fullspeedCounter == 0;
            const runsLibraryCode = libraryCodeAtFullSpeed && !!thread.currentFrame?.program.isLibraryCode;
            thread.stopAtLibraryBoundary = libraryCodeAtFullSpeed;

            const hasSpeedLimit = !!thread.maxStepsPerSecond && thread.fullspeedCounter == 0 && !runsLibraryCode;
            const dueSteps = hasSpeedLimit ? this.#dueSteps(thread, stepsPerThread) : stepsPerThread;
            let result = RunResult.budgetExhausted;
            if (dueSteps > 0) {
                // no fused steps in library code with speed limit: they could run small callbacks without frames
                result = thread.run(dueSteps, !hasSpeedLimit && !runsLibraryCode && this.#mayFuseSteps(thread));
                idleThreads = 0;
                stepsExecuted += thread.numberOfSteps;
                this.stepCountSinceStartOfProgram += thread.numberOfSteps;
                if (hasSpeedLimit) this.#afterRunWithSpeedLimit(thread);
            } else {
                idleThreads++;
            }

            this.#handleResult(thread, result);

            // (if the thread isn't in #ready any more then #index already is the position of the next one)
            if (this.#ready[this.#index] == thread) this.#index++;

            if (result == RunResult.yieldUntilNextTick) return { stepsExecuted: stepsExecuted, moreToDo: false };
        }

        return { stepsExecuted: stepsExecuted, moreToDo: this.#isRunning() && this.#ready.length > 0 };
    }

    /**
     * Fused steps don't show race conditions: threads would take turns only at the beginning of loops and after method
     * calls. Therefore steps aren't fused as long as several threads are ready (if the user doesn't want it otherwise).
     * Programs in assembly language and python can't be fused at all.
     */
    #mayFuseSteps(thread: Thread): boolean {
        const options = this.interpreter.stepFusionOptions;
        return options.enabled && (!options.onlyWithSingleReadyThread || this.#ready.length == 1)
            && !thread.hasCPU() && !thread.externalRuntime;
    }

    #isRunning(): boolean {
        return this.interpreter.state == SchedulerState.running;
    }

    /** round-robin */
    #nextThread(): Thread | undefined {
        if (this.#keptThread && this.#ready.includes(this.#keptThread)) return this.#keptThread;
        if (this.#index >= this.#ready.length) this.#index = 0;
        return this.#ready[this.#index];
    }

    /**
     * Number of steps thread may execute now according to its speed limit, at most maxNumberOfSteps
     */
    #dueSteps(thread: Thread, maxNumberOfSteps: number): number {
        const dueSteps = (performance.now() - thread.lastTimeThreadWasRun) * thread.maxStepsPerSecond! / 1000;
        return dueSteps >= 0.5 ? Math.min(dueSteps, maxNumberOfSteps) : 0;
    }

    #afterRunWithSpeedLimit(thread: Thread) {
        if (!thread.maxStepsPerSecond) return;      // the thread itself has switched to maximum speed

        // (not performance.now(): the thread shall achieve exactly maxStepsPerSecond on average)
        thread.lastTimeThreadWasRun += thread.numberOfSteps * 1000 / thread.maxStepsPerSecond;
        if (!thread.isTerminated() && this.#isRunning()) this.interpreter.showProgressOfSlowThread(thread);
    }

    #handleResult(thread: Thread, result: RunResult) {
        switch (result) {
            case RunResult.terminated:
                if (thread.hasCPU()) this.interpreter.updateDebugger(thread);    // (thread has already been removed)
                if (!this.#isAnyThreadAlive() && !this.interpreter.keepsRunningWithoutThreads()) {
                    this.interpreter.onProgramFinished(false);
                }
                break;
            case RunResult.terminatedWithException:
                if (thread.hasCPU()) this.interpreter.updateDebugger(thread);    // (thread has already been removed)
                this.interpreter.onProgramFinished(true);
                break;
            case RunResult.breakpoint:
            case RunResult.singleStepDone:
                this.#keptThread = thread;
                this.interpreter.pause();
                break;
            case RunResult.replStatementDone:
                // the console's own thread has nothing to do until the next statement
                if (thread.frames.length == 0) this.removeThread(thread);
                const callback = this.callbackAfterReplProgramFinished;
                this.callbackAfterReplProgramFinished = undefined;
                callback?.();
                break;
        }
    }

    /**
     * Is there a thread which can continue by itself or because of an event (input, timer, ...)?
     */
    #isAnyThreadAlive(): boolean {
        if (this.#ready.length > 0) return true;
        for (const thread of this.#blocked) {
            if (!thread.isWaitingForOtherThread()) return true;
        }
        return false;
    }

    // ----------------- threads --------------------------------------------------------

    /**
     * Creates a thread. It is executed as soon as its method start is called.
     */
    createThread(name: string, initialStack: any[] = []): Thread {
        const executable = this.interpreter.executable;
        const thread = executable ? executable.createThread(this, name, initialStack) : new Thread(this, name, initialStack);
        if (!this.interpreter.isMaxSpeed) thread.maxStepsPerSecond = this.interpreter.stepsPerSecondGoal;
        return thread;
    }

    /**
     * Called by Thread.start
     */
    addThread(thread: Thread, atRandomPosition: boolean) {
        if (thread.isBlocked()) {
            this.#blocked.add(thread);
            return;
        }
        if (this.#ready.includes(thread)) return;

        const position = atRandomPosition ? Math.floor(Math.random() * (this.#ready.length + 1)) : this.#ready.length;
        this.#ready.splice(position, 0, thread);
        if (position < this.#index || position == this.#index && this.#ready[position + 1] == this.#currentThread) this.#index++;
    }

    removeThread(thread: Thread) {
        this.#removeFromReady(thread);
        this.#blocked.delete(thread);
        if (this.#keptThread == thread) this.#keptThread = undefined;
        if (this.#currentThread == thread) this.#currentThread = undefined;
    }

    /**
     * @returns false: thread isn't in #ready, e.g. because it isn't controlled by the scheduler (see JavaSynchronousRunner)
     */
    #removeFromReady(thread: Thread): boolean {
        const position = this.#ready.indexOf(thread);
        if (position < 0) return false;
        this.#ready.splice(position, 1);
        if (position < this.#index) this.#index--;
        return true;
    }

    /**
     * Called by Thread.block
     */
    threadIsBlocked(thread: Thread) {
        if (this.#removeFromReady(thread)) this.#blocked.add(thread);
    }

    /**
     * Called by Thread when a blocked thread can continue
     */
    threadIsRunnable(thread: Thread) {
        if (this.#storedThreads?.blocked.delete(thread)) {
            this.#storedThreads.ready.push(thread);
        } else if (this.#blocked.delete(thread)) {
            this.#ready.push(thread);
        }
    }

    /**
     * Thread whose position is shown to the user: the one which runs at the moment or has run last. If it has ended: any
     * other thread.
     */
    getCurrentThread(): Thread | undefined {
        return this.#keptThread ?? this.#currentThread ?? this.#ready[this.#index] ?? this.#ready[0] ?? this.#blocked.values().next().value;
    }

    getAllThreads(): Thread[] {
        return [...this.#ready, ...this.#blocked];
    }

    /**
     * From now on only the current thread runs (as long as it isn't blocked): the user steps through it.
     */
    keepCurrentThread() {
        this.#keptThread = this.getCurrentThread();
    }

    releaseKeptThread() {
        this.#keptThread = undefined;
    }

    terminateAllThreads() {
        const threads = [...this.getAllThreads(), ...this.#storedThreads?.ready ?? [], ...this.#storedThreads?.blocked ?? []];
        threads.forEach(thread => thread.terminate());
        this.#removeAllThreads();
    }

    #removeAllThreads() {
        this.#ready = [];
        this.#blocked = new Set();
        this.#storedThreads = undefined;
        this.#index = 0;
        this.#currentThread = undefined;
        this.#keptThread = undefined;
    }

    /**
     * @param stepsPerSecond undefined: no limit
     */
    setMaxSpeed(stepsPerSecond: number | undefined) {
        const threads = [...this.getAllThreads(), ...this.#storedThreads?.ready ?? [], ...this.#storedThreads?.blocked ?? []];
        for (const thread of threads) {
            if (!thread.ignoresSpeedControl) thread.maxStepsPerSecond = stepsPerSecond;
        }
    }

    /**
     * The program continues: the time before doesn't count for the threads' speed limits.
     */
    resetLastTimeExecutedTimestamps() {
        this.#ready.forEach(thread => thread.lastTimeThreadWasRun = performance.now());
    }

    // ----------------- console statements ---------------------------------------------

    /**
     * The console executes a statement in this thread: the other threads don't run until retrieveThreads is called.
     */
    saveAllThreadsBut(thread: Thread) {
        this.#storedThreads = {
            ready: this.#ready.filter(t => t != thread),
            blocked: new Set([...this.#blocked].filter(t => t != thread))
        };
        this.#ready = this.#ready.filter(t => t == thread);
        this.#blocked = new Set([...this.#blocked].filter(t => t == thread));
        this.#index = 0;
        this.#currentThread = thread;
    }

    retrieveThreads() {
        if (!this.#storedThreads) return;
        this.#ready.push(...this.#storedThreads.ready);
        this.#storedThreads.blocked.forEach(thread => this.#blocked.add(thread));
        this.#storedThreads = undefined;
        this.#index = 0;
    }

    // ----------------- start and end of programs --------------------------------------

    #init(executable: Executable) {
        this.classObjectRegistry = executable.classObjectRegistry;
        this.#removeAllThreads();
        this.interpreter.languageRuntime?.beforeProgramInitialized?.();

        // a test that was stopped (or interrupted by a new executable) must neither suppress the event "done"
        // of the next program run nor get its callback called when that run ends
        this.#isTestRun = false;
        this.#callbackAfterProgramFinished = undefined;

        this.pauseWhenNextThreadStarts = false;
        this.stepCountSinceStartOfProgram = 0;
    }

    /**
     * Makes the classes of the program available for the console.
     */
    setExecutable(executable: Executable) {
        this.#init(executable);
        executable.initializeClassObjects();
    }

    /**
     * Prepares a program run. The caller starts the returned thread.
     * @returns undefined if mainModule can't be started
     */
    init(executable: Executable, mainModule: Module | undefined, startMode: StartMode): Thread | undefined {

        this.setExecutable(executable);

        const mainThread = this.createThread("main");
        this.mainThread = mainThread;

        if (mainModule && !mainModule.startMainProgram(mainThread, startMode == "stepOver")) return undefined;

        this.#pushStaticInitializers(mainThread, executable);

        if (startMode == "stepInto") {
            if (mainThread.externalRuntime) {
                mainThread.externalRuntime.pauseAtFirstStatement();
            } else {
                this.#setBreakpointAtFirstVisibleStep(mainThread);
            }
        }

        return mainThread;
    }

    #setBreakpointAtFirstVisibleStep(thread: Thread) {
        for (let i = thread.frames.length - 1; i >= 0; i--) {
            const step = thread.frames[i].steps.find(step => step.range?.startLineNumber! >= 0);
            if (step) {
                step.setBreakpoint(step.range.startLineNumber!, true);
                return;
            }
        }
    }

    /**
     * Prepares a test run: a new main thread first runs the static initializers, then program, which calls
     * the test (built by the language's TestFramework). The caller starts the thread, see Interpreter.startTest.
     * callback is called when the test has finished. Unlike after a program run, the event "done" isn't fired then: the
     * test runner fires it after its last test.
     */
    initTestAndReturnMainThread(executable: Executable, program: Program, callback: () => void): Thread {
        this.#init(executable);
        this.#isTestRun = true;
        this.#callbackAfterProgramFinished = callback;

        const mainThread = this.createThread("main");
        this.mainThread = mainThread;

        mainThread.pushProgram(program);
        this.#pushStaticInitializers(mainThread, executable);

        return mainThread;
    }

    /**
     * The program pushed last runs first, so the static initializers are pushed in reverse order: the first one of
     * executable.staticInitializationSequence runs first.
     */
    #pushStaticInitializers(thread: Thread, executable: Executable) {
        const sequence = executable.staticInitializationSequence;
        for (let i = sequence.length - 1; i >= 0; i--) {
            thread.pushProgram(sequence[i].program);
        }
    }

    isTestRun(): boolean {
        return this.#isTestRun;
    }

    /**
     * Returns the callback of initTestAndReturnMainThread once
     */
    takeCallbackAfterProgramFinished(): (() => void) | undefined {
        const callback = this.#callbackAfterProgramFinished;
        this.#callbackAfterProgramFinished = undefined;
        return callback;
    }

}
