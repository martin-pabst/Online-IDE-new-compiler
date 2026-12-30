import { createWorkerCrossOriginSafe } from "../../../tools/WorkerTools";
import { JsonRpcConnection } from "./JsonRpcConnection";
import { getPythonLibraryStubFiles, SYSTEM_STUB_PATH } from "./PythonLibraryStubs";
import { getSystemStub, setOwnSoundsOfSystemStub } from "./SystemStub";
import { BUILTINS_STUB_PATH, getBuiltinsStub } from "./BuiltinsStub";
import type { LspDiagnostic } from "./LspTypes";

// browser build of basedpyright: one self-contained (classic) worker script, ~18 MB including typeshed.
// It's only loaded when a python workspace is opened.
import pyrightWorkerUrl from "browser-basedpyright/dist/pyright.worker.js?url";

export type DiagnosticsListener = (diagnostics: LspDiagnostic[]) => void;

/**
 * Settings sent to basedpyright (it requests them via workspace/configuration)
 */
const ANALYSIS_SETTINGS = {
    typeCheckingMode: "standard",
    diagnosticMode: "openFilesOnly",
    // suggestions of symbols from all modules of the standard library (lib2to3, ...) only confuse students
    autoImportCompletions: false,
    autoSearchPaths: false,
    useLibraryCodeForTypes: true,
    inlayHints: {
        variableTypes: false,
        callArgumentNames: false,
        functionReturnTypes: false,
        genericTypes: false
    },
    diagnosticSeverityOverrides: {
        // libraries are provided as stubs only (see PythonLibraryStubs)
        reportMissingModuleSource: "none",
        // a script in a school IDE often uses names like "input" or "list" as variable names
        reportShadowedImports: "none",
        // "from pygame.locals import *" is the way pygame's documentation recommends
        reportWildcardImportFromLibrary: "none"
    }
};

/**
 * Language server for python (browser-basedpyright running in a web worker). There's one instance per page,
 * IDE instances (PythonCompiler) open their files under different folders (see PythonDocuments).
 */
export class PythonLanguageServer {

    static #instance?: PythonLanguageServer;

    #worker?: Worker;
    #backgroundWorkers: Worker[] = [];
    #connection: JsonRpcConnection;
    #ready: Promise<void>;
    #isReady: boolean = false;
    #diagnosticsListeners: Map<string, DiagnosticsListener> = new Map();

    /** 0: the document hasn't been opened, see #updateSystemStub */
    #systemStubVersion: number = 0;

    serverCapabilities: any = {};

    static getInstance(): PythonLanguageServer {
        if (!PythonLanguageServer.#instance) {
            PythonLanguageServer.#instance = new PythonLanguageServer();
        }
        return PythonLanguageServer.#instance;
    }

    /**
     * Instance if it has already been started (providers shouldn't start the server)
     */
    static getInstanceIfStarted(): PythonLanguageServer | undefined {
        return PythonLanguageServer.#instance;
    }

    private constructor() {
        this.#connection = new JsonRpcConnection((message) => this.#worker?.postMessage(message),
            (message) => this.#onOtherMessage(message));
        this.#registerHandlers();
        this.#ready = this.#start();
    }

    get isReady(): boolean {
        return this.#isReady;
    }

    whenReady(): Promise<void> {
        return this.#ready;
    }

    async #start(): Promise<void> {
        const worker = createWorkerCrossOriginSafe(pyrightWorkerUrl, { name: "python-language-server" });
        this.#worker = worker;
        worker.onmessage = (event) => this.#connection.handleMessage(event.data);
        worker.onerror = (event) => console.error("Python language server: " + event.message);
        worker.postMessage({ type: "browser/boot", mode: "foreground" });

        const result = await this.#connection.request("initialize", {
            processId: null,
            rootUri: "file:///",
            workspaceFolders: [{ uri: "file:///", name: "online-ide" }],
            capabilities: {
                textDocument: {
                    synchronization: { dynamicRegistration: false, didSave: false, willSave: false, willSaveWaitUntil: false },
                    completion: {
                        completionItem: {
                            snippetSupport: true,
                            documentationFormat: ["markdown", "plaintext"],
                            resolveSupport: { properties: ["documentation", "detail"] },
                            tagSupport: { valueSet: [1] }
                        },
                        contextSupport: true
                    },
                    hover: { contentFormat: ["markdown", "plaintext"] },
                    signatureHelp: {
                        signatureInformation: {
                            documentationFormat: ["markdown", "plaintext"],
                            parameterInformation: { labelOffsetSupport: true },
                            activeParameterSupport: true
                        },
                        contextSupport: true
                    },
                    definition: { linkSupport: false },
                    references: {},
                    documentHighlight: {},
                    rename: { prepareSupport: true },
                    publishDiagnostics: { relatedInformation: false, tagSupport: { valueSet: [1, 2] } }
                },
                workspace: {
                    configuration: true,
                    workspaceFolders: true,
                    didChangeConfiguration: { dynamicRegistration: false }
                }
            },
            initializationOptions: {
                files: { ...getPythonLibraryStubFiles(), [BUILTINS_STUB_PATH]: getBuiltinsStub() }
            }
        });

        this.serverCapabilities = result?.capabilities ?? {};
        this.#connection.notify("initialized", {});
        this.#connection.notify("workspace/didChangeConfiguration", { settings: {} });
        this.#isReady = true;
    }

    #registerHandlers() {
        const c = this.#connection;
        c.onRequest("workspace/configuration", (params: { items: { section?: string }[] }) => {
            return params.items.map(item => this.#getSettings(item.section));
        });
        c.onRequest("workspace/workspaceFolders", () => [{ uri: "file:///", name: "online-ide" }]);
        c.onRequest("client/registerCapability", () => null);
        c.onRequest("client/unregisterCapability", () => null);
        c.onRequest("window/workDoneProgress/create", () => null);
        c.onRequest("window/showMessageRequest", () => null);
        c.onNotification("textDocument/publishDiagnostics", (params: { uri: string, diagnostics: LspDiagnostic[] }) => {
            this.#diagnosticsListeners.get(params.uri)?.(params.diagnostics);
        });
        c.onNotification("window/logMessage", () => { });
        c.onNotification("window/showMessage", (params) => console.log("Python language server: " + params?.message));
        c.onNotification("$/progress", () => { });
        c.onNotification("telemetry/event", () => { });
    }

    #getSettings(section: string | undefined): any {
        switch (section) {
            case "python":
                return { analysis: ANALYSIS_SETTINGS };
            case "python.analysis":
            case "basedpyright.analysis":
                return ANALYSIS_SETTINGS;
            case "basedpyright":
                return { analysis: ANALYSIS_SETTINGS, disableOrganizeImports: true };
            default:
                return null;
        }
    }

    /**
     * Pyright starts its background analysis in further web workers, which have to be created by the page.
     */
    #onOtherMessage(message: any) {
        if (message?.type == "browser/newWorker") {
            const worker = createWorkerCrossOriginSafe(pyrightWorkerUrl, { name: "python-language-server-background" });
            this.#backgroundWorkers.push(worker);
            worker.postMessage({ type: "browser/boot", mode: "background", initialData: message.initialData, port: message.port }, [message.port]);
        }
    }

    // ----------------- documents ----------------------------------------------------

    /**
     * The server's import resolution only sees files of its virtual file system, so each document is created
     * there, too (empty, its content is the one of the open document).
     */
    openDocument(uri: string, text: string, version: number, listener: DiagnosticsListener) {
        this.#diagnosticsListeners.set(uri, listener);
        this.#ready.then(() => {
            this.#connection.notify("pyright/createFile", { uri: uri });
            this.#connection.notify("textDocument/didOpen", { textDocument: { uri: uri, languageId: "python", version: version, text: text } });
        });
    }

    changeDocument(uri: string, text: string, version: number) {
        this.#ready.then(() => {
            this.#connection.notify("textDocument/didChange", { textDocument: { uri: uri, version: version }, contentChanges: [{ text: text }] });
        });
    }

    closeDocument(uri: string) {
        this.#diagnosticsListeners.delete(uri);
        this.#ready.then(() => {
            this.#connection.notify("textDocument/didClose", { textDocument: { uri: uri } });
            this.#connection.notify("pyright/deleteFile", { uri: uri });
        });
    }

    /**
     * Own sounds of the workspace: they are constants of class Sound in the stub of module system. The server only gets
     * the contents of its files when it starts, afterwards it can be changed by opening the file as document.
     * @param ide identifies the IDE instance
     */
    static setOwnSounds(ide: object, names: string[]) {
        const server = PythonLanguageServer.#instance;
        if (setOwnSoundsOfSystemStub(ide, names) && server) server.#updateSystemStub();
    }

    async #updateSystemStub() {
        await this.#ready;
        const uri = "file://" + SYSTEM_STUB_PATH, text = getSystemStub();
        if (this.#systemStubVersion++ == 0) {
            this.#connection.notify("textDocument/didOpen", { textDocument: { uri: uri, languageId: "python", version: 1, text: text } });
        } else {
            this.#connection.notify("textDocument/didChange", {
                textDocument: { uri: uri, version: this.#systemStubVersion }, contentChanges: [{ text: text }]
            });
        }
    }

    // ----------------- requests --------------------------------------------------------

    async request<T = any>(method: string, params: any): Promise<T | undefined> {
        await this.#ready;
        try {
            return await this.#connection.request<T>(method, params);
        } catch (error) {
            console.log(`Python language server: ${method} failed`, error);
            return undefined;
        }
    }
}
