import {
    anchorPoint, angleDifference, angleOf, angleOfVector, Direction, DIRECTIONS, directionVector, objectRect,
    oppositeDirection, Point, polylineIntersectsRect, Rect, rectsIntersect
} from "./GraphGeometry";
import type {
    LayoutEdge, LayoutGraph, LayoutReference, Pin, ReferenceSide, RoutedEdge, RoutedReferenceGroup, Routing
} from "./GraphLayout";
import { areOppositeMeanings } from "./PropertyDirections";

/** font size and line height of reference labels (units); the renderer uses the same values */
export const REFERENCE_FONT_SIZE = 0.42;
export const REFERENCE_LINE_HEIGHT = 0.55;
/** estimated average width of a character of a reference label (units) */
const REFERENCE_CHAR_WIDTH = 0.24;
/** distance of the labels from their object */
const REFERENCE_GAP = 0.45;

/** distance of the control points of a self-loop from its anchors */
const LOOP_SIZE = 1.1;
/** an anchor of a structural edge is kept if it deviates at most this much from the direction to the other object */
const MAX_ANCHOR_DEVIATION = 50;
/** geometric anchors deviate at most this much from the direction to the other object */
const MAX_GEOMETRIC_DEVIATION = 67.5;
/** penalty (degrees) per edge already using an anchor */
const ANCHOR_USAGE_PENALTY = 30;
/** curves around objects: tried distances of the apex from the straight line */
const BENDS = [1, 1.8, 2.6, 3.6, 4.8];
const OBSTACLE_MARGIN = 0.15;

const LOOP_CORNERS: [Direction, Direction][] = [["NNE", "ENE"], ["NNW", "WNW"], ["SSE", "ESE"], ["SSW", "WSW"]];

export type EdgePath =
    | { kind: "line", p: Point, q: Point }
    | { kind: "quadratic", p: Point, c: Point, q: Point }
    | { kind: "cubic", p: Point, c1: Point, c2: Point, q: Point };

/** control point of a curve whose apex lies bend units left of the line p -> q */
function bendControlPoint(p: Point, q: Point, bend: number): Point {
    let dx = q.x - p.x, dy = q.y - p.y;
    let length = Math.hypot(dx, dy) || 1;
    // left of the direction p -> q in screen coordinates
    let nx = dy / length, ny = -dx / length;
    return { x: (p.x + q.x) / 2 + 2 * bend * nx, y: (p.y + q.y) / 2 + 2 * bend * ny };
}

/** geometry of a routed edge between objects at the given positions */
export function edgePath(edge: RoutedEdge, from: Point, to: Point): EdgePath {
    let p = anchorPoint(from, edge.fromAnchor);
    let q = anchorPoint(to, edge.toAnchor);
    if (edge.loop) {
        let v1 = directionVector(edge.fromAnchor), v2 = directionVector(edge.toAnchor);
        return {
            kind: "cubic", p: p, q: q,
            c1: { x: p.x + v1.x * LOOP_SIZE, y: p.y + v1.y * LOOP_SIZE },
            c2: { x: q.x + v2.x * LOOP_SIZE, y: q.y + v2.y * LOOP_SIZE }
        };
    }
    if (edge.bend == 0) return { kind: "line", p: p, q: q };
    return { kind: "quadratic", p: p, c: bendControlPoint(p, q, edge.bend), q: q };
}

export function pointOnPath(path: EdgePath, t: number): Point {
    let u = 1 - t;
    switch (path.kind) {
        case "line": return { x: u * path.p.x + t * path.q.x, y: u * path.p.y + t * path.q.y };
        case "quadratic": return {
            x: u * u * path.p.x + 2 * u * t * path.c.x + t * t * path.q.x,
            y: u * u * path.p.y + 2 * u * t * path.c.y + t * t * path.q.y
        };
        case "cubic": {
            let a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
            return {
                x: a * path.p.x + b * path.c1.x + c * path.c2.x + d * path.q.x,
                y: a * path.p.y + b * path.c1.y + c * path.c2.y + d * path.q.y
            };
        }
    }
}

/** points along the path (n segments) */
export function samplePath(path: EdgePath, n: number = 12): Point[] {
    if (path.kind == "line") return [path.p, path.q];
    let points: Point[] = [];
    for (let i = 0; i <= n; i++) points.push(pointOnPath(path, i / n));
    return points;
}

/** the point before the end (start == false) or after the start (start == true) which gives the path's tangent there */
export function tangentPoint(path: EdgePath, start: boolean): Point {
    switch (path.kind) {
        case "line": return start ? path.q : path.p;
        case "quadratic": return path.c;
        case "cubic": return start ? path.c1 : path.c2;
    }
}

type EdgeGroup = {
    edges: LayoutEdge[];
    /** the line goes from a to b */
    a: string;
    b: string;
    forward: LayoutEdge[];
    backward: LayoutEdge[];
    /** the edge which placed its target (its anchor is preferred) */
    hinted?: LayoutEdge;
    structural: boolean;
    loop: boolean;
};

/**
 * Routes the edges of the graph between objects at the given positions (units) and places the labels of the
 * references (see optimize_visual_debugger.md, A2, A7, A8, A9):
 * - Edges between the same two objects are merged into one line labelled with all their property names. If there are
 *   edges in both directions, it gets arrow heads at both ends; pairs of structural edges with opposite meanings
 *   (next/prev, parent/child, ...) get none.
 * - A structural edge leaves its source at its preferred anchor (the one that placed its target, see anchorHints) and
 *   enters its target at the opposite anchor as long as these still face the other object; otherwise, and for
 *   non-structural edges, the anchors facing each other are used (avoiding anchors used by other edges).
 * - A straight edge which would run through another object becomes a curve around it, an edge from an object to
 *   itself a small arc at a corner.
 * - Labels of structural edges are only shown if several edges leave the object at the same anchor.
 * - The labels of the references to an object are stacked beside it (preferring N, then W, S, E), where they don't
 *   overlap objects, edges or other labels.
 */
export function routeGraph(graph: LayoutGraph, positions: Map<string, Point>, anchorHints: Map<string, Direction>,
    pins: Pin[] = []): Routing {

    let pinned: Map<string, Direction> = new Map(pins.map(pin => [pin.from + "\u0000" + pin.to + "\u0000" + pin.property, pin.direction]));
    let preferredOf = (edge: LayoutEdge): Direction[] => {
        let pin = pinned.get(edge.from + "\u0000" + edge.to + "\u0000" + edge.property);
        if (pin) return [pin];
        // elements of containers: the anchors are chosen geometrically (except the first one's, see anchorHints)
        return edge.element ? [] : edge.preferred;
    };
    let isStructural = (edge: LayoutEdge) => edge.element === true || preferredOf(edge).length > 0;

    // edges between the same objects
    let byPair: Map<string, LayoutEdge[]> = new Map();
    for (let edge of graph.edges) {
        if (!positions.has(edge.from) || !positions.has(edge.to)) continue;
        let key = edge.from <= edge.to ? edge.from + "\u0000" + edge.to : edge.to + "\u0000" + edge.from;
        let list = byPair.get(key);
        if (!list) byPair.set(key, list = []);
        list.push(edge);
    }
    let groups: EdgeGroup[] = [];
    for (let edges of byPair.values()) {
        let hinted = edges.find(edge => anchorHints.has(edge.id));
        let orientation = hinted ?? edges.find(isStructural) ?? edges[0];
        let a = orientation.from, b = orientation.to;
        groups.push({
            edges: edges, a: a, b: b, hinted: hinted,
            forward: edges.filter(edge => edge.from == a), backward: edges.filter(edge => edge.from != a),
            structural: edges.some(isStructural), loop: a == b
        });
    }
    // anchors which placed objects first, then the other structural edges, then the rest
    let rank = (g: EdgeGroup) => g.loop ? 3 : g.hinted ? 0 : g.structural ? 1 : 2;
    groups.sort((g1, g2) => rank(g1) - rank(g2));

    let usage: Map<string, number> = new Map();
    let usageOf = (id: string, anchor: Direction) => usage.get(id + "\u0000" + anchor) ?? 0;
    let use = (id: string, anchor: Direction) => usage.set(id + "\u0000" + anchor, usageOf(id, anchor) + 1);
    let geometricAnchor = (id: string, angle: number): Direction => {
        let best: Direction = DIRECTIONS[0], bestCost = Infinity;
        for (let d of DIRECTIONS) {
            let difference = angleDifference(angleOf(d), angle);
            if (difference > MAX_GEOMETRIC_DEVIATION) continue;
            let cost = difference + ANCHOR_USAGE_PENALTY * usageOf(id, d);
            if (cost < bestCost) {
                best = d;
                bestCost = cost;
            }
        }
        return best;
    };

    let routed: RoutedEdge[] = [];
    for (let group of groups) {
        let fromAnchor: Direction, toAnchor: Direction;
        if (group.loop) {
            let corner = LOOP_CORNERS.reduce((best, c) =>
                usageOf(group.a, c[0]) + usageOf(group.a, c[1]) < usageOf(group.a, best[0]) + usageOf(group.a, best[1]) ? c : best);
            [fromAnchor, toAnchor] = corner;
        } else {
            let pa = positions.get(group.a)!, pb = positions.get(group.b)!;
            let angle = angleOfVector(pb.x - pa.x, pb.y - pa.y);
            let preferred: Direction[] = [];
            if (group.hinted) preferred.push(anchorHints.get(group.hinted.id)!);
            for (let edge of group.forward) preferred.push(...preferredOf(edge));
            let structuralAnchor = preferred.find(d => angleDifference(angleOf(d), angle) <= MAX_ANCHOR_DEVIATION);
            if (structuralAnchor) {
                fromAnchor = structuralAnchor;
                let opposite = oppositeDirection(structuralAnchor);
                toAnchor = angleDifference(angleOf(opposite), angle + 180) <= MAX_ANCHOR_DEVIATION
                    ? opposite : geometricAnchor(group.b, angle + 180);
            } else {
                fromAnchor = geometricAnchor(group.a, angle);
                toAnchor = geometricAnchor(group.b, angle + 180);
            }
        }
        use(group.a, fromAnchor);
        use(group.b, toAnchor);

        let arrows: RoutedEdge["arrows"] = "end";
        if (group.backward.length > 0 && !group.loop) {
            let opposite = group.edges.every(isStructural)
                && group.forward.every(f => group.backward.some(b => areOppositeMeanings(f.meaning, b.meaning)))
                && group.backward.every(b => group.forward.some(f => areOppositeMeanings(f.meaning, b.meaning)));
            arrows = opposite ? "none" : "both";
        }
        let names: string[] = [];
        for (let edge of group.forward.concat(group.backward)) {
            if (!names.includes(edge.property)) names.push(edge.property);
        }
        routed.push({
            id: group.edges.map(edge => edge.id).join("|"), edgeIds: group.edges.map(edge => edge.id),
            from: group.a, to: group.b, fromAnchor: fromAnchor, toAnchor: toAnchor,
            label: names.join(", "), showLabel: true, arrows: arrows, structural: group.structural, bend: 0,
            loop: group.loop
        });
    }

    // labels of structural edges only if several edges leave the object at the same anchor
    for (let edge of routed) {
        if (edge.structural && !edge.loop) edge.showLabel = usageOf(edge.from, edge.fromAnchor) > 1;
    }

    // curves around objects in the way
    let obstacles: { id: string, rect: Rect, center: Point }[] = Array.from(positions.entries())
        .map(([id, center]) => ({ id: id, rect: objectRect(center, OBSTACLE_MARGIN), center: center }));
    for (let edge of routed) {
        if (edge.loop) continue;
        let from = positions.get(edge.from)!, to = positions.get(edge.to)!;
        let others = obstacles.filter(o => o.id != edge.from && o.id != edge.to);
        let hits = (bend: number) => {
            let points = samplePath(edgePath({ ...edge, bend: bend }, from, to), 16);
            return others.filter(o => polylineIntersectsRect(points, o.rect));
        };
        let straightHits = hits(0);
        if (straightHits.length == 0) continue;
        // first to the side away from the first object in the way
        let path = edgePath(edge, from, to);
        let p = (<{ p: Point }>path).p, q = (<{ q: Point }>path).q;
        let o = straightHits[0].center;
        let objectIsLeft = (q.x - p.x) * (o.y - p.y) - (q.y - p.y) * (o.x - p.x) < 0;
        let best = { bend: 0, hits: straightHits.length };
        for (let distance of BENDS) {
            for (let bend of objectIsLeft ? [-distance, distance] : [distance, -distance]) {
                let count = hits(bend).length;
                if (count < best.hits) best = { bend: bend, hits: count };
                if (count == 0) break;
            }
            if (best.hits == 0) break;
        }
        edge.bend = best.bend;
    }

    let references = placeReferenceLabels(graph.references, positions, routed);
    return { edges: routed, references: references };
}

/** labels of the references, stacked beside the objects they point to (A9) */
function placeReferenceLabels(references: LayoutReference[], positions: Map<string, Point>, edges: RoutedEdge[]): RoutedReferenceGroup[] {
    let byTarget: Map<string, LayoutReference[]> = new Map();
    for (let reference of references) {
        if (!positions.has(reference.target)) continue;
        let list = byTarget.get(reference.target);
        if (!list) byTarget.set(reference.target, list = []);
        list.push(reference);
    }

    let edgeLines = edges.map(edge => samplePath(edgePath(edge, positions.get(edge.from)!, positions.get(edge.to)!), 12));
    let placed: Rect[] = [];
    let groups: RoutedReferenceGroup[] = [];

    for (let [target, list] of byTarget) {
        let center = positions.get(target)!;
        let width = Math.max(...list.map(r => r.label.length)) * REFERENCE_CHAR_WIDTH + 0.2;
        let height = list.length * REFERENCE_LINE_HEIGHT;
        let w = 1.5, h = 1;
        let candidates: { side: ReferenceSide, center: Point, lineFrom: Point, lineTo: Point }[] = [
            { side: "N", center: { x: 0, y: -h - REFERENCE_GAP - height / 2 }, lineFrom: { x: 0, y: -h - REFERENCE_GAP }, lineTo: { x: 0, y: -h } },
            { side: "W", center: { x: -w - REFERENCE_GAP - width / 2, y: 0 }, lineFrom: { x: -w - REFERENCE_GAP, y: 0 }, lineTo: { x: -w, y: 0 } },
            { side: "S", center: { x: 0, y: h + REFERENCE_GAP + height / 2 }, lineFrom: { x: 0, y: h + REFERENCE_GAP }, lineTo: { x: 0, y: h } },
            { side: "E", center: { x: w + REFERENCE_GAP + width / 2, y: 0 }, lineFrom: { x: w + REFERENCE_GAP, y: 0 }, lineTo: { x: w, y: 0 } }
        ];
        let best: { candidate: typeof candidates[0], rect: Rect, conflicts: number } | undefined;
        for (let candidate of candidates) {
            let rect: Rect = {
                left: center.x + candidate.center.x - width / 2, right: center.x + candidate.center.x + width / 2,
                top: center.y + candidate.center.y - height / 2, bottom: center.y + candidate.center.y + height / 2
            };
            // the dashed line is horizontal or vertical: a thin rectangle
            let x1 = center.x + candidate.lineFrom.x, y1 = center.y + candidate.lineFrom.y;
            let x2 = center.x + candidate.lineTo.x, y2 = center.y + candidate.lineTo.y;
            let lineRect: Rect = {
                left: Math.min(x1, x2) - 0.05, right: Math.max(x1, x2) + 0.05,
                top: Math.min(y1, y2) - 0.05, bottom: Math.max(y1, y2) + 0.05
            };
            let conflicts = 0;
            for (let [id, p] of positions) {
                if (id != target && rectsIntersect(rect, objectRect(p, 0.1))) conflicts++;
            }
            for (let other of placed) {
                if (rectsIntersect(rect, other)) conflicts++;
            }
            for (let points of edgeLines) {
                if (polylineIntersectsRect(points, rect) || polylineIntersectsRect(points, lineRect)) conflicts++;
            }
            if (!best || conflicts < best.conflicts) best = { candidate: candidate, rect: rect, conflicts: conflicts };
            if (conflicts == 0) break;
        }
        placed.push(best!.rect);
        groups.push({
            target: target, labels: list.map(r => ({ key: r.key, label: r.label })), side: best!.candidate.side,
            center: best!.candidate.center, width: width, height: height,
            lineFrom: best!.candidate.lineFrom, lineTo: best!.candidate.lineTo
        });
    }
    return groups;
}
