import { IMain } from "../../../common/IMain.ts";
import { Error } from "../../../common/Error.ts";
import { Repl } from "../../../common/repl/Repl.ts";
import { DebuggerCallstackEntry } from "../../../common/debugger/DebuggerCallstackEntry.ts";
import { DummyPrintManager } from "../../../common/interpreter/IPrintManager.ts";
import { ProgrammingLanguageData } from "../../../common/programminglanguage/ProgrammingLanguageData.ts";
import { SchedulerState } from "../../../common/interpreter/SchedulerState.ts";
import { Thread } from "../../../common/interpreter/Thread.ts";
import { ThreadState } from "../../../common/interpreter/ThreadState.ts";
import { CompilerFile } from "../../../common/module/CompilerFile.ts";
import { EmptyRange } from "../../../common/range/Range.ts";
import { JavaCompiler } from "../../JavaCompiler.ts";
import { JavaExecutable } from "../../JavaExecutable.ts";
import { ExceptionTree } from "../../codegenerator/ExceptionTree.ts";
import { JavaSymbolTable } from "../../codegenerator/JavaSymbolTable.ts";
import { JavaCompiledModule } from "../../module/JavaCompiledModule.ts";
import { JavaModuleManager } from "../../module/JavaModuleManager.ts";
import { JavaReplCompiler, ProgramAndModule } from "./JavaReplCompiler.ts";
import { JavaReplValuePresenter } from "./JavaReplValuePresenter.ts";
import { ReplReturnValue } from "../../../common/repl/ReplReturnValue.ts";
import type { ProgramState } from "../../../common/interpreter/ProgramState.ts";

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

        this.standaloneThread = interpreter.scheduler.createThread("Java REPL standalone thread");
        this.standaloneThread.classes = executable.classObjectRegistry;

        this.standaloneModuleManager = new JavaModuleManager();
        this.standaloneModuleManager.addModule(this.standaloneModule);

        for (let module of executable.getModuleManager().getModules()) {
            this.standaloneModuleManager.addModule(module);
            module.registerTypesAtTypestore(this.standaloneModuleManager.typestore);
        }

        this.standaloneExecutable = new JavaExecutable(executable.classObjectRegistry, this.standaloneModuleManager,
            this.compiler.libraryModuleManager, [], new ExceptionTree(executable.libraryModuleManager.typestore, this.standaloneModuleManager.typestore)
        )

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

        if (interpreter.scheduler.state == SchedulerState.paused) {
            // execute in current thread context
            let currentThread = interpreter.scheduler.getCurrentThread();
            if (interpreter.executable && currentThread && currentThread.programStack.length > 0) {
                let programState = currentThread.programStack[currentThread.programStack.length - 1];
                programAndModule = this.compileInProgramState(statement, programState, withToStringCall);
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
     * Symbol table of the position at which the program of programState continues (innermost block)
     */
    static getSymbolTableOfProgramState(programState: ProgramState): JavaSymbolTable | undefined {
        return new DebuggerCallstackEntry(programState).symbolTable as JavaSymbolTable | undefined;
    }

    /**
     * Compiles statement in the context of a frame (program state) of the current program, e.g. a frame selected in
     * the call stack of the debugger view (used by the visual debugger). Doesn't change getCurrentModule().
     */
    compileInProgramState(statement: string, programState: ProgramState, withToStringCall: boolean): ProgramAndModule | undefined {
        let interpreter = this.getInterpreter();
        let symbolTable = JavaRepl.getSymbolTableOfProgramState(programState);
        if (!interpreter.executable || !(interpreter.executable instanceof JavaExecutable) || !symbolTable) return undefined;

        let oldNumberOfChildTables = symbolTable.childTables.length;
        // classes of lambda functions register as inner types of the class of the paused method
        let classContext = symbolTable.classContext;
        let oldNumberOfInnerTypes = classContext?.innerTypes.length ?? 0;

        let programAndModule = this.replCompiler.compile(statement, symbolTable, interpreter.executable, withToStringCall, false);

        symbolTable.childTables.splice(oldNumberOfChildTables, symbolTable.childTables.length - oldNumberOfChildTables);
        classContext?.innerTypes.splice(oldNumberOfInnerTypes);

        return programAndModule;
    }

    /**
     * Compiles statement in the console's standalone context (no program is running). Doesn't change
     * getCurrentModule().
     */
    compileStandalone(statement: string, withToStringCall: boolean): ProgramAndModule | undefined {
        if (!this.standaloneSymbolTable || !this.standaloneExecutable) return undefined;
        return this.replCompiler.compile(statement, this.standaloneSymbolTable, this.standaloneExecutable, withToStringCall, true);
    }

    executeSynchronously(statement: string): ReplReturnValue {

        let interpreter = this.getInterpreter();
        let programAndModule = this.compile(statement, false);

        if (!programAndModule) {
            return undefined;
        }

        let threadBefore = this.getInterpreter().scheduler.getCurrentThread();
        let stackSizeBefore = threadBefore?.s.length;
        let currentProgramState = threadBefore?.currentProgramState;
        let lastExecutedStep = currentProgramState?.lastExecutedStep;


        let thread = this.prepareThread(programAndModule);
        if (!thread) {
            return undefined;
        }

        try {

            interpreter.runREPLSynchronously();
            let stackframe = programAndModule.program?.symbolTable.stackframe;
            stackframe.numberOfReplLocalVariables = stackframe?.nextFreePosition || 0;

            if (currentProgramState) currentProgramState.lastExecutedStep = lastExecutedStep;
            if (stackSizeBefore) threadBefore?.s.splice(stackSizeBefore, threadBefore?.s.length - stackSizeBefore);

        } catch (ex) {
            console.log(ex);
            return undefined;
        }

        return thread.replReturnValue;

    }

    async executeAsync(statement: string, withMaxSpeed: boolean): Promise<ReplReturnValue> {

        let interpreter = this.getInterpreter();
        let programAndModule = this.compile(statement, true);

        let threadBefore = interpreter.scheduler.getCurrentThread();
        let stackSizeBefore = threadBefore?.s.length;
        let currentProgramState = threadBefore?.currentProgramState;
        let lastExecutedStep = currentProgramState?.lastExecutedStep;


        if (!programAndModule) {
            return undefined;
        }

        if (programAndModule.module.errors.find(error => error.level == "error")) {
            return {
                errors: programAndModule.module.errors,
                text: null,
                type: undefined,
                value: undefined
            }
        }

        this.state = this.getInterpreter().scheduler.state == SchedulerState.paused ? "none" : "standalone";


        let p = new Promise<any>((resolve, reject) => {

            let thread: Thread | undefined;

            let callback = (returnValue: ReplReturnValue) => {

                let stackframe = programAndModule.program?.symbolTable.stackframe;
                stackframe.numberOfReplLocalVariables = stackframe?.nextFreePosition || 0;

                if (currentProgramState) currentProgramState.lastExecutedStep = lastExecutedStep;
                if (stackSizeBefore) threadBefore?.s.splice(stackSizeBefore, threadBefore?.s.length - stackSizeBefore);
                if (returnValue) {
                    returnValue.errors = programAndModule?.module?.errors;

                    resolve(returnValue);
                    interpreter.updateDebugger();
                }

            }

            thread = this.prepareThread(programAndModule!, callback, withMaxSpeed);

            if (!thread) {
                resolve(undefined);
                return;
            }


            interpreter.setState(SchedulerState.running);

        })


        return p;

    }

    prepareThread(programAndModule: ProgramAndModule,
        callback?: (returnValue: ReplReturnValue) => void,
        withMaxSpeed: boolean = true): Thread | undefined {

        let interpreter = this.getInterpreter();
        let scheduler = interpreter.scheduler;

        if (programAndModule.module.hasErrors()) {
            return undefined;
        }

        if (!programAndModule.program) {
            return undefined;
        }

        // the console's program and the programs of its lambda functions
        programAndModule.module.programsToCompileToFunctions.forEach(program => program.compileToJavascriptFunctions());
        programAndModule.program.isReplProgram = true;

        let noProgramIsRunning = [SchedulerState.running, SchedulerState.paused].indexOf(scheduler.state) < 0;
        let currentThread = scheduler.getCurrentThread()!;
        if (noProgramIsRunning) {
            scheduler.setAsCurrentThread(this.standaloneThread);
            currentThread = this.standaloneThread;
            let numberOfLocalVariables = this.standaloneSymbolTable.getStackFrame().numberOfLocalVariables;
            while (this.standaloneThread.s.length < numberOfLocalVariables) this.standaloneThread.s.push(null);
        }

        scheduler.saveAllThreadsBut(currentThread);

        let saveMaxStepsPerSecond = currentThread.maxStepsPerSecond;
        if (withMaxSpeed) {
            currentThread.maxStepsPerSecond = undefined;
        } else {
            currentThread.maxStepsPerSecond = interpreter.isMaxSpeed ? undefined : interpreter.stepsPerSecondGoal;
        }

        currentThread.lastTimeThreadWasRun = performance.now();

        let oldState = scheduler.state;

        scheduler.callbackAfterReplProgramFinished = () => {
            currentThread.maxStepsPerSecond = saveMaxStepsPerSecond;
            currentThread.state = ThreadState.running;
            currentThread.lastTimeThreadWasRun = performance.now();

            let pm = interpreter.printManager;
            interpreter.printManager = new DummyPrintManager();
            interpreter.setState(oldState);
            interpreter.printManager = pm;

            scheduler.retrieveThreads();
            if (callback) callback(currentThread.replReturnValue);
        }
        currentThread.pushReplProgram(programAndModule.program);

        return currentThread;
    }


}