import type { IMain } from "../IMain";
import type { Error } from "../Error";
import type { Executable } from "../Executable";
import type { Interpreter } from "../interpreter/Interpreter";
import type { Module } from "../module/Module";
import type { ReplReturnValue } from "./ReplReturnValue";
import type { ReplValuePresenter } from "./ReplValuePresenter";

/**
 * "standalone": the REPL executes statements while no program is running or paused. The interpreter
 * is in state running then, and its stop button resets the REPL (init).
 */
export type ReplState = "standalone" | "none";

/**
 * Language-agnostic part of a REPL. The console (MyConsole), the evaluation of selected text in the
 * editor and the interpreter only use this interface; each programming language that offers a console
 * registers a subclass (ProgrammingLanguage.registerRepl).
 */
export abstract class Repl {

    state: ReplState = "none";

    /**
     * @param monacoLanguageId language of the console's editor model (and of the statements shown in the console)
     * @param valuePresenter shows the values of console entries
     */
    constructor(protected main: IMain, readonly monacoLanguageId: string, readonly valuePresenter: ReplValuePresenter) {
    }

    /**
     * Discards the state of the REPL (e.g. variables declared in the console) and prepares it for
     * executing statements in the context of the given executable.
     */
    abstract init(executable: Executable | undefined): void;

    /**
     * Executes statement: in the context of the current program position if a program is paused,
     * otherwise standalone.
     * @param withMaxSpeed false: execute with the speed set in the IDE
     */
    abstract executeAsync(statement: string, withMaxSpeed: boolean): Promise<ReplReturnValue>;

    /**
     * Checks statement without executing it (the console marks errors while the user types).
     * Returns undefined if the statement can't be checked.
     */
    abstract checkStatement(statement: string): Error[] | undefined | Promise<Error[] | undefined>;

    /**
     * Module of the statement checked or executed last, if the language has one (used to find the module
     * of the console's editor model).
     */
    abstract getCurrentModule(): Module | undefined;

    /**
     * Text of the result entry the console shows below an executed statement; undefined if there is no
     * result entry (e.g. after a statement without value).
     */
    returnValueToConsoleText(returnValue: ReplReturnValue): string | undefined {
        if (!returnValue?.text) return undefined;

        let text = this.formatReturnValueText(returnValue);
        if (text.length > 200) {
            text = text.substring(0, 200) + " ...";
        }

        return text;
    }

    /**
     * Language-specific notation of returnValue.text, e.g. quotes around strings.
     */
    protected formatReturnValueText(returnValue: NonNullable<ReplReturnValue>): string {
        return returnValue.text;
    }

    /**
     * Leaves standalone mode (e.g. after the REPL's state was reset).
     * @param detachConsoleValues true: values of console entries belong to an outdated program state, so
     * they can't be expanded any more
     */
    protected leaveStandaloneMode(detachConsoleValues: boolean) {
        this.state = "none";
        this.main.hideDebugger();
        if (detachConsoleValues) this.main.getBottomDiv()?.console?.detachValues();
    }

    protected getInterpreter(): Interpreter {
        let interpreter = this.main.getInterpreter();
        if (!interpreter) console.error("Repl.getInterpreter: Interpreter is missing!");
        return interpreter!;
    }

}
