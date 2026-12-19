import { scanPythonClasses, type PyClass } from "../../compiler/python/classdiagram/PythonClassScanner";
import type { LibraryApiClass, LibraryApiSummary } from "./UserLibraryData";

/**
 * API summary of a Python library: its classes with their public methods (names without leading underscore, and
 * __init__) and the module level functions, with docstrings.
 */
export class PythonApiSummary {

    static generate(files: { path: string, text: string }[], pythonPackage: string): LibraryApiSummary {
        let classes: LibraryApiClass[] = [];
        for (let file of files) {
            let moduleName = [pythonPackage, ...file.path.replace(/\.py$/, "").split("/")]
                .filter(p => p != "" && p != "__init__").join(".");

            let functions = PythonApiSummary.#moduleFunctions(file.text);
            if (functions.length > 0) {
                classes.push({ name: moduleName, declaration: "module " + moduleName, members: functions });
            }

            for (let cls of scanPythonClasses(file.text).classes) {
                if (cls.name.startsWith("_")) continue;
                classes.push(PythonApiSummary.#classOf(cls, moduleName));
            }
        }
        return { language: "Python", classes };
    }

    static #classOf(cls: PyClass, moduleName: string): LibraryApiClass {
        let declaration = "class " + cls.name + (cls.bases.length > 0 ? "(" + cls.bases.join(", ") + ")" : "");
        let members = cls.methods
            .filter(m => !m.name.startsWith("_") || m.name == "__init__")
            .map(m => ({ declaration: PythonApiSummary.#methodDeclaration(m.declaration), documentation: m.docstring }));
        return { name: moduleName + "." + cls.name, declaration, documentation: cls.docstring, members };
    }

    /** "def f(a, b) -> int:" -> "def f(a, b) -> int" */
    static #methodDeclaration(declaration: string): string {
        return declaration.trim().replace(/:\s*$/, "");
    }

    /**
     * Functions at module level (def at the beginning of a line) with their docstrings
     */
    static #moduleFunctions(text: string): { declaration: string, documentation?: string }[] {
        let result: { declaration: string, documentation?: string }[] = [];
        let regex = /^(async\s+)?def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(->\s*[^:\n]+)?:[ \t]*\n((?:[ \t]*\n)*[ \t]+("""|''')([\s\S]*?)\6)?/gm;
        let match: RegExpExecArray | null;
        while ((match = regex.exec(text)) != null) {
            let name = match[2];
            if (name.startsWith("_")) continue;
            let declaration = (match[1] ?? "") + "def " + name + "(" + match[3].replace(/\s+/g, " ").trim() + ")" + (match[4] ? " " + match[4].trim() : "");
            result.push({ declaration, documentation: match[7]?.trim() });
        }
        return result;
    }
}
