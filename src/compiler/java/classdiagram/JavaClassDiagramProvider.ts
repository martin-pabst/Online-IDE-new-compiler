import type { ClassDiagramClass, ClassDiagramField, ClassDiagramMethod, ClassDiagramProvider, ClassDiagramRelation, ClassDiagramRelationType, ClassDiagramSourcePosition, ClassDiagramVisibility } from "../../common/classdiagram/ClassDiagramProvider";
import type { Compiler } from "../../common/Compiler";
import type { CompilerWorkspace } from "../../common/module/CompilerWorkspace";
import type { IRange } from "../../common/range/Range";
import type { JavaCompiledModule } from "../module/JavaCompiledModule";
import { SystemModule } from "../runtime/system/SystemModule";
import { TokenType } from "../TokenType";
import { JavaArrayType } from "../types/JavaArrayType";
import { IJavaClass, JavaClass, ParameterizedClassType } from "../types/JavaClass";
import { IJavaInterface, JavaInterface, ParameterizedInterfaceType } from "../types/JavaInterface";
import type { JavaType } from "../types/JavaType";
import type { Visibility } from "../types/Visibility";

type DiagramType = IJavaClass | IJavaInterface;

/**
 * Classes and interfaces of a Java workspace for the class diagram (see ClassDiagramProvider). Enums and the
 * main class aren't shown. System classes are the classes of SystemModule which the workspace's classes extend,
 * implement or use as type of a field (directly or via other system classes), except Object and Class.
 */
export class JavaClassDiagramProvider implements ClassDiagramProvider {

    /**
     * Fields whose type has one of these in its name (e.g. ArrayList<Ball>) are compositions with the type
     * argument (Ball) instead of the type itself.
     */
    static aggregatingClassIdentifiers: string[] = ["list", "set", "menge", "tree", "baum"];

    readonly typeConvention = "java";

    constructor(private compiler: Compiler) {
    }

    async getClasses(workspace: CompilerWorkspace, options: { withSystemClasses: boolean }): Promise<ClassDiagramClass[] | undefined> {

        let anyTypelistThere: boolean = false;
        let types: DiagramType[] = [];
        let usedSystemClasses: Set<DiagramType> = new Set();

        for (let file of workspace.getFiles()) {
            if (file.isHiddenFromUser()) continue;
            let module = <JavaCompiledModule>this.compiler.findModuleByFile(file);
            let typeList = module?.types;
            if (typeList == null) continue;
            anyTypelistThere = true;

            for (let type of typeList) {
                if (!(type instanceof JavaClass || type instanceof JavaInterface) || type.isMainClass) continue;
                types.push(type);
                if (options.withSystemClasses) {
                    this.registerUsedSystemClasses(type, usedSystemClasses);
                }
            }
        }

        if (!anyTypelistThere) return undefined;

        if (options.withSystemClasses) {
            // recursively register system classes that are used by other system classes
            let inspectedUsedSystemClasses: Set<DiagramType> = new Set();

            while (inspectedUsedSystemClasses.size < usedSystemClasses.size) {
                let typesToInspect = usedSystemClasses.difference(inspectedUsedSystemClasses);
                inspectedUsedSystemClasses = new Set(usedSystemClasses);

                for (let usc of typesToInspect) {
                    this.registerUsedSystemClasses(usc, usedSystemClasses);
                }
            }

            types.push(...usedSystemClasses);
        }

        let diagramClasses: Map<DiagramType, ClassDiagramClass> = new Map();
        for (let type of types) {
            diagramClasses.set(type, this.toDiagramClass(type));
        }
        for (let type of types) {
            diagramClasses.get(type).relations = this.getRelations(type, diagramClasses);
        }

        return types.map(type => diagramClasses.get(type));
    }

    /**
     * Classes of user libraries are shown like system classes
     */
    static isSystemOrLibraryType(type: DiagramType): boolean {
        return type.module instanceof SystemModule || !!(<JavaCompiledModule>type.module)?.userLibrary;
    }

    private toDiagramClass(klass: DiagramType): ClassDiagramClass {

        let isSystemClass = JavaClassDiagramProvider.isSystemOrLibraryType(klass);
        let isInterface = klass instanceof IJavaInterface;
        let isAbstract = isInterface || (<IJavaClass>klass).isAbstract();

        let position = (identifierRange: IRange): ClassDiagramSourcePosition | undefined =>
            isSystemClass ? undefined : { file: klass.module.file, range: identifierRange };

        let fields: ClassDiagramField[] | undefined;
        if (klass instanceof JavaClass) {
            fields = klass.getFields().filter(field => field.type?.identifier != 'Class' && !field.isHiddenAlias).map(field => ({
                identifier: field.identifier,
                type: field.type?.toString(),
                visibility: this.getVisibility(field.visibility),
                tooltip: field.getDeclaration(),
                position: position(field.identifierRange)
            }));
        }

        let hiddenSignatures: string[] = ["string toJson()", klass.identifier + " fromJson(string)"];
        let methods: ClassDiagramMethod[] = klass.getOwnMethods()
            .filter(m => hiddenSignatures.indexOf(m.getSignature()) < 0)
            // implicit accessors and canonical constructor of records
            .filter(m => !m.isImplicit)
            .filter(m => !m.isConstructor || m.identifier == klass.identifier)
            .map(m => {
                // constructors have the class as returnParameterType
                let returnType = m.isConstructor ? undefined : m.returnParameterType?.toString();
                return {
                    identifier: m.identifier,
                    visibility: this.getVisibility(m.visibility),
                    isConstructor: m.isConstructor,
                    isAbstract: isInterface || m.isAbstract,
                    parameters: m.parameters.map(p => ({ identifier: p.identifier, type: p.type.toString() })),
                    returnType: returnType,
                    returnsNothing: returnType === "void",
                    tooltip: m.getDeclaration(),
                    position: position(m.identifierRange)
                }
            });

        return {
            identifier: klass.identifier,
            fileName: klass.module.file.name,
            stereotype: isInterface ? "interface" : isAbstract ? "abstract" : klass instanceof JavaClass && klass.isRecord() ? "record" : undefined,
            isAbstract: isAbstract,
            isSystemClass: isSystemClass,
            tooltip: klass.getDeclaration(),
            position: position(klass.identifierRange),
            fields: fields,
            methods: methods,
            relations: []
        };
    }

    private getVisibility(visibility: Visibility): ClassDiagramVisibility | undefined {
        switch (visibility) {
            case TokenType.keywordPrivate: return "private";
            case TokenType.keywordProtected: return "protected";
            case TokenType.keywordPublic: return "public";
        }
        return undefined;
    }

    /**
     * Relations of klass to types which are among the diagram's classes: superclass, implemented interfaces and
     * compositions of a class, extended interfaces of an interface (inheritance).
     */
    private getRelations(klass: DiagramType, diagramClasses: Map<DiagramType, ClassDiagramClass>): ClassDiagramRelation[] {
        let relations: ClassDiagramRelation[] = [];
        let add = (type: ClassDiagramRelationType, targetType: DiagramType) => {
            let target = diagramClasses.get(this.getTypeWithoutGenerics(targetType));
            if (target == null) return;
            if (relations.some(r => r.type == type && r.target == target)) return;
            relations.push({ type, target });
        }

        if (klass instanceof JavaClass) {
            if (klass.getExtends() != null) add("inheritance", klass.getExtends());
            for (let intf of klass.getImplements()) add("realization", intf);
            for (let part of this.getCompositionTypes(klass)) add("composition", part);
        } else if (klass instanceof JavaInterface) {
            for (let intf of klass.getExtends()) add("inheritance", intf);
        }

        return relations;
    }

    /**
     * Adds the system classes which klass extends, implements or uses as type of its parts (compositions).
     */
    private registerUsedSystemClasses(klass: DiagramType, usedSystemClasses: Set<DiagramType>) {
        let add = (type: DiagramType) => {
            if (JavaClassDiagramProvider.isSystemOrLibraryType(type)) usedSystemClasses.add(this.getTypeWithoutGenerics(type));
        }

        if (klass instanceof JavaClass) {
            let ext = klass.getExtends();
            if (ext && ["Object", "Class", "Record"].indexOf(ext.identifier) === -1) add(ext);
            klass.getImplements().forEach(add);
            this.getCompositionTypes(klass).forEach(add);
        } else if (klass instanceof JavaInterface) {
            klass.getExtends().forEach(add);
        }
    }

    private getTypeWithoutGenerics(type: DiagramType): DiagramType {
        if (type instanceof ParameterizedClassType) return type.genericDeclaration;
        if (type instanceof ParameterizedInterfaceType) return type.genericDeclaration;
        return type;
    }

    /**
     * Types of the parts of klass: types of its fields, without arrays (Ball[] -> Ball), with the element type
     * of collections (ArrayList<Ball>, List<Ball> -> Ball, see aggregatingClassIdentifiers) and without type
     * arguments (Box<String> -> Box). Only classes and interfaces (no enums, primitive types, type variables),
     * each one only once.
     */
    private getCompositionTypes(klass: JavaClass): DiagramType[] {

        let types: DiagramType[] = [];

        for (let field of klass.fields) {
            let type: JavaType | undefined = field.type;
            if (!(type instanceof IJavaClass || type instanceof IJavaInterface || type instanceof JavaArrayType)) continue;

            let isAggregatingClass = JavaClassDiagramProvider.aggregatingClassIdentifiers.some(id => field.type?.identifier.toLowerCase().includes(id));

            if (isAggregatingClass && (type instanceof ParameterizedClassType || type instanceof ParameterizedInterfaceType)) {
                type.typeArguments.forEach(v => {
                    if (v instanceof IJavaClass || v instanceof IJavaInterface) {
                        type = v;
                    }
                });
            }

            while (type instanceof JavaArrayType) {
                type = type.elementType;
            }

            if (!(type instanceof IJavaClass || type instanceof IJavaInterface)) continue;
            if (['Class', 'Object'].indexOf(type.identifier) !== -1) continue;

            let declaration = this.getTypeWithoutGenerics(type);
            if (types.indexOf(declaration) < 0) types.push(declaration);
        }

        return types;
    }

}
