import { Executable } from "../common/Executable";
import { ModuleManager } from "../common/module/ModuleManager";
import { ExceptionTree } from "../java/codegenerator/ExceptionTree";
import { PythonModuleManager } from "./PythonModuleManager";
import { PythonTestFinder } from "./testrunner/PythonTestFinder";

export class PythonExecutable extends Executable {

    #hasTests?: boolean;

    constructor(public moduleManager: PythonModuleManager) {
        super({}, [], new ExceptionTree());
    }

    public getModuleManager(): ModuleManager {
        return this.moduleManager;
    }

    /**
     * true if the files contain tests (see PythonTestFinder); determined once per executable (the interpreter asks
     * whenever its state changes)
     */
    public hasTests(): boolean {
        if (this.#hasTests === undefined) {
            const files = this.moduleManager.getModules().map(module => ({ module: module, path: module.file.name, displayPath: module.file.name }));
            this.#hasTests = PythonTestFinder.find(files, () => Promise.resolve({ failures: [] })).length > 0;
        }
        return this.#hasTests;
    }

}
