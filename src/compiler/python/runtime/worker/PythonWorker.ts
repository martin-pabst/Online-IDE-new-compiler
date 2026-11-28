/// <reference lib="webworker" />

/**
 * Web worker that runs python programs (see PythonWorkerHost on the main thread side).
 */
import { loadPyodide } from "pyodide";
import { PythonEngine } from "../PythonEngine";
import type { EngineConfig, FromEngine, ToEngine } from "../PythonProtocol";

declare const self: DedicatedWorkerGlobalScope;

let engine: PythonEngine | undefined;

// runs are executed one after the other
let lastRun: Promise<void> = Promise.resolve();

const post = (message: FromEngine, transfer: Transferable[] = []) => self.postMessage(message, transfer);

async function init(config: EngineConfig): Promise<void> {
    const started = performance.now();
    try {
        const pyodide = await loadPyodide({
            indexURL: config.indexURL,
            packageBaseUrl: config.packageBaseUrl
        });
        engine = await PythonEngine.create(pyodide, config.buffers, post, config.mode != "basic");
        post({
            type: "ready",
            pythonVersion: engine.getPythonVersion(),
            loadMs: Math.round(performance.now() - started),
            mode: engine.mode
        });
    } catch (err) {
        post({ type: "initFailed", error: String((err as Error)?.stack ?? err) });
    }
}

self.onmessage = (event: MessageEvent<ToEngine>) => {
    const message = event.data;
    switch (message.type) {
        case "init":
            init(message.config);
            break;
        case "run":
            lastRun = lastRun.then(() => engine!.run(message.request)).catch((err) => {
                post({ type: "fatal", runId: message.request.runId, error: String((err as Error)?.stack ?? err) });
                post({ type: "done", runId: message.request.runId, status: "error", error: null, statementCount: null });
            });
            break;
        default:
            engine?.handleMessage(message);
    }
};
