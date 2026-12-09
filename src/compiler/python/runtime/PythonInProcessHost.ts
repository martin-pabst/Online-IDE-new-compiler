import type { PyodideAPI } from "pyodide";
import type { HostStatus, PythonHost } from "./PythonHost";
import { EngineResources, PythonEngine } from "./PythonEngine";
import type { FromEngine, ToEngine } from "./PythonProtocol";

/**
 * Runs python programs synchronously on the current thread (mode "basic": no pausing, no breakpoints).
 * Used by tests, which can't start web workers.
 */
export class PythonInProcessHost implements PythonHost {

    #status: HostStatus = "notStarted";
    #readyPromise?: Promise<void>;
    #listeners: Set<(message: FromEngine) => void> = new Set();

    engine?: PythonEngine;
    readonly mode = "basic";
    readonly runsSynchronously = true;
    // runs (and their packages, see PythonEngine.loadImportedPackages) are executed synchronously
    readonly loadingPackages = false;
    pythonVersion?: string;
    failureMessage?: string;
    sentUserSpritesheet?: Uint8Array | null;
    namespaceOwner?: object;

    get status() { return this.#status; }

    constructor(private loadPyodide: () => Promise<PyodideAPI>, private resources?: EngineResources) {
    }

    ensureReady(): Promise<void> {
        if (!this.#readyPromise) {
            this.#status = "loading";
            this.#readyPromise = (async () => {
                const pyodide = await this.loadPyodide();
                this.engine = await PythonEngine.create(pyodide, undefined, (message) => this.#dispatch(message), false, this.resources);
                this.pythonVersion = this.engine.getPythonVersion();
                this.#status = "ready";
            })();
        }
        return this.#readyPromise;
    }

    #dispatch(message: FromEngine) {
        for (const listener of Array.from(this.#listeners)) listener(message);
    }

    send(message: ToEngine): void {
        if (message.type == "run") {
            this.engine!.runSynchronously(message.request);
        } else {
            this.engine?.handleMessage(message);
        }
    }

    addListener(listener: (message: FromEngine) => void): void {
        this.#listeners.add(listener);
    }

    removeListener(listener: (message: FromEngine) => void): void {
        this.#listeners.delete(listener);
    }

    whenIdle(): Promise<void> {
        return Promise.resolve();
    }

    setBusy(runId: number): void {
    }

    terminate(): void {
    }
}
