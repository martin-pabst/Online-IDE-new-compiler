import type { Handler } from "./Handler";
import type { Program } from "./Program";
import type { Step } from "./Step";
import type { FusedStepFunction } from "./StepFuser";
import type { CallbackFunction } from "./StepFunction";

/**
 * A method (or another program) which is being executed by a thread. Its part of the thread's stack starts at
 * stackBase: [this, parameters, local variables, values of unfinished terms].
 */
export class Frame {

    readonly steps: Step[];

    /** for running at full speed: same indexes as steps, see StepFuser */
    readonly fusedSteps: FusedStepFunction[];

    /**
     * Index of the step which is executed next; while a step is running: its index (at full speed: index of the first one
     * of the steps which are executed together)
     */
    stepIndex: number = 0;

    /**
     * Index of the step which has been started last, -1: none yet. If the method has called another one, that's the
     * step with the call.
     */
    lastStepIndex: number = -1;

    /** try statements, synchronized blocks, ... which the method is in, innermost last (undefined: none so far) */
    handlers: Handler[] | undefined = undefined;

    constructor(readonly program: Program, readonly stackBase: number, readonly callbackAfterFinished: CallbackFunction) {
        this.steps = program.stepsSingle;
        this.fusedSteps = program.getFusedSteps();
    }

    get nextStep(): Step | undefined {
        return this.steps[this.stepIndex];
    }

    get lastExecutedStep(): Step | undefined {
        return this.steps[this.lastStepIndex];
    }

    pushHandler(handler: Handler) {
        if (this.handlers) {
            this.handlers.push(handler);
        } else {
            this.handlers = [handler];
        }
    }

}
