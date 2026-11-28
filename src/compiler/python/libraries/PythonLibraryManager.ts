import { Compiler } from "../../common/Compiler";
import { LibraryData, LibraryManager } from "../../common/programminglanguage/LibraryManager";
import { PythonLibraries } from "./PythonLibraries";

/**
 * Python libraries don't have to be activated: the python engine loads a library when a program imports it
 * (see ide_imports.py).
 */
export class PythonLibraryManager implements LibraryManager {

    #librariesData?: LibraryData[];

    addLibrariesToCompiler(compiler: Compiler): void {
    }

    addLibraries(...libraryIds: string[]): void {
    }

    getLibrariesData(): LibraryData[] {
        if (!this.#librariesData) {
            this.#librariesData = PythonLibraries.map(lib => ({ identifier: lib.identifier, description: lib.description(), id: lib.id }));
        }
        return this.#librariesData;
    }

    /**
     * Top level module names of all libraries -> pyodide packages to load if a program imports this module
     */
    static getLibraryModules(): Record<string, string[]> {
        const modules: Record<string, string[]> = {};
        for (const lib of PythonLibraries) {
            if (lib.kind != "pyodide") continue;
            for (const moduleName of lib.importNames) modules[moduleName] = lib.packages.slice();
        }
        return modules;
    }
}
