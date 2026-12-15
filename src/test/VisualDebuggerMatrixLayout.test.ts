import { describe, expect, test } from "vitest";
import type { Point } from "../compiler/common/debugger/visual/graph/GraphGeometry";
import type { MatrixEntry } from "../compiler/common/debugger/visual/matrix/AdjacencyMatrixExtractor";
import {
    circlePositions, classicalScaling, drawnEdges, EDGE_LENGTH, edgeShape, graphDistances, layoutMatrixGraph, loopDirection,
    neighborsOf, stress, targetDistances
} from "../compiler/common/debugger/visual/matrix/MatrixGraphLayout";

/** undirected edges a-b given as pairs */
function edges(...pairs: [number, number][]): { from: number, to: number }[] {
    return pairs.flatMap(([a, b]) => [{ from: a, to: b }, { from: b, to: a }]);
}

function distance(p: Point, q: Point): number {
    return Math.hypot(p.x - q.x, p.y - q.y);
}

function minDistance(positions: Point[]): number {
    let min = Infinity;
    for (let i = 0; i < positions.length; i++) {
        for (let j = i + 1; j < positions.length; j++) min = Math.min(min, distance(positions[i], positions[j]));
    }
    return min;
}

/** segments a-b and c-d cross (not just touch at a common end) */
function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
    let orientation = (p: Point, q: Point, r: Point) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    return orientation(a, b, c) * orientation(a, b, d) < 0 && orientation(c, d, a) * orientation(c, d, b) < 0;
}

function crossings(positions: Point[], pairs: [number, number][]): number {
    let count = 0;
    for (let i = 0; i < pairs.length; i++) {
        for (let j = i + 1; j < pairs.length; j++) {
            let [a, b] = pairs[i], [c, d] = pairs[j];
            if (a == c || a == d || b == c || b == d) continue;
            if (crosses(positions[a], positions[b], positions[c], positions[d])) count++;
        }
    }
    return count;
}

describe("adjacency matrix visualizer: layout (MatrixGraphLayout)", () => {

    test("graph distances and target distances; unconnected nodes get the distance of nodes a few edges apart", () => {
        let neighbors = neighborsOf(5, [...edges([0, 1], [1, 2]), { from: 3, to: 3 }]);
        expect(neighbors).toEqual([[1], [0, 2], [1], [], []]);
        let distances = graphDistances(neighbors);
        expect(distances[0]).toEqual([0, 1, 2, Infinity, Infinity]);
        let targets = targetDistances(distances);
        expect(targets[0][2]).toBe(2 * EDGE_LENGTH);
        // max. finite distance 2, sqrt(5) rounded up 3: min + 1
        expect(targets[0][3]).toBe(3 * EDGE_LENGTH);
    });

    test("circle: node 0 at the top, clockwise, neighbors EDGE_LENGTH apart", () => {
        let circle = circlePositions(6);
        expect(circle[0].x).toBeCloseTo(0);
        expect(circle[0].y).toBeLessThan(0);
        // clockwise on the screen (y downwards): node 1 to the right of node 0
        expect(circle[1].x).toBeGreaterThan(0);
        expect(distance(circle[0], circle[1])).toBeCloseTo(EDGE_LENGTH);
    });

    test("trivial graphs", () => {
        expect(layoutMatrixGraph(0, [])).toEqual([]);
        expect(layoutMatrixGraph(1, [])).toEqual([{ x: 0, y: 0 }]);
        let two = layoutMatrixGraph(2, edges([0, 1]));
        expect(distance(two[0], two[1])).toBeCloseTo(EDGE_LENGTH, 1);
    });

    test("nodes without edges lie on a circle", () => {
        let positions = layoutMatrixGraph(6, []);
        let radii = positions.map(p => Math.hypot(p.x, p.y));
        radii.forEach(r => expect(r).toBeCloseTo(radii[0], 1));
        expect(minDistance(positions)).toBeGreaterThan(EDGE_LENGTH * 0.8);
    });

    test("adjacent nodes are about EDGE_LENGTH apart, a path is stretched", () => {
        let pairs: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4]];
        let positions = layoutMatrixGraph(5, edges(...pairs));
        for (let [a, b] of pairs) {
            expect(distance(positions[a], positions[b])).toBeGreaterThan(EDGE_LENGTH * 0.85);
            expect(distance(positions[a], positions[b])).toBeLessThan(EDGE_LENGTH * 1.15);
        }
        expect(distance(positions[0], positions[4])).toBeGreaterThan(3 * EDGE_LENGTH);
    });

    test("a cycle whose nodes are numbered out of order is drawn without crossings", () => {
        let pairs: [number, number][] = [[0, 3], [3, 1], [1, 5], [5, 2], [2, 4], [4, 0]];
        let positions = layoutMatrixGraph(6, edges(...pairs));
        expect(crossings(positions, pairs)).toBe(0);
    });

    test("typical graphs of the classroom: no crossings where none are necessary, no overlapping nodes", () => {
        let graphs: { n: number, pairs: [number, number][] }[] = [
            // house of Nikolaus
            { n: 5, pairs: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4], [0, 2]] },
            // tree
            { n: 7, pairs: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]] },
            // ladder
            { n: 8, pairs: [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [0, 4], [1, 5], [2, 6], [3, 7]] },
            // complete graph K4 (planar)
            { n: 4, pairs: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] }
        ];
        for (let graph of graphs) {
            let positions = layoutMatrixGraph(graph.n, edges(...graph.pairs));
            expect(minDistance(positions), JSON.stringify(graph)).toBeGreaterThan(EDGE_LENGTH * 0.5);
            // K4 can't be drawn without crossing with straight edges and equal edge lengths; the others can
            if (graph.n != 4) expect(crossings(positions, graph.pairs), JSON.stringify(graph)).toBe(0);
        }
    });

    test("the layout is deterministic", () => {
        let e = edges([0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3]);
        expect(layoutMatrixGraph(6, e)).toEqual(layoutMatrixGraph(6, e));
    });

    test("classical scaling is skipped for degenerate (one-dimensional) targets", () => {
        expect(classicalScaling(targetDistances(graphDistances(neighborsOf(2, edges([0, 1])))))).toBeUndefined();
        let path = classicalScaling(targetDistances(graphDistances(neighborsOf(3, edges([0, 1], [1, 2])))));
        expect(path).toBeUndefined();
        let triangle = classicalScaling(targetDistances(graphDistances(neighborsOf(3, edges([0, 1], [1, 2], [2, 0])))));
        expect(triangle).toBeDefined();
        expect(distance(triangle![0], triangle![1])).toBeCloseTo(EDGE_LENGTH, 1);
    });

    test("new nodes: the previous positions are the start, fixed nodes don't move", () => {
        let e = edges([0, 1], [1, 2], [2, 3], [3, 0]);
        let first = layoutMatrixGraph(4, e);
        // nothing changed: (almost) nothing moves
        let again = layoutMatrixGraph(4, e, { previous: first });
        again.forEach((p, i) => expect(distance(p, first[i])).toBeLessThan(0.05));

        // a fifth node is added next to node 1: it is placed next to it, the others stay near their places
        let grown = layoutMatrixGraph(5, [...e, ...edges([1, 4])], { previous: first });
        expect(distance(grown[1], grown[4])).toBeLessThan(EDGE_LENGTH * 1.3);
        expect(minDistance(grown)).toBeGreaterThan(EDGE_LENGTH * 0.5);
        for (let i = 0; i < 4; i++) expect(distance(grown[i], first[i])).toBeLessThan(EDGE_LENGTH * 0.75);

        // node 0 has been dragged away: it stays there, its neighbors follow
        let dragged = first.map(p => ({ ...p }));
        dragged[0] = { x: first[0].x - 3, y: first[0].y - 3 };
        let afterDrag = layoutMatrixGraph(5, [...e, ...edges([1, 4])], { previous: dragged, fixed: new Set([0]) });
        expect(afterDrag[0]).toEqual(dragged[0]);
        expect(minDistance(afterDrag)).toBeGreaterThan(EDGE_LENGTH * 0.5);
    });

    test("stress is 0 for exact distances", () => {
        let targets = [[0, 4], [4, 0]];
        expect(stress([{ x: 0, y: 0 }, { x: 4, y: 0 }], targets)).toBe(0);
        expect(stress([{ x: 0, y: 0 }, { x: 2, y: 0 }], targets)).toBeGreaterThan(0);
    });
});

describe("adjacency matrix visualizer: edges (MatrixGraphLayout.drawnEdges)", () => {

    let entry = (from: number, to: number, weight: number = 1, marks: Partial<MatrixEntry> = {}): MatrixEntry =>
        ({ from: from, to: to, weight: weight, text: "" + weight, ...marks });
    let names = (i: number) => "ABCDEF"[i];

    test("undirected graph: one line per pair without arrow heads; weights as labels only in weighted graphs", () => {
        let data = { entries: [entry(0, 1), entry(1, 0), entry(1, 2), entry(2, 1)], weighted: false, directed: false };
        let drawn = drawnEdges(data, names);
        expect(drawn.map(e => [e.from, e.to, e.heads, e.bent, e.label])).toEqual([[0, 1, "none", false, undefined], [1, 2, "none", false, undefined]]);
        expect(drawn[0].tooltip).toBe("A — B");

        let weighted = drawnEdges({ entries: [entry(0, 1, 5), entry(1, 0, 5)], weighted: true, directed: false }, names);
        expect(weighted.map(e => [e.label, e.tooltip])).toEqual([["5", "A — B: 5"]]);
    });

    test("directed graph: arrows; both directions with the same weight: one line with two heads, different weights: two bent arrows", () => {
        // entries in the order of the matrix (row by row)
        let data = { entries: [entry(0, 1, 3), entry(1, 0, 3), entry(1, 2, 4), entry(2, 0, 1), entry(2, 1, 7)], weighted: true, directed: true };
        let drawn = drawnEdges(data, names);
        expect(drawn.map(e => [e.from, e.to, e.heads, e.bent, e.label])).toEqual([
            [0, 1, "both", false, "3"], [1, 2, "end", true, "4"], [2, 0, "end", false, "1"], [2, 1, "end", true, "7"]
        ]);
        expect(drawn.map(e => e.tooltip)).toEqual(["A ↔ B: 3", "B → C: 4", "C → A: 1", "C → B: 7"]);
        expect(new Set(drawn.map(e => e.id)).size).toBe(4);
    });

    test("self-loops; marks of the edge, of a merged line from either direction", () => {
        let data = {
            entries: [entry(0, 0, 2, { border: 0xff0000 }), entry(0, 1, 1), entry(1, 0, 1, { border: 0xff, fill: 0xff00 })],
            weighted: true, directed: false
        };
        let drawn = drawnEdges(data, names);
        expect(drawn.map(e => [e.loop, e.heads, e.border, e.fill])).toEqual([[true, "none", 0xff0000, undefined], [false, "none", 0xff, 0xff00]]);
        let directed = drawnEdges({ ...data, directed: true }, names);
        expect(directed[0].heads).toBe("end");
    });

    test("geometry: lines end at the node circles, bent arrows of opposite directions lie on different sides", () => {
        let from = { x: 0, y: 0 }, to = { x: 10, y: 0 };
        let line = edgeShape({ bent: false, loop: false }, from, to, 1, { x: 0, y: -1 });
        expect(line).toMatchObject({ kind: "line", p: { x: 1, y: 0 }, q: { x: 9, y: 0 }, middle: { x: 5, y: 0 } });
        let forth = edgeShape({ bent: true, loop: false }, from, to, 1, { x: 0, y: -1 });
        let back = edgeShape({ bent: true, loop: false }, to, from, 1, { x: 0, y: -1 });
        expect(Math.sign(forth.middle.y)).toBe(-Math.sign(back.middle.y));
        expect(distance(forth.p, from)).toBeCloseTo(1);
        let loop = edgeShape({ bent: false, loop: true }, from, to, 1, { x: 0, y: -1 });
        expect(loop.kind).toBe("cubic");
        expect(loop.middle.y).toBeLessThan(-1);
    });

    test("self-loops point away from the neighbors", () => {
        let positions = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 4 }];
        let direction = loopDirection(0, positions, [1, 2]);
        expect(direction.x).toBeLessThan(0);
        expect(direction.y).toBeLessThan(0);
        expect(loopDirection(0, [{ x: 0, y: 0 }], [])).toEqual({ x: 0, y: -1 });
    });
});
