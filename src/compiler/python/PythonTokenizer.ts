/**
 * A small tokenizer for python source code, shared by the static analyses which needn't run python (PythonTestScanner:
 * tests for the test runner, PythonClassScanner: classes for the class diagram). It knows python's strings (also
 * f-strings and t-strings with nested replacement fields), comments, brackets, line continuations and indentation
 * and splits the code into logical lines. Operators are single characters ("==" is "=", "=").
 */

export type Token = {
    kind: "name" | "string" | "number" | "op",
    /** strings: the whole literal including prefix and quotes */
    text: string,
    line: number,
    column: number,
    /** offsets in the source code: text.substring(start, end) is the token */
    start: number,
    end: number
};

export type LogicalLine = {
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
                tokens.push({ kind: "string", text: text.substring(start, this.#pos), line: line, column: column, start: start, end: this.#pos });
                continue;
            }

            NAME.lastIndex = this.#pos;
            const name = NAME.exec(text);
            if (name) {
                this.#pos += name[0].length;
                const quote = text[this.#pos];
                if ((quote == "'" || quote == '"') && STRING_PREFIXES.has(name[0].toLowerCase())) {
                    this.#skipString(name[0].toLowerCase());
                    tokens.push({ kind: "string", text: text.substring(start, this.#pos), line: line, column: column, start: start, end: this.#pos });
                } else {
                    tokens.push({ kind: "name", text: name[0], line: line, column: column, start: start, end: this.#pos });
                }
                continue;
            }

            NUMBER.lastIndex = this.#pos;
            const number = NUMBER.exec(text);
            if (number) {
                this.#pos += number[0].length;
                tokens.push({ kind: "number", text: number[0], line: line, column: column, start: start, end: this.#pos });
                continue;
            }

            if (c == "(" || c == "[" || c == "{") this.#depth++;
            if ((c == ")" || c == "]" || c == "}") && this.#depth > 0) this.#depth--;
            this.#pos++;
            tokens.push({ kind: "op", text: c, line: line, column: column, start: start, end: this.#pos });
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
/**
 * Splits python source code into logical lines (see Tokenizer)
 */
export function tokenizePython(text: string): LogicalLine[] {
    return new Tokenizer(text).tokenize();
}

/**
 * "unittest . TestCase" -> "unittest.TestCase", "Generic [ T ]" -> "Generic"; undefined for anything else (keyword
 * arguments, calls, ...)
 */
export function dottedName(tokens: Token[]): string | undefined {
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

export function resolveAlias(name: string, aliases: Map<string, string>): string {
    const dot = name.indexOf(".");
    const head = dot < 0 ? name : name.substring(0, dot);
    const imported = aliases.get(head);
    if (imported === undefined) return name;
    return dot < 0 ? imported : imported + name.substring(dot);
}

export function skipBrackets(tokens: Token[], i: number): number {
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
 * "import a.b as c": c -> a.b; "from x.y import A as B, C": B -> x.y.A, C -> x.y.C;
 * "from x.y import *": x.y is added to starImports
 */
export function parseImport(tokens: Token[], aliases: Map<string, string>, starImports?: string[]) {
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
    if (tokens[importIndex + 1]?.text == "*") {
        starImports?.push(module);
        return;
    }
    for (const part of splitAtCommas(tokens.slice(importIndex + 1).filter(t => t.text != "(" && t.text != ")"))) {
        if (part[0]?.kind != "name") continue;
        const local = part[1]?.text == "as" && part[2]?.kind == "name" ? part[2].text : part[0].text;
        aliases.set(local, module + "." + part[0].text);
    }
}

export function splitAtCommas(tokens: Token[]): Token[][] {
    const parts: Token[][] = [[]];
    for (const token of tokens) {
        if (token.text == ",") parts.push([]);
        else parts[parts.length - 1].push(token);
    }
    return parts;
}
