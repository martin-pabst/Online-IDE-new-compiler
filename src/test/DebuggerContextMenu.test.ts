/**
 * Context menu of the debugger view's variables (java): which visualizers of the visual debugger are offered for a value
 * and which expression leads to it (JavaVisualizableValues). Python: src/test/python/DebuggerViewTest.py.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { DebuggerSymbolEntry } from "../compiler/common/debugger/DebuggerSymbolEntry";
import { DebuggerWatchEntry } from "../compiler/common/debugger/DebuggerWatchEntry";
import { VDM } from "../compiler/common/debugger/visual/VisualDebuggerMessages";
import type { IMain } from "../compiler/common/IMain";
import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { JavaDebugger } from "../compiler/java/debugger/JavaDebugger";
import { JavaVisualDebuggerSupport } from "../compiler/java/debugger/visual/JavaVisualDebuggerSupport";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import type { JavaExecutable } from "../compiler/java/JavaExecutable";
import { JavaRepl } from "../compiler/java/parser/repl/JavaRepl";
import type { Treeview } from "../tools/components/treeview/Treeview";
import type { TreeviewNode } from "../tools/components/treeview/TreeviewNode";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

type Node = TreeviewNode<DebuggerSymbolEntry, DebuggerSymbolEntry>;

/** Debugger view of a program which is paused at a breakpoint */
class PausedDebugger {

    debugger!: JavaDebugger;
    /** calls of VisualDebugger.visualize */
    visualized: [string, string][] = [];

    async start(program: string, breakpointLine: number) {
        const interpreter = new Interpreter({ printManager: new StoreOutputPrintManager() });
        const compiler = new JavaCompiler();
        const file = new CompilerFile("Main.java");
        file.setText(program);
        compiler.setFiles([file]);
        const executable = <JavaExecutable>(await compiler.compileIfDirty());
        expect(executable.getAllErrors().filter(e => e.level == "error").map(e => e.message)).toEqual([]);

        let repl: JavaRepl;
        const main = <IMain><unknown>{
            getInterpreter: () => interpreter,
            getRepl: () => repl,
            getCurrentWorkspace: () => undefined,
            getBottomDiv: () => undefined,
            getDebugger: () => this.debugger,
            hideDebugger: () => { },
            showDebugger: () => { }
        };
        interpreter.getMain = () => main;
        interpreter.setExecutable(executable);
        repl = new JavaRepl(main, compiler);
        repl.init(executable);

        const outer = document.body.appendChild(document.createElement("div"));
        const div = outer.appendChild(document.createElement("div")).appendChild(document.createElement("div"));
        this.debugger = new JavaDebugger(div, false, main);
        this.debugger.visualDebugger = <any>{
            visualize: (type: string, expression: string) => this.visualized.push([type, expression]),
            onDebuggerViewUpdated: () => { }
        };
        this.debugger.enableVisualizeMenu(new JavaVisualDebuggerSupport(main).getVisualizableValues());

        compiler.findModuleByFile(file)!.findStep(breakpointLine)!.setBreakpoint(breakpointLine, true);
        interpreter.start();
        interpreter.runSynchronously();
        expect(interpreter.state).toBe(SchedulerState.paused);
        this.debugger.updateView();
    }

    get treeview(): Treeview<DebuggerSymbolEntry, DebuggerSymbolEntry> {
        return this.debugger["showVariablesTreeview"];
    }

    /** node with the given path, e.g. "list/head/next"; elements of arrays and lists: "a/[1]". Expands its parents. */
    node(path: string): Node {
        let entry: DebuggerSymbolEntry | undefined;
        for (let name of path.split("/")) {
            entry?.treeViewNode.expandCollapseComponent.setState("expanded");
            let candidates = entry ? entry.children : this.treeview.nodes.map(n => n.externalObject!).filter(e => e && !e.parent && e.value !== undefined);
            let text = (e: DebuggerSymbolEntry) => e.identifier.replace(/<[^>]*>/g, "");
            let found = candidates.find(e => text(e) == name || name.startsWith("[") && text(e).endsWith(name));
            expect(found, `${name} in ${path}`).toBeDefined();
            entry = found;
        }
        return entry!.treeViewNode;
    }

    /** entries of the context menu; all entries have the same expression, which is returned as last element */
    menu(path: string): string[] {
        return this.menuOf(this.treeview, this.node(path));
    }

    menuOf(treeview: Treeview<any, any>, node: TreeviewNode<any, any>): string[] {
        let items = treeview.contextMenuProvider!(node.externalObject!, node);
        this.visualized = [];
        items.forEach(item => item.callback(node.externalObject!, node));
        let captions = { "array": VDM.visualizeAsArray(), "objects": VDM.visualizeAsGraph(), "adjacencyMatrix": VDM.visualizeAsAdjacencyMatrix() };
        expect(items.map(item => item.caption)).toEqual(this.visualized.map(v => captions[v[0]]));
        let expressions = new Set(this.visualized.map(v => v[1]));
        expect(expressions.size).toBeLessThan(2);
        return [...this.visualized.map(v => v[0]), ...expressions];
    }
}

describe("context menu of the debugger view: java", () => {

    // jsdom has none, the debugger view uses it for its layout
    beforeEach(() => { vi.stubGlobal("ResizeObserver", class { observe() { } unobserve() { } disconnect() { } }); });
    afterEach(() => { vi.unstubAllGlobals(); });

    test("arrays: one or two dimensions as array, matrices of numbers and booleans as adjacency matrix", async () => {
        const p = new PausedDebugger();
        await p.start(`int[] a = {1, 2};
int[][] m = {{0, 1}, {1, 0}};
Long[][] longs = {{0L, null}, null};
boolean[][] b = new boolean[2][2];
double[][] d = {{1.5}};
short[][] s = new short[0][0];
char[][] chars = {{'a'}};
String[][] strings = {{"a"}};
int[][][] cube = {{{1}}};
int[] nothing = null;
int i = 3; String text = "a"; Integer wrapped = 5;
Color color = Color.red;
println("end");`, 13);
        expect(p.menu("a")).toEqual(["array", "a"]);
        expect(p.menu("a/[1]")).toEqual([]);
        for (let matrix of ["m", "longs", "b", "d", "s"]) expect(p.menu(matrix)).toEqual(["array", "adjacencyMatrix", matrix]);
        expect(p.menu("m/[1]")).toEqual(["array", "m[1]"]);
        expect(p.menu("chars")).toEqual(["array", "chars"]);
        expect(p.menu("strings")).toEqual(["array", "strings"]);
        expect(p.menu("cube")).toEqual([]);
        expect(p.menu("cube/[0]")).toEqual(["array", "adjacencyMatrix", "cube[0]"]);
        for (let name of ["nothing", "i", "text", "wrapped"]) expect(p.menu(name)).toEqual([]);
    });

    test("objects: also behind private fields of other classes and static types which don't have the field", async () => {
        const p = new PausedDebugger();
        await p.start(`MyList list = new MyList();
Object o = list;
Base base = new Sub();
Direction direction = Direction.up;
Node[] nodes = {new Node(3)};
println("end");

enum Direction { up, down }
class MyList {
    private Node head = new Node(1);
    protected int[][] matrix = {{1}};
    MyList() { head.next = new Node(2); }
}
class Node {
    private int value; private Node next;
    Node(int value) { this.value = value; }
    void setNext(Node next) { this.next = next; }
}
class Base { private int[] x = {1}; }
class Sub extends Base { private int[] x = {2}; private Node node = new Node(4); }`.replace("head.next = new Node(2)", "head.setNext(new Node(2))"), 6);
        expect(p.menu("list")).toEqual(["objects", "list"]);
        expect(p.menu("list/head/next")).toEqual(["objects", "list.head.next"]);
        expect(p.menu("list/head/value")).toEqual([]);
        expect(p.menu("list/head/next/next")).toEqual([]);
        expect(p.menu("list/matrix")).toEqual(["array", "adjacencyMatrix", "list.matrix"]);
        expect(p.menu("o")).toEqual(["objects", "o"]);
        expect(p.menu("o/head/next")).toEqual(["objects", "((MyList) o).head.next"]);
        expect(p.menu("base/node")).toEqual(["objects", "((Sub) base).node"]);
        expect(p.menu("nodes/[0]")).toEqual(["objects", "nodes[0]"]);
        expect(p.menu("direction")).toEqual([]);
        // field x of both classes: each entry gets the expression which leads to its own array
        let entries = p.node("base").externalObject!.children.filter(c => c.identifier == "x");
        let menus = entries.map(e => p.menuOf(p.treeview, e.treeViewNode));
        for (let i = 0; i < entries.length; i++) {
            expect(menus[i]).toEqual(["array", entries[i].value[0] == 1 ? "base.x" : "((Sub) base).x"]);
        }
        expect(entries.length).toBe(2);
    });

    test("lists: as array and as graph, lists of lists of numbers also as adjacency matrix; elements of sets have no expression", async () => {
        const p = new PausedDebugger();
        await p.start(`List<String> names = new ArrayList<>();
names.add("Anna");
ArrayList<List<Integer>> lists = new ArrayList<>();
lists.add(new LinkedList<>()); lists.get(0).add(7);
Object o = lists;
HashMap<String, Integer> map = new HashMap<>();
map.put("a", 1);
println("end");`, 8);
        expect(p.menu("names")).toEqual(["array", "objects", "names"]);
        expect(p.menu("names/[0]")).toEqual([]);
        expect(p.menu("lists")).toEqual(["array", "adjacencyMatrix", "objects", "lists"]);
        expect(p.menu("lists/[0]")).toEqual(["array", "objects", "lists.get(0)"]);
        expect(p.menu("o/[0]")).toEqual(["array", "objects", "((List) o).get(0)"]);
        expect(p.menu("map")).toEqual(["objects", "map"]);
    });

    test("this, static fields, generic classes and variables of the main program hidden by parameters", async () => {
        const p = new PausedDebugger();
        await p.start(`int[] a = {1, 2};
int[] c = {5};
void f(int[] a) {
    println("f");
}
f(new int[]{3});
new Box<Node>(new Node()).test();

class Node { int[] data = {1}; }
class Box<T> {
    static Node shared = new Node();
    private T content;
    Box(T content) { this.content = content; }
    void test() {
        println("test");
    }
}`, 4);
        let entries = p.treeview.nodes.map(n => n.externalObject!).filter(e => e?.identifier == "a" && e.value);
        expect(entries.map(e => [e.value, p.menuOf(p.treeview, e.treeViewNode)])).toEqual(
            expect.arrayContaining([[[3], ["array", "a"]], [[1, 2], ["array", "this.a"]]]));
        expect(p.menu("c")).toEqual(["array", "c"]);

        const q = new PausedDebugger();
        await q.start(`new Box<Node>(new Node()).test();

class Node { int[] data = {1}; }
class Box<T> {
    static Node shared = new Node();
    private T content;
    Box(T content) { this.content = content; }
    void test() {
        println("test");
    }
}`, 9);
        expect(q.menu("this")).toEqual(["objects", "this"]);
        expect(q.menu("this/content")).toEqual(["objects", "this.content"]);
        expect(q.menu("this/content/data")).toEqual(["array", "((Node) this.content).data"]);
        expect(q.menu("this/shared/data")).toEqual(["array", "this.shared.data"]);
    });

    test("long arrays: elements inside of sections", async () => {
        const p = new PausedDebugger();
        await p.start(`int[][] m = new int[250][2];
println("end");`, 2);
        let node = p.node("m");
        node.expandCollapseComponent.setState("expanded");
        let section = node.externalObject!.children[1];
        expect(p.menuOf(p.treeview, section.treeViewNode)).toEqual([]);
        section.treeViewNode.expandCollapseComponent.setState("expanded");
        expect(p.menuOf(p.treeview, section.children[5].treeViewNode)).toEqual(["array", "m[105]"]);
    });

    test("watch expressions; the console still respects the visibility of fields", async () => {
        const p = new PausedDebugger();
        await p.start(`int[][] m = {{0, 1}, {1, 0}};
MyList list = new MyList();
println("end");

class MyList { private int[] data = {1}; int[] getData() { return data; } }`, 3);
        let watch = (term: string) => {
            let entry = new DebuggerWatchEntry(term);
            entry.value = (<JavaRepl>p.debugger.main.getRepl()).executeSynchronously(term);
            return p.menuOf(p.debugger["watchTreeview"], <any>{ externalObject: entry });
        };
        expect(watch("m")).toEqual(["array", "adjacencyMatrix", "m"]);
        expect(watch("list.getData()")).toEqual(["array", "list.getData()"]);
        expect(watch("list")).toEqual(["objects", "list"]);
        expect(watch("m.length")).toEqual([]);
        expect(watch("unknown")).toEqual([]);
        expect(watch("list.data")).toEqual([]);
        expect(p.menu("list/data")).toEqual(["array", "list.data"]);
    });
});
