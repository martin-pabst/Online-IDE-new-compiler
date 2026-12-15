/**
 * The configuration of the visual debugger which a program builds by method chaining (see
 * documentation/claude-tasks/optimize_visual_debugger/visual_debugger_configuration_by_Method_Chaining.md), e.g.
 *
 *     VisualDebugger.setType(VisualDebugger.arrayType).setArrayExpression("numbers").addIndexExpressions("i", "j");
 *
 * (java: static methods returning null; python: VisualDebugger.set_type(...).set_array_expression(...), class methods
 * returning the class). Each call changes the configuration and hands it to the visual debugger. Methods that mark objects
 * and array elements are not part of the configuration, see VisualDebuggerMarks.ts.
 *
 * This module has no dependencies on the GUI or on LanguageManager: the python engine (web worker) uses it, too.
 */

import { BilingualText, emptyConfiguration, normalizeConfiguration, VisualDebuggerConfiguration, VISUALIZER_TYPES, VisualizerType } from "./VisualDebuggerConfiguration";
import type { VisualDebuggerMarkMethod } from "./VisualDebuggerMarks";

/**
 * Expression of the array, start object or node names whose value the program has passed (setArray, setStartObject,
 * setNodeNames): it isn't evaluated, the DataFetcher uses the value of the program instead (FetchRoot.programValue).
 */
export const PROGRAM_VALUE_EXPRESSION = "«program value»";

/**
 * keys of the datasources whose value a program may pass (see ArrayExtractor, ObjectGraphExtractor,
 * AdjacencyMatrixExtractor): the array resp. the matrix of the adjacency matrix, the start object, the node names
 */
export const ARRAY_KEY = "array";
export const START_KEY = "start";
export const NODE_NAMES_KEY = "nodeNames";

/** values of the constants VisualDebugger.arrayType, objectType and adjacencyMatrixType */
export const API_TYPE_VALUES: Record<VisualizerType, string> = { "array": "array", "objects": "objectGraph", "adjacencyMatrix": "adjacencyMatrix" };

export type VisualDebuggerApiMethod = "setType" | "setArrayExpression" | "setArray" | "addIndexExpressions" | "addIndexExpression"
    | "addTempValueExpressions" | "setStartObjectExpression" | "setStartObject" | "addReferenceExpression" | "setMaxDepth"
    | "setNodeNames";

/**
 * visualizer types a method is possible with; the first call of a run which isn't setType starts a configuration of
 * the first one. undefined: setType
 */
const TYPES_OF_METHOD: Record<VisualDebuggerApiMethod, VisualizerType[] | undefined> = {
    setType: undefined,
    setArrayExpression: ["array", "adjacencyMatrix"], setArray: ["array", "adjacencyMatrix"],
    addIndexExpressions: ["array"], addIndexExpression: ["array"], addTempValueExpressions: ["array"],
    setStartObjectExpression: ["objects"], setStartObject: ["objects"], addReferenceExpression: ["objects"], setMaxDepth: ["objects"],
    setNodeNames: ["adjacencyMatrix"]
};

/** how a language writes the names of the api */
export type VisualDebuggerApiNames = {
    method: (method: VisualDebuggerApiMethod | VisualDebuggerMarkMethod) => string;
    /** the constant VisualDebugger.arrayType, objectType resp. adjacencyMatrixType */
    typeConstant: (type: VisualizerType) => string;
};

const JAVA_TYPE_CONSTANTS: Record<VisualizerType, string> = { "array": "arrayType", "objects": "objectType", "adjacencyMatrix": "adjacencyMatrixType" };
const PYTHON_TYPE_CONSTANTS: Record<VisualizerType, string> = { "array": "ARRAY_TYPE", "objects": "OBJECT_TYPE", "adjacencyMatrix": "ADJACENCY_MATRIX_TYPE" };

export const JAVA_API_NAMES: VisualDebuggerApiNames = {
    method: method => "VisualDebugger." + method,
    typeConstant: type => "VisualDebugger." + JAVA_TYPE_CONSTANTS[type]
};

export function camelCaseToSnakeCase(name: string): string {
    return name.replace("2D", "_2d").replace(/[A-Z]/g, c => "_" + c.toLowerCase());
}

export const PYTHON_API_NAMES: VisualDebuggerApiNames = {
    method: method => "VisualDebugger." + camelCaseToSnakeCase(method),
    typeConstant: type => "VisualDebugger." + PYTHON_TYPE_CONSTANTS[type]
};

/**
 * kind "argument": an argument is invalid (java: IllegalArgumentException, python: ValueError), kind "type": the method
 * doesn't fit to the current visualizer type (java: IllegalStateException, python: ValueError)
 */
export class VisualDebuggerApiError {
    constructor(public kind: "argument" | "type", public text: BilingualText) { }
}

/**
 * State of the configuration a program builds: one per program run. The first call of a run which isn't setType
 * starts an empty configuration of the type the method needs.
 */
export class VisualDebuggerApi {

    configuration?: VisualDebuggerConfiguration;

    constructor(private names: VisualDebuggerApiNames) { }

    /**
     * Changes the configuration.
     * @returns the new configuration (normalized)
     * @throws VisualDebuggerApiError
     */
    call(method: VisualDebuggerApiMethod, args: any[]): VisualDebuggerConfiguration {
        let name = this.names.method(method);
        let types = TYPES_OF_METHOD[method];

        if (types && this.configuration && !types.includes(this.configuration.type)) {
            let needed = types.map(t => this.names.typeConstant(t));
            let current = this.names.typeConstant(this.configuration.type);
            let neededDe = needed.length == 1 ? `beim Visualisierungstyp ${needed[0]}` : `bei den Visualisierungstypen ${needed.join(" und ")}`;
            let neededEn = needed.length == 1 ? `with visualizer type ${needed[0]}` : `with visualizer types ${needed.join(" and ")}`;
            throw new VisualDebuggerApiError("type", {
                de: `${name} ist nur ${neededDe} möglich. Der aktuelle Typ ist ${current}. Ändere ihn vorher mit ${this.names.method("setType")}(${needed[0]}).`,
                en: `${name} is only possible ${neededEn}. The current type is ${current}. Change it first by calling ${this.names.method("setType")}(${needed[0]}).`
            });
        }

        /** @param position of the expression if there are several */
        let checkExpression = (value: any, position?: number): string => {
            let which = position === undefined ? { de: "Der Ausdruck", en: "The expression" }
                : { de: `Der ${position}. Ausdruck`, en: `Expression no. ${position}` };
            if (typeof value != "string") {
                throw new VisualDebuggerApiError("argument", {
                    de: `${name}: ${which.de} muss eine Zeichenkette sein, nicht ${value}.`,
                    en: `${name}: ${which.en} has to be a string, not ${value}.`
                });
            }
            if (value.trim() == "") {
                throw new VisualDebuggerApiError("argument", {
                    de: `${name}: ${which.de} ist leer.`,
                    en: `${name}: ${which.en} is empty.`
                });
            }
            return value.trim();
        };
        let expression = (index: number): string => checkExpression(args[index]);
        let expressions = (): string[] => {
            let list: any[] = Array.isArray(args[0]) ? args[0] : [];
            return list.map((value, i) => checkExpression(value, i + 1));
        };

        if (method == "setType") {
            let newType = (Object.keys(API_TYPE_VALUES) as VisualizerType[]).find(t => API_TYPE_VALUES[t] === args[0]);
            if (!newType) {
                let given = typeof args[0] == "string" ? `"${args[0]}"` : String(args[0]);
                let allowed = VISUALIZER_TYPES.map(t => `${this.names.typeConstant(t)} ("${API_TYPE_VALUES[t]}")`);
                let last = allowed.pop();
                throw new VisualDebuggerApiError("argument", {
                    de: `${name}: Unbekannter Visualisierungstyp ${given}. Erlaubt sind ${allowed.join(", ")} und ${last}.`,
                    en: `${name}: Unknown visualizer type ${given}. Allowed are ${allowed.join(", ")} and ${last}.`
                });
            }
            this.configuration = emptyConfiguration(newType);
            return normalizeConfiguration(this.configuration);
        }

        // check the arguments before the configuration changes
        let values: string[] = [];
        let dimension: 1 | 2 = 1;
        switch (method) {
            case "setArrayExpression": case "setStartObjectExpression": case "addReferenceExpression":
                values = [expression(0)];
                break;
            case "addIndexExpression":
                values = [expression(0)];
                if (args[1] !== 1 && args[1] !== 2) {
                    throw new VisualDebuggerApiError("argument", {
                        de: `${name}: Die Dimension muss 1 (erster Index, Zeile) oder 2 (zweiter Index, Spalte) sein, nicht ${args[1]}.`,
                        en: `${name}: The dimension has to be 1 (first index, row) or 2 (second index, column), not ${args[1]}.`
                    });
                }
                dimension = args[1];
                break;
            case "addIndexExpressions": case "addTempValueExpressions":
                values = expressions();
                break;
            case "setMaxDepth":
                if (typeof args[0] != "number" || !Number.isInteger(args[0]) || args[0] < 0) {
                    throw new VisualDebuggerApiError("argument", {
                        de: `${name}: Die maximale Tiefe muss eine ganze Zahl >= 0 sein, nicht ${args[0]}.`,
                        en: `${name}: The maximum depth has to be an integer >= 0, not ${args[0]}.`
                    });
                }
                break;
        }

        this.configuration ??= emptyConfiguration(types![0]);
        let c = this.configuration;
        if (c.type == "adjacencyMatrix") {
            switch (method) {
                case "setArrayExpression": c.expression = values[0]; delete c.lock; break;
                case "setArray": c.expression = PROGRAM_VALUE_EXPRESSION; delete c.lock; break;
                case "setNodeNames": c.nodeNames = { expression: PROGRAM_VALUE_EXPRESSION }; break;
            }
        } else if (c.type == "array") {
            switch (method) {
                case "setArrayExpression": c.expression = values[0]; delete c.lock; break;
                case "setArray": c.expression = PROGRAM_VALUE_EXPRESSION; delete c.lock; break;
                // the add... methods append (an expression which is there already isn't added again)
                case "addIndexExpressions":
                    values.forEach(v => { if (!c.indices.some(i => i.expression == v)) c.indices.push({ expression: v }); });
                    break;
                case "addIndexExpression": {
                    let index = c.indices.find(i => i.expression == values[0]);
                    if (index) {
                        index.dimension = dimension;
                    } else {
                        c.indices.push({ expression: values[0], dimension: dimension });
                    }
                    break;
                }
                case "addTempValueExpressions":
                    values.forEach(v => { if (!c.temporaryValues.some(t => t.expression == v)) c.temporaryValues.push({ expression: v }); });
                    break;
            }
        } else {
            switch (method) {
                case "setStartObjectExpression": c.startObject = { expression: values[0] }; break;
                case "setStartObject": c.startObject = { expression: PROGRAM_VALUE_EXPRESSION }; break;
                case "addReferenceExpression":
                    if (!c.pointers.some(p => p.expression == values[0])) c.pointers.push({ expression: values[0] });
                    break;
                case "setMaxDepth": c.maxDepth = args[0]; break;
            }
        }
        return normalizeConfiguration(c);
    }
}

// ------------------------------- source code (button "copy") ------------------------------

/** argument of a method call in the source code: a literal, or source code (the expression of the node names) */
type ApiArgument = string | number | { code: string };

/** method calls which build the configuration (calls of the api) */
function apiCalls(configuration: VisualDebuggerConfiguration): { method: VisualDebuggerApiMethod, args: ApiArgument[] }[] {
    let c = normalizeConfiguration(configuration);
    let nonEmpty = (expressions: string[]) => expressions.map(e => e.trim()).filter(e => e != "");
    let calls: { method: VisualDebuggerApiMethod, args: ApiArgument[] }[] = [];
    if (c.type == "adjacencyMatrix") {
        if (c.expression.trim() != "" && c.expression != PROGRAM_VALUE_EXPRESSION) calls.push({ method: "setArrayExpression", args: [c.expression.trim()] });
        // setNodeNames takes the names themselves: the expression becomes the argument
        let names = c.nodeNames?.expression.trim() ?? "";
        if (names != "" && names != PROGRAM_VALUE_EXPRESSION) calls.push({ method: "setNodeNames", args: [{ code: names }] });
    } else if (c.type == "array") {
        if (c.expression.trim() != "" && c.expression != PROGRAM_VALUE_EXPRESSION) calls.push({ method: "setArrayExpression", args: [c.expression.trim()] });
        let indices = c.indices.filter(i => i.expression.trim() != "");
        if (indices.some(i => i.dimension == 2)) {
            indices.forEach(i => calls.push({ method: "addIndexExpression", args: [i.expression.trim(), i.dimension ?? 1] }));
        } else if (indices.length > 0) {
            calls.push({ method: "addIndexExpressions", args: indices.map(i => i.expression.trim()) });
        }
        let temporaryValues = nonEmpty(c.temporaryValues.map(t => t.expression));
        if (temporaryValues.length > 0) calls.push({ method: "addTempValueExpressions", args: temporaryValues });
    } else {
        let start = c.startObject.expression;
        if (start.trim() != "" && start != PROGRAM_VALUE_EXPRESSION) calls.push({ method: "setStartObjectExpression", args: [start.trim()] });
        nonEmpty(c.pointers.map(p => p.expression)).forEach(p => calls.push({ method: "addReferenceExpression", args: [p] }));
        if (c.maxDepth !== undefined) calls.push({ method: "setMaxDepth", args: [c.maxDepth] });
    }
    return calls;
}

/**
 * Comments about values the program has passed (setArray, setStartObject, setNodeNames): they aren't part of the source
 * @param method how the language writes the name of the method that passes the value
 */
function programValueComments(configuration: VisualDebuggerConfiguration, method: (name: VisualDebuggerApiMethod) => string): string[] {
    let comments: string[] = [];
    switch (configuration.type) {
        case "array":
            if (configuration.expression == PROGRAM_VALUE_EXPRESSION) comments.push(`the array is a value passed by ${method("setArray")}(...)`);
            break;
        case "objects":
            if (configuration.startObject?.expression == PROGRAM_VALUE_EXPRESSION) comments.push(`the start object is a value passed by ${method("setStartObject")}(...)`);
            break;
        case "adjacencyMatrix":
            if (configuration.expression == PROGRAM_VALUE_EXPRESSION) comments.push(`the matrix is a value passed by ${method("setArray")}(...)`);
            if (configuration.nodeNames?.expression == PROGRAM_VALUE_EXPRESSION) comments.push(`the node names are a value passed by ${method("setNodeNames")}(...)`);
            break;
    }
    return comments;
}

/** JSON string literals are java and python string literals (\uXXXX escapes included) */
function literal(value: ApiArgument): string {
    if (typeof value == "object") return value.code;
    return typeof value == "number" ? "" + value : JSON.stringify(value);
}

/**
 * Method chain which builds the configuration (java), e.g.
 *
 *     VisualDebugger.setType(VisualDebugger.arrayType)
 *         .setArrayExpression("numbers")
 *         .addIndexExpressions("i", "j");
 */
export function configurationToJava(configuration: VisualDebuggerConfiguration): string {
    let lines: string[] = programValueComments(configuration, method => "VisualDebugger." + method).map(comment => "// " + comment);
    lines.push(`VisualDebugger.setType(${JAVA_API_NAMES.typeConstant(configuration.type)})`);
    for (let call of apiCalls(configuration)) {
        lines.push(`    .${call.method}(${call.args.map(literal).join(", ")})`);
    }
    return lines.join("\n") + ";";
}

/**
 * Method chain which builds the configuration (python), in parentheses if it has more than one line
 */
export function configurationToPython(configuration: VisualDebuggerConfiguration): string {
    let lines: string[] = programValueComments(configuration, method => "VisualDebugger." + camelCaseToSnakeCase(method)).map(comment => "# " + comment);
    let calls = apiCalls(configuration);
    let first = `VisualDebugger.set_type(${PYTHON_API_NAMES.typeConstant(configuration.type)})`;
    if (calls.length == 0) {
        lines.push(first);
    } else {
        lines.push("(" + first);
        calls.forEach((call, i) => lines.push(`    .${camelCaseToSnakeCase(call.method)}(${call.args.map(literal).join(", ")})`
            + (i == calls.length - 1 ? ")" : "")));
    }
    return lines.join("\n");
}
