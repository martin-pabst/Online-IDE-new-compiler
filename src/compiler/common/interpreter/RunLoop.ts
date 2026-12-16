import type { Interpreter } from "./Interpreter";
import { SchedulerState } from "./SchedulerState";

const TIMER_INTERVAL_MS = 33;

/** share of the time which the program may use, the rest is for the browser (rendering, user input) */
const MAX_LOAD_FACTOR = 0.8;

/** time between two looks at the clock */
const TARGET_BATCH_DURATION_MS = 2;

const FIRST_BATCH_SIZE = 50;
const MIN_BATCH_SIZE = 10;
/**
 * With fused steps, loops may execute a billion steps per second. If slow ones follow (calls of library methods), they are
 * at first executed in a batch of the same size, so it mustn't be too big. 100,000 fast steps take 0.1 ms.
 */
const MAX_BATCH_SIZE = 100_000;

/**
 * Lets the program run in the background: calls Scheduler.run periodically and takes care that the browser gets enough
 * time in between.
 *
 * It isn't known how long steps take (from nanoseconds up to milliseconds for some library methods), so they are
 * executed in batches: the size of a batch results from the speed of the previous one.
 */
export class RunLoop {

    /**
     * true: somebody else calls tick periodically (graphics systems: once per frame), so the own timer does nothing.
     */
    isExternalTimer: boolean = false;

    #intervalId: any;
    #firstTickId: any;

    #batchSize: number = FIRST_BATCH_SIZE;

    #lastTickTime?: number;

    constructor(private interpreter: Interpreter) {
    }

    /**
     * A program starts: nothing is known about its steps yet.
     */
    reset() {
        this.#batchSize = FIRST_BATCH_SIZE;
    }

    /**
     * The timer is only needed while a program runs.
     */
    setTimerActive(active: boolean) {
        if (active == (this.#intervalId !== undefined)) return;

        if (active) {
            const onTimer = () => {
                if (!this.isExternalTimer) this.tick(TIMER_INTERVAL_MS);
            }
            this.#firstTickId = setTimeout(onTimer);        // short programs are done at once
            this.#intervalId = setInterval(onTimer, TIMER_INTERVAL_MS);
        } else {
            clearTimeout(this.#firstTickId);
            clearInterval(this.#intervalId);
            this.#intervalId = undefined;
        }
    }

    /**
     * Executes as many steps as possible in the share of intervalMs the program may use. This is the outer one of three
     * nested loops: RunLoop.tick calls Scheduler.run calls Thread.run.
     * @param intervalMs time until the next call of this method
     */
    tick(intervalMs: number) {
        if (this.interpreter.state != SchedulerState.running) return;

        this.interpreter.languageRuntime?.onTick?.(intervalMs);

        let now = performance.now();

        // the browser is busy: give it more time
        if (this.#lastTickTime !== undefined && now - this.#lastTickTime > intervalMs + 20) intervalMs *= MAX_LOAD_FACTOR;
        this.#lastTickTime = now;

        // Chrome warns if the handler of a timer takes longer than 50 ms
        const endTime = now + Math.min(intervalMs, 40) * MAX_LOAD_FACTOR;

        while (now < endTime && this.interpreter.state == SchedulerState.running) {
            const result = this.interpreter.scheduler.run(this.#batchSize);
            const duration = performance.now() - now;
            now += duration;

            // (a batch which has ended early, e.g. because all threads wait, says little about the steps of the program)
            if (duration > TARGET_BATCH_DURATION_MS || result.stepsExecuted >= this.#batchSize) {
                this.#adaptBatchSize(result.stepsExecuted, duration);
            }

            if (!result.moreToDo) break;
        }
    }

    #adaptBatchSize(stepsExecuted: number, duration: number) {
        const optimalSize = stepsExecuted * TARGET_BATCH_DURATION_MS / Math.max(duration, 0.01);
        // It shrinks at once, but grows slowly: the next steps may take longer than the previous ones.
        const size = Math.min(optimalSize, this.#batchSize * 2);
        this.#batchSize = Math.round(Math.min(Math.max(size, MIN_BATCH_SIZE), MAX_BATCH_SIZE));
    }

}
