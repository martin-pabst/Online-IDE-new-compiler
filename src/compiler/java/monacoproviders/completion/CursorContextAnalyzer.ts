import { Position } from "../../../common/range/Position";
import { Lexer } from "../../lexer/Lexer";
import { Token } from "../../lexer/Token";
import { TokenType } from "../../TokenType";
import { JavaType } from "../../types/JavaType";
import { AnnotationTarget, CompletionRequest, CursorContext, CursorInfo } from "./CompletionRequest";

const identifierCharsAtEnd = /[\wäöüÄÖÜß$]*$/;
const identifierCharsAtStart = /^[\wäöüÄÖÜß$]*/;

const insignificantTokenTypes: Set<TokenType> = new Set([TokenType.space, TokenType.tab, TokenType.newline,
TokenType.linefeed, TokenType.comment, TokenType.endofSourcecode]);

const modifiers: Set<TokenType> = new Set([TokenType.keywordPublic, TokenType.keywordProtected, TokenType.keywordPrivate,
TokenType.keywordStatic, TokenType.keywordFinal, TokenType.keywordAbstract, TokenType.keywordSynchronized,
TokenType.keywordTransient, TokenType.keywordDefault]);

/**
 * Tokens that may occur in a class header between "class" and the cursor
 */
const classHeaderTokens: Set<TokenType> = new Set([TokenType.identifier, TokenType.comma, TokenType.dot,
TokenType.keywordExtends, TokenType.keywordImplements, TokenType.lower, TokenType.greater, TokenType.shiftRight,
TokenType.shiftRightUnsigned, TokenType.ampersand, TokenType.ternaryOperator, TokenType.keywordSuper,
TokenType.leftRightSquareBracket]);

/**
 * Tokens that end an expression
 */
const expressionEnds: Set<TokenType> = new Set([TokenType.identifier, TokenType.rightBracket, TokenType.rightSquareBracket,
TokenType.shortConstant, TokenType.integerLiteral, TokenType.longConstant, TokenType.floatLiteral, TokenType.doubleConstant,
TokenType.booleanLiteral, TokenType.stringLiteral, TokenType.charLiteral, TokenType.true, TokenType.false,
TokenType.keywordThis, TokenType.keywordNull]);

type BlockKind = "loop" | "switch" | "other";
type Boundary = "class" | "method" | "lambda";

/**
 * Finds out what the user is typing at the cursor position (see CursorContext).
 *
 * It lexes the current text up to the cursor itself instead of using the tokens of the last compilation, which
 * may lag one keystroke behind. The compiled module is only used for types (type of the expression left of a
 * dot) and symbol tables.
 */
export class CursorContextAnalyzer {

    /**
     * all tokens left of the cursor
     */
    private tokens: Token[] = [];

    /**
     * tokens left of the identifier at the cursor without spaces, newlines and comments
     */
    private significant: Token[] = [];

    private lineStartOffsets: number[] = [];

    static analyze(request: CompletionRequest): CursorContext {
        return new CursorContextAnalyzer(request).analyze();
    }

    private constructor(private request: CompletionRequest) { }

    private analyze(): CursorContext {
        let { position, textUntilCursor, textAfterCursor, module } = this.request;

        let lines = textUntilCursor.split("\n");
        let offset = 0;
        for (let line of lines) {
            this.lineStartOffsets.push(offset);
            offset += line.length + 1;
        }

        let prefix = lines[lines.length - 1].match(identifierCharsAtEnd)![0];
        let restOfLine = textAfterCursor.split("\n")[0];
        let identifierRightOfCursor = restOfLine.match(identifierCharsAtStart)![0];
        let leftBracketAlreadyThere = restOfLine.charAt(identifierRightOfCursor.length) == "(";

        let symbolTable = module.findSymbolTableAtPosition(new Position(position.lineNumber, position.column));

        let info: CursorInfo = {
            prefix, restOfLine, leftBracketAlreadyThere, symbolTable,
            replaceRange: {
                startLineNumber: position.lineNumber, startColumn: position.column - prefix.length,
                endLineNumber: position.lineNumber,
                endColumn: position.column + identifierRightOfCursor.length + (leftBracketAlreadyThere ? 1 : 0)
            },
            classContext: symbolTable?.classContext,
            methodContext: symbolTable?.methodContext
        }

        this.tokens = new Lexer().lex(textUntilCursor).tokens.filter(t => t.tt != TokenType.endofSourcecode);

        if (/^\d/.test(prefix) || this.isCursorInsideLiteralOrComment()) return { ...info, kind: "none" };

        let prefixStart = { lineNumber: position.lineNumber, column: position.column - prefix.length };
        this.significant = this.tokens.filter(t => !insignificantTokenTypes.has(t.tt) &&
            (t.range.startLineNumber < prefixStart.lineNumber ||
                t.range.startLineNumber == prefixStart.lineNumber && t.range.startColumn < prefixStart.column));

        let last = this.significant.length - 1;
        let previous = this.significant[last];

        if (previous?.tt == TokenType.keywordNew) {
            return { ...info, kind: "afterNew", expectedType: this.expectedTypeBeforeNew(last) };
        }

        let classHeaderContext = this.classHeaderContext(info);
        if (classHeaderContext) return classHeaderContext;

        // typing a space opens the suggest widget only after new and in class headers
        if (this.request.triggerCharacter == " ") return { ...info, kind: "none" };

        if (previous?.tt == TokenType.dot) {
            let receiverType = this.typeOfExpressionLeftOfDot(last);
            return receiverType ? { ...info, kind: "member", receiverType: receiverType } : { ...info, kind: "none" };
        }

        if (previous?.tt == TokenType.at) {
            return { ...info, kind: "annotation", target: this.annotationTarget() };
        }

        return this.identifierContext(info);
    }

    private rawText(token: Token): string {
        let start = this.lineStartOffsets[token.range.startLineNumber - 1] + token.range.startColumn - 1;
        let end = this.lineStartOffsets[token.range.endLineNumber - 1] + token.range.endColumn - 1;
        return this.request.textUntilCursor.substring(start, end);
    }

    /**
     * As only the text up to the cursor is lexed, the cursor is inside a literal or comment iff the last token is
     * one that isn't closed.
     */
    private isCursorInsideLiteralOrComment(): boolean {
        let lastToken = this.tokens[this.tokens.length - 1];
        if (!lastToken) return false;
        let raw = this.rawText(lastToken);
        let endsWithUnescaped = (quote: string) => {
            if (!raw.endsWith(quote)) return false;
            let backslashes = 0;
            for (let i = raw.length - quote.length - 1; i >= 0 && raw.charAt(i) == "\\"; i--) backslashes++;
            return backslashes % 2 == 0;
        }

        switch (lastToken.tt) {
            case TokenType.comment:
                return raw.startsWith("//") || !(raw.length >= 4 && raw.endsWith("*/"));
            case TokenType.stringLiteral:
                if (raw.startsWith('"""')) return !(raw.length >= 6 && raw.endsWith('"""'));
                return !(raw.length >= 2 && endsWithUnescaped('"'));
            case TokenType.charLiteral:
                return !(raw.length >= 3 && endsWithUnescaped("'"));
        }
        return false;
    }

    /**
     * Index of the bracket matching the closing bracket at index closingIndex in significant
     */
    private matchingOpeningBracket(closingIndex: number, opening: TokenType = TokenType.leftBracket,
        closing: TokenType = TokenType.rightBracket): number {
        let depth = 0;
        for (let i = closingIndex; i >= 0; i--) {
            let tt = this.significant[i].tt;
            if (tt == closing) depth++;
            if (tt == opening) {
                depth--;
                if (depth == 0) return i;
            }
        }
        return -1;
    }

    private typeOfExpressionLeftOfDot(dotIndex: number): JavaType | undefined {
        let dot = this.significant[dotIndex];
        let receiver = this.significant[dotIndex - 1];
        if (!receiver) return undefined;
        let module = this.request.module;
        // the compiler stores the type of each expression at its end position
        return module.getTypeAtPosition(receiver.range.endLineNumber, receiver.range.endColumn) ??
            module.getTypeAtPosition(dot.range.startLineNumber, dot.range.startColumn);
    }

    /**
     * List<String> list = new §  or  return new §
     */
    private expectedTypeBeforeNew(newIndex: number): JavaType | undefined {
        let before = this.significant[newIndex - 1];
        if (before?.tt == TokenType.keywordReturn) {
            let returnType = this.request.module.findSymbolTableAtPosition(
                new Position(this.request.position.lineNumber, this.request.position.column))?.methodContext?.returnParameterType;
            return returnType?.identifier == "void" ? undefined : returnType;
        }
        if (before?.tt != TokenType.assignment) return undefined;

        let variable = this.significant[newIndex - 2];
        if (variable?.tt != TokenType.identifier) return undefined;

        let symbolTable = this.request.module.findSymbolTableAtPosition(new Position(this.request.position.lineNumber, this.request.position.column));
        let symbol = symbolTable?.findSymbol(<string>variable.value)?.symbol;
        if (symbol?.type) return symbol.type;

        // declaration which isn't compiled yet: type left of variable identifier
        let typeEnd = newIndex - 3;
        let typeToken = this.significant[typeEnd];
        if (!typeToken) return undefined;
        if (typeToken.tt == TokenType.greater || typeToken.tt == TokenType.shiftRight) {
            let lowerIndex = this.matchingOpeningBracket(typeEnd, TokenType.lower, TokenType.greater);
            typeToken = this.significant[lowerIndex - 1];
        }
        if (typeToken?.tt != TokenType.identifier) return undefined;
        let identifier = <string>typeToken.value;
        let compiler = this.request.compiler;
        return compiler.moduleManager.typestore.getType(identifier) ?? compiler.libraryModuleManager.typestore.getType(identifier);
    }

    /**
     * Is the "(" at index leftBracketIndex the beginning of the component list of a record header, i.e. preceded by
     * record Name or record Name<...>?
     */
    private isRecordComponentListStart(leftBracketIndex: number): boolean {
        let sig = this.significant;
        let i = leftBracketIndex - 1;
        if (sig[i]?.tt == TokenType.greater || sig[i]?.tt == TokenType.shiftRight) {
            i = this.matchingOpeningBracket(i, TokenType.lower, TokenType.greater) - 1;
        }
        return sig[i]?.tt == TokenType.identifier && sig[i - 1]?.tt == TokenType.identifier && sig[i - 1].value == "record";
    }

    /**
     * Inside the component list of a record header: types are expected after ( and comma. After the component list:
     * implements and {}, after implements: interfaces.
     */
    private recordHeaderContext(info: CursorInfo): CursorContext | undefined {
        let sig = this.significant;
        let last = sig.length - 1;
        let previous = sig[last];
        if (!previous) return undefined;

        // inside the component list?
        let depth = 0;
        for (let i = last; i >= 0; i--) {
            let tt = sig[i].tt;
            if ([TokenType.semicolon, TokenType.leftCurlyBracket, TokenType.rightCurlyBracket].includes(tt)) break;
            if (tt == TokenType.rightBracket) depth++;
            if (tt == TokenType.leftBracket) {
                if (depth > 0) { depth--; continue; }
                if (!this.isRecordComponentListStart(i)) break;
                let expectsType = [TokenType.leftBracket, TokenType.comma, TokenType.lower].includes(previous.tt);
                return expectsType ? { ...info, kind: "classHeader", typeKind: "record", expect: "componentType", hasExtends: false, hasImplements: false }
                    : { ...info, kind: "none" };
            }
        }

        // after the component list: record Point(int x, int y) implements A, B
        let i = last;
        while (i >= 0 && sig[i].tt != TokenType.rightBracket && classHeaderTokens.has(sig[i].tt)) i--;
        if (sig[i]?.tt != TokenType.rightBracket) return undefined;
        let leftBracketIndex = this.matchingOpeningBracket(i);
        if (leftBracketIndex < 0 || !this.isRecordComponentListStart(leftBracketIndex)) return undefined;

        let hasImplements = sig.slice(i + 1).some(t => t.tt == TokenType.keywordImplements);
        let header = { ...info, kind: <const>"classHeader", typeKind: <const>"record", hasExtends: false, hasImplements };
        switch (previous.tt) {
            case TokenType.keywordImplements:
            case TokenType.comma:
                return { ...header, expect: "interfaces" };
            case TokenType.rightBracket:
            case TokenType.identifier:
            case TokenType.greater:
            case TokenType.shiftRight:
                return { ...header, expect: "keywords" };
        }
        return { ...info, kind: "none" };
    }

    private classHeaderContext(info: CursorInfo): CursorContext | undefined {
        let recordHeader = this.recordHeaderContext(info);
        if (recordHeader) return recordHeader;

        let sig = this.significant;
        let classIndex = sig.length - 1;
        while (classIndex >= 0) {
            let tt = sig[classIndex].tt;
            if (tt == TokenType.keywordClass || tt == TokenType.keywordInterface || tt == TokenType.keywordEnum) break;
            if (!classHeaderTokens.has(tt)) return undefined;
            classIndex--;
        }
        if (classIndex < 0) return undefined;
        if (sig[classIndex - 1]?.tt == TokenType.dot) return undefined;    // String.class

        let classToken = sig[classIndex];
        let typeKind: "class" | "interface" | "enum" = classToken.tt == TokenType.keywordInterface ? "interface" :
            classToken.tt == TokenType.keywordEnum ? "enum" : "class";

        let angleDepth = 0;
        let hasExtends = false;
        let hasImplements = false;
        let lastKeyword: "extends" | "implements" | undefined;
        for (let i = classIndex + 1; i < sig.length; i++) {
            switch (sig[i].tt) {
                case TokenType.lower: angleDepth++; break;
                case TokenType.greater: angleDepth--; break;
                case TokenType.shiftRight: angleDepth -= 2; break;
                case TokenType.shiftRightUnsigned: angleDepth -= 3; break;
                case TokenType.keywordExtends: if (angleDepth == 0) { hasExtends = true; lastKeyword = "extends"; } break;
                case TokenType.keywordImplements: if (angleDepth == 0) { hasImplements = true; lastKeyword = "implements"; } break;
            }
        }

        let previous = sig[sig.length - 1];
        let header = { ...info, kind: <const>"classHeader", typeKind, hasExtends, hasImplements };

        if (previous == classToken) return { ...info, kind: "none" };     // user is typing the class identifier

        if (angleDepth > 0) {
            if (previous.tt == TokenType.identifier && [TokenType.lower, TokenType.comma].includes(sig[sig.length - 2]?.tt)) {
                return { ...header, expect: "bound" };
            }
            if (previous.tt == TokenType.keywordExtends || previous.tt == TokenType.ampersand) return { ...header, expect: "boundType" };
            return { ...info, kind: "none" };
        }

        switch (previous.tt) {
            case TokenType.keywordExtends:
            case TokenType.keywordImplements:
            case TokenType.comma:
                return { ...header, expect: lastKeyword == "extends" && typeKind == "class" ? "superclass" : "interfaces" };
            case TokenType.identifier:
            case TokenType.greater:
            case TokenType.shiftRight:
            case TokenType.shiftRightUnsigned:
                return { ...header, expect: "keywords" };
        }
        return { ...info, kind: "none" };
    }

    /**
     * What follows the annotation at the cursor? Looks at the text right of the cursor.
     */
    private annotationTarget(): AnnotationTarget {
        let tokens = new Lexer().lex(this.request.textAfterCursor).tokens.filter(t => !insignificantTokenTypes.has(t.tt));
        let i = 0;
        let skipBrackets = () => {
            if (tokens[i]?.tt != TokenType.leftBracket) return;
            let depth = 0;
            for (; i < tokens.length; i++) {
                if (tokens[i].tt == TokenType.leftBracket) depth++;
                if (tokens[i].tt == TokenType.rightBracket && --depth == 0) { i++; return; }
            }
        }
        let skipTypeArguments = () => {
            if (tokens[i]?.tt != TokenType.lower) return;
            let depth = 0;
            for (; i < tokens.length; i++) {
                let tt = tokens[i].tt;
                if (tt == TokenType.lower) depth++;
                if (tt == TokenType.greater) depth--;
                if (tt == TokenType.shiftRight) depth -= 2;
                if (depth <= 0 && tt != TokenType.lower) { i++; return; }
            }
        }

        // rest of the annotation identifier right of the cursor and annotation arguments
        if (tokens[0]?.tt == TokenType.identifier && tokens[0].range.startLineNumber == 1 && tokens[0].range.startColumn == 1) i++;
        skipBrackets();
        // further annotations
        while (tokens[i]?.tt == TokenType.at) {
            i += 2;
            skipBrackets();
        }
        while (tokens[i] && modifiers.has(tokens[i].tt)) i++;

        let tt = tokens[i]?.tt;
        if (tt == TokenType.keywordClass || tt == TokenType.keywordInterface || tt == TokenType.keywordEnum) return "type";
        skipTypeArguments();        // <T> void f()
        tt = tokens[i]?.tt;
        if (tt != TokenType.identifier && tt != TokenType.keywordVoid) return "unknown";
        if (tokens[i + 1]?.tt == TokenType.leftBracket) return "method";     // constructor

        // type
        i++;
        while (tokens[i]?.tt == TokenType.dot && tokens[i + 1]?.tt == TokenType.identifier) i += 2;
        skipTypeArguments();
        while (tokens[i]?.tt == TokenType.leftRightSquareBracket) i++;

        if (tokens[i]?.tt != TokenType.identifier) return "unknown";
        switch (tokens[i + 1]?.tt) {
            case TokenType.leftBracket: return "method";
            case TokenType.assignment:
            case TokenType.semicolon:
            case TokenType.comma: return "field";
        }
        return "unknown";
    }

    private identifierContext(info: CursorInfo): CursorContext {
        let sig = this.significant;
        let last = sig.length - 1;
        let { classContext, methodContext } = info;

        let { blocks, boundary, outermostBlockIndex } = this.enclosingBlocks();
        let declaration = this.currentDeclaration();

        let place: "statement" | "expression" | "classBody";
        let isStatic: boolean;
        let inFieldInitializer = false;

        if (boundary == "class") {
            // in class body: field initializer or member declaration. Blocks in the class body are array literals of
            // field initializers (instance initializer blocks are boundaries), the member begins in front of them.
            let member = blocks.length > 0 ? this.currentDeclaration(outermostBlockIndex) : declaration;
            inFieldInitializer = member.some(t => t.tt == TokenType.assignment);
            place = inFieldInitializer ? "expression" : "classBody";
            isStatic = member.some(t => t.tt == TokenType.keywordStatic);
        } else {
            // method body, lambda body, initializer, main program
            place = this.isStatementStart(last) && !this.request.expressionOnly ? "statement" : "expression";
            isStatic = !!methodContext && (methodContext.isStatic || classContext?.kind == "static");
        }

        let previous = sig[last];
        let afterExpression = previous != null && expressionEnds.has(previous.tt) && !this.isControlStatementHeaderEnd(last) &&
            // String na§: at the beginning of a statement an identifier is the type of a declaration
            !(previous.tt == TokenType.identifier && this.isStatementStart(last - 1));

        let lineNumber = this.request.position.lineNumber;
        let declarationTokensBeforePrefix = declaration.filter(t => t.range.startLineNumber == lineNumber);
        while (declarationTokensBeforePrefix[0]?.tt == TokenType.at) {
            // skip annotations on the same line: @Override public void f
            let i = 2;
            if (declarationTokensBeforePrefix[i]?.tt == TokenType.leftBracket) {
                while (i < declarationTokensBeforePrefix.length && declarationTokensBeforePrefix[i].tt != TokenType.rightBracket) i++;
                i++;
            }
            declarationTokensBeforePrefix = declarationTokensBeforePrefix.slice(i);
        }

        return {
            ...info, kind: "identifier", place, isStatic, inFieldInitializer, afterExpression,
            afterClosingBrace: previous?.tt == TokenType.rightCurlyBracket,
            insideLoop: blocks.includes("loop"),
            insideSwitch: blocks.includes("switch"),
            directlyInsideSwitch: blocks[0] == "switch",
            inMainProgram: boundary === undefined,
            declarationTokensBeforePrefix
        };
    }

    /**
     * Tokens of the current statement/declaration left of the prefix (since the last ";", "{" or "}")
     * @param end index of the first significant token which doesn't belong to it (default: all up to the prefix)
     */
    private currentDeclaration(end: number = this.significant.length): Token[] {
        let sig = this.significant;
        let i = end - 1;
        while (i >= 0 && ![TokenType.semicolon, TokenType.leftCurlyBracket, TokenType.rightCurlyBracket].includes(sig[i].tt)) i--;
        return sig.slice(i + 1, end);
    }

    /**
     * Kinds of the blocks enclosing the cursor (innermost first) up to the enclosing method, lambda function or
     * class body (boundary). boundary is undefined if the cursor is outside of all classes, i.e. in the main program.
     * outermostBlockIndex: index of the "{" of the outermost of these blocks (-1 if there is none)
     */
    private enclosingBlocks(): { blocks: BlockKind[], boundary?: Boundary, outermostBlockIndex: number } {
        let sig = this.significant;
        let blocks: BlockKind[] = [];
        let depth = 0;
        let outermostBlockIndex = -1;
        for (let i = sig.length - 1; i >= 0; i--) {
            let tt = sig[i].tt;
            if (tt == TokenType.rightCurlyBracket) depth++;
            if (tt != TokenType.leftCurlyBracket) continue;
            if (depth > 0) { depth--; continue; }
            let kind = this.blockKind(i);
            if (kind == "class" && outermostBlockIndex >= 0 && this.isInstanceInitializerStart(outermostBlockIndex)) {
                // the outermost block is an instance initializer block, which is like a method body
                return { blocks: blocks.slice(0, -1), boundary: "method", outermostBlockIndex: -1 };
            }
            if (kind == "class" || kind == "method" || kind == "lambda") return { blocks, boundary: kind, outermostBlockIndex };
            blocks.push(kind);
            outermostBlockIndex = i;
        }
        return { blocks, outermostBlockIndex };
    }

    /**
     * Is the "{" at index leftCurlyIndex, which is directly inside a class body, the beginning of an instance
     * initializer block? It is if it begins a member (unlike e.g. the array literal of a field initializer).
     */
    private isInstanceInitializerStart(leftCurlyIndex: number): boolean {
        let before = this.significant[leftCurlyIndex - 1]?.tt;
        return before == TokenType.semicolon || before == TokenType.rightCurlyBracket || before == TokenType.leftCurlyBracket;
    }

    /**
     * Kind of the block which starts with the "{" at index leftCurlyIndex
     */
    private blockKind(leftCurlyIndex: number): BlockKind | Boundary {
        let sig = this.significant;
        let before = sig[leftCurlyIndex - 1];
        if (!before) return "other";
        switch (before.tt) {
            case TokenType.keywordDo: return "loop";
            case TokenType.lambdaOperator: return "lambda";
            case TokenType.keywordStatic: return "method";   // static initializer
            case TokenType.rightBracket: {
                let leftBracketIndex = this.matchingOpeningBracket(leftCurlyIndex - 1);
                let keyword = sig[leftBracketIndex - 1];
                switch (keyword?.tt) {
                    case TokenType.keywordFor:
                    case TokenType.keywordWhile: return "loop";
                    case TokenType.keywordSwitch: return "switch";
                    case TokenType.keywordIf:
                    case TokenType.keywordCatch:
                    case TokenType.keywordSynchronized: return "other";
                }
                // record Point(int x, int y) { ... }
                if (this.isRecordComponentListStart(leftBracketIndex)) return "class";
                // new Comparator<String>() { ... } is an anonymous class, else method declaration
                let i = leftBracketIndex - 1;
                if (sig[i]?.tt == TokenType.greater || sig[i]?.tt == TokenType.shiftRight) {
                    i = this.matchingOpeningBracket(i, TokenType.lower, TokenType.greater) - 1;
                }
                return sig[i - 1]?.tt == TokenType.keywordNew ? "class" : "method";
            }
            case TokenType.identifier:
            case TokenType.greater:
            case TokenType.shiftRight:
                // class A extends B<C> {
                if (this.isClassHeaderEnd(leftCurlyIndex - 1)) return "class";
                // compact constructor of a record: Point { directly in the body of record Point
                if (before.tt == TokenType.identifier && this.isMemberStart(leftCurlyIndex - 2)
                    && this.enclosingRecordName(leftCurlyIndex - 1) == before.value) return "method";
                return "other";
        }
        return "other";
    }

    /**
     * Does a member declaration begin after the token at index (or is the token a modifier)?
     */
    private isMemberStart(index: number): boolean {
        let token = this.significant[index];
        return !!token && ([TokenType.semicolon, TokenType.leftCurlyBracket, TokenType.rightCurlyBracket].includes(token.tt) || modifiers.has(token.tt));
    }

    /**
     * Identifier of the record whose body directly contains the token at index, if it is in the body of a record
     */
    private enclosingRecordName(index: number): string | undefined {
        let sig = this.significant;
        let depth = 0;
        let i = index - 1;
        for (; i >= 0; i--) {
            if (sig[i].tt == TokenType.rightCurlyBracket) depth++;
            if (sig[i].tt == TokenType.leftCurlyBracket) {
                if (depth == 0) break;
                depth--;
            }
        }
        // i: { of the body; before it: record Name<...>(...) implements ...
        let j = i - 1;
        while (j >= 0 && sig[j].tt != TokenType.rightBracket && classHeaderTokens.has(sig[j].tt)) j--;
        if (j < 0 || sig[j].tt != TokenType.rightBracket) return undefined;
        let leftBracketIndex = this.matchingOpeningBracket(j);
        if (leftBracketIndex < 0 || !this.isRecordComponentListStart(leftBracketIndex)) return undefined;
        let nameIndex = leftBracketIndex - 1;
        if (sig[nameIndex]?.tt == TokenType.greater || sig[nameIndex]?.tt == TokenType.shiftRight) {
            nameIndex = this.matchingOpeningBracket(nameIndex, TokenType.lower, TokenType.greater) - 1;
        }
        return <string>sig[nameIndex]?.value;
    }

    private isClassHeaderEnd(index: number): boolean {
        for (let i = index; i >= 0; i--) {
            let tt = this.significant[i].tt;
            if (tt == TokenType.keywordClass || tt == TokenType.keywordInterface || tt == TokenType.keywordEnum) return true;
            // record Point(int x) implements I {
            if (tt == TokenType.rightBracket) {
                let leftBracketIndex = this.matchingOpeningBracket(i);
                return leftBracketIndex >= 0 && this.isRecordComponentListStart(leftBracketIndex);
            }
            if (!classHeaderTokens.has(tt)) return false;
        }
        return false;
    }

    /**
     * Does a statement begin after the token at index?
     */
    private isStatementStart(index: number): boolean {
        let token = this.significant[index];
        if (!token) return true;
        switch (token.tt) {
            case TokenType.semicolon:
            case TokenType.leftCurlyBracket:
            case TokenType.rightCurlyBracket:
            case TokenType.keywordElse:
            case TokenType.keywordDo:
                return true;
            case TokenType.colon:
                return !this.isTernaryColon(index);
            case TokenType.rightBracket:
                return this.isControlStatementHeaderEnd(index);
        }
        return false;
    }

    /**
     * Is the ")" at index the end of if(...), while(...), for(...)?
     */
    private isControlStatementHeaderEnd(index: number): boolean {
        if (this.significant[index]?.tt != TokenType.rightBracket) return false;
        let keyword = this.significant[this.matchingOpeningBracket(index) - 1];
        return [TokenType.keywordIf, TokenType.keywordWhile, TokenType.keywordFor].includes(keyword?.tt);
    }

    private isTernaryColon(colonIndex: number): boolean {
        let depth = 0;
        for (let i = colonIndex - 1; i >= 0; i--) {
            let tt = this.significant[i].tt;
            if (tt == TokenType.rightBracket) depth++;
            if (tt == TokenType.leftBracket) depth--;
            if (depth < 0) return false;
            if (depth > 0) continue;
            if (tt == TokenType.ternaryOperator) return true;
            if ([TokenType.semicolon, TokenType.leftCurlyBracket, TokenType.rightCurlyBracket, TokenType.keywordCase,
            TokenType.keywordDefault].includes(tt)) return false;
        }
        return false;
    }

}
