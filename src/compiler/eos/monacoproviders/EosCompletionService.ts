import { BaseSymbol } from "../../common/BaseSymbolTable";
import { Range, type IRange } from "../../common/range/Range";
import { EosMethod, EosVariable, type EosSymbolTable } from "../checker/EosSymbols";
import { EosCompiler } from "../EosCompiler";
import type { EosModule } from "../EosModule";
import { libraryKey } from "../EosNames";
import { EosEditorMessages as EEM } from "../language/EosEditorMessages";
import { EosLexer } from "../lexer/EosLexer";
import type { EosToken, EosTokenType } from "../lexer/EosToken";
import { EosClasses, getAllTypes } from "../types/EosClassTable";
import { getAllConstants, getAllFunctions, getConstantsOfGroup } from "../types/EosConstants";
import { EosAttribute, EosClassType, EosConstant, EosLibraryMethod, type ConstantGroup } from "../types/EosTypes";

export type EosCompletionKind = "type" | "variable" | "attribute" | "method" | "function" | "constant" | "keyword" | "snippet";

export type EosCompletionItem = {
    label: string,
    kind: EosCompletionKind,
    /** monaco snippet */
    insertText: string,
    detail?: string,
    documentation?: string,
    sortText: string,
    /** Show the parameters after the insertion. */
    withParameters?: boolean
};

/** Stands for the word which the user is typing */
const PLACEHOLDER = "xcursorx";

/** After these tokens a new statement begins, even in the same line. */
const beforeStatement: (EosTokenType | undefined)[] = [undefined, ";", "mal", "immer", "tue", "dann", "sonst", "*wiederhole", "*solange", "*wenn", "*für", "ende"];

/**
 * Code completion without monaco
 */
export class EosCompletionService {

    #items: EosCompletionItem[] = [];

    private constructor(private module: EosModule, private position: { lineNumber: number, column: number }) {
    }

    /**
     * @param offset of the cursor
     * @param analyze parses and checks the text (which contains a placeholder at the cursor's position)
     */
    static complete(text: string, offset: number, analyze: (text: string) => EosModule | undefined = EosCompiler.analyze, isConsole: boolean = false)
        : EosCompletionItem[] {
        const wordBefore = /[\p{L}\p{N}_]*$/u.exec(text.substring(0, offset))![0];
        const wordAfter = /^[\p{L}\p{N}_]*/u.exec(text.substring(offset))![0];
        if (/^\d/.test(wordBefore)) return [];
        const wordStart = offset - wordBefore.length;

        const textBefore = text.substring(0, wordStart);
        const { tokens } = EosLexer.tokenize(textBefore + PLACEHOLDER);
        const word = tokens[tokens.length - 2];
        if (word?.type != "identifier" || word.text != PLACEHOLDER) return [];        // inside of a comment or a string
        if (textBefore.endsWith("*")) return [];         // *wiederhole

        const module = analyze(textBefore + PLACEHOLDER + text.substring(offset + wordAfter.length));
        if (!module) return [];
        const service = new EosCompletionService(module, Range.getStartPosition(word.range));
        service.#collect(tokens.slice(0, -2), word, isConsole);
        return service.#items;
    }

    #collect(tokens: EosToken[], word: EosToken, isConsole: boolean) {
        const previous = tokens[tokens.length - 1];

        if (previous?.type == ".") {
            const access = this.module.memberAccesses.find(a => this.#isWord(a.range));
            if (access?.objectType instanceof EosClassType) this.#addMembers(access.objectType, "1");
            return;
        }
        if (previous?.type == ":") {
            this.#addTypes();
            return;
        }
        // names of new methods and parameters
        if (previous?.type == "methode" || previous?.type == "var" || this.#isInParameterList(tokens)) return;

        const isStatement = (!previous || word.isFirstOfLine || beforeStatement.includes(previous.type)) && previous?.type != ":=";
        if (isStatement) this.#addStatements(isConsole);
        else this.#addExpectedConstants(tokens);

        this.#addNames(isStatement);
        if (!isStatement) this.#addKeywords(tokens);
    }

    #isWord(range: IRange): boolean {
        return range.startLineNumber == this.position.lineNumber && range.startColumn == this.position.column;
    }

    #isInParameterList(tokens: EosToken[]): boolean {
        for (let i = tokens.length - 1; i > 1; i--) {
            if (tokens[i].type == ")" || tokens[i].type == ":=") return false;
            if (tokens[i].type == "(") return tokens[i - 2].type == "methode";
        }
        return false;
    }

    // ----------------- names --------------------------------------------------------------

    /**
     * @param rank first part of the sort text
     */
    #add(symbol: BaseSymbol, kind: EosCompletionKind, rank: string, insertText: string = symbol.identifier) {
        if (symbol.identifier == PLACEHOLDER || this.#items.some(item => libraryKey(item.label) == libraryKey(symbol.identifier))) return;
        this.#items.push({
            label: symbol.identifier, kind, insertText, detail: symbol.getDeclaration(), documentation: symbol.getDocumentation(),
            sortText: rank + symbol.identifier.toLowerCase()
        });
    }

    #addCallable(method: EosMethod | EosLibraryMethod, kind: "method" | "function", rank: string) {
        const withParameters = method.parameters.length > 0;
        const count = this.#items.length;
        this.#add(method, kind, rank, method.identifier + (withParameters ? "($0)" : "()"));
        if (this.#items.length > count) this.#items[count].withParameters = withParameters;
    }

    /** Attributes first, then methods, the methods ...Setzen at the end */
    #addMembers(type: EosClassType, rank: string) {
        for (const attribute of type.getAllAttributes()) this.#add(attribute, "attribute", rank + "a");
        for (const method of type.getAllMethods()) this.#addCallable(method, "method", rank + (method.attribute ? "c" : "b"));
    }

    #addTypes() {
        for (const type of getAllTypes()) {
            if (!(type instanceof EosClassType && type.isInternal)) this.#add(type, "type", type instanceof EosClassType ? "1" : "2");
        }
    }

    #addNames(isStatement: boolean) {
        const globals = this.module.globals;
        const table = <EosSymbolTable | undefined>globals?.findSymbolTableAtPosition(this.position) ?? globals;

        for (let t = table; t; t = <EosSymbolTable | undefined>t.parent) {
            for (const variable of t.getVariables()) this.#add(variable, "variable", "2");
        }

        const withBlocks = this.module.withBlocks.filter(block => Range.containsPosition(block.range, this.position));
        for (const { type } of withBlocks.reverse()) this.#addMembers(type, "3");

        for (const method of globals?.methods.values() ?? []) {
            if (isStatement || method.returnType.kind != "void") this.#addCallable(method, "method", "4");
        }
        for (const f of getAllFunctions()) {
            if (isStatement == (f.returnType.kind == "void")) this.#addCallable(f, "function", "5");
        }
        if (!isStatement) for (const constant of getAllConstants()) this.#add(constant, "constant", "6");
    }

    // ----------------- constants which fit ------------------------------------------------

    #addExpectedConstants(tokens: EosToken[]) {
        const previous = tokens[tokens.length - 1];
        let group: ConstantGroup | undefined;

        if ([":=", "=", "<>"].includes(previous.type) && tokens.length > 1) {
            const symbol = this.module.findSymbolAtPosition(Range.getStartPosition(tokens[tokens.length - 2].range))?.symbol;
            if (symbol instanceof EosAttribute) group = symbol.constants;
            else if (symbol instanceof EosVariable && symbol.type === EosClasses.Farbe) group = "color";
        } else if (previous.type == "(" || previous.type == ",") {
            const call = findCallAtPosition(this.module, this.position);
            const target = call?.call.target;
            if (target instanceof EosLibraryMethod) group = target.parameters[call!.parameterIndex]?.constants;
            else if (target instanceof EosMethod && target.parameters[call!.parameterIndex]?.type === EosClasses.Farbe) group = "color";
        }

        if (group) for (const constant of getConstantsOfGroup(group)) this.#add(<EosConstant>constant, "constant", "0");
    }

    // ----------------- keywords, statements -----------------------------------------------

    #addKeywords(tokens: EosToken[]) {
        const add = (...keywords: string[]) => keywords.forEach(label => this.#items.push({ label, kind: "keyword", insertText: label, sortText: "7" + label }));
        add("wahr", "falsch", "nicht", "und", "oder");

        const keyword = tokens.findLast(t => ["wiederhole", "wenn", "solange", "für"].includes(t.type));
        if (keyword?.range.startLineNumber != this.position.lineNumber) return;
        if (keyword.type == "wiederhole") add("mal", "immer", "solange");
        else if (keyword.type != "für") add(keyword.type == "wenn" ? "dann" : "tue");
    }

    #addStatements(isConsole: boolean) {
        // (in this order; the first loop is the one which beginners need)
        const add = (label: string, detail: string, insertText: string) =>
            this.#items.push({ label, kind: "snippet", detail, insertText, sortText: "1" + String.fromCharCode(97 + this.#items.length) });
        const condition = "${1:" + EEM.condition() + "}";

        add("wiederhole ... mal", EEM.repeatTimes(), "wiederhole ${1:10} mal\n\t$0\n*wiederhole");
        add("wiederhole solange", EEM.repeatWhile(), `wiederhole solange ${condition}\n\t$0\n*wiederhole`);
        add("wiederhole ... bis", EEM.repeatUntil(), `wiederhole\n\t$0\n*wiederhole bis ${condition}`);
        add("wiederhole immer", EEM.repeatForever(), "wiederhole immer\n\t$0\n*wiederhole");
        add("wenn ... dann", EEM.ifThen(), `wenn ${condition} dann\n\t$0\n*wenn`);
        add("wenn ... dann ... sonst", EEM.ifThenElse(), `wenn ${condition} dann\n\t$0\nsonst\n\t\n*wenn`);
        add("für", EEM.withObject(), "für ${1:" + EEM.object() + "}\n\t$0\n*für");
        if (isConsole) return;

        const isInMethod = this.module.globals?.findSymbolTableAtPosition(this.position) != this.module.globals;
        if (isInMethod) {
            add("return", EEM.returnValue(), "return $0");
        } else {
            const header = "methode ${1:" + EEM.newMethodName() + "}($2)";
            add("methode", EEM.method(), `${header}\n\t$0\nende`);
            add("methode mit Rückgabewert", EEM.methodWithValue(), `${header}: \${3:Integer}\n\t$0\n\treturn \nende`);
        }
    }
}

/**
 * Innermost call whose arguments contain position
 */
export function findCallAtPosition(module: EosModule, position: { lineNumber: number, column: number })
    : { call: EosModule["calls"][number], parameterIndex: number } | undefined {
    let best: EosModule["calls"][number] | undefined;
    for (const call of module.calls) {
        const { argumentsRange } = call;
        // (not in front of the opening bracket)
        const isInside = Range.containsPosition(argumentsRange, position)
            && !(position.lineNumber == argumentsRange.startLineNumber && position.column == argumentsRange.startColumn);
        if (isInside && (!best || Range.containsRange(best.argumentsRange, argumentsRange))) best = call;
    }
    if (!best) return undefined;

    const parameterIndex = best.commaRanges.filter(r => r.startLineNumber < position.lineNumber
        || r.startLineNumber == position.lineNumber && r.startColumn < position.column).length;
    return { call: best, parameterIndex };
}
