import type { BaseSymbolTable } from "../BaseSymbolTable";
import type { Program } from "../interpreter/Program";
import { SchedulerState } from "../interpreter/SchedulerState";
import type { Thread } from "../interpreter/Thread";
import type { Module } from "../module/Module";
import { Repl } from "./Repl";
import type { ReplReturnValue } from "./ReplReturnValue";

/**
 * Repl of a language whose statements are compiled to programs for the interpreter (Java, EOS): they run in the thread of
 * the paused program or, if there is none, in a thread of the console.
 */
export abstract class InterpreterRepl extends Repl {

    /**
     * If REPL-Statements are executed outside a paused program context
     * then use this symbol table and this thread:
     */
    standaloneSymbolTable: BaseSymbolTable;
    standaloneThread: Thread;

    /**
     * Compiles statement for the current context (paused program or standalone).
     * @param withText the text of the value is needed, too (see ReplReturnValue)
     */
    abstract compile(statement: string, withText: boolean): { module: Module, program: Program | undefined } | undefined;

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

        interpreter.updateDebugger();

        let returnValue = thread.replReturnValue;
        if (returnValue) returnValue.errors = programAndModule.module.errors;
        return returnValue;
    }

    /**
     * The next statement may use the variables which this one has declared. (This is already true when it starts: the console
     * may compile the next statement to check it while this one is still running.)
     */
    #rememberStackSize(program: Program) {
        let stackframe = program.symbolTable.stackframe!;
        stackframe.numberOfReplLocalVariables = stackframe.nextFreePosition || 0;
    }

    /**
     * Prepares the execution of a statement: in the paused thread, or in the console's own thread if no program is
     * running. The other threads are set aside.
     */
    #prepareThread(programAndModule: { module: Module, program: Program | undefined } | undefined): Thread | undefined {
        let program = programAndModule?.program;
        if (!program || programAndModule!.module.hasErrors()) return undefined;

        // the console's program and the programs of its lambda functions
        programAndModule!.module.programsToCompileToFunctions.forEach(program => program.compileToJavascriptFunctions());
        program.isReplProgram = true;
        this.#rememberStackSize(program);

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
        let stackSize = this.standaloneSymbolTable.stackframe!.nextFreePosition;
        while (thread.s.length < stackSize) thread.s.push(null);

        thread.pushReplProgram(program);
        thread.start();
        scheduler.saveAllThreadsBut(thread);
        return thread;
    }
}
