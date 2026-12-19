import type { IRange } from "../../common/range/Range";
import type { ASTNodeWithIdentifier } from "../parser/AST";
import { JavaPackage } from "../types/JavaPackage";
import type { JavaType } from "../types/JavaType";
import { NonPrimitiveType } from "../types/NonPrimitiveType";
import { libraryKeyPrefix } from "../types/RuntimeNames";
import type { JavaBaseModule } from "./JavaBaseModule";
import type { JavaCompiledModule } from "./JavaCompiledModule";
import type { JavaModuleManager } from "./JavaModuleManager";
import { JavaTypeStore } from "./JavaTypeStore";
import type { JavaLibraryModuleManager } from "./libraries/JavaLibraryModuleManager";

export type SimpleNameLookup = {
    type?: JavaType,
    /** set if the name is exported by several user libraries (then type is undefined) */
    ambiguous?: NonPrimitiveType[]
}

/**
 * Finds types by the names written in the source code. Modules belong to a scope: the workspace (scope 0) or a user
 * library version (scope = its id). A simple name X is looked up in this order:
 *   1. single type imports of the module (import a.b.X;)
 *   2. top level types of the module's scope: the workspace's own types or the types of the same library. They see
 *      each other by simple name regardless of their packages.
 *   3. types imported on demand (import a.b.*;)
 *   4. only in the workspace: exported types of user libraries (public top level types). If several libraries export
 *      X, the name is ambiguous.
 *   5. system types in the global namespace (JavaLibraryModuleManager.globalTypes)
 * So the workspace's own types shadow types of user libraries, which shadow system types. Shadowed types stay
 * reachable by their qualified names (findFirstTypeWhichIsNoPackage).
 *
 * Library modules don't see the workspace's types nor other user libraries.
 *
 * The indices are rebuilt by the TypeResolver after all types of a compilation run exist (rebuild).
 */
export class TypeNameResolver {

    #ownTypes: Map<number, Map<string, NonPrimitiveType>> = new Map();
    #exports: Map<string, NonPrimitiveType[]> = new Map();
    /** exported types of user libraries which have a package, by their java names */
    #exportsTypestore: JavaTypeStore = new JavaTypeStore();
    #libraryModuleManager?: JavaLibraryModuleManager;

    constructor(private moduleManager: JavaModuleManager) { }

    static scopeOf(module: JavaBaseModule | undefined): number {
        return (<JavaCompiledModule>module)?.userLibrary?.versionId ?? 0;
    }

    /**
     * Is the type exported by its user library, i.e. usable from the workspace? Every top level type declared with
     * modifier public is exported.
     */
    static isExported(type: NonPrimitiveType): boolean {
        return !type.outerType && !type.isMainClass && type.hasPublicModifier;
    }

    setLibraryModuleManager(libraryModuleManager: JavaLibraryModuleManager) {
        this.#libraryModuleManager = libraryModuleManager;
    }

    rebuild(libraryModuleManager: JavaLibraryModuleManager) {
        this.#libraryModuleManager = libraryModuleManager;
        this.#ownTypes = new Map();
        this.#exports = new Map();
        this.#exportsTypestore = new JavaTypeStore();

        for (let module of this.moduleManager.getModules()) {
            let scope = TypeNameResolver.scopeOf(module);
            let ownTypes = this.#getOwnTypes(scope);
            for (let type of module.types) {
                if (!(type instanceof NonPrimitiveType) || type.outerType || type.isMainClass || type.identifier == "") continue;
                if (!ownTypes.has(type.identifier)) ownTypes.set(type.identifier, type);
                if (scope != 0 && TypeNameResolver.isExported(type)) {
                    let list = this.#exports.get(type.identifier);
                    if (!list) {
                        list = [];
                        this.#exports.set(type.identifier, list);
                    }
                    list.push(type);
                    if (type.javaName.indexOf(".") >= 0) this.#exportsTypestore.addType(type, type.javaName.split("."));
                }
            }
        }
    }

    #getOwnTypes(scope: number): Map<string, NonPrimitiveType> {
        let map = this.#ownTypes.get(scope);
        if (!map) {
            map = new Map();
            this.#ownTypes.set(scope, map);
        }
        return map;
    }

    /**
     * Top level type of the given scope with the given simple name
     */
    getOwnType(identifier: string, scope: number): NonPrimitiveType | undefined {
        return this.#ownTypes.get(scope)?.get(identifier);
    }

    getGlobalSystemType(identifier: string): NonPrimitiveType | undefined {
        return this.#libraryModuleManager?.globalTypes.get(identifier);
    }

    findBySimpleName(identifier: string, module: JavaBaseModule): SimpleNameLookup {
        let compiledModule = <JavaCompiledModule>module;
        let scope = TypeNameResolver.scopeOf(module);

        let type: JavaType | undefined = compiledModule.importedTypes?.get(identifier);
        if (type) return { type };

        type = this.getOwnType(identifier, scope);
        if (type) return { type };

        type = compiledModule.importedTypesOnDemand?.get(identifier);
        if (type) return { type };

        if (scope == 0) {
            let exported = this.#exports.get(identifier);
            if (exported) {
                return exported.length == 1 ? { type: exported[0] } : { ambiguous: exported };
            }
        }

        type = this.getGlobalSystemType(identifier);
        if (type) return { type };

        // Inner interfaces and enums are also stored at the top level of the type store (see JavaTypeStore.addType),
        // so programs could use them without qualification. Kept with lowest priority for backward compatibility.
        type = scope == 0 ? this.moduleManager.typestore.getTopLevelType(identifier)
            : this.moduleManager.typestore.getTypeBelowPackage(libraryKeyPrefix(scope), identifier);
        if (type) return { type };

        return {};
    }

    /**
     * Qualified names: walks along the packages (and top level types without package) until the first identifier
     * which is a type, e.g. for java.util.ArrayList the type ArrayList with nextIndex 3.
     */
    findFirstTypeWhichIsNoPackage(identifiers: ASTNodeWithIdentifier[], module: JavaBaseModule): { type: JavaType, nextIndex: number } | undefined {
        let scope = TypeNameResolver.scopeOf(module);
        let typestore = this.moduleManager.typestore;

        let found: { type: JavaType, nextIndex: number } | undefined;
        if (scope == 0) {
            if (!identifiers[0].identifier.startsWith("#")) {
                found = typestore.getFirstTypeWhichisNoPackage(identifiers, module);
            }
            found ??= this.#exportsTypestore.getFirstTypeWhichisNoPackage(identifiers, module);
        } else {
            found = typestore.getFirstTypeWhichisNoPackage(identifiers, module, libraryKeyPrefix(scope));
        }

        return found ?? this.#libraryModuleManager?.typestore.getFirstTypeWhichisNoPackage(identifiers, module);
    }

    /**
     * Types matching an import statement as seen from the given module (import a.b.X; or import a.b.*;)
     */
    findTypesMatchingImportPath(importedPath: string[], module: JavaCompiledModule, pathRanges?: IRange[]): JavaType[] {
        let scope = TypeNameResolver.scopeOf(module);
        let stores: [JavaTypeStore | undefined, string | undefined][] = scope == 0
            ? [[importedPath[0].startsWith("#") ? undefined : this.moduleManager.typestore, undefined], [this.#exportsTypestore, undefined]]
            : [[this.moduleManager.typestore, libraryKeyPrefix(scope)]];
        stores.push([this.#libraryModuleManager?.typestore, undefined]);

        for (let [store, startPackage] of stores) {
            if (!store) continue;
            let types = store.getTypesMatchingImportPath(importedPath, undefined, undefined, startPackage)
                .filter(t => !(t instanceof NonPrimitiveType) || !t.isMainClass);
            if (types.length > 0) {
                // once more to register the usage positions of packages and types
                if (pathRanges) store.getTypesMatchingImportPath(importedPath, module, pathRanges, startPackage);
                return types;
            }
        }
        return [];
    }

    /**
     * Visible types for code completion: types of the module's scope, exported library types (only in the
     * workspace) and system types in the global namespace, by simple name.
     */
    getVisibleTypesBySimpleName(module: JavaBaseModule): Map<string, NonPrimitiveType> {
        let scope = TypeNameResolver.scopeOf(module);
        let result: Map<string, NonPrimitiveType> = new Map();
        this.#libraryModuleManager?.globalTypes.forEach((type, name) => result.set(name, type));
        if (scope == 0) {
            this.#exports.forEach((types, name) => { if (types.length == 1) result.set(name, types[0]) });
        }
        this.#ownTypes.get(scope)?.forEach((type, name) => result.set(name, type));
        let compiledModule = <JavaCompiledModule>module;
        compiledModule.importedTypesOnDemand?.forEach((type, name) => { if (!this.getOwnType(name, scope)) result.set(name, type) });
        compiledModule.importedTypes?.forEach((type, name) => result.set(name, type));
        return result;
    }

    /**
     * Packages which may start a qualified name, e.g. java, robot, mylib
     */
    getTopLevelPackages(module: JavaBaseModule): JavaPackage[] {
        let scope = TypeNameResolver.scopeOf(module);
        let packages: JavaPackage[] = [];
        let add = (store: JavaTypeStore | undefined) => {
            store?.getTopLevelPackages().forEach(p => { if (!p.identifier.startsWith("#")) packages.push(p) });
        };
        add(this.#libraryModuleManager?.typestore);
        if (scope == 0) {
            add(this.moduleManager.typestore);
            add(this.#exportsTypestore);
        } else {
            let libraryPackage = this.moduleManager.typestore.getType(libraryKeyPrefix(scope));
            if (libraryPackage instanceof JavaPackage) {
                libraryPackage.childrenList.forEach(c => { if (c instanceof JavaPackage) packages.push(c) });
            }
        }
        return packages;
    }

    /**
     * Resolves a qualified name like "java.util.ArrayList" or "mylib.Graph" as seen from the given module
     */
    findByQualifiedName(qualifiedName: string, module: JavaBaseModule): JavaType | undefined {
        let identifiers = qualifiedName.split(".").map(id => <ASTNodeWithIdentifier>{ identifier: id, identifierRange: undefined });
        let found = this.findFirstTypeWhichIsNoPackage(identifiers, module);
        if (!found) return undefined;
        let type: JavaType | undefined = found.type;
        for (let i = found.nextIndex; i < identifiers.length && type; i++) {
            type = type.getChildTypeByIdentifier(identifiers[i].identifier);
        }
        return type;
    }

}
