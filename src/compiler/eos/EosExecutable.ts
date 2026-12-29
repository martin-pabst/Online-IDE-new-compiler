import { Executable } from "../common/Executable";
import type { Interpreter } from "../common/interpreter/Interpreter";
import type { LanguageRuntime } from "../common/interpreter/LanguageRuntime";
import type { Scheduler } from "../common/interpreter/Scheduler";
import type { Thread } from "../common/interpreter/Thread";
import type { CompilerFile } from "../common/module/CompilerFile";
import { ModuleManager } from "../common/module/ModuleManager";
import type { EosModule } from "./EosModule";
import { EosRuntime } from "./runtime/EosRuntime";
import { EosThread } from "./runtime/EosThread";
import type { MeasureTypeName } from "./types/EosTypes";

export class EosModuleManager extends ModuleManager {

    #modules: EosModule[] = [];

    getModules(): EosModule[] {
        return this.#modules;
    }

    getModule(file: CompilerFile): EosModule | undefined {
        return this.#modules.find(m => m.file === file);
    }

    addModule(module: EosModule) {
        this.#modules.push(module);
    }

    removeModule(module: EosModule) {
        this.#modules = this.#modules.filter(m => m !== module);
    }
}

export class EosExecutable extends Executable {

    constructor(private moduleManager: EosModuleManager, private measureType: MeasureTypeName) {
        super({}, []);
    }

    getModuleManager(): EosModuleManager {
        return this.moduleManager;
    }

    hasTests(): boolean {
        return false;
    }

    createThread(scheduler: Scheduler, name: string, initialStack?: any[]): Thread {
        return new EosThread(scheduler, name, initialStack);
    }

    getLanguageRuntime(interpreter: Interpreter): LanguageRuntime {
        const runtime = EosRuntime.of(interpreter);
        runtime.measureType = this.measureType;
        return runtime;
    }
}
