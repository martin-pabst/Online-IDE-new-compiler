import type { Workspace } from "../../../client/workspace/Workspace";
import type { Error } from "../../common/Error";
import type { Executable } from "../../common/Executable";
import type { IMain } from "../../common/IMain";
import { DummyPrintManager } from "../../common/interpreter/IPrintManager";
import { Program } from "../../common/interpreter/Program";
import { SchedulerState } from "../../common/interpreter/SchedulerState";
import { ThreadState } from "../../common/interpreter/ThreadState";
import { CompilerFile } from "../../common/module/CompilerFile";
import type { Module } from "../../common/module/Module";
import { ProgrammingLanguageData } from "../../common/programminglanguage/ProgrammingLanguageData";
import { Repl } from "../../common/repl/Repl";
import type { ReplReturnValue } from "../../common/repl/ReplReturnValue";
import type { DebugInfoSource } from "../debugger/DebugInfoSource";
import type { PythonDebugger } from "../debugger/PythonDebugger";
import { PythonMessages } from "../language/PythonMessages";
import type { PythonCompiler } from "../PythonCompiler";
import { PythonModule } from "../PythonModule";
import type { PythonHost } from "../runtime/PythonHost";
import { PythonHosts } from "../runtime/PythonHosts";
import {
    DebugRequest, DebugRequestWithoutId, DebugResponse, DebugVariable, FromEngine, ProgramError, SIGINT
} from "../runtime/PythonProtocol";
import { DoneInfo, PythonRuntime } from "../runtime/PythonRuntime";
import { PythonConsoleValue, PythonReplValuePresenter } from "./PythonReplValuePresenter";

/**
 * A request for the console's namespace which takes longer is interrupted (e.g. an endless loop in a watch
 * expression), see #interruptSessionRequest
 */
const SESSION_REQUEST_TIMEOUT_MS = 3000;

type PendingSessionRequest = {
    resolve: (response: DebugResponse | undefined) => void,
    timer: any,
    interrupted: boolean
};

/**
 * Console (REPL) for python. Statements are executed by the python engine:
 * - while the program is paused: in the stack frame selected in the debugger view (request "execute", see
 *   ide_inspect.py),
 * - otherwise ("standalone") in the console's namespace (see ide_runner.py). After a program has run, this is the
 *   namespace of its main module (as in IDLE), so its variables can be inspected. The stop button discards it (init),
 *   as well as switching workspaces: the next statement starts with an empty namespace. Such a statement runs like a
 *   program in a thread of its own (output, input, speed, stop button, breakpoints in the project's files), see
 *   #executeStandalone. Afterwards the debugger view shows the variables of the console's namespace.
 *
 * If a statement ends with an expression whose value isn't None, the console shows this value; lists, dicts, objects
 * etc. can be expanded (see PythonReplValuePresenter).
 *
 * All IDE instances of a page share the engine and so its (only) console namespace: after a program or statement of
 * another IDE instance has run (PythonHost.namespaceOwner), the next statement starts with an empty namespace.
 */
export class PythonRepl extends Repl implements DebugInfoSource {

    /**
     * Incremented whenever the console's namespace is replaced (by a program run, init, ...): values shown in the
     * console belong to the namespace they were computed in.
     */
    #session: number = 0;
    /** the next console statement starts with an empty namespace */
    #newSessionRequested: boolean = true;
    /** workspace of the console's namespace: after switching workspaces the next statement starts a new one */
    #sessionWorkspace?: Workspace;

    /** program of the threads of console statements: its only step lets the statement's PythonRuntime run */
    #consoleProgram: Program;

    #sessionRequests: Map<number, PendingSessionRequest> = new Map();
    /** unique on the page: the consoles of all IDE instances get the responses of the shared engine */
    static #nextSessionRequestId: number = 1;
    #listeningTo?: PythonHost;
    #sessionListener = (message: FromEngine) => {
        if (message.type == "sessionResponse") this.#onSessionResponse(message.response);
    };

    constructor(main: IMain, private compiler: PythonCompiler) {
        super(main, ProgrammingLanguageData.Python.monacoLanguageSelector, new PythonReplValuePresenter());

        const consoleModule = new PythonModule(new CompilerFile("<console>"), compiler);
        this.#consoleProgram = new Program(consoleModule, undefined, "Python console");
        // there's no generated code to compile
        consoleModule.programsToCompileToFunctions.length = 0;
        this.#consoleProgram.addStep(consoleModule.step);
        this.#consoleProgram.isReplProgram = true;

        this.getInterpreter().eventManager.on("resetRuntime", () => {
            if (this.main.getRepl() != this) return;
            // a program starts: afterwards the console continues with its namespace (see ide_runner.py)
            this.#session++;
            this.#newSessionRequested = false;
            this.#sessionWorkspace = this.main.getCurrentWorkspace();
            this.state = "none";
        });

        compiler.eventManager.on("compilationFinishedWithNewExecutable", () => {
            // the program has been changed: the file list replaces the debugger view (as for java), but the
            // console's namespace stays
            if (this.state == "standalone" && !this.getInterpreter().isRunningOrPaused()) this.leaveStandaloneMode(false);
        });
    }

    /**
     * Called by the stop button after console statements: the next statement starts with an empty namespace.
     */
    init(executable: Executable | undefined): void {
        this.#newSessionRequested = true;
        this.#session++;
        this.leaveStandaloneMode(true);
    }

    /**
     * Statements are checked by python when they are executed. No errors: markers of the previous statement are
     * removed.
     */
    checkStatement(statement: string): Error[] {
        return [];
    }

    getCurrentModule(): Module | undefined {
        return undefined;
    }

    /**
     * Number of the console's namespace (changes whenever it is replaced)
     */
    getSession(): number {
        return this.#session;
    }

    async executeAsync(statement: string, withMaxSpeed: boolean): Promise<ReplReturnValue> {
        switch (this.getInterpreter().scheduler.state) {
            case SchedulerState.paused:
                return this.#executeInPausedProgram(statement);
            case SchedulerState.running:
                // the engine is busy
                return PythonRepl.#errorResult(PythonMessages.consoleWhileProgramRuns());
            default:
                return this.#executeStandalone(statement, withMaxSpeed);
        }
    }

    // ----------------- statements while the program is paused ----------------------------

    async #executeInPausedProgram(statement: string): Promise<ReplReturnValue> {
        const interpreter = this.getInterpreter();
        const runtime = interpreter.scheduler.getCurrentThread()?.externalRuntime;
        const snapshot = runtime instanceof PythonRuntime ? runtime.getPauseSnapshot() : undefined;
        if (!(runtime instanceof PythonRuntime) || !snapshot) {
            return PythonRepl.#errorResult(PythonMessages.consoleStatementNotExecuted());
        }

        // the stack frame selected in the debugger view (as for watch expressions)
        const frame = (<PythonDebugger | undefined>this.main.getDebugger())?.getSelectedFrame?.() ?? 0;
        const response = await runtime.requestDebugInfo({ kind: "execute", statement: statement, frame: frame });
        // the statement may have changed values
        interpreter.updateDebugger();

        if (!response) return PythonRepl.#errorResult(PythonMessages.consoleStatementNotExecuted());
        if (response.exception) {
            runtime.printConsoleError(response.exception);
            return PythonRepl.#errorResult(PythonRepl.#errorText(response.exception));
        }
        if (response.error) return PythonRepl.#errorResult(response.error);
        // children of the value can be requested as long as the program stays paused
        return PythonRepl.#result(response.variables?.[0], runtime, () => runtime.getPauseSnapshot() === snapshot);
    }

    // ----------------- statements while no program runs ------------------------------------

    /**
     * Executes the statement in a thread of its own (like the java console) whose PythonRuntime lets the engine
     * execute it (see ide_runner.py).
     */
    #executeStandalone(statement: string, withMaxSpeed: boolean): Promise<ReplReturnValue> {
        const interpreter = this.getInterpreter();
        const scheduler = interpreter.scheduler;
        const workspace = this.main.getCurrentWorkspace();
        const newSession = this.#newSessionRequested || workspace != this.#sessionWorkspace || !this.#ownsNamespace();

        const thread = scheduler.createThread("Python console");
        const runtime = this.compiler.createConsoleRuntime(thread, { statement: statement, newSession: newSession });
        if (!runtime) {
            scheduler.removeThread(thread);
            return Promise.resolve(undefined);
        }

        if (newSession) {
            this.#session++;
            this.#newSessionRequested = false;
            this.#sessionWorkspace = workspace;
            // values of the previous namespace can't be expanded any more
            this.main.getBottomDiv()?.console?.detachValues();
        }
        const session = this.#session;

        // only the statement's thread runs (the interpreter keeps the main thread of the next program run ready)
        scheduler.saveAllThreadsBut(thread);
        thread.maxStepsPerSecond = withMaxSpeed || interpreter.isMaxSpeed ? undefined : interpreter.stepsPerSecondGoal;
        thread.pushProgram(this.#consoleProgram);
        thread.startREPLProgram();
        thread.state = ThreadState.running;

        const oldState = scheduler.state;
        // while the statement runs, the stop button stops it (in state "standalone" it would discard the namespace)
        this.state = "none";

        return new Promise<ReplReturnValue>(resolve => {
            let resolved = false;
            const finish = (done: DoneInfo) => {
                if (resolved) return;
                resolved = true;
                resolve(this.#standaloneResult(done, session));
            };

            // the statement has ended (PythonRuntime calls thread.returnFromREPLProgram), the interpreter returns to
            // its previous state
            const afterStatement = () => {
                this.state = "standalone";
                const printManager = interpreter.printManager;
                // no message "execution time ..."
                interpreter.printManager = new DummyPrintManager();
                interpreter.setState(oldState);
                interpreter.printManager = printManager;
                scheduler.retrieveThreads();
                // the debugger view shows the variables of the console's namespace
                interpreter.updateDebugger();
                runtime.whenDone().then(finish);
            };
            scheduler.callbackAfterReplProgramFinished = afterStatement;

            runtime.whenDone().then((done) => {
                // stop button: the interpreter has stopped and terminated the statement's thread
                if (thread.state != ThreadState.terminated) return;
                if (scheduler.callbackAfterReplProgramFinished == afterStatement) {
                    scheduler.callbackAfterReplProgramFinished = undefined;
                }
                finish(done);
            });

            interpreter.setState(SchedulerState.running);
        });
    }

    #standaloneResult(done: DoneInfo, session: number): ReplReturnValue {
        switch (done.status) {
            case "error":
                // if the error occurred in a file of the project, the runtime has printed its traceback
                return PythonRepl.#errorResult(done.error ? PythonRepl.#errorText(done.error) : PythonMessages.error());
            case "stopped":
                return PythonRepl.#errorResult(PythonMessages.consoleStatementStopped());
            default:
                // children of the value can be requested as long as the namespace stays
                return PythonRepl.#result(done.value, this, () => this.#session == session && this.#ownsNamespace());
        }
    }

    /**
     * false: the engine's console namespace belongs to another IDE instance of the page (or to none)
     */
    #ownsNamespace(): boolean {
        return PythonHosts.getHost()?.namespaceOwner === this.getInterpreter();
    }

    // ----------------- results ------------------------------------------------------------

    static #result(variable: DebugVariable | null | undefined, source: DebugInfoSource, isValid: () => boolean): ReplReturnValue {
        if (!variable) return { value: undefined, text: undefined, type: undefined };
        return { value: new PythonConsoleValue(variable, source, isValid), text: variable.value, type: undefined };
    }

    static #errorResult(message: string): ReplReturnValue {
        const error: Error = {
            id: "python", level: "error", message: message,
            range: { startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 1 }
        };
        return { value: undefined, text: message, type: undefined, errors: [error] };
    }

    static #errorText(error: ProgramError): string {
        return error.message ? `${error.type}: ${error.message}` : error.type;
    }

    // ----------------- requests for the console's namespace --------------------------------

    /**
     * Values of the console's namespace (DebugInfoSource): children of values shown in the console and, after
     * console statements, the debugger view (variables, watch expressions, changing values). The engine answers
     * only while no program (or console statement) runs. Not answered if the namespace belongs to another IDE
     * instance: its program may run (the request would wait for its end, and the timeout would stop it).
     */
    requestDebugInfo(request: DebugRequestWithoutId): Promise<DebugResponse | undefined> {
        const host = PythonHosts.getHost();
        if (!host || host.status != "ready" || this.getInterpreter().isRunningOrPaused() || !this.#ownsNamespace()) {
            return Promise.resolve(undefined);
        }
        if (this.#listeningTo != host) {
            this.#listeningTo?.removeListener(this.#sessionListener);
            host.addListener(this.#sessionListener);
            this.#listeningTo = host;
        }

        const id = PythonRepl.#nextSessionRequestId++;
        return new Promise(resolve => {
            // registered before the request is sent: a host running in process answers at once
            this.#sessionRequests.set(id, {
                resolve: resolve, interrupted: false,
                timer: setTimeout(() => this.#interruptSessionRequest(host, id), SESSION_REQUEST_TIMEOUT_MS)
            });
            host.send({ type: "sessionRequest", request: { ...request, id: id } as DebugRequest });
        });
    }

    #onSessionResponse(response: DebugResponse) {
        const pending = this.#sessionRequests.get(response.id);
        if (!pending) return;
        this.#sessionRequests.delete(response.id);
        clearTimeout(pending.timer);
        pending.resolve(response);
    }

    /**
     * The request takes too long: in mode "sab" it's interrupted (KeyboardInterrupt, the engine answers with an
     * error). Otherwise, or if that doesn't help, the engine is terminated and loses the console's namespace.
     */
    #interruptSessionRequest(host: PythonHost, id: number) {
        const pending = this.#sessionRequests.get(id);
        if (!pending) return;
        if (host.mode == "sab" && host.shared && !pending.interrupted) {
            pending.interrupted = true;
            Atomics.compareExchange(host.shared.interrupt, 0, 0, SIGINT);
            pending.timer = setTimeout(() => this.#interruptSessionRequest(host, id), SESSION_REQUEST_TIMEOUT_MS);
            return;
        }

        if (!this.#ownsNamespace()) {
            // another IDE instance runs a program meanwhile (after the request): terminating the engine would end it,
            // its stop button does if the engine doesn't react
            this.#sessionRequests.delete(id);
            pending.resolve(undefined);
            return;
        }
        host.terminate();
        const requests = Array.from(this.#sessionRequests.values());
        this.#sessionRequests.clear();
        for (const request of requests) {
            clearTimeout(request.timer);
            request.resolve(undefined);
        }
        this.#newSessionRequested = true;
        this.#session++;
        this.main.getBottomDiv()?.console?.detachValues();
    }

}
