import { Klass } from "../../common/interpreter/StepFunction";
import { EmptyRange } from "../../common/range/Range.ts";
import { JavaCompilerStringConstants } from "../JavaCompilerStringConstants.ts";
import { TokenType } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { ASTClassDefinitionNode, ASTEnumDefinitionNode, ASTFieldDeclarationNode, ASTInterfaceDefinitionNode, ASTMethodDeclarationNode } from "../parser/AST";
import { JsonTool } from "../runtime/network/JsonTool.ts";
import { InterfaceClass } from "../runtime/system/javalang/InterfaceClass";
import { PrimitiveType } from "../runtime/system/primitiveTypes/PrimitiveType.ts";
import { TypeFactory } from "../types/generics/TypeFactory.ts";
import { MemberTypes } from "../types/generics/MemberTypes.ts";
import { TypeRelations } from "../types/generics/TypeRelations.ts";
import { IJavaClass, JavaClass, ParameterizedClassType } from "../types/JavaClass";
import { JavaEnum } from "../types/JavaEnum";
import { JavaField } from "../types/JavaField";
import { JavaInterface } from "../types/JavaInterface";
import { JavaMethod } from "../types/JavaMethod";
import { JavaParameter } from "../types/JavaParameter";
import { NonPrimitiveType } from "../types/NonPrimitiveType";
import { Declarations, ResolverContext } from "./ResolverContext";
import type { JavaCompiledModule } from "../module/JavaCompiledModule";

/**
 * Phase 4 of the TypeResolver: afterwards all methods, fields and runtime classes of the declared types exist, also
 * those which aren't declared in the source code (standard constructors, toJson/fromJson). They have to exist before
 * the first module is code-generated: the code generator compiles one module after the other.
 */
export class MemberBuilder {

    constructor(private ctx: ResolverContext) { }

    run(declarations: Declarations) {
        for (let klassNode of declarations.classes) {
            this.buildMethods(klassNode);
        }

        for (let enumNode of declarations.enums) {
            this.buildMethods(enumNode);
        }

        for (let interfaceNode of declarations.interfaces) {
            this.buildMethods(interfaceNode)
        }

        this.buildRuntimeClassesAndTheirFields(declarations);
        this.buildStandardConstructors(declarations);
        this.addJsonMethods(declarations);
    }

    private buildMethods(node: ASTInterfaceDefinitionNode | ASTClassDefinitionNode | ASTEnumDefinitionNode) {

        let type: JavaInterface | JavaClass | JavaEnum = <any>node.resolvedType;
        let module = type.module;

        let signatures: Map<string, JavaMethod> = new Map();

        for (let methodNode of node.methods) {

            if (methodNode.isConstructor && type instanceof JavaInterface) {
                this.ctx.pushError(JCM.interfacesDontHaveConstructors(), methodNode.range, module, "error");
                continue;
            }

            let method = new JavaMethod(methodNode.identifier, methodNode.identifierRange, module, methodNode.visibility);
            method.genericTypeParameters = methodNode.genericParameterDeclarations.map(gp => gp.resolvedType!);

            methodNode.method = method;
            method.hasVisibilityModifier = !!methodNode.hasVisibilityModifier;
            method.isAbstract = methodNode.isAbstract;
            method.isFinal = methodNode.isFinal;
            method.isStatic = methodNode.isStatic;
            method.classEnumInterface = type;
            method.isConstructor = methodNode.isConstructor;
            method.isDefault = methodNode.isDefault;
            method.isSynchronized = methodNode.isSynchronized;
            method.documentation = methodNode.documentation;
            method.annotations = methodNode.annotations;

            method.returnParameterType = methodNode.isConstructor ? type : methodNode.returnParameterType?.resolvedType;
            for (let p of methodNode.parameters) {
                if (p.type?.resolvedType) {

                    let type = p.isEllipsis ? TypeFactory.arrayOf(p.type.resolvedType, 1) : p.type.resolvedType;

                    let parameter = new JavaParameter(p.identifier, p.identifierRange,
                        module, type, p.isFinal, p.isEllipsis, p.trackMissingReadAccess);

                    if ((<ASTClassDefinitionNode>node).isMainClass && methodNode.identifier == JavaCompilerStringConstants.mainMethodIdentifier && parameter.identifier == 'args') {
                        parameter.hiddenWhenDebugging = true;
                    }

                    module.compiledSymbolsUsageTracker.registerUsagePosition(parameter, module.file, p.identifierRange);
                    method.parameters.push(parameter);
                }
            }

            // constructors of non-static inner classes get the enclosing object as invisible first parameter
            method.hasOuterClassParameter = method.isConstructor && !!type.outerType && !type.isStatic;

            // enum constructors without visibility modifier are implicitly private (JLS §8.9.2)
            if (method.isConstructor && type instanceof JavaEnum && !methodNode.hasVisibilityModifier) {
                method.visibility = TokenType.keywordPrivate;
            } else if ((<JavaCompiledModule>module).userLibrary && !methodNode.hasVisibilityModifier && !(type instanceof JavaInterface)) {
                // as in Java (package private): members of user libraries without visibility modifier are internal
                method.isLibraryInternal = true;
            }

            this.checkMethodDeclaration(methodNode, method, type);

            type.methods.push(method);

            let signature = method.getSignature();
            if (signatures.get(signature)) {
                this.ctx.pushError(JCM.multipleMethodsWithSameSignature(signature, signatures.get(signature).identifierRange.startLineNumber), method.identifierRange, module, "error");
            } else {
                signatures.set(signature, method);
            }
        }
    }

    /**
     * Checks of method declarations which need no code
     */
    private checkMethodDeclaration(methodNode: ASTMethodDeclarationNode, method: JavaMethod, type: JavaInterface | JavaClass | JavaEnum) {
        const report = (message: { message: string, id: string }, range = methodNode.range, level: "error" | "warning" = "error") =>
            this.ctx.pushError(message, range, type.module, level);

        if (method.isConstructor) {
            // only public and protected are errors: without modifier an enum constructor is private (see buildMethods)
            if (type instanceof JavaEnum && method.visibility != TokenType.keywordPrivate) report(JCM.enumConstructorsMustBePrivate());
        } else if (method.identifier == type.identifier && method.returnParameterType) {
            report(JCM.methodImitatesConstructor(method.identifier), method.identifierRange, "warning");
        }

        if (methodNode.statement) {
            if (method.isAbstract) report(JCM.abstractMethodsDontHaveMethodBodies());
            if (type instanceof JavaInterface && !(method.isAbstract || method.isDefault || method.isStatic)) report(JCM.interfaceOnlyDefaultMethodsHaveBody());
        }
    }

    private buildRuntimeClassesAndTheirFields(declarations: Declarations) {

        let typestore = this.ctx.libraryModuleManager.typestore;
        let enumRuntimeClass: Klass = (<JavaEnum>typestore.getType("Enum")!).runtimeClass!;

        let interfaceClass: Klass = InterfaceClass;

        // initialize fields of enums and interfaces
        for (let enumNode of declarations.enums) {
            let javaEnum = enumNode.resolvedType!;
            javaEnum.initRuntimeClass(enumRuntimeClass);
            javaEnum.addValuesMethod(javaEnum.runtimeClass!, typestore.getType("string") as PrimitiveType,
                typestore.getType("int") as PrimitiveType, <JavaInterface>typestore.getType("Comparable"));
            for (let field of enumNode.fieldsOrInstanceInitializers) {
                if (field.kind == TokenType.fieldDeclaration) {
                    let f: JavaField = new JavaField(field.identifier, field.range, javaEnum.module, field.type.resolvedType!, field.visibility);
                    f.isLibraryInternal = !!(<JavaCompiledModule>javaEnum.module).userLibrary && !field.hasVisibilityModifier;
                    f.hasVisibilityModifier = !!field.hasVisibilityModifier;
                    f._isStatic = field.isStatic;
                    f._isFinal = field.isFinal;
                    f.classEnum = javaEnum;
                    f.documentation = field.documentation;
                    javaEnum.fields.push(f);
                    field.resolvedField = f;
                }
            }

            // each enum value gets compiled to a public static final field
            javaEnum.constantsWithoutBody = [];
            enumNode.valueNodes.forEach((enumValue, ordinal) => {
                let f: JavaField = new JavaField(enumValue.identifier, enumValue.identifierRange, javaEnum.module, javaEnum, TokenType.keywordPublic);
                f._isStatic = true;
                f._isFinal = true;
                f.enumOrdinal = ordinal;
                f.classEnum = javaEnum;
                f.documentation = enumValue.documentation;
                javaEnum.fields.push(f);
                if (!enumValue.body) javaEnum.constantsWithoutBody.push(f);
            });

            javaEnum.fields.push(javaEnum.createClassField(<any>typestore.getType("Class")));

        }

        for (let interfaceNode of declarations.interfaces) {
            let javaInterface = interfaceNode.resolvedType!;
            javaInterface.initRuntimeClass(interfaceClass);

            // fields of interfaces are implicitly public, static and final (JLS §9.3)
            for (let field of interfaceNode.fieldsOrInstanceInitializers) {
                if (field.kind == TokenType.fieldDeclaration) {
                    let f: JavaField = new JavaField(field.identifier, field.range, javaInterface.module, field.type.resolvedType!, TokenType.keywordPublic);
                    f._isStatic = true;
                    f._isFinal = true;
                    f.classEnum = javaInterface;
                    f.documentation = field.documentation;
                    javaInterface.fields.push(f);
                    field.resolvedField = f;
                }
            }

        }

        let objectClass = this.ctx.objectType;

        // initialize fields of classes; runtime classes of base classes have to be built first
        let done: boolean = false;
        while (!done) {
            done = true;
            for (let classNode of declarations.classes) {
                let javaClass = classNode.resolvedType!;
                if (!javaClass.runtimeClass) {
                    let baseClass = javaClass.getExtends();
                    if (!baseClass) baseClass = objectClass;
                    if (baseClass.runtimeClass) {
                        if (javaClass.enumConstantIdentifier) {
                            javaClass.initRuntimeClassOfEnumConstantBody(baseClass.runtimeClass);
                        } else {
                            javaClass.initRuntimeClass(baseClass.runtimeClass);
                        }
                        const fieldIdentifiers: Map<string, ASTFieldDeclarationNode> = new Map();
                        const staticFieldIdentifiers: Map<string, ASTFieldDeclarationNode> = new Map();

                        for (let field of classNode.fieldsOrInstanceInitializers) {
                            if (field.kind == TokenType.fieldDeclaration) {
                                if (field.isStatic) {
                                    const otherField = staticFieldIdentifiers.get(field.identifier);
                                    if (otherField) {
                                        this.ctx.pushError(JCM.multipleFieldsWithSameIdentifier(field.identifier, otherField.identifierRange.startLineNumber), field.identifierRange, classNode.module, "error");
                                        continue;
                                    }
                                    staticFieldIdentifiers.set(field.identifier, field);
                                } else {
                                    const otherField = fieldIdentifiers.get(field.identifier);
                                    if (otherField) {
                                        this.ctx.pushError(JCM.multipleFieldsWithSameIdentifier(field.identifier, otherField.identifierRange.startLineNumber), field.identifierRange, classNode.module, "error");
                                        continue;
                                    }
                                    fieldIdentifiers.set(field.identifier, field);
                                }

                                let f: JavaField = new JavaField(field.identifier, field.range, javaClass.module, field.type.resolvedType!, field.visibility);
                                f.isLibraryInternal = !!(<JavaCompiledModule>javaClass.module).userLibrary && !field.hasVisibilityModifier;
                                f.hasVisibilityModifier = !!field.hasVisibilityModifier;
                                f._isStatic = field.isStatic;
                                f._isFinal = field.isFinal;
                                f.classEnum = javaClass;
                                javaClass.fields.push(f);
                                field.resolvedField = f;
                            }
                        }
                        javaClass.fields.push(javaClass.createClassField(<any>typestore.getType("Class")));

                        done = false;
                    }
                }
            }
        }

    }

    /**
     * A class without constructor gets a standard constructor for each non-private constructor of its base class, with
     * the same parameters (java only gives it a parameterless one). The standard constructors of a base class are built
     * before those of its subclasses.
     */
    private buildStandardConstructors(declarations: Declarations) {
        // The classes of the bodies of enum constants have no constructors: the static initializer of the enum calls
        // the enum's constructor and their instance initializer (see CodeGenerator.compileEnumValueConstruction).
        let pending = declarations.classes.filter(node => !node.enumConstantIdentifier && !node.resolvedType!.methods.some(m => m.isConstructor));

        while (pending.length > 0) {
            const isPending = (type: NonPrimitiveType) => pending.some(node => node.resolvedType === type);
            const ready = pending.filter(node => !isPending(this.declarationOfBaseClass(node.resolvedType!)));
            if (ready.length == 0) return;      // cyclic inheritance: the compilation stops (see CycleFinder)

            ready.forEach(node => this.buildStandardConstructorsOf(node));
            pending = pending.filter(node => !ready.includes(node));
        }
    }

    private declarationOfBaseClass(klass: JavaClass): NonPrimitiveType {
        return TypeRelations.declarationOf(klass.getExtends() ?? this.ctx.objectType);
    }

    /**
     * Without own code, a standard constructor is the constructor of the base class itself: the copy keeps its runtime
     * name and calling convention. A standard constructor needs code of its own (java calling convention, compiled by
     * MemberCodeGenerator.compileStandardConstructors) if the class's objects need more initialization: the
     * outer object or the instance initializer. This is decided by the declarations, as callers in modules which are
     * code-generated earlier have to know the calling convention.
     */
    private buildStandardConstructorsOf(node: ASTClassDefinitionNode) {
        const klass = node.resolvedType!;

        let baseClass: IJavaClass = klass.getExtends() ?? this.ctx.objectType;
        let baseConstructors = this.constructorsToCopy(baseClass);
        while (baseConstructors.length == 0) {      // Object has one
            baseClass = baseClass.getExtends()!;
            baseConstructors = this.constructorsToCopy(baseClass);
        }

        const hasOuterClassParameter = !!klass.outerType && !klass.isStatic;
        const needsOwnCode = hasOuterClassParameter || this.hasInstanceInitialization(node);

        for (const baseConstructor of baseConstructors) {
            const method = baseConstructor.getCopy();
            method.classEnumInterface = klass;
            method.hasOuterClassParameter = hasOuterClassParameter;
            if (needsOwnCode) {
                method.identifier = klass.identifier;
                method.superConstructor = baseConstructor;
            } else {
                method.hasImplementationWithNativeCallingConvention = baseConstructor.hasImplementationWithNativeCallingConvention;
            }
            klass.methods.push(method);
        }
    }

    /**
     * Non-private constructors of a base class, for a parameterized base class (e.g. Base<String>) with its type
     * arguments. Not via baseClass.getOwnMethods(): a parameterized type caches its methods, and InheritanceChecker
     * adds methods to declarations later.
     */
    private constructorsToCopy(baseClass: IJavaClass): JavaMethod[] {
        const declaration = <IJavaClass>TypeRelations.declarationOf(baseClass);
        const constructors = declaration.getOwnMethods().filter(m => m.isConstructor && m.visibility != TokenType.keywordPrivate);
        if (baseClass == declaration) return constructors;
        return constructors.map(m => MemberTypes.instantiateMethod(m, baseClass, (<ParameterizedClassType>baseClass).substitution));
    }

    /**
     * Has the class field initializers, instance initializer blocks or fields into which dependencies are injected?
     */
    private hasInstanceInitialization(node: ASTClassDefinitionNode): boolean {
        return node.fieldsOrInstanceInitializers.some(member => member.kind == TokenType.instanceInitializerBlock ||
            member.kind == TokenType.fieldDeclaration && !member.isStatic &&
            (!!member.initialization || !!member.annotations?.some(a => a.identifier == "Inject")));
    }

    /**
     * Classes which don't extend library classes get the static method fromJson(String), the topmost of them in the
     * class hierarchy gets the method toJson(), which its subclasses inherit (it is final). JsonTool serializes the
     * fields of their objects.
     */
    private addJsonMethods(declarations: Declarations) {
        const stringType = <PrimitiveType>this.ctx.libraryModuleManager.typestore.getType("string");

        for (const node of declarations.classes) {
            const klass = node.resolvedType!;
            if (node.isAnonymousInnerType || this.extendsLibraryClass(klass) || !klass.runtimeClass) continue;

            if (!this.extendsUserDefinedClass(klass)) {
                const toJson = new JavaMethod("toJson", EmptyRange.instance, klass.module);
                toJson.isFinal = true;
                toJson.returnParameterType = stringType;
                toJson.hasImplementationWithNativeCallingConvention = true;
                toJson.readsFieldsOfObjects = true;
                toJson.classEnumInterface = klass;
                klass.methods.push(toJson);
                klass.runtimeClass.prototype[toJson.getInternalName("native")] = function () {
                    return new JsonTool().toJson(this);
                };
            }

            const fromJson = new JavaMethod("fromJson", EmptyRange.instance, klass.module);
            fromJson.isStatic = true;
            fromJson.parameters.push(new JavaParameter("jsonString", EmptyRange.instance, klass.module, stringType, true, false, false));
            fromJson.returnParameterType = klass;
            fromJson.hasImplementationWithNativeCallingConvention = true;
            fromJson.classEnumInterface = klass;
            klass.methods.push(fromJson);
            klass.runtimeClass[fromJson.getInternalName("native")] = (jsonString: string) => new JsonTool().fromJson(jsonString, klass);
        }
    }

    /** Has the class a base class other than Object which is a library class? */
    private extendsLibraryClass(klass: JavaClass): boolean {
        for (let base = klass.getExtends(); base && base != this.ctx.objectType; base = base.getExtends()) {
            if (TypeRelations.declarationOf(base).isLibraryType) return true;
        }
        return false;
    }

    private extendsUserDefinedClass(klass: JavaClass): boolean {
        const base = klass.getExtends();
        return !!base && !TypeRelations.declarationOf(base).isLibraryType;
    }

}
