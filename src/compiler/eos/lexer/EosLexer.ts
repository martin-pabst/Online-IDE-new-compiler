import type { Error } from "../../common/Error";
import type { IRange } from "../../common/range/Range";
import type { ErrormessageWithId } from "../../../tools/language/LanguageManager";
import { libraryKey } from "../EosNames";
import { EosCompilerMessages } from "../language/EosCompilerMessages";
import { eosKeywords, eosStarKeywords, type EosToken, type EosTokenType } from "./EosToken";

const keywordMap: Map<string, EosTokenType> = new Map([...eosKeywords, ...eosStarKeywords].map(k => [libraryKey(k), k]));

const operators: EosTokenType[] = [":=", "<>", "<=", ">=", ":", ";", ",", ".", "(", ")", "+", "-", "*", "/", "=", "<", ">"];

export type EosLexerResult = { tokens: EosToken[], errors: Error[], commentRanges: IRange[] };

/**
 * Text => tokens. The last token always has type "eof".
 */
export class EosLexer {

    #position: number = 0;
    #line: number = 1;
    /** index of the first character of the current line */
    #lineStart: number = 0;
    #lineOfLastToken: number = 0;

    #tokens: EosToken[] = [];
    #errors: Error[] = [];
    #commentRanges: IRange[] = [];

    private constructor(private text: string) {
    }

    static tokenize(text: string): EosLexerResult {
        const lexer = new EosLexer(text);
        while (lexer.#position < text.length) lexer.#next();
        lexer.#push("eof", "", lexer.#mark());
        return { tokens: lexer.#tokens, errors: lexer.#errors, commentRanges: lexer.#commentRanges };
    }

    #mark() {
        return { line: this.#line, column: this.#position - this.#lineStart + 1 };
    }

    #rangeFrom(start: { line: number, column: number }): IRange {
        return {
            startLineNumber: start.line, startColumn: start.column,
            endLineNumber: this.#line, endColumn: this.#position - this.#lineStart + 1
        };
    }

    #push(type: EosTokenType, text: string, start: { line: number, column: number }, value?: number) {
        this.#tokens.push({ type, text, value, range: this.#rangeFrom(start), isFirstOfLine: start.line != this.#lineOfLastToken });
        this.#lineOfLastToken = start.line;
    }

    #error(message: ErrormessageWithId, range: IRange) {
        this.#errors.push({ message: message.message, id: message.id, level: "error", range });
    }

    /** Moves on by length characters. */
    #advance(length: number) {
        for (let i = 0; i < length; i++) {
            if (this.text[this.#position++] == "\n") {
                this.#line++;
                this.#lineStart = this.#position;
            }
        }
    }

    /** regExp has to be sticky. */
    #match(regExp: RegExp): string | undefined {
        regExp.lastIndex = this.#position;
        return regExp.exec(this.text)?.[0];
    }

    #next() {
        const start = this.#mark();

        const whitespaceOrComment = this.#match(/\s+|\/\/[^\n]*/y);
        if (whitespaceOrComment) {
            this.#advance(whitespaceOrComment.length);
            if (whitespaceOrComment.startsWith("//")) this.#commentRanges.push(this.#rangeFrom(start));
            return;
        }

        if (this.text[this.#position] == "{") {
            const end = this.text.indexOf("}", this.#position);
            if (end < 0) {
                this.#error(EosCompilerMessages.commentNotClosed(), { ...this.#rangeFrom(start), endColumn: start.column + 1 });
            }
            this.#advance((end < 0 ? this.text.length : end + 1) - this.#position);
            this.#commentRanges.push(this.#rangeFrom(start));
            return;
        }

        // "2*wenn" can only be the end of a block: a variable can't be called wenn
        const word = this.#match(/\*?[\p{L}_][\p{L}\p{N}_]*/yu);
        if (word) {
            const keyword = keywordMap.get(libraryKey(word));
            if (keyword || !word.startsWith("*")) {
                this.#advance(word.length);
                this.#push(keyword ?? "identifier", word, start);
                return;
            }
        }

        // (not "1..2" or "1.breite")
        const number = this.#match(/\d+(\.\d+)?([eE][+-]?\d+)?/y);
        if (number) {
            this.#advance(number.length);
            this.#push(/^\d+$/.test(number) ? "integer" : "real", number, start, Number(number));
            return;
        }

        const string = this.#match(/'[^'\n]*'?|"[^"\n]*"?/y);
        if (string) {
            const quote = string[0];
            const isClosed = string.length > 1 && string.endsWith(quote);
            // (the text may end with \r)
            this.#advance(string.length);
            const range = this.#rangeFrom(start);
            if (!isClosed) this.#error(EosCompilerMessages.stringNotClosed(quote), range);
            this.#push("string", isClosed ? string.slice(1, -1) : string.slice(1).trimEnd(), start);
            return;
        }

        const operator = operators.find(op => this.text.startsWith(op, this.#position));
        if (operator) {
            this.#advance(operator.length);
            this.#push(operator, operator, start);
            return;
        }

        const character = String.fromCodePoint(this.text.codePointAt(this.#position)!);
        this.#advance(character.length);
        this.#error(EosCompilerMessages.unexpectedCharacter(character), this.#rangeFrom(start));
    }
}
