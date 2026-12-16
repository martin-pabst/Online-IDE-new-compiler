import { Error } from "./Error";
import type { Interpreter } from "./interpreter/Interpreter";
import type { LanguageRuntime } from "./interpreter/LanguageRuntime";
import { Program } from "./interpreter/Program";
import type { Scheduler } from "./interpreter/Scheduler";
import { Klass, KlassObjectRegistry } from "./interpreter/StepFunction";
import { Thread } from "./interpreter/Thread";
import { Module } from "./module/Module";
import { ModuleManager } from "./module/ModuleManager.ts";

type StaticInitializationStep = {
    klass: Klass,
    program: Program
}

export abstract class Executable {

    staticInitializationSequence: StaticInitializationStep[] = [];

    isCompiledToJavascript: boolean = false;

    protected constructor(
        public classObjectRegistry: KlassObjectRegistry,
        public globalErrors: Error[]
    ) {
    }

    public abstract getModuleManager(): ModuleManager;

    public abstract hasTests(): boolean;

    compileToJavascript() {
        if (!this.isCompiledToJavascript) {
            if (this.getModuleManager().compileModulesToJavascript()) {
                this.isCompiledToJavascript = true;
            }
        }
    }

    /**
     * Called before each program run
     */
    initializeClassObjects() {
    }

    /**
     * Languages whose generated code needs more than Thread offers return a subclass.
     */
    createThread(scheduler: Scheduler, name: string, initialStack?: any[]): Thread {
        return new Thread(scheduler, name, initialStack);
    }

    getLanguageRuntime(interpreter: Interpreter): LanguageRuntime | undefined {
        return undefined;
    }

    findStartableModule(suggestedModule?: Module) {
        if (suggestedModule?.isStartable()) {
            return suggestedModule
        } else if (!suggestedModule?.hasErrors()) {
            // if there is exactly one startable module, use that
            const startableModules = this.getModuleManager().getModules().filter(m => m.isStartable())
            if (startableModules.length === 1) {
                return startableModules[0]
            }
        }

        return null
    }

    getAllErrors(): Error[] {
        let errors: Error[] = this.globalErrors;

        for (const module of this.getModuleManager().getModules()) {
            errors = errors.concat(module.errors);
        }

        return errors;
    }
}