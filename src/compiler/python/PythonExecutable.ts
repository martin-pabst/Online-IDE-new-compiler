import { Executable } from "../common/Executable";
import { ModuleManager } from "../common/module/ModuleManager";
import { ExceptionTree } from "../java/codegenerator/ExceptionTree";
import { PythonModuleManager } from "./PythonModuleManager";

export class PythonExecutable extends Executable {

    constructor(public moduleManager: PythonModuleManager) {
        super({}, [], new ExceptionTree());
    }

    public getModuleManager(): ModuleManager {
        return this.moduleManager;
    }

    public hasTests(): boolean {
        return false;
    }

}
