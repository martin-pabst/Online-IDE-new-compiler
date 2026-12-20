import { DatabaseModule } from "../libraries/java/database/DatabaseModule";
import type { Klass } from "../../compiler/common/interpreter/StepFunction";
import type { JavaLibraryModule, LibraryKlassType } from "../../compiler/java/module/libraries/JavaLibraryModule";
import { GNGModule } from "../../compiler/java/runtime/graphics/gng/GNGModule";
import { NiedersachsenModule } from "../../compiler/java/runtime/modules/niedersachsen/NiedersachsenModule";
import { NRWModule } from "../../compiler/java/runtime/modules/nrw/NRWModule";
import { SystemModule } from "../../compiler/java/runtime/system/SystemModule";
import type { LibraryApiClass, LibraryApiSummary } from "./UserLibraryData";

type LibraryKlass = Klass & LibraryKlassType & { values?: { name: string }[] };

/**
 * API summary of the system libraries of java workspaces: "standard" (the standard library: system module and database
 * module, always active) and the optional libraries gng, nrw and niedersachsen. Same format as the summary of a user
 * library (JavaApiSummary), so LibraryApiRenderer shows both.
 *
 * It is built from the declarations of the runtime classes (static __javaDeclarations: signatures and comments) and
 * doesn't create compiler types: those belong to the compiler of the IDE and would be replaced by new ones.
 */
export class SystemLibraryApi {

    static #cache: Map<string, LibraryApiSummary> = new Map();

    /** @param id "standard" or the id of a library of JavaLibraryManager (gng, nrw, niedersachsen) */
    static get(id: string): LibraryApiSummary {
        let api = SystemLibraryApi.#cache.get(id);
        if (!api) {
            api = SystemLibraryApi.#generate(SystemLibraryApi.#modules(id));
            SystemLibraryApi.#cache.set(id, api);
        }
        return api;
    }

    static #modules(id: string): (JavaLibraryModule | SystemModule)[] {
        switch (id) {
            case "standard": return [new SystemModule(), new DatabaseModule()];
            case "gng": return [new GNGModule()];
            case "nrw": return [new NRWModule()];
            case "niedersachsen": return [new NiedersachsenModule()];
        }
        return [];
    }

    static #generate(modules: (JavaLibraryModule | SystemModule)[]): LibraryApiSummary {
        let classes: LibraryApiClass[] = [];
        let byName = new Map<string, LibraryApiClass>();
        let nested: { parentName: string, klass: LibraryApiClass }[] = [];

        for (let module of modules) {
            for (let klass of <LibraryKlass[]>module.classesInterfacesEnums) {
                let declaration = klass.__javaDeclarations?.find(d => d.type == "declaration");
                if (!declaration || SystemLibraryApi.#isPrivate(declaration.signature)) continue;

                let apiClass = SystemLibraryApi.#classOf(klass, module);
                let path = SystemLibraryApi.#path(declaration.signature);
                byName.set(path, apiClass);
                let lastDot = path.lastIndexOf(".");
                if (lastDot >= 0) nested.push({ parentName: path.substring(0, lastDot), klass: apiClass });
                else classes.push(apiClass);
            }
        }

        // classes declared as "class Outer.Inner" belong into Outer
        for (let { parentName, klass } of nested) {
            let parent = byName.get(parentName);
            if (parent) (parent.classes ??= []).push(klass);
            else classes.push(klass);
        }

        classes.sort((a, b) => a.name.localeCompare(b.name));
        return { language: "Java", classes };
    }

    static #isPrivate(signature: string): boolean {
        return /^\s*private\b/.test(signature);
    }

    /** "public static class Outer.Inner<T> extends X" -> "Outer.Inner" */
    static #path(signature: string): string {
        let match = /\b(?:class|interface|enum)\s+([\w.]+)/.exec(signature);
        return match ? match[1] : signature;
    }

    /** Members of library declarations are public unless declared otherwise */
    static #withVisibility(signature: string): string {
        signature = signature.trim();
        return /^(public|protected)\b/.test(signature) ? signature : "public " + signature;
    }

    static #comment(comment: string | (() => string) | undefined): string | undefined {
        try {
            let text = typeof comment == "function" ? comment() : comment;
            return text && text.trim() != "" ? text.trim() : undefined;
        } catch (e) {
            return undefined;
        }
    }

    static #classOf(klass: LibraryKlass, module: JavaLibraryModule | SystemModule): LibraryApiClass {
        let declaration = klass.__javaDeclarations.find(d => d.type == "declaration")!;
        let path = SystemLibraryApi.#path(declaration.signature);

        let members: LibraryApiClass["members"] = [];
        for (let d of klass.__javaDeclarations) {
            if (d.type == "declaration" || SystemLibraryApi.#isPrivate(d.signature)) continue;
            members.push({ declaration: SystemLibraryApi.#withVisibility(d.signature), documentation: SystemLibraryApi.#comment(d.comment) });
        }

        let signature = SystemLibraryApi.#withVisibility(declaration.signature)
            .replace(/\b((?:class|interface|enum)\s+)[\w.]+/, (_m, keyword) => keyword + path.substring(path.lastIndexOf(".") + 1))
            .replace(/\s+extends\s+Object\s*$/, "");

        let result: LibraryApiClass = {
            name: path,
            package: declaration.package ?? module.getPackage(klass) ?? "",
            declaration: signature,
            documentation: SystemLibraryApi.#comment(declaration.comment),
            members
        };

        let values = /\benum\b/.test(declaration.signature) ? klass.values?.map(v => v.name).filter(n => !!n) : undefined;
        if (values && values.length > 0) result.enumValues = values;
        return result;
    }
}
