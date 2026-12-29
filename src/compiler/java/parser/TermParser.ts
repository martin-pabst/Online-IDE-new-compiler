import { EmptyRange, IRange, Range } from "../../common/range/Range.ts";
import { TokenType, TokenTypeReadable } from "../TokenType.ts";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { Token } from "../lexer/Token.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule.ts";
import { ReplaceTokenQuickfix } from "../monacoproviders/quickfix/ReplaceTokenQuickfix.ts";
import { ASTCastNode, ASTClassDefinitionNode, ASTEnumDefinitionNode, ASTInterfaceDefinitionNode, ASTLambdaFunctionDeclarationNode, ASTNewObjectNode, ASTSelectArrayElementNode, ASTStatementNode, ASTTermNode, ASTTypeNode, ASTSymbolNode, BinaryOperator, ASTAnonymousClassNode, ASTReturnNode, ASTMethodDeclarationNode, ASTGenericTypeInstantiationNode, ASTArrayTypeNode, ASTArrayLiteralNode, ASTMethodCallNode, ASTBaseTypeNode, ASTThisNode, ASTNodeWithIdentifier, ASTAttributeDereferencingNode, ASTMethodReferenceNode, ASTUnaryPrefixNode, ASTBinaryNode, ASTSwitchCaseNode, ASTInstanceofNode, ASTPattern, ASTRecordPatternNode } from "./AST.ts";
import { ASTNodeFactory } from "./ASTNodeFactory.ts";
import { TokenIterator } from "./TokenIterator.ts";

export abstract class TermParser extends TokenIterator {
    static assignmentOperators = [TokenType.assignment, TokenType.plusAssignment, TokenType.minusAssignment,
    TokenType.multiplicationAssignment, TokenType.divisionAssignment, TokenType.moduloAssignment,
    TokenType.ANDAssigment, TokenType.XORAssigment, TokenType.ORAssigment,
    TokenType.shiftLeftAssigment, TokenType.shiftRightAssigment, TokenType.shiftRightUnsignedAssigment];

    /**
     * Statement expressions are expressions which may be used as statements:
     * method calls, object creation, assignments, ++ and -- (and print/println in this java dialect)
     * see https://docs.oracle.com/javase/specs/jls/se21/html/jls-14.html#jls-14.8
     */
    static isStatementExpression(term: ASTTermNode): boolean {
        switch (term.kind) {
            case TokenType.methodCall:
            case TokenType.newObject:
            case TokenType.anonymousClass:
            case TokenType.plusPlusMinusMinusSuffix:
            case TokenType.print:       // print(...) and println(...)
                return true;
            case TokenType.unaryPrefixOp:
                let prefixOperator = (<ASTUnaryPrefixNode>term).operator;
                return prefixOperator == TokenType.plusPlus || prefixOperator == TokenType.minusMinus;
            case TokenType.binaryOp:
                return TermParser.assignmentOperators.includes((<ASTBinaryNode>term).operator);
        }
        return false;
    }

    /**
     * Token directly after the last unary minus: the literals 2147483648 and 9223372036854775808L are only allowed
     * there (Token.isMinValueMagnitude)
     */
    private tokenAfterUnaryMinus?: Token;

    static unaryPrefixOperators: TokenType[] = [
        TokenType.plus, TokenType.minus, TokenType.not, TokenType.tilde, TokenType.plusPlus, TokenType.minusMinus
    ];

    static assignmentPrecedence = 0;
    static ternaryPrecedence = 1;

    /**
     * Binary operators, lowest precedence first. Assignment operators and the ternary operator ? : are
     * right-associative, all others left-associative. Unary operators, casts, array access and member access bind
     * tighter than all of them (see parsePraefixSuffix).
     */
    static operatorPrecedence: TokenType[][] = [
        TermParser.assignmentOperators, // 0
        [],                             // 1: ternary operator, see parseBinary
        [TokenType.or],                 // 2
        [TokenType.and],                // 3
        [TokenType.OR],                 // 4
        [TokenType.XOR],                // 5
        [TokenType.ampersand],          // 6
        [TokenType.equal, TokenType.notEqual],      // 7
        [TokenType.keywordInstanceof, TokenType.lower, TokenType.lowerOrEqual, TokenType.greater, TokenType.greaterOrEqual],    // 8
        [TokenType.shiftLeft, TokenType.shiftRight, TokenType.shiftRightUnsigned],  // 9
        [TokenType.plus, TokenType.minus],                                          // 10
        [TokenType.multiplication, TokenType.division, TokenType.modulo]           // 11
    ];

    operatorToPrecedenceMap: { [op: number]: number } = {};

    nodeFactory!: ASTNodeFactory;

    currentClassOrInterface?: ASTClassDefinitionNode | ASTInterfaceDefinitionNode | ASTEnumDefinitionNode;
    currentMethod?: ASTMethodDeclarationNode;

    // true while parsing static fields, static methods and static initializers
    // (generic type parameters of the enclosing class are not accessible there)
    isInStaticContext: boolean = false;

    firstStatementInsideMethodBodyNotYetCompiled: boolean = true;

    constructor(public module: JavaCompiledModule) {
        super(module.tokens!, module);

        this.initOperatorToPrecedenceMap();

    }

    initOperatorToPrecedenceMap() {
        for (let i = 0; i < TermParser.operatorPrecedence.length; i++) {
            for (let op of TermParser.operatorPrecedence[i]) {
                this.operatorToPrecedenceMap[op] = i;
            }
        }
    }

    abstract parseStatementOrExpression(): ASTStatementNode | undefined;

    abstract parseSwitchExpression(): ASTSwitchCaseNode | undefined;

    /**
     * true while parsing the constants or the guard of a case label: case FOO -> ... is no lambda function
     */
    protected insideSwitchLabel: boolean = false;

    /**
     * Grammar:
     * https://docs.oracle.com/javase/specs/jls/se8/html/jls-19.html
     *
     * Operator precedence:
     * https://introcs.cs.princeton.edu/java/11precedence/
     *
     */


    parseTerm(): ASTTermNode | undefined {
        return this.parseBinary(0);
    }

    /**
     * Precedence climbing: parses an operand followed by all binary operators with precedence >= minPrecedence
     * (and their right operands). Left-associative operators parse their right operand with precedence + 1, so
     * a - b - c becomes (a - b) - c. Right-associative operators (assignment, ? :) parse it with their own
     * precedence, so a = b = c becomes a = (b = c) and a ? b : c ? d : e becomes a ? b : (c ? d : e).
     * A colon isn't an operator, so it ends the term (e.g. case 3 + 4:) unless it belongs to a ?.
     */
    parseBinary(minPrecedence: number): ASTTermNode | undefined {
        let left = this.parsePraefixSuffix();
        if (!left) return undefined;

        while (true) {
            let operator = this.tt;
            let precedence = operator == TokenType.ternaryOperator ? TermParser.ternaryPrecedence : this.operatorToPrecedenceMap[operator];
            if (precedence === undefined || precedence < minPrecedence) return left;
            let operatorRange = this.cct.range;
            this.nextToken();

            if (operator == TokenType.ternaryOperator) {
                // JLS 15.25: condition ? Expression : ConditionalExpression
                // (the code generator ignores ternary nodes with missing parts, their errors are reported here)
                let termIfTrue = this.parseBinary(0);
                if (!termIfTrue) this.pushError(JCM.secondOperandExpected("?"), "error");
                if (this.tt != TokenType.colon) {
                    this.pushError(JCM.colonExpectedAfterTernaryOperator(), "error", Range.plusRange(left.range, termIfTrue?.range ?? operatorRange));
                    return this.nodeFactory.buildTernaryNode(left, termIfTrue, undefined, operatorRange);
                }
                this.nextToken();
                let termIfFalse = this.parseBinary(TermParser.ternaryPrecedence);
                if (!termIfFalse) this.pushError(JCM.secondOperandExpected(":"), "error");
                left = this.nodeFactory.buildTernaryNode(left, termIfTrue, termIfFalse, operatorRange);
                continue;
            }

            // right operand of instanceof is a type or a pattern: o instanceof String, o instanceof String s,
            // o instanceof Point(int x, var y)
            if (operator == TokenType.keywordInstanceof) {
                let instanceofNode = this.parseInstanceofRightSide(left, operatorRange);
                if (!instanceofNode) return left;
                left = instanceofNode;
                continue;
            }

            let right = this.parseBinary(precedence == TermParser.assignmentPrecedence ? precedence : precedence + 1);
            if (!right) {
                this.pushError(JCM.secondOperandExpected(TokenTypeReadable[operator]), "error");
                return left;
            }

            left = this.nodeFactory.buildBinaryNode(<BinaryOperator>operator, operatorRange, left, right);
        }
    }

    /**
     * Right side of instanceof (JLS §15.20.2): a type (o instanceof ArrayList<?>), a type pattern
     * (o instanceof final String s) or a record pattern (o instanceof Point(int x, var y)). Current token is the
     * one after instanceof.
     */
    private parseInstanceofRightSide(left: ASTTermNode, operatorRange: IRange): ASTInstanceofNode | undefined {
        let startRange = this.cct.range;
        let isFinal = this.comesToken(TokenType.keywordFinal, true);
        let type = this.parseType(false);
        if (!type) {
            this.pushError(JCM.secondOperandExpected(TokenTypeReadable[TokenType.keywordInstanceof]), "error");
            return undefined;
        }

        let pattern: ASTPattern | undefined;
        if (this.tt == TokenType.leftBracket) {
            pattern = this.parseRecordPatternRest(startRange, type, isFinal);
        } else if (this.tt == TokenType.identifier) {
            pattern = this.nodeFactory.buildTypePatternNode(startRange, type, this.getAndSkipToken(), isFinal);
        } else if (isFinal) {
            this.pushError(JCM.identifierExpected("" + this.cct.value), "error");
        }

        return this.nodeFactory.buildInstanceofNode(left, operatorRange, type, pattern);
    }

    /**
     * Pattern (JLS §14.30.1): type pattern ([final] Type identifier) or record pattern (Type(pattern, ...)).
     * @param nested component of a record pattern (only there var is allowed, see PatternCodeGenerator)
     */
    parsePattern(nested: boolean): ASTPattern | undefined {
        let startRange = this.cct.range;
        let isFinal = this.comesToken(TokenType.keywordFinal, true);
        let type = this.parseType(false);
        if (!type) {
            this.pushError(JCM.typeExpected("" + this.cct.value), "error");
            return undefined;
        }

        if (this.tt == TokenType.leftBracket) return this.parseRecordPatternRest(startRange, type, isFinal);

        let identifier = this.expectAndSkipIdentifierAsToken();
        if (identifier.value == "") return undefined;
        return this.nodeFactory.buildTypePatternNode(startRange, type, identifier, isFinal);
    }

    /**
     * Component patterns of a record pattern, e.g. (int x, Point(var a, var b)). Current token is (.
     */
    private parseRecordPatternRest(startRange: IRange, type: ASTTypeNode, isFinal: boolean): ASTRecordPatternNode {
        if (isFinal) this.pushError(JCM.unexpectedToken("final"), "error", startRange);
        let node = this.nodeFactory.buildRecordPatternNode(startRange, type);
        this.nextToken();   // skip (

        if (!this.comesToken(TokenType.rightBracket, false)) {
            do {
                let component = this.parsePattern(true);
                if (!component) break;
                node.components.push(component);
            } while (this.comesToken(TokenType.comma, true));
        }

        this.expect(TokenType.rightBracket, true);
        this.setEndOfRange(node);
        return node;
    }

    /**
     * Operand with any number of unary prefix operators: - -x, !!b, -~x
     */
    parsePraefixSuffix(): ASTTermNode | undefined {
        if (TermParser.unaryPrefixOperators.includes(this.tt)) {
            let prefix = this.getAndSkipToken();
            if (prefix.tt == TokenType.minus) this.tokenAfterUnaryMinus = this.cct;
            let operand = this.parsePraefixSuffix();
            return operand && this.nodeFactory.buildUnaryPrefixNode(prefix, operand);
        }
        return this.parsePostfix();
    }

    /**
     * Operand with optional suffix operator ++ or --, which binds tighter than prefix operators: -x++ == -(x++)
     */
    parsePostfix(): ASTTermNode | undefined {
        let term = this.parseTermUnary();
        if (this.tt == TokenType.plusPlus || this.tt == TokenType.minusMinus) {
            let suffix = this.getAndSkipToken();
            if (term) term = this.nodeFactory.buildPlusPlusMinusMinusSuffixNode(suffix, term);
        }
        return term;
    }

    /**
     *
     */

    parseTermUnary(): ASTTermNode | undefined {

        let node: ASTTermNode | undefined = undefined;


        switch (this.tt) {
            case TokenType.leftBracket:
                let tokenTypeAfterRightBracket = this.findTokenTypeAfterCorrespondingRightBracket();
                switch (tokenTypeAfterRightBracket) {
                    case TokenType.lambdaOperator:
                        node = this.insideSwitchLabel ? this.parseBracketedTerm() : this.parseLambdaFunctionDefinition();
                        break;
                    case TokenType.leftBracket:
                    case TokenType.identifier:
                    case TokenType.keywordThis:
                    case TokenType.keywordSuper:
                    case TokenType.shortConstant:
                    case TokenType.integerLiteral:
                    case TokenType.longConstant:
                    case TokenType.floatLiteral:
                    case TokenType.doubleConstant:
                    case TokenType.booleanLiteral:
                    case TokenType.stringLiteral:
                    case TokenType.charLiteral:
                    case TokenType.true:
                    case TokenType.false:
                    case TokenType.not:
                    case TokenType.tilde:
                    case TokenType.keywordNull:     // (Object[]) null
                    case TokenType.keywordNew:      // (Object) new Integer[2]

                        node = this.parseCastedObject();
                        break;
                    case TokenType.plus:
                    case TokenType.minus:
                    case TokenType.plusPlus:
                    case TokenType.minusMinus:
                        // (int) -x is a cast, (a) - b is a subtraction (like in Java: only casts to primitive types may be followed by unary + or -)
                        if (this.isPrimitiveTypeInsideBrackets()) {
                            node = this.parseCastedObject();
                        } else {
                            node = this.parseBracketedTerm();
                        }
                        break;
                    default:
                        node = this.parseBracketedTerm();
                }
                break;
            case TokenType.identifier:
                if (this.isArrayTypeFollowedByDoubleColon()) {
                    node = this.parseArrayConstructorReference();
                    break;
                }
                switch (this.lookahead(1).tt) {
                    case TokenType.leftBracket:
                        node = this.parseMethodCall(undefined);
                        break;
                    case TokenType.lambdaOperator:
                        node = this.insideSwitchLabel ? this.parseVariable() : this.parseLambdaFunctionDefinition();
                        break;
                    default:
                        node = this.parseVariable();

                }
                break;
            case TokenType.keywordNew:
                // parse new ArrayList<String>(), new int[10][20], new ArrayList<Integer>[20], ...
                let leftBracketOrLeftSquareBracket = this.lookForTokenTillOtherToken([TokenType.leftBracket, TokenType.leftSquareBracket, TokenType.leftRightSquareBracket], [TokenType.semicolon, TokenType.leftCurlyBracket])
                switch (leftBracketOrLeftSquareBracket) {
                    case TokenType.leftBracket:
                        node = this.parseNewObjectInstantiation(undefined);
                        break;
                    case TokenType.leftSquareBracket:
                    case TokenType.leftRightSquareBracket:
                        node = this.parseNewArray();
                        break;
                    default:
                        this.pushError(JCM.wrongSyntaxAfterKeywordNew(), "error");
                        this.skipTokensTillEndOfLineOr([TokenType.semicolon, TokenType.comma, TokenType.rightBracket], false);
                        break;
                }
                break;
            case TokenType.keywordPrint:
            case TokenType.keywordPrintln:
                node = this.parsePrintStatement();
                break;
            case TokenType.shortConstant:
            case TokenType.integerLiteral:
            case TokenType.floatLiteral:
            case TokenType.doubleConstant:
            case TokenType.longConstant:
            case TokenType.charLiteral:
            case TokenType.stringLiteral:
            case TokenType.booleanLiteral:
            case TokenType.keywordNull:
                let constantToken = this.getAndSkipToken();
                if (constantToken.isMinValueMagnitude && constantToken !== this.tokenAfterUnaryMinus) {
                    let isLong = constantToken.tt == TokenType.longConstant;
                    this.pushError(JCM.integerLiteralTooLarge(isLong ? "9223372036854775808L" : "2147483648", isLong ? "long" : "int"), "error", constantToken.range);
                }
                node = this.nodeFactory.buildConstantNode(constantToken);
                break;
            case TokenType.keywordThis:
                let thisToken = this.getAndSkipToken();
                node = this.nodeFactory.buildThisNode(thisToken);
                if (this.comesToken(TokenType.leftBracket, false)) {
                    node = this.buildMethodCallNode(thisToken, node);
                    if(!this.firstStatementInsideMethodBodyNotYetCompiled){
                        this.pushError(JCM.thisCallInsideConstructorAfterFirstStatement(), "error", thisToken.range);
                    }
                }
                break;
            case TokenType.keywordSuper:
                let superToken = this.getAndSkipToken();
                node = this.nodeFactory.buildSuperNode(superToken);
                if (this.comesToken(TokenType.leftBracket, false)) {
                    node = this.buildMethodCallNode(superToken, node);
                    if(!this.firstStatementInsideMethodBodyNotYetCompiled){
                        this.pushError(JCM.superCallInsideConstructorAfterFirstStatement(), "error", superToken.range);
                    }
                }
                break;
            case TokenType.leftCurlyBracket:
                node = this.parseArrayLiteral();
                break;
            case TokenType.keywordSwitch:
                // switch expression: int x = switch(a) { case 1 -> 10; default -> 0; };
                let oldInsideSwitchLabel = this.insideSwitchLabel;
                this.insideSwitchLabel = false;
                node = this.parseSwitchExpression();
                this.insideSwitchLabel = oldInsideSwitchLabel;
                break;
            case TokenType.keywordElse:
                this.pushError(JCM.unexpectedToken("" + this.cct.value));
                this.nextToken();
                break;
        }

        if (node) {
            while ([TokenType.dot, TokenType.leftSquareBracket].indexOf(this.tt) >= 0) {

                switch (this.tt) {
                    case TokenType.dot:
                        this.nextToken(); // skip dot
                        //@ts-ignore
                        if (this.tt == TokenType.keywordNew) {
                            node = this.parseNewObjectInstantiation(node);
                        } else {
                            node = this.parseAttributeOrMethodCall(node)
                        }
                        break;
                    case TokenType.leftSquareBracket:
                        node = this.parseSelectArrayElement(node);
                        break;
                }

            }

            if (node && this.tt == TokenType.doubleColon) {
                node = this.parseMethodReference(node);
            }
        }

        return node;

    }

    /**
     * Method reference, e.g. String::length, list::add, this::draw, Math::max, ArrayList::new.
     * Current token is ::, objectOrType is the term in front of it.
     */
    parseMethodReference(objectOrType: ASTTermNode): ASTMethodReferenceNode | undefined {
        this.nextToken(); // skip ::
        let identifier: Token;
        if (this.tt == TokenType.keywordNew) {
            identifier = this.getAndSkipToken();
        } else {
            identifier = this.expectAndSkipIdentifierAsToken();
            if (identifier.value == "") return undefined;
        }
        return this.nodeFactory.buildMethodReferenceNode(objectOrType, identifier);
    }


    /**
     * Current token is an identifier. Is it the beginning of an array type followed by ::, e.g. int[]::new,
     * java.lang.String[][]::new?
     */
    isArrayTypeFollowedByDoubleColon(): boolean {
        let i = 1;
        while (this.lookahead(i).tt == TokenType.dot && this.lookahead(i + 1).tt == TokenType.identifier) i += 2;
        if (this.lookahead(i).tt != TokenType.leftRightSquareBracket) return false;
        while (this.lookahead(i).tt == TokenType.leftRightSquareBracket) i++;
        return this.lookahead(i).tt == TokenType.doubleColon;
    }

    /**
     * Array constructor reference, e.g. int[]::new (JLS §15.13). Current token is the first identifier of the type.
     */
    parseArrayConstructorReference(): ASTMethodReferenceNode | undefined {
        // like new String[n]: elements of String arrays are javascript strings
        let arrayType = this.parseType(true);
        this.nextToken(); // skip ::
        let newToken = this.cct;
        if (!arrayType || !this.expect(TokenType.keywordNew, true)) return undefined;
        return this.nodeFactory.buildMethodReferenceNode(undefined, newToken, arrayType);
    }

    parseAttributeOrMethodCall(node: ASTTermNode | undefined): ASTTermNode | undefined {
        if (!node) {
            this.pushError(JCM.dotOperatorNotExpected(), "error");
            return undefined;
        } else {
            if (this.tt == TokenType.keywordThis) {
                return this.parseQualifiedThis(node);
            }
            if (this.tt == TokenType.lower) {
                return this.parseMethodCallWithTypeArguments(node);
            }
            if (this.lookahead(1).tt == TokenType.leftBracket) {
                return this.parseMethodCall(node);
            } else {
                let identifier =
                    this.tt == TokenType.keywordSuper ? this.getAndSkipToken() : this.expectAndSkipIdentifierAsToken();
                if (identifier.value == "") return node;
                return this.nodeFactory.buildAttributeDereferencingNode(node, identifier);
            }
        }
    }

    /**
     * Qualified this, e.g. Outer.this inside an inner class of Outer. Current token is this,
     * qualifierNode is the term in front of the dot.
     */
    parseQualifiedThis(qualifierNode: ASTTermNode): ASTThisNode | undefined {
        let thisToken = this.getAndSkipToken();

        let qualifyingIdentifiers: ASTNodeWithIdentifier[] = [];
        let node: ASTTermNode | undefined = qualifierNode;
        while (node?.kind == TokenType.dereferenceAttribute) {
            let attributeNode = <ASTAttributeDereferencingNode>node;
            qualifyingIdentifiers.unshift({ identifier: attributeNode.attributeIdentifier, identifierRange: attributeNode.range });
            node = attributeNode.nodeToGetObject;
        }

        if (node?.kind != TokenType.symbol) {
            this.pushError(JCM.qualifiedThisNeedsClassIdentifier(), "error", Range.plusRange(qualifierNode.range, thisToken.range));
            return undefined;
        }

        qualifyingIdentifiers.unshift({ identifier: (<ASTSymbolNode>node).identifier, identifierRange: node.range });

        return this.nodeFactory.buildQualifiedThisNode(thisToken, qualifyingIdentifiers);
    }

    /**
     * Call of a generic method with explicit type arguments, e.g. Util.<String>id("x") or this.<T>first(list).
     * Current token is <, nodeToGetObject is the term in front of the dot.
     */
    parseMethodCallWithTypeArguments(nodeToGetObject: ASTTermNode): ASTTermNode | undefined {
        let typeArguments = this.parseTypeArguments();
        for (let typeArgument of typeArguments) {
            if (typeArgument.kind == TokenType.wildcardType) {
                this.pushError(JCM.wildcardAsTypeArgumentOfMethod(), "error", typeArgument.range);
            }
        }
        let node = this.parseMethodCall(nodeToGetObject);
        if (node?.kind == TokenType.methodCall) (<ASTMethodCallNode>node).typeArguments = typeArguments;
        return node;
    }

    parseMethodCall(nodeToGetObject: ASTTermNode | undefined): ASTTermNode | undefined {
        let identifier = this.expectAndSkipIdentifierAsToken();
        if (identifier.value == "") return nodeToGetObject;
        return this.buildMethodCallNode(identifier, nodeToGetObject);
    }

    buildMethodCallNode(identifier: Token, nodeToGetObject: ASTTermNode | undefined): ASTMethodCallNode | undefined {
        this.expect(TokenType.leftBracket, true);
        let methodCallNode = this.nodeFactory.buildMethodCallNode(identifier, nodeToGetObject);

        if (this.tt != TokenType.rightBracket) {
            do {
                let termNode = this.parseTerm();
                if (termNode) methodCallNode.parameterValues.push(termNode);
                if (this.comesToken(TokenType.comma, false)) {
                    methodCallNode.commaPositions.push(Range.getStartPosition(this.cct.range));
                }
            } while (this.comesToken(TokenType.comma, true));
        }

        methodCallNode.rightBracketPosition = Range.getStartPosition(this.cct.range);
        this.expect(TokenType.rightBracket, true);
        this.setEndOfRange(methodCallNode);
        return methodCallNode;
    }

    parseLambdaFunctionDefinition(): ASTLambdaFunctionDeclarationNode {

        let lambdaNode = this.nodeFactory.buildLambdaFunctionDeclarationNode(this.cct);

        // form (int x, y) -> ... or
        if (this.tt == TokenType.leftBracket) {
            this.nextToken();
            //@ts-ignore
            if (this.tt != TokenType.rightBracket) {
                do {
                    let startRange = this.cct.range;
                    let withoutType = [TokenType.comma, TokenType.rightBracket].indexOf(this.lookahead(1).tt) >= 0;

                    let type: ASTTypeNode | undefined;

                    if (!withoutType) {
                        type = this.parseType(false);
                    }

                    let identifier = this.expectAndSkipIdentifierAsToken();
                    if (identifier.value != "") {
                        lambdaNode.parameters.push(this.nodeFactory.buildParameterNode(startRange, identifier, type, false, false));
                    }

                } while (this.comesToken(TokenType.comma, true));
            }

            this.expect(TokenType.rightBracket, true);
        } else {
            let identifier = this.expectAndSkipIdentifierAsToken();
            if (identifier.value != "") lambdaNode.parameters.push(this.nodeFactory.buildParameterNode(identifier.range, identifier, undefined, false, false));
        }

        this.expect(TokenType.lambdaOperator, true);

        if (this.comesToken(TokenType.leftCurlyBracket, false)) {
            lambdaNode.statement = this.parseStatementOrExpression();
        } else {
            let expression = this.parseTerm();
            if (expression) {
                let statement: ASTReturnNode = {
                    kind: TokenType.keywordReturn,
                    range: expression?.range,
                    term: expression,
                    keywordReturnRange: expression.range
                }
                lambdaNode.statement = statement;
            } else {
                this.pushError(JCM.cantGetTypeOfExpression())
            }
        }

        this.setEndOfRange(lambdaNode);

        return lambdaNode;
    }

    parseType(replaceStringByPrimitiveString: boolean): ASTTypeNode | undefined {

        let returnedType: ASTTypeNode | undefined;

        switch (this.tt) {
            case TokenType.keywordVoid:
                returnedType = this.nodeFactory.buildVoidTypeNode(this.getRangeAndThenSkipToken());
                break;
            case TokenType.keywordVar:
                returnedType = this.nodeFactory.buildVarTypeNode(this.getRangeAndThenSkipToken());
                break;
            case TokenType.ternaryOperator:
                let wildcardType = this.nodeFactory.buildWildcardTypeNode(this.getRangeAndThenSkipToken());
                if (this.comesToken(TokenType.keywordExtends, true)) {
                    do {
                        let t1 = this.parseType(false);
                        if (t1) wildcardType.extends.push(t1);
                    } while (this.comesToken(TokenType.ampersand, true));
                }
                if (this.comesToken(TokenType.keywordSuper, true)) {
                    wildcardType.super = this.parseType(false);
                }
                returnedType = wildcardType;
                break;
            case TokenType.identifier:
                let type: ASTTypeNode = this.parseClassOrInterfaceType(replaceStringByPrimitiveString);

                // inner class of a parameterized type, e.g. Outer<String>.Inner or Outer<String>.Inner<Integer>
                while (type.kind == TokenType.genericTypeInstantiation && this.comesToken(TokenType.dot, false)
                    && this.lookahead(1).tt == TokenType.identifier) {
                    this.nextToken();   // skip .
                    type = this.parseClassOrInterfaceType(false, <ASTGenericTypeInstantiationNode>type);
                }

                if (this.comesToken(TokenType.leftRightSquareBracket, true)) {
                    type = this.nodeFactory.buildArrayTypeNode(type, type.range);
                    // [][][] at the end of type
                    while (this.comesToken(TokenType.leftRightSquareBracket, true)) (<ASTArrayTypeNode>type).arrayDimensions++;
                    this.setEndOfRange(type);
                }

                returnedType = type;
                break;
        }

        if (returnedType) {
            this.module.ast?.collectedTypeNodes!.push(returnedType);
        }

        return returnedType;

    }


    /**
     * Class or interface type without array dimensions, e.g. String, java.util.List<String>, Outer.Inner<T>.
     * Current token is the first identifier.
     * @param qualifier parameterized type in front of the identifiers, e.g. Outer<String> in Outer<String>.Inner
     */
    parseClassOrInterfaceType(replaceStringByPrimitiveString: boolean, qualifier?: ASTGenericTypeInstantiationNode): ASTTypeNode {
        let range: IRange = this.cct.range;
        let identifier = this.expectAndSkipIdentifierAsString();

        if (identifier == "string") {
            let error = this.pushError(JCM.useOfStringWithSmallLetterAsIdentifier(), "error", range);
            this.module.quickfixes.push(new ReplaceTokenQuickfix(range, "String", JCM.upperCaseStringQuickfixMessage(), error));
        }

        if (this.comesToken(TokenType.ellipsis, false)) replaceStringByPrimitiveString = true;

        if (replaceStringByPrimitiveString && identifier == "String" && !qualifier) {
            identifier = "string";
        }

        let type: ASTTypeNode = this.nodeFactory.buildBaseTypeNode(identifier, range);
        if (qualifier) {
            (<ASTBaseTypeNode>type).qualifier = qualifier;
            type.range = { ...qualifier.range };
        }

        while (this.comesToken(TokenType.dot, true)) {
            let stringToken = this.expectAndSkipIdentifierAsToken();
            if (stringToken) {
                (<ASTBaseTypeNode>type).identifiers.push({
                    identifier: <string>stringToken.value,
                    identifierRange: stringToken.range
                });
                this.setEndOfRange(type);
            }
        }


        this.setEndOfRange(type);

        if (this.comesToken(TokenType.lower, false)) {     // generic parameter invocation?
            type = this.nodeFactory.buildGenericTypeInstantiationNode(type, type.range);
            (<ASTGenericTypeInstantiationNode>type).actualTypeArguments = this.parseTypeArguments();
            this.setEndOfRange(type);

            if ((<ASTGenericTypeInstantiationNode>type).actualTypeArguments.length == 0) {
                (<ASTGenericTypeInstantiationNode>type).isDiamond = true;
            }
        }

        return type;
    }

    /**
     * Type arguments, e.g. <String, List<Integer>>, or <> (diamond). Current token is <.
     */
    parseTypeArguments(): ASTTypeNode[] {
        this.nextToken();   // skip <
        let typeArguments: ASTTypeNode[] = [];
        do {
            let typeArgument = this.parseType(false);
            if (typeArgument) typeArguments.push(typeArgument);
        } while (this.comesToken(TokenType.comma, true))

        if (this.comesToken([TokenType.shiftRight, TokenType.shiftRightUnsigned], false)) {
            this.exchangeShiftRightForTwoClosingGreater();
        }

        this.expect(TokenType.greater, true);
        return typeArguments;
    }

    buildBaseType(identifier: string): ASTTypeNode {
        let type: ASTTypeNode;
        if (identifier == "void") {
            type = this.nodeFactory.buildVoidTypeNode(EmptyRange.instance);
        } else {
            type = this.nodeFactory.buildBaseTypeNode(identifier, EmptyRange.instance);
        }

        this.module.ast?.collectedTypeNodes!.push(type);

        return type;
    }


    static primitiveTypeIdentifiers: string[] = ["byte", "short", "int", "long", "float", "double", "char", "boolean"];

    /**
     * current token is (
     * returns true if tokens are ( primitiveType )
     */
    isPrimitiveTypeInsideBrackets(): boolean {
        let identifier = this.lookahead(1);
        return identifier.tt == TokenType.identifier && TermParser.primitiveTypeIdentifiers.indexOf(<string>identifier.value) >= 0
            && this.lookahead(2).tt == TokenType.rightBracket;
    }

    /**
     * current token is (
     */
    parseBracketedTerm(): ASTTermNode | undefined {
        let startPos = this.cct.range;
        this.nextToken();
        let node = this.parseTerm();
        if (node) {
            let range: IRange = {
                startColumn: startPos.startColumn,
                startLineNumber: startPos.startLineNumber,
                endColumn: this.cct.range.endColumn,
                endLineNumber: this.cct.range.endLineNumber
            }
            this.expect(TokenType.rightBracket, true);

            // Brackets around a lambda function or method reference don't change anything, e.g. (x -> x + 1). Without
            // them it gets the target type of its context (assignment, argument, cast) as if they weren't there.
            if (node.kind == TokenType.lambdaOperator || node.kind == TokenType.methodReference) return node;

            node.parenthesisNeeded = true;
            node = this.nodeFactory.buildBracketNode(range, node);
        }
        return node;
    }

    parseCastedObject(): ASTCastNode | undefined {
        let startToken = this.cct;
        this.nextToken(); // skip (
        let type = this.parseType(false);
        this.expect(TokenType.rightBracket);
        // unary prefix and suffix operators bind stronger than the cast operator: (int) -x, (int) x++
        let term = this.parsePraefixSuffix();

        if (type && term) {
            let castNode = this.nodeFactory.buildCastNode(startToken, type, term);
            this.setEndOfRange(castNode);
            return castNode;
        }

        return undefined;
    }

    parseVariable(): ASTSymbolNode | undefined {
        let identifier = this.expectAndSkipIdentifierAsToken();
        if (identifier.value != "") {
            return this.nodeFactory.buildVariableNode(identifier);
        }

        return undefined;
    }


    parseNewArray(): ASTTermNode | undefined {
        let startToken = this.cct;
        this.nextToken(); // skip new keyword
        let type = this.parseType(true);

        if (!type) return undefined;

        let newArrayNode = this.nodeFactory.buildNewArrayNode(startToken, type, []);


        let dimension: number = 0;
        if (this.comesToken(TokenType.leftSquareBracket, false)) {
            do {
                // [] or [ ]
                let withSpace = this.tt == TokenType.leftSquareBracket && this.lookahead(1).tt == TokenType.rightSquareBracket;
                if (withSpace || this.comesToken(TokenType.leftRightSquareBracket, false)) {
                    if (dimension == 0) {
                        this.pushError(JCM.firstArrayDimensionMustNotBeZero(), "error");
                    } else {
                        newArrayNode.dimensionsWithoutLength = (newArrayNode.dimensionsWithoutLength ?? 0) + 1;
                    }
                    this.nextToken();
                    if (withSpace) this.nextToken();
                } else {
                    this.nextToken();
                    let termNode = this.parseTerm();
                    if (termNode) {
                        newArrayNode.dimensions.push(termNode);
                        if (newArrayNode.dimensionsWithoutLength) {
                            this.pushError(JCM.arrayLengthAfterDimensionWithoutLength(), "error", termNode.range);
                        }
                    }
                    this.expect(TokenType.rightSquareBracket);
                }
                dimension++;
            } while (this.comesToken([TokenType.leftSquareBracket, TokenType.leftRightSquareBracket], false));


        } else if ('arrayDimensions' in type && 'arrayOf' in type) {
            let dimension = type.arrayDimensions as number;
            newArrayNode.dimensionCount = dimension;
            if (dimension == 1) {
                newArrayNode.arrayType = type.arrayOf as ASTTypeNode;
            } else {
                newArrayNode.arrayType = this.nodeFactory.buildArrayTypeNode(type.arrayOf as ASTTypeNode, undefined, dimension - 1);
            }

            if (this.expect(TokenType.leftCurlyBracket, false)) {
                newArrayNode.initialization = this.parseArrayLiteral();
            } else {
                // the error has been reported; new int[] without elements still has type int[]
                newArrayNode.initialization = this.nodeFactory.buildArrayLiteralNode();
            }

        } else {
            this.pushError(JCM.squareBracketExpected(), "error", startToken.range);
            return undefined;
        }

        this.setEndOfRange(newArrayNode);
        return newArrayNode;
    }

    /**
     *
     * @param node  is undefinded except for instantiating objects of named private classes like object.new ClassIdentifier(...)
     * @returns
     */
    parseNewObjectInstantiation(node: ASTTermNode | undefined): ASTNewObjectNode | ASTAnonymousClassNode | undefined {
        let startToken = this.cct;
        this.nextToken(); // skip new keyword
        let type = this.parseType(false);

        if (!type) return undefined;
        if (node) type.isTypeOfQualifiedNew = true;      // a.new Inner()

        let newObjectNode = this.nodeFactory.buildNewObjectNode(startToken, type, node);

        if (this.expect(TokenType.leftBracket), true) {

            if (this.tt != TokenType.rightBracket) {
                do {
                    let termNode = this.parseTerm();
                    if (termNode) newObjectNode.parameterValues.push(termNode);

                    if (this.comesToken(TokenType.comma, false)) {
                        newObjectNode.commaPositions.push(Range.getStartPosition(this.getCurrentRangeCopy()));
                    }

                } while (this.comesToken(TokenType.comma, true));
            }

            newObjectNode.rightBracketPosition = Range.getStartPosition(this.getCurrentRangeCopy());
            this.expect(TokenType.rightBracket, true);
        }

        this.setEndOfRange(newObjectNode);

        if (this.comesToken(TokenType.leftCurlyBracket, false)) {
            return this.parseAnonymousInnerClassBody(newObjectNode);
        } else {
            return newObjectNode;
        }

    }

    abstract parseAnonymousInnerClassBody(newObjectNode: ASTNewObjectNode): ASTAnonymousClassNode | undefined;

    parseSelectArrayElement(array: ASTTermNode | undefined): ASTSelectArrayElementNode | undefined {
        if (!array) {
            this.skipTokensTillEndOfLineOr([TokenType.rightSquareBracket]);
            return undefined;
        }

        let saeNode = this.nodeFactory.buildSelectArrayElement(array);

        while (this.tt == TokenType.leftSquareBracket) {
            this.nextToken();
            let term = this.parseTerm();
            if (term) saeNode.indices.push(term)
            this.expect(TokenType.rightSquareBracket, true);
        }

        this.setEndOfRange(saeNode);

        return saeNode;

    }

    parsePrintStatement() {
        let printlnStatement = this.nodeFactory.buildPrintStatement(this.cct, this.tt == TokenType.keywordPrintln);

        let printTokenRange = this.getCurrentRangeCopy();

        this.nextToken();


        if (this.expect(TokenType.leftBracket, true)) {
            if (this.tt != TokenType.rightBracket) {
                printlnStatement.firstParameter = this.parseTerm();
            }

            if (this.comesToken(TokenType.comma, true)) {
                printlnStatement.commaPositions.push(Range.getStartPosition(this.lastToken.range));
                printlnStatement.secondParameter = this.parseTerm();
            }

            printlnStatement.rightBracketPosition = Range.getStartPosition(this.cct.range);
            this.module.pushMethodCallPosition(printTokenRange, printlnStatement.commaPositions,
                printlnStatement.isPrintln ? "println" : "print", printlnStatement.rightBracketPosition!
            );

            this.expect(TokenType.rightBracket, true);
        }

        return printlnStatement;
    }

    parseArrayLiteral(): ASTArrayLiteralNode {
        let node: ASTArrayLiteralNode = this.nodeFactory.buildArrayLiteralNode();
        this.expect(TokenType.leftCurlyBracket, true);

        if (!this.comesToken(TokenType.rightCurlyBracket, false)) {
            do {
                let elementNode = this.parseTerm();
                if (elementNode) node.elements.push(elementNode);
            } while (this.comesToken(TokenType.comma, true))
        }

        this.setEndOfRange(node);
        this.expect(TokenType.rightCurlyBracket, true);

        return node;
    }
}