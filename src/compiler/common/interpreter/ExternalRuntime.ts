import type { ProgramPointerPositionInfo } from "../monacoproviders/ProgramPointerManager";

/**
 * A runtime that executes a program outside of the interpreter's own steps, e.g. a Python program
 * running in a web worker. The thread that drives such a program carries it in Thread.externalRuntime.
 *
 * The interpreter can't single-step such a program itself, so it delegates pausing, single stepping and the
 * position of the program pointer to the runtime. Whenever the program has stopped at a statement (after a
 * pause request, a step or at a breakpoint) the runtime calls Interpreter.pauseAtExternalRuntimePosition().
 */
export interface ExternalRuntime {

    /**
     * Position of the statement the program executes next (for the program pointer), undefined if unknown
     * (e.g. while the program runs at full speed).
     */
    getCurrentPosition(): ProgramPointerPositionInfo | undefined;

    /**
     * Pause button pressed while the program runs.
     */
    requestPause(): void;

    /**
     * Step buttons pressed while the program is paused.
     */
    step(kind: "into" | "over" | "out"): void;

    /**
     * Program is started by "step into" or "step over": stop before its first statement.
     */
    pauseAtFirstStatement(): void;

    /**
     * Number of statements executed since program start (for the execution time message), undefined if unknown.
     */
    getExecutedStatementCount?(): number | undefined;

}
