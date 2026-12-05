import { Klass } from "../../common/interpreter/StepFunction";
import { JavaCompilerStringConstants } from "../JavaCompilerStringConstants.ts";
import { TokenType } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { ASTClassDefinitionNode, ASTEnumDefinitionNode, ASTFieldDeclarationNode, ASTInterfaceDefinitionNode } from "../parser/AST";
import { InterfaceClass } from "../runtime/system/javalang/InterfaceClass";
import { PrimitiveType } from "../runtime/system/primitiveTypes/PrimitiveType.ts";
import { JavaArrayType } from "../types/JavaArrayType";
import { JavaClass } from "../types/JavaClass";
import { JavaEnum } from "../types/JavaEnum";
import { JavaField } from "../types/JavaField";
import { JavaInterface } from "../types/JavaInterface";
import { GenericMethod, JavaMethod } from "../types/JavaMethod";
import { JavaParameter } from "../types/JavaParameter";
import { Declarations, ResolverContext } from "./ResolverContext";

/**
 * Phase 4 of the TypeResolver: afterwards all methods, fields and runtime classes of the declared types exist.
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
    }

    private buildMethods(node: ASTInterfaceDefinitionNode | ASTClassDefinitionNode | ASTEnumDefinitionNode) {

        let type: JavaInterface | JavaClass | JavaEnum = <any>node.resolvedType;
        let module = type.module;

        let signatures: Map<string, JavaMethod> = new Map();

        for (let methodNode of node.methods) {

            let method: JavaMethod;

            if (methodNode.genericParameterDeclarations.length > 0) {
                let genericParameters = methodNode.genericParameterDeclarations.map(gp => gp.resolvedType!);
                method = new GenericMethod(methodNode.identifier, methodNode.identifierRange,
                    module, methodNode.visibility, genericParameters);
            } else {
                method = new JavaMethod(methodNode.identifier, methodNode.identifierRange,
                    module, methodNode.visibility);
            }

            methodNode.method = method;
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

                    let type = p.isEllipsis ? new JavaArrayType(p.type.resolvedType, 1, module, p.type.range) : p.type.resolvedType;

                    let parameter = new JavaParameter(p.identifier, p.identifierRange,
                        module, type, p.isFinal, p.isEllipsis, p.trackMissingReadAccess);

                    if ((<ASTClassDefinitionNode>node).isMainClass && methodNode.identifier == JavaCompilerStringConstants.mainMethodIdentifier && parameter.identifier == 'args') {
                        parameter.hiddenWhenDebugging = true;
                    }

                    module.compiledSymbolsUsageTracker.registerUsagePosition(parameter, module.file, p.identifierRange);
                    method.parameters.push(parameter);
                }
            }

            type.methods.push(method);

            let signature = method.getSignature();
            if (signatures.get(signature)) {
                this.ctx.pushError(JCM.multipleMethodsWithSameSignature(signature, signatures.get(signature).identifierRange.startLineNumber), method.identifierRange, module, "error");
            } else {
                signatures.set(signature, method);
            }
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
            javaEnum.addValuesMethod(javaEnum.runtimeClass!, typestore.getType("string") as PrimitiveType);
            for (let field of enumNode.fieldsOrInstanceInitializers) {
                if (field.kind == TokenType.fieldDeclaration) {
                    let f: JavaField = new JavaField(field.identifier, field.range, javaEnum.module, field.type.resolvedType!, field.visibility);
                    f._isStatic = field.isStatic;
                    f._isFinal = field.isFinal;
                    f.classEnum = javaEnum;
                    f.documentation = field.documentation;
                    javaEnum.fields.push(f);
                }
            }

            // each enum value gets compiled to a public static final field
            for (let enumValue of enumNode.valueNodes) {
                let f: JavaField = new JavaField(enumValue.identifier, enumValue.identifierRange, javaEnum.module, javaEnum, TokenType.keywordPublic);
                f._isStatic = true;
                f._isFinal = true;
                f.classEnum = javaEnum;
                f.documentation = enumValue.documentation;
                javaEnum.fields.push(f);
            }

            javaEnum.fields.push(javaEnum.createClassField(<any>typestore.getType("Class")));

        }

        for (let interfaceNode of declarations.interfaces) {
            let javaInterface = interfaceNode.resolvedType!;
            javaInterface.initRuntimeClass(interfaceClass);

            // interfaces may have static fields...
            for (let field of interfaceNode.fieldsOrInstanceInitializers) {
                if (field.kind == TokenType.fieldDeclaration) {
                    let f: JavaField = new JavaField(field.identifier, field.range, javaInterface.module, field.type.resolvedType!, field.visibility);
                    f._isStatic = field.isStatic;
                    f._isFinal = field.isFinal;
                    f.classEnum = javaInterface;
                    javaInterface.fields.push(f);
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
                        javaClass.initRuntimeClass(baseClass.runtimeClass);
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

}
