import { IMain } from "../../../common/IMain.ts";
import { Error } from "../../../common/Error.ts";
import { Repl } from "../../../common/repl/Repl.ts";
import { DebuggerCallstackEntry } from "../../../common/debugger/DebuggerCallstackEntry.ts";
import { ProgrammingLanguageData } from "../../../common/programminglanguage/ProgrammingLanguageData.ts";
import { SchedulerState } from "../../../common/interpreter/SchedulerState.ts";
import { Thread } from "../../../common/interpreter/Thread.ts";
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

export class JavaRepl extends Repl {

    standaloneModule: JavaCompiledModule;
    standaloneExecutable: JavaExecutable;
    standaloneModuleManager: JavaModuleManager;

    /**
     * If REPL-Statements are executed outside a paused program context
     * then use this symbol table and this thread:
     */
    standaloneSymbolTable: JavaSymbolTable;
    standaloneThread: Thread;


    standaloneStack: any[] = [];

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

        this.standaloneStack = [];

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

    /**
     * Executes statement at once, e.g. to show the value of a variable in a tooltip. The rest of the IDE doesn't notice.
     */
    executeSynchronously(statement: string): ReplReturnValue {

        let programAndModule = this.compile(statement, false);
        let thread = this.#prepareThread(programAndModule);
        if (!thread) return undefined;

        let finished = false;
        let onUncaughtException = thread.onUncaughtException;
        thread.onUncaughtException = () => { };
        this.getInterpreter().scheduler.callbackAfterReplProgramFinished = () => finished = true;

        try {
            this.getInterpreter().runReplStatementSynchronously();
            if (!finished) {
                // e.g. it waits for something
                thread.returnFromREPLProgram(true);
                return undefined;
            }
            this.#rememberStackSize(programAndModule!);
            return thread.replReturnValue;
        } catch (ex) {
            console.log(ex);
            return undefined;
        } finally {
            thread.onUncaughtException = onUncaughtException;
            this.getInterpreter().scheduler.retrieveThreads();
        }
    }

    async executeAsync(statement: string, withMaxSpeed: boolean): Promise<ReplReturnValue> {

        let interpreter = this.getInterpreter();
        let programAndModule = this.compile(statement, true);
        if (!programAndModule) return undefined;

        if (programAndModule.module.hasErrors()) {
            return {
                errors: programAndModule.module.errors,
                text: null,
                type: undefined,
                value: undefined
            }
        }

        let previousState = interpreter.state;
        this.state = previousState == SchedulerState.paused ? "none" : "standalone";

        let thread = this.#prepareThread(programAndModule);
        if (!thread) return undefined;
        let maxStepsPerSecond = thread.maxStepsPerSecond;
        thread.maxStepsPerSecond = withMaxSpeed ? undefined : interpreter.stepsPerSecondGoal;

        await new Promise<void>(resolve => {
            interpreter.scheduler.callbackAfterReplProgramFinished = () => {
                thread.maxStepsPerSecond = maxStepsPerSecond;
                interpreter.endReplStatement(previousState);
                resolve();
            };
            interpreter.startReplStatement();
        });

        this.#rememberStackSize(programAndModule);
        interpreter.updateDebugger();

        let returnValue = thread.replReturnValue;
        if (returnValue) returnValue.errors = programAndModule.module.errors;
        return returnValue;
    }

    /**
     * The next statement may use the variables which this one has declared
     */
    #rememberStackSize(programAndModule: ProgramAndModule) {
        let stackframe = programAndModule.program!.symbolTable.stackframe;
        stackframe.numberOfReplLocalVariables = stackframe.nextFreePosition || 0;
    }

    /**
     * Prepares the execution of a statement: in the paused thread, or in the console's own thread if no program is
     * running. The other threads are set aside.
     */
    #prepareThread(programAndModule: ProgramAndModule | undefined): Thread | undefined {
        let program = programAndModule?.program;
        if (!program || programAndModule!.module.hasErrors()) return undefined;

        // the console's program and the programs of its lambda functions
        programAndModule!.module.programsToCompileToFunctions.forEach(program => program.compileToJavascriptFunctions());
        program.isReplProgram = true;

        let interpreter = this.getInterpreter();
        let scheduler = interpreter.scheduler;

        if (interpreter.isRunningOrPaused()) {
            let thread = scheduler.getCurrentThread();
            if (!thread) return undefined;
            scheduler.saveAllThreadsBut(thread);
            thread.pushReplProgram(program);
            return thread;
        }

        let thread = this.standaloneThread;
        let numberOfLocalVariables = this.standaloneSymbolTable.getStackFrame().numberOfLocalVariables;
        while (thread.s.length < numberOfLocalVariables) thread.s.push(null);

        thread.pushReplProgram(program);
        thread.start();
        scheduler.saveAllThreadsBut(thread);
        return thread;
    }


}
