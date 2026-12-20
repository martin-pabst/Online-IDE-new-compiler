/**
 * Wraps the lines of monospaced source code at spaces (never inside of a word):
 *  - text lines of javadoc comments: every wrapped line starts with the comment's " * " again (CSS can't add text to
 *    soft wrapped lines),
 *  - code lines (declarations): wrapped lines are indented by four more spaces.
 * Only words longer than a line are left to the browser, which breaks them.
 *
 * @param columns number of characters that fit into a line; 0 or less: no wrapping
 */
export function wrapJavadoc(code: string, columns: number): string {
    if (columns <= 0) return code;
    return code.split("\n").flatMap(line => wrapLine(line, columns)).join("\n");
}

function wrapLine(line: string, columns: number): string[] {
    if (line.length <= columns) return [line];
    let trimmed = line.trim();
    if (trimmed.startsWith("/*") || trimmed.startsWith("*/")) return [line];

    // " * text": indentation, star, space, text
    let match = /^(\s*\*\s)(.*)$/.exec(line);
    if (match) return wrapWords(match[2], match[1], match[1], columns);

    // code: indentation, then words; continuation lines are indented further
    let indent = /^\s*/.exec(line)![0];
    return wrapWords(trimmed, indent, indent + "    ", columns);
}

/** greedy wrapping of the words of text; the first line starts with firstPrefix, the others with nextPrefix */
function wrapWords(text: string, firstPrefix: string, nextPrefix: string, columns: number): string[] {
    let lines: string[] = [];
    let prefix = firstPrefix;
    let current = "";
    for (let word of text.split(/\s+/).filter(w => w != "")) {
        if (current != "" && prefix.length + current.length + 1 + word.length > columns) {
            lines.push(prefix + current);
            prefix = nextPrefix;
            current = word;
        } else {
            current += (current == "" ? "" : " ") + word;
        }
    }
    lines.push(prefix + current);
    return lines;
}
