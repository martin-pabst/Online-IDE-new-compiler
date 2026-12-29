import { EmptyRange, IRange, Range } from "../../common/range/Range.ts";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { Token } from "../lexer/Token.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule.ts";
import { ReplaceTokenQuickfix } from "../monacoproviders/quickfix/ReplaceTokenQuickfix.ts";
import { TokenType } from "../TokenType.ts";
import { JavaType } from "../types/JavaType.ts";
import { ASTCaseNode, ASTYieldNode, ASTDoWhileNode, ASTForLoopNode, ASTIfNode, ASTLocalVariableDeclarations, ASTReturnNode, ASTEnhancedForLoopNode, ASTStatementNode, ASTSwitchCaseNode, ASTTermNode, ASTThrowNode, ASTTryCatchNode, ASTTypeNode, ASTWhileNode, ASTClassDefinitionNode, ASTEnumDefinitionNode, ASTInterfaceDefinitionNode, ASTNodeWithModifiers, ASTSynchronizedBlockNode, ASTFieldDeclarationNode, ASTBinaryNode, ASTInitialFieldAssignmentInMainProgramNodes } from "./AST.ts";
import { TermParser } from "./TermParser.ts";
import * as monaco from 'monaco-editor'


export abstract class StatementParser extends TermParser {

    protected isCodeOutsideClassdeclarations: boolean = false;

    isInsideMainMethod: boolean = false;
    nestingLevel: number = 0;

    constructor(module: JavaCompiledModule) {
        super(module);
    }

    parseStatementOrExpression(expectSemicolonAfterStatement: boolean = true): ASTStatementNode | undefined {

        // class, record, ... inside a method body (the main program's statements stop before type declarations at
        // their top level, see Parser.parseMainProgramFragment)
        if (this.mayStartTypeDeclaration() && this.isTypeDeclarationAhead()) {
            this.skipLocalTypeDeclaration();
            return undefined;
        }

        switch (this.tt) {
            case TokenType.keywordWhile:
                this.nestingLevel++;
                let ret1 = this.parseWhile();
                this.nestingLevel--;
                return ret1;
            case TokenType.keywordDo:
                this.nestingLevel++;
                let ret2 = this.parseDo();
                this.nestingLevel--;
                return ret2;
            case TokenType.keywordIf:
                this.nestingLevel++;
                let ret3 = this.parseIf();
                this.nestingLevel--;
                return ret3;
            case TokenType.leftCurlyBracket:
                this.nestingLevel++;
                let ret4 = this.parseBlock();
                this.nestingLevel--;
                return ret4;
            case TokenType.keywordFor:
                this.nestingLevel++;
                let ret5 = this.parseFor();
                this.nestingLevel--;
                return ret5;
            case TokenType.keywordSwitch:
                this.nestingLevel++;
                let ret6 = this.parseSwitch();
                this.nestingLevel--;
                return ret6;
            case TokenType.keywordBreak:
                return this.nodeFactory.buildBreakNode(this.getAndSkipTokenWithSemicolon());
            case TokenType.keywordContinue:
                return this.nodeFactory.buildContinueNode(this.getAndSkipTokenWithSemicolon());
            case TokenType.keywordTry:
                this.nestingLevel++;
                let ret7 = this.parseTryCatch();
                this.nestingLevel--;
                return ret7;
            case TokenType.keywordThrow:
                return this.parseThrow();
            case TokenType.keywordReturn:
                return this.parseReturn();
            case TokenType.identifier:
                if (this.isYieldStatementAhead()) return this.parseYield();
                return this.parseStatementDefault(expectSemicolonAfterStatement);
            case TokenType.semicolon:
                let node = this.nodeFactory.buildBlockNode(this.cct);
                node.isEmpty = true;
                this.nextToken();
                return node;
            case TokenType.keywordSynchronized:
                this.nestingLevel++;
                let ret8 = this.parseSynchronizedBlock();
                this.nestingLevel--;
                return ret8;
            default:
                return this.parseStatementDefault(expectSemicolonAfterStatement);
        }

    }

    /**
     * Cheap pre-check of isTypeDeclarationAhead: may the current token be the first one of a type declaration?
     */
    private mayStartTypeDeclaration(): boolean {
        switch (this.tt) {
            case TokenType.keywordClass: case TokenType.keywordInterface: case TokenType.keywordEnum:
            case TokenType.keywordPublic: case TokenType.keywordProtected: case TokenType.keywordPrivate:
            case TokenType.keywordAbstract: case TokenType.keywordFinal: case TokenType.keywordStatic:
                return true;
            case TokenType.identifier:
                return this.cct.value == "record" || this.cct.value == "sealed" || this.cct.value == "non";
        }
        return false;
    }

    /**
     * Does a type declaration start at the current token: modifiers (public, protected, private, abstract, final,
     * static, sealed, non-sealed) and annotations, followed by class, interface, enum or a record header?
     * E.g. final int x = 3; and public static void main(...) are no type declarations.
     */
    isTypeDeclarationAhead(): boolean {
        let i = 0;
        while (true) {
            let token = this.lookahead(i);
            switch (token.tt) {
                case TokenType.keywordPublic: case TokenType.keywordProtected: case TokenType.keywordPrivate:
                case TokenType.keywordAbstract: case TokenType.keywordFinal: case TokenType.keywordStatic:
                    i++;
                    break;
                case TokenType.at:
                    // annotation @Name or @Name(...)
                    if (this.lookahead(i + 1).tt != TokenType.identifier) return false;
                    i += 2;
                    if (this.lookahead(i).tt == TokenType.leftBracket) {
                        while (![TokenType.rightBracket, TokenType.endofSourcecode].includes(this.lookahead(i).tt)) i++;
                        i++;
                    }
                    break;
                case TokenType.keywordClass: case TokenType.keywordInterface: case TokenType.keywordEnum:
                    return true;
                case TokenType.identifier:
                    let sealedLength = this.sealedModifierLength(i);
                    if (sealedLength == 0) return this.isRecordDeclarationAhead(i);
                    i += sealedLength;
                    break;
                default:
                    return false;
            }
        }
    }

    /**
     * Number of tokens of the modifier sealed (1) or non-sealed (3: non, -, sealed without whitespace between them) at
     * lookahead position i, 0 if there is none. They are contextual keywords: sealed = 3; is an assignment.
     */
    sealedModifierLength(i: number = 0): number {
        let token = this.lookahead(i);
        if (token.tt != TokenType.identifier) return 0;
        if (token.value == "sealed") return 1;
        if (token.value != "non") return 0;
        let minus = this.lookahead(i + 1);
        let sealed = this.lookahead(i + 2);
        let adjacent = (a: Token, b: Token) => a.range.endLineNumber == b.range.startLineNumber && a.range.endColumn == b.range.startColumn;
        if (minus.tt == TokenType.minus && sealed.tt == TokenType.identifier && sealed.value == "sealed"
            && adjacent(token, minus) && adjacent(minus, sealed)) return 3;
        return 0;
    }

    /**
     * Record header at lookahead position i: record Name( or record Name<. record is a contextual keyword (int
     * record = 3; still works), but since Java 16 no valid type name, so record foo(...) can't be a method.
     */
    isRecordDeclarationAhead(i: number = 0): boolean {
        let token = this.lookahead(i);
        return token.tt == TokenType.identifier && token.value == "record" && this.lookahead(i + 1).tt == TokenType.identifier
            && [TokenType.leftBracket, TokenType.lower].includes(this.lookahead(i + 2).tt);
    }

    /**
     * Local classes, interfaces, enums and records (declared inside a method body) aren't supported: error, then the
     * declaration is skipped up to its closing }, so that the rest of the method body parses.
     */
    private skipLocalTypeDeclaration() {
        let startRange = this.cct.range;
        let isRecord = false;
        while (![TokenType.leftCurlyBracket, TokenType.semicolon, TokenType.endofSourcecode].includes(this.tt)) {
            if (this.isRecordDeclarationAhead()) isRecord = true;
            this.nextToken();
        }
        this.pushError(isRecord ? JCM.localRecordNotSupported() : JCM.localClassNotSupported(), "error",
            Range.fromPositions(Range.getStartPosition(startRange), Range.getEndPosition(this.lastToken.range)));

        if (this.tt != TokenType.leftCurlyBracket) {
            this.comesToken(TokenType.semicolon, true);
            return;
        }
        let depth = 0;
        do {
            let tt: TokenType = this.cct.tt;
            if (tt == TokenType.leftCurlyBracket) depth++;
            if (tt == TokenType.rightCurlyBracket) depth--;
            this.nextToken();
        } while (depth > 0 && !this.isEnd());
    }

    private parseStatementDefault(expectSemicolonAfterStatement: boolean): ASTStatementNode | undefined {
        let statement = this.parseVariableDeclarationOrMethodDeclarationTerm(expectSemicolonAfterStatement);

        this.firstStatementInsideMethodBodyNotYetCompiled = false;

        return statement;
    }

    parseSynchronizedBlock(): ASTSynchronizedBlockNode | undefined {
        let synchronizedToken = this.getAndSkipToken();
        if (!this.expect(TokenType.leftBracket, true)) return undefined;
        let lockObject = this.parseTermUnary();
        this.expect(TokenType.rightBracket, true);
        if (this.expect(TokenType.leftCurlyBracket, false)) {
            let block = this.parseBlock();
            if (lockObject && block) return this.nodeFactory.buildSynchronizedBlockNode(synchronizedToken, lockObject, block);
        }

        return undefined;

    }



    parseVariableDeclarationOrMethodDeclarationTerm(expectSemicolonAfterStatement: boolean): ASTStatementNode | undefined {
        let type = this.analyzeIfVariableDeclarationOrMethodDeclarationAhead(this.isCodeOutsideClassdeclarations);
        let statement: ASTStatementNode | undefined;
        let pos = this.pos;

        let errorCount = this.module.errors.length;
        switch (type) {
            case "variabledeclaration":
                // In main program we convert local variables in uppermost nesting level to fields
                // in order to make them usable in methods inside main program.
                if (this.isInsideMainMethod && this.nestingLevel == 0) {
                    statement = this.convertLocalVariableToFieldOfMainClass();
                } else {
                    statement = this.parseLocalVariableDeclaration();
                }
                break;
            case "statement":
                statement = this.parseTerm();
                if (statement && statement.kind == TokenType.binaryOp) {
                    let binaryNode = statement as ASTBinaryNode;
                    if (binaryNode.operator == TokenType.equal) {
                        let error = this.pushError(JCM.comparisonOperatorInsteadOfAssignment(), "warning", binaryNode.operatorRange);
                        this.module.quickfixes.push(new ReplaceTokenQuickfix(binaryNode.operatorRange, "=",
                            JCM.ReplaceTokenQuickfixDefaultMessage("==", "="), error));
                    }
                }
                break;
            // Only if this.isCodeOutsideClassdeclarations == true:
            case "methoddeclaration":
                if (this.isCodeOutsideClassdeclarations && this.currentMethod == null) {
                    let modifiers = this.nodeFactory.buildNodeWithModifiers(this.cct.range);
                    this.parseFieldOrMethodDeclaration(this.module.mainClass!, modifiers, undefined);
                    return undefined;
                } else {
                    this.pushError(JCM.noMethodDeclarationAllowedHere());
                }
        }

        if (!statement || (expectSemicolonAfterStatement && !this.expectSemicolon(true, errorCount == this.module.errors.length))) {
            if (pos == this.pos) {
                if (!this.module.errors.find(error => error.level == "error")) {
                    this.pushError(JCM.unexpectedToken(this.cct.value + ""))
                }
                this.skipTillNextTokenAfter([TokenType.semicolon, TokenType.newline, TokenType.rightCurlyBracket]);
            }
        }

        return statement;
    }

    abstract parseFieldOrMethodDeclaration(classASTNode: ASTClassDefinitionNode | ASTEnumDefinitionNode | ASTInterfaceDefinitionNode,
        modifiers: ASTNodeWithModifiers, documentation: string | undefined);




    /**
     * Variables declared at the outmost scope of the main program are fields of the main class, so that the methods
     * declared in the main program can access them.
     */
    convertLocalVariableToFieldOfMainClass(): ASTStatementNode | undefined {

        let modifiers = this.nodeFactory.buildNodeWithModifiers(this.cct.range);
        // final int K = 3; (the field may only be assigned by its initialization)
        modifiers.isFinal = this.comesToken(TokenType.keywordFinal, true);
        let type: ASTTypeNode;
        if (this.comesToken(TokenType.varType, true)) {
            type = this.nodeFactory.buildVarTypeNode();
        } else {
            type = this.parseType(false);
        }

        let assignmentStatementNodes: ASTInitialFieldAssignmentInMainProgramNodes = {
            kind: TokenType.initialFieldAssignementInMainProgram,
            range: Object.assign(this.cct.range),
            assignments: []
        }

        while (this.expect(TokenType.identifier, false)) {
            let rangeStart = this.cct.range;
            let identifier = this.expectAndSkipIdentifierAsToken();

            type = this.increaseArrayDimensionIfLeftRightSquareBracketsToCome(type);

            let assignmentOperatorRange = this.cct.range;
            if (this.tt == TokenType.equal) {
                let error = this.pushError(JCM.comparisonOperatorInsteadOfAssignment(), "error", this.cct.range);
                this.module.quickfixes.push(new ReplaceTokenQuickfix(this.cct.range, "=", JCM.ReplaceTokenQuickfixDefaultMessage("==", "="), error));
            }
            let initialization = this.comesToken([TokenType.assignment, TokenType.equal], true) ? this.parseTerm() : undefined;

            if (identifier.value != "" && type != null) {
                let node = this.nodeFactory.buildFieldDeclarationNode(rangeStart, identifier, type, undefined,
                    modifiers, []);
                this.module.mainClass!.fieldsOrInstanceInitializers.push(node);
                this.setEndOfRange(node);
            }

            if (initialization) {
                assignmentStatementNodes.assignments.push(
                    {
                        assignmentOperatorRange: assignmentOperatorRange,
                        fieldNode: this.nodeFactory.buildVariableNode(identifier),
                        initialTerm: initialization
                    });
            }

            if (!this.comesToken(TokenType.comma, true)) break;

        }

        this.setEndOfRange(assignmentStatementNodes);

        if (assignmentStatementNodes.assignments.length == 0) return undefined;

        return assignmentStatementNodes;

    }


    parseLocalVariableDeclaration(): ASTStatementNode | undefined {

        let declarations: ASTLocalVariableDeclarations = {
            kind: TokenType.localVariableDeclarations,
            declarations: [],
            range: EmptyRange.instance
        };

        let isFinal = this.comesToken(TokenType.keywordFinal, true);

        let type = this.parseType(true);
        do {
            let identifer = this.expectAndSkipIdentifierAsToken();

            type = this.increaseArrayDimensionIfLeftRightSquareBracketsToCome(type);

            if (this.tt == TokenType.equal) {
                let error = this.pushError(JCM.comparisonOperatorInsteadOfAssignment(), "error", this.cct.range);
                this.module.quickfixes.push(new ReplaceTokenQuickfix(this.cct.range, "=", JCM.ReplaceTokenQuickfixDefaultMessage("==", "="), error));
            }

            let initialization: ASTTermNode | undefined = undefined;
            if (this.comesToken([TokenType.assignment, TokenType.equal], true)) {
                initialization = this.parseTerm();
            }

            if (type && identifer) {
                declarations.declarations.push(this.nodeFactory.buildLocalVariableDeclaration(type, identifer, initialization, isFinal));
            }

        } while (this.comesToken(TokenType.comma, true))


        return declarations;
    }

    increaseArrayDimensionIfLeftRightSquareBracketsToCome(type: ASTTypeNode | undefined): ASTTypeNode | undefined {
        let additionalDimension: number = 0;
        while (this.comesToken(TokenType.leftRightSquareBracket, true)) {
            additionalDimension++;
        }
        if (type && additionalDimension > 0) {
            type = this.nodeFactory.buildArrayTypeNode(type, type.range, additionalDimension);
        }
        return type;
    }


    parseWhile(): ASTWhileNode | undefined {

        let whileTokenRange = this.getCurrentRangeCopy();

        let whileToken = this.getAndSkipToken();

        if (this.comesToken(TokenType.leftBracket, true)) {
            let condition = this.parseTerm();
            this.expect(TokenType.rightBracket);

            let statementToRepeat = this.parseStatementToRepeat();

            if (condition && statementToRepeat) {

                return this.nodeFactory.buildWhileNode(whileToken,
                    this.cct, condition, statementToRepeat);

            }

        } else {
            this.module.pushMethodCallPosition(whileTokenRange, [], "while", Range.getStartPosition(this.cct.range));
            this.skipTokensTillEndOfLineOr([TokenType.rightBracket]);
        }

        return undefined;

    }

    parseDo(): ASTDoWhileNode | undefined {

        let doToken = this.getAndSkipToken();

        let statementToRepeat = this.parseStatementToRepeat();


        this.expect(TokenType.keywordWhile, true);

        if (this.comesToken(TokenType.leftBracket, true)) {
            let condition = this.parseTerm();
            this.expect(TokenType.rightBracket, true);


            if (condition && statementToRepeat) {

                return this.nodeFactory.buildDoWhileNode(doToken,
                    this.cct, condition, statementToRepeat);

            }

        } else {
            this.skipTokensTillEndOfLineOr([TokenType.rightBracket]);
        }

        return undefined;

    }

    parseIf(): ASTIfNode | undefined {

        let ifTokenRange = this.getCurrentRangeCopy();

        let ifToken = this.getAndSkipToken();

        if (this.comesToken(TokenType.leftBracket, true)) {
            let condition = this.parseTerm();

            this.module.pushMethodCallPosition(ifTokenRange, [], "if", Range.getStartPosition(this.cct.range));

            this.expect(TokenType.rightBracket);

            if (this.comesToken(TokenType.rightCurlyBracket, false)) {
                this.pushError(JCM.statementOrBlockExpected());
                return undefined;
            }

            let statementIfTrue = this.parseStatementOrExpression();

            let statementIfFalse: ASTStatementNode | undefined;

            if (this.comesToken(TokenType.keywordElse, true)) {

                statementIfFalse = this.parseStatementOrExpression();
            }


            return this.nodeFactory.buildIfNode(ifToken,
                this.cct, condition, statementIfTrue, statementIfFalse);


        } else {
            this.pushError(JCM.expectedOtherTokens("(", this.cct.value + ""));
            this.skipTokensTillEndOfLineOr([TokenType.rightBracket]);
        }

        return undefined;

    }

    parseBlock() {
        let blockNode = this.nodeFactory.buildBlockNode(this.cct);
        this.nextToken(); // skip {

        let posLastSeen: number = -1;   // watchdog!
        while (!this.isEnd() && this.tt != TokenType.rightCurlyBracket
            && posLastSeen != this.pos) {
            posLastSeen = this.pos;
            let statement = this.parseStatementOrExpression();
            if (statement) blockNode.statements.push(statement);
        }

        if (blockNode.statements.length == 0) blockNode.isEmpty = true;

        this.expect(TokenType.rightCurlyBracket, true);
        this.setEndOfRange(blockNode);

        return blockNode;
    }

    parseFor(): ASTForLoopNode | ASTEnhancedForLoopNode | undefined {

        let forTokenRange = this.getCurrentRangeCopy();
        let semicolonPositions: monaco.IPosition[] = [];

        let tokenFor = this.getAndSkipToken();  // preserve first token to compute range later on

        if (!this.expect(TokenType.leftBracket, true)) return undefined;

        // We have to differentiate between for(int i = 0; i < 10; i++) and for(<Type> <id>: <Term>)
        // therefore we parse till ) and look for :
        let colonFound = this.lookForTokenTillOtherToken(TokenType.colon, [TokenType.rightBracket, TokenType.leftCurlyBracket, TokenType.rightCurlyBracket]);
        if (colonFound) return this.parseEnhancedForLoop(tokenFor);

        // for(int i = 0, j = 10; ...) is one declaration, for(i = 0, j = 10; ...) a list of statement expressions
        let firstStatements: ASTStatementNode[] = [];
        if (!this.comesToken(TokenType.semicolon, false)) {
            let firstStatement = this.parseStatementOrExpression(false);
            if (firstStatement) firstStatements.push(firstStatement);
            if (firstStatement?.kind != TokenType.localVariableDeclarations) {
                while (this.comesToken(TokenType.comma, true)) {
                    let statement = this.parseTerm();
                    if (statement) firstStatements.push(statement);
                }
            }
        }
        semicolonPositions.push(Range.getStartPosition(this.cct.range));
        this.expect(TokenType.semicolon, true);
        let condition: ASTTermNode | undefined = undefined;
        if (!this.comesToken(TokenType.semicolon, false)) {
            condition = this.parseTerm();
            if (!condition) this.skipTokensTillEndOfLineOr(TokenType.semicolon)
        }
        // else {
        //     condition = this.nodeFactory.buildConstantNode({
        //         tt: TokenType.true,
        //         value: "true",
        //         range: this.cct.range
        //     })
        // }
        semicolonPositions.push(Range.getStartPosition(this.cct.range));
        this.expect(TokenType.semicolon, true);
        let lastStatements: ASTTermNode[] = [];
        if (!this.comesToken(TokenType.rightBracket, false)) {
            do {
                let lastStatement = this.parseTerm();
                if (lastStatement) lastStatements.push(lastStatement);
            } while (this.comesToken(TokenType.comma, true));
        }
        let rightBracketPosition = Range.getStartPosition(this.cct.range);
        this.expect(TokenType.rightBracket, true);

        this.module.pushMethodCallPosition(forTokenRange, semicolonPositions, "for", rightBracketPosition);

        let statementToRepeat = this.parseStatementToRepeat();

        if (!statementToRepeat) {
            this.pushError(JCM.statementOrBlockExpected());
        } 

        let endRange: IRange = statementToRepeat ? statementToRepeat.range : this.cct.range;

        return this.nodeFactory.buildForLoopNode(tokenFor, firstStatements, condition, lastStatements, statementToRepeat, endRange);

    }

    parseStatementToRepeat(): ASTStatementNode | undefined {
        if (this.comesToken(TokenType.semicolon, false)) {
            this.pushError(JCM.loopOverEmptyStatement(), "warning");
        }
        let statementToRepeat = this.parseStatementOrExpression(true);
        // if (statementToRepeat?.isEmpty) {
        //     let beginOfBlockRange: IRange = Range.fromPositions(Range.getStartPosition(statementToRepeat.range));
        //     this.pushError(JCM.loopOverEmptyStatement(), "info", beginOfBlockRange);
        // }
        return statementToRepeat;
    }

    parseEnhancedForLoop(tokenFor: Token): ASTEnhancedForLoopNode | undefined {
        // for and ( are already parsed
        let elementType = this.parseType(true);
        let elementIdentifier = this.expectAndSkipIdentifierAsToken();
        this.expect(TokenType.colon, true);
        let collection = this.parseTerm();
        this.expect(TokenType.rightBracket);
        let statementToRepeat = this.parseStatementOrExpression();

        if (!statementToRepeat) {
            this.pushError(JCM.statementOrBlockExpected());
            return undefined;
        }

        if (elementType && elementIdentifier && collection && statementToRepeat) {
            return this.nodeFactory.buildEnhancedForLoop(tokenFor, elementType, elementIdentifier, collection, statementToRepeat);
        }

        return undefined;
    }

    /**
     * switch statement or switch expression (JLS 14.11, 15.28): statement groups (case 1, 2: statements) or switch rules
     * (case 1, 2 -> expression; | block | throw statement), case labels with constants, case null, type patterns
     * with optional guard (case String s when s.isEmpty()).
     */
    parseSwitch(isExpression: boolean = false): ASTSwitchCaseNode | undefined {

        let switchTokenRange = this.getCurrentRangeCopy();

        let switchToken = this.getAndSkipToken(); // preserve for later to compute range
        if (!this.expect(TokenType.leftBracket, true)) return;
        let term = this.parseTerm();

        this.module.pushMethodCallPosition(switchTokenRange, [], "switch", Range.getStartPosition(this.cct.range));

        this.expect(TokenType.rightBracket, true);
        if (!this.expect(TokenType.leftCurlyBracket, true) || !term) return undefined;

        let switchNode = this.nodeFactory.buildSwitchCaseNode(switchToken, term, isExpression);
        let firstCaseIsArrow: boolean | undefined;
        let mixedKindsReported = false;

        // statements inside a switch expression are no top level statements of the main program
        this.nestingLevel++;

        while (this.comesToken([TokenType.keywordCase, TokenType.keywordDefault], false) || this.isCaseKeywordMissing()) {
            let labelPos = this.pos;
            let caseNode = this.parseSwitchLabel(switchNode);

            if (firstCaseIsArrow === undefined) {
                firstCaseIsArrow = caseNode.isArrow;
            } else if (firstCaseIsArrow != caseNode.isArrow && !mixedKindsReported) {
                this.pushError(JCM.mixedSwitchLabelKinds(), "error", caseNode.range);
                mixedKindsReported = true;
            }

            if (caseNode.isArrow) {
                this.parseSwitchRuleBody(caseNode);
            } else {
                while (!this.isEnd() && !this.comesToken([TokenType.keywordCase, TokenType.keywordDefault, TokenType.rightCurlyBracket], false) && !this.isCaseKeywordMissing()) {
                    let pos = this.pos;
                    let statement = this.parseStatementOrExpression();
                    if (statement) caseNode.statements.push(statement);
                    if (pos == this.pos) this.nextToken(); // prevent endless loop
                }
            }
            this.setEndOfRange(caseNode);
            switchNode.caseNodes.push(caseNode);
            if (labelPos == this.pos) this.nextToken(); // prevent endless loop, e.g. switch (x) { . -> 3; }
        }

        this.nestingLevel--;

        this.expect(TokenType.rightCurlyBracket, true);
        this.setEndOfRange(switchNode);
        return switchNode;
    }

    /**
     * case constant, constant, ... | case null[, default] | case Type identifier [when guard] | default
     * followed by : or ->
     */
    private parseSwitchLabel(switchNode: ASTSwitchCaseNode): ASTCaseNode {
        let isCase = this.tt != TokenType.keywordDefault;
        let caseDefaultToken = this.cct;
        if (this.comesToken([TokenType.keywordCase, TokenType.keywordDefault], false)) {
            this.nextToken(); // skip case or default
        } else {
            this.pushError(JCM.caseKeywordMissing(), "error", caseDefaultToken.range);
        }

        let constants: ASTTermNode[] = [];
        let caseNode = this.nodeFactory.buildCaseNode(caseDefaultToken, !isCase, constants);

        let reportDuplicateDefault = (range: IRange) => {
            if (switchNode.caseNodes.some(cn => cn.isDefaultNode)) this.pushError(JCM.duplicateDefaultLabel(), "error", range);
        }

        if (!isCase) reportDuplicateDefault(caseDefaultToken.range);

        if (isCase) {
            // case FOO -> ... is no lambda function
            let oldInsideSwitchLabel = this.insideSwitchLabel;
            this.insideSwitchLabel = true;

            if (this.isCasePatternAhead()) {
                caseNode.pattern = this.parsePattern(false);
                if (this.tt == TokenType.identifier && this.cct.value == "when") {
                    this.nextToken();
                    caseNode.guard = this.parseTerm();
                }
            } else {
                do {
                    if (this.tt == TokenType.keywordDefault) {
                        // case null, default
                        reportDuplicateDefault(this.cct.range);
                        caseNode.isDefaultNode = true;
                        this.nextToken();
                    } else {
                        let constant = this.parseTerm();     // stops at the colon/arrow after the constant
                        if (constant) constants.push(constant);
                    }
                } while (this.comesToken(TokenType.comma, true));
                if (constants.length == 0) {
                    this.pushError(JCM.constantMissingInCaseStatement(), "error", caseDefaultToken.range)
                }
            }

            this.insideSwitchLabel = oldInsideSwitchLabel;
        }

        if (this.comesToken(TokenType.lambdaOperator, true)) {
            caseNode.isArrow = true;
        } else {
            this.expect(TokenType.colon, true);
        }

        return caseNode;
    }

    /**
     * Switch label whose keyword "case" has been forgotten (2 -> 20;)? It is parsed like a case label then.
     * Before "->" the label may consist of constants or a pattern; before ":" only of literals, because
     * identifier: may also be a label of a statement.
     */
    private isCaseKeywordMissing(): boolean {
        const literals = [TokenType.integerLiteral, TokenType.longConstant, TokenType.stringLiteral,
            TokenType.charLiteral, TokenType.booleanLiteral, TokenType.keywordNull, TokenType.minus];
        let onlyLiterals = true;

        for (let i = 0; ; i++) {
            let tt = this.lookahead(i).tt;
            if (tt == TokenType.lambdaOperator) return i > 0;
            if (tt == TokenType.colon) return i > 0 && onlyLiterals;
            if (tt == TokenType.identifier || tt == TokenType.dot) {
                onlyLiterals = false;
            } else if (literals.indexOf(tt) < 0 && (i == 0 || tt != TokenType.comma)) {
                return false;
            }
        }
    }

    /**
     * Pattern ahead (case Circle c, case final Circle c, case List<String> l, case int[] a, case Point(var x, var y),
     * case Box<String>(var s))? Otherwise a case label has constants (a constant can't be a method call, so
     * case Name(...) is always a record pattern).
     */
    private isCasePatternAhead(): boolean {
        if (this.tt == TokenType.keywordFinal) return true;
        if (this.tt != TokenType.identifier) return false;
        let i = 1;
        while (this.lookahead(i).tt == TokenType.dot && this.lookahead(i + 1).tt == TokenType.identifier) i += 2;
        if (this.lookahead(i).tt == TokenType.lower) {
            let depth = 0;
            do {
                switch (this.lookahead(i).tt) {
                    case TokenType.lower: depth++; break;
                    case TokenType.greater: depth--; break;
                    case TokenType.shiftRight: depth -= 2; break;
                    case TokenType.shiftRightUnsigned: depth -= 3; break;
                    case TokenType.identifier: case TokenType.dot: case TokenType.comma: case TokenType.ternaryOperator:
                    case TokenType.keywordExtends: case TokenType.keywordSuper: case TokenType.leftRightSquareBracket: break;
                    default: return false;
                }
                i++;
            } while (depth > 0);
        }
        while (this.lookahead(i).tt == TokenType.leftRightSquareBracket) i++;
        let tt = this.lookahead(i).tt;
        return tt == TokenType.identifier || tt == TokenType.leftBracket;
    }

    /**
     * After case ... -> : expression; or block or throw statement
     */
    private parseSwitchRuleBody(caseNode: ASTCaseNode) {
        switch (this.tt) {
            case TokenType.leftCurlyBracket:
                this.nestingLevel++;
                let block = this.parseBlock();
                this.nestingLevel--;
                if (block) caseNode.statements.push(block);
                break;
            case TokenType.keywordThrow:
                let throwStatement = this.parseThrow();
                if (throwStatement) caseNode.statements.push(throwStatement);
                break;
            default:
                let errorCount = this.module.errors.length;
                caseNode.arrowExpression = this.parseTerm();
                this.expectSemicolon(true, errorCount == this.module.errors.length);
        }
    }

    /**
     * yield value; (yield is a contextual keyword: yield = 3; is an assignment to a variable named yield)
     */
    private isYieldStatementAhead(): boolean {
        if (this.tt != TokenType.identifier || this.cct.value != "yield") return false;
        let next = this.lookahead(1).tt;
        return !(TermParser.assignmentOperators.includes(next) || [TokenType.dot, TokenType.leftSquareBracket,
            TokenType.plusPlus, TokenType.minusMinus, TokenType.semicolon, TokenType.lambdaOperator].includes(next));
    }

    parseYield(): ASTYieldNode {
        let yieldToken = this.getAndSkipToken();
        let errorCount = this.module.errors.length;
        let term = this.parseTerm();
        this.expectSemicolon(true, errorCount == this.module.errors.length);
        return { kind: TokenType.yieldStatement, term: term, range: yieldToken.range };
    }

    parseSwitchExpression(): ASTSwitchCaseNode | undefined {
        return this.parseSwitch(true);
    }

    parseThrow(): ASTThrowNode | undefined {
        let throwToken = this.getAndSkipToken();
        let exception = this.parseTerm();
        this.expectSemicolon(true, true);

        if (!exception) return undefined;

        return {
            kind: TokenType.keywordThrow,
            exception: exception,
            range: throwToken.range
        }
    }

    parseTryCatch(): ASTTryCatchNode | undefined {
        let tryToken = this.getAndSkipToken();
        let statement = this.parseStatementOrExpression();
        if (!statement) return undefined;
        let tryNode = this.nodeFactory.buildTryCatchNode(tryToken, statement);

        while (this.comesToken(TokenType.keywordCatch, false)) {
            let catchToken = this.getAndSkipToken();
            if (!this.expect(TokenType.leftBracket, true)) continue;
            let exceptionTypes: ASTTypeNode[] = [];
            do {
                let type = this.parseType(false);
                if (type) exceptionTypes.push(type);
            } while (this.comesToken(TokenType.OR, true))
            let identifier = this.expectAndSkipIdentifierAsToken();
            if (!this.expect(TokenType.rightBracket, true)) continue;
            let statement = this.parseStatementOrExpression();
            if (exceptionTypes.length > 0 && identifier && statement) {
                tryNode.catchCases.push(this.nodeFactory.buildCatchNode(catchToken, exceptionTypes, identifier, statement));
            }
        }

        if (this.comesToken(TokenType.keywordFinally, true)) {
            tryNode.finallyStatement = this.parseStatementOrExpression(true);
        }

        return tryNode;
    }

    parseReturn(): ASTReturnNode {
        let returnToken = this.getAndSkipToken();
        let term;
        if (this.tt == TokenType.semicolon) {
            term = undefined;
        } else {
            term = this.parseTerm();
            this.expect(TokenType.semicolon);
        }
        while (this.comesToken(TokenType.semicolon, true)) { }
        return this.nodeFactory.buildReturnNode(returnToken, term);
    }

}