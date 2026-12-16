import { Error } from "../common/Error";
import { Executable } from "../common/Executable";
import { ModuleManager } from "../common/module/ModuleManager";
import { AssemblyModuleManager as AssemblyModuleManager } from "./AssemblyModuleManager";

export class AssemblyExecutable extends Executable {

    constructor(public moduleManager: AssemblyModuleManager) {
        super({}, []);
    }

    public getModuleManager(): ModuleManager {
        return this.moduleManager;
    }

    public hasTests(): boolean {
        return false;
    }



}