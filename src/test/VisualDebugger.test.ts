/**
 * Visual debugger: configuration (validation, comparison, source code for the clipboard) and the data pipeline for java
 * programs (JavaDataFetcher -> ArrayExtractor/ObjectGraphExtractor/AdjacencyMatrixExtractor) on a paused program.
 */
import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { describe, expect, test } from "vitest";
import type { IMain } from "../compiler/common/IMain";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import { NRWModule } from "../compiler/java/runtime/modules/nrw/NRWModule";
import { NiedersachsenModule } from "../compiler/java/runtime/modules/niedersachsen/NiedersachsenModule";
import type { JavaLibraryModule } from "../compiler/java/module/libraries/JavaLibraryModule";
import type { JavaExecutable } from "../compiler/java/JavaExecutable";
import { JavaRepl } from "../compiler/java/parser/repl/JavaRepl";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";
import {
    AdjacencyMatrixConfiguration, ArrayWithIndicesConfiguration, configurationsEqual, configurationToJson, ObjectGraphWithPointersConfiguration, parseConfiguration,
    validateConfiguration, VisualDebuggerConfiguration
} from "../compiler/common/debugger/visual/VisualDebuggerConfiguration";
import {
    configurationToJava, configurationToPython, JAVA_API_NAMES, PROGRAM_VALUE_EXPRESSION, PYTHON_API_NAMES, VisualDebuggerApi,
    VisualDebuggerApiError, VisualDebuggerApiMethod
} from "../compiler/common/debugger/visual/VisualDebuggerApi";
import { JavaDataFetcher, MARKED_BORDER_COLOR } from "../compiler/java/debugger/visual/JavaDataFetcher";
import type { JavaEvaluationContext } from "../compiler/java/debugger/visual/JavaExpressionEvaluator";
import { JavaSynchronousRunner } from "../compiler/java/debugger/visual/JavaSynchronousRunner";
import { checkMarkCall, colorAt, markRange, MarkRange, VisualDebuggerMarks } from "../compiler/common/debugger/visual/VisualDebuggerMarks";
import { VDM } from "../compiler/common/debugger/visual/VisualDebuggerMessages";
import { ArrayExtractor } from "../compiler/common/debugger/visual/array/ArrayExtractor";
import { ObjectGraphExtractor } from "../compiler/common/debugger/visual/graph/ObjectGraphExtractor";
import { AdjacencyMatrixExtractor, isNoEdge, MAX_NODES, weightOf } from "../compiler/common/debugger/visual/matrix/AdjacencyMatrixExtractor";
import type { FetchResult } from "../compiler/common/debugger/visual/DataFetcher";

describe("visual debugger configuration", () => {

    test("valid configurations are normalized", () => {
        let result = parseConfiguration(`{"type": "array", "expression": "numbers", "caption": "",
            "indices": [{"expression": "i"}, {"expression": "j", "dimension": 2}]}`);
        expect(result.error).toBeUndefined();
        expect(result.configuration).toEqual({
            type: "array", expression: "numbers",
            indices: [{ expression: "i" }, { expression: "j", dimension: 2 }], temporaryValues: []
        });
    });

    test("start object and references may be given as strings (their expressions)", () => {
        let result = parseConfiguration(`{"type": "objects", "startObject": "list",
            "pointers": ["current", {"expression": "list.first"}, ""]}`);
        expect(result.error).toBeUndefined();
        expect(result.configuration).toEqual({
            type: "objects", startObject: { expression: "list" },
            pointers: [{ expression: "current" }, { expression: "list.first" }, { expression: "" }]
        });
        expect(parseConfiguration(`{"type": "objects", "pointers": [{"expression": "a", "name": "b"}]}`).error?.en).toContain(`"name"`);
        expect(parseConfiguration(`{"type": "objects", "pointers": [1]}`).error?.en).toContain("pointers[0] has to be a string (expression) or an object");
        expect(parseConfiguration(`{"type": "objects", "startObject": 3}`).error?.en).toContain("startObject");
        expect(parseConfiguration(`{"type": "objects", "startObjects": [null]}`).error?.en).toContain("startObjects[0]");
        expect(parseConfiguration(`{"type": "objects"}`).configuration).toEqual({ type: "objects", startObject: { expression: "" }, pointers: [] });
    });

    test("configurations of the former object graph: the first start object is used, colors and captions are ignored", () => {
        let result = parseConfiguration(`{"type": "objects", "defaultColor": "blue", "startObjects": ["list", {"expression": "tree", "color": "red"}],
            "pointers": [{"expression": "current", "color": "red", "caption": "name"}]}`);
        expect(result.error).toBeUndefined();
        expect(result.configuration).toEqual({ type: "objects", startObject: { expression: "list" }, pointers: [{ expression: "current" }] });
        expect(parseConfiguration(`{"type": "objects", "startObjects": [{"expression": "a", "colour": "red"}]}`).error?.en).toContain(`"colour"`);
    });

    test("lock of the array and of the start object (default: true)", () => {
        expect(parseConfiguration(`{"type": "array", "expression": "a", "lock": true}`).configuration)
            .toEqual({ type: "array", expression: "a", indices: [], temporaryValues: [] });
        expect(parseConfiguration(`{"type": "array", "expression": "a", "lock": false}`).configuration)
            .toEqual({ type: "array", expression: "a", lock: false, indices: [], temporaryValues: [] });
        expect(parseConfiguration(`{"type": "objects", "startObject": {"expression": "a", "lock": false}}`).configuration)
            .toEqual({ type: "objects", startObject: { expression: "a", lock: false }, pointers: [] });
        expect(parseConfiguration(`{"type": "array", "expression": "a", "lock": "no"}`).error?.en).toContain(`"lock"`);
        expect(parseConfiguration(`{"type": "objects", "startObject": {"expression": "a", "lock": 0}}`).error?.en).toContain(`"lock"`);
        // references can't be locked
        expect(parseConfiguration(`{"type": "objects", "pointers": [{"expression": "a", "lock": true}]}`).error?.en).toContain(`"lock"`);
    });

    test("indices and temporary values may be given as strings (their expressions)", () => {
        let result = parseConfiguration(`{"type": "array", "expression": "a", "indices": ["i", {"expression": "j", "dimension": 2}],
            "temporaryValues": ["t", {"expression": "u", "caption": "name"}]}`);
        expect(result.error).toBeUndefined();
        expect(result.configuration).toEqual({
            type: "array", expression: "a", indices: [{ expression: "i" }, { expression: "j", dimension: 2 }],
            temporaryValues: [{ expression: "t" }, { expression: "u", caption: "name" }]
        });
        expect(parseConfiguration(`{"type": "array", "expression": "a", "indices": [["i"]]}`).error?.en).toContain("indices[0] has to be a string (expression) or an object");
        expect(parseConfiguration(`{"type": "array", "expression": "a", "temporaryValues": ["t", 2]}`).error?.en).toContain("temporaryValues[1]");
    });

    test("invalid configurations give helpful messages", () => {
        expect(parseConfiguration("{").error?.en).toContain("no valid JSON");
        expect(parseConfiguration(`{"expression": "a"}`).error?.en).toContain(`"type"`);
        expect(parseConfiguration(`{"type": "tree"}`).error?.en).toContain(`"tree"`);
        expect(parseConfiguration(`{"type": "array"}`).error?.en).toContain(`"expression" is missing`);
        expect(parseConfiguration(`{"type": "array", "expression": "a", "indices": [{"expression": "i", "dimension": 3}]}`).error?.en).toContain("dimension");
        expect(parseConfiguration(`{"type": "objects", "startObject": {"expression": "a", "colour": "red"}}`).error?.en).toContain(`"colour"`);
        expect(parseConfiguration(`{"type": "objects", "captionFieldIdentifier": "a.b"}`).error?.en).toContain("field identifier");
        expect(parseConfiguration(`{"type": "objects", "maxDepth": -1}`).error?.de).toContain("maxDepth");
        expect(validateConfiguration([1, 2]).error?.en).toContain("object");
    });

    test("comparison is structural and ignores omitted optional fields", () => {
        let a: ArrayWithIndicesConfiguration = { type: "array", expression: "a", indices: [{ expression: "i", dimension: 1 }], temporaryValues: [] };
        let b: ArrayWithIndicesConfiguration = { type: "array", expression: "a", caption: "", indices: [{ expression: "i" }], temporaryValues: [] };
        expect(configurationsEqual(a, b)).toBe(true);
        let c: ObjectGraphWithPointersConfiguration = { pointers: [{ expression: "p" }], startObject: { expression: "head", lock: true }, type: "objects" };
        let d: ObjectGraphWithPointersConfiguration = { type: "objects", startObject: { expression: "head" }, pointers: [{ expression: "p" }] };
        expect(configurationsEqual(c, d)).toBe(true);
        expect(configurationsEqual(c, { ...d, maxDepth: 2 })).toBe(false);
        expect(configurationsEqual(c, { ...d, startObject: { expression: "head", lock: false } })).toBe(false);
        // configurations of the former format (stored in workspaces) are compared after conversion
        expect(configurationsEqual(<any>{ type: "objects", startObjects: [{ expression: "head" }], pointers: [{ expression: "p" }] }, d)).toBe(true);
    });

    test("JSON text of a configuration can be parsed again", () => {
        let withQuotes: ObjectGraphWithPointersConfiguration = { type: "objects", startObject: { expression: 'map.get("a")' }, pointers: [] };
        expect(parseConfiguration(configurationToJson(withQuotes)).configuration).toEqual(withQuotes);
    });
});

describe("visual debugger configuration by method chaining (VisualDebuggerApi)", () => {

    test("array: methods build the configuration", () => {
        let api = new VisualDebuggerApi(JAVA_API_NAMES);
        api.call("setType", ["array"]);
        api.call("setArrayExpression", [" numbers "]);
        api.call("addIndexExpressions", [["i", "j"]]);
        api.call("addIndexExpression", ["k", 2]);
        // an existing index gets the new dimension
        api.call("addIndexExpression", ["i", 2]);
        let configuration = api.call("addTempValueExpressions", [["t"]]);
        expect(configuration).toEqual({
            type: "array", expression: "numbers",
            indices: [{ expression: "i", dimension: 2 }, { expression: "j" }, { expression: "k", dimension: 2 }],
            temporaryValues: [{ expression: "t" }]
        });
        // addIndexExpressions and addTempValueExpressions append, expressions which are there already aren't added again
        expect(api.call("addIndexExpressions", [["m", "j"]])).toMatchObject({
            indices: [{ expression: "i", dimension: 2 }, { expression: "j" }, { expression: "k", dimension: 2 }, { expression: "m" }]
        });
        expect(api.call("addTempValueExpressions", [["t", "u"]])).toMatchObject({ temporaryValues: [{ expression: "t" }, { expression: "u" }] });
        expect(api.call("setArray", [])).toMatchObject({ expression: PROGRAM_VALUE_EXPRESSION });
        // setType starts a new configuration
        expect(api.call("setType", ["array"])).toEqual({ type: "array", expression: "", indices: [], temporaryValues: [] });
    });

    test("object graph: methods build the configuration", () => {
        let api = new VisualDebuggerApi(JAVA_API_NAMES);
        api.call("setType", ["objectGraph"]);
        api.call("setStartObjectExpression", ["list"]);
        api.call("addReferenceExpression", ["current"]);
        api.call("addReferenceExpression", ["previous"]);
        let configuration = api.call("addReferenceExpression", ["current"]);
        expect(configuration).toEqual({ type: "objects", startObject: { expression: "list" }, pointers: [{ expression: "current" }, { expression: "previous" }] });
        expect(api.call("setStartObject", [])).toMatchObject({ startObject: { expression: PROGRAM_VALUE_EXPRESSION } });
        expect(api.call("setMaxDepth", [0])).toMatchObject({ maxDepth: 0 });
        expect(api.call("setMaxDepth", [3])).toMatchObject({ maxDepth: 3 });
    });

    test("the first method of a run without setType chooses the type it needs", () => {
        let api = new VisualDebuggerApi(JAVA_API_NAMES);
        expect(api.call("addReferenceExpression", ["p"])).toEqual({ type: "objects", startObject: { expression: "" }, pointers: [{ expression: "p" }] });
    });

    test("invalid calls give helpful messages", () => {
        let error = (api: VisualDebuggerApi, method: VisualDebuggerApiMethod, args: any[]): VisualDebuggerApiError => {
            try {
                api.call(method, args);
            } catch (e) {
                expect(e).toBeInstanceOf(VisualDebuggerApiError);
                return e;
            }
            throw new Error(`${method} didn't fail`);
        };
        let api = new VisualDebuggerApi(JAVA_API_NAMES);
        api.call("setType", ["array"]);
        let typeError = error(api, "addReferenceExpression", ["p"]);
        expect(typeError.kind).toBe("type");
        expect(typeError.text.en).toContain("VisualDebugger.addReferenceExpression is only possible with visualizer type VisualDebugger.objectType");
        expect(typeError.text.en).toContain("current type is VisualDebugger.arrayType");
        expect(error(api, "setType", ["objects"]).text.en).toContain(`Unknown visualizer type "objects"`);
        expect(error(api, "setType", [null]).kind).toBe("argument");
        expect(error(api, "setArrayExpression", [" "]).text.en).toContain("The expression is empty");
        expect(error(api, "setArrayExpression", [null]).text.en).toContain("has to be a string");
        expect(error(api, "addIndexExpressions", [["i", ""]]).text.en).toContain("Expression no. 2 is empty");
        expect(error(api, "addIndexExpression", ["i", 3]).text.en).toContain("dimension has to be 1");
        expect(error(api, "setMaxDepth", [2]).kind).toBe("type");
        let graphApi = new VisualDebuggerApi(JAVA_API_NAMES);
        expect(error(graphApi, "setMaxDepth", [-1]).text.en).toContain("maximum depth has to be an integer >= 0, not -1");
        expect(error(graphApi, "setMaxDepth", [1.5]).kind).toBe("argument");
        // a failed call doesn't change the configuration
        expect(api.configuration).toEqual({ type: "array", expression: "", indices: [], temporaryValues: [] });

        let python = new VisualDebuggerApi(PYTHON_API_NAMES);
        python.call("setType", ["objectGraph"]);
        expect(error(python, "addTempValueExpressions", [["t"]]).text.en)
            .toContain("VisualDebugger.add_temp_value_expressions is only possible with visualizer type VisualDebugger.ARRAY_TYPE");
    });

    test("source code for java and python (button copy)", () => {
        let configuration: ArrayWithIndicesConfiguration = {
            type: "array", expression: "numbers", indices: [{ expression: "i" }, { expression: "j" }, { expression: "" }],
            temporaryValues: [{ expression: "t", caption: "name" }]
        };
        expect(configurationToJava(configuration)).toBe(
            'VisualDebugger.setType(VisualDebugger.arrayType)\n' +
            '    .setArrayExpression("numbers")\n' +
            '    .addIndexExpressions("i", "j")\n' +
            '    .addTempValueExpressions("t");');
        expect(configurationToPython(configuration)).toBe(
            '(VisualDebugger.set_type(VisualDebugger.ARRAY_TYPE)\n' +
            '    .set_array_expression("numbers")\n' +
            '    .add_index_expressions("i", "j")\n' +
            '    .add_temp_value_expressions("t"))');
        // second indices: one call per index, in their order
        let twoDimensional: ArrayWithIndicesConfiguration = {
            type: "array", expression: "grid", indices: [{ expression: "r" }, { expression: "c", dimension: 2 }], temporaryValues: []
        };
        expect(configurationToJava(twoDimensional)).toBe(
            'VisualDebugger.setType(VisualDebugger.arrayType)\n' +
            '    .setArrayExpression("grid")\n' +
            '    .addIndexExpression("r", 1)\n' +
            '    .addIndexExpression("c", 2);');
        let graph: ObjectGraphWithPointersConfiguration = {
            type: "objects", startObject: { expression: 'map.get("a")' }, pointers: [{ expression: "p" }, { expression: "q" }], maxDepth: 2
        };
        expect(configurationToJava(graph)).toBe(
            'VisualDebugger.setType(VisualDebugger.objectType)\n' +
            '    .setStartObjectExpression("map.get(\\"a\\")")\n' +
            '    .addReferenceExpression("p")\n' +
            '    .addReferenceExpression("q")\n' +
            '    .setMaxDepth(2);');
        expect(configurationToPython(graph)).toContain('    .set_max_depth(2))');
        expect(configurationToPython({ type: "objects", startObject: { expression: "" }, pointers: [] }))
            .toBe("VisualDebugger.set_type(VisualDebugger.OBJECT_TYPE)");
        // a value passed by the program can't be written as source code
        expect(configurationToJava({ type: "array", expression: PROGRAM_VALUE_EXPRESSION, indices: [{ expression: "i" }], temporaryValues: [] })).toBe(
            '// the array is a value passed by VisualDebugger.setArray(...)\n' +
            'VisualDebugger.setType(VisualDebugger.arrayType)\n' +
            '    .addIndexExpressions("i");');
    });

    test("the source code builds the same configuration again", () => {
        let configurations: VisualDebuggerConfiguration[] = [
            { type: "array", expression: "a", indices: [{ expression: "i" }, { expression: "j", dimension: 2 }], temporaryValues: [{ expression: "t" }] },
            { type: "objects", startObject: { expression: "head" }, pointers: [{ expression: "p" }], maxDepth: 0 }
        ];
        for (let configuration of configurations) {
            let api = new VisualDebuggerApi(JAVA_API_NAMES);
            let source = configurationToJava(configuration);
            let result: VisualDebuggerConfiguration | undefined;
            for (let match of source.matchAll(/((?:set|add)\w+)\(([^)]*)\)/g)) {
                let args = match[2].replace(/VisualDebugger\.arrayType/, '"array"').replace(/VisualDebugger\.objectType/, '"objectGraph"');
                let values = JSON.parse("[" + args + "]");
                let method = <VisualDebuggerApiMethod>match[1];
                result = api.call(method, method == "addIndexExpressions" || method == "addTempValueExpressions" ? [values] : values);
            }
            expect(configurationsEqual(result, configuration)).toBe(true);
        }
    });
});

describe("adjacency matrix: configuration and method chaining", () => {

    test("configurations are validated and normalized; node names may be given as string", () => {
        expect(validateConfiguration({ type: "adjacencyMatrix", expression: " a ", nodeNames: "cities" }).configuration)
            .toEqual({ type: "adjacencyMatrix", expression: " a ", nodeNames: { expression: "cities" } });
        expect(validateConfiguration({ type: "adjacencyMatrix", expression: "a", lock: false, nodeNames: { expression: "n", lock: false } }).configuration)
            .toEqual({ type: "adjacencyMatrix", expression: "a", lock: false, nodeNames: { expression: "n", lock: false } });
        expect(validateConfiguration({ type: "adjacencyMatrix", expression: "a", indices: [] }).error?.en).toContain('Unknown attribute "indices"');
        expect(validateConfiguration({ type: "adjacencyMatrix", expression: "a", nodeNames: { expression: "n", color: 1 } }).error?.en).toContain('"color"');
        expect(validateConfiguration({ type: "matrix", expression: "a" }).error?.en).toContain('"adjacencyMatrix"');
        // an empty line for the node names is kept, lock true is omitted
        expect(configurationsEqual({ type: "adjacencyMatrix", expression: "a", lock: true, nodeNames: { expression: "" } },
            { type: "adjacencyMatrix", expression: "a", nodeNames: { expression: "", lock: true } })).toBe(true);
        expect(configurationsEqual({ type: "adjacencyMatrix", expression: "a" }, { type: "adjacencyMatrix", expression: "a", nodeNames: { expression: "" } })).toBe(false);
    });

    test("methods build the configuration; setArrayExpression and setArray work for arrays and adjacency matrices", () => {
        let api = new VisualDebuggerApi(JAVA_API_NAMES);
        expect(api.call("setType", ["adjacencyMatrix"])).toEqual({ type: "adjacencyMatrix", expression: "" });
        expect(api.call("setArrayExpression", ["graph"])).toEqual({ type: "adjacencyMatrix", expression: "graph" });
        expect(api.call("setNodeNames", [])).toEqual({ type: "adjacencyMatrix", expression: "graph", nodeNames: { expression: PROGRAM_VALUE_EXPRESSION } });
        expect(api.call("setArray", [])).toMatchObject({ expression: PROGRAM_VALUE_EXPRESSION });
        // the first method of a run chooses the type: setArrayExpression the array, setNodeNames the adjacency matrix
        expect(new VisualDebuggerApi(JAVA_API_NAMES).call("setArrayExpression", ["a"]).type).toBe("array");
        expect(new VisualDebuggerApi(JAVA_API_NAMES).call("setNodeNames", []).type).toBe("adjacencyMatrix");
    });

    test("methods which don't fit to the type give helpful messages", () => {
        let error = (api: VisualDebuggerApi, method: VisualDebuggerApiMethod, args: any[]): VisualDebuggerApiError => {
            try {
                api.call(method, args);
            } catch (e) {
                expect(e).toBeInstanceOf(VisualDebuggerApiError);
                return e;
            }
            throw new Error(`${method} didn't fail`);
        };
        let api = new VisualDebuggerApi(JAVA_API_NAMES);
        api.call("setType", ["adjacencyMatrix"]);
        expect(error(api, "addIndexExpressions", [["i"]]).text.en).toContain("only possible with visualizer type VisualDebugger.arrayType");
        api.call("setType", ["objectGraph"]);
        let setArray = error(api, "setArrayExpression", ["a"]);
        expect(setArray.kind).toBe("type");
        expect(setArray.text.en).toContain("only possible with visualizer types VisualDebugger.arrayType and VisualDebugger.adjacencyMatrixType");
        expect(setArray.text.de).toContain("bei den Visualisierungstypen VisualDebugger.arrayType und VisualDebugger.adjacencyMatrixType");
        let python = new VisualDebuggerApi(PYTHON_API_NAMES);
        python.call("setType", ["array"]);
        expect(error(python, "setNodeNames", []).text.en)
            .toContain("VisualDebugger.set_node_names is only possible with visualizer type VisualDebugger.ADJACENCY_MATRIX_TYPE");
        expect(error(python, "setType", ["adjacency matrix"]).text.en)
            .toContain('Allowed are VisualDebugger.ARRAY_TYPE ("array"), VisualDebugger.OBJECT_TYPE ("objectGraph") and VisualDebugger.ADJACENCY_MATRIX_TYPE ("adjacencyMatrix")');
    });

    test("source code (button copy): the expression of the node names becomes the argument of setNodeNames", () => {
        let configuration: AdjacencyMatrixConfiguration = { type: "adjacencyMatrix", expression: "graph", nodeNames: { expression: "cities" } };
        expect(configurationToJava(configuration)).toBe(
            'VisualDebugger.setType(VisualDebugger.adjacencyMatrixType)\n' +
            '    .setArrayExpression("graph")\n' +
            '    .setNodeNames(cities);');
        expect(configurationToPython(configuration)).toBe(
            '(VisualDebugger.set_type(VisualDebugger.ADJACENCY_MATRIX_TYPE)\n' +
            '    .set_array_expression("graph")\n' +
            '    .set_node_names(cities))');
        expect(configurationToJava({ type: "adjacencyMatrix", expression: PROGRAM_VALUE_EXPRESSION, nodeNames: { expression: PROGRAM_VALUE_EXPRESSION } })).toBe(
            '// the matrix is a value passed by VisualDebugger.setArray(...)\n' +
            '// the node names are a value passed by VisualDebugger.setNodeNames(...)\n' +
            'VisualDebugger.setType(VisualDebugger.adjacencyMatrixType);');
        expect(configurationToPython({ type: "adjacencyMatrix", expression: "g", nodeNames: { expression: " " } })).toBe(
            '(VisualDebugger.set_type(VisualDebugger.ADJACENCY_MATRIX_TYPE)\n' +
            '    .set_array_expression("g"))');
    });

    test("weights of entries: 0, false, null, infinity, NaN, Integer.MAX_VALUE and Long.MAX_VALUE (sys.maxsize) are no edge", () => {
        let int = (value: number | string) => ({ kind: "primitive" as const, type: "int" as const, value: value, text: "" + value });
        let float = (value: number | string, text: string) => ({ kind: "primitive" as const, type: "float" as const, value: value, text: text });
        expect(weightOf(int(3))).toEqual({ weight: 3, text: "3" });
        expect(weightOf(float(-1.5, "-1.5"))).toEqual({ weight: -1.5, text: "-1.5" });
        expect(weightOf(int(0))).toBeUndefined();
        expect(weightOf(int(2147483647))).toBeUndefined();
        // python sends big ints and infinity as text
        expect(weightOf(int("9223372036854775807"))).toBeUndefined();
        expect(weightOf(float("inf", "inf"))).toBeUndefined();
        expect(weightOf(float("nan", "nan"))).toBeUndefined();
        expect(weightOf(float(-Infinity, "-Infinity"))).toBeUndefined();
        expect(weightOf({ kind: "primitive", type: "boolean", value: true, text: "true" })).toEqual({ weight: 1, text: "true" });
        expect(weightOf({ kind: "primitive", type: "boolean", value: false, text: "false" })).toBeUndefined();
        expect(weightOf({ kind: "null" })).toBeUndefined();
        expect(weightOf({ kind: "primitive", type: "string", value: "1", text: "1" })).toBe("invalid");
        expect(weightOf({ kind: "ref", id: "j1" })).toBe("invalid");
        expect(isNoEdge(2147483646)).toBe(false);
        expect(isNoEdge(Number.MAX_SAFE_INTEGER)).toBe(true);
    });
});

describe("visual debugger marks (VisualDebuggerMarks)", () => {

    test("ranges of array elements: later colors replace earlier ones, colors can be removed from a part", () => {
        let colors = (ranges: MarkRange[]) => [0, 1, 2, 3, 4, 5, 6].map(i => colorAt(ranges, i) ?? 0);
        let ranges = markRange([], 1, 5, 7);
        expect(colors(ranges)).toEqual([0, 7, 7, 7, 7, 7, 0]);
        ranges = markRange(ranges, 2, 3, 8);
        expect(colors(ranges)).toEqual([0, 7, 8, 8, 7, 7, 0]);
        expect(colors(markRange(ranges, 3, 4, undefined))).toEqual([0, 7, 8, 0, 0, 7, 0]);
        expect(colors(markRange(ranges, -10, 1, 9))).toEqual([9, 9, 8, 8, 7, 7, 0]);
        expect(colors(markRange(ranges, -2000000000, 2000000000, undefined))).toEqual([0, 0, 0, 0, 0, 0, 0]);
        // empty range, e.g. of a recursive call with left > right
        expect(markRange(ranges, 3, 2, 9)).toEqual(ranges);
    });

    test("cell marks as set by the methods ...2D, independent of the marks of rows (edges of the adjacency matrix)", () => {
        let marks = new VisualDebuggerMarks();
        marks.apply("setArrayElementsBorder2D", [0, 1, 7]);
        marks.apply("fillArrayElements2D", [1, 2, 8]);
        marks.apply("setArrayElementsBorder", [0, 2, 9]);
        marks.apply("fillArrayElements", [1, 1, 5]);
        // the array visualizer: marking the row removed the marks of its cells
        expect(marks.ofArray().borders.cells).toEqual({});
        expect(marks.ofArray().cellMarks).toEqual({ borders: { "0,1": 7 }, fills: { "1,2": 8 } });
        marks.apply("removeBorderFromArrayElements2D", [0, 1]);
        marks.apply("removeFillFromArrayElements", [0, 5]);
        expect(marks.ofArray().cellMarks).toEqual({ borders: {}, fills: { "1,2": 8 } });
        marks.clear();
        expect(marks.ofArray().cellMarks).toEqual({ borders: {}, fills: {} });
    });

    test("null and values which are no objects are ignored", () => {
        let marks = new VisualDebuggerMarks();
        for (let value of [null, undefined, 3, "text"]) {
            marks.apply("setObjectBorder", [1], value);
            marks.apply("removeObjectRibbon", ["top-left"], value);
        }
    });

    test("invalid colors and corners give helpful messages", () => {
        let error = (names: typeof JAVA_API_NAMES, method: Parameters<typeof checkMarkCall>[1], args: any[]): VisualDebuggerApiError => {
            try {
                checkMarkCall(names, method, args);
            } catch (e) {
                expect(e).toBeInstanceOf(VisualDebuggerApiError);
                expect(e.kind).toBe("argument");
                return e;
            }
            throw new Error(`${method} didn't fail`);
        };
        expect(error(JAVA_API_NAMES, "setObjectBorder", [-1]).text.en).toContain("VisualDebugger.setObjectBorder: The color has to be");
        expect(error(JAVA_API_NAMES, "fillArrayElements", [0, 1, 0x1000000]).text.en).toContain("not 16777216");
        expect(error(PYTHON_API_NAMES, "addObjectRibbon", [0, "top"]).text.en).toContain(`VisualDebugger.add_object_ribbon: Unknown corner "top"`);
        expect(error(JAVA_API_NAMES, "removeObjectRibbon", [null]).text.en).toContain("Unknown corner null");
        expect(error(PYTHON_API_NAMES, "setArrayElementsBorder2D", [0, 0, -1]).text.en).toContain("VisualDebugger.set_array_elements_border_2d: The color");
        checkMarkCall(JAVA_API_NAMES, "addObjectRibbon", [0xffffff, "bottom-right"]);
        checkMarkCall(JAVA_API_NAMES, "removeFillFromArrayElements", [-5, 100]);
    });
});

/**
 * Compiles a program, runs it until a breakpoint and fetches data like the visual debugger does
 */
class PausedProgram {

    interpreter: Interpreter;
    printManager = new StoreOutputPrintManager();
    repl!: JavaRepl;
    compiler = new JavaCompiler();
    file = new CompilerFile("Main.java");
    fetcher!: JavaDataFetcher;
    /** frame the expressions are evaluated in: 0: innermost */
    frame: number = 0;

    constructor() {
        this.interpreter = new Interpreter({ printManager: this.printManager });
    }

    async start(program: string, breakpointLine: number) {
        this.file.setText(program);
        this.compiler.setFiles([this.file]);
        const executable = <JavaExecutable>(await this.compiler.compileIfDirty());
        expect(executable.getAllErrors().filter(e => e.level == "error").map(e => e.message)).toEqual([]);

        const main = <IMain><unknown>{
            getInterpreter: () => this.interpreter,
            getRepl: () => this.repl,
            getCurrentWorkspace: () => undefined,
            getBottomDiv: () => undefined,
            // methods like VisualDebugger.setObjectBorder of the program
            getDebugger: () => ({
                updateView: () => { },
                visualDebugger: {
                    configureFromProgram: (json: string, values?: Record<string, any>) => { if (values) this.fetcher.setProgramValues(values); },
                    onDebuggerViewUpdated: () => { },
                    markFromProgram: (method: any, args: any[], object: any) => this.fetcher.mark(method, args, object)
                }
            }),
            hideDebugger: () => { },
            showDebugger: () => { }
        };
        this.interpreter.getMain = () => main;
        this.interpreter.setExecutable(executable);
        this.repl = new JavaRepl(main, this.compiler);
        this.repl.init(executable);
        this.fetcher = new JavaDataFetcher(main, () => this.context());

        const module = this.compiler.findModuleByFile(this.file)!;
        module.findStep(breakpointLine)!.setBreakpoint(breakpointLine, true);
        this.interpreter.start();
        this.interpreter.runSynchronously();
        expect(this.interpreter.state).toBe(SchedulerState.paused);
    }

    /** resumes the program until it reaches the breakpoint in this line */
    continueTo(breakpointLine: number) {
        const module = this.compiler.findModuleByFile(this.file)!;
        module.findStep(breakpointLine)!.setBreakpoint(breakpointLine, true);
        this.interpreter.start();
        this.interpreter.runSynchronously();
        expect(this.interpreter.state).toBe(SchedulerState.paused);
    }

    context(): JavaEvaluationContext {
        let thread = this.interpreter.scheduler.getCurrentThread()!;
        return { kind: "frame", thread: thread, frame: thread.frames[thread.frames.length - 1 - this.frame] };
    }

    async array(configuration: Omit<ArrayWithIndicesConfiguration, "type">) {
        let c: ArrayWithIndicesConfiguration = { type: "array", ...configuration };
        let extractor = new ArrayExtractor();
        let fetched = <FetchResult>await this.fetcher.fetch(extractor.request(c));
        return extractor.extract(c, fetched);
    }

    async matrix(configuration: Omit<AdjacencyMatrixConfiguration, "type">) {
        let c: AdjacencyMatrixConfiguration = { type: "adjacencyMatrix", ...configuration };
        let extractor = new AdjacencyMatrixExtractor();
        let fetched = <FetchResult>await this.fetcher.fetch(extractor.request(c));
        return extractor.extract(c, fetched);
    }

    async graph(configuration: Omit<ObjectGraphWithPointersConfiguration, "type">) {
        let c: ObjectGraphWithPointersConfiguration = { type: "objects", ...configuration };
        let extractor = new ObjectGraphExtractor("this");
        let fetched = <FetchResult>await this.fetcher.fetch(extractor.request(c));
        return extractor.extract(c, fetched);
    }
}

describe("visual debugger: java data", () => {

    test("one-dimensional array with indices and temporary values", async () => {
        const p = new PausedProgram();
        await p.start(`int[] numbers = {12, 8, 5, -3};
int i = 0;
int j = 2;
int t = numbers[1];
double d = 1.0;
println("end");`, 6);
        let data = await p.array({
            expression: "numbers", indices: [{ expression: "i" }, { expression: "j + 1" }, { expression: "numbers.length" }],
            temporaryValues: [{ expression: "t" }, { expression: "d" }]
        });
        expect(data.error).toBeUndefined();
        expect(data.dimensions).toBe(1);
        expect(data.rows[0].cells.map(c => c.caption)).toEqual(["12", "8", "5", "-3"]);
        expect(data.indices.map(i => i.value)).toEqual([0, 3, 4]);
        expect(data.temporaryValues.map(t => t.cell?.caption)).toEqual(["8", "1.0"]);
        // copies are recognized by value
        expect(data.temporaryValues[0].cell?.identity).toBe(data.rows[0].cells[1].identity);
        expect(data.errors).toEqual({});
    });

    test("evaluation errors", async () => {
        const p = new PausedProgram();
        await p.start(`int[] numbers = {1, 2};
String s = null;
println("end");`, 3);
        let data = await p.array({ expression: "numbers", indices: [{ expression: "unknown" }, { expression: "s" }, { expression: "numbers[5]" }], temporaryValues: [] });
        expect(data.errors["index0"]).toBeDefined();
        expect(data.indices[1].value).toBeUndefined();
        expect(data.indices[1].valueText).toBe("null");
        expect(data.errors["index2"]).toContain("IndexOutOfBounds");
        // the exception neither ends the program nor is it printed
        expect(p.printManager.output).toBe("");
        expect(p.interpreter.state).toBe(SchedulerState.paused);
        p.interpreter.start();
        p.interpreter.runSynchronously();
        expect(p.printManager.output).toBe("end\n");
    });

    test("two-dimensional jagged array and lists", async () => {
        const p = new PausedProgram();
        await p.start(`int[][] m = {{1, 2}, {3, 4, 5}, null};
ArrayList<String> names = new ArrayList<>();
names.add("Anna"); names.add("Ben");
List<List<Integer>> lists = new ArrayList<>();
lists.add(new ArrayList<>()); lists.get(0).add(7);
int k = 1; int c = 2;
println("end");`, 7);
        let data = await p.array({ expression: "m", indices: [{ expression: "k", dimension: 1 }, { expression: "c", dimension: 2 }], temporaryValues: [] });
        expect(data.dimensions).toBe(2);
        expect(data.columnCount).toBe(3);
        expect(data.rows.map(r => r.cells.map(c => c.caption))).toEqual([["1", "2"], ["3", "4", "5"], []]);
        expect(data.rows[2].isNull).toBe(true);
        expect(data.indices.map(i => [i.dimension, i.value])).toEqual([[1, 1], [2, 2]]);

        let list = await p.array({ expression: "names", indices: [], temporaryValues: [] });
        expect(list.rows[0].cells.map(c => c.caption)).toEqual(["Anna", "Ben"]);
        let nested = await p.array({ expression: "lists", indices: [], temporaryValues: [] });
        expect(nested.dimensions).toBe(2);
        expect(nested.rows[0].cells.map(c => c.caption)).toEqual(["7"]);
    });

    test("captions of objects: caption field, toString, ---", async () => {
        const p = new PausedProgram();
        await p.start(`Person[] persons = {new Person("Anna", 17), new Person("Ben", 18)};
Plain[] plains = {new Plain()};
println("end");

class Person {
    String name; int age;
    Person(String name, int age) { this.name = name; this.age = age; }
    public String toString() { return name + " (" + age + ")"; }
}
class Plain { int x = 1; }`, 3);
        let data = await p.array({ expression: "persons", indices: [], temporaryValues: [{ expression: "persons[1]", caption: "age" }] });
        expect(data.rows[0].cells.map(c => c.caption)).toEqual(["Anna (17)", "Ben (18)"]);
        expect(data.temporaryValues[0].cell?.caption).toBe("18");
        let withCaption = await p.array({ expression: "persons", caption: "name", indices: [], temporaryValues: [] });
        expect(withCaption.rows[0].cells.map(c => c.caption)).toEqual(["Anna", "Ben"]);
        let plain = await p.array({ expression: "plains", indices: [], temporaryValues: [] });
        expect(plain.rows[0].cells.map(c => c.caption)).toEqual(["---"]);
    });

    test("toString which throws an exception or doesn't end", async () => {
        const p = new PausedProgram();
        await p.start(`Object[] objects = {new Bad(), new Endless()};
println("end");

class Bad { public String toString() { return null + "" + (1 / 0); } }
class Endless { public String toString() { while (true) { } } }`, 2);
        let data = await p.array({ expression: "objects", indices: [], temporaryValues: [] });
        expect(data.rows[0].cells[0].caption).toContain("ArithmeticException");
        expect(data.rows[0].cells[1].caption).toContain("⚠");
        expect(p.printManager.output).toBe("");
    });

    test("object graph with references, cycles and maxDepth", async () => {
        const p = new PausedProgram();
        await p.start(`Node a = new Node(1); Node b = new Node(2); Node c = new Node(3);
a.next = b; b.next = c; c.next = a;
Node p = b;
Node q = null;
println("end");

class Node {
    int value; Node next;
    Node(int value) { this.value = value; }
    public String toString() { return "N" + value; }
}`, 5);
        let graph = await p.graph({ startObject: { expression: "a" }, pointers: [{ expression: "p" }, { expression: "q" }, { expression: "unknown" }] });
        let objects = Array.from(graph.objects.values());
        expect(objects.map(o => o.caption)).toEqual(["N1", "N2", "N3"]);
        expect(graph.graph.start).toBe(objects[0].id);
        // the only primitive field is shown below the name
        expect(objects.map(o => o.value)).toEqual(["1", "2", "3"]);
        expect(objects[0].tooltip).toEqual(["Node", "value = 1", "N1"]);
        expect(graph.graph.edges.map(e => [e.property, e.preferred[0], e.meaning])).toEqual([["next", "E", "forward"], ["next", "E", "forward"], ["next", "E", "forward"]]);
        // references whose value is null are not shown, errors are reported
        expect(graph.graph.references).toEqual([{ key: "pointer0", label: "p", target: objects[1].id }]);
        expect(Object.keys(graph.errors)).toEqual(["pointer2"]);
        expect(graph.legend.map(l => l.className)).toEqual(["Node"]);

        let limited = await p.graph({ maxDepth: 1, captionFieldIdentifier: "value", startObject: { expression: "a" }, pointers: [] });
        expect(Array.from(limited.objects.values()).map(o => [o.caption, o.value, o.hasMore])).toEqual([["1", undefined, false], ["2", undefined, true]]);
    });

    test("object graph: the object whose method runs (this) is handed to the renderer", async () => {
        const p = new PausedProgram();
        await p.start(`Node a = new Node(1);
a.next = new Node(2);
Node[] nodes = {a, a.next};
a.next.touch(nodes);
println("end");

class Node {
    int value; Node next;
    Node(int value) { this.value = value; }
    void touch(Node[] list) {
        println(value);
    }
    public String toString() { return "N" + value; }
}`, 11);
        let graph = await p.graph({ startObject: { expression: "list[0]", lock: false }, pointers: [] });
        let objects = Array.from(graph.objects.values());
        expect(objects.map(o => o.caption)).toEqual(["N1", "N2"]);
        expect(graph.thisId).toBe(objects[1].id);
        expect(graph.errors).toEqual({});

        // only the identity of this is fetched, it isn't described
        let fetched = <FetchResult>await p.fetcher.fetch({ roots: [{ key: "this", expression: "this", identityOnly: true }], maxObjects: 10 });
        expect(fetched.roots["this"]).toEqual({ value: { kind: "ref", id: objects[1].id }, stale: false });
        expect(fetched.objects).toEqual({});

        // main program: there's no this (and no error, no stale value)
        p.frame = 1;
        let inMain = await p.graph({ startObject: { expression: "a", lock: false }, pointers: [] });
        expect(inMain.objects.size).toBe(2);
        expect(inMain.thisId).toBeUndefined();
        expect(inMain.errors).toEqual({});
    });

    test("object graph: class name as caption instead of ---", async () => {
        const p = new PausedProgram();
        await p.start(`Plain a = new Plain();
println("end");

class Plain { int x = 1; String s = "a"; }`, 2);
        let graph = await p.graph({ startObject: { expression: "a" }, pointers: [] });
        expect(Array.from(graph.objects.values()).map(o => [o.caption, o.value])).toEqual([["Plain", undefined]]);
        let withMissingField = await p.graph({ captionFieldIdentifier: "name", startObject: { expression: "a" }, pointers: [] });
        expect(Array.from(withMissingField.objects.values()).map(o => o.caption)).toEqual(["Plain"]);
    });

    /** edges of the graph as "from.property>to", objects named by their captions */
    function edgesOf(graph: ReturnType<ObjectGraphExtractor["extract"]>) {
        return graph.graph.edges.map(e => `${graph.objects.get(e.from)!.caption}.${e.property}>${graph.objects.get(e.to)!.caption}`);
    }

    const zahl = `
class Zahl implements ComparableContent<Zahl> {
    int n;
    Zahl(int n) { this.n = n; }
    public boolean isLess(Zahl other) { return n < other.n; }
    public boolean isEqual(Zahl other) { return n == other.n; }
    public boolean isGreater(Zahl other) { return n > other.n; }
    public String toString() { return "" + n; }
}`;

    async function pausedWithLibrary(module: JavaLibraryModule, program: string, breakpointLine: number) {
        const p = new PausedProgram();
        p.compiler.setAdditionalModules(module);
        await p.start(program, breakpointLine);
        return p;
    }

    test("object graph: nrw trees show their nodes and empty subtrees", async () => {
        const p = await pausedWithLibrary(new NRWModule(), `BinarySearchTree<Zahl> search = new BinarySearchTree<>();
search.insert(new Zahl(5)); search.insert(new Zahl(3));
BinaryTree<String> tree = new BinaryTree<>("a");
println("end");
${zahl}`, 4);
        let search = await p.graph({ startObject: { expression: "search" }, pointers: [] });
        expect(edgesOf(search)).toContain("BinarySearchTree.node>5");
        expect(edgesOf(search)).toContain("5.left>BinarySearchTree");
        expect(edgesOf(search)).toContain("3.right>BinarySearchTree");
        let tree = await p.graph({ startObject: { expression: "tree" }, pointers: [] });
        expect(edgesOf(tree)).toEqual(["BinaryTree.node>a", "a.left>BinaryTree", "a.right>BinaryTree"]);
    });

    test("object graph: nrw list, queue and stack show their nodes; the array visualizer shows their elements", async () => {
        const p = await pausedWithLibrary(new NRWModule(), `List<String> list = new nrw.List<>();
list.append("a"); list.append("b"); list.toFirst();
nrw.Queue<String> queue = new nrw.Queue<>();
queue.enqueue("c"); queue.enqueue("d");
nrw.Stack<String> stack = new nrw.Stack<>();
stack.push("e"); stack.push("f");
println("end");`, 7);
        let list = await p.graph({ startObject: { expression: "list" }, pointers: [] });
        expect(edgesOf(list).sort()).toEqual(["List.current>a", "List.first>a", "List.last>b", "a.next>b"]);
        let queue = await p.graph({ startObject: { expression: "queue" }, pointers: [] });
        expect(edgesOf(queue).sort()).toEqual(["Queue.head>c", "Queue.tail>d", "c.next>d"]);
        let stack = await p.graph({ startObject: { expression: "stack" }, pointers: [] });
        expect(edgesOf(stack)).toEqual(["Stack.head>f", "f.next>e"]);
        let elements = await p.array({ expression: "list", indices: [], temporaryValues: [] });
        expect(elements.rows[0].cells.map(c => c.caption)).toEqual(["a", "b"]);
    });

    test("object graph: nrw graph shows vertices and edges", async () => {
        const p = await pausedWithLibrary(new NRWModule(), `Graph g = new Graph();
Vertex a = new Vertex("A"); Vertex b = new Vertex("B");
g.addVertex(a); g.addVertex(b);
g.addEdge(new Edge(a, b, 7));
println("end");`, 5);
        let graph = await p.graph({ startObject: { expression: "g" }, pointers: [] });
        let edges = edgesOf(graph);
        expect(edges).toContain("Graph.vertices>[A, B]");
        expect(edges).toContain("Graph.edges>[7.0]");
        expect(edges).toContain("7.0.vertex1>A");
        expect(edges).toContain("7.0.vertex2>B");
    });

    test("object graph: marked vertices and edges of the nrw graph have a highlighted border", async () => {
        const p = await pausedWithLibrary(new NRWModule(), `Graph g = new Graph();
Vertex a = new Vertex("A"); Vertex b = new Vertex("B"); Vertex c = new Vertex("C");
g.addVertex(a); g.addVertex(b); g.addVertex(c);
Edge e = new Edge(a, b, 7);
g.addEdge(e);
a.setMark(true); e.setMark(true); c.setMark(true);
VisualDebugger.setObjectBorder(c, 0x0000ff);
println("end");
a.setMark(false);
println("end2");`, 8);
        let borders = async () => Array.from((await p.graph({ startObject: { expression: "g" }, pointers: [] })).objects.values())
            .filter(o => o.marks?.border !== undefined).map(o => [o.caption, o.marks!.border]).sort();
        // the border set by the program wins
        expect(await borders()).toEqual([["7.0", MARKED_BORDER_COLOR], ["A", MARKED_BORDER_COLOR], ["C", 0x0000ff]]);
        p.continueTo(10);
        expect(await borders()).toEqual([["7.0", MARKED_BORDER_COLOR], ["C", 0x0000ff]]);
    });

    test("object graph: niedersachsen tree, stack, queue and dynamic array", async () => {
        const p = await pausedWithLibrary(new NiedersachsenModule(), `BinTree<String> tree = new BinTree<>("a");
nds.Stack<String> stack = new nds.Stack<>();
stack.push("b"); stack.push("c");
nds.Queue<String> queue = new nds.Queue<>();
queue.enqueue("d"); queue.enqueue("e");
DynArray<String> array = new DynArray<>();
array.append("f");
println("end");`, 9);
        let tree = await p.graph({ startObject: { expression: "tree" }, pointers: [] });
        expect(edgesOf(tree)).toEqual(["a.left>BinTree", "a.right>BinTree"]);
        let stack = await p.graph({ startObject: { expression: "stack" }, pointers: [] });
        expect(edgesOf(stack)).toEqual(["Stack.top>c", "c.next>b"]);
        expect(stack.graph.edges[0].meaning).toBe("down");
        let queue = await p.graph({ startObject: { expression: "queue" }, pointers: [] });
        expect(edgesOf(queue).sort()).toEqual(["Queue.head>d", "Queue.tail>e", "d.next>e"]);
        let array = await p.graph({ startObject: { expression: "array" }, pointers: [] });
        expect(edgesOf(array)).toEqual(["DynArray.elements>[f]"]);
    });

    test("containers in the object graph: elements of lists, maps without entries", async () => {
        const p = new PausedProgram();
        await p.start(`ArrayList<Item> items = new ArrayList<>();
items.add(new Item()); items.add(null); items.add(new Item());
HashMap<String, Item> map = new HashMap<>();
map.put("first", new Item());
println("end");

class Item { }`, 5);
        let graph = await p.graph({ startObject: { expression: "items" }, pointers: [{ expression: "map" }] });
        expect(Array.from(graph.objects.values()).map(o => o.className)).toEqual(["ArrayList", "HashMap", "Item", "Item"]);
        expect(graph.graph.edges.map(e => [e.property, e.element])).toEqual([["0", true], ["2", true]]);
    });

    test("lock: the start object keeps its identity, its content is fetched fresh", async () => {
        const p = new PausedProgram();
        await p.start(`Node a = new Node(1);
Node b = new Node(2);
println("first");
a.value = 3;
a = b;
println("second");

class Node { int value; Node(int value) { this.value = value; } }`, 3);
        let locked = { startObject: { expression: "a" }, pointers: [] };
        let first = await p.graph(locked);
        p.continueTo(6);
        let second = await p.graph(locked);
        expect(second.graph.start).toBe(first.graph.start);
        expect(Array.from(second.objects.values()).map(o => o.value)).toEqual(["3"]);
        let unlocked = await p.graph({ startObject: { expression: "a", lock: false }, pointers: [] });
        expect(unlocked.graph.start).not.toBe(first.graph.start);
        // now the value of the last evaluation is locked
        let lockedAgain = await p.graph(locked);
        expect(lockedAgain.graph.start).toBe(unlocked.graph.start);
        // the stored value is kept if the configuration changes elsewhere, it is dropped if the expression changes
        p.fetcher.releaseReferences(["start"]);
        expect((await p.graph(locked)).graph.start).toBe(unlocked.graph.start);
        let other = await p.graph({ startObject: { expression: "new Node(5)" }, pointers: [] });
        expect(Array.from(other.objects.values()).map(o => o.value)).toEqual(["5"]);
        p.fetcher.releaseReferences();
        expect((await p.graph({ startObject: { expression: "b" }, pointers: [] })).graph.start).toBe(unlocked.graph.start);
    });

    test("lock of the array: no error and not stale where the expression can't be evaluated", async () => {
        const p = new PausedProgram();
        await p.start(`fill();
println("end");

void fill() {
    int[] local = {4, 5};
    println("in fill");
}`, 6);
        let inside = await p.array({ expression: "local", indices: [], temporaryValues: [] });
        p.frame = 1;
        let outside = await p.array({ expression: "local", indices: [], temporaryValues: [] });
        expect([outside.stale, outside.errors, outside.arrayId]).toEqual([false, {}, inside.arrayId]);
    });

    test("values passed by the program (setArray, setStartObject) are used instead of an expression", async () => {
        const p = new PausedProgram();
        await p.start(`int[] numbers = {4, 5};
Node n = new Node();
println("end");

class Node {
    Node next;
}`, 3);
        let missing = await p.array({ expression: PROGRAM_VALUE_EXPRESSION, indices: [], temporaryValues: [] });
        expect(missing.errors["array"]).toBe(VDM.programValueMissing());

        p.fetcher.setProgramValues({ "array": [7, 8, 9] });
        let array = await p.array({ expression: PROGRAM_VALUE_EXPRESSION, indices: [{ expression: "1" }], temporaryValues: [] });
        expect(array.errors).toEqual({});
        expect(array.rows[0].cells.map(c => c.caption)).toEqual(["7", "8", "9"]);

        let evaluation = p.fetcher.getEvaluator().evaluate("n", p.context(), new JavaSynchronousRunner(p.interpreter.scheduler));
        expect(evaluation.ok).toBe(true);
        p.fetcher.setProgramValues({ "start": (<any>evaluation).value });
        let graph = await p.graph({ startObject: { expression: PROGRAM_VALUE_EXPRESSION }, pointers: [] });
        expect(graph.errors).toEqual({});
        expect([...graph.objects.values()].map(o => o.className)).toEqual(["Node"]);

        // program start and end forget the values
        p.fetcher.releaseReferences();
        expect((await p.array({ expression: PROGRAM_VALUE_EXPRESSION, indices: [], temporaryValues: [] })).errors["array"]).toBeDefined();
    });

    test("marks of objects: border and ribbons belong to the object", async () => {
        const p = new PausedProgram();
        await p.start(`Node a = new Node();
a.next = new Node();
VisualDebugger.setObjectBorder(a.next, 0xff0000).addObjectRibbon(a.next, 0xff, VisualDebugger.topLeft)
    .addObjectRibbon(a.next, 0xff00, VisualDebugger.bottomRight).addObjectRibbon(a.next, 0xee, VisualDebugger.topLeft);
VisualDebugger.setObjectBorder(a.next.next, 0xff0000);
println("first");
a = a.next;
VisualDebugger.removeObjectBorder(a).removeObjectRibbon(a, VisualDebugger.topLeft);
println("second");

class Node { Node next; }`, 6);
        let configuration = { startObject: { expression: "a", lock: false }, pointers: [] };
        let first = [...(await p.graph(configuration)).objects.values()];
        expect(first.map(o => o.marks)).toEqual([undefined, { border: 0xff0000, ribbons: { "top-left": 0xee, "bottom-right": 0xff00 } }]);
        p.continueTo(9);
        let second = [...(await p.graph(configuration)).objects.values()];
        expect(second.map(o => [o.id, o.marks])).toEqual([[first[1].id, { ribbons: { "bottom-right": 0xff00 } }]]);
        // the data of the first rendering didn't change
        expect(first[1].marks?.border).toBe(0xff0000);
        // the next program starts
        p.fetcher.clearMarks();
        expect([...(await p.graph(configuration)).objects.values()].map(o => o.marks)).toEqual([undefined]);
    });

    test("marks of array elements belong to the indices, in two-dimensional arrays to the rows", async () => {
        const p = new PausedProgram();
        await p.start(`int[] numbers = {12, 8, 5};
int[][] grid = {{1, 2}, null, {3}};
VisualDebugger.setArrayElementsBorder(0, 1, 0xff0000).fillArrayElements(1, 100, 0xff).removeFillFromArrayElements(2, 2)
    .removeBorderFromArrayElements(-5, 0);
println("end");`, 5);
        let data = await p.array({ expression: "numbers", indices: [], temporaryValues: [] });
        expect(data.rows[0].cells.map(c => c.marks)).toEqual([undefined, { border: 0xff0000, fill: 0xff }, undefined]);
        expect(data.rows[0].marks).toBeUndefined();
        let grid = await p.array({ expression: "grid", lock: false, indices: [], temporaryValues: [] });
        expect(grid.rows.map(r => r.marks)).toEqual([undefined, { border: 0xff0000, fill: 0xff }, undefined]);
        expect(grid.rows.map(r => r.cells.map(c => c.marks))).toEqual([[undefined, undefined], [], [undefined]]);
    });

    test("marks of single cells of two-dimensional arrays; the last call for a cell or its row wins", async () => {
        const p = new PausedProgram();
        await p.start(`int[][] grid = {{1, 2}, {3, 4}, {5}};
int[] numbers = {1, 2};
VisualDebugger.fillArrayElements(0, 1, 7).fillArrayElements2D(0, 1, 8).setArrayElementsBorder2D(1, 0, 9).fillArrayElements2D(2, 5, 1);
println("first");
VisualDebugger.fillArrayElements2D(1, 1, 6).fillArrayElements(0, 0, 5).removeBorderFromArrayElements(1, 1);
println("second");
VisualDebugger.removeFillFromArrayElements2D(1, 1).removeFillFromArrayElements2D(0, 0).removeBorderFromArrayElements2D(0, 0)
    .setArrayElementsBorder2D(2, 0, 4).setArrayElementsBorder2D(0, 1, 3).removeBorderFromArrayElements2D(2, 0);
println("third");
VisualDebugger.fillArrayElements(1, 1, 2);
println("fourth");`, 4);
        let marks = async () => (await p.array({ expression: "grid", indices: [], temporaryValues: [] })).rows.map(r => r.cells.map(c => c.marks));
        expect(await marks()).toEqual([[{ fill: 7 }, { fill: 8 }], [{ border: 9, fill: 7 }, { fill: 7 }], [undefined]]);
        // cells don't exist in one-dimensional arrays
        let numbers = await p.array({ expression: "numbers", indices: [], temporaryValues: [] });
        expect(numbers.rows[0].cells.map(c => c.marks)).toEqual([{ fill: 7 }, { fill: 7 }]);
        p.continueTo(6);
        expect(await marks()).toEqual([[{ fill: 5 }, { fill: 5 }], [{ fill: 7 }, { fill: 6 }], [undefined]]);
        // a cell loses the color of its row, too; the rest of the row keeps it
        p.continueTo(9);
        expect(await marks()).toEqual([[undefined, { border: 3, fill: 5 }], [{ fill: 7 }, undefined], [undefined]]);
        p.continueTo(11);
        expect(await marks()).toEqual([[undefined, { border: 3, fill: 5 }], [{ fill: 2 }, { fill: 2 }], [undefined]]);
    });

    test("stale references: values of expressions which can't be evaluated any more", async () => {
        const p = new PausedProgram();
        await p.start(`int[] outer = {1};
fill();
println("end");

void fill() {
    int[] local = {4, 5};
    println("in fill");
}`, 7);
        let configuration = { expression: "local", lock: false, indices: [], temporaryValues: [] };
        let inside = await p.array(configuration);
        expect(inside.stale).toBe(false);
        expect(inside.rows[0].cells.map(c => c.caption)).toEqual(["4", "5"]);
        // evaluated in the frame of the main program, local isn't visible there
        p.frame = 1;
        let outside = await p.array(configuration);
        expect(outside.stale).toBe(true);
        expect(outside.errors["array"]).toBeDefined();
        expect(outside.rows[0].cells.map(c => c.caption)).toEqual(["4", "5"]);
        expect(outside.arrayId).toBe(inside.arrayId);
        p.fetcher.releaseReferences();
        let released = await p.array(configuration);
        expect(released.arrayId).toBeUndefined();
    });
});

describe("visual debugger: adjacency matrices of java programs", () => {

    let edges = (data: { entries: { from: number, to: number, text: string }[] }) => data.entries.map(e => `${e.from}>${e.to}:${e.text}`);

    test("matrices of numbers and booleans, arrays and lists: edges, weights, directed, weighted", async () => {
        const p = new PausedProgram();
        await p.start(`int[][] undirected = {{0, 1, 1}, {1, 0, 0}, {1, 0, 0}};
double[][] distances = {{0, 2.5, Double.POSITIVE_INFINITY}, {2.5, 0, 4}, {1, Double.POSITIVE_INFINITY, 0}};
boolean[][] relation = {{false, true}, {false, true}};
long[][] longs = {{0, Long.MAX_VALUE}, {Integer.MAX_VALUE, 3}};
ArrayList<ArrayList<Integer>> lists = new ArrayList<>();
lists.add(new ArrayList<Integer>());
lists.add(new ArrayList<Integer>());
lists.get(0).add(0);
lists.get(0).add(7);
lists.get(1).add(7);
lists.get(1).add(0);
println("end");`, 12);
        let undirected = await p.matrix({ expression: "undirected" });
        expect(undirected.errors).toEqual({});
        expect(undirected.nodes.map(n => n.index)).toEqual([0, 1, 2]);
        expect(edges(undirected)).toEqual(["0>1:1", "0>2:1", "1>0:1", "2>0:1"]);
        expect([undirected.directed, undirected.weighted]).toEqual([false, false]);

        let distances = await p.matrix({ expression: "distances" });
        expect(edges(distances)).toEqual(["0>1:2.5", "1>0:2.5", "1>2:4.0", "2>0:1.0"]);
        expect([distances.directed, distances.weighted]).toEqual([true, true]);

        let relation = await p.matrix({ expression: "relation" });
        expect(edges(relation)).toEqual(["0>1:true", "1>1:true"]);
        expect([relation.directed, relation.weighted]).toEqual([true, false]);

        let longs = await p.matrix({ expression: "longs" });
        expect(edges(longs)).toEqual(["1>1:3"]);
        expect([longs.directed, longs.weighted]).toEqual([false, true]);

        let lists = await p.matrix({ expression: "lists" });
        expect(edges(lists)).toEqual(["0>1:7", "1>0:7"]);
        expect([lists.directed, lists.weighted]).toEqual([false, true]);
    });

    test("errors and warnings: no matrix, entries which are no numbers, not square, null", async () => {
        const p = new PausedProgram();
        await p.start(`int[] flat = {1, 2};
String[][] words = {{"a", "b"}, {"c", "d"}};
int[][] ragged = {{0, 1, 5, 9}, {1}, null};
int[][] empty = new int[0][0];
int[][] none = null;
int[][] large = new int[${MAX_NODES + 1}][${MAX_NODES + 1}];
large[0][${MAX_NODES}] = 1;
println("end");`, 8);
        expect((await p.matrix({ expression: "flat" })).errors["array"]).toBe(VDM.noMatrix("flat"));
        let words = await p.matrix({ expression: "words" });
        expect(words.errors["array"]).toBe(VDM.noWeight("words", 0, 0, "a"));
        expect(words.nodes).toEqual([]);
        let ragged = await p.matrix({ expression: "ragged" });
        expect(ragged.errors).toEqual({});
        expect(ragged.warning).toBe(VDM.notSquare("ragged", 3));
        expect(edges(ragged)).toEqual(["0>1:1", "0>2:5", "1>0:1"]);
        expect((await p.matrix({ expression: "empty" })).warning).toBe(VDM.noNodes("empty"));
        expect((await p.matrix({ expression: "none" })).errors["array"]).toBe(VDM.isNull("none"));
        let large = await p.matrix({ expression: "large" });
        expect(large.nodes.length).toBe(MAX_NODES);
        expect(large.entries).toEqual([]);
        expect(large.warning).toBe(VDM.tooManyNodes("large", MAX_NODES + 1, MAX_NODES));
    });

    test("node names: elements of an array or list; missing ones: the index", async () => {
        const p = new PausedProgram();
        await p.start(`int[][] graph = {{0, 1, 0}, {1, 0, 1}, {0, 1, 0}};
String[] cities = {"Berlin", "Hamburg", "München"};
String[] two = {"A", "B"};
int number = 3;
println("end");`, 5);
        let named = await p.matrix({ expression: "graph", nodeNames: { expression: "cities" } });
        expect(named.errors).toEqual({});
        expect(named.nodes.map(n => n.name)).toEqual(["Berlin", "Hamburg", "München"]);
        expect((await p.matrix({ expression: "graph", nodeNames: { expression: "two" } })).nodes.map(n => n.name)).toEqual(["A", "B", undefined]);
        let wrong = await p.matrix({ expression: "graph", nodeNames: { expression: "number" } });
        expect(wrong.errors).toEqual({ nodeNames: VDM.noArray("number") });
        expect(wrong.nodes.map(n => n.name)).toEqual([undefined, undefined, undefined]);
        // an empty line for the names isn't evaluated
        expect((await p.matrix({ expression: "graph", nodeNames: { expression: "" } })).errors).toEqual({});
    });

    test("values passed by the program: setArray, setNodeNames", async () => {
        const p = new PausedProgram();
        await p.start(`int[][] g = {{0, 3}, {3, 0}};
String[] names = {"A", "B"};
VisualDebugger.setType(VisualDebugger.adjacencyMatrixType).setArray(g).setNodeNames(names);
println("end");`, 4);
        let data = await p.matrix({ expression: PROGRAM_VALUE_EXPRESSION, nodeNames: { expression: PROGRAM_VALUE_EXPRESSION } });
        expect(data.errors).toEqual({});
        expect(data.nodes.map(n => n.name)).toEqual(["A", "B"]);
        expect(edges(data)).toEqual(["0>1:3", "1>0:3"]);
    });

    test("marks: elements (rows) are nodes, cells are edges; marks of nodes don't remove those of edges", async () => {
        const p = new PausedProgram();
        await p.start(`int[][] g = {{0, 1, 0}, {1, 0, 1}, {0, 1, 0}};
VisualDebugger.setArrayElementsBorder(0, 0, 0xff0000).fillArrayElements(1, 2, 0xff).setArrayElementsBorder2D(0, 1, 0xff00).fillArrayElements2D(1, 2, 0xffff00);
VisualDebugger.fillArrayElements(1, 1, 0x123456);
println("end");`, 4);
        let data = await p.matrix({ expression: "g" });
        expect(data.nodes.map(n => [n.border, n.fill])).toEqual([[0xff0000, undefined], [undefined, 0x123456], [undefined, 0xff]]);
        expect(data.entries.map(e => [`${e.from}>${e.to}`, e.border, e.fill])).toEqual([
            ["0>1", 0xff00, undefined], ["1>0", undefined, undefined], ["1>2", undefined, 0xffff00], ["2>1", undefined, undefined]
        ]);
    });
});

