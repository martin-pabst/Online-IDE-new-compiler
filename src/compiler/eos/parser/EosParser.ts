import type { ErrormessageWithId } from "../../../tools/language/LanguageManager";
import { lm } from "../../../tools/language/LanguageManager";
import type { Error } from "../../common/Error";
import { Range, type IRange } from "../../common/range/Range";
import { EosCompilerMessages as ECM } from "../language/EosCompilerMessages";
import type { EosToken, EosTokenType } from "../lexer/EosToken";
import type {
    ASTCall, ASTIf, ASTLoop, ASTMethod, ASTName, ASTParameterGroup, ASTProgram, ASTStatement, ASTTerm, ASTTypeName, BinaryOperator
} from "./EosAST";

/** Tokens a statement or a method can't begin with, but which end the block around it */
const blockEnds: EosTokenType[] = ["*wenn", "*wiederhole", "*solange", "*für", "ende", "sonst"];

const beginOfEnd: Partial<Record<EosTokenType, string>> = {
    "*wenn": "wenn", "*wiederhole": "wiederhole", "*solange": "solange", "*für": "für", "ende": "methode", "sonst": "wenn"
};

const comparisonOperators: EosTokenType[] = ["=", "<>", "<", ">", "<=", ">="];

/** Outcome of a part of the program which can only be understood by trying */
class SpeculationFailed { }

export type EosParserResult = { program: ASTProgram, errors: Error[] };

/**
 * Tokens => syntax tree. After an error the parser goes on (incomplete programs are the normal case while the user
 * types); it reports at most one error per position.
 */
export class EosParser {

    #position: number = 0;
    #errors: Error[] = [];
    #positionOfLastError: number = -1;
    /** > 0: errors aren't reported, they end the speculation */
    #speculationDepth: number = 0;

    /** end tokens of the blocks around the current position */
    #openBlocks: EosTokenType[] = [];

    private constructor(private tokens: EosToken[], private isConsole: boolean) {
    }

    /**
     * @param isConsole a statement of the console: terms are allowed as statements, methods aren't
     */
    static parse(tokens: EosToken[], isConsole: boolean = false): EosParserResult {
        const parser = new EosParser(tokens, isConsole);
        return { program: parser.#parseProgram(), errors: parser.#errors };
    }

    // ----------------- tokens -------------------------------------------------------------

    get #token(): EosToken {
        return this.tokens[this.#position];
    }

    get #type(): EosTokenType {
        return this.#token.type;
    }

    #peek(offset: number = 1): EosToken {
        return this.tokens[Math.min(this.#position + offset, this.tokens.length - 1)];
    }

    get #lastToken(): EosToken {
        return this.tokens[Math.max(0, this.#position - 1)];
    }

    #next(): EosToken {
        const token = this.#token;
        if (token.type != "eof") this.#position++;
        return token;
    }

    #comes(...types: EosTokenType[]): boolean {
        return types.includes(this.#type);
    }

    #skipIf(type: EosTokenType): boolean {
        if (this.#type != type) return false;
        this.#next();
        return true;
    }

    /** Skips a token of the given type or reports that it is missing. */
    #expect(type: EosTokenType, description: string = type): boolean {
        if (this.#skipIf(type)) return true;
        this.#error(ECM.expected(description, this.#describe(this.#token)));
        return false;
    }

    #describe(token: EosToken): string {
        if (token.type == "eof") return lm({ "de": "das Ende des Programms", "en": "the end of the program" });
        return token.type == "string" ? `'${token.text}'` : token.text;
    }

    #error(message: ErrormessageWithId, range: IRange = this.#token.range) {
        if (this.#speculationDepth > 0) throw new SpeculationFailed();
        if (this.#positionOfLastError == this.#position) return;
        this.#positionOfLastError = this.#position;
        this.#errors.push({ message: message.message, id: message.id, level: "error", range });
    }

    #rangeFrom(start: IRange): IRange {
        const end = Range.getEndPosition(this.#lastToken.range);
        const range = { ...start, endLineNumber: end.lineNumber, endColumn: end.column };
        // nothing has been read since start
        return Range.isEmpty(range) || Range.getEndPosition(start).lineNumber > end.lineNumber ? start : range;
    }

    /**
     * Tries to parse something. If it isn't what is expected at the current position, nothing has happened.
     */
    #try<T>(parse: () => T | undefined): T | undefined {
        const position = this.#position;
        const openBlocks = this.#openBlocks.length;
        this.#speculationDepth++;
        try {
            const result = parse();
            if (result !== undefined) return result;
        } catch (e) {
            if (!(e instanceof SpeculationFailed)) throw e;
        } finally {
            this.#speculationDepth--;
        }
        this.#position = position;
        this.#openBlocks.length = openBlocks;
        return undefined;
    }

    // ----------------- program, methods ---------------------------------------------------

    #parseProgram(): ASTProgram {
        const start = this.#token.range;
        const methods: ASTMethod[] = [];
        const statements: ASTStatement[] = [];

        while (!this.#comes("eof")) {
            if (this.#comes("methode") && !this.isConsole) {
                methods.push(this.#parseMethod());
                continue;
            }
            statements.push(...this.#parseStatements("eof"));

            if (this.#comes(...blockEnds)) {
                this.#error(ECM.endWithoutBegin(this.#token.text, beginOfEnd[this.#type]!));
                this.#next();
            } else if (this.#comes("methode") && this.isConsole) {
                this.#error(ECM.onlyStatementsInConsole());
                this.#next();
            }
        }

        return { range: { ...start, startLineNumber: 1, startColumn: 1, endLineNumber: this.#token.range.endLineNumber, endColumn: this.#token.range.endColumn }, methods, statements };
    }

    #parseMethod(): ASTMethod {
        const start = this.#next().range;
        const name = this.#parseName(lm({ "de": "der Name der Methode", "en": "the name of the method" }));
        const parameters: ASTParameterGroup[] = [];

        if (this.#skipIf("(")) {
            while (this.#comes("identifier", "var")) {
                const isVar = this.#skipIf("var");
                const names = this.#parseNames(lm({ "de": "der Name des Parameters", "en": "the name of the parameter" }));
                this.#expect(":");
                parameters.push({ names, typeName: this.#parseTypeName(), isVar });
                // a comma instead of a semicolon is a common mistake, but there's no doubt what is meant
                if (this.#comes(",")) this.#error(ECM.expected(";", ","));
                if (!this.#skipIf(";") && !this.#skipIf(",")) break;
            }
            this.#expect(")");
        }

        const returnTypeName = this.#skipIf(":") ? this.#parseTypeName() : undefined;
        const headerRange = this.#rangeFrom(start);
        const body = this.#parseBlock("ende", start, "methode");

        return {
            range: this.#rangeFrom(start), name, parameters, returnTypeName, body,
            endRange: this.#lastToken.type == "ende" ? this.#lastToken.range : headerRange
        };
    }

    #parseName(description: string): ASTName {
        if (this.#comes("identifier")) {
            const token = this.#next();
            return { name: token.text, range: token.range };
        }
        this.#error(ECM.expected(description, this.#describe(this.#token)));
        return { name: "", range: this.#token.range };
    }

    #parseNames(description: string): ASTName[] {
        const names = [this.#parseName(description)];
        while (this.#skipIf(",")) names.push(this.#parseName(description));
        return names.filter(name => name.name != "");
    }

    #parseTypeName(): ASTTypeName {
        return this.#parseName(lm({ "de": "der Name einer Klasse", "en": "the name of a class" }));
    }

    // ----------------- blocks -------------------------------------------------------------

    /**
     * Statements up to the given end token, which is skipped.
     * @param begin beginning of the block, for error messages
     */
    #parseBlock(end: EosTokenType, begin: IRange, beginText: string, ...otherEnds: EosTokenType[]): ASTStatement[] {
        this.#openBlocks.push(end, ...otherEnds);
        const statements: ASTStatement[] = [];

        while (true) {
            statements.push(...this.#parseStatements(end));

            if (this.#comes(end, ...otherEnds)) break;

            // (methode can hardly be meant to be inside of a block: rather the end of the block is missing)
            if (this.#comes("eof", "methode") || this.#openBlocks.includes(this.#type)) {
                this.#blockNotClosed(begin, beginText, end);
                break;
            }
            // the end of a block which hasn't begun
            this.#error(ECM.endWithoutBegin(this.#token.text, beginOfEnd[this.#type]!));
            this.#next();
        }

        this.#openBlocks.length -= 1 + otherEnds.length;
        if (this.#comes(end)) this.#next();
        return statements;
    }

    #blockNotClosed(begin: IRange, beginText: string, end: EosTokenType) {
        if (this.#speculationDepth > 0) throw new SpeculationFailed();
        const message = ECM.blockNotClosed(beginText, end);
        this.#errors.push({ message: message.message, id: message.id, level: "error", range: begin });
        this.#positionOfLastError = this.#position;
    }

    /**
     * Parses statements until the end of a block or a method comes. Always gets ahead.
     */
    #parseStatements(end: EosTokenType): ASTStatement[] {
        const statements: ASTStatement[] = [];
        while (!this.#comes("eof", "methode", end, ...blockEnds)) {
            const position = this.#position;
            const errors = this.#errors.length;
            const statement = this.#parseStatement();
            if (statement) statements.push(statement);
            if (this.#skipIf(";")) continue;                    // not necessary, but harmless
            if (this.#errors.length > errors || this.#position == position) this.#skipRestOfStatement(position);
        }
        return statements;
    }

    /** After an error: goes to the next line or to the next word a statement or a block can begin or end with. */
    #skipRestOfStatement(position: number) {
        if (this.#position == position) this.#next();
        while (!this.#comes("eof", "methode", "wenn", "wiederhole", "solange", "für", "return", ...blockEnds) && !this.#token.isFirstOfLine) {
            this.#next();
        }
    }

    // ----------------- statements ---------------------------------------------------------

    #parseStatement(): ASTStatement | undefined {
        switch (this.#type) {
            case "wenn": return this.#parseIf();
            case "wiederhole": return this.#parseRepeat();
            case "solange": return this.#parseWhile();
            case "für": return this.#parseWith();
            case "return": return this.#parseReturn();
            case "identifier": return this.#parseStatementWithName();
            default:
                if (this.isConsole) return this.#parseTermStatement();
                this.#error(ECM.statementExpected(this.#describe(this.#token)));
                return undefined;
        }
    }

    #parseTermStatement(): ASTStatement {
        const term = this.#parseTerm();
        return { kind: "termStatement", term, range: term.range };
    }

    /** declaration, assignment or method call */
    #parseStatementWithName(): ASTStatement | undefined {
        const start = this.#token.range;

        if (this.#peek().type == ":" || this.#peek().type == ",") {
            const names = this.#parseNames(lm({ "de": "der Name einer Variablen", "en": "the name of a variable" }));
            this.#expect(":");
            const typeName = this.#parseTypeName();
            return { kind: "declaration", range: this.#rangeFrom(start), names, typeName };
        }

        const target = this.#parsePlace();

        if (this.#comes(":=") || this.#comes("=") && !this.isConsole) {
            if (this.#comes("=")) {
                this.#error(ECM.equalsInsteadOfAssignment());
                this.#positionOfLastError = -1;
            }
            this.#next();
            const value = this.#parseTerm();
            return { kind: "assignment", range: this.#rangeFrom(start), target, value };
        }

        if (this.isConsole) {
            const term = this.#parseTerm(target);
            return { kind: "termStatement", range: term.range, term };
        }

        if (target.kind == "call" || target.kind == "error") return { kind: "termStatement", range: this.#rangeFrom(start), term: target };

        // e.g. "Haus"; the checker knows what's wrong with "k.drehen"
        if (target.kind != "member") this.#error(ECM.wordIsNoStatement(this.#lastToken.text), target.range);
        return { kind: "termStatement", range: this.#rangeFrom(start), term: target };
    }

    #parseIf(): ASTIf {
        const start = this.#next().range;
        const condition = this.#parseTerm();
        this.#expect("dann");
        const headerRange = this.#rangeFrom(start);

        const thenBlock = this.#parseBlock("*wenn", start, "wenn", "sonst");
        let elseBlock: ASTStatement[] | undefined;
        if (this.#comes("sonst")) {
            const elseRange = this.#next().range;
            elseBlock = this.#parseBlock("*wenn", elseRange, "sonst");
        }
        return { kind: "if", range: this.#rangeFrom(start), headerRange, condition, thenBlock, elseBlock };
    }

    /** solange ... tue ... *solange */
    #parseWhile(): ASTLoop {
        const start = this.#next().range;
        const whileCondition = this.#parseTerm();
        this.#expect("tue");
        const headerRange = this.#rangeFrom(start);
        const body = this.#parseBlock("*solange", start, "solange");
        return { kind: "loop", range: this.#rangeFrom(start), headerRange, footerRange: this.#footerRange("*solange", headerRange), whileCondition, body };
    }

    #footerRange(end: EosTokenType, headerRange: IRange): IRange {
        return this.#lastToken.type == end ? this.#lastToken.range : headerRange;
    }

    /** All kinds of loops which begin with wiederhole */
    #parseRepeat(): ASTLoop {
        const start = this.#next().range;
        let count: ASTTerm | undefined;
        let whileCondition: ASTTerm | undefined;
        let hasHeader = true;
        const isEndless = this.#skipIf("immer");

        if (isEndless) {
            // no condition at all
        } else if (this.#comes("solange")) {
            // Is it the condition of this loop, or does the body begin with a loop "solange ... tue"?
            whileCondition = this.#try(() => {
                this.#next();
                const condition = this.#parseTerm();
                return this.#comes("tue") ? undefined : condition;
            });
            if (!whileCondition) {
                hasHeader = !this.#isWhileLoopAhead();
                if (hasHeader) {
                    this.#next();
                    whileCondition = this.#parseTerm();     // reports the error
                }
            }
        } else {
            count = this.#try(() => {
                const term = this.#parseTerm();
                return this.#skipIf("mal") ? term : undefined;
            });
            hasHeader = !!count;
            // "wiederhole 10" + end of line: mal is missing
            if (!count && this.#comes("integer", "(", "mal", "-")) {
                hasHeader = true;
                count = this.#parseTerm();
                this.#expect("mal");
            }
        }

        const headerRange = this.#rangeFrom(start);
        const body = this.#parseBlock("*wiederhole", start, "wiederhole");
        const isClosed = this.#lastToken.type == "*wiederhole";
        const footerStart = this.#footerRange("*wiederhole", headerRange);
        let endCondition: ASTTerm | undefined;
        let isUntil = false;

        if (isClosed) {
            if (this.#comes("bis")) {
                if (hasHeader) this.#error(ECM.repeatWithTwoConditions());
                this.#next();
                endCondition = this.#parseTerm();
                isUntil = true;
            } else if (!hasHeader && this.#comes("solange") && !this.#isWhileLoopAhead()) {
                this.#next();
                endCondition = this.#parseTerm();
            } else if (!hasHeader) {
                this.#positionOfLastError = -1;
                this.#error(ECM.repeatWithoutCondition(), start);
                this.#positionOfLastError = -1;
            }
        }

        return {
            kind: "loop", range: this.#rangeFrom(start), isEndless, headerRange,
            footerRange: isClosed ? this.#rangeFrom(footerStart) : headerRange,
            body, count, whileCondition, endCondition, isUntil
        };
    }

    /** solange ... tue */
    #isWhileLoopAhead(): boolean {
        const position = this.#position;
        const isWhileLoop = !!this.#try(() => {
            this.#next();
            this.#parseTerm();
            return this.#comes("tue") ? true : undefined;
        });
        this.#position = position;
        return isWhileLoop;
    }

    #parseWith(): ASTStatement {
        const start = this.#next().range;
        const object = this.#parsePlace();
        const headerRange = this.#rangeFrom(start);
        const body = this.#parseBlock("*für", start, "für");
        return { kind: "with", range: this.#rangeFrom(start), headerRange, object, body };
    }

    #parseReturn(): ASTStatement {
        const start = this.#next().range;
        // return without value: the next line may begin with a term, so only the same line counts
        const hasValue = !this.#token.isFirstOfLine && !this.#comes("eof", ";", "methode", ...blockEnds);
        const value = hasValue ? this.#parseTerm() : undefined;
        return { kind: "return", range: this.#rangeFrom(start), value };
    }

    // ----------------- terms --------------------------------------------------------------

    /**
     * @param leftmost operand which has been parsed before
     */
    #parseTerm(leftmost?: ASTTerm): ASTTerm {
        return this.#parseBinary(["oder"], left =>
            this.#parseBinary(["und"], left => this.#parseNot(left), left), leftmost);
    }

    #parseNot(leftmost?: ASTTerm): ASTTerm {
        if (!leftmost && this.#comes("nicht")) {
            const start = this.#next().range;
            const operand = this.#parseNot();
            return { kind: "unary", operator: "nicht", operand, range: this.#rangeFrom(start) };
        }
        return this.#parseComparison(leftmost);
    }

    #parseComparison(leftmost?: ASTTerm): ASTTerm {
        const left = this.#parseSum(leftmost);
        if (this.#comes(":=") && !this.isConsole) {
            this.#error(ECM.assignmentInsteadOfEquals());
        } else if (!this.#comes(...comparisonOperators)) {
            return left;
        }
        const operator = this.#next();
        const right = this.#parseSum();
        return {
            kind: "binary", operator: operator.type == ":=" ? "=" : <BinaryOperator>operator.type, operatorRange: operator.range,
            left, right, range: this.#rangeFrom(left.range)
        };
    }

    #parseSum(leftmost?: ASTTerm): ASTTerm {
        return this.#parseBinary(["+", "-"], left => this.#parseBinary(["*", "/"], left => left ?? this.#parseUnary(), left), leftmost);
    }

    /** operand { operator operand }, from left to right */
    #parseBinary(operators: EosTokenType[], parseOperand: (leftmost?: ASTTerm) => ASTTerm, leftmost?: ASTTerm): ASTTerm {
        let left = parseOperand(leftmost);
        while (this.#comes(...operators)) {
            const operator = this.#next();
            const right = parseOperand();
            left = {
                kind: "binary", operator: <BinaryOperator>operator.type, operatorRange: operator.range, left, right,
                range: this.#rangeFrom(left.range)
            };
        }
        return left;
    }

    #parseUnary(): ASTTerm {
        if (this.#comes("-", "+")) {
            const operator = this.#next();
            const operand = this.#parseUnary();
            if (operator.type == "+") return operand;
            const range = this.#rangeFrom(operator.range);
            if (operand.kind == "literal" && typeof operand.value == "number") return { ...operand, value: -operand.value, range };
            return { kind: "unary", operator: "-", operand, range };
        }
        if (this.#comes("nicht")) return this.#parseNot();
        return this.#parseAtom();
    }

    #parseAtom(): ASTTerm {
        const token = this.#token;
        const range = token.range;
        switch (token.type) {
            case "integer":
                this.#next();
                return { kind: "literal", literalType: "Integer", value: token.value!, range };
            case "real":
                this.#next();
                return { kind: "literal", literalType: "Real", value: token.value!, range };
            case "string":
                this.#next();
                return { kind: "literal", literalType: "String", value: token.text, range };
            case "wahr": case "falsch":
                this.#next();
                return { kind: "literal", literalType: "Boolean", value: token.type == "wahr", range };
            case "(": {
                this.#next();
                const term = this.#parseTerm();
                this.#expect(")");
                return this.#parseMembers({ ...term, range: this.#rangeFrom(range) });
            }
            case "identifier":
                return this.#parsePlace();
            default:
                this.#error(ECM.termExpected(this.#describe(token)));
                return { kind: "error", range };
        }
    }

    /** name { . name } with calls */
    #parsePlace(): ASTTerm {
        if (!this.#comes("identifier")) {
            this.#error(ECM.termExpected(this.#describe(this.#token)));
            return { kind: "error", range: this.#token.range };
        }
        const { text: name, range } = this.#next();
        const term: ASTTerm = this.#comes("(") ? this.#parseCall(undefined, { name, range }) : { kind: "identifier", name, range };
        return this.#parseMembers(term);
    }

    #parseMembers(term: ASTTerm): ASTTerm {
        while (this.#skipIf(".")) {
            const pointRange = this.#lastToken.range;
            // an unfinished "k." mustn't swallow the first word of the next line
            if (!this.#comes("identifier") || this.#token.isFirstOfLine && [":", ",", ":=", "."].includes(this.#peek().type)) {
                this.#error(ECM.expected(lm({ "de": "der Name eines Attributs oder einer Methode", "en": "the name of an attribute or a method" }), this.#describe(this.#token)));
                return { kind: "member", object: term, member: { name: "", range: pointRange }, range: this.#rangeFrom(term.range) };
            }
            const { text: name, range } = this.#next();
            term = this.#comes("(") ? this.#parseCall(term, { name, range })
                : { kind: "member", object: term, member: { name, range }, range: this.#rangeFrom(term.range) };
        }
        return term;
    }

    #parseCall(object: ASTTerm | undefined, method: ASTName): ASTCall {
        const bracket = this.#next().range;
        const args: ASTTerm[] = [];
        const commaRanges: IRange[] = [];
        if (!this.#comes(")")) {
            args.push(this.#parseTerm());
            while (this.#comes(",", ";")) {
                if (this.#comes(";")) this.#error(ECM.expected(",", ";"));
                commaRanges.push(this.#next().range);
                args.push(this.#parseTerm());
            }
        }
        this.#expect(")");
        return {
            kind: "call", object, method, args, commaRanges,
            argumentsRange: this.#rangeFrom(bracket), range: this.#rangeFrom(object?.range ?? method.range)
        };
    }
}
