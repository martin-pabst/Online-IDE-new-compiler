import { scanPythonClasses, type PyClass, type PyMethod } from "../../compiler/python/classdiagram/PythonClassScanner";
import type { OutlineNode, OutlineOptions, OutlineRange } from "./OutlineNode";

/**
 * Outline of python source code: classes (Enum subclasses as enums, Protocol subclasses as interfaces) with their
 * methods, attributes and inner classes, and the functions at module level. Built with the static scanner of the
 * class diagram (PythonClassScanner), which doesn't need the python engine.
 */
export function buildPythonOutline(sourceCode: string, options: OutlineOptions = {}): OutlineNode[] {
    let result: OutlineNode[] = [];
    let isShown = (name: string) => !options.onlyPublic || !name.startsWith("_") || name == "__init__";

    for (let cls of scanPythonClasses(sourceCode).classes) {
        if (isShown(cls.name)) result.push(classNode(cls, isShown));
    }

    for (let fn of moduleFunctions(sourceCode)) {
        if (isShown(fn.name)) result.push(fn);
    }

    result.sort((a, b) => a.range.startLineNumber - b.range.startLineNumber);
    return result;
}

function range(line: number, column: number, endColumn: number): OutlineRange {
    return { startLineNumber: line, startColumn: column, endLineNumber: line, endColumn };
}

function classNode(cls: PyClass, isShown: (name: string) => boolean): OutlineNode {
    let bases = cls.bases.map(b => b.substring(b.lastIndexOf(".") + 1));
    let kind: OutlineNode["kind"] = bases.includes("Enum") || bases.includes("IntEnum") || bases.includes("StrEnum") || bases.includes("Flag") ? "enum"
        : bases.includes("Protocol") ? "interface" : "class";

    let children: OutlineNode[] = [];

    for (let field of cls.fields) {
        if (!isShown(field.name)) continue;
        let isConstant = kind == "enum" || field.name == field.name.toUpperCase() && /[A-Z]/.test(field.name);
        children.push({
            kind: kind == "enum" ? "enumMember" : isConstant ? "constant" : "property", name: field.name,
            range: range(field.position.line, field.position.column, field.position.endColumn),
            selectionRange: range(field.position.line, field.position.column, field.position.endColumn), children: []
        });
    }

    for (let method of cls.methods) {
        if (isShown(method.name)) children.push(methodNode(method));
    }

    for (let inner of cls.classes) {
        if (isShown(inner.name)) children.push(classNode(inner, isShown));
    }

    children.sort((a, b) => a.range.startLineNumber - b.range.startLineNumber);

    return {
        kind, name: cls.name, range: range(cls.position.line, cls.position.column, cls.position.endColumn),
        selectionRange: range(cls.position.line, cls.position.column, cls.position.endColumn), children
    };
}

function methodNode(method: PyMethod): OutlineNode {
    let p = method.position;
    return {
        kind: "method", name: method.name, detail: detailOf(method.declaration, method.name),
        range: range(p.line, p.column, p.endColumn), selectionRange: range(p.line, p.column, p.endColumn), children: []
    };
}

/** "def move(self, dx) -> None" -> "(self, dx) -> None" */
function detailOf(declaration: string, name: string): string {
    let index = declaration.indexOf(name);
    return (index >= 0 ? declaration.substring(index + name.length) : declaration).trim();
}

/** def at the beginning of a line (outside of classes), also with one-line suite: "def f(x): ..." */
function moduleFunctions(text: string): OutlineNode[] {
    let result: OutlineNode[] = [];
    let lines = text.split("\n");
    let regex = /^(async\s+)?def\s+([A-Za-z_]\w*)\s*(\(.*)$/;
    for (let i = 0; i < lines.length; i++) {
        let match = regex.exec(lines[i].replace(/\r$/, ""));
        if (!match) continue;
        let name = match[2];
        let column = lines[i].indexOf(name, match[0].length - match[3].length - name.length - 1) + 1;
        let detail = match[3].replace(/:\s*(\.\.\.)?\s*$/, "").trim();
        result.push({
            kind: "method", name, detail,
            range: range(i + 1, 1, lines[i].length + 1), selectionRange: range(i + 1, column, column + name.length), children: []
        });
    }
    return result;
}
