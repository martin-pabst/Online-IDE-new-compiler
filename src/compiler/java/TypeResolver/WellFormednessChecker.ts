import { TokenType } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { ASTGenericTypeInstantiationNode } from "../parser/AST";
import { GenericVariantOfJavaClass } from "../types/JavaClass";
import { GenericVariantOfJavaInterface } from "../types/JavaInterface";
import { ResolverContext } from "./ResolverContext";
import { TypeRelations } from "../types/generics/TypeRelations.ts";

/**
 * Phase 6 of the TypeResolver: checks the type arguments of parameterized types against the bounds of the type
 * parameters, e.g. Group<String> for class Group<T extends Shape>. Doesn't change any type.
 */
export class WellFormednessChecker {

    constructor(private ctx: ResolverContext) { }

    run() {
        for (let module of this.ctx.modules) {
            if (!module.ast) continue;
            for (let typeNode of module.ast.collectedTypeNodes) {
                if (typeNode.kind == TokenType.genericTypeInstantiation) {
                    this.checkTypeArguments(<ASTGenericTypeInstantiationNode>typeNode, module);
                }
            }
        }
    }

    private checkTypeArguments(typeNode: ASTGenericTypeInstantiationNode, module: JavaBaseModule) {
        let parameterizedType = typeNode.resolvedType;
        if (!(parameterizedType instanceof GenericVariantOfJavaClass || parameterizedType instanceof GenericVariantOfJavaInterface)) return;

        let typeParameters = parameterizedType.isGenericVariantOf.genericTypeParameters;
        for (let i = 0; i < typeNode.actualTypeArguments.length && i < typeParameters.length; i++) {
            let gp = typeParameters[i];
            let gpType = parameterizedType.typeArguments[i];
            if (!gpType || gpType.kind == "wildcard") continue;
            if (!gpType.isPrimitive && !TypeRelations.satisfiesBounds(gpType, gp, parameterizedType.substitution)) {
                this.ctx.pushError(JCM.cantReplaceGenericParamterBy(gp.getDeclaration(), gpType.toString()), typeNode.range, module);
            }
        }
    }

}
