import { describe, expect, it } from "vitest";
import { Point, Rectangle, routeArrows, RoutingArrow, RoutingInput } from "../client/main/gui/diagrams/classdiagram/Router";

/**
 * Tests of the router for the arrows of the class diagram. Coordinates are grid units.
 */

function arrow(source: number, dest: number, arrowType: string = "inheritance"): RoutingArrow {
    return {
        identifier: source + "(" + arrowType + ")" + dest,
        sourceRectangleIndex: source,
        destRectangleIndex: dest,
        arrowType,
        destinationIdentifier: "" + dest
    };
}

function route(rectangles: Rectangle[], arrows: RoutingArrow[], xMax = 120, yMax = 80): RoutingInput {
    const input: RoutingInput = {
        xMax, yMax, rectangles, arrows,
        distanceFromRectangles: 2, straightArrowSectionAfterRectangle: 2, slotDistance: 2
    };
    routeArrows(input);
    checkRoutes(input);
    return input;
}

/** side of the box the point lies on (0 = right, 1 = bottom, 2 = left, 3 = top), not counting corners */
function sideOf(r: Rectangle, p: Point): number | null {
    const betweenX = p.x > r.left && p.x < r.left + r.width;
    const betweenY = p.y > r.top && p.y < r.top + r.height;
    if (p.x == r.left + r.width && betweenY) return 0;
    if (p.y == r.top + r.height && betweenX) return 1;
    if (p.x == r.left && betweenY) return 2;
    if (p.y == r.top && betweenX) return 3;
    return null;
}

function gridPoints(corners: Point[]): Point[] {
    const points: Point[] = [{ ...corners[0] }];
    for (let i = 0; i + 1 < corners.length; i++) {
        const dx = Math.sign(corners[i + 1].x - corners[i].x), dy = Math.sign(corners[i + 1].y - corners[i].y);
        let { x, y } = corners[i];
        while (x != corners[i + 1].x || y != corners[i + 1].y) {
            x += dx; y += dy;
            points.push({ x, y });
        }
    }
    return points;
}

function checkRoutes(input: RoutingInput) {
    const byIdentifier = new Map(input.arrows.map(a => [a.identifier, a]));
    for (const a of input.arrows) {
        const p = a.points;
        const name = a.identifier;
        expect(p.length, name).toBeGreaterThanOrEqual(2);

        for (let i = 0; i + 1 < p.length; i++) {
            const dx = p[i + 1].x - p[i].x, dy = p[i + 1].y - p[i].y;
            expect((dx == 0) != (dy == 0), `${name}: segment ${i} is orthogonal and not empty`).toBe(true);
            if (i > 0) {
                const horizontal = dy == 0, previousHorizontal = p[i].y == p[i - 1].y;
                expect(horizontal != previousHorizontal, `${name}: corner ${i} is a bend`).toBe(true);
            }
        }

        const source = input.rectangles[a.sourceRectangleIndex];
        const dest = input.rectangles[a.destRectangleIndex];
        const first = p[0], last = p[p.length - 1];
        expect(sideOf(source, first), `${name} starts on its source box`).not.toBeNull();

        if (a.endsOnArrowWithIdentifier != null) {
            const other = byIdentifier.get(a.endsOnArrowWithIdentifier);
            expect(other.arrowType, `${name} ends on an arrow of its tree`).toBe(a.arrowType);
            expect(other.destRectangleIndex, `${name} ends on an arrow of its tree`).toBe(a.destRectangleIndex);
            expect(gridPoints(other.points).some(q => q.x == last.x && q.y == last.y), `${name} ends on ${other.identifier}`).toBe(true);
        } else {
            expect(sideOf(dest, last), `${name} ends on its destination box`).not.toBeNull();
        }

        for (const q of gridPoints(p)) {
            for (const r of input.rectangles) {
                const inside = q.x > r.left && q.x < r.left + r.width && q.y > r.top && q.y < r.top + r.height;
                expect(inside, `${name} passes (${q.x}, ${q.y}) inside a box`).toBe(false);
            }
        }
    }
}

describe("Class diagram router", () => {

    it("routes a straight arrow between boxes above each other", () => {
        const input = route([
            { left: 10, top: 30, width: 15, height: 5 },
            { left: 12, top: 10, width: 15, height: 5 }
        ], [arrow(0, 1)]);
        const p = input.arrows[0].points;
        expect(p.length).toBe(2);
        expect(p[0].y).toBe(30);
        expect(p[1].y).toBe(15);
    });

    it("routes a straight arrow between boxes that are close together", () => {
        const input = route([
            { left: 10, top: 30, width: 15, height: 5 },
            { left: 10, top: 10, width: 15, height: 17 }
        ], [arrow(0, 1)]);
        const p = input.arrows[0].points;
        expect(p.length).toBe(2);
        expect(p[0]).toEqual({ x: 17, y: 30 });   // middle of the side (17.5) rounded towards the start
        expect(p[1].y).toBe(27);
    });

    it("routes around a box in the way", () => {
        const input = route([
            { left: 10, top: 40, width: 10, height: 5 },
            { left: 10, top: 5, width: 10, height: 5 },
            { left: 5, top: 20, width: 20, height: 8 }
        ], [arrow(0, 1)]);
        expect(input.arrows[0].points.length).toBeGreaterThan(2);
    });

    it("draws arrows with the same type and destination as a tree with one arrowhead", () => {
        const input = route([
            { left: 40, top: 5, width: 20, height: 5 },
            { left: 10, top: 30, width: 14, height: 5 },
            { left: 43, top: 30, width: 14, height: 5 },
            { left: 76, top: 30, width: 14, height: 5 }
        ], [arrow(1, 0), arrow(2, 0), arrow(3, 0)]);
        const [a, b, c] = input.arrows;
        expect(b.endsOnArrowWithIdentifier).toBeUndefined();
        expect(b.points.length).toBe(2);
        expect(a.endsOnArrowWithIdentifier).toBeDefined();
        expect(c.endsOnArrowWithIdentifier).toBeDefined();
        // both junctions on one horizontal line ("bus")
        expect(a.points[a.points.length - 1].y).toBe(c.points[c.points.length - 1].y);
    });

    it("doesn't join arrows of different types", () => {
        const input = route([
            { left: 40, top: 5, width: 20, height: 5 },
            { left: 10, top: 30, width: 14, height: 5 },
            { left: 76, top: 30, width: 14, height: 5 }
        ], [arrow(1, 0, "inheritance"), arrow(2, 0, "composition")]);
        expect(input.arrows.every(a => a.endsOnArrowWithIdentifier == null)).toBe(true);
    });

    it("keeps ports of different arrows on the same side apart", () => {
        const input = route([
            { left: 30, top: 40, width: 20, height: 5 },
            { left: 5, top: 5, width: 12, height: 5 },
            { left: 34, top: 5, width: 12, height: 5 },
            { left: 63, top: 5, width: 12, height: 5 }
        ], [arrow(1, 0, "inheritance"), arrow(2, 0, "composition"), arrow(3, 0, "realization")]);
        const ends = input.arrows.map(a => a.points[a.points.length - 1]).filter(p => p.y == 40);
        for (const p of ends) {
            for (const q of ends) {
                if (p != q) expect(Math.abs(p.x - q.x)).toBeGreaterThanOrEqual(2);
            }
        }
    });

    it("routes an arrow from a box to itself", () => {
        const r = { left: 20, top: 20, width: 10, height: 5 };
        const input = route([r], [arrow(0, 0, "composition")]);
        const p = input.arrows[0].points;
        expect(sideOf(r, p[0])).not.toBe(sideOf(r, p[p.length - 1]));
    });

    it("ignores arrows to boxes that don't exist", () => {
        const input: RoutingInput = { xMax: 50, yMax: 50, rectangles: [{ left: 10, top: 10, width: 10, height: 5 }], arrows: [arrow(0, 3)] };
        routeArrows(input);
        expect(input.arrows[0].points).toEqual([]);
    });

    it("routes random diagrams", () => {
        for (let seed = 1; seed <= 10; seed++) {
            const random = mulberry32(seed);
            const rectangles: Rectangle[] = [];
            const columns = 6, rows = 5;
            for (let row = 0; row < rows; row++) {
                for (let column = 0; column < columns; column++) {
                    if (random() < 0.3) continue;
                    // cell of 25 x 20 grid units, box with a distance of at least 8 units to the next one
                    const width = 8 + Math.floor(random() * 10), height = 4 + Math.floor(random() * 6);
                    rectangles.push({
                        left: 5 + column * 25 + Math.floor(random() * (17 - width + 1)),
                        top: 5 + row * 20 + Math.floor(random() * (12 - height + 1)),
                        width, height
                    });
                }
            }
            const types = ["inheritance", "realization", "composition"];
            const arrows: RoutingArrow[] = [];
            const identifiers = new Set<string>();
            for (let i = 0; i < rectangles.length * 1.5; i++) {
                const a = arrow(Math.floor(random() * rectangles.length), Math.floor(random() * rectangles.length),
                    types[Math.floor(random() * types.length)]);
                if (!identifiers.has(a.identifier)) arrows.push(a);
                identifiers.add(a.identifier);
            }

            const start = performance.now();
            const input = route(rectangles, arrows, 160, 110);
            const time = performance.now() - start;
            expect(time, `seed ${seed}: ${arrows.length} arrows in ${time.toFixed(0)} ms`).toBeLessThan(3000);

            // deterministic
            const again = route(rectangles, arrows.map(a => ({ ...a, points: undefined })), 160, 110);
            expect(again.arrows.map(a => a.points)).toEqual(input.arrows.map(a => a.points));
        }
    }, 60_000); // ten diagrams take 5 s alone, longer beside the other workers in CI
});

function mulberry32(seed: number): () => number {
    return () => {
        seed |= 0; seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}
