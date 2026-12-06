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

/**
 * Python programs read files of the IDE (e.g. its spritesheet) while they run: synchronous requests are allowed in
 * web workers.
 */
function readBinarySynchronously(url: string): Uint8Array {
    const request = new XMLHttpRequest();
    request.open("GET", url, false);
    request.responseType = "arraybuffer";
    request.send();
    if (request.status < 200 || request.status >= 300) {
        throw new Error(`${url}: ${request.status} ${request.statusText}`);
    }
    return new Uint8Array(request.response);
}

async function init(config: EngineConfig): Promise<void> {
    const started = performance.now();
    try {
        const pyodide = await loadPyodide({
            indexURL: config.indexURL,
            packageBaseUrl: config.packageBaseUrl
        });
        engine = await PythonEngine.create(pyodide, config.buffers, post, config.mode != "basic", {
            systemSpritesheet: config.systemSpritesheet,
            fonts: config.fonts,
            sounds: config.sounds,
            readBinary: readBinarySynchronously
        });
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
        case "sessionRequest":
            // the console's namespace may only be inspected while no program runs
            lastRun = lastRun.then(() => engine!.handleSessionRequest(message.request)).catch((err) => {
                post({ type: "sessionResponse", response: { id: message.request.id, error: String((err as Error)?.message ?? err) } });
            });
            break;
        default:
            engine?.handleMessage(message);
    }
};
