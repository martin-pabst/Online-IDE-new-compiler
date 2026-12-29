import { ErrormessageWithId } from "../../../tools/language/LanguageManager.js";
import { Error, ErrorLevel } from "../../common/Error.js";
import { JCM } from "../language/JavaCompilerMessages.js";
import { EscapeSequenceList, keywordList as KeywordList, specialCharList, TokenType, TokenTypeReadable } from "../TokenType.js";
import { ColorHelper } from "./ColorHelper.js";
import { ColorLexer } from "./ColorLexer.js";
import { Token, TokenList } from "./Token.js";
import type * as monaco from 'monaco-editor'



var endChar = "►"; // \u10000

export type LexerOutput = {
    tokens: TokenList, errors: Error[],
    bracketError: string | undefined,
    colorInformation: monaco.languages.IColorInformation[]
}



export class Lexer {

    tokens: TokenList;
    bracketError?: string;
    colorInformation: monaco.languages.IColorInformation[];
    errorList: Error[];

    nonSpaceLastTokenType?: TokenType;

    colorLexer: ColorLexer = new ColorLexer();

    pos: number;
    line: number;
    column: number;

    currentChar: string = '';
    nextChar: string = '';

    spaceTokens: TokenType[] = [
        TokenType.space, TokenType.tab, TokenType.newline
    ];

    bracketStack: TokenType[];
    static correspondingBracket: { [key: number]: TokenType } = {
        [TokenType.leftBracket]: TokenType.rightBracket,
        [TokenType.leftCurlyBracket]: TokenType.rightCurlyBracket,
        [TokenType.leftSquareBracket]: TokenType.rightSquareBracket,
        [TokenType.rightBracket]: TokenType.leftBracket,
        [TokenType.rightCurlyBracket]: TokenType.leftCurlyBracket,
        [TokenType.rightSquareBracket]: TokenType.leftSquareBracket
    };

    static spaceCharacters: string[] = [" ", "\t", "\uc2a0", "\u00a0",];

    colorIndices: number[];

    private input: string = "";

    constructor() {

        this.tokens = [];
        this.bracketError = undefined;
        this.errorList = [];

        this.colorInformation = [];
        this.bracketStack = [];
        this.pos = 0;
        this.line = 1;
        this.column = 1;
        this.nonSpaceLastTokenType = undefined;
        this.colorIndices = []; // indices of identifier 'Color' inside tokenList
    }

    lex(input?: string): LexerOutput {
        if (!input || input.length == 0) {
            return { tokens: this.tokens, errors: this.errorList, bracketError: undefined, colorInformation: [] };
        }

        this.input = input;

        this.currentChar = this.input.charAt(0);

        this.nextChar = this.input.length > 1 ? this.input.charAt(1) : endChar;


        while (this.currentChar != endChar) {
            this.mainState();
        }

        if (this.bracketStack.length > 0) {
            let bracketOpen = this.bracketStack.pop()!;
            let bracketClosed = Lexer.correspondingBracket[bracketOpen];

            this.setBracketError(TokenTypeReadable[bracketOpen] + " " + TokenTypeReadable[bracketClosed]);
        }

        this.processColorIndices();

        this.tokens.push({
            range: { startLineNumber: this.line, startColumn: this.column, endLineNumber: this.line, endColumn: this.column },
            tt: TokenType.endofSourcecode,
            value: "program end"
        })

        return { tokens: this.tokens, errors: this.errorList, bracketError: this.bracketError, colorInformation: this.colorInformation };


    }

    processColorIndices() {

        for (let colorIndex of this.colorIndices) {

            // new Color(100, 100, 100, 0.1)
            // new Color(100, 100, 100)
            // Color.red

            let colorToken = this.tokens[colorIndex];
            let previousToken = this.getLastNonSpaceToken(colorIndex)

            if (previousToken?.tt == TokenType.keywordNew) {
                let nextTokens = this.getNextNonSpaceTokens(colorIndex, 7);
                if (this.compareTokenTypes(nextTokens, [TokenType.leftBracket, TokenType.integerLiteral, TokenType.comma,
                TokenType.integerLiteral, TokenType.comma, TokenType.integerLiteral,
                TokenType.rightBracket])) {
                    this.colorInformation.push({
                        color: {
                            red: <number>nextTokens[1].value / 255,
                            green: <number>nextTokens[3].value / 255,
                            blue: <number>nextTokens[5].value / 255,
                            alpha: 1
                        },
                        range: {
                            startLineNumber: previousToken!.range.startLineNumber, startColumn: previousToken!.range.startColumn,
                            endLineNumber: nextTokens[6].range.endLineNumber, endColumn: nextTokens[6].range.endColumn
                        }
                    })
                }
            } else {
                let nextTokens = this.getNextNonSpaceTokens(colorIndex, 2);
                if (this.compareTokenTypes(nextTokens, [TokenType.dot, TokenType.identifier])) {
                    let colorIdentifier = <string>nextTokens[1].value;
                    let colorValue = ColorHelper.predefinedColors[colorIdentifier];
                    if (colorValue != null) {
                        this.colorInformation.push({
                            color: {
                                red: (colorValue >> 16) / 255,
                                green: ((colorValue >> 8) & 0xff) / 255,
                                blue: (colorValue & 0xff) / 255,
                                alpha: 1
                            }, range: {
                                startLineNumber: colorToken.range.startLineNumber, startColumn: colorToken.range.startColumn,
                                endLineNumber: nextTokens[1].range.endLineNumber, endColumn: nextTokens[1].range.endColumn
                            }
                        })
                    }
                }
            }


        }

    }

    compareTokenTypes(tokenList: Token[], tokenTypeList: TokenType[]) {
        if (tokenList.length != tokenTypeList.length) return false;
        for (let i = 0; i < tokenList.length; i++) {
            if (tokenList[i].tt != tokenTypeList[i]) return false;
        }
        return true;
    }

    getNextNonSpaceTokens(tokenIndex: number, count: number): Token[] {
        let tokens: Token[] = [];
        let d = tokenIndex;
        while (tokens.length < count && d + 1 < this.tokens.length) {
            let foundToken = this.tokens[d + 1];
            if ([TokenType.space, TokenType.newline].indexOf(foundToken.tt) < 0) {
                tokens.push(foundToken);
            }
            d++;
        }

        return tokens;

    }

    getLastNonSpaceToken(tokenIndex: number) {
        let d = tokenIndex;
        while (d - 1 > 0) {
            let foundToken = this.tokens[d - 1];
            if ([TokenType.space, TokenType.newline].indexOf(foundToken.tt) < 0) {
                return foundToken;
            }
            d--;
        }
        return null;
    }

    checkClosingBracket(tt: TokenType) {
        if (this.bracketStack.length == 0) {
            let bracketOpen = Lexer.correspondingBracket[tt];
            this.setBracketError(TokenTypeReadable[bracketOpen] + " " + TokenTypeReadable[tt]);
            return;
        }
        let openBracket = this.bracketStack.pop()!;
        let correspondingBracket = Lexer.correspondingBracket[openBracket];
        if (tt != correspondingBracket) {
            this.setBracketError(TokenTypeReadable[openBracket] + " " + TokenTypeReadable[correspondingBracket]);
        }
    }

    setBracketError(error: string) {
        if (this.bracketError == null) this.bracketError = error;
    }

    next() {
        this.pos++;
        this.currentChar = this.nextChar;
        if (this.pos + 1 < this.input.length) {
            this.nextChar = this.input.charAt(this.pos + 1);
        } else {
            this.nextChar = endChar;
        }
        this.column++; // column of current char
    }



    mainState() {

        let char = this.currentChar;

        let specialCharToken = specialCharList[char];

        if (specialCharToken != null) {
            switch (specialCharToken) {
                case TokenType.leftSquareBracket:
                    if (this.nextChar == "]") {
                        this.pushToken(TokenType.leftRightSquareBracket, "[]");
                        this.next();
                        this.next();
                        return;
                    } else {
                        this.pushToken(TokenType.leftSquareBracket, "[");
                        this.bracketStack.push(specialCharToken);
                        this.next();
                        return;
                    }
                case TokenType.rightSquareBracket:
                    this.checkClosingBracket(specialCharToken);
                    break;
                case TokenType.leftBracket:
                    this.bracketStack.push(specialCharToken);
                    break;
                case TokenType.rightBracket:
                    this.checkClosingBracket(specialCharToken);
                    break;
                case TokenType.leftCurlyBracket:
                    this.bracketStack.push(specialCharToken);
                    break;
                case TokenType.rightCurlyBracket:
                    this.checkClosingBracket(specialCharToken);
                    break;
                case TokenType.and:
                    if (this.nextChar == "&") {
                        this.pushToken(TokenType.and, "&&");
                        this.next();
                        this.next();
                        return;
                    } else if (this.nextChar == "=") {
                        this.pushToken(TokenType.ANDAssigment, "&=");
                        this.next();
                        this.next();
                        return;
                    } else {
                        this.pushToken(TokenType.ampersand, "&");
                        this.next();
                        return;
                    }
                case TokenType.or:
                    if (this.nextChar == "|") {
                        this.pushToken(TokenType.or, "||");
                        this.next();
                        this.next();
                        return;
                    } else if (this.nextChar == "=") {
                        this.pushToken(TokenType.ORAssigment, "&=");
                        this.next();
                        this.next();
                        return;
                    } else {
                        this.pushToken(TokenType.OR, "|");
                        this.next();
                        return;
                    }
                case TokenType.XOR:
                    if (this.nextChar == "=") {
                        this.pushToken(TokenType.XORAssigment, "^=");
                        this.next();
                        this.next();
                        return;
                    } else {
                        this.pushToken(TokenType.XOR, "^");
                        this.next();
                        return;
                    }
                case TokenType.multiplication:
                    if (this.nextChar == "=") {
                        this.pushToken(TokenType.multiplicationAssignment, "*=");
                        this.next();
                        this.next();
                        return;
                    } else {
                        this.pushToken(TokenType.multiplication, "*");
                        this.next();
                        return;
                    }
                case TokenType.not:
                    if (this.nextChar == "=") {
                        this.pushToken(TokenType.notEqual, "!=");
                        this.next();
                        this.next();
                        return;
                    } else {
                        this.pushToken(TokenType.not, "!");
                        this.next();
                        return;
                    }
                case TokenType.division:
                    if (this.nextChar == "=") {
                        this.pushToken(TokenType.divisionAssignment, "/=");
                        this.next();
                        this.next();
                        return;
                    } else if (this.nextChar == '*') {
                        this.lexMultilineComment();
                        return;
                    } else if (this.nextChar == '/') {
                        this.lexEndofLineComment();
                        return;
                    }
                    this.pushToken(TokenType.division, '/');
                    this.next();
                    return;
                case TokenType.modulo:
                    if (this.nextChar == "=") {
                        this.pushToken(TokenType.moduloAssignment, "%=");
                        this.next();
                        this.next();
                        return;
                    } else {
                        this.pushToken(TokenType.modulo, "/");
                        this.next();
                        return;
                    }
                case TokenType.plus:
                    if (this.nextChar == '+') {
                        this.pushToken(TokenType.plusPlus, '++');
                        this.next();
                        this.next();
                        return;
                    } else if (this.nextChar == '=') {
                        this.pushToken(TokenType.plusAssignment, '+=');
                        this.next();
                        this.next();
                        return;
                    } else {
                        this.pushToken(TokenType.plus, '+');
                        this.next();
                        return;
                    }
                case TokenType.lower:
                    if (this.nextChar == '=') {
                        this.pushToken(TokenType.lowerOrEqual, '<=');
                        this.next();
                        this.next();
                        return;
                    } else if (this.nextChar == '<') {
                        this.lexShiftLeft();
                        return;
                    } else {
                        this.pushToken(TokenType.lower, '<');
                        this.next();
                        return;
                    }
                case TokenType.greater:
                    if (this.nextChar == '=') {
                        this.pushToken(TokenType.greaterOrEqual, '>=');
                        this.next();
                        this.next();
                        return;
                    } else if (this.nextChar == '>') {
                        this.lexShiftRight();
                        return;
                    } else {
                        this.pushToken(TokenType.greater, '>');
                        this.next();
                        return;
                    }
                case TokenType.dot:
                    if (this.nextChar == '.' && this.pos + 2 < this.input.length && this.input[this.pos + 2] == ".") {
                        this.pushToken(TokenType.ellipsis, '...');
                        this.next();
                        this.next();
                        this.next();
                        return;
                    } else {
                        this.pushToken(TokenType.dot, '.');
                        this.next();
                        return;
                    }

                case TokenType.colon:
                    if (this.nextChar == ':') {     // method reference, e.g. String::length
                        this.pushToken(TokenType.doubleColon, '::');
                        this.next();
                        this.next();
                        return;
                    } else {
                        this.pushToken(TokenType.colon, ':');
                        this.next();
                        return;
                    }

                case TokenType.assignment:
                    if (this.nextChar == '=') {
                        this.pushToken(TokenType.equal, '==');
                        this.next();
                        this.next();
                        return;
                    } else {
                        this.pushToken(TokenType.assignment, '=');
                        this.next();
                        return;
                    }
                case TokenType.minus:
                    if (this.nextChar == '-') {
                        this.pushToken(TokenType.minusMinus, '--');
                        this.next();
                        this.next();
                        return;
                    }
                    else if (this.nextChar == '>') {
                        this.pushToken(TokenType.lambdaOperator, '->');
                        this.next();
                        this.next();
                        return;
                    }
                    else if (this.nextChar == '=') {
                        this.pushToken(TokenType.minusAssignment, '-=');
                        this.next();
                        this.next();
                        return;
                    } else {
                        this.pushToken(TokenType.minus, '-');
                        this.next();
                        return;
                    }
                case TokenType.singleQuote:
                    this.lexCharacterConstant();
                    return;
                case TokenType.doubleQuote:
                    // triple double quote?
                    if (this.nextChar == "\"" && this.pos + 3 < this.input.length && this.input[this.pos + 2] == "\"") {
                        this.lexTripleQuoteStringConstant();
                    } else {
                        this.lexStringConstant();
                    }
                    return;
                case TokenType.newline:
                    this.pushToken(TokenType.newline, '\n');
                    this.line++;
                    this.column = 0;
                    this.next();
                    return;
                case TokenType.space:
                case TokenType.tab:
                    this.lexSpace();
                    return;
                case TokenType.linefeed:
                    this.next();
                    return;
                case TokenType.at:
                    this.lexAnnotation();
                    return;
            }

            this.pushToken(specialCharToken, char);
            this.next();
            return;

        }

        // no special char. Number?

        if (this.isDigit(char, 10)) {
            this.lexNumber();
            return;
        }

        this.lexIdentifierOrKeyword();

    }

    lexShiftRight() {
        this.next(); // Consume first > of >>

        if (this.nextChar == ">") {
            this.lexShiftRightUnsigned();
        } else if (this.nextChar == "=") {
            this.pushToken(TokenType.shiftRightAssigment, ">>=")
            this.next(); // Consume second >
            this.next(); // Consume =
        } else {
            this.pushToken(TokenType.shiftRight, ">>");
            this.next(); // Consume second >
        }
        return;
    }

    lexShiftRightUnsigned() {
        this.next(); // Consume second > of >>>

        if (this.nextChar == "=") {
            this.pushToken(TokenType.shiftRightUnsignedAssigment, ">>>=")
            this.next(); // Consume second >
            this.next(); // Consume =
        } else {
            this.pushToken(TokenType.shiftRightUnsigned, ">>>");
            this.next(); // Consume next
        }
        return;
    }

    lexShiftLeft() {
        this.next(); // Consume first < of <<

        if (this.nextChar == '=') {
            this.pushToken(TokenType.shiftLeftAssigment, "<<=")
            this.next(); // Consume second <
            this.next(); // Consume =
        } else {
            this.pushToken(TokenType.shiftLeft, "<<")
            this.next(); // Consume second <
        }
        return;
    }

    pushToken(tt: TokenType, text: string | number | boolean,
        startLineNumber: number = this.line, startColumn: number = this.column,
        endLineNumber?: number, endColumn?: number) {

        if (!endLineNumber) endLineNumber = startLineNumber;
        if (!endColumn) endColumn = startColumn + ("" + text).length;

        let t: Token = {
            tt: tt,
            value: text,
            range: {
                startLineNumber: startLineNumber,
                startColumn: startColumn,
                endLineNumber: endLineNumber,
                endColumn: endColumn
            }
        }

        if (!(this.spaceTokens.indexOf(tt) >= 0)) {
            this.nonSpaceLastTokenType = tt;
        }

        this.tokens.push(t);
        return t;
    }

    pushError(messageWithId: ErrormessageWithId, length: number, errorLevel: ErrorLevel = "error",
        startLineNumber: number = this.line, startColumn: number = this.column,
        endLineNumber?: number, endColumn?: number) {

        if (!endLineNumber) endLineNumber = startLineNumber;
        if (!endColumn) endColumn = startColumn + length;

        this.errorList.push({
            message: messageWithId.message,
            id: messageWithId.id,
            range: {
                startLineNumber: startLineNumber,
                startColumn: startColumn,
                endLineNumber: endLineNumber,
                endColumn: endColumn
            },
            level: errorLevel
        });
    }



    /**
     * Digits of the given radix and underscores; underscores are only allowed between digits.
     */
    lexDigits(radix: number): { digits: string, misplacedUnderscore: boolean } {
        let start = this.pos;
        while (this.isDigit(this.currentChar, radix) || this.currentChar == '_') this.next();
        let text = this.input.substring(start, this.pos);
        return { digits: text.replace(/_/g, ""), misplacedUnderscore: text.startsWith("_") || text.endsWith("_") };
    }

    isDigit(a: string, base: number) {
        var charCode = a.charCodeAt(0);

        if (base == 10) return (charCode >= 48 && charCode <= 57); // 0 - 9
        if (base == 2) return (charCode >= 48 && charCode <= 49); // 0, 1
        if (base == 8) return (charCode >= 48 && charCode <= 55); // 0 - 7
        if (base == 16) return (charCode >= 48 && charCode <= 57) || (charCode >= 97 && charCode <= 102) ||
            (charCode >= 65 && charCode <= 70); // 0 - 9 || a - f || A - F
    }

    lexSpace() {
        let startColumn = this.column;
        let startLine = this.line;

        let posStart = this.pos;
        while (Lexer.spaceCharacters.indexOf(this.currentChar) >= 0) {
            this.next();
        }

        let posEnd = this.pos;
        this.pushToken(TokenType.space, this.input.substring(posStart, posEnd), startLine, startColumn, this.line, this.column);
        return;

    }

    lexCharacterConstant() {
        let column = this.column;
        let line = this.line;
        this.next();
        let char = this.currentChar;
        if (char == "\\") {
            char = this.parseStringLiteralEscapeCharacter();
        } else if (char != "\n" && char != endChar) {     // (the line break is a token of its own)
            this.next();
        }
        let isUnterminated = this.currentChar != "'";
        if (isUnterminated) {
            this.pushError(JCM.expectingEndOfCharConstant(), 1);
        } else {
            this.next();
        }

        this.pushToken(TokenType.charLiteral, char, line, column, this.line, this.column);
        if (isUnterminated) this.tokens[this.tokens.length - 1].isUnterminated = true;

    }

    lexStringConstant() {
        let line = this.line;
        let column = this.column;
        let text = "";
        let isUnterminated = false;

        this.next();

        while (true) {
            let char = this.currentChar;
            if (char == "\\") {
                char = this.parseStringLiteralEscapeCharacter();
                text += char;
                continue;
            } else if (char == '"') {
                this.next();
                break;
            } else if (char == "\n" || char == endChar) {
                this.pushError(JCM.endOfLineInsideStringLiteral(), text.length + 1, "error", line, column);
                text += " ";
                isUnterminated = true;
                break;      // the line break is a token of its own: it counts the lines
            }
            text += char;
            this.next();
        }

        // make open string literal longer so that JavaCompletionItemProvider realizes that cursor is inside string literal
        this.pushToken(TokenType.stringLiteral, text, line, column, this.line, this.column + (isUnterminated ? 1 : 0));
        if (isUnterminated) this.tokens[this.tokens.length - 1].isUnterminated = true;

        let color = this.colorLexer.getColorInfo(text);

        if (color != null) {
            this.colorInformation.push({
                color: color,
                range: { startLineNumber: line, endLineNumber: line, startColumn: column + 1, endColumn: this.column - 1 }
            });
        }

    }

    /**
     * Text block (JLS 3.10.6). The common indentation of its lines is removed, also counting the last line if there is
     * only whitespace in front of the closing """ (then the string ends with a line break). Whitespace at the end of
     * the lines is removed, too. A backslash at the end of a line joins it with the next one. Escape sequences are no
     * whitespace, e.g. \t or \s.
     */
    lexTripleQuoteStringConstant() {
        let line = this.line;
        let column = this.column;
        // indentation: number of spaces and tabs at the beginning of the line
        // length: length of text without spaces and tabs at the end of the line
        type Line = { text: string, indentation: number, length: number, isBlank: boolean, isJoinedWithNext: boolean };
        let newLine = (): Line => ({ text: "", indentation: 0, length: 0, isBlank: true, isJoinedWithNext: false });
        let lines: Line[] = [];

        // skip """ and all characters in same line

        this.next(); // skip "
        this.next(); // skip "
        this.next(); // skip "

        let restOfLine: string = "";
        while (["\n", "\r"].indexOf(this.currentChar) < 0 && this.currentChar != endChar) {
            restOfLine += this.currentChar;
            this.next();
        }

        restOfLine = restOfLine.trim();
        if (restOfLine.length > 0 && !restOfLine.startsWith("//") && !restOfLine.startsWith("/*")) {
            this.pushError(JCM.charactersAfterMultilineStringLiteralStart(), restOfLine.length + 3);
        }

        if (this.currentChar == '\r') {
            this.next();
        }

        if (this.currentChar == '\n') {
            this.next();
            this.line++;
            this.column = 1;
        }

        let currentLine = newLine();

        while (true) {
            let char = this.currentChar;
            if (char == "\\") {
                currentLine.isBlank = false;
                if (this.nextChar == "\n" || this.nextChar == "\r") {
                    currentLine.isJoinedWithNext = true;
                    this.next();
                } else {
                    currentLine.text += this.parseStringLiteralEscapeCharacter();
                }
                currentLine.length = currentLine.text.length;
                continue;   // the current character is the first one after the escape sequence
            } else if (char == '"' && this.nextChar == '"' && this.pos + 2 < this.input.length && this.input[this.pos + 2] == '"') {
                this.next();
                this.next();
                this.next();
                lines.push(currentLine);
                break;
            } else if (char == endChar) {
                let length = 0;
                for (let l of lines) length += l.text.length;
                this.pushError(JCM.endOfTextInsideStringLiteral(), length, "error", line, column);
                lines.push(currentLine);
                break;
            } else
                if (char == "\r" || char == "\n") {
                    if(char == "\r") this.next();
                    if (this.currentChar == "\n") this.next();
                    lines.push(currentLine);
                    currentLine = newLine();
                    this.line++;
                    this.column = 1;
                    continue;
                } else {
                    let isWhitespace = char == " " || char == "\t";
                    currentLine.text += char;
                    if (!isWhitespace) {
                        currentLine.isBlank = false;
                        currentLine.length = currentLine.text.length;
                    } else if (currentLine.isBlank) {
                        currentLine.indentation++;
                    }
                }
            this.next();
        }

        let lastLine = lines[lines.length - 1];
        let indentation = Math.min(...lines.filter(l => !l.isBlank || l == lastLine).map(l => l.indentation));

        let text: string = lines.map(l => (l.isBlank ? "" : l.text.substring(indentation, l.length)) +
            (l == lastLine || l.isJoinedWithNext ? "" : "\n")).join("");

        this.pushToken(TokenType.stringLiteral, text, line, column, this.line, this.column);

    }

    /**
     * Escape sequence in a char literal or string literal (JLS 3.10.7): \n, \t, \b, \f, \s, \', \", \\, octal
     * escapes \0 ... \377 and unicode escapes \u0041 (also \uu0041; javac translates them before lexing, here they
     * are escape sequences). The current character is the backslash; afterwards it is the first character after
     * the escape sequence.
     */
    parseStringLiteralEscapeCharacter(): string {
        let line = this.line;
        let column = this.column;
        this.next(); // skip \
        let c = this.currentChar;

        if (c == "u") {
            while (this.currentChar == "u") this.next();
            let hex: string = "";
            while (hex.length < 4 && /^[0-9a-fA-F]$/.test(this.currentChar)) {
                hex += this.currentChar;
                this.next();
            }
            if (hex.length < 4) {
                this.pushError(JCM.unknownEscapeSequence("u" + hex), this.column - column, "error", line, column);
                return "";
            }
            // a UTF-16 code unit: characters outside the BMP are two escapes (surrogate pair), as in java
            return String.fromCharCode(parseInt(hex, 16));
        }

        if (c >= "0" && c <= "7") {
            // octal escape: at most three digits, the first of them 0 ... 3 if there are three
            let octal = c;
            this.next();
            let maxLength = c <= "3" ? 3 : 2;
            while (octal.length < maxLength && this.currentChar >= "0" && this.currentChar <= "7") {
                octal += this.currentChar;
                this.next();
            }
            return String.fromCharCode(parseInt(octal, 8));
        }

        let escaped = EscapeSequenceList[c];
        if (escaped != null) {
            this.next();
            return escaped;
        }

        this.pushError(JCM.unknownEscapeSequence(c), 2, "error", line, column);
        // the end of the line is reported by the string literal
        if (c == "\n" || c == "\r" || c == endChar) return "";
        this.next();
        return c;
    }

    lexMultilineComment() {
        let line = this.line;
        let column = this.column;
        let lastCharWasNewline: boolean = false;

        let text = "/*";
        this.next();
        this.next();

        while (true) {
            let char = this.currentChar;
            if (char == "*" && this.nextChar == "/") {
                this.next();
                this.next();
                text += "*/";
                break;
            }
            if (char == endChar) {
                this.pushError(JCM.endOfTextInsideJavadocComment(), 1);
                break;
            }
            if (char == "\n") {
                this.line++;
                this.column = 0;
                lastCharWasNewline = true;
                text += char;
            } else if (!(lastCharWasNewline && char == " ")) {
                text += char;
                lastCharWasNewline = false;
            }

            this.next();
        }

        this.pushToken(TokenType.comment, text, line, column, this.line, this.column);

    }

    lexEndofLineComment() {
        let line = this.line;
        let column = this.column;

        let text = "//";
        this.next();
        this.next();

        while (true) {
            let char = this.currentChar;
            if (char == "\n") {
                break;
            }
            if (char == endChar) {
                // this.pushError("Innerhalb eines Einzeilenkommentars (//... ) wurde das Dateiende erreicht.", 1);
                break;
            }
            text += char;
            this.next();
        }

        this.pushToken(TokenType.comment, text, line, column, this.line, this.column);

    }


    /**
     * Number literals as in java (JLS 3.10.1, 3.10.2): decimal, hexadecimal (0x), octal (leading 0) and binary (0b)
     * integer literals with optional suffix L, decimal floating point literals (1.5, 1., 1e10, 07.5, suffixes f/F/d/D),
     * underscores between digits (1_000_000). A sign is never part of the literal: -5 is unary minus applied to 5.
     * Hexadecimal, octal and binary literals are two's complement values (0xFFFFFFFF == -1). The decimal literals
     * 2147483648 and 9223372036854775808L are only allowed as operand of unary minus: the token gets
     * isMinValueMagnitude, the parser checks it.
     */
    lexNumber() {
        let line = this.line;
        let column = this.column;
        let posStart = this.pos;

        let errors: { message: ErrormessageWithId, level: ErrorLevel }[] = [];
        let error = (message: ErrormessageWithId, level: ErrorLevel = "error") => errors.push({ message, level });

        let radix: number = 10;
        if (this.currentChar == '0' && ['x', 'X', 'b', 'B'].includes(this.nextChar)) {
            radix = (this.nextChar == 'x' || this.nextChar == 'X') ? 16 : 2;
            this.next();
            this.next();
        }

        // binary literals are lexed like decimal ones, so 0b102 is one literal with an illegal digit
        let integerPart = this.lexDigits(radix == 16 ? 16 : 10);
        let misplacedUnderscore = integerPart.misplacedUnderscore;
        let missingDigits = integerPart.digits == "";

        let tt = TokenType.integerLiteral;
        let floatingPointText: string = integerPart.digits;
        let isFloatingPoint = false;

        if (this.currentChar == "L" || this.currentChar == "l") {
            tt = TokenType.longConstant;
            this.next();
        } else {

            // as in java, floating point literals without suffix (1.5, 1e10) are double values, 1.5f is a float value
            if (this.currentChar == ".") {
                isFloatingPoint = true;
                this.next();
                let fraction = this.lexDigits(10);
                if (fraction.misplacedUnderscore) misplacedUnderscore = true;
                floatingPointText += "." + fraction.digits;
            }

            if (radix != 16 && (this.currentChar == "e" || this.currentChar == "E")) {
                // literal with exponent is a floating point literal (e.g. 1e10 is a double value)
                isFloatingPoint = true;
                this.next();
                let sign = "";
                //@ts-ignore
                if (this.currentChar == '-' || this.currentChar == '+') {
                    sign = this.currentChar;
                    this.next();
                }
                let exponent = this.lexDigits(10);
                if (exponent.digits == "") missingDigits = true;
                if (exponent.misplacedUnderscore) misplacedUnderscore = true;
                floatingPointText += "e" + sign + exponent.digits;
            }

            if (radix != 16 && ['d', 'D', 'f', 'F'].includes(this.currentChar)) {
                isFloatingPoint = true;
                this.next();
            }

            if (isFloatingPoint) {
                let lastChar = this.input[this.pos - 1];
                tt = (lastChar == 'f' || lastChar == 'F') ? TokenType.floatLiteral : TokenType.doubleConstant;
                if (radix != 10) error(JCM.wrongFloatConstantBegin());
            }
        }

        let literalText = this.input.substring(posStart, this.pos);
        if (missingDigits) error(JCM.digitsExpectedInNumberLiteral());
        if (misplacedUnderscore) error(JCM.illegalUnderscoreInNumberLiteral());

        let value: number = 0;
        let isMinValueMagnitude: boolean = false;

        if (isFloatingPoint) {
            // hexadecimal floating point literals (0x1p3) aren't supported, see wrongFloatConstantBegin
            if (radix == 10 && errors.length == 0) {
                value = Number.parseFloat(floatingPointText);
                if (tt == TokenType.floatLiteral) value = Math.fround(value);
                let typeName = tt == TokenType.floatLiteral ? "float" : "double";
                if (!Number.isFinite(value)) {
                    error(JCM.floatingPointLiteralOutOfRange(literalText, typeName, true));
                    value = 0;
                } else if (value == 0 && /[1-9]/.test(floatingPointText.split("e")[0])) {
                    error(JCM.floatingPointLiteralOutOfRange(literalText, typeName, false));
                }
            }
        } else if (errors.length == 0) {
            let digits = integerPart.digits;
            if (radix == 10 && digits.length > 1 && digits[0] == "0") radix = 8;
            let illegalDigit = radix == 8 ? digits.match(/[89]/) : radix == 2 ? digits.match(/[2-9]/) : null;
            if (illegalDigit) {
                error(JCM.illegalDigitInNumberLiteral(illegalDigit[0], radix == 8 ? "octal" : "binary"));
            } else {
                let bigValue = BigInt({ 2: "0b", 8: "0o", 10: "", 16: "0x" }[radix] + digits);
                let bits = tt == TokenType.longConstant ? 64 : 32;
                let typeName = tt == TokenType.longConstant ? "long" : "int";
                if (radix == 10) {
                    // decimal literals: 0 ... 2^(bits - 1) - 1, 2^(bits - 1) only as operand of unary minus
                    let minValueMagnitude = 1n << BigInt(bits - 1);
                    if (bigValue == minValueMagnitude) {
                        isMinValueMagnitude = true;
                    } else if (bigValue > minValueMagnitude) {
                        error(JCM.integerLiteralTooLarge(literalText, typeName));
                        bigValue = 0n;
                    }
                } else {
                    // hexadecimal, octal and binary literals: any bit pattern of the type's size
                    if (bigValue >= 1n << BigInt(bits)) {
                        error(JCM.integerLiteralTooLarge(literalText, typeName));
                        bigValue = 0n;
                    } else {
                        bigValue = BigInt.asIntN(bits, bigValue);
                    }
                }
                value = Number(bigValue);
                if (BigInt(value) != bigValue) error(JCM.longLiteralNotExact(literalText), "warning");
            }
        }

        for (let e of errors) {
            this.pushError(e.message, this.pos - posStart, e.level, line, column);
        }

        let token = this.pushToken(tt, value, line, column, this.line, this.column);
        if (isMinValueMagnitude) token.isMinValueMagnitude = true;

        if (radix == 16 && this.column - column == 8) {
            this.colorInformation.push({
                color: {
                    red: (value >> 16) / 255,
                    green: ((value >> 8) & 0xff) / 255,
                    blue: (value & 0xff) / 255,
                    alpha: 1
                },
                range: {
                    startLineNumber: line, endLineNumber: this.line, startColumn: column, endColumn: this.column
                }
            })
        }

    }

    lexAnnotation() {
        let line = this.line;
        let column = this.column;
        let posStart = this.pos;

        this.next(); // consume @

        this.pushToken(TokenType.at, "@", line, column, this.line, column + 1);

        let char = this.currentChar;

        while (specialCharList[char] == null && !this.isSpace(char) && !(char == endChar)) {
            this.next();
            char = this.currentChar;
        }

        let posEnd = this.pos;

        let text = this.input.substring(posStart + 1, posEnd);

        // TODO: Check if valid identifier?
        this.pushToken(TokenType.identifier, text, line, column + 1, this.line, this.column);
    }

    lexIdentifierOrKeyword() {
        let line = this.line;
        let column = this.column;

        let posStart = this.pos;
        let char = this.currentChar;

        while (specialCharList[char] == null && !this.isSpace(char) && !(char == endChar)) {
            this.next();
            char = this.currentChar;
        }

        let posEnd = this.pos;

        let text = this.input.substring(posStart, posEnd);

        let tt = KeywordList[text];
        if (tt != null && typeof tt == "number") {

            switch (tt) {
                case TokenType.true:
                    this.pushToken(TokenType.booleanLiteral, true, line, column, this.line, this.column);
                    break;
                case TokenType.false:
                    this.pushToken(TokenType.booleanLiteral, false, line, column, this.line, this.column);
                    break;
                case TokenType.keywordPrint:
                case TokenType.keywordPrintln:
                    if (this.nonSpaceLastTokenType == TokenType.dot) {
                        this.pushToken(TokenType.identifier, text, line, column, this.line, this.column);
                    } else {
                        this.pushToken(tt, text, line, column, this.line, this.column);
                    }
                    break;
                case TokenType.keywordClass:
                    if(this.tokens[this.tokens.length - 1]?.tt == TokenType.dot){
                        this.pushToken(TokenType.identifier, "class", line, column, this.line, this.column);
                    } else {
                        this.pushToken(tt, text, line, column, this.line, this.column);
                    }
                    break;
                default:
                    this.pushToken(tt, text, line, column, this.line, this.column);
                    break;
            }

            return;
        }

        if (text == 'Color') {
            this.colorIndices.push(this.tokens.length);
        }

        this.pushToken(TokenType.identifier, text, line, column, this.line, this.column);

    }

    isSpace(char: string): boolean {
        return Lexer.spaceCharacters.indexOf(char) >= 0 || char == "\n";
    }


}

export function errorListToString(errorList: Error[]): string {
    let s = "";

    for (let error of errorList) {

        s += "Z " + error.range.startLineNumber + ", S " + error.range.startColumn + ": ";
        s += error.message + "<br>";

    }

    return s;
}