import { EosLexer } from "../lexer/EosLexer";
import type { EosToken } from "../lexer/EosToken";

/** End of a loop: "*wiederhole solange a < 5" isn't the beginning of a loop "solange ... tue". */
function isCondition(tokens: EosToken[], index: number): boolean {
    if (tokens[index].type != "solange") return false;
    const previous = tokens[index - 1]?.type;
    if (previous == "wiederhole") {
        // (wiederhole + loop solange ... tue in the same line)
        return !hasTueInSameLine(tokens, index);
    }
    return previous == "*wiederhole" && !hasTueInSameLine(tokens, index);
}

function hasTueInSameLine(tokens: EosToken[], index: number): boolean {
    const line = tokens[index].range.startLineNumber;
    for (let i = index; i < tokens.length && tokens[i].range.startLineNumber == line; i++) {
        if (tokens[i].type == "tue") return true;
    }
    return false;
}

/**
 * Indents the lines of a program. Everything else stays as the user has written it, including comments which span several
 * lines.
 */
export function formatEosProgram(lines: string[], tabSize: number): string[] {
    const { tokens, commentRanges } = EosLexer.tokenize(lines.join("\n"));
    const linesInsideComments = new Set<number>();
    for (const range of commentRanges) {
        for (let line = range.startLineNumber + 1; line <= range.endLineNumber; line++) linesInsideComments.add(line);
    }

    let depth = 0;
    let index = 0;
    return lines.map((line, i) => {
        const lineNumber = i + 1;
        const tokensOfLine: number[] = [];
        while (tokens[index].type != "eof" && tokens[index].range.startLineNumber == lineNumber) tokensOfLine.push(index++);

        let depthOfLine = depth;
        for (const t of tokensOfLine) {
            const { type, isFirstOfLine } = tokens[t];
            if (type.startsWith("*") && type != "*" || type == "ende") {
                depth = Math.max(0, depth - 1);
                if (isFirstOfLine) depthOfLine = depth;
            } else if (type == "sonst") {
                if (isFirstOfLine) depthOfLine = Math.max(0, depth - 1);
            } else if (["methode", "wiederhole", "wenn", "für", "solange"].includes(type) && !isCondition(tokens, t)) {
                depth++;
            }
        }

        if (linesInsideComments.has(lineNumber)) return line;
        const text = line.trim();
        return text == "" ? "" : " ".repeat(depthOfLine * tabSize) + text;
    });
}
