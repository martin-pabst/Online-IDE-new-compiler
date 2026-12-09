import { Module } from "./Module";

export abstract class ModuleManager {

    abstract getModules(): Module[];

    compileModulesToJavascript(): boolean {
        for (let module of this.getModules()) {
            if (!this.compileModuleToJavascript(module)) return false;
        }
        return true;
    }

    /**
     * Compiles the steps of those programs of module to javascript functions which don't have them yet.
     * Programs of modules which haven't changed since the last compilation run keep their functions.
     * Modules with errors are skipped.
     * @returns false if an internal error occurred; it is stored in module.errors then.
     */
    compileModuleToJavascript(module: Module): boolean {
        if (module.hasErrors()) return true;
        for (let program of module.programsToCompileToFunctions) {
            if (program.isCompiledToJavascript) continue;
            let error = program.compileToJavascriptFunctions();
            if (error != null) {
                module.errors.push(error);
                return false;
            }
        }
        return true;
    }

}
