/**
 * Layout of the visual debugger's object graph (pure functions without DOM): keywords of property names, placement on
 * the grid, edge routing and reference labels (see optimize_visual_debugger.md).
 */
import { describe, expect, test } from "vitest";
import { directionsOfProperty } from "../compiler/common/debugger/visual/graph/PropertyDirections";
import { centerOfGravity, StructuralGridLayout } from "../compiler/common/debugger/visual/graph/GridLayout";
import type { LayoutEdge, LayoutGraph, LayoutOptions, LayoutResult } from "../compiler/common/debugger/visual/graph/GraphLayout";
import { cellOffset, ribbonPolygon, ribbonWidth } from "../compiler/common/debugger/visual/graph/GraphGeometry";

/**
 * Graph from edges "from.property -> to"; elements of containers are given as "from[] -> to"
 */
function graph(start: string | undefined, edges: string[], references: [string, string][] = []): LayoutGraph {
    let objects: Set<string> = new Set(start ? [start] : []);
    let elementCounts: Map<string, number> = new Map();
    let layoutEdges: LayoutEdge[] = edges.map(text => {
        let [left, to] = text.split("->").map(s => s.trim());
        objects.add(to);
        if (left.endsWith("[]")) {
            let from = left.substring(0, left.length - 2);
            objects.add(from);
            let index = elementCounts.get(from) ?? 0;
            elementCounts.set(from, index + 1);
            return { id: `${from}->${to}:[${index}]`, from: from, to: to, property: "" + index, preferred: ["S"], meaning: "down", element: true };
        }
        let [from, property] = left.split(".");
        objects.add(from);
        let directions = directionsOfProperty(property);
        return {
            id: `${from}->${to}:${property}`, from: from, to: to, property: property,
            preferred: directions?.directions ?? [], meaning: directions?.meaning
        };
    });
    return {
        objects: Array.from(objects).map(id => ({ id: id })), edges: layoutEdges, start: start,
        references: references.map(([label, target], i) => ({ key: "pointer" + i, label: label, target: target }))
    };
}

function layout(g: LayoutGraph, options?: LayoutOptions): LayoutResult {
    return new StructuralGridLayout().layout(g, options);
}

/** cell of an object (columns 5 units, rows 4 units apart; without translation) */
function cellOf(result: LayoutResult, id: string): [number, number] {
    let p = result.positions.get(id)!;
    return [(p.x - result.origin.x) / 5, (p.y - result.origin.y) / 4];
}

function expectNoOverlaps(result: LayoutResult) {
    let cells = Array.from(result.positions.keys()).map(id => cellOf(result, id).join(","));
    expect(new Set(cells).size).toBe(cells.length);
}

describe("visual debugger: preferred directions of property names", () => {

    test("keywords are contained case-insensitively, the first one in the name wins", () => {
        expect(directionsOfProperty("next")?.directions).toEqual(["E", "SE", "NE", "ESE", "ENE"]);
        expect(directionsOfProperty("lastName")?.meaning).toBe("backward");
        expect(directionsOfProperty("theLAST")?.meaning).toBe("backward");
        expect(directionsOfProperty("database")?.directions).toEqual(["S", "SSW", "SSE"]);
        expect(directionsOfProperty("leftChild")?.directions).toEqual(["SW", "SSW"]);
        expect(directionsOfProperty("childLeft")?.directions).toEqual(["S", "SW", "SE"]);
        expect(directionsOfProperty("previous")?.directions).toEqual(["W", "SW", "NW", "WSW", "WNW"]);
        expect(directionsOfProperty("Nachfolger")?.meaning).toBe("forward");
        expect(directionsOfProperty("vorgänger")?.meaning).toBe("backward");
        expect(directionsOfProperty("kopf")?.directions).toEqual(["S", "SSW", "SSE"]);
        expect(directionsOfProperty("parent")?.directions).toEqual(["N", "NW", "NE"]);
        expect(directionsOfProperty("friend")).toBeUndefined();
    });

    test("22.5 degree directions use the cell of the nearest of E, N, W, S", () => {
        expect(cellOffset("SE")).toEqual({ c: 1, r: 1 });
        expect(cellOffset("SSE")).toEqual({ c: 0, r: 1 });
        expect(cellOffset("ENE")).toEqual({ c: 1, r: 0 });
        expect(cellOffset("NNW")).toEqual({ c: 0, r: -1 });
        expect(cellOffset("WSW").c).toBe(-1);
    });
});

describe("visual debugger: layout of the object graph", () => {

    test("linked list: head below the list, nodes in a row", () => {
        let result = layout(graph("L", ["L.head -> N1", "N1.next -> N2", "N2.next -> N3"]));
        expect(["L", "N1", "N2", "N3"].map(id => cellOf(result, id))).toEqual([[0, 0], [0, 1], [1, 1], [2, 1]]);
        let next = result.edges.find(e => e.from == "N1" && e.to == "N2")!;
        expect([next.fromAnchor, next.toAnchor, next.arrows, next.showLabel]).toEqual(["E", "W", "end", false]);
        let head = result.edges.find(e => e.from == "L")!;
        expect([head.fromAnchor, head.toAnchor]).toEqual(["S", "N"]);
    });

    test("list with first and last: the last node stays at the end of the row", () => {
        let result = layout(graph("L", ["L.first -> N1", "L.last -> N3", "N1.next -> N2", "N2.next -> N3"]));
        expect(["L", "N1", "N2", "N3"].map(id => cellOf(result, id))).toEqual([[0, 0], [0, 1], [1, 1], [2, 1]]);
        expect(result.edges.find(e => e.from == "L" && e.to == "N3")!.bend).toBe(0);
    });

    test("doubly linked list with first and last: pairs next/prev are lines without arrow heads", () => {
        let result = layout(graph("L", ["L.first -> N1", "L.last -> N3", "N1.next -> N2", "N2.next -> N3", "N3.prev -> N2", "N2.prev -> N1"]));
        expect(["N1", "N2", "N3"].map(id => cellOf(result, id))).toEqual([[0, 1], [1, 1], [2, 1]]);
        let n1n2 = result.edges.filter(e => [e.from, e.to].sort().join() == "N1,N2");
        expect(n1n2.length).toBe(1);
        expect(n1n2[0].arrows).toBe("none");
        expect(n1n2[0].label).toBe("next, prev");
    });

    test("binary tree: subtrees don't overlap or interleave, parents lie in the middle", () => {
        let edges: string[] = [];
        let add = (id: string, depth: number) => {
            if (depth == 3) return;
            edges.push(`${id}.left -> ${id}l`, `${id}.right -> ${id}r`);
            add(id + "l", depth + 1);
            add(id + "r", depth + 1);
        };
        add("t", 0);
        let result = layout(graph("t", edges));
        expectNoOverlaps(result);
        for (let edge of edges) {
            let [left, to] = edge.split(" -> ");
            let from = left.split(".")[0];
            let [fc, fr] = cellOf(result, from), [tc, tr] = cellOf(result, to);
            expect(tr).toBe(fr + 1);
            expect(left.endsWith("left") ? tc < fc : tc > fc).toBe(true);
        }
        let x = (id: string) => cellOf(result, id)[0];
        expect(x("t") - x("tl")).toBe(x("tr") - x("t"));
        // every node of the left subtree lies left of every node of the right subtree
        let ids = Array.from(result.positions.keys());
        let maxLeft = Math.max(...ids.filter(id => id.startsWith("tl")).map(x));
        let minRight = Math.min(...ids.filter(id => id.startsWith("tr")).map(x));
        expect(maxLeft).toBeLessThan(minRight);
    });

    test("tree with parent pointers: parent edges are merged with the child edges", () => {
        let result = layout(graph("r", ["r.left -> a", "a.parent -> r", "r.right -> b", "b.parent -> r"]));
        expect(cellOf(result, "a")).toEqual([-1, 1]);
        expect(cellOf(result, "b")).toEqual([1, 1]);
        expect(result.edges.length).toBe(2);
        expect(result.edges.every(e => e.arrows == "none")).toBe(true);
        let left = result.edges.find(e => e.to == "a" || e.from == "a")!;
        expect([left.from, left.fromAnchor, left.toAnchor]).toEqual(["r", "SW", "NE"]);
    });

    test("a tree entered in the middle (reference, start object) is laid out from its topmost ancestor", () => {
        let edges = ["r.left -> a", "a.parent -> r", "r.right -> b", "b.parent -> r", "a.left -> c", "c.parent -> a", "a.right -> d", "d.parent -> a",
            "b.left -> e", "e.parent -> b"];
        for (let result of [layout(graph("x", edges, [["p", "a"]])), layout(graph("a", edges))]) {
            let [rc, rr] = cellOf(result, "r"), [ac, ar] = cellOf(result, "a"), [bc, br] = cellOf(result, "b");
            expect([ar, br]).toEqual([rr + 1, rr + 1]);
            expect(ac).toBeLessThan(rc);
            expect(bc).toBeGreaterThan(rc);
            // b's subtree doesn't interleave with a's subtree
            expect(cellOf(result, "e")[0]).toBeGreaterThan(cellOf(result, "d")[0]);
            expectNoOverlaps(result);
        }
    });

    test("edges with the same source and target are merged, labels of structural edges only if they share an anchor", () => {
        let result = layout(graph("a", ["a.first -> b", "a.head -> b", "a.friend -> c"]));
        let ab = result.edges.find(e => e.to == "b")!;
        expect(ab.label).toBe("first, head");
        expect(ab.arrows).toBe("end");
        expect(ab.showLabel).toBe(false);
        // non-structural edges always show their label
        expect(result.edges.find(e => e.to == "c")!.showLabel).toBe(true);
    });

    test("non-structural edges: the nearest free cell, below before right", () => {
        let result = layout(graph("a", ["a.friend -> b", "a.partner -> c", "a.colleague -> d"]));
        expect(cellOf(result, "b")).toEqual([0, 1]);
        expect(cellOf(result, "c")).toEqual([1, 0]);
        expect(cellOf(result, "d")).toEqual([-1, 0]);
    });

    test("objects reached by non-structural edges get their structural neighbours placed structurally", () => {
        let result = layout(graph("p", ["p.owner -> L", "L.head -> N1", "N1.next -> N2"]));
        let [lc, lr] = cellOf(result, "L");
        expect(cellOf(result, "N1")).toEqual([lc, lr + 1]);
        expect(cellOf(result, "N2")).toEqual([lc + 1, lr + 1]);
        expectNoOverlaps(result);
    });

    test("elements of a list in a row below it", () => {
        let result = layout(graph("list", ["list[] -> a", "list[] -> b", "list[] -> c", "b.data -> d"]));
        expect(["a", "b", "c", "d"].map(id => cellOf(result, id))).toEqual([[0, 1], [1, 1], [2, 1], [1, 2]]);
    });

    test("self-loops are arcs at a corner, straight edges through other objects become curves", () => {
        let result = layout(graph("a", ["a.next -> a"]));
        let loop = result.edges[0];
        expect([loop.loop, loop.fromAnchor, loop.toAnchor, loop.showLabel]).toEqual([true, "NNE", "ENE", true]);

        let curved = layout(graph("a", ["a.next -> b", "b.next -> c", "a.friend -> c"]));
        expect(cellOf(curved, "c")).toEqual([2, 0]);
        expect(curved.edges.find(e => e.from == "a" && e.to == "c")!.bend).not.toBe(0);
        expect(curved.edges.find(e => e.from == "a" && e.to == "b")!.bend).toBe(0);
    });

    test("references: the start object first, then the objects of each reference right of everything", () => {
        let result = layout(graph("a", ["a.next -> b", "x.next -> y"], [["p", "b"], ["q", "x"]]));
        expect(cellOf(result, "x")).toEqual([2, 0]);
        expect(cellOf(result, "y")).toEqual([3, 0]);
        let labels = result.references.map(r => [r.target, r.side, r.labels.map(l => l.label).join()]);
        expect(labels).toEqual([["b", "N", "p"], ["x", "N", "q"]]);
    });

    test("references to the same object are stacked, another side if N is taken", () => {
        let result = layout(graph("c", ["c.parent -> p"], [["first", "c"], ["second", "c"]]));
        expect(result.references.length).toBe(1);
        let group = result.references[0];
        expect(group.labels.map(l => l.label)).toEqual(["first", "second"]);
        // the edge to the parent leaves c at N
        expect(group.side).toBe("W");
        expect(group.center.x).toBeLessThan(-1.5);
    });

    test("stability: the graph is translated by whole units to the previous center of gravity", () => {
        let result = layout(graph("L", ["L.head -> N1", "N1.next -> N2"]), { previousCenter: { x: 7.3, y: -2.6 } });
        let center = centerOfGravity(result.positions.values())!;
        expect(Math.abs(center.x - 7.3)).toBeLessThanOrEqual(0.5);
        expect(Math.abs(center.y + 2.6)).toBeLessThanOrEqual(0.5);
        for (let p of result.positions.values()) {
            expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true);
        }
        expect(cellOf(result, "N2")).toEqual([1, 1]);
    });

    test("pins: an edge the user arranged keeps the stored direction", () => {
        let result = layout(graph("L", ["L.head -> N1", "N1.next -> N2"]), {
            pins: [{ from: "N1", to: "N2", property: "next", direction: "S" }, { from: "L", to: "N1", property: "head", direction: "E" }]
        });
        expect(cellOf(result, "N1")).toEqual([1, 0]);
        expect(cellOf(result, "N2")).toEqual([1, 1]);
        let next = result.edges.find(e => e.from == "N1")!;
        expect([next.fromAnchor, next.toAnchor]).toEqual(["S", "N"]);
    });

    test("ribbons at the corners of an object (center at 0, 0, 3 x 2 units)", () => {
        let points = (corner: Parameters<typeof ribbonPolygon>[0]) => ribbonPolygon(corner, 0.12).map(p => [+p.x.toFixed(6), +p.y.toFixed(6)]);
        expect(points("top-left")).toEqual([[-1.2, -1], [-1.08, -1], [-1.5, -0.58], [-1.5, -0.7]]);
        expect(points("bottom-right")).toEqual([[1.2, 1], [1.08, 1], [1.5, 0.58], [1.5, 0.7]]);
        // 6 % of the height, but at least 2 pixels across the ribbon
        expect(ribbonWidth(28)).toBeCloseTo(0.12);
        expect(ribbonWidth(5) * 5 / Math.SQRT2).toBeCloseTo(2);
    });

    test("a large random graph is laid out without overlaps", () => {
        let edges: string[] = [];
        let random = 12345;
        let next = () => (random = (random * 1103515245 + 12345) % 2147483648) / 2147483648;
        let properties = ["next", "left", "right", "data", "friend", "parent", "other", "child", "prev"];
        for (let i = 0; i < 300; i++) {
            let from = "o" + Math.floor(next() * i);
            edges.push(`${from}.${properties[Math.floor(next() * properties.length)]} -> o${i + 1}`);
            if (next() < 0.3) edges.push(`o${i + 1}.${properties[Math.floor(next() * properties.length)]} -> o${Math.floor(next() * i)}`);
        }
        let result = layout(graph("o0", edges));
        expect(result.positions.size).toBe(301);
        expectNoOverlaps(result);
    });
});
