import { CompilerFile } from "../common/module/CompilerFile";
import { ModuleManager } from "../common/module/ModuleManager";
import { PythonModule } from "./PythonModule";

export class PythonModuleManager extends ModuleManager {

    private modules: PythonModule[] = [];

    getModules(): PythonModule[] {
        return this.modules;
    }

    addModule(module: PythonModule) {
        this.modules.push(module);
    }

    getModule(file: CompilerFile): PythonModule | undefined {
        return this.modules.find(m => m.file === file);
    }

    removeModule(module: PythonModule) {
        this.modules.splice(this.modules.indexOf(module), 1);
    }

    compileModulesToJavascript(): boolean {
        // python code is executed by pyodide, there's nothing to compile to javascript
        return true;
    }

}
