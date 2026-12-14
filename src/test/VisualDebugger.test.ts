/**
 * Visual debugger: configuration (validation, comparison, source code for the clipboard) and the data pipeline for java
 * programs (JavaDataFetcher -> ArrayExtractor/ObjectGraphExtractor) on a paused program.
 */
import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { describe, expect, test } from "vitest";
import type { IMain } from "../compiler/common/IMain";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import type { JavaExecutable } from "../compiler/java/JavaExecutable";
import { JavaRepl } from "../compiler/java/parser/repl/JavaRepl";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";
import {
    ArrayWithIndicesConfiguration, configurationsEqual, configurationToJava, configurationToJson, configurationToPython,
    ObjectGraphWithPointersConfiguration, parseConfiguration, validateConfiguration
} from "../compiler/common/debugger/visual/VisualDebuggerConfiguration";
import { JavaDataFetcher } from "../compiler/java/debugger/visual/JavaDataFetcher";
import type { JavaEvaluationContext } from "../compiler/java/debugger/visual/JavaExpressionEvaluator";
import { ArrayExtractor } from "../compiler/common/debugger/visual/array/ArrayExtractor";
import { ObjectGraphExtractor } from "../compiler/common/debugger/visual/graph/ObjectGraphExtractor";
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
        let unlocked: ObjectGraphWithPointersConfiguration = { type: "objects", startObject: { expression: "a", lock: false }, pointers: [] };
        expect(configurationToJava(unlocked)).toContain(`"startObject": {"expression": "a", "lock": false}`);
        expect(configurationToPython(unlocked)).toContain(`"startObject": {"expression": "a", "lock": False}`);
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

    test("source code for java (text block) and python (dict literal)", () => {
        let configuration: ArrayWithIndicesConfiguration = {
            type: "array", expression: "numbers", indices: [{ expression: "i" }, { expression: "j" }], temporaryValues: []
        };
        expect(configurationToJava(configuration)).toBe(
            'VisualDebugger.configure("""\n' +
            '    {\n' +
            '      "type": "array",\n' +
            '      "expression": "numbers",\n' +
            '      "indices": [ {"expression": "i"}, {"expression": "j"} ],\n' +
            '      "temporaryValues": []\n' +
            '    }\n' +
            '    """);');
        expect(configurationToPython(configuration)).toBe(
            'VisualDebugger.configure({"type": "array", "expression": "numbers", "indices": [{"expression": "i"}, {"expression": "j"}], "temporaryValues": []})');
        // backslashes start escape sequences in text blocks
        let withQuotes: ObjectGraphWithPointersConfiguration = { type: "objects", startObject: { expression: 'map.get("a")' }, pointers: [] };
        expect(configurationToJava(withQuotes)).toContain('"map.get(\\\\"a\\\\")"');
        expect(parseConfiguration(configurationToJson(withQuotes)).configuration).toEqual(withQuotes);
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
        this.interpreter = new Interpreter(this.printManager);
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
            getDebugger: () => undefined,
            hideDebugger: () => { },
            showDebugger: () => { }
        };
        this.interpreter.setExecutable(executable);
        this.repl = new JavaRepl(main, this.compiler);
        this.repl.init(executable);
        this.fetcher = new JavaDataFetcher(main, () => this.context());

        const module = this.compiler.findModuleByFile(this.file)!;
        module.findStep(breakpointLine)!.setBreakpoint(breakpointLine, true);
        this.interpreter.start();
        this.interpreter.runREPLSynchronously();
        expect(this.interpreter.scheduler.state).toBe(SchedulerState.paused);
    }

    /** resumes the program until it reaches the breakpoint in this line */
    continueTo(breakpointLine: number) {
        const module = this.compiler.findModuleByFile(this.file)!;
        module.findStep(breakpointLine)!.setBreakpoint(breakpointLine, true);
        // the breakpoint where the program stopped was cleared (it would have armed the next one)
        this.interpreter.scheduler.getCurrentThread()!.haltAtNextBreakpoint = true;
        this.interpreter.start();
        this.interpreter.runREPLSynchronously();
        expect(this.interpreter.scheduler.state).toBe(SchedulerState.paused);
    }

    context(): JavaEvaluationContext {
        let thread = this.interpreter.scheduler.getCurrentThread()!;
        return { kind: "frame", thread: thread, programState: thread.programStack[thread.programStack.length - 1 - this.frame] };
    }

    async array(configuration: Omit<ArrayWithIndicesConfiguration, "type">) {
        let c: ArrayWithIndicesConfiguration = { type: "array", ...configuration };
        let extractor = new ArrayExtractor();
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
        expect(p.interpreter.scheduler.state).toBe(SchedulerState.paused);
        p.interpreter.start();
        p.interpreter.runREPLSynchronously();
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
