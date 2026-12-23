import { Klass } from "../../common/interpreter/StepFunction";
import { EmptyRange } from "../../common/range/Range.ts";
import { JavaCompilerStringConstants } from "../JavaCompilerStringConstants.ts";
import { TokenType } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { ASTClassDefinitionNode, ASTEnumDefinitionNode, ASTInterfaceDefinitionNode, ASTMethodDeclarationNode, ASTNodeWithIdentifier } from "../parser/AST";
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
import type { JavaType } from "../types/JavaType";
import { Declarations, ResolverContext } from "./ResolverContext";
import type { JavaCompiledModule } from "../module/JavaCompiledModule";

/**
 * Phase 4 of the TypeResolver: afterwards all methods, fields and runtime classes of the declared types exist, also
 * those which aren't declared in the source code (standard constructors, toJson/fromJson, fields, accessors and
 * canonical constructors of records). They have to exist before the first module is code-generated: the code
 * generator compiles one module after the other.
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
        this.buildRecordMembers(declarations);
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
            if (methodNode.isCompactConstructor) {
                method.isCompactConstructor = true;
                method.isCanonicalConstructor = true;
            }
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
                        const fieldIdentifiers: Map<string, ASTNodeWithIdentifier> = new Map();
                        const staticFieldIdentifiers: Map<string, ASTNodeWithIdentifier> = new Map();

                        if (classNode.isRecord) this.buildRecordComponentFields(classNode, javaClass, fieldIdentifiers, staticFieldIdentifiers);

                        for (let field of classNode.fieldsOrInstanceInitializers) {
                            if (field.kind == TokenType.fieldDeclaration) {
                                if (field.isStatic) {
                                    // a static field mustn't have the name of a record component (JLS §8.10.3)
                                    const otherField = staticFieldIdentifiers.get(field.identifier) ?? (classNode.isRecord ? fieldIdentifiers.get(field.identifier) : undefined);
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
     * Fields of the components of a record (JLS §8.10.3): private final, in the order of the components, before the
     * static fields of the record's body. A component's field "is" the component for hover, references and rename.
     */
    private buildRecordComponentFields(classNode: ASTClassDefinitionNode, javaClass: JavaClass,
        fieldIdentifiers: Map<string, ASTNodeWithIdentifier>, staticFieldIdentifiers: Map<string, ASTNodeWithIdentifier>) {
        const typestore = this.ctx.libraryModuleManager.typestore;
        const stringClass = typestore.getType("String");
        const stringType = typestore.getType("string")!;
        const module = <JavaCompiledModule>javaClass.module;

        for (const component of classNode.recordComponents ?? []) {
            let type = component.type?.resolvedType;
            if (!type || fieldIdentifiers.has(component.identifier)) continue;      // duplicates: the parser has reported them

            // like all String fields: javascript strings (see Parser.parseFieldOrMethodDeclarationIntern)
            if (type === stringClass) type = stringType;
            if (component.isEllipsis) type = TypeFactory.arrayOf(type, 1);

            const f = new JavaField(component.identifier, component.identifierRange, module, type, TokenType.keywordPrivate);
            f._isFinal = true;
            f.isRecordComponent = true;
            f.isVarargsRecordComponent = component.isEllipsis;
            f.classEnum = javaClass;
            javaClass.fields.push(f);
            fieldIdentifiers.set(component.identifier, component);
            staticFieldIdentifiers.set(component.identifier, component);
            module.compiledSymbolsUsageTracker.registerUsagePosition(f, module.file, component.identifierRange);
        }
    }

    /**
     * Canonical constructor and accessors of records (JLS §8.10.3, §8.10.4). Explicitly declared ones are recognized
     * and checked, the others are built here without AST node (isImplicit); MemberCodeGenerator compiles them. Since
     * records then always have a constructor, buildStandardConstructors skips them.
     */
    private buildRecordMembers(declarations: Declarations) {
        for (const node of declarations.classes) {
            const klass = node.resolvedType;
            if (!node.isRecord || !klass?.runtimeClass) continue;

            const components = klass.getRecordComponents();
            this.buildCanonicalConstructor(node, klass, components);
            for (const field of components) this.buildAccessor(klass, field);
        }
    }

    /**
     * Type of a record component as written: String stays String (the field has type string)
     */
    private writtenTypeOfComponent(field: JavaField): JavaType {
        const typestore = this.ctx.libraryModuleManager.typestore;
        return field.type === typestore.getType("string") ? typestore.getType("String")! : field.type;
    }

    private buildCanonicalConstructor(node: ASTClassDefinitionNode, klass: JavaClass, components: JavaField[]) {
        const report = (message: { message: string, id: string }, range) => this.ctx.pushError(message, range, klass.module, "error");

        const constructors = klass.methods.filter(m => m.isConstructor);
        let canonical = constructors.find(m => m.isCompactConstructor)
            ?? constructors.find(m => m.parameters.length == components.length
                && m.parameters.every((p, i) => TypeRelations.isSameType(p.type, this.writtenTypeOfComponent(components[i]))));

        if (canonical) {
            canonical.isCanonicalConstructor = true;
            if (!canonical.isCompactConstructor && canonical.parameters.some((p, i) => p.identifier != components[i].identifier)) {
                report(JCM.recordCanonicalConstructorParameterNames(components.map(c => c.identifier).join(", ")), canonical.identifierRange);
            }
            if (canonical.visibility == TokenType.keywordPrivate && klass.visibility != TokenType.keywordPrivate) {
                report(JCM.recordCanonicalConstructorVisibility(), canonical.identifierRange);
            }
            return;
        }

        const constructor = new JavaMethod(klass.identifier, klass.identifierRange, klass.module, klass.visibility);
        constructor.isConstructor = true;
        constructor.isCanonicalConstructor = true;
        constructor.isImplicit = true;
        constructor.classEnumInterface = klass;
        constructor.returnParameterType = klass;
        constructor.documentation = JCM.recordCanonicalConstructorDocumentation();
        for (const field of components) {
            const type = field.isVarargsRecordComponent ? field.type : this.writtenTypeOfComponent(field);
            constructor.parameters.push(new JavaParameter(field.identifier, field.identifierRange, klass.module, type,
                false, !!field.isVarargsRecordComponent, false));
        }
        klass.methods.push(constructor);
    }

    /**
     * Accessor of a record component: the method with the component's name and no parameters, if declared
     * (JLS §8.10.3), otherwise an implicit one
     */
    private buildAccessor(klass: JavaClass, field: JavaField) {
        const report = (message: { message: string, id: string }, range) => this.ctx.pushError(message, range, klass.module, "error");
        const type = this.writtenTypeOfComponent(field);

        const explicit = klass.methods.find(m => !m.isConstructor && m.identifier == field.identifier && m.parameters.length == 0);
        if (explicit) {
            // without visibility modifier it would be package private in Java
            if (explicit.visibility != TokenType.keywordPublic || !explicit.hasVisibilityModifier) report(JCM.recordAccessorMustBePublic(field.identifier), explicit.identifierRange);
            if (explicit.isStatic || explicit.isGeneric()) report(JCM.recordAccessorNotStaticOrGeneric(field.identifier), explicit.identifierRange);
            if (explicit.returnParameterType && !TypeRelations.isSameType(explicit.returnParameterType, type)) {
                report(JCM.recordAccessorReturnType(field.identifier, type.toString()), explicit.identifierRange);
            }
            field.recordAccessor = explicit;
            return;
        }

        const accessor = new JavaMethod(field.identifier, field.identifierRange, klass.module, TokenType.keywordPublic);
        accessor.returnParameterType = type;
        accessor.recordComponent = field;
        accessor.isImplicit = true;
        accessor.classEnumInterface = klass;
        accessor.documentation = JCM.recordAccessorDocumentation(field.identifier);
        klass.methods.push(accessor);
        field.recordAccessor = accessor;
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

    /** Has the class a base class other than Object (and Record) which is a library class? */
    private extendsLibraryClass(klass: JavaClass): boolean {
        if (klass.isRecord()) return false;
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
