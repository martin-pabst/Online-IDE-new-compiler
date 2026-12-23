import { SettingsStore } from "../../../client/settings/SettingsStore.ts";
import { CompilingProgressManager } from "../CompilingProgressManager.ts";
import { TokenType } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule";
import { JavaTypeStore } from "../module/JavaTypeStore";
import { ASTClassDefinitionNode, ASTEnumDefinitionNode, ASTGlobalNode, ASTInterfaceDefinitionNode, TypeScope } from "../parser/AST";
import { JavaClass } from "../types/JavaClass.ts";
import { JavaEnum } from "../types/JavaEnum.ts";
import { JavaInterface } from "../types/JavaInterface.ts";
import { Code } from "./Code";
import { Expr, statement, term } from "./Expr";
import { classObject, constructorCall, DI_INSTANCES } from "./GeneratedCode.ts";
import { InnerClassCodeGenerator } from "./InnerClassCodeGenerator.ts";
import { JavaSymbolTable } from "./JavaSymbolTable.ts";

/**
 * Declaration of a class, interface or enum of the module together with its type
 */
type TypeDeclaration = {
    node: ASTClassDefinitionNode | ASTEnumDefinitionNode | ASTInterfaceDefinitionNode,
    type: JavaClass | JavaEnum | JavaInterface
};

/**
 * Entry point of the code generator: compiles the types declared in one module. The code generator is split into
 * the classes of its inheritance chain BinopCastCodeGenerator (operators, casts) → TermCodeGenerator →
 * PatternCodeGenerator (patterns of instanceof and switch) → StatementCodeGenerator → MemberCodeGenerator (methods,
 * constructors, initializers, implicit members of records) → InnerClassCodeGenerator (anonymous classes, lambda
 * functions) → CodeGenerator (the types of the module).
 */
export class CodeGenerator extends InnerClassCodeGenerator {

    constructor(module: JavaCompiledModule, libraryTypestore: JavaTypeStore, compiledTypesTypestore: JavaTypeStore,
        private progressManager: CompilingProgressManager,
        settingsStore?: SettingsStore
    ) {
        super(module, libraryTypestore, compiledTypesTypestore, settingsStore);
    }

    async start() {
        this.module.programsToCompileToFunctions = [];

        const declarations = this.collectTypeDeclarations(this.module.ast, undefined, []);

        // Phases over all types of the module. The instance initializer of a class has to exist before its
        // constructors are compiled, those of the bodies of enum constants before the static initializer of their
        // enum, which creates the constants' objects (see compileEnumValueConstruction).
        const isEnumConstantBody = (d: TypeDeclaration) => d.type instanceof JavaClass && !!d.type.enumConstantIdentifier;

        for (const d of declarations) if (isEnumConstantBody(d)) this.inScopeOf(d, () => this.compileInstancePart(d));

        for (const d of declarations) this.inScopeOf(d, () => this.compileStaticPart(d));

        for (const d of declarations) if (!isEnumConstantBody(d)) this.inScopeOf(d, () => this.compileInstancePart(d));

        for (const d of declarations) {
            for (const methodNode of d.node.methods) {
                await this.progressManager.interruptIfNeeded();
                this.inScopeOf(d, () => this.compileMethodDeclaration(methodNode, d.type));
            }
        }

        if (this.module.hasDependencyInjectionAnnotations) {
            for (const d of declarations) {
                if (d.type instanceof JavaClass) this.inScopeOf(d, () => this.compileDependencyInjectionInstance(d.node, d.type as JavaClass));
            }
        }
    }

    /**
     * Declarations of the classes, interfaces and enums of a type scope and of the types nested in them (outer types
     * before inner types). Each of them gets its symbol table, whose parent is the one of the enclosing type.
     * Anonymous classes are compiled where they are instantiated (see compileAnonymousInnerClass), except for the
     * bodies of enum constants (nested in their enum). Declarations without type (e.g. duplicates, the error has been
     * reported) are skipped together with the types nested in them.
     */
    private collectTypeDeclarations(scope: TypeScope | undefined, parentSymbolTable: JavaSymbolTable | undefined,
        declarations: TypeDeclaration[]): TypeDeclaration[] {

        for (const node of scope?.innerTypes ?? []) {
            const type = node.resolvedType;
            if (node.isAnonymousInnerType && !(node.kind == TokenType.keywordClass && node.enumConstantIdentifier) || !type) continue;

            node.symbolTable = new JavaSymbolTable(this.module, node.range, false, parentSymbolTable, type);
            // main class of a module with main program: the debugger shows its fields as variables of the main program
            // (see SymbolTableSection), but no object "this"
            if (node.kind == TokenType.keywordClass && node.isMainClass && (<ASTGlobalNode>node.parent)?.mainProgramNode) {
                node.symbolTable.hiddenWhenDebugging = true;
            }

            declarations.push({ node, type });
            this.collectTypeDeclarations(node, node.symbolTable, declarations);
        }

        return declarations;
    }

    /**
     * Compiles inside the scope of the type declaration. Its symbol table is enough: symbol lookup follows the links
     * to the parent tables.
     */
    private inScopeOf<T>(declaration: TypeDeclaration, compile: () => T): T {
        this.pushSymbolTable(declaration.node.symbolTable!);
        try {
            return compile();
        } finally {
            this.popSymbolTable();
        }
    }

    /**
     * Annotations of the type and its static initializer: enum values, initializers of static fields and static
     * initializer blocks. The static initializer's stack frame holds the local variables of the static initializer
     * blocks (there is no this).
     */
    private compileStaticPart(declaration: TypeDeclaration) {
        const { node, type } = declaration;

        if (node.annotations) type.setAnnotations(node.annotations.map(this.compileAnnotation));

        const symbolTable = this.pushAndGetNewSymbolTable(node.range, true);
        const code: Code = [];
        if (node.kind == TokenType.keywordEnum) {
            code.push(...this.compileBody([], undefined, () => this.compileEnumValueConstruction(<JavaEnum>type, node), type));
        }
        code.push(...this.compileInitializerParts(node, type, true));
        this.popSymbolTable();

        type.staticInitializer = this.buildInitializer(code, symbolTable, "staticInitializer");
        node.staticInitializer = type.staticInitializer;
    }

    /**
     * Instance initializer, standard constructors and implicit members of records of a class or enum
     */
    private compileInstancePart(declaration: TypeDeclaration) {
        const { node, type } = declaration;
        if (node.kind == TokenType.keywordInterface || type instanceof JavaInterface) return;

        this.compileInstanceInitializer(node, type);
        if (type instanceof JavaClass) {
            this.compileStandardConstructors(type);
            this.compileImplicitRecordMembers(type);
        }
    }

    /**
     * Code which creates the enum values: the first part of the static initializer of an enum
     */
    private compileEnumValueConstruction(javaEnum: JavaEnum, enumDeclNode: ASTEnumDefinitionNode): Code {

        const enumClass = classObject(javaEnum);
        const code: Code = [`${enumClass}.values = [];\n`];

        let parameterlessConstructor = javaEnum.methods.find(m => m.isConstructor && m.parameters.length == 0);

        // the ordinal of a value is its position in the declaration, even if a value before it has errors
        enumDeclNode.valueNodes.forEach((valueNode, ordinal) => {
            let field = javaEnum.fields.find(f => f.identifier == valueNode.identifier);
            if (!field) return;

            // constant with body: its object is an instance of the body's class (see JavaClass.enumConstantIdentifier)
            let bodyClass = valueNode.body?.resolvedType;
            let newObjectSnippet: Expr | undefined = bodyClass ?
                term(`new ${classObject(bodyClass)}("${valueNode.identifier}", ${ordinal})`, javaEnum, valueNode.range) : undefined;

            // find suitable constructor and invoke it!
            let callConstructorSnippet: Expr;
            if (valueNode.parameterValues.length > 0 || parameterlessConstructor) {

                let parameterSnippets = <Expr[]>valueNode.parameterValues.map(pv => this.compileTerm(pv));
                if (parameterSnippets.some(sn => (!sn || !sn.type))) return; // errors in the arguments have been reported

                let constructor = this.searchMethod(javaEnum.identifier, javaEnum, parameterSnippets.map(sn => sn!.type!), true, false, false, valueNode.range).best;
                if (!constructor) {
                    this.pushError(JCM.cantFindConstructor(), "error", valueNode);
                    return;
                }

                callConstructorSnippet = this.invokeConstructor(parameterSnippets, constructor, javaEnum, valueNode, newObjectSnippet, valueNode.identifier, ordinal);
            } else {
                callConstructorSnippet = newObjectSnippet ?? term(`new ${enumClass}("${valueNode.identifier}", ${ordinal})`);
            }
            let constant = `${enumClass}["${field.getInternalName()}"]`;
            code.push(...statement(callConstructorSnippet,
                value => `${enumClass}.values.push(${constant} = ${value});\n`, valueNode.range));

            // as in the constructor of an anonymous class: the instance initializer of the body runs after the
            // constructor of the enum
            if (bodyClass) code.push(...this.instanceInitializerCall(bodyClass, constant));
        });

        return code;
    }

    /**
     * Program which creates the object of a class annotated with @Instance("name"). The objects are created after the
     * static initializers have run (see JavaExecutable.setupDIInitializationSequence) and are injected into fields
     * annotated with @Inject("name") (see MemberCodeGenerator.dependencyInjectionCode).
     */
    private compileDependencyInjectionInstance(node: ASTClassDefinitionNode | ASTEnumDefinitionNode | ASTInterfaceDefinitionNode, type: JavaClass) {
        const instanceName = node.annotations?.find(a => a.identifier === "Instance")?.parameter;
        const constructor = type.methods.find(m => m.isConstructor && m.parameters.length === 0);
        if (!instanceName || !constructor) return;     // errors are reported by DIValidator

        const newInstance = constructorCall(`new ${classObject(type)}()`, constructor, [], undefined, type.identifierRange);
        const code = statement(newInstance, instance =>
            `if(!${DI_INSTANCES}) ${DI_INSTANCES} = {};\n${DI_INSTANCES}["${instanceName}"] = ${instance};\n`);

        type.diInstanceName = instanceName;
        type.diInitializer = this.buildInitializer(code, this.currentSymbolTable, "diInitializer:" + instanceName);
    }

}
