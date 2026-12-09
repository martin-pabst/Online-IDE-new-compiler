export class CompilingProgressManagerException {

}

export class CompilingProgressManager {

    #doLogging: boolean = false;

    #timeStarted: number = 0;
    #lastInterruptionTime: number = 0;
    #numberOfInterruptions: number = 0;
    // #interruptAndRestartFlag: boolean = false;
    #newOrDirtyModules: string = "";
    #isInsideCompilationRun: boolean = false;

    #interruptAtLeastEveryMs: number = 30;


    #nextRunWithoutInterruptions: boolean = false;

    get isInsideCompilationRun(): boolean {
        return this.#isInsideCompilationRun;
    }

    initBeforeCompiling() {
        this.#timeStarted = this.#lastInterruptionTime = performance.now();
        // this.#interruptAndRestartFlag = false;
        this.#numberOfInterruptions = 0;
        if (this.#nextRunWithoutInterruptions) this.#lastInterruptionTime += 1e6;
        this.#nextRunWithoutInterruptions = false;
        this.#newOrDirtyModules = "---";
        this.#isInsideCompilationRun = true;
    }

    afterCompiling(exception?: string) {
        this.#isInsideCompilationRun = false;
        const dt = performance.now() - this.#timeStarted;
        if (this.#doLogging && this.#newOrDirtyModules != '---') {
            const withException: string = exception ? " with Exception " : "";
            console.log("Compiled modules [" + this.#newOrDirtyModules + "]" + withException + "; Compilation run took "
                + Math.round(dt) + " ms and was " + this.#numberOfInterruptions + " times interrupted.");
        }
    }

    async interruptIfNeeded(): Promise<void> {
        const dt = performance.now() - this.#lastInterruptionTime;
        if (dt >= this.#interruptAtLeastEveryMs) {
            if (this.#doLogging) {
                console.log("Compiler was interrupted by CompilingProgressManger.");
            }
            this.#numberOfInterruptions++;
            await this.#yieldToEventLoop();
            this.#lastInterruptionTime = performance.now();
            // if (this.#interruptAndRestartFlag) throw new CompilingProgressManagerException();
        }
    }

    /**
     * Hands control over to the browser's event loop, so that it can render the page, handle user input and run
     * other tasks (timers, ...), and resumes afterwards.
     *
     * Don't replace setTimeout with a "faster" way of yielding. Measured in Edge (compilation run of ~0.7 s, yielding
     * every 30 ms):
     * - setTimeout(..., 0): 38-43 frames rendered during the run, timers keep running. Browsers wait at least 4 ms
     *   after nested setTimeout calls, so the run takes ~10% longer than with MessageChannel, but that idle time is
     *   what lets the browser render.
     * - a message to a MessageChannel: only ~22 frames, about half as many timer tasks.
     * - scheduler.yield(): resumes before every other task, so no timer task at all and only one frame every 134 ms
     *   during the whole run.
     */
    #yieldToEventLoop(): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, 0));
    }

    // interruptCompilerIfRunning(nextRunWithoutInterruptions: boolean) {
    //     if (this.#doLogging) console.log("Request to interrupt compiler by JavaCompletionItemProvider");
    //     this.#interruptAndRestartFlag = true;
    //     this.#nextRunWithoutInterruptions = nextRunWithoutInterruptions;
    // }

    // restartNecessary() {
    //     return this.#interruptAndRestartFlag;
    // }

    setNewOrDirtyModules(newOrDirtyModules: string) {
        this.#newOrDirtyModules = newOrDirtyModules;
    }
}