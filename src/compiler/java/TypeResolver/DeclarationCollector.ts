import { TokenType } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule";
import { ASTClassDefinitionNode, ASTEnumDefinitionNode, ASTInterfaceDefinitionNode, ASTMethodDeclarationNode, TypeScope } from "../parser/AST";
import { TypeVariable } from "../types/TypeVariable";
import { JavaClass } from "../types/JavaClass";
import { JavaEnum } from "../types/JavaEnum";
import { JavaInterface } from "../types/JavaInterface";
import { Declarations, ResolverContext } from "./ResolverContext";
import { NonPrimitiveType } from "../types/NonPrimitiveType";
import { NotShadowableTypeNames } from "../types/RuntimeNames";
import { TypeNameResolver } from "../module/TypeNameResolver";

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
        // Top level types of all modules of a scope (the workspace or one user library, see TypeNameResolver) share
        // one namespace, regardless of their packages. Types of unchanged modules are already in the type store.
        let topLevelTypeNames: Map<string, TypeDeclarationNode | NonPrimitiveType> = new Map();
        for (let module of this.ctx.moduleManager.getUnChangedModules()) {
            for (let type of module.types) {
                if (type instanceof NonPrimitiveType && !type.outerType && !type.isMainClass) {
                    topLevelTypeNames.set(DeclarationCollector.key(module, type.identifier), type);
                }
            }
        }

        for (let module of this.ctx.modules) {
            if (module.ast) {
                this.gatherTypeDefinitionNodesRecursively(module.ast, topLevelTypeNames, true);
            }
        }

        this.createTypes();

        return this.declarations;
    }

    private static key(module: JavaCompiledModule, identifier: string) {
        return TypeNameResolver.scopeOf(module) + ":" + identifier;
    }

    private gatherTypeDefinitionNodesRecursively(typeScope: TypeScope, typeNames: Map<string, TypeDeclarationNode | NonPrimitiveType>, topLevel: boolean) {
        for (let tdn of typeScope.innerTypes) {

            let key = topLevel ? DeclarationCollector.key(tdn.module, tdn.identifier) : tdn.identifier;
            let other = typeNames.get(key);
            if (other) {
                let otherRange = other instanceof NonPrimitiveType ? other.identifierRange : other.range;
                this.ctx.pushError(JCM.typenameAlreadyInUse(tdn.identifier, otherRange, other.module.file.name), tdn.range, tdn.module, "error");
                continue;
            }

            // Classes of the workspace and of user libraries shadow system classes with the same name, except the
            // types the compiler uses implicitly (and primitive types)
            let libraryType = this.ctx.libraryModuleManager.typestore.getTopLevelType(tdn.identifier);
            if (NotShadowableTypeNames.has(tdn.identifier) || libraryType?.kind == "primitive") {
                this.ctx.pushError(JCM.typenameUsedInLibrary(tdn.identifier), tdn.range, tdn.module, "error");
                continue;
            }

            typeNames.set(key, tdn);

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
                this.gatherTypeDefinitionNodesRecursively(tdn, new Map(), false);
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
            resolvedType.hasPublicModifier = DeclarationCollector.hasPublicModifier(klassNode);
            resolvedType.isStatic = klassNode.isStatic;
            resolvedType._isAbstract = klassNode.isAbstract;
            resolvedType.isFinal = klassNode.isFinal;
            if (klassNode.isRecord) {
                resolvedType._isRecord = true;
                resolvedType.isFinal = true;
            }
            resolvedType.documentation = klassNode.documentation;
            resolvedType.enumConstantIdentifier = klassNode.enumConstantIdentifier;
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
            resolvedType.hasPublicModifier = DeclarationCollector.hasPublicModifier(interfaceNode);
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
            resolvedType.hasPublicModifier = DeclarationCollector.hasPublicModifier(enumNode);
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

    private static hasPublicModifier(node: TypeDeclarationNode): boolean {
        return node.visibility == TokenType.keywordPublic && !!node.hasVisibilityModifier;
    }

    private createMethodTypeParameters(methods: ASTMethodDeclarationNode[], module: JavaCompiledModule) {
        for (let method of methods) {
            for (let gpNode of method.genericParameterDeclarations) {
                gpNode.resolvedType = new TypeVariable(gpNode.identifier, module, gpNode.identifierRange);
            }
        }
    }

    private createTypeParameters(node: ASTClassDefinitionNode | ASTInterfaceDefinitionNode, type: JavaClass | JavaInterface, module: JavaCompiledModule) {
        for (let gpNode of node.genericParameterDeclarations) {
            let gp = new TypeVariable(gpNode.identifier, type.module, gpNode.identifierRange);
            gpNode.resolvedType = gp;
            type.genericTypeParameters!.push(gp);
            module.registerTypeUsage(gp, gp.identifierRange);
        }
    }

}
