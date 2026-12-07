import type { HostStatus, PythonHost, SharedViews } from "./PythonHost";
import { BlockingMode, createSharedBuffers, EngineConfig, FromEngine, GRAPHICS2D_FONTS, SharedBuffers, ToEngine } from "./PythonProtocol";
import { createWorkerCrossOriginSafe } from "../../../tools/WorkerTools";
import { SoundTools } from "../../../tools/SoundTools";

// vite: the python worker is bundled separately, we only need its url
import pythonWorkerUrl from "./worker/PythonWorker?worker&url";
// pyodide's runtime files. They have to lie in the same folder (indexURL), so the build keeps their names
// (see output.assetFileNames in vite.config*.ts).
import pyodideAsmMjsUrl from "pyodide/pyodide.asm.mjs?url";
import "pyodide/pyodide.asm.wasm?url";
import "pyodide/python_stdlib.zip?url";
import "pyodide/pyodide-lock.json?url";
// the IDE's spritesheet (see spritelibrary.py), the same files as for java's SpriteLibrary
import spritesheetPngUrl from '/assets/graphics/spritesheet.png';
import spritesheetJsonUrl from '/assets/graphics/spritesheet.json.txt';

/**
 * Python packages (numpy, matplotlib, ...) aren't part of the pyodide npm package. They lie in ../pyodide-packages
 * (downloaded by src/development/DownloadPyodidePackages.js) and are loaded when a program needs them. The build
 * copies them unchanged (same folder as pyodide's runtime files, original names, never inlined as data url).
 */
const pyodidePackageUrls: string[] = Object.values(import.meta.glob<string>("../pyodide-packages/*.{whl,zip}",
    { query: "?url&no-inline", import: "default", eager: true }));

/** font files of graphics2d (see GRAPHICS2D_FONTS) */
const fontUrls: Record<string, string> = import.meta.glob<string>(
    ["/assets/fonts/roboto-v20-latin-{regular,700,italic,700italic}.ttf", "/assets/fonts/RobotoMono-{Regular,Bold,Italic,BoldItalic}.ttf"],
    { query: "?url&no-inline", import: "default", eager: true });

function graphics2dFontUrls(): Record<string, string> {
    const urls: Record<string, string> = {};
    for (const [name, file] of Object.entries(GRAPHICS2D_FONTS)) {
        const url = fontUrls["/assets/fonts/" + file];
        if (url) urls[name] = new URL(url, document.baseURI).href;
    }
    return urls;
}

/**
 * Main thread side of the python web worker. All IDE instances (IMain) of a page share one worker (see PythonHosts),
 * created when the first python program starts or when a python workspace is opened. The worker is reused for all
 * runs.
 */
export class PythonWorkerHost implements PythonHost {

    #worker?: Worker;
    #status: HostStatus = "notStarted";
    #readyPromise?: Promise<void>;
    #listeners: Set<(message: FromEngine) => void> = new Set();
    #busyRunId?: number;
    #idleWaiters: (() => void)[] = [];

    mode: BlockingMode = "basic";
    shared?: SharedViews;
    #buffers?: SharedBuffers;
    failureMessage?: string;
    pythonVersion?: string;
    sentUserSpritesheet?: Uint8Array | null;
    namespaceOwner?: object;
    loadingPackages: boolean = false;

    readonly runsSynchronously = false;

    get status() { return this.#status; }

    ensureReady(): Promise<void> {
        if (this.#readyPromise) return this.#readyPromise;

        this.#status = "loading";
        this.#readyPromise = new Promise<void>((resolve, reject) => {
            let worker: Worker;
            try {
                worker = createWorkerCrossOriginSafe(pythonWorkerUrl, { type: "module", name: "python" });
            } catch (err) {
                this.#fail(String(err));
                reject(err);
                return;
            }
            this.#worker = worker;
            this.sentUserSpritesheet = undefined;

            // SharedArrayBuffer (and Atomics.wait in the worker) are only available on cross-origin isolated pages
            let useSharedBuffers = typeof SharedArrayBuffer !== "undefined" && globalThis.crossOriginIsolated === true;
            this.#buffers = useSharedBuffers ? createSharedBuffers() : undefined;
            this.shared = this.#buffers ? {
                ctl: new Int32Array(this.#buffers.control),
                stdin: new Uint8Array(this.#buffers.stdin),
                breakpoints: new Uint8Array(this.#buffers.breakpoints),
                interrupt: new Int32Array(this.#buffers.interrupt),
                request: new Uint8Array(this.#buffers.request),
                pygameEvents: new Int32Array(this.#buffers.pygameEvents),
                system: new Int32Array(this.#buffers.system)
            } : undefined;

            worker.onmessage = (event: MessageEvent<FromEngine>) => {
                const message = event.data;
                switch (message.type) {
                    case "ready":
                        this.mode = message.mode;
                        this.pythonVersion = message.pythonVersion;
                        this.#status = "ready";
                        console.log(`Python ${message.pythonVersion} loaded in ${message.loadMs} ms, blocking mode: ${message.mode}`);
                        resolve();
                        return;
                    case "initFailed":
                        this.#fail(message.error);
                        reject(new Error(message.error));
                        return;
                    case "done":
                        if (message.runId == this.#busyRunId) this.#setIdle();
                        break;
                    case "packageLoading":
                        this.loadingPackages = message.loading;
                        break;
                }
                for (const listener of Array.from(this.#listeners)) listener(message);
            };

            worker.onerror = (event) => {
                const text = event.message || "Python worker couldn't be loaded.";
                if (this.#status == "loading") {
                    this.#fail(text);
                    reject(new Error(text));
                } else {
                    console.error(text);
                }
            };

            const folderOf = (url: string) => new URL("./", new URL(url, document.baseURI)).href;
            const indexURL = folderOf(pyodideAsmMjsUrl);
            const config: EngineConfig = {
                indexURL: indexURL,
                packageBaseUrl: pyodidePackageUrls.length > 0 ? folderOf(pyodidePackageUrls[0]) : indexURL,
                mode: useSharedBuffers ? "sab" : "jspi",
                buffers: this.#buffers,
                systemSpritesheet: {
                    png: new URL(spritesheetPngUrl, document.baseURI).href,
                    json: new URL(spritesheetJsonUrl, document.baseURI).href
                },
                fonts: graphics2dFontUrls(),
                sounds: SoundTools.sounds.map(sound => sound.name)
            };
            worker.postMessage({ type: "init", config: config } satisfies ToEngine);
        });

        return this.#readyPromise;
    }

    #fail(message: string) {
        this.#status = "failed";
        this.failureMessage = message;
        console.error("Python worker: " + message);
        this.#worker?.terminate();
        this.#worker = undefined;
        // next attempt starts from scratch
        this.#readyPromise = undefined;
        this.namespaceOwner = undefined;
        this.loadingPackages = false;
        this.#setIdle();
    }

    send(message: ToEngine): void {
        this.#worker?.postMessage(message);
    }

    addListener(listener: (message: FromEngine) => void): void {
        this.#listeners.add(listener);
    }

    removeListener(listener: (message: FromEngine) => void): void {
        this.#listeners.delete(listener);
    }

    setBusy(runId: number): void {
        this.#busyRunId = runId;
    }

    #setIdle() {
        this.#busyRunId = undefined;
        const waiters = this.#idleWaiters;
        this.#idleWaiters = [];
        waiters.forEach(w => w());
    }

    whenIdle(): Promise<void> {
        if (this.#busyRunId === undefined) return Promise.resolve();
        return new Promise(resolve => this.#idleWaiters.push(resolve));
    }

    terminate(): void {
        this.#worker?.terminate();
        this.#worker = undefined;
        this.#readyPromise = undefined;
        this.#status = "notStarted";
        this.shared = undefined;
        this.#buffers = undefined;
        this.namespaceOwner = undefined;
        this.loadingPackages = false;
        this.#setIdle();
    }
}
