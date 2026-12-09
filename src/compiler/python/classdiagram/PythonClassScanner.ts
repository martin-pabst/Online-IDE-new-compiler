import { parseImport, skipBrackets, tokenizePython, type LogicalLine, type Token } from "../PythonTokenizer";

/**
 * Finds the classes of python source code for the class diagram (PythonClassDiagramProvider) without executing it:
 * classes with their bases, decorators, docstrings, methods (parameters, type hints) and attributes, and the imports
 * of the module.
 *
 * Attributes are the names assigned in the class body (x = 0, x: int = 0, x: int) and the attributes of self assigned
 * in methods (self.x = 0, self.x: int = 0, also in tuple assignments self.x, self.y = x, y). Their type is the type
 * hint or, without type hint, guessed from the first assigned value which tells it: literals (0 -> int, "" -> str,
 * [] -> list, ...), calls (Ball(1, 2) -> callee Ball) and parameters with type hint (self.name = name where
 * name: str). Values appended to an attribute (self.balls.append(Ball())) give the element type of a collection.
 *
 * Python code is dynamic, so this needn't (and can't) be exact. Classes inside functions are ignored; classes inside
 * if/try/... blocks at module level (also "if __name__ == '__main__':") are found.
 */

/** position of a name (1-based, column in UTF-16 code units as in monaco) */
export type PyPosition = {
    line: number,
    column: number,
    endColumn: number
};

export type PyParameter = {
    /** "*args" and "**kwargs" with their stars */
    name: string,
    annotation?: string
};

export type PyMethod = {
    name: string,
    position: PyPosition,
    /** all parameters including self/cls; without the markers * and / */
    parameters: PyParameter[],
    returnAnnotation?: string,
    /** dotted names of the decorators without arguments (as written, e.g. "abc.abstractmethod", "x.setter") */
    decorators: string[],
    /** e.g. "def move(self, dx: int) -> None" */
    declaration: string,
    docstring?: string
};

/**
 * Type of a value: the type itself (literals, parameters with type hint) or the callee of a call (which is a class if
 * it is one of the program's classes or library classes).
 */
export type PyValueType = { type: string } | { callee: string };

export type PyField = {
    name: string,
    /** position of the first assignment */
    position: PyPosition,
    annotation?: string,
    /** type of the first assigned value which tells it (see file comment) */
    valueType?: PyValueType,
    /** callees of values appended or added to the attribute: self.balls.append(Ball()) -> "Ball" */
    elementCallees: string[],
    /** the statement that declares the attribute, e.g. "self.x: int = 0" */
    declaration: string
};

export type PyClass = {
    name: string,
    position: PyPosition,
    /** dotted names of the bases as written (without type arguments: Generic[T] -> Generic) */
    bases: string[],
    /** dotted name of the metaclass (class A(metaclass=ABCMeta)) */
    metaclass?: string,
    /** dotted names of the decorators without arguments (@dataclass(frozen=True) -> "dataclass") */
    decorators: string[],
    /** e.g. "class Ball(Shape)" */
    declaration: string,
    docstring?: string,
    methods: PyMethod[],
    fields: PyField[],
    classes: PyClass[]
};

export type PyClassModule = {
    classes: PyClass[],
    /** local name -> imported dotted name ("import numpy as np": np -> numpy, "from ball import Ball": Ball -> ball.Ball) */
    aliases: Map<string, string>,
    /** modules imported with "from module import *" */
    starImports: string[]
};

/** keywords that may start a compound statement whose suite follows on the same line: "if x: self.a = 1" */
const COMPOUND_KEYWORDS = new Set(["if", "elif", "else", "for", "while", "with", "try", "except", "finally", "async"]);

/** first characters of operators ending with "=" (augmented assignments, comparisons, walrus) */
const OPERATORS_BEFORE_EQUALS = "=<>!+-*/%&|^@:";

const OPENING = new Set(["(", "[", "{"]);
const CLOSING = new Set([")", "]", "}"]);

/** the docstring of a tooltip is shortened to this length */
const MAX_DOCSTRING_LENGTH = 400;

/** builtin functions and the types they return */
const BUILTIN_CALL_TYPES: Record<string, string> = {
    "int": "int", "float": "float", "str": "str", "bool": "bool", "complex": "complex", "bytes": "bytes",
    "list": "list", "dict": "dict", "set": "set", "frozenset": "frozenset", "tuple": "tuple", "bytearray": "bytearray",
    "input": "str", "len": "int", "repr": "str", "chr": "str", "ord": "int", "range": "range", "sorted": "list"
};

type MethodContext = {
    cls: PyClass,
    /** name of the parameter self (cls in class methods); undefined in static methods */
    selfName?: string,
    /** parameter -> type hint */
    parameterAnnotations: Map<string, string>
};

type Scope = {
    indent: number,
    /** ignored: function at module level, class inside a method */
    kind: "class" | "method" | "ignored",
    cls?: PyClass,
    method?: MethodContext
};

/**
 * Scans the classes of a python file (see file comment).
 */
export function scanPythonClasses(text: string): PyClassModule {
    return new ClassScanner(text).scan();
}

class ClassScanner {

    #text: string;
    #lines: LogicalLine[] = [];
    #result: PyClassModule = { classes: [], aliases: new Map(), starImports: [] };
    /** fields of the classes by name (in order of their first assignment) */
    #fields: Map<PyClass, Map<string, PyField>> = new Map();
    /** callees of values appended to attributes that haven't been assigned yet (class -> attribute -> callees) */
    #pendingElementCallees: Map<PyClass, Map<string, string[]>> = new Map();

    constructor(text: string) {
        this.#text = text;
    }

    scan(): PyClassModule {
        this.#lines = tokenizePython(this.#text);
        const scopes: Scope[] = [];
        let decorators: string[] = [];

        for (let i = 0; i < this.#lines.length; i++) {
            const { indent, tokens } = this.#lines[i];
            while (scopes.length > 0 && scopes[scopes.length - 1].indent >= indent) scopes.pop();
            const scope = scopes[scopes.length - 1];
            if (scope?.kind == "ignored") continue;

            if (tokens[0].text == "@" && tokens[0].kind == "op") {
                const decorator = leadingDottedName(tokens, 1);
                if (decorator) decorators.push(decorator.name);
                continue;
            }
            const lineDecorators = decorators;
            decorators = [];

            const first = tokens[0].text;
            const defIndex = first == "def" ? 0 : first == "async" && tokens[1]?.text == "def" ? 1 : -1;
            const isDef = defIndex >= 0 && tokens[defIndex + 1]?.kind == "name";
            const isClass = first == "class" && tokens[1]?.kind == "name";

            if (scope?.kind == "method") {
                // nested functions belong to the method (they may assign attributes of self), nested classes don't
                if (isClass) {
                    scopes.push({ indent: indent, kind: "ignored" });
                } else if (!isDef) {
                    this.#scanMethodLine(tokens, scope.method!);
                }
                continue;
            }

            if (isDef) {
                if (scope?.kind == "class") {
                    const method = this.#parseMethod(tokens, defIndex, lineDecorators, i);
                    scope.cls!.methods.push(method);
                    scopes.push({ indent: indent, kind: "method", method: this.#methodContext(scope.cls!, method) });
                } else {
                    scopes.push({ indent: indent, kind: "ignored" });
                }
                continue;
            }

            if (isClass) {
                const cls = this.#parseClass(tokens, lineDecorators, i);
                (scope?.cls ? scope.cls.classes : this.#result.classes).push(cls);
                this.#fields.set(cls, new Map());
                scopes.push({ indent: indent, kind: "class", cls: cls });
                continue;
            }

            if (scope?.kind == "class") {
                this.#scanClassBodyLine(tokens, scope.cls!);
                continue;
            }

            // module level (also inside if/try/... blocks)
            if (first == "import" || first == "from") {
                parseImport(tokens, this.#result.aliases, this.#result.starImports);
            }
        }

        for (const [cls, fields] of this.#fields) {
            cls.fields = Array.from(fields.values());
        }

        return this.#result;
    }

    // ----------------------------- classes and methods -----------------------------

    /**
     * class Name[T](Base1, module.Base2, Generic[T], metaclass=Meta):
     */
    #parseClass(tokens: Token[], decorators: string[], lineIndex: number): PyClass {
        const bases: string[] = [];
        let metaclass: string | undefined;

        let i = 2;
        if (tokens[i]?.text == "[") i = skipBrackets(tokens, i);
        if (tokens[i]?.text == "(") {
            const end = skipBrackets(tokens, i);
            for (const argument of splitTopLevel(tokens.slice(i + 1, end - 1), ",")) {
                if (argument[0]?.kind == "name" && argument[1]?.text == "=" && argument[0].text == "metaclass") {
                    metaclass = leadingDottedName(argument, 2)?.name;
                    continue;
                }
                const base = leadingDottedName(argument, 0);
                // a base must be a (subscripted) name: no keyword arguments, calls or *args
                if (base && (base.end == argument.length || argument[base.end].text == "[")) bases.push(base.name);
            }
        }

        return {
            name: tokens[1].text,
            position: position(tokens[1]),
            bases: bases,
            metaclass: metaclass,
            decorators: decorators,
            declaration: this.#tokensText(tokens.slice(0, headerEnd(tokens, i))),
            docstring: this.#docstringAfter(lineIndex),
            methods: [],
            fields: [],
            classes: []
        };
    }

    /**
     * [async] def name[T](parameters) -> annotation:
     */
    #parseMethod(tokens: Token[], defIndex: number, decorators: string[], lineIndex: number): PyMethod {
        const nameToken = tokens[defIndex + 1];
        const parameters: PyParameter[] = [];
        let returnAnnotation: string | undefined;

        let i = defIndex + 2;
        if (tokens[i]?.text == "[") i = skipBrackets(tokens, i);
        if (tokens[i]?.text == "(") {
            const end = skipBrackets(tokens, i);
            for (const part of splitTopLevel(tokens.slice(i + 1, end - 1), ",")) {
                const parameter = this.#parseParameter(part);
                if (parameter) parameters.push(parameter);
            }
            i = end;
            if (tokens[i]?.text == "-" && tokens[i + 1]?.text == ">") {
                const annotation = tokens.slice(i + 2, headerEnd(tokens, i + 2));
                if (annotation.length > 0) returnAnnotation = this.#typeText(annotation);
            }
        }

        return {
            name: nameToken.text,
            position: position(nameToken),
            parameters: parameters,
            returnAnnotation: returnAnnotation,
            decorators: decorators,
            declaration: this.#tokensText(tokens.slice(0, headerEnd(tokens, i))),
            docstring: this.#docstringAfter(lineIndex)
        };
    }

    /**
     * name, name: annotation, name: annotation = default, *args, **kwargs; undefined for the markers * and /
     */
    #parseParameter(tokens: Token[]): PyParameter | undefined {
        let stars = "";
        let i = 0;
        while (tokens[i]?.text == "*" && tokens[i].kind == "op") {
            stars += "*";
            i++;
        }
        if (tokens[i]?.kind != "name") return undefined;
        const parameter: PyParameter = { name: stars + tokens[i].text };
        if (tokens[i + 1]?.text == ":") {
            let end = tokens.findIndex((t, j) => j > i + 1 && isAssignment(tokens, j));
            if (end < 0) end = tokens.length;
            const annotation = tokens.slice(i + 2, end);
            if (annotation.length > 0) parameter.annotation = this.#typeText(annotation);
        }
        return parameter;
    }

    #methodContext(cls: PyClass, method: PyMethod): MethodContext {
        const decorators = method.decorators.map(lastPart);
        const isStatic = decorators.includes("staticmethod");
        const parameterAnnotations: Map<string, string> = new Map();
        for (const parameter of method.parameters) {
            if (parameter.annotation) parameterAnnotations.set(parameter.name, parameter.annotation);
        }
        const firstParameter = method.parameters[0]?.name;
        return {
            cls: cls,
            selfName: isStatic || firstParameter?.startsWith("*") ? undefined : firstParameter,
            parameterAnnotations: parameterAnnotations
        };
    }

    // ----------------------------- attributes -----------------------------

    /**
     * x = 0, x: int = 0, x: int, a, b = 1, 2 in the body of a class
     */
    #scanClassBodyLine(tokens: Token[], cls: PyClass) {
        for (const statement of splitTopLevel(tokens, ";")) {
            const assignment = parseAssignment(statement);
            if (!assignment) continue;
            for (const target of assignment.targets) {
                const names = splitTopLevel(stripBrackets(target), ",");
                for (let index = 0; index < names.length; index++) {
                    const name = names[index];
                    if (name.length != 1 || name[0].kind != "name" || isDunder(name[0].text)) continue;
                    const value = elementOfValue(assignment.value, index, names.length);
                    this.#addField(cls, name[0], names.length == 1 ? assignment.annotation : undefined,
                        value ? this.#valueType(value) : undefined, statement);
                }
            }
        }
    }

    /**
     * self.x = ..., self.x: int = ..., self.x, self.y = ..., self.balls.append(Ball()) in a method
     */
    #scanMethodLine(tokens: Token[], context: MethodContext) {
        const selfName = context.selfName;
        if (!selfName) return;

        for (let statement of splitTopLevel(tokens, ";")) {
            statement = skipCompoundHeaders(statement);
            if (statement.length < 3 || statement[0].text != selfName || statement[1].text != ".") continue;

            const appended = this.#appendedCallee(statement, selfName);
            if (appended) {
                const fields = this.#fields.get(context.cls)!;
                // the attribute may be assigned later in the source code: then the callee is added there
                let field = fields.get(appended.field);
                if (!field) {
                    let pending = this.#pendingElementCallees.get(context.cls);
                    if (!pending) this.#pendingElementCallees.set(context.cls, pending = new Map());
                    if (!pending.has(appended.field)) pending.set(appended.field, []);
                    pending.get(appended.field)!.push(appended.callee);
                } else if (!field.elementCallees.includes(appended.callee)) {
                    field.elementCallees.push(appended.callee);
                }
                continue;
            }

            const assignment = parseAssignment(statement);
            if (!assignment) continue;
            for (const target of assignment.targets) {
                const elements = splitTopLevel(stripBrackets(target), ",");
                for (let index = 0; index < elements.length; index++) {
                    let element = elements[index];
                    if (element[0]?.text == "*") element = element.slice(1);
                    if (element.length != 3 || element[0].text != selfName || element[1].text != "." || element[2].kind != "name") continue;
                    const value = elementOfValue(assignment.value, index, elements.length);
                    this.#addField(context.cls, element[2], elements.length == 1 ? assignment.annotation : undefined,
                        value ? this.#valueType(value, context) : undefined, statement);
                }
            }
        }
    }

    /**
     * self.balls.append(Ball(...)), self.balls.add(Ball(...))
     */
    #appendedCallee(statement: Token[], selfName: string): { field: string, callee: string } | undefined {
        if (statement[2]?.kind != "name" || statement[3]?.text != "." || !["append", "add"].includes(statement[4]?.text)) return undefined;
        if (statement[5]?.text != "(" || skipBrackets(statement, 5) != statement.length) return undefined;
        const valueType = this.#valueType(statement.slice(6, statement.length - 1));
        if (!valueType || !("callee" in valueType)) return undefined;
        return { field: statement[2].text, callee: valueType.callee };
    }

    #addField(cls: PyClass, nameToken: Token, annotation: Token[] | undefined, valueType: PyValueType | undefined, statement: Token[]) {
        const fields = this.#fields.get(cls)!;
        const annotationText = annotation && annotation.length > 0 ? this.#typeText(annotation) : undefined;
        let field = fields.get(nameToken.text);
        if (!field) {
            field = {
                name: nameToken.text, position: position(nameToken), annotation: annotationText, valueType: valueType,
                elementCallees: this.#pendingElementCallees.get(cls)?.get(nameToken.text) ?? [],
                declaration: this.#tokensText(statement)
            };
            fields.set(field.name, field);
            return;
        }
        if (!field.annotation && annotationText) {
            field.annotation = annotationText;
            field.declaration = this.#tokensText(statement);
        }
        if (!field.valueType && valueType) field.valueType = valueType;
    }

    /**
     * Type of a value (see PyValueType), undefined if it can't be told (e.g. None, other names, expressions)
     */
    #valueType(tokens: Token[], context?: MethodContext): PyValueType | undefined {
        if (tokens.length == 0) return undefined;
        const first = tokens[0];

        if (tokens.length == 1) {
            if (first.kind == "number") return { type: numberType(first.text) };
            if (first.kind == "string") return { type: stringType(first.text) };
            if (first.text == "True" || first.text == "False") return { type: "bool" };
            const annotation = context?.parameterAnnotations.get(first.text);
            return annotation ? { type: annotation } : undefined;
        }
        if ((first.text == "-" || first.text == "+") && tokens.length == 2 && tokens[1].kind == "number") {
            return { type: numberType(tokens[1].text) };
        }
        // implicit concatenation of strings
        if (tokens.every(t => t.kind == "string")) return { type: stringType(first.text) };

        if (OPENING.has(first.text) && first.kind == "op" && skipBrackets(tokens, 0) == tokens.length) {
            const inner = tokens.slice(1, tokens.length - 1);
            if (first.text == "[") return { type: "list" };
            if (first.text == "(") return inner.length == 0 || splitTopLevel(inner, ",").length > 1 ? { type: "tuple" } : this.#valueType(inner, context);
            // {} and {a: b} are dicts, {a, b} is a set
            const isDict = inner.length == 0 || indexOfTopLevel(inner, ":") >= 0 || inner[0].text == "*" && inner[1]?.text == "*";
            return { type: isDict ? "dict" : "set" };
        }

        const callee = leadingDottedName(tokens, 0);
        if (callee && tokens[callee.end]?.text == "(" && skipBrackets(tokens, callee.end) == tokens.length) {
            const builtinType = BUILTIN_CALL_TYPES[callee.name];
            return builtinType ? { type: builtinType } : { callee: callee.name };
        }
        return undefined;
    }

    // ----------------------------- texts -----------------------------

    /**
     * The tokens as in the source code, but on one line, without comments and with normalized spaces
     */
    #tokensText(tokens: Token[], tokenText: (token: Token, index: number) => string = t => t.text): string {
        let s = "";
        tokens.forEach((token, index) => {
            if (index > 0) {
                const previous = tokens[index - 1];
                const gap = previous.end < token.start;
                if (previous.text == "," || gap && !OPENING.has(previous.text) && !CLOSING.has(token.text) && token.text != ",") s += " ";
            }
            s += tokenText(token, index);
        });
        return s;
    }

    /**
     * A type hint as text; forward references ("Ball", list["Ball"]) without quotes, but not strings in Literal[...]
     */
    #typeText(tokens: Token[]): string {
        if (tokens.length == 1 && tokens[0].kind == "string") {
            return stringContent(tokens[0].text).replace(/\s+/g, " ").trim();
        }
        // names in front of the open brackets
        const brackets: string[] = [];
        return this.#tokensText(tokens, (token, index) => {
            if (OPENING.has(token.text) && token.kind == "op") brackets.push(index > 0 ? tokens[index - 1].text : "");
            if (CLOSING.has(token.text) && token.kind == "op") brackets.pop();
            if (token.kind == "string" && brackets[brackets.length - 1] != "Literal") {
                const content = stringContent(token.text);
                if (/^[\p{L}_][\p{L}\p{N}_.]*(\[.*\])?$/u.test(content)) return content;
            }
            return token.text;
        });
    }

    /**
     * Docstring of the class or function whose header is logical line lineIndex (cleaned up like inspect.cleandoc,
     * shortened to MAX_DOCSTRING_LENGTH)
     */
    #docstringAfter(lineIndex: number): string | undefined {
        const next = this.#lines[lineIndex + 1];
        if (!next || next.indent <= this.#lines[lineIndex].indent || !next.tokens.every(t => t.kind == "string")) return undefined;
        if (next.tokens.some(t => /^[a-z]*f/i.test(t.text))) return undefined;
        const lines = next.tokens.map(t => stringContent(t.text)).join("").split(/\r?\n/);
        const rest = lines.slice(1);
        const indent = Math.min(...rest.filter(l => l.trim() != "").map(l => l.length - l.trimStart().length));
        let docstring = [lines[0].trim(), ...rest.map(l => isFinite(indent) ? l.substring(indent) : l)].join("\n").trim();
        if (docstring.length > MAX_DOCSTRING_LENGTH) docstring = docstring.substring(0, MAX_DOCSTRING_LENGTH).trimEnd() + " ...";
        return docstring == "" ? undefined : docstring;
    }

}

// ----------------------------- helpers -----------------------------

type Assignment = {
    targets: Token[][],
    annotation?: Token[],
    value?: Token[]
};

/**
 * target: annotation [= value] or target1 = target2 = ... = value; undefined if the statement is no assignment
 */
function parseAssignment(statement: Token[]): Assignment | undefined {
    const assignments: number[] = [];
    let depth = 0;
    let colon = -1;
    for (let i = 0; i < statement.length; i++) {
        const token = statement[i];
        if (token.kind != "op") continue;
        if (OPENING.has(token.text)) depth++;
        else if (CLOSING.has(token.text)) depth--;
        else if (depth == 0 && token.text == ":" && colon < 0 && assignments.length == 0 && !isWalrus(statement, i)) colon = i;
        else if (depth == 0 && isAssignment(statement, i)) assignments.push(i);
    }

    if (colon > 0) {
        if (statement[0].text == "lambda") return undefined;
        const end = assignments[0] ?? statement.length;
        return {
            targets: [statement.slice(0, colon)],
            annotation: statement.slice(colon + 1, end),
            value: assignments.length > 0 ? statement.slice(assignments[0] + 1) : undefined
        };
    }
    if (assignments.length == 0) return undefined;

    const targets: Token[][] = [];
    let start = 0;
    for (const index of assignments) {
        targets.push(statement.slice(start, index));
        start = index + 1;
    }
    return { targets: targets, value: statement.slice(start) };
}

/**
 * Is tokens[i] the "=" of an assignment (not part of ==, <=, +=, :=, ...)?
 */
function isAssignment(tokens: Token[], i: number): boolean {
    const token = tokens[i];
    if (token.text != "=" || token.kind != "op") return false;
    const previous = tokens[i - 1];
    if (previous && previous.kind == "op" && previous.end == token.start && OPERATORS_BEFORE_EQUALS.includes(previous.text)) return false;
    const next = tokens[i + 1];
    if (next && next.kind == "op" && next.start == token.end && next.text == "=") return false;
    return true;
}

function isWalrus(tokens: Token[], i: number): boolean {
    const next = tokens[i + 1];
    return next?.text == "=" && next.start == tokens[i].end;
}

/**
 * "if x: self.a = 1" -> "self.a = 1" (also "else:", "try:", nested ones)
 */
function skipCompoundHeaders(statement: Token[]): Token[] {
    while (statement.length > 0 && COMPOUND_KEYWORDS.has(statement[0].text) && statement[0].kind == "name") {
        const colon = indexOfTopLevel(statement, ":");
        if (colon < 0) return [];
        statement = statement.slice(colon + 1);
    }
    return statement;
}

/**
 * The value assigned to element index of a target with count elements: "a, b = 1, 2" -> 1 for a; the whole value
 * if count is 1. undefined if the value isn't a tuple of count elements.
 */
function elementOfValue(value: Token[] | undefined, index: number, count: number): Token[] | undefined {
    if (!value || count == 1) return value;
    const elements = splitTopLevel(stripBrackets(value), ",");
    return elements.length == count ? elements[index] : undefined;
}

/**
 * (a, b) -> a, b; [a, b] -> a, b
 */
function stripBrackets(tokens: Token[]): Token[] {
    if (tokens.length >= 2 && (tokens[0].text == "(" || tokens[0].text == "[") && tokens[0].kind == "op" &&
        skipBrackets(tokens, 0) == tokens.length) {
        return tokens.slice(1, tokens.length - 1);
    }
    return tokens;
}

/**
 * Splits the tokens at the separator outside of brackets; a trailing separator gives no empty part.
 */
function splitTopLevel(tokens: Token[], separator: string): Token[][] {
    const parts: Token[][] = [[]];
    let depth = 0;
    for (const token of tokens) {
        if (token.kind == "op") {
            if (OPENING.has(token.text)) depth++;
            else if (CLOSING.has(token.text)) depth--;
            else if (depth == 0 && token.text == separator) {
                parts.push([]);
                continue;
            }
        }
        parts[parts.length - 1].push(token);
    }
    if (parts[parts.length - 1].length == 0) parts.pop();
    return parts;
}

function indexOfTopLevel(tokens: Token[], text: string): number {
    let depth = 0;
    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        if (token.kind != "op") continue;
        if (OPENING.has(token.text)) depth++;
        else if (CLOSING.has(token.text)) depth--;
        else if (depth == 0 && token.text == text) return i;
    }
    return -1;
}

/**
 * Index of the ":" which ends the header of a compound statement (class, def), searched from index start (after the
 * parameters: lambdas in default values contain ":"), or tokens.length
 */
function headerEnd(tokens: Token[], start: number): number {
    const index = indexOfTopLevel(tokens.slice(start), ":");
    return index < 0 ? tokens.length : start + index;
}

/**
 * "a . b . c" starting at tokens[start] -> { name: "a.b.c", end: index after c }
 */
function leadingDottedName(tokens: Token[], start: number): { name: string, end: number } | undefined {
    if (tokens[start]?.kind != "name") return undefined;
    let name = tokens[start].text;
    let i = start + 1;
    while (tokens[i]?.text == "." && tokens[i + 1]?.kind == "name") {
        name += "." + tokens[i + 1].text;
        i += 2;
    }
    return { name: name, end: i };
}

function position(token: Token): PyPosition {
    return { line: token.line, column: token.column, endColumn: token.column + token.text.length };
}

export function lastPart(dottedName: string): string {
    return dottedName.substring(dottedName.lastIndexOf(".") + 1);
}

function isDunder(name: string): boolean {
    return name.length > 4 && name.startsWith("__") && name.endsWith("__");
}

function numberType(text: string): string {
    if (/^0[xob]/i.test(text)) return "int";
    if (/j$/i.test(text)) return "complex";
    return /[.eE]/.test(text) ? "float" : "int";
}

function stringType(text: string): string {
    const prefix = text.substring(0, text.search(/['"]/)).toLowerCase();
    return prefix.includes("b") ? "bytes" : "str";
}

/**
 * Content of a string literal (without prefix and quotes, escape sequences aren't replaced)
 */
function stringContent(text: string): string {
    const quoteIndex = text.search(/['"]/);
    if (quoteIndex < 0) return text;
    const quote = text[quoteIndex];
    const triple = text.startsWith(quote.repeat(3), quoteIndex);
    const length = triple ? 3 : 1;
    let end = text.length;
    if (text.endsWith(quote.repeat(length)) && end - length >= quoteIndex + length) end -= length;
    return text.substring(quoteIndex + length, end);
}
