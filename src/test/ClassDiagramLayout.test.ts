import { describe, expect, it } from "vitest";
import { LayoutEdge, LayoutNode, placeBoxes } from "../client/main/gui/diagrams/classdiagram/ClassDiagramLayout";

/**
 * Tests of the automatic placement of class boxes (lengths in cm).
 */

const gap = 1.6;
const options = { margin: 1, gapX: gap, gapY: gap, raster: 0.2, visibleWidth: 30, visibleHeight: 20 };

function box(width = 2.4, height = 0.8): LayoutNode {
    return { width, height, left: 0, top: 0, placed: false };
}

function placedBox(left: number, top: number, width = 2.4, height = 0.8): LayoutNode {
    return { width, height, left, top, placed: true };
}

const inheritance = (source: number, dest: number): LayoutEdge => ({ source, dest, type: "inheritance" });
const composition = (source: number, dest: number): LayoutEdge => ({ source, dest, type: "composition" });

const center = (n: LayoutNode) => n.left + n.width / 2;

/**
 * All boxes placed, the new ones on the raster and not closer than the gaps to any other box (boxes placed
 * before may be close to each other).
 */
function checkPlacement(nodes: LayoutNode[], placedBefore: boolean[] = nodes.map(() => false)) {
    nodes.forEach((a, i) => {
        expect(a.placed, `box ${i} placed`).toBe(true);
        if (placedBefore[i]) return;
        expect(Math.abs(a.left / 0.2 - Math.round(a.left / 0.2)), `box ${i} on the raster`).toBeLessThan(1e-6);
        expect(Math.abs(a.top / 0.2 - Math.round(a.top / 0.2)), `box ${i} on the raster`).toBeLessThan(1e-6);
        nodes.forEach((b, j) => {
            if (j == i) return;
            const tooClose = a.left < b.left + b.width + gap - 1e-6 && b.left < a.left + a.width + gap - 1e-6 &&
                a.top < b.top + b.height + gap - 1e-6 && b.top < a.top + a.height + gap - 1e-6;
            expect(tooClose, `boxes ${i} and ${j} keep their distance`).toBe(false);
        });
    });
}

describe("Class diagram layout", () => {

    it("puts a superclass centered above its subclasses", () => {
        const nodes = [box(3), box(), box(), box()];
        placeBoxes(nodes, [inheritance(1, 0), inheritance(2, 0), inheritance(3, 0)], options);
        checkPlacement(nodes);
        const [superclass, ...subclasses] = nodes;
        expect(superclass.top).toBe(1);
        for (const s of subclasses) expect(s.top).toBeCloseTo(superclass.top + superclass.height + gap);
        const middle = (Math.min(...subclasses.map(s => s.left)) + Math.max(...subclasses.map(s => s.left + s.width))) / 2;
        expect(Math.abs(center(superclass) - middle)).toBeLessThanOrEqual(0.2);
    });

    it("puts wholes above their parts and layers chains of relations", () => {
        // Spiel has Spielfeld, Spielfeld has Feld, Startfeld extends Feld
        const nodes = [box(), box(), box(), box()];
        placeBoxes(nodes, [composition(1, 0), composition(2, 1), inheritance(3, 2)], options);
        checkPlacement(nodes);
        expect(nodes[0].top).toBeLessThan(nodes[1].top);
        expect(nodes[1].top).toBeLessThan(nodes[2].top);
        expect(nodes[2].top).toBeLessThan(nodes[3].top);
    });

    it("handles cycles of compositions", () => {
        const nodes = [box(), box(), box()];
        placeBoxes(nodes, [composition(0, 1), composition(1, 0), composition(2, 2), composition(1, 2), composition(2, 0)], options);
        checkPlacement(nodes);
    });

    it("keeps placed boxes where they are", () => {
        const nodes = [placedBox(5, 3), box(), placedBox(1, 1)];
        placeBoxes(nodes, [inheritance(1, 0)], options);
        checkPlacement(nodes);
        expect(nodes[0]).toMatchObject({ left: 5, top: 3 });
        expect(nodes[2]).toMatchObject({ left: 1, top: 1 });
    });

    it("puts a new subclass below its superclass", () => {
        const nodes = [placedBox(8, 2, 3), box()];
        placeBoxes(nodes, [inheritance(1, 0)], options);
        checkPlacement(nodes);
        expect(nodes[1].top).toBeCloseTo(2 + 0.8 + gap);
        expect(center(nodes[1])).toBeCloseTo(center(nodes[0]), 0);
    });

    it("puts a new subclass next to its siblings if the place below the superclass is taken", () => {
        const nodes = [placedBox(8, 2, 3), placedBox(8.4, 4.4), box()];
        placeBoxes(nodes, [inheritance(1, 0), inheritance(2, 0)], options);
        checkPlacement(nodes);
        expect(nodes[2].top).toBeCloseTo(4.4);
    });

    it("adds a new subclass to the row of its siblings rather than below them", () => {
        // superclass with three subclasses in a row below it; the place centered below it is taken
        const nodes = [placedBox(10, 2, 3), placedBox(4, 4.4), placedBox(10.2, 4.4), placedBox(16.4, 4.4), box()];
        placeBoxes(nodes, [inheritance(1, 0), inheritance(2, 0), inheritance(3, 0), inheritance(4, 0)], options);
        checkPlacement(nodes, [true, true, true, true, false]);
        expect(nodes[4].top).toBeCloseTo(4.4);
    });

    it("places several new subclasses of a placed superclass next to each other", () => {
        const nodes = [placedBox(10, 2, 3), box(), box(), box()];
        placeBoxes(nodes, [inheritance(1, 0), inheritance(2, 0), inheritance(3, 0)], options);
        checkPlacement(nodes, [true, false, false, false]);
        for (const n of nodes.slice(1)) expect(n.top).toBeCloseTo(4.4);
    });

    it("puts a new superclass above its subclass, even above the top border", () => {
        const nodes = [placedBox(5, 1), box()];
        placeBoxes(nodes, [inheritance(0, 1)], options);
        checkPlacement(nodes);
        expect(nodes[1].top + nodes[1].height + gap).toBeCloseTo(1);
    });

    it("puts unrelated boxes near the top left corner", () => {
        const nodes = [box(), box(), box(), box()];
        placeBoxes(nodes, [], options);
        checkPlacement(nodes);
        expect(nodes[0]).toMatchObject({ left: 1, top: 1 });
        for (const n of nodes) {
            expect(n.left).toBeLessThan(10);
            expect(n.top).toBeLessThan(10);
        }
    });

    /** size of the diagram including its margins */
    const size = (nodes: LayoutNode[]) => ({
        width: Math.max(...nodes.map(n => n.left + n.width)) + 1,
        height: Math.max(...nodes.map(n => n.top + n.height)) + 1
    });

    it("splits a wide row of subclasses if the visible area is high and narrow", () => {
        const create = () => [box(3), ...Array.from({ length: 12 }, () => box(3, 3))];
        const edges = Array.from({ length: 12 }, (_, i) => inheritance(i + 1, 0));

        const portrait = create();
        placeBoxes(portrait, edges, { ...options, visibleWidth: 16, visibleHeight: 30 });
        checkPlacement(portrait);
        expect(size(portrait).width).toBeLessThanOrEqual(16);
        expect(size(portrait).height).toBeLessThanOrEqual(30);
        for (const n of portrait.slice(1)) expect(n.top).toBeGreaterThan(portrait[0].top);

        // enough space: all subclasses stay in one row
        const wide = create();
        placeBoxes(wide, edges, { ...options, visibleWidth: 60, visibleHeight: 20 });
        checkPlacement(wide);
        expect(new Set(wide.slice(1).map(n => n.top)).size).toBe(1);
    });

    it("spreads unrelated boxes according to the aspect ratio of the visible area", () => {
        for (const [visibleWidth, visibleHeight] of [[40, 10], [10, 40], [20, 20]]) {
            const nodes = Array.from({ length: 16 }, () => box(2.4, 2.4));
            placeBoxes(nodes, [], { ...options, visibleWidth, visibleHeight });
            checkPlacement(nodes);
            expect(size(nodes).width).toBeLessThanOrEqual(visibleWidth);
            expect(size(nodes).height).toBeLessThanOrEqual(visibleHeight);
        }
    });

    it("places random diagrams without overlaps", () => {
        for (let seed = 1; seed <= 20; seed++) {
            const random = mulberry32(seed);
            const nodes: LayoutNode[] = [];
            const count = 5 + Math.floor(random() * 25);
            for (let i = 0; i < count; i++) {
                const width = 1.6 + Math.round(random() * 15) * 0.2, height = 0.8 + Math.round(random() * 10) * 0.2;
                nodes.push(random() < 0.3 ? placedBox(1 + Math.round(random() * 100) * 0.2 * 3, 1 + i * 3, width, height) : box(width, height));
            }
            const edges: LayoutEdge[] = [];
            for (let i = 0; i < count * 1.2; i++) {
                edges.push({
                    source: Math.floor(random() * count), dest: Math.floor(random() * count),
                    type: ["inheritance", "realization", "composition"][Math.floor(random() * 3)]
                });
            }
            const copy = nodes.map(n => ({ ...n }));
            placeBoxes(nodes, edges, options);
            checkPlacement(nodes, copy.map(n => n.placed));
            nodes.forEach((n, i) => {
                if (copy[i].placed) expect(n).toEqual(copy[i]);
            });
            const again = copy.map(n => ({ ...n }));
            placeBoxes(again, edges, options);
            expect(again).toEqual(nodes);
        }
    });
});

function mulberry32(seed: number): () => number {
    return () => {
        seed |= 0; seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}
