/**
 * Layout of the graph of the adjacency matrix visualizer (see adjacency_matrix_visualizer.md): pure functions without
 * DOM, unit-tested in src/test/VisualDebuggerMatrixLayout.test.ts.
 *
 * Positions come from stress majorization (as "neato" of Graphviz): the drawing distance of two nodes should be
 * proportional to their graph-theoretic distance (number of edges, directions and weights don't matter). It is
 * deterministic. Without previous positions it starts from a circle (node 0 at the top, clockwise) and from classical
 * multidimensional scaling and takes the better result (the circle if it is about as good: it is the familiar textbook
 * picture). With previous positions (the node count changed) it starts from them, so that the picture stays similar;
 * nodes the user has dragged don't move.
 *
 * Coordinates are units (see ObjectGraphRenderer: one unit is 28 pixels at zoom 1).
 */
import type { Point } from "../graph/GraphGeometry";
import type { AdjacencyMatrixData, MatrixEntry } from "./AdjacencyMatrixExtractor";

/** drawing distance of adjacent nodes (units), default of MatrixLayoutOptions.edgeLength */
export const EDGE_LENGTH = 4;

const MAX_ITERATIONS = 500;
/** convergence: no node moves more than this (units; 0.06 pixels at zoom 1) */
const EPSILON = 2e-3;
/** the circle wins against classical scaling unless that has clearly less stress */
const CIRCLE_PREFERENCE = 1.03;

export type MatrixLayoutOptions = {
    /** positions of the previous layout (index = node); undefined or missing entries: new nodes */
    previous?: (Point | undefined)[];
    /** nodes which don't move (dragged by the user); only effective if they have a previous position */
    fixed?: Set<number>;
    /** drawing distance of adjacent nodes (default: EDGE_LENGTH); larger nodes need more */
    edgeLength?: number;
};

/** undirected neighbors of each node (self-loops ignored) */
export function neighborsOf(n: number, entries: { from: number, to: number }[]): number[][] {
    let sets: Set<number>[] = Array.from({ length: n }, () => new Set<number>());
    for (let e of entries) {
        if (e.from == e.to || e.from >= n || e.to >= n) continue;
        sets[e.from].add(e.to);
        sets[e.to].add(e.from);
    }
    return sets.map(s => Array.from(s).sort((a, b) => a - b));
}

/** numbers of edges on shortest paths (breadth-first search from each node); Infinity: not connected */
export function graphDistances(neighbors: number[][]): number[][] {
    let n = neighbors.length;
    return neighbors.map((_, start) => {
        let distance: number[] = new Array(n).fill(Infinity);
        distance[start] = 0;
        let queue = [start];
        for (let k = 0; k < queue.length; k++) {
            let node = queue[k];
            for (let next of neighbors[node]) {
                if (distance[next] == Infinity) {
                    distance[next] = distance[node] + 1;
                    queue.push(next);
                }
            }
        }
        return distance;
    });
}

/**
 * Target drawing distances: graph distance * edge length. Nodes that aren't connected get the distance of nodes a few
 * edges apart (not of the farthest ones: isolated nodes would end up far away from a long path).
 */
export function targetDistances(distances: number[][], edgeLength: number = EDGE_LENGTH): number[][] {
    let n = distances.length;
    let maxFinite = 1;
    for (let row of distances) for (let d of row) if (d != Infinity) maxFinite = Math.max(maxFinite, d);
    let unconnected = Math.min(maxFinite, Math.ceil(Math.sqrt(n))) + 1;
    return distances.map(row => row.map(d => (d == Infinity ? unconnected : d) * edgeLength));
}

/** node 0 at the top, the others clockwise; neighbors on the circle have the distance edgeLength */
export function circlePositions(n: number, edgeLength: number = EDGE_LENGTH): Point[] {
    if (n == 1) return [{ x: 0, y: 0 }];
    let radius = n == 2 ? edgeLength / 2 : edgeLength / (2 * Math.sin(Math.PI / n));
    return Array.from({ length: n }, (_, i) => {
        let angle = -Math.PI / 2 + 2 * Math.PI * i / n;
        return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
    });
}

/** sum of the weighted squared differences between drawing distances and target distances */
export function stress(positions: Point[], targets: number[][]): number {
    let sum = 0;
    for (let i = 0; i < positions.length; i++) {
        for (let j = i + 1; j < positions.length; j++) {
            let d = Math.hypot(positions[i].x - positions[j].x, positions[i].y - positions[j].y);
            let t = targets[i][j];
            sum += (d - t) * (d - t) / (t * t);
        }
    }
    return sum;
}

/**
 * Stress majorization, one node at a time (localized SMACOF): each node moves to the weighted mean of the places where
 * its distances to the other nodes would be right. Converges monotonically; fixed nodes don't move.
 */
export function majorize(start: Point[], targets: number[][], fixed: (i: number) => boolean): Point[] {
    let positions = start.map(p => ({ x: p.x, y: p.y }));
    let n = positions.length;
    let weights = targets.map(row => row.map(t => 1 / (t * t)));
    for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
        let maxMove = 0;
        for (let i = 0; i < n; i++) {
            if (fixed(i)) continue;
            let p = positions[i];
            let sx = 0, sy = 0, sw = 0;
            for (let j = 0; j < n; j++) {
                if (j == i) continue;
                let q = positions[j];
                let dx = p.x - q.x, dy = p.y - q.y;
                let d = Math.hypot(dx, dy);
                if (d < 1e-9) {
                    // same place: push apart in a direction that depends on the pair only
                    let angle = (i * 7 + j * 13) * 2.399963;
                    dx = Math.cos(angle);
                    dy = Math.sin(angle);
                    d = 1;
                }
                let t = targets[i][j];
                let w = weights[i][j];
                sx += w * (q.x + t * dx / d);
                sy += w * (q.y + t * dy / d);
                sw += w;
            }
            if (sw == 0) continue;
            let x = sx / sw, y = sy / sw;
            maxMove = Math.max(maxMove, Math.abs(x - p.x) + Math.abs(y - p.y));
            p.x = x;
            p.y = y;
        }
        if (maxMove < EPSILON) break;
    }
    return positions;
}

/** largest eigenvalue and its eigenvector of a symmetric matrix (power iteration, shifted so that it's the largest, not the one with the largest absolute value) */
function dominantEigen(matrix: number[][], start: number[]): { value: number, vector: number[] } {
    let n = matrix.length;
    let shift = Math.max(...matrix.map(row => row.reduce((sum, v) => sum + Math.abs(v), 0)));
    let v = start.slice();
    let normalize = (u: number[]) => {
        let length = Math.hypot(...u) || 1;
        return u.map(x => x / length);
    };
    v = normalize(v);
    let value = 0;
    for (let iteration = 0; iteration < 300; iteration++) {
        let w = matrix.map((row, i) => row.reduce((sum, m, j) => sum + m * v[j], 0) + shift * v[i]);
        let next = normalize(w);
        value = w.reduce((sum, x, i) => sum + x * v[i], 0) - shift;
        let change = next.reduce((sum, x, i) => sum + Math.abs(x - v[i]), 0);
        v = next;
        if (change < 1e-9 * n) break;
    }
    return { value: value, vector: v };
}

/**
 * Classical multidimensional scaling: positions whose distances approximate the targets best in the least squares sense
 * of the double centered squared distances. undefined: the targets are essentially one-dimensional or less.
 */
export function classicalScaling(targets: number[][]): Point[] | undefined {
    let n = targets.length;
    if (n < 3) return undefined;
    let squared = targets.map(row => row.map(t => t * t));
    let rowMeans = squared.map(row => row.reduce((a, b) => a + b, 0) / n);
    let mean = rowMeans.reduce((a, b) => a + b, 0) / n;
    let b = squared.map((row, i) => row.map((s, j) => -0.5 * (s - rowMeans[i] - rowMeans[j] + mean)));

    let first = dominantEigen(b, Array.from({ length: n }, (_, i) => Math.cos(i * 2.399963 + 0.5)));
    if (first.value <= 1e-6) return undefined;
    let deflated = b.map((row, i) => row.map((m, j) => m - first.value * first.vector[i] * first.vector[j]));
    let second = dominantEigen(deflated, Array.from({ length: n }, (_, i) => Math.sin(i * 2.399963 + 0.5)));
    if (second.value <= first.value * 1e-3) return undefined;
    let sx = Math.sqrt(first.value), sy = Math.sqrt(second.value);
    return first.vector.map((x, i) => ({ x: x * sx, y: second.vector[i] * sy }));
}

function centered(positions: Point[]): Point[] {
    if (positions.length == 0) return positions;
    let cx = positions.reduce((s, p) => s + p.x, 0) / positions.length;
    let cy = positions.reduce((s, p) => s + p.y, 0) / positions.length;
    return positions.map(p => ({ x: p.x - cx, y: p.y - cy }));
}

/**
 * Start positions of nodes without previous position: next to their neighbors that have one, otherwise around the
 * nodes that have one
 */
function completePositions(previous: (Point | undefined)[], n: number, neighbors: number[][], edgeLength: number): Point[] {
    let placed = previous.slice(0, n).filter((p): p is Point => p !== undefined);
    if (placed.length == 0) return circlePositions(n, edgeLength);
    let cx = placed.reduce((s, p) => s + p.x, 0) / placed.length;
    let cy = placed.reduce((s, p) => s + p.y, 0) / placed.length;
    let radius = Math.max(...placed.map(p => Math.hypot(p.x - cx, p.y - cy))) + edgeLength;
    let result: (Point | undefined)[] = Array.from({ length: n }, (_, i) => previous[i]);
    for (let i = 0; i < n; i++) {
        if (result[i]) continue;
        let angle = i * 2.399963;
        let known = neighbors[i].map(j => result[j]).filter((p): p is Point => p !== undefined);
        if (known.length > 0) {
            let x = known.reduce((s, p) => s + p.x, 0) / known.length;
            let y = known.reduce((s, p) => s + p.y, 0) / known.length;
            result[i] = { x: x + edgeLength * Math.cos(angle), y: y + edgeLength * Math.sin(angle) };
        } else {
            result[i] = { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
        }
    }
    return <Point[]>result;
}

/**
 * Positions of the nodes 0..n-1 (index = node)
 */
export function layoutMatrixGraph(n: number, entries: { from: number, to: number }[], options: MatrixLayoutOptions = {}): Point[] {
    if (n == 0) return [];
    let edgeLength = options.edgeLength ?? EDGE_LENGTH;
    let neighbors = neighborsOf(n, entries);
    let targets = targetDistances(graphDistances(neighbors), edgeLength);
    let previous = options.previous?.slice(0, n) ?? [];

    if (previous.some(p => p !== undefined)) {
        let fixed = (i: number) => previous[i] !== undefined && (options.fixed?.has(i) ?? false);
        return majorize(completePositions(previous, n, neighbors, edgeLength), targets, fixed);
    }

    let free = () => false;
    let best = majorize(circlePositions(n, edgeLength), targets, free);
    let scaled = classicalScaling(targets);
    if (scaled) {
        let candidate = majorize(scaled, targets, free);
        if (stress(candidate, targets) * CIRCLE_PREFERENCE < stress(best, targets)) best = candidate;
    }
    return centered(best);
}

// ------------------------------- edges ---------------------------------------------------

export type DrawnEdge = {
    /** stays the same as long as the edge connects the same nodes in the same way */
    id: string;
    from: number;
    to: number;
    /** arrow heads: at the target, at both ends or none (undirected graph) */
    heads: "end" | "both" | "none";
    /** two arrows between the same nodes (different weights) are bent, each to the left of its direction */
    bent: boolean;
    loop: boolean;
    /** weight (weighted graphs only) */
    label?: string;
    tooltip: string;
    /** marks of the program: border = color of the line, fill = color of the label */
    border?: number;
    fill?: number;
};

/**
 * How the entries are drawn: an undirected graph has lines without arrow heads. In a directed graph, edges a -> b and
 * b -> a with the same weight are one line with arrow heads at both ends, with different weights two bent arrows.
 * @param nameOf caption of a node in tooltips
 */
export function drawnEdges(data: Pick<AdjacencyMatrixData, "entries" | "weighted" | "directed">, nameOf: (index: number) => string): DrawnEdge[] {
    let byCell: Map<string, MatrixEntry> = new Map();
    for (let e of data.entries) byCell.set(e.from + "," + e.to, e);
    let label = (e: MatrixEntry) => data.weighted ? e.text : undefined;
    let tooltip = (e: MatrixEntry, arrow: string) => `${nameOf(e.from)} ${arrow} ${nameOf(e.to)}` + (data.weighted ? `: ${e.text}` : "");

    let edges: DrawnEdge[] = [];
    for (let e of data.entries) {
        if (e.from == e.to) {
            edges.push({
                id: `loop${e.from}`, from: e.from, to: e.to, heads: data.directed ? "end" : "none", bent: false, loop: true,
                label: label(e), tooltip: tooltip(e, data.directed ? "→" : "—"), border: e.border, fill: e.fill
            });
            continue;
        }
        let back = byCell.get(e.to + "," + e.from);
        if (!data.directed || (back && back.weight === e.weight)) {
            // one line for both directions: drawn once, from the smaller index
            if (back && e.from > e.to) continue;
            let both = back !== undefined && data.directed;
            edges.push({
                id: `${e.from}-${e.to}${both ? "b" : ""}`, from: e.from, to: e.to, heads: !data.directed ? "none" : both ? "both" : "end",
                bent: false, loop: false, label: label(e), tooltip: tooltip(e, !data.directed ? "—" : both ? "↔" : "→"),
                border: e.border ?? back?.border, fill: e.fill ?? back?.fill
            });
            continue;
        }
        edges.push({
            id: `${e.from}>${e.to}${back ? "c" : ""}`, from: e.from, to: e.to, heads: "end", bent: back !== undefined, loop: false,
            label: label(e), tooltip: tooltip(e, "→"), border: e.border, fill: e.fill
        });
    }
    return edges;
}

// ------------------------------- geometry of edges ---------------------------------------

export type EdgeShape =
    | { kind: "line", p: Point, q: Point, middle: Point }
    | { kind: "quadratic", p: Point, c: Point, q: Point, middle: Point }
    | { kind: "cubic", p: Point, c1: Point, c2: Point, q: Point, middle: Point };

/**
 * Path of an edge between two node circles (radius r)
 * @param outward direction of a self-loop (unit vector)
 */
export function edgeShape(edge: Pick<DrawnEdge, "bent" | "loop">, from: Point, to: Point, r: number, outward: Point): EdgeShape {
    if (edge.loop) {
        let angle = Math.atan2(outward.y, outward.x);
        let at = (a: number, distance: number): Point => ({ x: from.x + distance * Math.cos(a), y: from.y + distance * Math.sin(a) });
        let reach = r + 1.4;
        let p = at(angle - 0.45, r), q = at(angle + 0.45, r);
        let c1 = at(angle - 0.75, reach), c2 = at(angle + 0.75, reach);
        // apex of the cubic curve
        let middle = { x: (p.x + 3 * c1.x + 3 * c2.x + q.x) / 8, y: (p.y + 3 * c1.y + 3 * c2.y + q.y) / 8 };
        return { kind: "cubic", p: p, c1: c1, c2: c2, q: q, middle: middle };
    }
    let dx = to.x - from.x, dy = to.y - from.y;
    let length = Math.hypot(dx, dy) || 1;
    let ux = dx / length, uy = dy / length;
    if (!edge.bent) {
        let p = { x: from.x + ux * r, y: from.y + uy * r }, q = { x: to.x - ux * r, y: to.y - uy * r };
        return { kind: "line", p: p, q: q, middle: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } };
    }
    // control point to the left of the direction (screen coordinates: y downwards)
    let offset = Math.min(length * 0.25, 1.5);
    let c = { x: (from.x + to.x) / 2 + uy * offset, y: (from.y + to.y) / 2 - ux * offset };
    let towards = (a: Point, b: Point): Point => {
        let l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        return { x: a.x + (b.x - a.x) / l * r, y: a.y + (b.y - a.y) / l * r };
    };
    let p = towards(from, c), q = towards(to, c);
    let middle = { x: 0.25 * p.x + 0.5 * c.x + 0.25 * q.x, y: 0.25 * p.y + 0.5 * c.y + 0.25 * q.y };
    return { kind: "quadratic", p: p, c: c, q: q, middle: middle };
}

/** point from which the path arrives at its end (start = false) resp. leaves its start (start = true) */
export function tangentPointOf(shape: EdgeShape, start: boolean): Point {
    switch (shape.kind) {
        case "line": return start ? shape.q : shape.p;
        case "quadratic": return shape.c;
        case "cubic": return start ? shape.c1 : shape.c2;
    }
}

/**
 * Direction of the self-loop of a node: away from the center of its neighbors, or away from the center of the graph
 * if it has none (or they are all around it)
 */
export function loopDirection(index: number, positions: Point[], neighbors: number[]): Point {
    let p = positions[index];
    let others = neighbors.filter(j => j != index).map(j => positions[j]).filter(q => q !== undefined);
    let away = (centers: Point[]): Point | undefined => {
        if (centers.length == 0) return undefined;
        let cx = centers.reduce((s, q) => s + q.x, 0) / centers.length;
        let cy = centers.reduce((s, q) => s + q.y, 0) / centers.length;
        let dx = p.x - cx, dy = p.y - cy, length = Math.hypot(dx, dy);
        return length < 1e-6 ? undefined : { x: dx / length, y: dy / length };
    };
    return away(others) ?? away(positions.filter(q => q !== undefined)) ?? { x: 0, y: -1 };
}
