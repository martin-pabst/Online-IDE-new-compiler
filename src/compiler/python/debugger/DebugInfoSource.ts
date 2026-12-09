import type { DebugRequestWithoutId, DebugResponse } from "../runtime/PythonProtocol";

/**
 * Answers requests for variables and values (see ide_inspect.py) of the debugger view (PythonDebugger) and the
 * console (PythonReplValuePresenter): the paused program (PythonRuntime) or, while no program runs, the console's
 * namespace (PythonRepl).
 */
export interface DebugInfoSource {

    /**
     * Resolves with undefined if the request can't be answered (any more), e.g. because the paused program has
     * continued meanwhile.
     */
    requestDebugInfo(request: DebugRequestWithoutId): Promise<DebugResponse | undefined>;

}
