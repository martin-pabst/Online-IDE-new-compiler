import type { CPU } from "../../assembly/CPU.ts";
import { InterpreterMessages } from "../language/InterpreterMessages.ts";
import type { ProgramPointerPositionInfo } from "../monacoproviders/ProgramPointerManager.ts";
import type { ReplReturnValue } from "../repl/ReplReturnValue.ts";
import type { ExternalRuntime } from "./ExternalRuntime.ts";
import { Frame } from "./Frame.ts";
import { HandlerKind, TryHandler, TryPhase, type Handler, type ResourceHandler } from "./Handler.ts";
import type { Program } from "./Program";
import type { Scheduler } from "./Scheduler";
import type { Step } from "./Step.ts";
import type { CallbackFunction, KlassObjectRegistry } from "./StepFunction.ts";
import { SystemException } from "./SystemException.ts";
import { RunResult, ThreadState } from "./ThreadState.ts";
import type { Stacktrace, StacktraceElement, Throwable } from "./ThrowableType.ts";

// The main loop only reads local constants: vitest turns each read of an imported binding into a function call.
const RUNNABLE = ThreadState.runnable;
const BUDGET_EXHAUSTED = RunResult.budgetExhausted;

/**
 * Endless recursion ends with an exception when there are so many method calls inside each other (in java, it's a few
 * ten thousand). Without this limit it would fill the memory within seconds until the page freezes.
 */
const MAX_FRAMES = 1_000_000;

/** Longer stack traces are shortened: the innermost and the outermost calls remain. */
const MAX_INNERMOST_CALLS_IN_STACKTRACE = 40;
const MAX_OUTERMOST_CALLS_IN_STACKTRACE = 10;

/**
 * Identifies one call of Thread.block
 */
export type BlockToken = number;

/**
 * A method with @Fullspeed annotation
 */
const FULLSPEED: ResourceHandler = {
    kind: HandlerKind.resource,
    release: (thread) => thread.leaveFullspeedMode()
}

/**
 * Executes programs step by step. A thread has a stack of values (s) and a stack of frames, one for each method which
 * hasn't finished yet. Methods without leading _ or # may be called by generated code.
 *
 * This class doesn't depend on the programming language; see JavaThread for what generated java code needs in addition.
 */
export class Thread {

    /** stack of values: [this, parameters, local variables, values of unfinished terms] for each frame */
    s: any[];

    frames: Frame[] = [];

    /** top of frames */
    currentFrame: Frame | undefined = undefined;

    /** number of steps executed by the current (or last) call of run */
    numberOfSteps: number = 0;

    /** see run: steps are executed until there is a reason to return (fused steps read it, only #stopWith sets it) */
    result: RunResult = BUDGET_EXHAUSTED;

    /** The thread returns from run as soon as numberOfSteps isn't less than this. Loops in fused steps look at it, too. */
    maxSteps: number = 0;

    /**
     * true while the thread executes fused steps: then (and only then) methods may be executed as a whole, see
     * StepFuser.buildLeaf
     */
    runsFusedSteps: boolean = false;

    #state: ThreadState = ThreadState.new;

    /** exception which caused the thread to terminate */
    exception?: Throwable;

    /** called instead of showing the exception to the user */
    onUncaughtException?: (exception: Throwable) => void;

    /** see throwAsSoonAsPossible */
    #pendingException?: Throwable;

    haltAtNextBreakpoint: boolean = true;

    /** e.g. for code which the debugger executes */
    ignoresBreakpoints: boolean = false;

    /** undefined: no limit */
    maxStepsPerSecond?: number;

    /** The speed control of the IDE doesn't apply to this thread. */
    ignoresSpeedControl: boolean = false;

    /** With speed limit: time up to which the thread has used up its steps */
    lastTimeThreadWasRun: number = performance.now();

    /**
     * Number of methods with @Fullspeed annotation the thread is in. As long as it is > 0, the speed limit doesn't apply.
     */
    fullspeedCounter: number = 0;

    callbackAfterTerminated?: () => void;

    classes: KlassObjectRegistry;

    threadObject?: any;     // For java: type is ThreadClass

    /**
     * For Assembler programs
     */
    __cpu: CPU;

    /**
     * For programs that run outside of the interpreter's steps (Python programs run in a web worker).
     */
    externalRuntime?: ExternalRuntime;

    constructor(public scheduler: Scheduler, public name: string, initialStack: any[] = []) {
        this.s = initialStack;
        this.classes = scheduler.classObjectRegistry;
    }

    // ----------------- state ----------------------------------------------------------

    get state(): ThreadState {
        return this.#state;
    }

    isTerminated(): boolean {
        return this.#state >= ThreadState.terminated;
    }

    isBlocked(): boolean {
        return this.#state > RUNNABLE && this.#state < ThreadState.terminated;
    }

    /**
     * Hands the thread over to the scheduler. If there's nothing to execute it ends at once. (The console uses the same
     * thread for all its statements, so a thread may be started again.)
     */
    start(atRandomPosition: boolean = false) {
        if (!this.isBlocked()) {
            if (this.frames.length == 0) {
                this.terminate();
                return;
            }
            this.#state = RUNNABLE;
            this.lastTimeThreadWasRun = performance.now();
        }
        this.scheduler.addThread(this, atRandomPosition);
    }

    terminate(withException: boolean = false) {
        if (this.isTerminated()) return;

        this.#state = withException ? ThreadState.terminatedWithException : ThreadState.terminated;
        this.#stopWith(withException ? RunResult.terminatedWithException : RunResult.terminated);
        this.#blockToken = undefined;
        this.scheduler.removeThread(this);

        const callback = this.callbackAfterTerminated;
        this.callbackAfterTerminated = undefined;
        callback?.();
    }

    /**
     * Terminates a thread which is in the middle of its program and releases the locks it holds.
     */
    abandon() {
        for (let i = this.frames.length - 1; i >= 0; i--) {
            const handlers = this.frames[i].handlers ?? [];
            while (handlers.length > 0) {
                const handler = handlers.pop()!;
                if (handler.kind == HandlerKind.resource) handler.release(this);
            }
        }
        this.terminate();
    }

    // ----------------- waiting --------------------------------------------------------

    #lastBlockToken: BlockToken = 0;
    /** undefined: thread isn't blocked */
    #blockToken?: BlockToken;
    #waitsForOtherThread: boolean = false;

    /** The thread is blocked, but executes a console statement at the moment (see pushReplProgram). */
    #interruptedBlock?: { state: ThreadState, token: BlockToken, waitsForOtherThread: boolean, unblock?: () => void };

    /**
     * The thread stops after the current step until unblock or throwWhenBlocked is called with the returned token.
     * Library methods which wait for something use these methods (and nothing else) to do so.
     * @param waitsForOtherThread false: the thread waits for an event outside of the program (input, network, timer ...),
     *          so the program isn't over even if no other thread is left
     */
    block(state: ThreadState = ThreadState.waiting, waitsForOtherThread: boolean = false): BlockToken {
        this.#state = state;
        this.#waitsForOtherThread = waitsForOtherThread;
        this.#stopWith(RunResult.blocked);
        this.#blockToken = ++this.#lastBlockToken;
        this.scheduler.threadIsBlocked(this);
        return this.#blockToken;
    }

    /**
     * Continues the thread after block has been called. Does nothing if the thread isn't waiting for this token any
     * more, e.g. because it has been woken up in another way or the program has been stopped.
     * @param values are pushed onto the thread's stack: return value of the method which has called block
     * @returns true if the thread continues
     */
    unblock(token: BlockToken, ...values: any[]): boolean {
        return this.#unblock(token, () => this.s.push(...values));
    }

    /**
     * Like unblock, but the method which has called block throws exception.
     */
    throwWhenBlocked(token: BlockToken, exception: Throwable): boolean {
        return this.#unblock(token, () => this.throwAsSoonAsPossible(exception));
    }

    /**
     * The blocked thread now waits for something else, e.g. at first for notify and then for the lock.
     */
    changeBlock(token: BlockToken, state: ThreadState, waitsForOtherThread: boolean) {
        if (token !== this.#blockToken) return;
        this.#state = state;
        this.#waitsForOtherThread = waitsForOtherThread;
    }

    #unblock(token: BlockToken, action: () => void): boolean {
        if (this.#interruptedBlock?.token === token) {
            this.#interruptedBlock.unblock = action;
            return true;
        }
        if (token !== this.#blockToken) return false;
        this.#continueAfterBlock();
        action();
        return true;
    }

    #continueAfterBlock() {
        this.#blockToken = undefined;
        this.#state = RUNNABLE;
        this.result = BUDGET_EXHAUSTED;
        this.lastTimeThreadWasRun = performance.now();      // the thread doesn't catch up on steps while waiting
        this.scheduler.threadIsRunnable(this);
    }

    /**
     * The program is over when only such threads are left: nobody can wake them up any more.
     */
    isWaitingForOtherThread(): boolean {
        return this.isBlocked() && this.#waitsForOtherThread;
    }

    sleep(milliseconds: number) {
        const token = this.block(ThreadState.timedWaiting);
        setTimeout(() => this.unblock(token), milliseconds);
    }

    // ----------------- run loop -------------------------------------------------------

    /**
     * Executes steps. This is the innermost one of three nested loops: RunLoop.tick calls Scheduler.run calls Thread.run.
     * @param maxNumberOfSteps fused steps may execute a few more
     * @param mayFuseSteps true: use fused steps if possible, see StepFuser
     */
    run(maxNumberOfSteps: number, mayFuseSteps: boolean = false): RunResult {
        this.numberOfSteps = 0;
        if (this.#state !== RUNNABLE) return this.result;
        if (!this.currentFrame) {
            this.terminate();
            return this.result;
        }

        this.result = BUDGET_EXHAUSTED;
        if (this.#singleStep) {
            this.#runSingleStep(maxNumberOfSteps);
        } else if (mayFuseSteps) {
            this.#runFusedSteps(maxNumberOfSteps);
        } else {
            this.#runSteps(maxNumberOfSteps);
        }
        return this.result;
    }

    #stopWith(result: RunResult) {
        this.result = result;
        this.maxSteps = 0;
    }

    /**
     * Like run, for a thread which hasn't been started: the scheduler doesn't know it, so it runs at once even if the
     * program is paused.
     */
    runDetached(maxNumberOfSteps: number): RunResult {
        if (this.#state == ThreadState.new) this.#state = RUNNABLE;
        return this.run(maxNumberOfSteps);
    }

    /**
     * Executes steps until this.numberOfSteps == maxNumberOfSteps or until there is a reason to stop (this.result).
     */
    #runSteps(maxNumberOfSteps: number) {
        const stack = this.s;

        while (true) {
            try {
                if (this.#pendingException) this.#throwPendingException();

                while (this.numberOfSteps < maxNumberOfSteps && this.result === BUDGET_EXHAUSTED) {
                    this.numberOfSteps++;
                    const frame = this.currentFrame!;
                    frame.lastStepIndex = frame.stepIndex;

                    // Behold, here the steps run! A step may call another method or return from its own one, then
                    // currentFrame changes: the index it returns belongs to the frame it has been executed in.
                    frame.stepIndex = frame.steps[frame.stepIndex].run!(this, stack, frame.stackBase);
                }

                if (this.result !== RunResult.exceptionPending) return;
                this.result = BUDGET_EXHAUSTED;

            } catch (exception) {
                this.#unwind(this.#toThrowable(exception));
            }
        }
    }

    /**
     * Like #runSteps, but with fused steps. A thread may change between both at any time: all boundaries of fused steps
     * are boundaries of fine steps, too.
     */
    #runFusedSteps(maxNumberOfSteps: number) {
        const stack = this.s;
        this.runsFusedSteps = true;

        try {
            while (true) {
                try {
                    if (this.#pendingException) this.#throwPendingException();

                    this.maxSteps = maxNumberOfSteps;
                    while (this.numberOfSteps < this.maxSteps && this.result === BUDGET_EXHAUSTED) {
                        const frame = this.currentFrame!;
                        frame.stepIndex = frame.fusedSteps[frame.stepIndex](this, stack, frame.stackBase, frame);
                    }

                    if (this.result !== RunResult.exceptionPending) return;
                    this.result = BUDGET_EXHAUSTED;

                } catch (exception) {
                    this.#unwind(this.#toThrowable(exception));
                }
            }
        } finally {
            this.runsFusedSteps = false;
        }
    }

    // ----------------- single steps, breakpoints --------------------------------------

    #singleStep?: {
        /** The single step isn't complete as long as there are more frames. */
        maxNumberOfFrames: number,
        /** undefined: no step executed yet */
        lastStep?: Step
    };

    /**
     * The next call of run executes one step whose position can be shown to the user, then run returns
     * RunResult.singleStepDone.
     */
    markStepInto() {
        this.#singleStep = { maxNumberOfFrames: Infinity };
    }

    /** Like markStepInto, but methods which are called by the step are executed completely. */
    markStepOver() {
        this.#singleStep = { maxNumberOfFrames: this.frames.length };
    }

    /** The current method is executed until its end. */
    markStepOut() {
        this.#singleStep = { maxNumberOfFrames: this.frames.length - 1 };
    }

    unmarkStep() {
        this.#singleStep = undefined;
    }

    #runSingleStep(maxNumberOfSteps: number) {
        const singleStep = this.#singleStep!;
        while (this.numberOfSteps < maxNumberOfSteps && this.result === BUDGET_EXHAUSTED) {
            // The step may have been executed in an earlier call of run: if it has blocked the thread, the single step
            // is complete as soon as the thread continues.
            if (singleStep.lastStep && this.#isSingleStepComplete(singleStep.maxNumberOfFrames, singleStep.lastStep)) {
                this.#singleStep = undefined;
                this.result = RunResult.singleStepDone;
                return;
            }
            singleStep.lastStep = this.currentFrame!.nextStep;
            this.#runSteps(this.numberOfSteps + 1);
        }
    }

    #isSingleStepComplete(maxNumberOfFrames: number, lastStep: Step): boolean {
        if (this.frames.length > maxNumberOfFrames) return false;

        // step filter: single steps don't stop in hidden files and in code of user libraries (unless the user wants it)
        if (this.#isSteppedOver(this.currentFrame)) return false;

        const nextRange = this.currentFrame?.nextStep?.getValidRangeOrUndefined();
        if (!nextRange) return false;       // position can't be shown to the user

        // step over: a statement which consists of several steps is executed as a whole
        if (this.frames.length == maxNumberOfFrames) {
            const lastRange = lastStep.range;
            return lastRange?.startLineNumber != nextRange.startLineNumber || lastRange?.startColumn != nextRange.startColumn;
        }

        return true;
    }

    /**
     * Called by a step with breakpoint
     */
    haltAtBreakpoint() {
        this.#stopWith(RunResult.breakpoint);
    }

    /**
     * The program is paused and shall go on: don't halt again if there's a breakpoint at the current position.
     */
    skipBreakpointAtCurrentPosition() {
        if (this.currentFrame?.nextStep?.isBreakpoint()) this.haltAtNextBreakpoint = false;
    }

    // ----------------- speed, position ------------------------------------------------

    /**
     * See RunResult.yieldUntilNextTick
     */
    yieldUntilNextTick() {
        this.#stopWith(RunResult.yieldUntilNextTick);
    }

    /**
     * Call this after changing the speed of the running thread.
     */
    onSpeedChanged() {
        this.lastTimeThreadWasRun = performance.now();
        this.#stopWith(RunResult.speedChanged);
    }

    /** Beginning of a method with @Fullspeed annotation; its end: leaveResource */
    enterFullspeedMode() {
        this.fullspeedCounter++;
        this.currentFrame!.pushHandler(FULLSPEED);
    }

    /** Called when the method returns or is left by an exception */
    leaveFullspeedMode() {
        this.fullspeedCounter--;
        if (this.fullspeedCounter == 0 && this.maxStepsPerSecond) this.onSpeedChanged();
    }

    /**
     * Position of the statement which is executed next, for displaying it in the editor
     */
    getCurrentPosition(): ProgramPointerPositionInfo | undefined {
        if (this.__cpu) return this.__cpu.getCurrentPosition();
        if (this.externalRuntime) return this.externalRuntime.getCurrentPosition();

        const step = this.currentFrame?.nextStep;
        if (!step) return undefined;
        return {
            programOrmoduleOrFile: this.currentFrame!.program,
            //@ts-ignore
            range: step.range
        }
    }

    hasCPU() {
        return !!this.__cpu;
    }

    // ----------------- calling methods ------------------------------------------------

    /**
     * Calls a method. The caller has pushed this (if any) and the parameters onto the stack.
     */
    pushProgram(program: Program, callback?: CallbackFunction) {
        if (this.frames.length >= MAX_FRAMES) throw this.createStackOverflowException(InterpreterMessages.StackOverflow(MAX_FRAMES));

        this.#pushFrame(new Frame(program, this.s.length - program.numberOfParameters - program.numberOfThisObjects, callback));
        for (let i = 0; i < program.numberOfLocalVariables; i++) {
            this.s.push(null);
        }
    }

    /**
     * An exception leaves a method which has been executed as a whole (see StepFuser.buildLeaf). It gets the frame which a
     * normal call would have had: #unwind needs it for the stack trace.
     * @param stepCount number of steps the method has executed
     * @param stackElements this, parameters and local variables
     */
    pushFrameOfLeaf(program: Program, lastStepIndex: number, stepCount: number, stackElements: any[]) {
        this.numberOfSteps += stepCount;
        const frame = new Frame(program, this.s.length, undefined);
        frame.lastStepIndex = lastStepIndex;
        this.s.push(...stackElements);
        this.#pushFrame(frame);
    }

    protected createStackOverflowException(message: string): Throwable {
        return new SystemException("StackOverflow", message);
    }

    #pushFrame(frame: Frame) {
        if (this.stopAtSteppedOverBoundary && this.#isSteppedOver(frame) != this.#isSteppedOver(this.currentFrame)) this.#onSteppedOverBoundary();
        this.frames.push(frame);
        this.currentFrame = frame;
    }

    #popFrame(): Frame | undefined {
        const frame = this.frames.pop();
        this.currentFrame = this.frames[this.frames.length - 1];
        if (this.stopAtSteppedOverBoundary && frame && this.currentFrame && this.#isSteppedOver(frame) != this.#isSteppedOver(this.currentFrame)) this.#onSteppedOverBoundary();
        return frame;
    }

    /**
     * Set by the scheduler while the program's own code runs with speed limit and code which is stepped over (see
     * Interpreter.isSteppedOver) at full speed: then the thread stops whenever it enters or leaves such code.
     */
    stopAtSteppedOverBoundary: boolean = false;

    #isSteppedOver(frame: Frame | undefined): boolean {
        return !!this.scheduler?.interpreter?.isSteppedOver(frame?.program);
    }

    #onSteppedOverBoundary() {
        this.lastTimeThreadWasRun = performance.now();
        this.#stopWith(RunResult.speedChanged);
    }

    /**
     * Return from a method which isn't inside of a try statement, synchronized block, ... (otherwise: leaveByReturn)
     */
    return(returnValue: any) {
        const stack = this.s;
        const frame = this.#popFrame()!;

        // setting stack.length is considerably slower
        while (stack.length > frame.stackBase) stack.pop();
        if (returnValue !== undefined) stack.push(returnValue);

        // may call other methods
        if (frame.callbackAfterFinished) frame.callbackAfterFinished();

        if (this.frames.length == 0) this.terminate();
    }

    // ----------------- try, catch, finally, synchronized ------------------------------

    /*
     * Each frame has a stack of handlers (see Handler.ts). Control leaves a try statement or a synchronized block
     * - at its end: exitTry, endFinally, leaveResource;
     * - by return, break and continue: leaveByReturn, leaveByJump;
     * - by an exception: #unwind.
     * In each case finally blocks are executed and locks are released from the inside to the outside. A finally block is
     * compiled only once; the completion of its handler tells what happens at its end.
     */

    enterTry(tryInfoIndex: number) {
        const frame = this.currentFrame!;
        frame.pushHandler(new TryHandler(frame.program.tryInfos[tryInfoIndex], this.s.length));
    }

    /**
     * End of a try or catch block. If there's a finally block, execution continues there.
     */
    exitTry() {
        const handlers = this.currentFrame!.handlers!;
        const handler = <TryHandler>handlers[handlers.length - 1];
        if (handler.info.finallyStepIndex === undefined) {
            handlers.pop();
        } else {
            handler.phase = TryPhase.finallyBlock;
        }
    }

    /**
     * Beginning of a catch block
     */
    caughtException(): Throwable {
        const handlers = this.currentFrame!.handlers!;
        return (<TryHandler>handlers[handlers.length - 1]).caughtException!;
    }

    /**
     * End of a finally block
     * @param stepIndex first step behind the try statement
     * @returns index of the step which is executed next
     */
    endFinally(stepIndex: number): number {
        const completion = (<TryHandler>this.currentFrame!.handlers!.pop()).completion;
        switch (completion?.kind) {
            case "throw": throw completion.exception;
            case "return": return this.leaveByReturn(completion.value);
            case "jump": return this.leaveByJump(completion.handlerCount, completion.stepIndex);
            default: return stepIndex;
        }
    }

    /**
     * End of a synchronized block, a synchronized method or a method with @Fullspeed annotation
     */
    leaveResource() {
        (<ResourceHandler>this.currentFrame!.handlers!.pop()).release(this);
    }

    /**
     * return statement inside of a try statement, synchronized block, ...
     * @returns index of the step which is executed next
     */
    leaveByReturn(returnValue: any): number {
        const tryHandler = this.#leaveHandlers(0);
        if (!tryHandler) {
            this.return(returnValue);
            return 0;       // the frame doesn't exist any more
        }
        tryHandler.completion = { kind: "return", value: returnValue };
        return tryHandler.info.finallyStepIndex!;
    }

    /**
     * break or continue statement which leaves a try statement, synchronized block, ...
     * @param handlerCount number of try statements, synchronized blocks, ... of the method around the jump target
     * @param stepIndex jump target
     * @returns index of the step which is executed next
     */
    leaveByJump(handlerCount: number, stepIndex: number): number {
        const tryHandler = this.#leaveHandlers(handlerCount);
        if (!tryHandler) return stepIndex;
        tryHandler.completion = { kind: "jump", stepIndex: stepIndex, handlerCount: handlerCount };
        return tryHandler.info.finallyStepIndex!;
    }

    /**
     * Leaves the innermost handlers until handlerCount are left or until there's a finally block to execute.
     * @returns handler whose finally block has to be executed before the remaining handlers can be left
     */
    #leaveHandlers(handlerCount: number): TryHandler | undefined {
        const handlers = this.currentFrame!.handlers!;
        while (handlers.length > handlerCount) {
            const handler = handlers[handlers.length - 1];
            if (handler.kind == HandlerKind.try && handler.phase != TryPhase.finallyBlock && handler.info.finallyStepIndex !== undefined) {
                handler.phase = TryPhase.finallyBlock;
                return handler;
            }
            handlers.pop();
            if (handler.kind == HandlerKind.resource) handler.release(this);
        }
        return undefined;
    }

    /**
     * Exceptions are thrown by javascript's throw statement in steps. Callbacks which aren't called by a step (network
     * events, ...) or which are async functions can't do this, they use this method: the thread throws exception at its
     * current position as soon as the current step is over.
     */
    throwAsSoonAsPossible(exception: Throwable) {
        this.#pendingException = exception;
        this.#stopWith(RunResult.exceptionPending);
    }

    #throwPendingException() {
        const exception = this.#pendingException;
        this.#pendingException = undefined;
        throw exception;
    }

    #toThrowable(exception: any): Throwable {
        if (typeof exception?.isInstanceOf == "function") return exception;

        console.log(exception);
        console.log(this.currentFrame?.lastExecutedStep?.codeAsString);
        return new SystemException("SystemException", InterpreterMessages.SystemException() + exception);
    }

    /**
     * Looks for the innermost catch or finally block which handles the exception: execution continues there. Methods
     * without such a block are left.
     */
    #unwind(exception: Throwable) {
        if (!exception.step) this.#storePosition(exception);

        for (let frame = this.currentFrame; frame; frame = this.currentFrame) {

            while (frame.handlers && frame.handlers.length > 0) {
                if (this.#handleException(exception, frame, frame.handlers)) return;
            }

            if (frame.program.isReplProgram) {
                // the exception ends the console's statement, but not the paused program below it
                this.#onUncaughtException(exception);
                this.returnFromREPLProgram(true);
                return;
            }

            this.#popFrame();
        }

        this.exception = exception;
        this.#onUncaughtException(exception);
        this.terminate(true);
    }

    /**
     * Innermost handler of frame handles exception or is removed.
     * @returns true: execution continues in this frame
     */
    #handleException(exception: Throwable, frame: Frame, handlers: Handler[]): boolean {
        const handler = handlers[handlers.length - 1];

        switch (handler.kind) {

            case HandlerKind.try:
                if (handler.phase == TryPhase.tryBlock) {
                    const catchInfo = handler.info.catches.find(c => c.exceptionTypes.some(type => exception.isInstanceOf(type)));
                    if (catchInfo) {
                        handler.phase = TryPhase.catchBlock;
                        handler.caughtException = exception;
                        this.s.length = handler.stackSize;
                        frame.stepIndex = catchInfo.stepIndex;
                        return true;
                    }
                }
                if (handler.phase != TryPhase.finallyBlock && handler.info.finallyStepIndex !== undefined) {
                    handler.phase = TryPhase.finallyBlock;
                    handler.completion = { kind: "throw", exception: exception };
                    this.s.length = handler.stackSize;
                    frame.stepIndex = handler.info.finallyStepIndex;
                    return true;
                }
                handlers.pop();
                return false;

            case HandlerKind.resource:
                handlers.pop();
                handler.release(this);
                return false;

            case HandlerKind.native:
                handlers.pop();
                if (!handler.catches(exception)) return false;
                this.s.length = handler.stackSize;
                frame.stepIndex = frame.lastStepIndex + 1;
                handler.onException(exception);
                return true;
        }
    }

    /**
     * Called when exception is thrown for the first time: where has this happened?
     */
    #storePosition(exception: Throwable) {
        exception.thread = this;

        const frame = this.currentFrame;
        if (!frame) return;

        exception.step = frame.lastExecutedStep ?? frame.nextStep;
        exception.file = frame.program.module.file;
        // some exceptions already know their position exactly, e.g. ArithmeticException
        exception.range = exception.range || exception.step?.getValidRangeOrUndefined();

        exception.stacktrace = this.#getStacktrace();
        exception.stacktrace[0].range = exception.range;
    }

    /** innermost call first */
    #getStacktrace(): Stacktrace {
        const toElement = (frame: Frame): StacktraceElement => ({
            range: frame.lastExecutedStep?.getValidRangeOrUndefined(),
            methodIdentifierWithClass: frame.program.methodIdentifierWithClass,
            file: frame.program.module.file
        });

        const omittedCalls = this.frames.length - MAX_INNERMOST_CALLS_IN_STACKTRACE - MAX_OUTERMOST_CALLS_IN_STACKTRACE;
        if (omittedCalls <= 0) return this.frames.map(toElement).reverse();

        const innermost = this.frames.slice(-MAX_INNERMOST_CALLS_IN_STACKTRACE).map(toElement).reverse();
        const outermost = this.frames.slice(0, MAX_OUTERMOST_CALLS_IN_STACKTRACE).map(toElement).reverse();
        outermost[0].omittedCallsBefore = omittedCalls;
        return [...innermost, ...outermost];
    }

    #onUncaughtException(exception: Throwable) {
        if (this.onUncaughtException) {
            this.onUncaughtException(exception);
        } else {
            this.scheduler.interpreter.showUncaughtException(exception);
        }
    }

    // ----------------- statements of the console --------------------------------------

    #stackSizeBeforeReplProgram: number = 0;
    replReturnValue?: ReplReturnValue;

    /**
     * Executes a statement of the console in the context of the current frame: it shares the frame's part of the stack.
     * If the thread is blocked (e.g. it sleeps), the statement is executed nevertheless.
     */
    pushReplProgram(program: Program, callback?: CallbackFunction, stackBase: number = this.currentFrame?.stackBase ?? 0) {
        if (this.#blockToken !== undefined) {
            this.#interruptedBlock = { state: this.#state, token: this.#blockToken, waitsForOtherThread: this.#waitsForOtherThread };
            this.#continueAfterBlock();
        }
        this.#pushFrame(new Frame(program, stackBase, callback));
    }

    /**
     * Beginning of a console statement
     */
    startREPLProgram() {
        this.#stackSizeBeforeReplProgram = this.s.length;
    }

    /**
     * End of a console statement. On top of the stack are its value and the text of its value (if any).
     */
    returnFromREPLProgram(withException: boolean = false) {
        let frame = this.#popFrame();
        while (frame && !frame.program.isReplProgram) frame = this.#popFrame();

        const stackSize = this.#stackSizeBeforeReplProgram;
        if (withException) this.s.length = Math.min(stackSize, this.s.length);
        const text = this.s.length > stackSize + 1 ? this.s.pop() : undefined;
        const value = this.s.length > stackSize ? this.s.pop() : undefined;
        while (this.s.length > stackSize) this.s.pop();

        this.replReturnValue = {
            value: value,
            text: text,
            type: frame?.program.module.returnType
        }

        frame?.callbackAfterFinished?.();

        if (this.#blockToken !== undefined) this.#continueAfterBlock();     // the statement itself has been waiting
        this.#stopWith(RunResult.replStatementDone);
        this.#resumeInterruptedBlock();
    }

    #resumeInterruptedBlock() {
        const block = this.#interruptedBlock;
        if (!block) return;
        this.#interruptedBlock = undefined;

        if (block.unblock) {
            block.unblock();
            this.#stopWith(RunResult.replStatementDone);
        } else {
            this.#state = block.state;
            this.#waitsForOtherThread = block.waitsForOtherThread;
            this.#blockToken = block.token;
            this.scheduler.threadIsBlocked(this);
        }
    }

    // ----------------- output ---------------------------------------------------------

    print(text: string | undefined, color: number | undefined) {
        if (text == null) text = "null";
        this.scheduler.interpreter.printManager.print(text, false, color);
    }

    println(text: string | undefined, color: number | undefined) {
        if (text == null && typeof text != "undefined") text = "null";
        this.scheduler.interpreter.printManager.print(text, true, color);
    }

    clearScreen() {
        this.scheduler.interpreter.printManager.clear();
    }

    get assertionObservers() {
        return this.scheduler.interpreter.assertionObserverList;
    }

}
