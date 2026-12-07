/**
 * Finds the definitions the test finder (PythonTestFinder) needs in python source code without executing it:
 * functions and classes at module level, the bases, methods and nested classes of classes, and the aliases of imports.
 *
 * Importing the files (as pytest does) would execute their top level code (input(), game loops, ...) and needs the
 * python engine, which may be busy with a program. This scanner is a small tokenizer instead: it knows python's
 * strings (also f-strings and t-strings with nested replacement fields), comments, brackets, line continuations and
 * indentation. It needn't be exact: pytest finds the tests itself when they run (ide_pytest.py reports tests it
 * doesn't find).
 *
 * Definitions inside functions and inside "if __name__ == '__main__':" at module level are ignored: pytest doesn't
 * see them.
 */

export type ScannedFunction = {
    name: string,
    /** position of the name (1-based, column in UTF-16 code units as in monaco) */
    line: number,
    column: number
};

export type ScannedClass = ScannedFunction & {
    /**
     * dotted names of the base classes, the first part replaced by the imported name if it is an alias:
     * "import unittest as ut" turns "ut.TestCase" into "unittest.TestCase", "from unittest import TestCase" turns
     * "TestCase" into "unittest.TestCase". Bases that aren't names (calls, keyword arguments) are left out.
     */
    bases: string[],
    /** functions defined in the class body, in source order */
    methods: ScannedFunction[],
    classes: ScannedClass[],
    /** defines __init__ or __new__: pytest doesn't collect such a test class */
    hasConstructor: boolean,
    /** __test__ = False: pytest doesn't collect the class */
    testDisabled: boolean
};

export type ScannedModule = {
    functions: ScannedFunction[],
    classes: ScannedClass[]
};

type Token = {
    kind: "name" | "string" | "number" | "op",
    /** strings: the whole literal including prefix and quotes */
    text: string,
    line: number,
    column: number
};

type LogicalLine = {
    indent: number,
    tokens: Token[]
};

const NAME = /[\p{L}\p{Nl}_][\p{L}\p{Nl}\p{Mn}\p{Mc}\p{Nd}\p{Pc}]*/uy;
const NUMBER = /\.?[0-9][0-9a-zA-Z_.]*/y;
const DEFINITION = /(?:async[ \t]+)?(?:def|class)[ \t]/y;
const STRING_PREFIXES = new Set(["r", "u", "b", "f", "t", "br", "rb", "fr", "rf", "tr", "rt"]);

/**
 * Splits python source code into logical lines (as python's tokenizer does: lines joined by brackets or backslashes,
 * without blank lines and comments).
 */
class Tokenizer {

    #text: string;
    #pos: number = 0;
    #line: number = 1;
    #lineStart: number = 0;
    #depth: number = 0;

    constructor(text: string) {
        this.#text = text;
    }

    tokenize(): LogicalLine[] {
        const text = this.#text;
        const lines: LogicalLine[] = [];
        let tokens: Token[] = [];
        let indent = 0;
        let atLineStart = true;

        const endLogicalLine = () => {
            if (tokens.length > 0) lines.push({ indent: indent, tokens: tokens });
            tokens = [];
        }

        while (this.#pos < text.length) {
            if (atLineStart) {
                indent = this.#skipIndentation();
                atLineStart = false;
                continue;
            }

            const c = text[this.#pos];
            if (c == "\n" || c == "\r") {
                this.#skipNewline();
                // code being typed ("def test_a(" without ")"): a definition which isn't indented more than the
                // logical line ends the brackets, otherwise the rest of the file would be one logical line
                if (this.#depth > 0 && this.#nextLineStartsDefinition(indent)) this.#depth = 0;
                if (this.#depth == 0) {
                    endLogicalLine();
                    atLineStart = true;
                }
                continue;
            }
            if (c == " " || c == "\t" || c == "\f") {
                this.#pos++;
                continue;
            }
            if (c == "#") {
                this.#skipToEndOfLine();
                continue;
            }
            if (c == "\\" && (text[this.#pos + 1] == "\n" || text[this.#pos + 1] == "\r")) {
                // explicit line joining
                this.#pos++;
                this.#skipNewline();
                continue;
            }

            const line = this.#line;
            const column = this.#pos - this.#lineStart + 1;
            const start = this.#pos;

            if (c == "'" || c == '"') {
                this.#skipString("");
                tokens.push({ kind: "string", text: text.substring(start, this.#pos), line: line, column: column });
                continue;
            }

            NAME.lastIndex = this.#pos;
            const name = NAME.exec(text);
            if (name) {
                this.#pos += name[0].length;
                const quote = text[this.#pos];
                if ((quote == "'" || quote == '"') && STRING_PREFIXES.has(name[0].toLowerCase())) {
                    this.#skipString(name[0].toLowerCase());
                    tokens.push({ kind: "string", text: text.substring(start, this.#pos), line: line, column: column });
                } else {
                    tokens.push({ kind: "name", text: name[0], line: line, column: column });
                }
                continue;
            }

            NUMBER.lastIndex = this.#pos;
            const number = NUMBER.exec(text);
            if (number) {
                this.#pos += number[0].length;
                tokens.push({ kind: "number", text: number[0], line: line, column: column });
                continue;
            }

            if (c == "(" || c == "[" || c == "{") this.#depth++;
            if ((c == ")" || c == "]" || c == "}") && this.#depth > 0) this.#depth--;
            this.#pos++;
            tokens.push({ kind: "op", text: c, line: line, column: column });
        }

        endLogicalLine();
        return lines;
    }

    /**
     * @returns indentation of the line (tabs to the next multiple of 8, as python does)
     */
    #skipIndentation(): number {
        const text = this.#text;
        let column = 0;
        while (this.#pos < text.length) {
            const c = text[this.#pos];
            if (c == " ") column++;
            else if (c == "\t") column = (Math.floor(column / 8) + 1) * 8;
            else if (c == "\f") column = 0;
            else break;
            this.#pos++;
        }
        return column;
    }

    /**
     * @returns true if the line starting at the current position is "def ...", "async def ..." or "class ..." with an
     * indentation of at most maxIndent
     */
    #nextLineStartsDefinition(maxIndent: number): boolean {
        const start = this.#pos;
        const indent = this.#skipIndentation();
        DEFINITION.lastIndex = this.#pos;
        const result = indent <= maxIndent && DEFINITION.test(this.#text);
        this.#pos = start;
        return result;
    }

    #skipNewline() {
        if (this.#text[this.#pos] == "\r" && this.#text[this.#pos + 1] == "\n") this.#pos++;
        this.#pos++;
        this.#line++;
        this.#lineStart = this.#pos;
    }

    #skipToEndOfLine() {
        const text = this.#text;
        while (this.#pos < text.length && text[this.#pos] != "\n" && text[this.#pos] != "\r") this.#pos++;
    }

    #isNewline(c: string): boolean {
        return c == "\n" || c == "\r";
    }

    /**
     * Skips a string literal starting at the quote (its prefix has been read already).
     * An unterminated single-quoted string ends at the end of the line.
     */
    #skipString(prefix: string) {
        const text = this.#text;
        const quote = text[this.#pos];
        const tripleQuote = quote.repeat(3);
        const triple = text.startsWith(tripleQuote, this.#pos);
        const formatted = prefix.includes("f") || prefix.includes("t");
        this.#pos += triple ? 3 : 1;

        while (this.#pos < text.length) {
            const c = text[this.#pos];
            if (c == "\\") {
                // also in raw strings a backslash keeps the next character from ending the string
                this.#pos++;
                if (this.#pos < text.length && this.#isNewline(text[this.#pos])) {
                    this.#skipNewline();
                } else {
                    this.#pos++;
                }
                continue;
            }
            if (c == quote) {
                if (!triple) {
                    this.#pos++;
                    return;
                }
                if (text.startsWith(tripleQuote, this.#pos)) {
                    this.#pos += 3;
                    return;
                }
                this.#pos++;
                continue;
            }
            if (this.#isNewline(c)) {
                if (!triple) return;
                this.#skipNewline();
                continue;
            }
            if (formatted && c == "{") {
                if (text[this.#pos + 1] == "{") {
                    this.#pos += 2;
                    continue;
                }
                this.#pos++;
                if (!this.#skipReplacementField(triple)) return;
                continue;
            }
            this.#pos++;
        }
    }

    /**
     * Skips the replacement field of an f-string up to its closing "}" (the "{" has been read): an expression,
     * which may contain strings and brackets, then maybe a format spec, which may contain nested fields.
     * @returns false if the line ended inside a single-quoted string (malformed code)
     */
    #skipReplacementField(triple: boolean): boolean {
        const text = this.#text;
        let depth = 0;
        let inFormatSpec = false;
        while (this.#pos < text.length) {
            const c = text[this.#pos];
            if (this.#isNewline(c)) {
                if (!triple) return false;
                this.#skipNewline();
                continue;
            }
            if (inFormatSpec) {
                this.#pos++;
                if (c == "}") return true;
                if (c == "{" && !this.#skipReplacementField(triple)) return false;
                continue;
            }
            if (depth == 0 && (c == "}" || c == ":")) {
                this.#pos++;
                if (c == "}") return true;
                inFormatSpec = true;
                continue;
            }
            if (c == "(" || c == "[" || c == "{") {
                depth++;
            } else if ((c == ")" || c == "]" || c == "}") && depth > 0) {
                depth--;
            } else if (c == "'" || c == '"') {
                this.#skipString("");
                continue;
            } else {
                NAME.lastIndex = this.#pos;
                const name = NAME.exec(text);
                if (name) {
                    this.#pos += name[0].length;
                    const quote = text[this.#pos];
                    if ((quote == "'" || quote == '"') && STRING_PREFIXES.has(name[0].toLowerCase())) {
                        this.#skipString(name[0].toLowerCase());
                    }
                    continue;
                }
            }
            this.#pos++;
        }
        return true;
    }
}

type Scope = {
    indent: number,
    /** class: its body; ignored: function body or "if __name__ == '__main__':" block */
    kind: "class" | "ignored",
    cls?: ScannedClass
};

/**
 * Scans the source code of a python file (see file comment).
 */
export function scanPythonSource(text: string): ScannedModule {
    const result: ScannedModule = { functions: [], classes: [] };
    // local name -> imported dotted name (see ScannedClass.bases)
    const aliases: Map<string, string> = new Map();
    const scopes: Scope[] = [];

    for (const logicalLine of new Tokenizer(text).tokenize()) {
        const indent = logicalLine.indent;
        while (scopes.length > 0 && scopes[scopes.length - 1].indent >= indent) scopes.pop();
        const scope = scopes[scopes.length - 1];
        if (scope?.kind == "ignored") continue;

        const tokens = logicalLine.tokens;
        const first = tokens[0].text;

        const defIndex = first == "def" ? 0 : first == "async" && tokens[1]?.text == "def" ? 1 : -1;
        if (defIndex >= 0 && tokens[defIndex + 1]?.kind == "name") {
            const nameToken = tokens[defIndex + 1];
            const fn: ScannedFunction = { name: nameToken.text, line: nameToken.line, column: nameToken.column };
            if (scope?.cls) {
                scope.cls.methods.push(fn);
                if (fn.name == "__init__" || fn.name == "__new__") scope.cls.hasConstructor = true;
            } else {
                result.functions.push(fn);
            }
            scopes.push({ indent: indent, kind: "ignored" });
            continue;
        }

        if (first == "class" && tokens[1]?.kind == "name") {
            const cls: ScannedClass = {
                name: tokens[1].text, line: tokens[1].line, column: tokens[1].column,
                bases: parseBases(tokens, aliases), methods: [], classes: [], hasConstructor: false, testDisabled: false
            };
            (scope?.cls ? scope.cls.classes : result.classes).push(cls);
            scopes.push({ indent: indent, kind: "class", cls: cls });
            continue;
        }

        if (scope?.cls) {
            if (first == "__test__" && tokens[1]?.text == "=" && tokens[2]?.text == "False") scope.cls.testDisabled = true;
            continue;
        }

        // module level
        if (first == "import" || first == "from") {
            parseImport(tokens, aliases);
        } else if (first == "if" && isMainCheck(tokens)) {
            scopes.push({ indent: indent, kind: "ignored" });
        }
    }

    return result;
}

/**
 * if __name__ == "__main__":
 */
function isMainCheck(tokens: Token[]): boolean {
    return tokens.some(t => t.kind == "name" && t.text == "__name__") &&
        tokens.some(t => t.kind == "string" && /^['"]__main__['"]$/.test(t.text)) &&
        tokens.some((t, i) => t.text == "=" && tokens[i + 1]?.text == "=");
}

/**
 * Base classes of "class Name[T](Base1, module.Base2, Generic[T], metaclass=Meta):"
 */
function parseBases(tokens: Token[], aliases: Map<string, string>): string[] {
    let i = 2;
    if (tokens[i]?.text == "[") i = skipBrackets(tokens, i);
    if (tokens[i]?.text != "(") return [];
    i++;

    const bases: string[] = [];
    let argument: Token[] = [];
    let depth = 0;
    for (; i < tokens.length; i++) {
        const token = tokens[i];
        if (depth == 0 && (token.text == ")" || token.text == ",")) {
            const base = dottedName(argument);
            if (base) bases.push(resolveAlias(base, aliases));
            argument = [];
            if (token.text == ")") break;
            continue;
        }
        if (token.text == "(" || token.text == "[" || token.text == "{") depth++;
        if (token.text == ")" || token.text == "]" || token.text == "}") depth--;
        argument.push(token);
    }
    return bases;
}

/**
 * "unittest . TestCase" -> "unittest.TestCase", "Generic [ T ]" -> "Generic"; undefined for anything else (keyword
 * arguments, calls, ...)
 */
function dottedName(tokens: Token[]): string | undefined {
    if (tokens[0]?.kind != "name") return undefined;
    const parts = [tokens[0].text];
    let i = 1;
    while (tokens[i]?.text == "." && tokens[i + 1]?.kind == "name") {
        parts.push(tokens[i + 1].text);
        i += 2;
    }
    if (i < tokens.length && tokens[i].text != "[") return undefined;
    return parts.join(".");
}

function resolveAlias(name: string, aliases: Map<string, string>): string {
    const dot = name.indexOf(".");
    const head = dot < 0 ? name : name.substring(0, dot);
    const imported = aliases.get(head);
    if (imported === undefined) return name;
    return dot < 0 ? imported : imported + name.substring(dot);
}

function skipBrackets(tokens: Token[], i: number): number {
    let depth = 0;
    for (; i < tokens.length; i++) {
        const text = tokens[i].text;
        if (text == "(" || text == "[" || text == "{") depth++;
        if (text == ")" || text == "]" || text == "}") {
            depth--;
            if (depth == 0) return i + 1;
        }
    }
    return i;
}

/**
 * "import a.b as c": c -> a.b; "from x.y import A as B, C": B -> x.y.A, C -> x.y.C
 */
function parseImport(tokens: Token[], aliases: Map<string, string>) {
    if (tokens[0].text == "import") {
        for (const part of splitAtCommas(tokens.slice(1))) {
            const asIndex = part.findIndex(t => t.text == "as");
            if (asIndex < 0 || part[asIndex + 1]?.kind != "name") continue;
            const name = dottedName(part.slice(0, asIndex));
            if (name) aliases.set(part[asIndex + 1].text, name);
        }
        return;
    }

    const importIndex = tokens.findIndex(t => t.text == "import");
    if (importIndex < 0) return;
    const module = tokens.slice(1, importIndex).map(t => t.text).join("");
    for (const part of splitAtCommas(tokens.slice(importIndex + 1).filter(t => t.text != "(" && t.text != ")"))) {
        if (part[0]?.kind != "name") continue;
        const local = part[1]?.text == "as" && part[2]?.kind == "name" ? part[2].text : part[0].text;
        aliases.set(local, module + "." + part[0].text);
    }
}

function splitAtCommas(tokens: Token[]): Token[][] {
    const parts: Token[][] = [[]];
    for (const token of tokens) {
        if (token.text == ",") parts.push([]);
        else parts[parts.length - 1].push(token);
    }
    return parts;
}
