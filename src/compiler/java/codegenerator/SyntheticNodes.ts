import type { IRange } from "../../common/range/Range";
import { TokenType } from "../TokenType";
import type { ASTBaseTypeNode, ASTCastNode, ASTGenericTypeInstantiationNode, ASTLambdaFunctionDeclarationNode, ASTMethodCallNode, ASTNewArrayNode, ASTNewObjectNode, ASTParameterNode, ASTReturnNode, ASTStatementNode, ASTSymbolNode, ASTTermNode, ASTTypeNode } from "../parser/AST";
import type { JavaType } from "../types/JavaType";
import type { NonPrimitiveType } from "../types/NonPrimitiveType";

/**
 * AST nodes of code which the code generator builds itself, e.g. the lambda function of a method reference (see
 * InnerClassCodeGenerator.compileMethodReference). All parts of such a node get the same range, so errors in them are
 * reported there.
 */
export class SyntheticNodes {

    static symbol(identifier: string, range: IRange): ASTSymbolNode {
        return { kind: TokenType.symbol, range, identifier };
    }

    static methodCall(identifier: string, object: ASTTermNode, parameterValues: ASTTermNode[], range: IRange): ASTMethodCallNode {
        return {
            kind: TokenType.methodCall, range, identifier, identifierRange: range,
            nodeToGetObject: object, parameterValues, commaPositions: []
        };
    }

    /** parameter without type: it gets the type of the functional interface's parameter */
    static parameter(identifier: string, range: IRange): ASTParameterNode {
        return {
            kind: TokenType.parameterDeclaration, range, identifier, identifierRange: range,
            type: undefined, isEllipsis: false, isFinal: false, trackMissingReadAccess: false
        };
    }

    static cast(type: NonPrimitiveType, objectToCast: ASTTermNode, range: IRange): ASTCastNode {
        return <ASTCastNode>{ kind: TokenType.castValue, range, castType: SyntheticNodes.type(type, range), objectToCast };
    }

    /** type node which is already resolved */
    static type(type: JavaType, range: IRange): ASTBaseTypeNode {
        return {
            kind: TokenType.baseType, range, resolvedType: type,
            identifiers: [{ identifier: type.identifier, identifierRange: range }]
        };
    }

    /** baseType<>: the type arguments are inferred like for the diamond operator */
    static diamond(baseType: ASTTypeNode, rawType: NonPrimitiveType, range: IRange): ASTGenericTypeInstantiationNode {
        return <ASTGenericTypeInstantiationNode>{
            kind: TokenType.genericTypeInstantiation, range, baseType, actualTypeArguments: [],
            isDiamond: true, resolvedType: rawType
        };
    }

    static newObject(type: ASTTypeNode, parameterValues: ASTTermNode[], range: IRange): ASTNewObjectNode {
        return {
            kind: TokenType.newObject, range, klassIdentifierRange: range, type,
            parameterValues, commaPositions: []
        };
    }

    /** new elementType[length] */
    static newArray(elementType: JavaType, length: ASTTermNode, range: IRange): ASTNewArrayNode {
        return { kind: TokenType.newArray, range, arrayType: SyntheticNodes.type(elementType, range), dimensions: [length] };
    }

    static returnStatement(term: ASTTermNode, range: IRange): ASTReturnNode {
        return <ASTReturnNode>{ kind: TokenType.keywordReturn, range, term, keywordReturnRange: range };
    }

    static lambdaFromMethodReference(parameters: ASTParameterNode[], statement: ASTStatementNode, range: IRange): ASTLambdaFunctionDeclarationNode {
        return { kind: TokenType.lambdaOperator, range, parameters, statement, builtFromMethodReference: true };
    }

}
