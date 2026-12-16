import type { Executable } from "../Executable";

/**
 * What the runtime library of a programming language contributes to the interpreter, e.g. actors whose act method is
 * called periodically (see JavaRuntime). Executable.getLanguageRuntime returns it.
 */
export interface LanguageRuntime {

    /**
     * Called periodically while a program runs, before its steps are executed.
     * @param intervalMs time until the next call
     */
    onTick?(intervalMs: number): void;

    /**
     * true: the program isn't over although it has no threads at the moment, e.g. because a timer will start one.
     */
    keepsProgramRunning?(): boolean;

    /**
     * A program or a test is going to be prepared: the state of the last run isn't needed any more.
     */
    beforeProgramInitialized?(): void;

    /**
     * A program has been prepared and is about to start.
     */
    onProgramInitialized?(executable: Executable): void;

    /**
     * A program has ended. All keyboard listeners have been removed.
     */
    onProgramStopped?(): void;

}
