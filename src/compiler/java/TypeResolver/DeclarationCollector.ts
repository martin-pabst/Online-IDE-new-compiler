import { TokenType } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule";
import { ASTClassDefinitionNode, ASTEnumDefinitionNode, ASTInterfaceDefinitionNode, ASTMethodDeclarationNode, TypeScope } from "../parser/AST";
import { GenericTypeParameter } from "../types/GenericTypeParameter";
import { JavaClass } from "../types/JavaClass";
import { JavaEnum } from "../types/JavaEnum";
import { JavaInterface } from "../types/JavaInterface";
import { Declarations, ResolverContext } from "./ResolverContext";

type TypeDeclarationNode = ASTClassDefinitionNode | ASTInterfaceDefinitionNode | ASTEnumDefinitionNode;

/**
 * Phase 1 of the TypeResolver: afterwards every class, interface and enum declared in the compiled modules exists
 * (without supertypes, fields and methods) together with its type parameters and those of its methods.
 * Inner types know their outer types.
 */
export class DeclarationCollector {

    private declarations: Declarations = { classes: [], interfaces: [], enums: [] };

    constructor(private ctx: ResolverContext) { }

    run(): Declarations {
        // top level types of all modules share one namespace
        let topLevelTypeNames: Map<string, TypeDeclarationNode> = new Map();
        for (let module of this.ctx.modules) {
            if (module.ast) {
                this.gatherTypeDefinitionNodesRecursively(module.ast, topLevelTypeNames);
            }
        }

        this.createTypes();

        return this.declarations;
    }

    private gatherTypeDefinitionNodesRecursively(typeScope: TypeScope, typeNames: Map<string, TypeDeclarationNode>) {
        let moduleManager = this.ctx.moduleManager;

        for (let tdn of typeScope.innerTypes) {

            let otherTypeDef = typeNames.get(tdn.identifier);
            if (!otherTypeDef) {
                let otherType = moduleManager.typestore.getType(tdn.identifier);
                if (otherType) {
                    this.ctx.pushError(JCM.typenameAlreadyInUse(tdn.identifier, otherType.identifierRange, otherType.module.file.name), tdn.range, tdn.module, "error");
                    continue;
                }
                otherType = this.ctx.libraryModuleManager.typestore.getType(tdn.identifier);
                // types of packages which are imported by default (e.g. class Robot of package robot) would hide user defined top level types with same identifier
                if (!otherType && tdn.parent?.kind == TokenType.global) otherType = this.ctx.globallyImportedTypes.get(tdn.identifier);
                if (otherType) {
                    this.ctx.pushError(JCM.typenameUsedInLibrary(tdn.identifier), tdn.range, tdn.module, "error");
                    continue;
                }
            } else {
                this.ctx.pushError(JCM.typenameAlreadyInUse(tdn.identifier, otherTypeDef.range, otherTypeDef.module.file.name), tdn.range, tdn.module, "error");
                continue;
            }

            typeNames.set(tdn.identifier, tdn);

            switch (tdn.kind) {
                case TokenType.keywordClass:
                    this.declarations.classes.push(tdn);
                    break;
                case TokenType.keywordInterface:
                    this.declarations.interfaces.push(tdn);
                    break;
                case TokenType.keywordEnum:
                    this.declarations.enums.push(tdn);
                    break;
            }

            if (tdn.innerTypes.length > 0) {
                this.gatherTypeDefinitionNodesRecursively(tdn, new Map());
            }
        }
    }

    private createTypes() {
        let typestore = this.ctx.moduleManager.typestore;

        let declarationNodesWithClassParent: TypeDeclarationNode[] = [];

        for (let klassNode of this.declarations.classes) {
            let module = klassNode.module;
            let resolvedType = new JavaClass(klassNode.identifier, klassNode.identifierRange, klassNode.path, klassNode.module, klassNode.range);
            this.createTypeParameters(klassNode, resolvedType, module);
            klassNode.resolvedType = resolvedType;
            resolvedType.visibility = klassNode.visibility;
            resolvedType.isStatic = klassNode.isStatic;
            resolvedType._isAbstract = klassNode.isAbstract;
            resolvedType.isFinal = klassNode.isFinal;
            resolvedType.documentation = klassNode.documentation;
            if (klassNode.isMainClass) {
                resolvedType.isMainClass = true;
                resolvedType.staticType.isMainClass = true;
            }

            if (klassNode.parent?.kind != TokenType.global) {
                declarationNodesWithClassParent.push(klassNode);
            } else if (klassNode.identifier != "") {
                typestore.addType(resolvedType);
                module.types.push(resolvedType);
            }

            module.compiledSymbolsUsageTracker.registerUsagePosition(resolvedType, module.file, klassNode.identifierRange);

            this.createMethodTypeParameters(klassNode.methods, module);
        }

        for (let interfaceNode of this.declarations.interfaces) {
            let module = interfaceNode.module;
            let resolvedType = new JavaInterface(interfaceNode.identifier, interfaceNode.identifierRange, interfaceNode.path, interfaceNode.module);
            this.createTypeParameters(interfaceNode, resolvedType, module);
            interfaceNode.resolvedType = resolvedType;
            resolvedType.visibility = interfaceNode.visibility;
            resolvedType.documentation = interfaceNode.documentation;
            typestore.addType(resolvedType);
            module.types.push(resolvedType);

            if (interfaceNode.parent?.kind != TokenType.global) declarationNodesWithClassParent.push(interfaceNode);

            module.compiledSymbolsUsageTracker.registerUsagePosition(resolvedType, module.file, interfaceNode.identifierRange);

            this.createMethodTypeParameters(interfaceNode.methods, module);
        }

        let baseEnumClass = <JavaClass><any>this.ctx.libraryModuleManager.typestore.getType("Enum");

        for (let enumNode of this.declarations.enums) {
            let module = enumNode.module;
            let resolvedType = new JavaEnum(enumNode.identifier, enumNode.identifierRange, enumNode.path, enumNode.module, baseEnumClass);
            enumNode.resolvedType = resolvedType;
            resolvedType.visibility = enumNode.visibility;
            resolvedType.documentation = enumNode.documentation;
            resolvedType.isStatic = true;                       // "Nested enum types are implicitly static. It is permissible to explicitly declare a nested enum type to be static.", see https://docs.oracle.com/javase/specs/jls/se7/html/jls-8.html#jls-8.9
            typestore.addType(resolvedType);
            module.types.push(resolvedType);

            if (enumNode.parent?.kind != TokenType.global) declarationNodesWithClassParent.push(enumNode);

            module.compiledSymbolsUsageTracker.registerUsagePosition(resolvedType, module.file, enumNode.identifierRange);

            this.createMethodTypeParameters(enumNode.methods, module);
        }

        for (let node of declarationNodesWithClassParent) {
            //@ts-ignore
            node.resolvedType!.outerType = node.parent.resolvedType;
        }
    }

    private createMethodTypeParameters(methods: ASTMethodDeclarationNode[], module: JavaCompiledModule) {
        for (let method of methods) {
            for (let gpNode of method.genericParameterDeclarations) {
                gpNode.resolvedType = new GenericTypeParameter(gpNode.identifier, module, gpNode.identifierRange);
            }
        }
    }

    private createTypeParameters(node: ASTClassDefinitionNode | ASTInterfaceDefinitionNode, type: JavaClass | JavaInterface, module: JavaCompiledModule) {
        for (let gpNode of node.genericParameterDeclarations) {
            let gp = new GenericTypeParameter(gpNode.identifier, type.module, gpNode.identifierRange);
            gpNode.resolvedType = gp;
            type.genericTypeParameters!.push(gp);
            module.registerTypeUsage(gp, gp.identifierRange);
        }
    }

}
