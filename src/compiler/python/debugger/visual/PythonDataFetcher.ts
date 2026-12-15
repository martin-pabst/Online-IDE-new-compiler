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

    /** the next request lets the engine forget the stored values (except those of #keep) */
    #reset: boolean = true;
    #keep: string[] | undefined;

    constructor(private main: IMain) {
    }

    releaseReferences(keep?: string[]): void {
        // several releases before the next request: only keys that all of them keep are kept
        this.#keep = this.#reset ? this.#keep?.filter(key => keep?.includes(key)) : keep?.slice();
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
        const roots = request.roots.filter(root => root.expression.trim() != "")
            .map(root => ({
                key: root.key, expression: root.expression, lock: root.lock === true, identityOnly: root.identityOnly === true,
                programValue: root.programValue === true
            }));
        const reset = this.#reset;
        const keep = this.#keep ?? [];
        this.#reset = false;
        this.#keep = undefined;
        const response = await source.requestDebugInfo({
            kind: "visualize", frame: frame, roots: roots, maxDepth: request.maxDepth ?? null,
            maxObjects: request.maxObjects, reset: reset, keep: keep
        });
        if (!response?.visual) {
            if (reset) {
                this.#reset = true;
                this.#keep = keep;
            }
            return undefined;
        }
        const result = response.visual;
        for (const root of request.roots) {
            if (root.expression.trim() == "") result.roots[root.key] = { error: VDM.emptyExpression(), stale: false };
            // the engine has no value passed by the program for this root (see ide_visual.PROGRAM_VALUES)
            if (root.programValue && !result.roots[root.key]?.value) result.roots[root.key] = { error: VDM.programValueMissing(), stale: false };
        }
        return result;
    }

}
