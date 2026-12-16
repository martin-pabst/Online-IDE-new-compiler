import type { Program } from "../../../common/interpreter/Program";
import type { Scheduler } from "../../../common/interpreter/Scheduler";
import type { KlassObjectRegistry } from "../../../common/interpreter/StepFunction";
import type { Thread } from "../../../common/interpreter/Thread";
import { RunResult as ThreadRunResult } from "../../../common/interpreter/ThreadState";
import type { Exception, Throwable } from "../../../common/interpreter/ThrowableType";
import { VDM } from "../../../common/debugger/visual/VisualDebuggerMessages";
import { JavaThread } from "../../runtime/JavaThread";
import { ThrowableClass } from "../../runtime/system/javalang/ThrowableClass";

export type RunResult = { completed: true, value: any, error?: undefined } | { completed: false, error: string };

/**
 * Runs java code synchronously for the visual debugger: expressions (compiled by the console's compiler) and
 * toString() methods. The code runs in a thread of its own which isn't known to the scheduler, so it doesn't
 * matter whether the program is paused or is in the middle of a run of the scheduler (slow speed):
 * - an expression shares the stack of the thread of the frame it is evaluated in (it reads the frame's local
 *   variables relative to the frame's stack base); the values it pushes are removed afterwards,
 * - breakpoints are ignored,
 * - an exception which the code doesn't catch itself is neither printed nor marked in the editor; it becomes the error
 *   of the evaluation,
 * - the number of steps is limited (endless loop in toString()).
 */
export class JavaSynchronousRunner {

    constructor(private scheduler: Scheduler, private maxSteps: number = 20000) {
    }

    #createThread(stack: any[], classes: KlassObjectRegistry): JavaThread {
        let thread = new JavaThread(this.scheduler, "visual debugger", stack);
        thread.classes = classes;
        thread.ignoresBreakpoints = true;
        return thread;
    }

    /**
     * Runs a program compiled by JavaReplCompiler in the frame with the given stack base
     * @param stack stack of the thread the frame belongs to
     */
    runReplProgram(program: Program, stack: any[], stackBase: number, classes: KlassObjectRegistry): RunResult {
        let stackLength = stack.length;
        let thread = this.#createThread(stack, classes);
        thread.pushReplProgram(program, undefined, stackBase);
        let result = this.#run(thread);
        if (stack.length > stackLength) stack.length = stackLength;
        return result.completed ? { completed: true, value: thread.replReturnValue?.value } : result;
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
        if (!done) {
            let result = this.#run(thread);
            if (!result.completed) return result;
        }
        return { completed: true, value: value };
    }

    static #exceptionText(exception: any): string {
        if (exception instanceof ThrowableClass) {
            let e = <Exception><any>exception;
            let message = e.getMessage();
            return e.getIdentifier() + (message ? ": " + message : "");
        }
        return String(exception?.message ?? exception);
    }

    /**
     * @returns value: undefined
     */
    #run(thread: JavaThread): RunResult {
        let exception: Throwable | undefined;
        thread.onUncaughtException = e => exception = e;

        let result: ThreadRunResult;
        let remainingSteps = this.maxSteps;
        do {
            result = thread.runDetached(remainingSteps);
            remainingSteps -= thread.numberOfSteps;
        } while (result == ThreadRunResult.speedChanged && remainingSteps > 0);

        // in the middle of its program, e.g. because it waits for a lock or sleeps: can't be done synchronously
        thread.abandon();

        if (exception) return { completed: false, error: JavaSynchronousRunner.#exceptionText(exception) };
        switch (result) {
            case ThreadRunResult.terminated:
            case ThreadRunResult.replStatementDone:
                return { completed: true, value: undefined };
            case ThreadRunResult.budgetExhausted:
            case ThreadRunResult.speedChanged:
                return { completed: false, error: VDM.tooManySteps() };
            default:
                return { completed: false, error: VDM.notEvaluated() };
        }
    }

}
