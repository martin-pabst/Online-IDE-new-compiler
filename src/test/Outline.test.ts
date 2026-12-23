import { describe, expect, test } from "vitest";
import { buildJavaOutline } from "../tools/outline/JavaOutlineBuilder";
import { buildPythonOutline } from "../tools/outline/PythonOutlineBuilder";
import type { OutlineNode } from "../tools/outline/OutlineNode";
import { LibraryApiRenderer } from "../client/userlibraries/gui/LibraryApiRenderer";
import type { LibraryApiSummary } from "../client/userlibraries/UserLibraryData";
import { SystemLibraryApi } from "../client/userlibraries/SystemLibraryApi";
import { OutlineView } from "../tools/outline/OutlineView";
import { wrapJavadoc } from "../client/userlibraries/gui/JavadocWrapper";

const dump = (nodes: OutlineNode[], indent = ""): string[] =>
    nodes.flatMap(n => [indent + n.kind + " " + n.name, ...dump(n.children, indent + "  ")]);

describe("java outline", () => {
    const code = `public class Graph<T> {
    public static final int MAX;
    public int count;
    public void addNode(String name);
    private int hidden();
    int internal();
    public class Inner {
        public void x();
    }
}
public enum Color {
    RED,
    GREEN;
    public String label();
}
public interface Shape {
    double area();
}`;

    test("all nodes with icons' kinds", () => {
        expect(dump(buildJavaOutline(code))).toEqual([
            "class Graph", "  constant MAX", "  property count", "  method addNode", "  method hidden", "  method internal",
            "  class Inner", "    method x",
            "enum Color", "  enumMember RED", "  enumMember GREEN", "  method label",
            "interface Shape", "  method area"]);
    });

    test("onlyPublic hides members without public/protected modifier", () => {
        let names = dump(buildJavaOutline(code, { onlyPublic: true }));
        expect(names).not.toContain("  method hidden");
        expect(names).not.toContain("  method internal");
        expect(names).toContain("  method addNode");
        expect(names).toContain("  method area");
    });

    test("records: components as properties, explicit members", () => {
        let recordCode = `public record Point(int x, int y) implements Comparable<Point> {
    public static final Point ORIGIN = new Point(0, 0);
    public Point {
    }
    public int compareTo(Point other) { return 0; }
    public record Inner(String s) { }
}`;
        expect(dump(buildJavaOutline(recordCode))).toEqual([
            "record Point", "  property x", "  property y", "  constant ORIGIN", "  method Point", "  method compareTo",
            "  record Inner", "    property s"]);
    });

    test("method detail and positions", () => {
        let addNode = buildJavaOutline(code)[0].children.find(c => c.name == "addNode")!;
        expect(addNode.detail).toBe("(String name)");
        expect(addNode.selectionRange.startLineNumber).toBe(4);
    });
});

describe("python outline", () => {
    test("classes, enums, methods and module functions", () => {
        let code = `def helper(a, b) -> int: ...

class Graph(Base):
    """doc"""
    def add(self, x): ...
    def _hid(self): ...

class Color(Enum):
    RED = 1
`;
        expect(dump(buildPythonOutline(code))).toEqual(["method helper", "class Graph", "  method add", "  method _hid", "enum Color", "  enumMember RED"]);
        expect(dump(buildPythonOutline(code, { onlyPublic: true }))).not.toContain("  method _hid");
    });
});

describe("library api stub", () => {
    const api: LibraryApiSummary = {
        language: "Java",
        classes: [{
            name: "Graph", declaration: "public class Graph", documentation: "Ein Graph",
            members: [{ declaration: "public void addNode(String name)", documentation: "Fuegt hinzu" }],
            classes: [{ name: "Graph.Inner", declaration: "public static class Inner", members: [{ declaration: "public int size()" }] }]
        }, {
            name: "Color", declaration: "public enum Color", enumValues: ["RED", "GREEN"], members: []
        }]
    };

    test("outline of the stub finds nested classes, enum values and the snippets of declarations", () => {
        let stub = LibraryApiRenderer.buildStub(api);
        let nodes = buildJavaOutline(stub.code);
        expect(dump(nodes)).toEqual(["class Graph", "  method addNode", "  class Inner", "    method size", "enum Color", "  enumMember RED", "  enumMember GREEN"]);

        let line = (n: OutlineNode) => n.selectionRange.startLineNumber;
        expect(stub.snippets.get(line(nodes[0]))).toBe("/**\n * Ein Graph\n */\npublic class Graph { ... }");
        expect(stub.snippets.get(line(nodes[0].children[0]))).toBe("/**\n * Fuegt hinzu\n */\npublic void addNode(String name);");
        expect(stub.snippets.get(line(nodes[0].children[1].children[0]))).toBe("public int size();");
    });

    test("the snippet of a top level class starts with its package", () => {
        let stub = LibraryApiRenderer.buildStub({
            language: "Java", classes: [
                { name: "graphs.Graph", declaration: "public class Graph", documentation: "Doc", members: [{ declaration: "public int size()" }], classes: [{ name: "graphs.Graph.Inner", declaration: "public class Inner", members: [] }] },
                { name: "Plain", declaration: "public class Plain", members: [] },
                { name: "ArrayList", package: "java.util", declaration: "public class ArrayList", members: [] }]
        });
        let nodes = buildJavaOutline(stub.code);
        let snippet = (i: number) => stub.snippets.get(nodes[i].selectionRange.startLineNumber);
        expect(snippet(0)).toBe("package graphs;\n\n/**\n * Doc\n */\npublic class Graph { ... }");
        expect(snippet(1)).toBe("public class Plain { ... }");
        expect(snippet(2)).toBe("package java.util;\n\npublic class ArrayList { ... }");
        expect(stub.snippets.get(nodes[0].children[0].selectionRange.startLineNumber)).toBe("public int size();");
        expect(stub.snippets.get(nodes[0].children[1].selectionRange.startLineNumber)).toBe("public class Inner { ... }");
    });

    test("old summaries (enum values as first member) still give an outline", () => {
        let stub = LibraryApiRenderer.buildStub({ language: "Java", classes: [{ name: "C", declaration: "public enum C", members: [{ declaration: "A, B" }] }] });
        expect(dump(buildJavaOutline(stub.code))).toEqual(["enum C", "  enumMember A", "  enumMember B"]);
    });

    test("python", () => {
        let stub = LibraryApiRenderer.buildStub({
            language: "Python", classes: [
                { name: "g", declaration: "module g", members: [{ declaration: "def f(x)", documentation: "doc f" }] },
                { name: "g.Graph", declaration: "class Graph(Base)", documentation: "doc", members: [{ declaration: "def add(self, x)", documentation: "doc add" }] }]
        });
        let nodes = buildPythonOutline(stub.code);
        expect(dump(nodes)).toEqual(["method f", "class Graph", "  method add"]);
        expect(stub.snippets.get(nodes[1].children[0].selectionRange.startLineNumber)).toBe('def add(self, x): ...\n    """doc add"""');
    });
});

describe("javadoc wrapping", () => {
    test("wraps comment text at words and repeats the star", () => {
        let code = "/**\n * aaa bbb ccc ddd eee\n */\npublic void f(int a, int b);";
        expect(wrapJavadoc(code, 14)).toBe("/**\n * aaa bbb ccc\n * ddd eee\n */\npublic void\n    f(int a,\n    int b);");
        expect(wrapJavadoc(code, 0)).toBe(code);
        expect(wrapJavadoc(code, 100)).toBe(code);
    });

    test("code is wrapped at spaces only, never inside of generics", () => {
        let code = "public class Tree<T extends nrw.ComparableContent<T>> { ... }";
        expect(wrapJavadoc(code, 40)).toBe("public class Tree<T extends\n    nrw.ComparableContent<T>> { ... }");
    });

    test("keeps indentation, words longer than a line and the end of the comment", () => {
        let code = "    /**\n     * Verylongwordwithoutspaces and more\n     */";
        expect(wrapJavadoc(code, 20)).toBe("    /**\n     * Verylongwordwithoutspaces\n     * and more\n     */");
    });
});

describe("system library api", () => {
    test("standard library: classes with members, comments, enum values and a parsable stub", () => {
        let api = SystemLibraryApi.get("standard");
        let arrayList = api.classes.find(c => c.name == "ArrayList")!;
        expect(arrayList.declaration).toMatch(/^public class ArrayList<E>/);
        expect(arrayList.members.some(m => m.declaration == "public boolean add(E e)")).toBe(true);
        expect(arrayList.members.find(m => m.declaration == "public int size()")!.documentation).toBeTruthy();

        let day = api.classes.find(c => c.name == "DayOfWeek")!;
        expect(day.declaration).toBe("public enum DayOfWeek");
        expect(day.enumValues!.length).toBe(7);

        let outline = buildJavaOutline(LibraryApiRenderer.buildStub(api).code);
        expect(outline.find(n => n.name == "ArrayList")!.children.some(c => c.name == "size")).toBe(true);
        expect(outline.find(n => n.name == "DayOfWeek")!.children.filter(c => c.kind == "enumMember").length).toBe(7);
    });

    test("optional libraries", () => {
        for (let id of ["gng", "nrw", "niedersachsen"]) {
            let api = SystemLibraryApi.get(id);
            expect(api.classes.length, id).toBeGreaterThan(0);
            expect(buildJavaOutline(LibraryApiRenderer.buildStub(api).code).length, id).toBe(api.classes.length);
        }
    });
});

describe("OutlineView keyboard navigation", () => {
    const nodes: OutlineNode[] = buildJavaOutline(`public class A {
    public void a1();
    public void a2();
}
public class B {
    public void b1();
}`);

    const key = (view: OutlineView, k: string) =>
        view.treeview.innerDiv.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));

    test("arrow keys select, expand and collapse", () => {
        Element.prototype.scrollIntoView = () => { };   // not implemented by jsdom
        let view = new OutlineView(document.body);
        let selected: string[] = [];
        view.onSelect = n => selected.push(n.name);
        view.setNodes(nodes, 0);    // everything collapsed

        key(view, "ArrowDown");
        key(view, "ArrowDown");
        expect(selected).toEqual(["A", "B"]);

        key(view, "ArrowUp");                       // A
        key(view, "ArrowRight");                    // expands A
        key(view, "ArrowRight");                    // first child
        key(view, "ArrowDown");
        expect(selected.slice(2)).toEqual(["A", "a1", "a2"]);

        key(view, "ArrowLeft");                     // parent A
        key(view, "ArrowLeft");                     // collapses A
        key(view, "ArrowDown");                     // B (a1, a2 are hidden)
        key(view, "End");
        key(view, "Home");
        expect(selected.slice(5)).toEqual(["A", "B", "A"]);   // End on the last node changes nothing
        expect(view.getSelected()!.name).toBe("A");
    });

    test("Enter expands the selected folder", () => {
        Element.prototype.scrollIntoView = () => { };
        let view = new OutlineView(document.body);
        view.setNodes(nodes, 0);
        key(view, "ArrowDown");     // A, collapsed
        let a = view.getTreeviewNode(view.getSelected()!)!;
        expect(a.expandCollapseComponent.state).toBe("collapsed");
        key(view, "Enter");
        expect(a.expandCollapseComponent.state).toBe("expanded");
        expect(view.getSelected()!.name).toBe("A");
    });
});

describe("java outline of main program functions", () => {
    test("functions outside of classes are listed between the classes in source order", () => {
        const code = `int f1(int a) {\n  return a;\n}\nclass A {\n  void m() {}\n}\nvoid f2() {}\nprintln(f1(1));\n`;
        expect(dump(buildJavaOutline(code))).toEqual(["method f1", "class A", "  method m", "method f2"]);
    });
});
