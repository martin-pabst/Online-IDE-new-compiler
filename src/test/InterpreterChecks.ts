/**
 * Checks of the interpreter and the generated code which the test harnesses of all languages do while a program runs
 * (JavaTestHarness.ts, EosTestHarness.ts).
 */
import type { Executable } from "../compiler/common/Executable";
import type { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { StepFuser } from "../compiler/common/interpreter/StepFuser";
import { Thread } from "../compiler/common/interpreter/Thread";

/**
 * Operand stack check: when a method returns, its part of the thread's stack has to consist of exactly
 * this object, parameters and local variables. Values left over by the generated code (e.g. the return
 * value of a method called as a statement) would pile up in long running loops.
 */
let unbalancedStackMessages: string[] | undefined;
const originalThreadReturn = Thread.prototype.return;
Thread.prototype.return = function (this: Thread, returnValue: any) {
    if (unbalancedStackMessages) {
        let frame = this.currentFrame!;
        let program = frame.program;
        let expectedSize = frame.stackBase + program.numberOfThisObjects + program.numberOfParameters + program.numberOfLocalVariables;
        let leftover = this.s.length - expectedSize;
        if (leftover != 0 && unbalancedStackMessages.length < 5) {
            unbalancedStackMessages.push(`${program.methodIdentifierWithClass}: ${leftover} value(s) left over on operand stack when returning`);
        }
    }
    return originalThreadReturn.call(this, returnValue);
}

/**
 * Only steps which are marked (CALL_STEP in Code.ts) may call methods, return or stop the thread: fused steps look at
 * the state of the thread only after marked steps. Reports all others when they are executed.
 */
function checkCallsAreMarked(executable: Executable, messages: string[]) {
    const programs = executable.getModuleManager().getModules().flatMap(module => module.programsToCompileToFunctions);
    for (const program of programs) {
        for (const step of program.stepsSingle) {
            const changesFrame = step.parts?.some(part => typeof part == "object" && (part.kind != "jump" || part.via));
            if (!step.parts || step.endsWithCall || changesFrame) continue;

            const run = step.run!;
            step.run = function (thread, stack, stackBase) {
                const frame = thread.currentFrame;
                const nextStep = run.call(step, thread, stack, stackBase);
                if ((thread.currentFrame !== frame || thread.result !== 0) && messages.length < 5) {
                    messages.push(`${program.methodIdentifierWithClass}: ${step.codeAsString}`);
                }
                return nextStep;
            }
        }
    }
}

/** What a program has done, for comparing a run with fine steps and one with fused steps */
export type RunProtocol = { output: string, steps: number, exception: string | undefined };

export function getRunProtocol(interpreter: Interpreter, output: string): RunProtocol {
    const exception = interpreter.exception;
    const positionToString = (range: any) => range ? `${range.startLineNumber}:${range.startColumn}` : "";
    return {
        output: output,
        steps: interpreter.scheduler.stepCountSinceStartOfProgram,
        exception: exception && [exception.message, ...(exception.stacktrace ?? [])
            .map(s => `${s.methodIdentifierWithClass} ${positionToString(s.range)}`)].join("\n")
    };
}

/** Both runs of a program get the same random numbers, e.g. for the order of threads. */
function withReproducibleRandomNumbers(action: () => void) {
    const random = Math.random;
    let seed = 12345;
    Math.random = () => {
        seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
        return seed / 0x80000000;
    };
    try {
        action();
    } finally {
        Math.random = random;
    }
}

/**
 * Runs a program. If it runs with fused steps, they are used from the first execution on.
 * @param run runs the program, whose interpreter has to be configured before (Interpreter.stepFusionOptions)
 * @returns messages: errors in the generated code, not in the program
 */
export function runWithChecks(executable: Executable, withFusedSteps: boolean, run: () => void): string[] {
    const messages: string[] = [];
    const unmarkedCalls: string[] = [];
    if (!withFusedSteps) checkCallsAreMarked(executable, unmarkedCalls);

    const { threshold, onError } = StepFuser;
    StepFuser.threshold = 1;
    StepFuser.onError = message => messages.push(message);
    unbalancedStackMessages = [];
    try {
        withReproducibleRandomNumbers(run);
    } finally {
        StepFuser.threshold = threshold;
        StepFuser.onError = onError;
        messages.push(...unmarkedCalls.map(code => "Call has to be followed by CALL_STEP: " + code));
        messages.push(...unbalancedStackMessages.map(message => "Operand stack not balanced: " + message));
        unbalancedStackMessages = undefined;
    }
    return messages;
}
