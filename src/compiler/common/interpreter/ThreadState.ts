/**
 * @link https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Thread.State.html
 */
export enum ThreadState {
    /** not started yet */
    new,
    /** is running or waits for its turn */
    runnable,
    /** waits for a lock (synchronized) */
    blocked,
    /** waits for another thread (wait, join, Semaphore) or for an event (input, network, ...) */
    waiting,
    /** like waiting, but at most for a given time */
    timedWaiting,
    terminated,
    /** terminated by an exception nobody has caught */
    terminatedWithException
}

/**
 * Why Thread.run has returned
 */
export enum RunResult {
    /** the thread has executed all steps it was allowed to execute */
    budgetExhausted,
    /** see Thread.block */
    blocked,
    breakpoint,
    /** step into/over/out is complete */
    singleStepDone,
    /** the speed of the thread has changed: the scheduler has to compute again how many steps are due */
    speedChanged,
    /**
     * The thread has nothing to do until an external runtime (e.g. Python web worker) progresses: the scheduler
     * stops executing steps until the next timer tick.
     */
    yieldUntilNextTick,
    /** a statement of the console has been executed */
    replStatementDone,
    /** only used inside of Thread (see Thread.throwAsSoonAsPossible), never returned */
    exceptionPending,
    terminated,
    terminatedWithException
}
