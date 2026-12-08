/**
 * Finds the definitions the test finder (PythonTestFinder) needs in python source code without executing it:
 * functions and classes at module level, the bases, methods and nested classes of classes, and the aliases of imports.
 *
 * Importing the files (as pytest does) would execute their top level code (input(), game loops, ...) and needs the
 * python engine, which may be busy with a program. This scanner works on the logical lines of PythonTokenizer instead.
 * It needn't be exact: pytest finds the tests itself when they run (ide_pytest.py reports tests it
 * doesn't find).
 *
 * Definitions inside functions and inside "if __name__ == '__main__':" at module level are ignored: pytest doesn't
 * see them.
 */

import { dottedName, parseImport, resolveAlias, skipBrackets, tokenizePython, type Token } from "../PythonTokenizer";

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

    for (const logicalLine of tokenizePython(text)) {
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

