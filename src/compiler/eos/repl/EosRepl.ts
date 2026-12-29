import { BaseStackframe, type SymbolOnStackframe } from "../../common/BaseSymbolTable";
import type { Error } from "../../common/Error";
import type { Executable } from "../../common/Executable";
import type { IMain } from "../../common/IMain";
import type { Program } from "../../common/interpreter/Program";
import { SchedulerState } from "../../common/interpreter/SchedulerState";
import { ProgrammingLanguageData } from "../../common/programminglanguage/ProgrammingLanguageData";
import { EmptyRange } from "../../common/range/Range";
import { InterpreterRepl } from "../../common/repl/InterpreterRepl";
import type { ReplReturnValue } from "../../common/repl/ReplReturnValue";
import { EosSymbolTable, type EosVariable } from "../checker/EosSymbols";
import { EosCompiler } from "../EosCompiler";
import { EosExecutable } from "../EosExecutable";
import { EosModule } from "../EosModule";
import { EosRuntime, type EosProgramObject } from "../runtime/EosRuntime";
import { EosReplValuePresenter } from "./EosReplValuePresenter";

/**
 * Variables which have been declared in the console. The debugger shows them together with those of the program.
 */
class ConsoleSymbolTable extends EosSymbolTable {

    constructor(private globals: EosSymbolTable) {
        super(EmptyRange.instance);
        this.parent = globals;      // (but it isn't a child of globals: its range has nothing to do with the program's text)
        this.stackframe = new BaseStackframe(1);
        this.stackframe.numberOfReplLocalVariables = 1;     // this
    }

    getSymbolsOnStackframeForDebugger(): SymbolOnStackframe[] {
        return [...this.globals.getVariables(), ...this.getVariables()];
    }

    /** Removes the variables of statements which have been compiled, but not executed. */
    removeUnusedVariables() {
        const { numberOfReplLocalVariables: size } = this.stackframe!;
        this.stackframe!.nextFreePosition = size;
        this.identifierToSymbolMap.forEach((variable, key) => {
            if ((<EosVariable>variable).stackframePosition! >= size) this.identifierToSymbolMap.delete(key);
        });
    }
}

/**
 * Console. While a program is paused, a statement is executed at its current position. After the end of the program it can
 * still use the program's variables and methods, so pupils may go on playing with their figures. Without program it can use
 * the methods of the opened file.
 */
export class EosRepl extends InterpreterRepl {

    /** The standalone thread and symbol table belong to this object. */
    #programObject?: EosProgramObject;

    #lastModule?: EosModule;
    #visibleSymbolTable?: EosSymbolTable;

    constructor(main: IMain, private compiler: EosCompiler) {
        super(main, ProgrammingLanguageData.EOS.monacoLanguageSelector, new EosReplValuePresenter());

        // The variables of the last run don't fit to the changed program.
        compiler.eventManager.on("compilationFinishedWithNewExecutable", (executable: Executable) => {
            if (!this.getInterpreter().isRunningOrPaused()) this.init(executable);
        });

        this.getInterpreter().eventManager.on("resetRuntime", () => {
            if (this.main.getRepl() == this) this.init(this.getInterpreter().executable);
        });
    }

    init(executable: Executable | undefined) {
        EosRuntime.of(this.getInterpreter()).programObject = undefined;
        this.#programObject = undefined;
        this.leaveStandaloneMode(!!executable);
    }

    getCurrentModule(): EosModule | undefined {
        return this.#lastModule;
    }

    /** Variables and methods which the statement compiled last may use (for code completion) */
    getVisibleSymbolTable(): EosSymbolTable | undefined {
        return this.#visibleSymbolTable;
    }

    checkStatement(statement: string): Error[] | undefined {
        return this.compile(statement)?.module.errors;
    }

    compile(statement: string): { module: EosModule, program: Program | undefined } | undefined {
        const interpreter = this.getInterpreter();
        if (!(interpreter.executable instanceof EosExecutable)) return undefined;

        const result = interpreter.state == SchedulerState.paused ? this.#compileInPausedProgram(statement) : this.#compileStandalone(statement);
        if (result) this.#lastModule = result.module;
        return result;
    }

    #compileInPausedProgram(statement: string) {
        const program = this.getInterpreter().scheduler.getCurrentThread()?.currentFrame?.program;
        if (!(program?.symbolTable instanceof EosSymbolTable) || !(program.module instanceof EosModule)) return undefined;
        this.#visibleSymbolTable = program.symbolTable;
        return EosCompiler.compileConsoleStatement(statement, this.compiler.options, program.module.globals!, program.symbolTable, true);
    }

    #compileStandalone(statement: string) {
        const interpreter = this.getInterpreter();
        const runtime = EosRuntime.of(interpreter);
        const programObject = runtime.programObject ?? runtime.createProgramObject(this.#findModule());

        if (this.#programObject !== programObject) {
            this.#programObject = programObject;
            this.standaloneSymbolTable = new ConsoleSymbolTable(programObject.module?.globals ?? new EosSymbolTable(EmptyRange.instance));
            this.standaloneThread = interpreter.executable!.createThread(interpreter.scheduler, "EOS console", [programObject]);
        }

        const table = <ConsoleSymbolTable>this.standaloneSymbolTable;
        table.removeUnusedVariables();
        this.#visibleSymbolTable = table;
        return EosCompiler.compileConsoleStatement(statement, this.compiler.options, <EosSymbolTable>table.parent, table, false);
    }

    /** The file shown in the editor, if its program has no errors */
    #findModule(): EosModule | undefined {
        const module = this.main.getCurrentWorkspace()?.getCurrentlyEditedModule();
        return module instanceof EosModule && !module.hasErrors() && !module.isDirty() ? module : undefined;
    }

    returnValueToConsoleText(returnValue: ReplReturnValue): string | undefined {
        return returnValue?.value === "" ? '""' : super.returnValueToConsoleText(returnValue);
    }

    protected formatReturnValueText(returnValue: NonNullable<ReplReturnValue>): string {
        return typeof returnValue.value == "string" ? `"${returnValue.text}"` : returnValue.text;
    }
}
