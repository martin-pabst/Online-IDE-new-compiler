import { IMain } from "../../../common/IMain.ts";
import { Error } from "../../../common/Error.ts";
import { InterpreterRepl } from "../../../common/repl/InterpreterRepl.ts";
import { DebuggerCallstackEntry } from "../../../common/debugger/DebuggerCallstackEntry.ts";
import { ProgrammingLanguageData } from "../../../common/programminglanguage/ProgrammingLanguageData.ts";
import { SchedulerState } from "../../../common/interpreter/SchedulerState.ts";
import { CompilerFile } from "../../../common/module/CompilerFile.ts";
import { EmptyRange } from "../../../common/range/Range.ts";
import { JavaCompiler } from "../../JavaCompiler.ts";
import { JavaExecutable } from "../../JavaExecutable.ts";
import { JavaSymbolTable } from "../../codegenerator/JavaSymbolTable.ts";
import { JavaCompiledModule } from "../../module/JavaCompiledModule.ts";
import { JavaModuleManager } from "../../module/JavaModuleManager.ts";
import { JavaReplCompiler, ProgramAndModule } from "./JavaReplCompiler.ts";
import { JavaReplValuePresenter } from "./JavaReplValuePresenter.ts";
import { ReplReturnValue } from "../../../common/repl/ReplReturnValue.ts";
import type { Frame } from "../../../common/interpreter/Frame.ts";

export class JavaRepl extends InterpreterRepl {

    standaloneModule: JavaCompiledModule;
    standaloneExecutable: JavaExecutable;
    standaloneModuleManager: JavaModuleManager;

    declare standaloneSymbolTable: JavaSymbolTable;

    replCompiler: JavaReplCompiler;

    lastCompiledModule?: JavaCompiledModule;

    constructor(main: IMain, private compiler: JavaCompiler) {
        super(main, ProgrammingLanguageData.Java.monacoLanguageSelector, new JavaReplValuePresenter());
        this.replCompiler = new JavaReplCompiler();
        this.compiler.eventManager.on("compilationFinishedWithNewExecutable", (executable: JavaExecutable) => {
            if (!this.main.getInterpreter().isRunningOrPaused()) {
                setTimeout(() => {
                    this.init(executable);
                }, 100);
            }

        })

        this.getInterpreter().eventManager.on("resetRuntime", () => {
            this.state = "none";
            let executable = <JavaExecutable>this.getInterpreter().executable;
            if (executable && executable instanceof JavaExecutable) this.init(executable);
        })
    }

    init(executable: JavaExecutable | undefined) {
        if (!executable) {
            this.leaveStandaloneMode(false);
            return;
        }
        let interpreter = this.getInterpreter();
        if (!interpreter) {
            console.error("JavaRepl constructor called before interpreter was created.");
        }

        this.standaloneModule = new JavaCompiledModule(new CompilerFile());
        this.standaloneSymbolTable = new JavaSymbolTable(this.standaloneModule, EmptyRange.instance, true);

        this.standaloneThread = executable.createThread(interpreter.scheduler, "Java REPL standalone thread");
        this.standaloneThread.classes = executable.classObjectRegistry;

        this.standaloneModuleManager = new JavaModuleManager();
        this.standaloneModuleManager.addModule(this.standaloneModule);

        for (let module of executable.getModuleManager().getModules()) {
            this.standaloneModuleManager.addModule(module);
            module.registerTypesAtTypestore(this.standaloneModuleManager.typestore);
        }

        this.standaloneExecutable = new JavaExecutable(executable.classObjectRegistry, this.standaloneModuleManager,
            this.compiler.libraryModuleManager, []);

        this.leaveStandaloneMode(true);

    }

    getCurrentModule(): JavaCompiledModule | undefined {
        return this.lastCompiledModule;
    }

    checkStatement(statement: string): Error[] | undefined {
        return this.compile(statement, false)?.module.errors;
    }

    /**
     * Compiles the console's text so that code completion, signature help etc. find up to date
     * information in the returned module.
     */
    compileForCodeAssistance(statement: string): JavaCompiledModule | undefined {
        this.compile(statement, false);
        return this.getCurrentModule();
    }

    protected formatReturnValueText(replReturnValue: NonNullable<ReplReturnValue>): string {
        let type: string = replReturnValue.type ? replReturnValue.type.toString() + " " : "";
        let text = replReturnValue.text;
        //@ts-ignore#
        if (text["value"]) text = text.value;
        switch (type) {
            case "string ":
            case "String ":
                if (replReturnValue.value) {
                    text = '"' + text + '"';
                } else {
                    text = "null";
                }
                break;
            case "char ":
            case "Character ":
                text = "'" + text + "'";
                break;
        }

        return text;
    }


    compile(statement: string, withToStringCall: boolean): ProgramAndModule | undefined {
        let programAndModule: ProgramAndModule | undefined;
        let interpreter = this.getInterpreter();

        if (interpreter.state == SchedulerState.paused) {
            // execute in current thread context
            let frame = interpreter.scheduler.getCurrentThread()?.currentFrame;
            if (interpreter.executable && frame) {
                programAndModule = this.compileInFrame(statement, frame, withToStringCall);
            }
        } else {
            // execute in REPL standalone context
            programAndModule = this.compileStandalone(statement, withToStringCall);
        }

        if (programAndModule) {
            this.lastCompiledModule = programAndModule.module;
        }

        return programAndModule;
    }

    /**
     * Symbol table of the position at which the program of frame continues (innermost block)
     */
    static getSymbolTableOfFrame(frame: Frame): JavaSymbolTable | undefined {
        return new DebuggerCallstackEntry(frame).symbolTable as JavaSymbolTable | undefined;
    }

    /**
     * Compiles statement in the context of a frame of the current program, e.g. a frame selected in
     * the call stack of the debugger view (used by the visual debugger). Doesn't change getCurrentModule().
     * @param ignoreFieldVisibility private and protected fields are accessible everywhere
     */
    compileInFrame(statement: string, frame: Frame, withToStringCall: boolean, ignoreFieldVisibility: boolean = false): ProgramAndModule | undefined {
        let interpreter = this.getInterpreter();
        let symbolTable = JavaRepl.getSymbolTableOfFrame(frame);
        if (!interpreter.executable || !(interpreter.executable instanceof JavaExecutable) || !symbolTable) return undefined;

        let oldNumberOfChildTables = symbolTable.childTables.length;
        // classes of lambda functions register as inner types of the class of the paused method
        let classContext = symbolTable.classContext;
        let oldNumberOfInnerTypes = classContext?.innerTypes.length ?? 0;

        let programAndModule = this.replCompiler.compile(statement, symbolTable, interpreter.executable, withToStringCall, false, ignoreFieldVisibility);

        symbolTable.childTables.splice(oldNumberOfChildTables, symbolTable.childTables.length - oldNumberOfChildTables);
        classContext?.innerTypes.splice(oldNumberOfInnerTypes);

        return programAndModule;
    }

    /**
     * Compiles statement in the console's standalone context (no program is running). Doesn't change
     * getCurrentModule().
     */
    compileStandalone(statement: string, withToStringCall: boolean, ignoreFieldVisibility: boolean = false): ProgramAndModule | undefined {
        if (!this.standaloneSymbolTable || !this.standaloneExecutable) return undefined;
        return this.replCompiler.compile(statement, this.standaloneSymbolTable, this.standaloneExecutable, withToStringCall, true, ignoreFieldVisibility);
    }

}
