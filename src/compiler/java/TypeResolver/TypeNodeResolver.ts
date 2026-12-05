import { TokenType } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { JavaCompiledModule } from "../module/JavaCompiledModule";
import { ASTArrayTypeNode, ASTBaseTypeNode, ASTClassDefinitionNode, ASTEnumDefinitionNode, ASTGenericTypeInstantiationNode, ASTInterfaceDefinitionNode, ASTMethodDeclarationNode, ASTTypeNode, ASTWildcardTypeNode, TypeScope } from "../parser/AST";
import { GenericTypeParameter } from "../types/GenericTypeParameter";
import { TypeFactory } from "../types/generics/TypeFactory.ts";
import { IJavaClass, JavaClass } from "../types/JavaClass";
import { IJavaInterface, JavaInterface } from "../types/JavaInterface";
import { JavaPackage } from "../types/JavaPackage.ts";
import { JavaType } from "../types/JavaType";
import { NonPrimitiveType } from "../types/NonPrimitiveType";
import { ResolverContext } from "./ResolverContext";
import type { TypeArgument, WildcardType } from "../types/WildcardType.ts";

/**
 * Resolves type nodes of the AST (e.g. HashMap<String, List<Integer>>[]) to types. The result is stored in
 * typeNode.resolvedType, nothing else of the AST is changed.
 */
export class TypeNodeResolver {

    /**
     * Called before the erasure of the type parameters of decl is needed (raw types, missing type arguments),
     * so their bounds have to be known. HeaderResolver uses this to resolve them on demand while it runs.
     */
    beforeErasureIsNeeded?: (decl: JavaClass | JavaInterface) => void;

    constructor(private ctx: ResolverContext) { }

    /**
     * Resolves all type nodes the parser collected in the given modules
     */
    resolveAll(modules: JavaCompiledModule[]) {
        for (let module of modules) {
            if (module.ast) {
                for (let typeNode of module.ast.collectedTypeNodes) {
                    // wildcards are resolved as type arguments of their parameterized types
                    if (typeNode.kind != TokenType.wildcardType) this.resolve(typeNode, module);
                }
            }
        }
    }

    /**
     * @param isBaseOfInstantiation true for List in List<String>: then a generic class or interface stays generic
     *          (otherwise it is a raw type)
     */
    resolve(typeNode: ASTTypeNode, module: JavaBaseModule, isBaseOfInstantiation: boolean = false): JavaType | undefined {

        if (typeNode.resolvedType) return typeNode.resolvedType;

        switch (typeNode.kind) {
            case TokenType.baseType: {
                let type = this.findPrimaryTypeByIdentifier(<ASTBaseTypeNode>typeNode, module);
                if (!type) return undefined;
                if (!isBaseOfInstantiation && type.hasGenericParameters() && (type instanceof JavaClass || type instanceof JavaInterface)) {
                    // raw type, e.g. List without type arguments
                    this.beforeErasureIsNeeded?.(type);
                    type = TypeFactory.raw(type, this.ctx.objectType);
                }
                module.registerTypeUsage(type, typeNode.range);
                return typeNode.resolvedType = type;
            }
            case TokenType.genericTypeInstantiation:
                return typeNode.resolvedType = this.resolveGenericTypeInstantiation(<ASTGenericTypeInstantiationNode>typeNode, module);
            case TokenType.arrayType: {
                let arrayTypeNode = <ASTArrayTypeNode>typeNode;
                let elementType = this.resolve(arrayTypeNode.arrayOf, module);
                if (!elementType) return undefined;
                return typeNode.resolvedType = TypeFactory.arrayOf(elementType, arrayTypeNode.arrayDimensions);
            }
            case TokenType.voidType:
                return typeNode.resolvedType = this.ctx.libraryModuleManager.typestore.getType("void");
            case TokenType.varType:
                // resolved by the code generator (type of the initial value)
                return undefined;
            case TokenType.wildcardType:
                this.ctx.pushError(JCM.wildcardOnlyAsTypeArgument(), typeNode.range, module);
                return undefined;
        }

    }

    private resolveGenericTypeInstantiation(genericTypeNode: ASTGenericTypeInstantiationNode, module: JavaBaseModule): JavaType | undefined {
        let baseType = this.resolve(genericTypeNode.baseType, module, true);
        if (!baseType) return undefined;
        if (!baseType.hasGenericParameters()) {
            this.ctx.pushError(JCM.typeIsNotGeneric(baseType.toString()), genericTypeNode.range, module);
            return undefined;
        }

        let typeParameters = baseType.genericTypeParameters!;
        let typeArgumentNodes = genericTypeNode.actualTypeArguments;

        if (typeArgumentNodes.length > typeParameters.length) {
            this.ctx.pushError(JCM.wrongNumberOfGenericParameters(baseType.toString(), typeParameters.length, typeArgumentNodes.length), genericTypeNode.range, module);
            return undefined;
        }

        if (!(baseType instanceof JavaClass || baseType instanceof JavaInterface)) return baseType;

        // diamond operator new X<>(...): the code generator infers the type arguments from the target type if there
        // is one (TermCodeGenerator.inferTypeArgumentsOfDiamond), otherwise the raw type is compatible to everything
        if (genericTypeNode.isDiamond) {
            this.beforeErasureIsNeeded?.(baseType);
            return TypeFactory.raw(baseType, this.ctx.objectType);
        }

        let typeArguments: (TypeArgument | undefined)[] = [];
        for (let i = 0; i < typeArgumentNodes.length; i++) {
            typeArguments.push(this.resolveTypeArgument(typeArgumentNodes[i], baseType, module));
        }

        // missing type arguments (too few or erroneous type arguments): erasure of the type parameter
        if (typeArguments.length < typeParameters.length || typeArguments.includes(undefined)) {
            this.beforeErasureIsNeeded?.(baseType);
            for (let i = 0; i < typeParameters.length; i++) {
                typeArguments[i] ??= TypeFactory.erasure(typeParameters[i], this.ctx.objectType);
            }
        }

        return TypeFactory.parameterize(baseType, <TypeArgument[]>typeArguments);
    }

    /**
     * Type argument of a parameterized type: a reference type or a wildcard.
     * @returns undefined if it can't be resolved or is a primitive type (an error has been pushed)
     */
    private resolveTypeArgument(node: ASTTypeNode, genericType: JavaType, module: JavaBaseModule): TypeArgument | undefined {
        if (node.kind == TokenType.wildcardType) return this.resolveWildcard(<ASTWildcardTypeNode>node, module);

        let typeArgument = this.resolve(node, module);
        if (typeArgument?.isPrimitive) {
            this.ctx.pushError(JCM.noPrimitiveTypeForGenericParameter(genericType.identifier), node.range, module);
            return undefined;
        }
        return <NonPrimitiveType | undefined>typeArgument;
    }

    /**
     * ?, ? extends X or ? super X. X may be a class, an interface or a type variable (? super X also an enum).
     */
    private resolveWildcard(node: ASTWildcardTypeNode, module: JavaBaseModule): WildcardType {
        if (node.resolvedWildcard) return node.resolvedWildcard;

        if (node.extends.length + (node.super ? 1 : 0) > 1) {
            this.ctx.pushError(JCM.wildcardWithSeveralBounds(), node.range, module);
        }

        let wildcard = TypeFactory.wildcard("unbounded");

        if (node.extends.length > 0) {
            let bound = this.resolve(node.extends[0], module);
            if (bound instanceof IJavaClass || bound instanceof IJavaInterface || bound instanceof GenericTypeParameter) {
                wildcard = TypeFactory.wildcard("extends", bound);
            } else if (bound) {
                this.ctx.pushError(JCM.onlyClassesOrInterfacesAsUpperBounds(), node.extends[0].range, module);
            }
        } else if (node.super) {
            let bound = this.resolve(node.super, module);
            if (bound instanceof NonPrimitiveType) {
                wildcard = TypeFactory.wildcard("super", bound);
            } else if (bound) {
                this.ctx.pushError(JCM.onlyClassesOrInterfacesAsLowerBounds(), node.range, module);
            }
        }

        return node.resolvedWildcard = wildcard;
    }

    private findPrimaryTypeByIdentifier(typeNode: ASTBaseTypeNode, module: JavaBaseModule): JavaType | undefined {
        let identifier = typeNode.identifiers[0].identifier;

        let type: JavaType | undefined;

        // Generic parameter variable or inner type of this or an enclosing type?
        if (typeNode.parentTypeScope) {

            let typeFromScope = this.findTypeInEnclosingScopes(identifier, typeNode.parentTypeScope, typeNode.isInStaticContext == true);
            if (typeFromScope?.isTypeParameterInStaticContext) {
                this.ctx.pushError(JCM.typeParameterInStaticContext(identifier), typeNode.range, module);
            }
            if (typeFromScope?.type instanceof GenericTypeParameter) return typeFromScope.type;
            type = typeFromScope?.type;

        }

        if (!type && module instanceof JavaCompiledModule) {
            type = module.importedTypes.get(identifier);
        }

        if (!type) {
            type = this.ctx.globallyImportedTypes.get(identifier);
        }

        if (type) {
            module.registerTypeUsage(type, typeNode.range);
            return type;
        }

        let typeWithNextIdentifierIndex: { type: JavaType, nextIndex: number } | undefined;

        typeWithNextIdentifierIndex = this.ctx.moduleManager.typestore.getFirstTypeWhichisNoPackage(typeNode.identifiers, module);
        if (!typeWithNextIdentifierIndex) {
            typeWithNextIdentifierIndex = this.ctx.libraryModuleManager.typestore.getFirstTypeWhichisNoPackage(typeNode.identifiers, module);
        }
        if (typeWithNextIdentifierIndex) {
            type = typeWithNextIdentifierIndex.type;
        }

        let i = typeWithNextIdentifierIndex ? typeWithNextIdentifierIndex.nextIndex : 1;
        while (i < typeNode.identifiers.length && type) {
            let id = typeNode.identifiers[i];
            if (type instanceof NonPrimitiveType) {
                let innerType = type.innerTypes.find(it => it.identifier == id.identifier) as NonPrimitiveType;
                if (innerType) {
                    module.registerTypeUsage(innerType, id.identifierRange);
                    if (innerType.visibility != TokenType.keywordPublic) {
                        this.ctx.pushError(JCM.typeIsNotVisible(innerType.identifier), id.identifierRange, module, "error");
                    }
                    type = innerType;
                } else {
                    this.ctx.pushError(JCM.typeNotDefined(id.identifier), typeNode.range, module);
                    return undefined;
                }
            } else if (type instanceof JavaPackage) {
                let innerType = type.childrenList.find(it => it.identifier == id.identifier) as JavaType;
                if (innerType) {
                    module.registerTypeUsage(innerType, id.identifierRange);
                    type = innerType;
                }
            } else {
                this.ctx.pushError(JCM.typeHasNoSubtype(type.identifier, id.identifier), id.identifierRange, module, "error");
                return undefined;
            }
            i++;
        }

        if (!type) {
            this.ctx.pushError(JCM.typeNotDefined(identifier), typeNode.range, module);
        }

        return type;

    }

    /**
     * Searches the given scope and all enclosing scopes (method -> class -> outer class -> ...)
     * for a generic type parameter or an inner type with the given identifier.
     *
     * Generic type parameters of classes/interfaces may not be used in a static context, i.e. inside
     * static fields, static methods and static initializers (isStaticContext == true at the start)
     * and inside static nested classes, interfaces, enums or classes declared inside interfaces
     * (with respect to the type parameters of their enclosing types).
     * Like in Java such a type parameter is found nonetheless, but isTypeParameterInStaticContext is set.
     */
    findTypeInEnclosingScopes(identifier: string, scope: TypeScope | undefined, isStaticContext: boolean):
        { type: JavaType, isTypeParameterInStaticContext: boolean } | undefined {

        while (scope && scope.kind != TokenType.global) {

            if (scope.kind == TokenType.methodDeclaration) {
                // generic type parameters of methods are always accessible inside the method, even if it's static
                let methodDeclarationNode: ASTMethodDeclarationNode = <any>scope;
                for (let gpNode of methodDeclarationNode.genericParameterDeclarations) {
                    let gp = gpNode.resolvedType;
                    if (gp && gp.identifier == identifier) return { type: gp, isTypeParameterInStaticContext: false };
                }
                scope = methodDeclarationNode.parentTypeScope;
                continue;
            }

            let typeDefinitionNode: ASTClassDefinitionNode | ASTInterfaceDefinitionNode | ASTEnumDefinitionNode = <any>scope;

            if (typeDefinitionNode.kind != TokenType.keywordEnum) {
                for (let gpNode of typeDefinitionNode.genericParameterDeclarations) {
                    let gp = gpNode.resolvedType;
                    if (gp && gp.identifier == identifier) return { type: gp, isTypeParameterInStaticContext: isStaticContext };
                }
            }

            for (let innerType of typeDefinitionNode.innerTypes) {
                if (innerType.identifier == identifier && innerType.resolvedType) {
                    return { type: innerType.resolvedType, isTypeParameterInStaticContext: false };
                }
            }

            let isImplicitlyStatic = typeDefinitionNode.kind != TokenType.keywordClass
                || typeDefinitionNode.parent?.kind == TokenType.keywordInterface;
            if (typeDefinitionNode.isStatic || isImplicitlyStatic) isStaticContext = true;

            // anonymous inner class: continue with the method it is declared in (whose scope encloses
            // the class's parent), e.g. R in new Iterator<R>() { public R next() {...} } inside <R> ... map(...)
            let enclosingMethod = typeDefinitionNode.kind == TokenType.keywordClass ? typeDefinitionNode.enclosingMethod : undefined;
            scope = enclosingMethod ?? typeDefinitionNode.parent;
        }

        return undefined;
    }

}
