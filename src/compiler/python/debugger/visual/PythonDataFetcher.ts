import type { DataFetcher, FetchRequest, FetchResult } from "../../../common/debugger/visual/DataFetcher";
import { VDM } from "../../../common/debugger/visual/VisualDebuggerMessages";
import type { IMain } from "../../../common/IMain";
// only type imports: PythonRepl imports Program (see PythonDebugger)
import type { PythonRepl } from "../../repl/PythonRepl";
import { PythonRuntime } from "../../runtime/PythonRuntime";
import type { DebugInfoSource } from "../DebugInfoSource";
import type { PythonDebugger } from "../PythonDebugger";

/**
 * DataFetcher for python programs (see DataFetcher.ts): one request "visualize" per fetch, answered by ide_visual.py
 * in the paused program (in the frame selected in the debugger view's call stack) or - after console statements while
 * no program runs - in the console's namespace. While the program runs there's nothing to fetch.
 */
export class PythonDataFetcher implements DataFetcher {

    /** the next request lets the engine forget the stored values */
    #reset: boolean = true;

    constructor(private main: IMain) {
    }

    releaseReferences(): void {
        this.#reset = true;
    }

    async fetch(request: FetchRequest): Promise<FetchResult | undefined> {
        let source: DebugInfoSource | undefined;
        let frame = 0;
        const runtime = this.main.getInterpreter()?.scheduler?.getCurrentThread()?.externalRuntime;
        if (runtime instanceof PythonRuntime && runtime.getPauseSnapshot()) {
            source = runtime;
            frame = (<PythonDebugger | undefined>this.main.getDebugger())?.getSelectedFrame?.() ?? 0;
        } else {
            const repl = <PythonRepl | undefined>this.main.getRepl();
            if (repl?.state == "standalone" && typeof repl.requestDebugInfo == "function") source = repl;
        }
        if (!source) return undefined;

        // empty expressions aren't sent
        const roots = request.roots.filter(root => root.expression.trim() != "");
        const reset = this.#reset;
        this.#reset = false;
        const response = await source.requestDebugInfo({
            kind: "visualize", frame: frame, roots: roots, maxDepth: request.maxDepth ?? null,
            maxObjects: request.maxObjects, reset: reset
        });
        if (!response?.visual) {
            if (reset) this.#reset = true;
            return undefined;
        }
        const result = response.visual;
        for (const root of request.roots) {
            if (root.expression.trim() == "") result.roots[root.key] = { error: VDM.emptyExpression(), stale: false };
        }
        return result;
    }

}
