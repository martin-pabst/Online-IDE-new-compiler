import { currentLanguageId } from "../../../tools/language/LanguageManager";
import type { ClassDiagramClass, ClassDiagramField, ClassDiagramMethod, ClassDiagramProvider, ClassDiagramRelation, ClassDiagramRelationType, ClassDiagramSourcePosition, ClassDiagramVisibility } from "../../common/classdiagram/ClassDiagramProvider";
import type { CompilerFile } from "../../common/module/CompilerFile";
import type { CompilerWorkspace } from "../../common/module/CompilerWorkspace";
import { getExplicitPythonModuleStub } from "../languageserver/PythonLibraryStubs";
import type { PythonCompiler } from "../PythonCompiler";
import { lastPart, scanPythonClasses, type PyClass, type PyClassModule, type PyField, type PyMethod, type PyPosition } from "./PythonClassScanner";

/**
 * A module whose classes the diagram may show: a python file of the workspace or the stub of a library module
 */
type SourceModule = {
    /** dotted module name as in an import statement ("sub.ball", "graphics2d") */
    name: string,
    scan: PyClassModule,
    /** undefined for library modules */
    file?: CompilerFile,
    /** see ClassDiagramClass.fileName */
    fileName: string,
    /** classes by qualified name ("Ball", "Outer.Inner") */
    classes: Map<string, ClassRef>
};

type ClassRef = {
    cls: PyClass,
    module: SourceModule,
    /** "Ball", "Outer.Inner" */
    qualifiedName: string
};

/**
 * Result of resolving a name: a class of the workspace or of a library, or (unresolved) the dotted name with
 * aliases replaced
 */
type Resolved = { ref: ClassRef } | { unresolved: string };

/** bases which aren't shown as boxes (they say what kind of class it is) */
const SPECIAL_BASES = new Set(["object", "Generic", "Protocol", "ABC", "Enum", "IntEnum", "StrEnum", "Flag", "IntFlag",
    "ReprEnum", "NamedTuple", "TypedDict", "Any"]);
const ENUM_BASES = new Set(["Enum", "IntEnum", "StrEnum", "Flag", "IntFlag", "ReprEnum"]);

/** dotted names in type hints ("dict[str, list[sub.Ball]]" -> dict, str, list, sub.Ball) */
const DOTTED_NAMES = /[\p{L}_][\p{L}\p{N}_]*(?:\.[\p{L}_][\p{L}\p{N}_]*)*/gu;

/**
 * Classes of a python workspace for the class diagram (see ClassDiagramProvider). They are found statically by
 * PythonClassScanner (no code is executed): classes of all python files (also nested classes, named "Outer.Inner"),
 * with
 *  - attributes: assigned in the class body or as attribute of self in methods, properties (@property); type: type
 *    hint or the type of the assigned value (see PythonClassScanner),
 *  - methods: without the parameter self/cls; __init__ is the constructor; @overload variants instead of the
 *    implementation,
 *  - visibility by naming convention: _name protected, __name private, otherwise public,
 *  - stereotypes: subclasses of typing.Protocol are interfaces (other classes realize them), subclasses of Enum are
 *    enumerations, classes with abstract methods (@abstractmethod) or ABC as base/ABCMeta as metaclass are
 *    abstract,
 *  - relations: inheritance (realization for protocols), composition for each class named in the type of an
 *    attribute (list[Ball] -> Ball).
 * Names are resolved like python does: classes of the same file, imported classes (also with alias, module.Class,
 * star imports), otherwise any class of the workspace with this name.
 *
 * System classes are the classes of the IDE's libraries (graphics2d, system, Graphics and Games: their stubs, see
 * getExplicitPythonModuleStub) which the workspace's classes extend or use as type of an attribute (directly or via
 * other system classes), and as empty boxes the other base classes (e.g. Exception, pygame.sprite.Sprite).
 */
export class PythonClassDiagramProvider implements ClassDiagramProvider {

    /** like python's type hints: "name: str" */
    readonly typeConvention = "pascal";

    /** scanned library stubs (module name -> stub scan, null if the module has no stub) */
    static #libraryModules: Map<string, SourceModule | null> = new Map();
    static #libraryModulesLanguage?: string;

    #workspaceModules: SourceModule[] = [];
    #withSystemClasses: boolean = false;

    constructor(private compiler: PythonCompiler) {
    }

    async getClasses(workspace: CompilerWorkspace, options: { withSystemClasses: boolean }): Promise<ClassDiagramClass[] | undefined> {
        const files = workspace.getFiles();
        const runFiles = this.compiler.getPythonRunFiles().filter(runFile => files.includes(runFile.file));
        // the workspace hasn't been compiled yet
        if (runFiles.length == 0 && files.some(file => !(<{ isFolder?: boolean }>file).isFolder)) return undefined;

        this.#withSystemClasses = options.withSystemClasses;
        this.#workspaceModules = runFiles.filter(runFile => !runFile.file.isHiddenFromUser()).map(runFile => PythonClassDiagramProvider.#sourceModule(
            runFile.path.replace(/\.py$/, "").replace(/\//g, "."), runFile.module!.getClassScan(), runFile.displayPath, runFile.file));

        const refs: ClassRef[] = this.#workspaceModules.flatMap(module => Array.from(module.classes.values()));

        // system classes: classes of libraries and other bases (placeholders), each one only once
        const placeholders: Map<string, ClassDiagramClass> = new Map();
        if (options.withSystemClasses) {
            for (let i = 0; i < refs.length; i++) {
                const ref = refs[i];
                for (const base of this.#bases(ref)) {
                    if ("ref" in base) {
                        if (!refs.includes(base.ref)) refs.push(base.ref);
                    } else if (!placeholders.has(base.unresolved)) {
                        placeholders.set(base.unresolved, this.#placeholder(base.unresolved));
                    }
                }
                for (const part of this.#compositionTargets(ref)) {
                    if (!refs.includes(part)) refs.push(part);
                }
            }
        }

        const diagramClasses: Map<ClassRef, ClassDiagramClass> = new Map();
        for (const ref of refs) {
            diagramClasses.set(ref, this.#toDiagramClass(ref));
        }
        for (const ref of refs) {
            diagramClasses.get(ref)!.relations = this.#relations(ref, diagramClasses, placeholders);
        }

        return [...refs.map(ref => diagramClasses.get(ref)!), ...placeholders.values()];
    }

    // ----------------------------- boxes -----------------------------

    #toDiagramClass(ref: ClassRef): ClassDiagramClass {
        const cls = ref.cls;
        const file = ref.module.file;
        const position = (p: PyPosition): ClassDiagramSourcePosition | undefined => file ? {
            file: file, range: { startLineNumber: p.line, startColumn: p.column, endLineNumber: p.line, endColumn: p.endColumn }
        } : undefined;

        const isProtocol = this.#isProtocol(ref);
        const isEnum = this.#isEnum(ref, new Set());
        const isAbstract = isProtocol || this.#isAbstract(ref);

        const fields: ClassDiagramField[] = cls.fields.map(field => ({
            identifier: field.name,
            // the values of enum members aren't their type
            type: isEnum ? undefined : this.#fieldType(field, ref),
            visibility: visibility(field.name),
            tooltip: field.declaration,
            position: position(field.position)
        }));

        const methods: ClassDiagramMethod[] = [];
        const overloaded = new Set(cls.methods.filter(m => hasDecorator(m, "overload")).map(m => m.name));
        for (const method of cls.methods) {
            const decorators = method.decorators;
            if (overloaded.has(method.name) && !hasDecorator(method, "overload")) continue;
            // @x.setter, @x.deleter: the property x is shown as attribute
            if (decorators.some(d => d.includes(".") && ["setter", "deleter", "getter"].includes(lastPart(d)))) continue;

            if (hasDecorator(method, "property") || hasDecorator(method, "cached_property")) {
                if (fields.some(f => f.identifier == method.name)) continue;
                fields.push({
                    identifier: method.name,
                    type: method.returnAnnotation,
                    visibility: visibility(method.name),
                    tooltip: withDocstring("@property\n" + method.declaration, method.docstring),
                    position: position(method.position)
                });
                continue;
            }

            const isConstructor = method.name == "__init__";
            const isStatic = hasDecorator(method, "staticmethod");
            methods.push({
                identifier: method.name,
                visibility: visibility(method.name),
                isConstructor: isConstructor,
                isAbstract: isProtocol || hasDecorator(method, "abstractmethod"),
                parameters: method.parameters.slice(isStatic ? 0 : 1).map(p => ({ identifier: p.name, type: p.annotation })),
                returnType: isConstructor ? undefined : method.returnAnnotation,
                returnsNothing: method.returnAnnotation == "None",
                tooltip: withDocstring(method.declaration, method.docstring),
                position: position(method.position)
            });
        }

        return {
            identifier: ref.qualifiedName,
            fileName: ref.module.fileName,
            stereotype: isProtocol ? "interface" : isEnum ? "enumeration" : isAbstract ? "abstract" : undefined,
            isAbstract: isAbstract,
            isSystemClass: file == null,
            tooltip: withDocstring(cls.declaration, cls.docstring),
            position: position(cls.position),
            fields: fields,
            methods: methods,
            relations: []
        };
    }

    /**
     * Box of a base class that is neither a class of the workspace nor of a library with stub (system class
     * without members)
     */
    #placeholder(dottedName: string): ClassDiagramClass {
        const dot = dottedName.lastIndexOf(".");
        return {
            identifier: lastPart(dottedName),
            fileName: dot < 0 ? "builtins" : dottedName.substring(0, dot),
            isAbstract: false,
            isSystemClass: true,
            tooltip: dottedName,
            fields: [],
            methods: [],
            relations: []
        };
    }

    /**
     * Type hint of the attribute or the type of its value; list[Ball] for "self.balls = []" with
     * "self.balls.append(Ball())"
     */
    #fieldType(field: PyField, ref: ClassRef): string | undefined {
        if (field.annotation) return field.annotation;
        let type: string | undefined;
        const valueType = field.valueType;
        if (valueType) type = "type" in valueType ? valueType.type : this.#calleeTypeName(valueType.callee, ref);
        if (field.elementCallees.length > 0 && (type == "list" || type == "set")) {
            const elementTypes = field.elementCallees.map(callee => this.#calleeTypeName(callee, ref)).filter(t => t != null);
            if (elementTypes.length > 0) type += "[" + elementTypes.join(" | ") + "]";
        }
        return type;
    }

    /**
     * Ball(...) creates a Ball if Ball is a class, which it is if it's one of the workspace's or library classes or
     * if it starts with an uppercase letter (pygame.Rect(...)); undefined for other callees (functions)
     */
    #calleeTypeName(callee: string, ref: ClassRef): string | undefined {
        const resolved = this.#resolve(callee, ref.module, ref);
        if ("ref" in resolved) return resolved.ref.qualifiedName;
        return /^\p{Lu}/u.test(lastPart(callee)) ? callee : undefined;
    }

    // ----------------------------- relations -----------------------------

    #relations(ref: ClassRef, diagramClasses: Map<ClassRef, ClassDiagramClass>, placeholders: Map<string, ClassDiagramClass>): ClassDiagramRelation[] {
        const relations: ClassDiagramRelation[] = [];
        const add = (type: ClassDiagramRelationType, target: ClassDiagramClass | undefined) => {
            if (target == null || relations.some(r => r.type == type && r.target == target)) return;
            relations.push({ type, target });
        }

        const isProtocol = this.#isProtocol(ref);
        for (const base of this.#bases(ref)) {
            if ("ref" in base) {
                add(this.#isProtocol(base.ref) && !isProtocol ? "realization" : "inheritance", diagramClasses.get(base.ref));
            } else {
                add("inheritance", placeholders.get(base.unresolved));
            }
        }
        for (const part of this.#compositionTargets(ref)) {
            add("composition", diagramClasses.get(part));
        }
        return relations;
    }

    /**
     * Base classes which get a box (if the diagram shows them): all except object, Generic, Protocol, ABC, Enum, ...
     */
    #bases(ref: ClassRef): Resolved[] {
        const bases: Resolved[] = [];
        for (const base of ref.cls.bases) {
            const resolved = this.#resolve(base, ref.module, ref);
            if ("ref" in resolved) {
                if (resolved.ref != ref) bases.push(resolved);
            } else if (!SPECIAL_BASES.has(lastPart(resolved.unresolved))) {
                bases.push(resolved);
            }
        }
        return bases;
    }

    /**
     * Classes named in the types of the attributes (type hint or type of the value, element types): the parts of
     * a composition. Properties don't count.
     */
    #compositionTargets(ref: ClassRef): ClassRef[] {
        const targets: ClassRef[] = [];
        const add = (name: string) => {
            const resolved = this.#resolve(name, ref.module, ref);
            if ("ref" in resolved && !targets.includes(resolved.ref)) targets.push(resolved.ref);
        }
        for (const field of ref.cls.fields) {
            const valueType = field.valueType;
            const types = [field.annotation, valueType && "type" in valueType ? valueType.type : undefined];
            for (const type of types) {
                // no names in strings (Literal["red"])
                if (type) type.replace(/(["']).*?\1/g, "").match(DOTTED_NAMES)?.forEach(add);
            }
            if (valueType && "callee" in valueType) add(valueType.callee);
            field.elementCallees.forEach(add);
        }
        return targets;
    }

    // ----------------------------- kinds of classes -----------------------------

    #isProtocol(ref: ClassRef): boolean {
        return ref.cls.bases.some(base => {
            const resolved = this.#resolve(base, ref.module, ref);
            return "unresolved" in resolved && lastPart(resolved.unresolved) == "Protocol";
        });
    }

    #isEnum(ref: ClassRef, visited: Set<ClassRef>): boolean {
        if (visited.has(ref)) return false;
        visited.add(ref);
        return ref.cls.bases.some(base => {
            const resolved = this.#resolve(base, ref.module, ref);
            return "ref" in resolved ? this.#isEnum(resolved.ref, visited) : ENUM_BASES.has(lastPart(resolved.unresolved));
        });
    }

    #isAbstract(ref: ClassRef): boolean {
        if (ref.cls.metaclass && lastPart(ref.cls.metaclass) == "ABCMeta") return true;
        if (ref.cls.methods.some(m => hasDecorator(m, "abstractmethod"))) return true;
        return ref.cls.bases.some(base => {
            const resolved = this.#resolve(base, ref.module, ref);
            return "unresolved" in resolved && lastPart(resolved.unresolved) == "ABC";
        });
    }

    // ----------------------------- names -----------------------------

    /**
     * Resolves a dotted name used in module (in the class context, if given): see class comment
     */
    #resolve(name: string, module: SourceModule, context?: ClassRef, depth: number = 0): Resolved {
        const dot = name.indexOf(".");
        const head = dot < 0 ? name : name.substring(0, dot);
        const imported = module.scan.aliases.get(head);

        if (imported === undefined) {
            // nested class of the context class or one of its outer classes, then classes of the module
            let prefix = context?.qualifiedName;
            while (prefix) {
                const nested = module.classes.get(prefix + "." + name);
                if (nested) return { ref: nested };
                prefix = prefix.includes(".") ? prefix.substring(0, prefix.lastIndexOf(".")) : undefined;
            }
            const local = module.classes.get(name);
            if (local) return { ref: local };

            for (const starModule of module.scan.starImports) {
                const found = this.#findInModule(starModule, name, depth);
                if (found) return { ref: found };
            }

            if (dot < 0) {
                // a class of the workspace with this name (imports may be unusual or incomplete)
                for (const workspaceModule of this.#workspaceModules) {
                    const ref = workspaceModule.classes.get(name);
                    if (ref) return { ref: ref };
                }
                return { unresolved: name };
            }
        }

        // module.Class, package.module.Class, module.Outer.Inner
        const fullName = imported === undefined ? name : imported + (dot < 0 ? "" : name.substring(dot));
        const parts = fullName.split(".");
        for (let i = parts.length - 1; i >= 1; i--) {
            const found = this.#findInModule(parts.slice(0, i).join("."), parts.slice(i).join("."), depth);
            if (found) return { ref: found };
        }
        return { unresolved: fullName };
    }

    /**
     * Class className of the module moduleName, also if the module imports it from another module
     */
    #findInModule(moduleName: string, className: string, depth: number): ClassRef | undefined {
        const module = this.#findModule(moduleName);
        if (!module) return undefined;
        const ref = module.classes.get(className);
        if (ref) return ref;
        if (depth > 5) return undefined;
        // re-exported: "from spritelibrary import SpriteLibrary" in graphics2d
        const head = className.split(".")[0];
        if (!module.scan.aliases.has(head) && module.scan.starImports.length == 0) return undefined;
        const resolved = this.#resolve(className, module, undefined, depth + 1);
        return "ref" in resolved ? resolved.ref : undefined;
    }

    /**
     * A module of the workspace (relative imports and imports from inside packages are matched by the end of the
     * module name), otherwise the stub of a library module
     */
    #findModule(moduleName: string): SourceModule | undefined {
        moduleName = moduleName.replace(/^\.+/, "");
        if (moduleName == "") return undefined;
        const workspaceModule = this.#workspaceModules.find(m => m.name == moduleName) ??
            this.#workspaceModules.find(m => m.name.endsWith("." + moduleName));
        if (workspaceModule) return workspaceModule;
        return this.#withSystemClasses ? PythonClassDiagramProvider.#libraryModule(moduleName) : undefined;
    }

    static #libraryModule(moduleName: string): SourceModule | undefined {
        // the stubs' docstrings are in the user's language
        if (PythonClassDiagramProvider.#libraryModulesLanguage != currentLanguageId) {
            PythonClassDiagramProvider.#libraryModules.clear();
            PythonClassDiagramProvider.#libraryModulesLanguage = currentLanguageId;
        }
        let module = PythonClassDiagramProvider.#libraryModules.get(moduleName);
        if (module === undefined) {
            const stub = getExplicitPythonModuleStub(moduleName);
            module = stub ? PythonClassDiagramProvider.#sourceModule(moduleName, scanPythonClasses(stub), moduleName) : null;
            PythonClassDiagramProvider.#libraryModules.set(moduleName, module);
        }
        return module ?? undefined;
    }

    static #sourceModule(name: string, scan: PyClassModule, fileName: string, file?: CompilerFile): SourceModule {
        const module: SourceModule = { name: name, scan: scan, file: file, fileName: fileName, classes: new Map() };
        const add = (cls: PyClass, prefix: string) => {
            const qualifiedName = prefix + cls.name;
            // the first class of a name counts (a later one replaces it at runtime, but the first one comes first in the editor)
            if (!module.classes.has(qualifiedName)) module.classes.set(qualifiedName, { cls: cls, module: module, qualifiedName: qualifiedName });
            cls.classes.forEach(inner => add(inner, qualifiedName + "."));
        }
        scan.classes.forEach(cls => add(cls, ""));
        return module;
    }

}

function hasDecorator(method: PyMethod, name: string): boolean {
    return method.decorators.some(d => lastPart(d) == name);
}

/**
 * Naming convention: __name private (name mangling), _name protected, otherwise public (also __dunder__ methods)
 */
function visibility(name: string): ClassDiagramVisibility {
    if (name.startsWith("__") && !name.endsWith("__")) return "private";
    if (name.startsWith("_") && !name.endsWith("__")) return "protected";
    return "public";
}

function withDocstring(declaration: string, docstring: string | undefined): string {
    return docstring ? declaration + "\n\n" + docstring : declaration;
}
