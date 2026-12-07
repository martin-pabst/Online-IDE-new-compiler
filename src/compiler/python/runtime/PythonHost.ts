import type { BlockingMode, FromEngine, ToEngine } from "./PythonProtocol";

export type SharedViews = {
    ctl: Int32Array;
    stdin: Uint8Array;
    breakpoints: Uint8Array;
    interrupt: Int32Array;
    request: Uint8Array;
    /** input events for pygame (see PygameEventQueue) */
    pygameEvents: Int32Array;
    /** gamepads and microphone for the library system (see SYS_... in PythonProtocol) */
    system: Int32Array;
}

export type HostStatus = "notStarted" | "loading" | "ready" | "failed";

/**
 * Main thread side of a python engine: PythonWorkerHost (engine runs in a web worker) or, in tests,
 * PythonInProcessHost. All IDE instances of a page share one engine (see PythonHosts).
 */
export interface PythonHost {

    readonly status: HostStatus;

    /** valid as soon as status == "ready" */
    readonly mode: BlockingMode;

    /** shared buffers in mode "sab" */
    readonly shared?: SharedViews;

    /** loads pyodide (if not done yet) */
    ensureReady(): Promise<void>;

    send(message: ToEngine): void;

    addListener(listener: (message: FromEngine) => void): void;
    removeListener(listener: (message: FromEngine) => void): void;

    /**
     * Resolves when the engine doesn't run a program any more
     */
    whenIdle(): Promise<void>;

    /** a run has been sent; host is busy until "done" for this run is received */
    setBusy(runId: number): void;

    /** the engine loads python packages (message "packageLoading"); a stop request takes effect afterwards */
    readonly loadingPackages: boolean;

    /**
     * Kills the engine (if it doesn't react to stop requests). The next run creates a new one.
     */
    terminate(): void;

    /** for tests: run synchronously */
    readonly runsSynchronously: boolean;

    /** error message if status == "failed" */
    readonly failureMessage?: string;

    readonly pythonVersion?: string;

    /**
     * Pixels of the user spritesheet the engine has got (see RunRequest.userSpritesheet), null: none, undefined:
     * not known (e.g. engine has been started anew).
     */
    sentUserSpritesheet?: Uint8Array | null;

    /**
     * Interpreter of the IDE instance whose program or console statement the engine has executed last (set by
     * PythonRuntime): the console's namespace and the project folder belong to it. undefined: none (yet), e.g.
     * after the engine has been terminated.
     */
    namespaceOwner?: object;
}
