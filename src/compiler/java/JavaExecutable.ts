import { JCM } from "./language/JavaCompilerMessages.ts";
import { JavaModuleManager } from "./module/JavaModuleManager.ts";
import { JavaLibraryModuleManager } from "./module/libraries/JavaLibraryModuleManager.ts";
import { JavaClass } from "./types/JavaClass.ts";
import { JavaMethod } from "./types/JavaMethod.ts";
import { NonPrimitiveType } from "./types/NonPrimitiveType.ts";
import { Error } from "../common/Error.ts";
import { KlassObjectRegistry } from "../common/interpreter/StepFunction.ts";
import { EmptyRange } from "../common/range/Range.ts";
import { TokenType } from "./TokenType.ts";
import type { ASTClassDefinitionNode, ASTEnumDefinitionNode, ASTInterfaceDefinitionNode, TypeScope } from "./parser/AST.ts";
import { Executable } from "../common/Executable.ts";
import type { Interpreter } from "../common/interpreter/Interpreter.ts";
import type { Scheduler } from "../common/interpreter/Scheduler.ts";
import { JavaRuntime } from "./runtime/JavaRuntime.ts";
import { JavaThread } from "./runtime/JavaThread.ts";
import { JavaTypeWithInstanceInitializer } from "./types/JavaTypeWithInstanceInitializer.ts";


type TypeDeclarationNode = ASTClassDefinitionNode | ASTEnumDefinitionNode | ASTInterfaceDefinitionNode;

export class JavaExecutable extends Executable {
    
    
    #testClassToTestMethodMap?: Map<JavaClass, JavaMethod[]>
    
    constructor(public classObjectRegistry: KlassObjectRegistry,
        public moduleManager: JavaModuleManager,
        public libraryModuleManager: JavaLibraryModuleManager,
        public globalErrors: Error[]
    ) {
        super(classObjectRegistry, globalErrors);
        const declarations = this.#typeDeclarations();
        this.#setupStaticInitializationSequence(declarations, globalErrors);
        this.#setupDIInitializationSequence(declarations);
    }
    
    public getModuleManager(): JavaModuleManager {
        return this.moduleManager;
    }

    createThread(scheduler: Scheduler, name: string, initialStack?: any[]): JavaThread {
        return new JavaThread(scheduler, name, initialStack);
    }

    getLanguageRuntime(interpreter: Interpreter): JavaRuntime {
        return JavaRuntime.of(interpreter);
    }

    initializeClassObjects() {
        for (const runtimeClass of Object.values(this.classObjectRegistry)) {
            if (runtimeClass.type instanceof JavaTypeWithInstanceInitializer) runtimeClass.type.initClassObject();
        }
    }

    /**
     * Declarations of the classes, interfaces and enums of the modules without errors, nested types included (outer
     * types before inner types). Anonymous classes have neither static initializers nor @Instance annotations.
     */
    #typeDeclarations(): TypeDeclarationNode[] {
        const declarations: TypeDeclarationNode[] = [];
        const collect = (scope: TypeScope) => {
            for (const node of scope.innerTypes) {
                if (node.isAnonymousInnerType || !node.resolvedType) continue;
                declarations.push(node);
                collect(node);
            }
        };

        for (const module of this.moduleManager.getModules()) {
            if (module.ast && !module.hasErrors()) collect(module.ast);
        }

        return declarations;
    }

    /**
     * Static initializers of all types: a static initializer which reads static fields of other types runs after their
     * static initializers (see TermCodeGenerator.registerStaticFieldRead), otherwise they run in the order of
     * declaration.
     */
    #setupStaticInitializationSequence(declarations: TypeDeclarationNode[], errors: Error[]) {
        const classesToInitialize: NonPrimitiveType[] = declarations.map(node => node.resolvedType!);

        this.staticInitializationSequence = [];

        let done: boolean = false;
        while (!done && classesToInitialize.length > 0) {
            done = true;

            for (let i = 0; i < classesToInitialize.length; i++) {
                const cti = classesToInitialize[i];

                // does class depend on other class whose static initializer hasn't run yet?
                let dependsOnOthers: boolean = false;
                for (const cti1 of classesToInitialize) {
                    if (cti1 != cti && cti.staticConstructorsDependOn.get(cti1)) {
                        dependsOnOthers = true;
                        break;
                    }
                }

                if (!dependsOnOthers) {
                    if (cti.staticInitializer && cti.staticInitializer.stepsSingle.length > 0) {
                        this.staticInitializationSequence.push({
                            klass: cti.runtimeClass,
                            program: cti.staticInitializer
                        })
                    }
                    const index = classesToInitialize.indexOf(cti);
                    if (index >= 0) classesToInitialize.splice(index, 1);
                    i--;    // i++ follows immediately (end of for-loop)
                    done = false;
                }
            }
        }

        if (classesToInitialize.length > 0) {
            // cyclic references! => stop with error message
            const errorWithId = JCM.cyclicReferencesAmongStaticVariables(classesToInitialize.map(c => c.identifier).join(", "));
            errors.push({ message: errorWithId.message, id: errorWithId.id, level: "error", range: EmptyRange.instance });
        }
    }

    /**
     * Programs which create the objects of the classes annotated with @Instance("name"). They run after the static
     * initializers. An object is created after the objects which get injected into its fields (@Inject("name")):
     * DIValidator reports cyclic dependencies.
     */
    #setupDIInitializationSequence(declarations: TypeDeclarationNode[]) {
        const diDeclarations = declarations.filter(node => (node.resolvedType!.diInitializer?.stepsSingle.length ?? 0) > 0);
        const byInstanceName = new Map(diDeclarations.map(node => [node.resolvedType!.diInstanceName, node]));

        const sorted: TypeDeclarationNode[] = [];
        const visited = new Set<TypeDeclarationNode>();

        const visit = (node: TypeDeclarationNode) => {
            if (visited.has(node)) return;
            visited.add(node);

            for (const fieldOrInit of node.fieldsOrInstanceInitializers) {
                if (fieldOrInit.kind != TokenType.fieldDeclaration) continue;
                const instanceName = fieldOrInit.annotations?.find(a => a.identifier === "Inject")?.parameter;
                const injected = instanceName ? byInstanceName.get(instanceName) : undefined;
                if (injected) visit(injected);
            }

            sorted.push(node);
        };

        diDeclarations.forEach(visit);

        for (const node of sorted) {
            const type = node.resolvedType!;
            this.staticInitializationSequence.push({
                klass: type.runtimeClass!,
                program: type.diInitializer!
            });
        }
    }

    hasTests(): boolean {
        if(!this.#testClassToTestMethodMap) this.getTestMethods();
        return this.#testClassToTestMethodMap.size > 0;
    }

    getTestMethods(): Map<JavaClass, JavaMethod[]> {
        if (this.#testClassToTestMethodMap) return this.#testClassToTestMethodMap;
        this.#testClassToTestMethodMap = new Map();
        // test methods of user libraries are ignored in workspaces which use them
        for (const module of this.moduleManager.getWorkspaceModules()) {
            for (const type of module.types) {
                if (type instanceof JavaClass) {
                    const testMethods2 = type.getOwnMethods()
                        .filter(m => !m.isConstructor && m.hasAnnotation("Test") && m.returnParameterType?.identifier == "void" && m.parameters.length == 0);

                    if(testMethods2.length == 0) continue;

                    let list = this.#testClassToTestMethodMap.get(type);
                    if(!list){
                        list = [];
                        this.#testClassToTestMethodMap.set(type, list);
                    }
                    list.push(...testMethods2);
                }
            }
        }

        return this.#testClassToTestMethodMap;
    }

}