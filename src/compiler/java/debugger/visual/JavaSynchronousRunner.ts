import type { Exception, ExceptionInfo } from "../../../common/interpreter/ExceptionInfo";
import type { Program } from "../../../common/interpreter/Program";
import type { ProgramState } from "../../../common/interpreter/ProgramState";
import type { Scheduler } from "../../../common/interpreter/Scheduler";
import type { KlassObjectRegistry } from "../../../common/interpreter/StepFunction";
import { Thread } from "../../../common/interpreter/Thread";
import { ThreadState } from "../../../common/interpreter/ThreadState";
import { VDM } from "../../../common/debugger/visual/VisualDebuggerMessages";
import { ThrowableClass } from "../../runtime/system/javalang/ThrowableClass";

export type RunResult = { completed: true, value: any, error?: undefined } | { completed: false, error: string };

/** a catch block for every exception (see #run) */
const CATCH_ALL: Record<string, boolean> = { "Throwable": true, "Exception": true, "RuntimeException": true, "Error": true, "Object": true };

/**
 * Runs java code synchronously for the visual debugger: expressions (compiled by the console's compiler) and
 * toString() methods. The code runs in a thread of its own which isn't known to the scheduler, so it doesn't
 * matter whether the program is paused or is in the middle of a run of the scheduler (slow speed):
 * - an expression shares the stack of the thread of the frame it is evaluated in (it reads the frame's local
 *   variables relative to the frame's stack base); the values it pushes are removed afterwards,
 * - breakpoints are ignored,
 * - an exception which the code doesn't catch itself is caught by a catch block at the bottom of the thread, so it
 *   is neither printed nor marked in the editor; it becomes the error of the evaluation,
 * - the number of steps is limited (endless loop in toString()).
 */
export class JavaSynchronousRunner {

    constructor(private scheduler: Scheduler, private maxSteps: number = 20000) {
    }

    #createThread(stack: any[], classes: KlassObjectRegistry): Thread {
        let thread = new Thread(this.scheduler, "visual debugger", stack);
        thread.classes = classes;
        thread.state = ThreadState.running;
        thread.haltAtNextBreakpoint = false;
        return thread;
    }

    /**
     * Runs a program compiled by JavaReplCompiler in the frame with the given stack base
     * @param stack stack of the thread the frame belongs to
     */
    runReplProgram(program: Program, stack: any[], stackBase: number, classes: KlassObjectRegistry): RunResult {
        let stackLength = stack.length;
        let thread = this.#createThread(stack, classes);
        let state: ProgramState = {
            program: program,
            currentStepList: program.stepsSingle,
            stackBase: stackBase,
            stepIndex: 0,
            exceptionInfoList: []
        };
        thread.programStack.push(state);
        thread.currentProgramState = state;
        try {
            return this.#run(thread, () => thread.state == ThreadState.immediatelyAfterReplStatement,
                () => thread.replReturnValue?.value);
        } finally {
            if (stack.length > stackLength) stack.length = stackLength;
        }
    }

    /**
     * Calls a method with java calling convention (e.g. toString()) and returns its value
     * @param call calls the method on the given thread with the given callback
     */
    callMethod(call: (thread: Thread, callback: () => void) => void, classes: KlassObjectRegistry): RunResult {
        let thread = this.#createThread([], classes);
        let done = false;
        let value: any;
        try {
            call(thread, () => {
                done = true;
                value = thread.s.pop();
            });
        } catch (exception) {
            return { completed: false, error: JavaSynchronousRunner.#exceptionText(exception) };
        }
        if (done) return { completed: true, value: value };
        return this.#run(thread, () => done, () => value);
    }

    static #exceptionText(exception: any): string {
        if (exception instanceof ThrowableClass) {
            let e = <Exception><any>exception;
            let message = e.getMessage();
            return e.getIdentifier() + (message ? ": " + message : "");
        }
        return String(exception?.message ?? exception);
    }

    #run(thread: Thread, isDone: () => boolean, result: () => any): RunResult {
        let error: string | undefined;

        let bottom = thread.programStack[0];
        if (bottom) {
            let catchAll: ExceptionInfo = {
                catchBlockInfos: [{ exceptionTypes: CATCH_ALL, catchBlockBeginsWithStepIndex: 0 }],
                stackSize: thread.s.length,
                callInsteadOfCatchBlock: (t: Thread, exception: Exception) => {
                    error = JavaSynchronousRunner.#exceptionText(exception);
                }
            };
            // exceptionInfoList is processed from its end: the catch-all block comes last
            bottom.exceptionInfoList.unshift(catchAll);
        }

        let steps = 0;
        try {
            while (!isDone() && error === undefined) {
                if (thread.programStack.length == 0) break;
                switch (thread.state) {
                    case ThreadState.running:
                        break;
                    case ThreadState.stoppedAtBreakpoint:
                    case ThreadState.changeSpeedRequested:
                        thread.state = ThreadState.running;
                        break;
                    default:
                        // e.g. waiting for a lock, sleeping: can't be done synchronously
                        return { completed: false, error: VDM.notEvaluated() };
                }
                if (++steps > this.maxSteps) return { completed: false, error: VDM.tooManySteps() };

                let programState = thread.currentProgramState;
                let step = programState.currentStepList[programState.stepIndex];
                if (!step) break;
                programState.lastExecutedStep = step;
                thread.haltAtNextBreakpoint = false;
                try {
                    programState.stepIndex = step.run!(thread, thread.s, programState.stackBase);
                } catch (exception) {
                    if (exception instanceof ThrowableClass) {
                        // the program may catch it itself, otherwise the catch-all block catches it
                        if (!thread.currentProgramState.lastExecutedStep) thread.currentProgramState.lastExecutedStep = step;
                        thread.throwRuntimeExceptionOnLastExecutedStep(<any>exception);
                    } else {
                        error = JavaSynchronousRunner.#exceptionText(exception);
                    }
                }
            }
        } catch (exception) {
            error = JavaSynchronousRunner.#exceptionText(exception);
        }

        if (error !== undefined) return { completed: false, error: error };
        if (!isDone()) return { completed: false, error: VDM.notEvaluated() };
        return { completed: true, value: result() };
    }

}
