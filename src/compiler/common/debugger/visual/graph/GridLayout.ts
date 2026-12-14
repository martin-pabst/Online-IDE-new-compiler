import { routeGraph } from "./EdgeRouting";
import {
    Cell, CELL_HEIGHT, CELL_WIDTH, cellKey, cellOffset, CellDirection, Direction, objectRect, Point, segmentIntersectsRect
} from "./GraphGeometry";
import type { GraphLayout, LayoutEdge, LayoutGraph, LayoutOptions, LayoutResult, Pin } from "./GraphLayout";

/** a subtree laid out relative to its root, which lies in cell (0, 0) */
type Shape = {
    cells: Map<string, string>;
    positions: Map<string, Cell>;
    /** leftmost and rightmost column of each row */
    rows: Map<number, { min: number, max: number }>;
};

/** a child's subtree within the subtree of its parent */
type PlacedChild = { shape: Shape, offset: Cell, axis: Cell };

type Tree = {
    root: string;
    /** the root was reached by a non-structural edge from this object */
    attachedTo?: string;
};

export function pinKey(from: string, to: string, property: string): string {
    return from + "\u0000" + to + "\u0000" + property;
}

export function centerOfGravity(positions: Iterable<Point>): Point | undefined {
    let x = 0, y = 0, n = 0;
    for (let p of positions) {
        x += p.x;
        y += p.y;
        n++;
    }
    return n == 0 ? undefined : { x: x / n, y: y / n };
}

/**
 * Layout of the object graph on a grid of cells, driven by the structural edges (edges whose field identifiers give
 * preferred directions, see PropertyDirections). See optimize_visual_debugger.md, "Layout algorithm" and A1 - A8.
 *
 * 1. Claiming: breadth-first traversal starting at the start object (at its topmost ancestor if it has a "parent", see
 *    #topAncestor). When an object is dequeued, each of its structural
 *    edges claims its target as a child (if the target has no parent yet); the children form a tree. An edge is a
 *    "shortcut" if its target can also be reached from its source by a path of other structural edges (e.g. "last"
 *    of a list whose nodes are linked by "next"): it only claims its target when the traversal reached the target in
 *    no other way, so that the last node of the list lies at the end of the row. Edges the user pinned (A15) are no
 *    shortcuts and are processed first.
 *    Then, in the order of claiming, every non-structural edge to an object without parent makes its target the root of
 *    a tree of its own, which is attached to the edge's source (A5). Afterwards trees for the objects the references
 *    point to are created (A6).
 * 2. Every tree is laid out bottom-up in a Reingold-Tilford-style pass (A3): a child's subtree is placed at the cell
 *    of the child's first preferred direction whose cell is still free (A1), then it is shifted outwards in whole
 *    cells until it doesn't collide with what is placed already: horizontally (in every row it has to lie beyond the
 *    parts placed already, so subtrees don't interleave) or vertically (no common cells). If a child on the other
 *    side had to be shifted as well, both are shifted by half, so that the parent stays in the middle. Elements of
 *    arrays/lists/sets are placed in a row below their container (A14).
 * 3. The trees are put on the grid: the start tree at cell (0, 0), a tree attached to an object at the free position
 *    nearest to it (A8: smallest manhattan distance, then fewest objects crossed by the edge, then below, then right),
 *    the trees of references right of everything placed so far.
 * 4. The graph is translated so that its center of gravity equals the one of the previous rendering (A6), and the
 *    edges are routed (EdgeRouting).
 */
export class StructuralGridLayout implements GraphLayout {

    readonly id = "structuralGrid";

    layout(graph: LayoutGraph, options: LayoutOptions = {}): LayoutResult {
        let placement = new GridPlacement(graph, options.pins ?? []);
        let cells = placement.run();

        let positions: Map<string, Point> = new Map();
        for (let [id, cell] of cells) positions.set(id, { x: cell.c * CELL_WIDTH, y: cell.r * CELL_HEIGHT });

        let origin: Point = { x: 0, y: 0 };
        let center = centerOfGravity(positions.values());
        if (options.previousCenter && center) {
            // whole units, so that the objects stay on grid lines
            origin = { x: Math.round(options.previousCenter.x - center.x) || 0, y: Math.round(options.previousCenter.y - center.y) || 0 };
            for (let p of positions.values()) {
                p.x += origin.x;
                p.y += origin.y;
            }
        }

        let routing = routeGraph(graph, positions, placement.anchorHints, options.pins);
        return { ...routing, positions: positions, origin: origin, anchorHints: placement.anchorHints };
    }
}

function shifted(base: Cell, k: number, axis: Cell): Cell {
    return { c: base.c + k * axis.c, r: base.r + k * axis.r };
}

function newShape(id: string): Shape {
    return {
        cells: new Map([[cellKey(0, 0), id]]),
        positions: new Map([[id, { c: 0, r: 0 }]]),
        rows: new Map([[0, { min: 0, max: 0 }]])
    };
}

function addToShape(shape: Shape, sub: Shape, offset: Cell) {
    for (let [id, cell] of sub.positions) {
        let c = cell.c + offset.c, r = cell.r + offset.r;
        shape.positions.set(id, { c: c, r: r });
        shape.cells.set(cellKey(c, r), id);
        let row = shape.rows.get(r);
        if (row) {
            row.min = Math.min(row.min, c);
            row.max = Math.max(row.max, c);
        } else {
            shape.rows.set(r, { min: c, max: c });
        }
    }
}

/**
 * Does the subtree, placed at offset, collide with the shape? Horizontally shifted subtrees have to lie beyond the
 * shape in every row they share with it (contours, as in Reingold-Tilford), vertically shifted ones must not share
 * cells with it.
 */
function collides(shape: Shape, sub: Shape, offset: Cell, axis: Cell): boolean {
    if (axis.c != 0) {
        for (let [r, extent] of sub.rows) {
            let row = shape.rows.get(r + offset.r);
            if (!row) continue;
            if (axis.c > 0 ? extent.min + offset.c <= row.max : extent.max + offset.c >= row.min) return true;
        }
        return false;
    }
    for (let cell of sub.positions.values()) {
        if (shape.cells.has(cellKey(cell.c + offset.c, cell.r + offset.r))) return true;
    }
    return false;
}

class GridPlacement {

    /** anchors (at the source) of the edges which placed their targets in a preferred direction */
    anchorHints: Map<string, Direction> = new Map();

    #objects: Set<string>;
    #out: Map<string, LayoutEdge[]> = new Map();
    #pins: Map<string, CellDirection> = new Map();

    #claimed: Set<string> = new Set();
    /** objects whose structural edges have been processed */
    #processed: Set<string> = new Set();
    #children: Map<string, LayoutEdge[]> = new Map();
    #claimOrder: string[] = [];
    #trees: Tree[] = [];
    /** limits the time spent on finding shortcuts in huge graphs */
    #shortcutBudget = 300000;

    constructor(private graph: LayoutGraph, pins: Pin[]) {
        this.#objects = new Set(graph.objects.map(o => o.id));
        for (let edge of graph.edges) {
            if (!this.#objects.has(edge.from) || !this.#objects.has(edge.to)) continue;
            let list = this.#out.get(edge.from);
            if (!list) this.#out.set(edge.from, list = []);
            list.push(edge);
        }
        for (let pin of pins) this.#pins.set(pinKey(pin.from, pin.to, pin.property), pin.direction);
    }

    #pin(edge: LayoutEdge): CellDirection | undefined {
        return this.#pins.get(pinKey(edge.from, edge.to, edge.property));
    }

    #directions(edge: LayoutEdge): Direction[] {
        let pin = this.#pin(edge);
        return pin ? [pin] : edge.preferred;
    }

    #isStructural(edge: LayoutEdge): boolean {
        return edge.element === true || this.#directions(edge).length > 0;
    }

    run(): Map<string, Cell> {
        // 1. claiming
        let scanned = 0;
        let scanNonStructuralEdges = () => {
            while (scanned < this.#claimOrder.length) {
                let id = this.#claimOrder[scanned++];
                for (let edge of this.#out.get(id) ?? []) {
                    if (!this.#isStructural(edge) && !this.#claimed.has(edge.to)) this.#claimRoot(edge.to, id);
                }
            }
        };
        let roots: string[] = [];
        if (this.graph.start && this.#objects.has(this.graph.start)) roots.push(this.graph.start);
        for (let reference of this.graph.references) roots.push(reference.target);
        // objects which nothing leads to (there shouldn't be any)
        for (let object of this.graph.objects) roots.push(object.id);
        for (let root of roots) {
            if (!this.#objects.has(root) || this.#claimed.has(root)) continue;
            this.#claimRoot(root);
            scanNonStructuralEdges();
        }

        // 2. and 3. layout of the trees, placement on the grid
        let grid: Map<string, string> = new Map();
        let cells: Map<string, Cell> = new Map();
        for (let tree of this.#trees) {
            let shape = this.#layoutSubtree(tree.root);
            let offset: Cell;
            if (cells.size == 0) {
                offset = { c: 0, r: 0 };
            } else if (tree.attachedTo && cells.has(tree.attachedTo)) {
                offset = this.#nearestFreePosition(shape, tree.attachedTo, grid, cells);
            } else {
                offset = this.#rightOfEverything(shape, cells);
            }
            for (let [id, cell] of shape.positions) {
                let c = { c: cell.c + offset.c, r: cell.r + offset.r };
                cells.set(id, c);
                grid.set(cellKey(c.c, c.r), id);
            }
        }
        return cells;
    }

    // ----------------------------- claiming --------------------------------------------

    /**
     * Objects with a parent (edge of meaning "up", e.g. "parent", whose target references the object by a structural
     * edge as well) lie below it: if an object starts a tree, the tree starts at its topmost ancestor which has no
     * place yet (e.g. a node in the middle of a binary tree that a reference points to), otherwise the parent and its
     * other children would be placed around the object.
     */
    #topAncestor(id: string): string {
        let visited: Set<string> = new Set([id]);
        let current = id;
        while (true) {
            // only real parents: they reference the object by a structural edge, too
            let child = current;
            let up = (this.#out.get(current) ?? []).find(edge => edge.meaning == "up" && this.#isStructural(edge)
                && !this.#claimed.has(edge.to) && !visited.has(edge.to)
                && (this.#out.get(edge.to) ?? []).some(back => back.to == child && this.#isStructural(back)));
            if (!up) return current;
            visited.add(up.to);
            current = up.to;
        }
    }

    #claimRoot(id: string, attachedTo?: string) {
        id = this.#topAncestor(id);
        this.#claimed.add(id);
        this.#claimOrder.push(id);
        this.#trees.push({ root: id, attachedTo: attachedTo });
        this.#growTree(id);
    }

    #claimChild(edge: LayoutEdge) {
        this.#claimed.add(edge.to);
        this.#claimOrder.push(edge.to);
        let children = this.#children.get(edge.from);
        if (!children) this.#children.set(edge.from, children = []);
        children.push(edge);
    }

    /** breadth-first traversal along structural edges; shortcuts claim only after everything else */
    #growTree(root: string) {
        let queue = [root];
        let deferred: LayoutEdge[] = [];
        while (true) {
            if (queue.length == 0) {
                let index = deferred.findIndex(edge => !this.#claimed.has(edge.to));
                if (index < 0) return;
                let edge = deferred.splice(index, 1)[0];
                this.#claimChild(edge);
                queue.push(edge.to);
                continue;
            }
            let id = queue.shift()!;
            this.#processed.add(id);
            let edges = (this.#out.get(id) ?? []).filter(edge => this.#isStructural(edge));
            // the user's arrangement first
            edges = edges.filter(edge => this.#pin(edge)).concat(edges.filter(edge => !this.#pin(edge)));
            for (let edge of edges) {
                if (this.#claimed.has(edge.to)) continue;
                if (!this.#pin(edge) && !edge.element && this.#isShortcut(edge)) {
                    deferred.push(edge);
                    continue;
                }
                this.#claimChild(edge);
                queue.push(edge.to);
            }
        }
    }

    /**
     * Can the edge's target be reached from its source by other structural edges, through objects whose edges haven't
     * been processed yet?
     */
    #isShortcut(edge: LayoutEdge): boolean {
        let target = edge.to;
        let visited: Set<string> = new Set([edge.from]);
        let stack: string[] = [];
        let follow = (id: string) => {
            for (let next of this.#out.get(id) ?? []) {
                if (!this.#isStructural(next) || visited.has(next.to)) continue;
                if (id == edge.from && next.to == target) continue;
                visited.add(next.to);
                stack.push(next.to);
            }
        };
        follow(edge.from);
        while (stack.length > 0) {
            if (--this.#shortcutBudget < 0) return false;
            let id = stack.pop()!;
            if (id == target) return true;
            if (this.#processed.has(id)) continue;
            follow(id);
        }
        return false;
    }

    // ----------------------------- layout of trees -------------------------------------

    #layoutSubtree(id: string): Shape {
        let placed: PlacedChild[] = [];
        let shape = newShape(id);
        let usedSlots: Set<string> = new Set();
        let lastElementColumn: number | undefined;

        for (let edge of this.#children.get(id) ?? []) {
            let sub = this.#layoutSubtree(edge.to);
            let base: Cell, axis: Cell, anchor: Direction | undefined;
            let isElement = edge.element === true && !this.#pin(edge);
            if (isElement) {
                // first element below the container, the next ones to the right of the previous one
                base = lastElementColumn === undefined ? { c: 0, r: 1 } : { c: lastElementColumn + 1, r: 1 };
                axis = { c: 1, r: 0 };
                anchor = lastElementColumn === undefined ? "S" : undefined;
            } else {
                let directions = this.#directions(edge);
                anchor = directions.find(d => {
                    let offset = cellOffset(d);
                    let key = cellKey(offset.c, offset.r);
                    return !usedSlots.has(key) && !shape.cells.has(key);
                }) ?? directions[0];
                base = cellOffset(anchor);
                axis = base.c != 0 ? { c: Math.sign(base.c), r: 0 } : { c: 0, r: Math.sign(base.r) };
            }

            let k = 0;
            while (collides(shape, sub, shifted(base, k, axis), axis)) k++;
            let child: PlacedChild = { shape: sub, offset: shifted(base, k, axis), axis: axis };

            if (k > 0 && axis.c != 0 && !isElement) {
                let balanced = this.#balance(id, placed, child, base, k);
                if (balanced) {
                    placed = balanced.placed;
                    child = balanced.child;
                    shape = balanced.shape;
                }
            }
            if (!placed.includes(child)) {
                placed.push(child);
                addToShape(shape, sub, child.offset);
            }
            usedSlots.add(cellKey(base.c, base.r));
            if (isElement) lastElementColumn = child.offset.c;
            if (anchor) this.anchorHints.set(edge.id, anchor);
        }
        return shape;
    }

    /**
     * A child had to be shifted outwards k cells: if there are siblings on the other side, both sides are shifted
     * ceil(k / 2) cells instead, so that the parent stays in the middle (binary trees). undefined: not possible.
     */
    #balance(id: string, placed: PlacedChild[], child: PlacedChild, base: Cell, k: number): { placed: PlacedChild[], child: PlacedChild, shape: Shape } | undefined {
        let isOpposite = (p: PlacedChild) => p.axis.r == 0 && p.axis.c == -child.axis.c;
        if (!placed.some(isOpposite)) return undefined;
        let j = Math.ceil(k / 2);
        let candidates = placed.map(p => isOpposite(p) ? { ...p, offset: shifted(p.offset, j, p.axis) } : p);
        candidates.push({ ...child, offset: shifted(base, j, child.axis) });
        let shape = newShape(id);
        for (let candidate of candidates) {
            if (collides(shape, candidate.shape, candidate.offset, candidate.axis)) return undefined;
            addToShape(shape, candidate.shape, candidate.offset);
        }
        return { placed: candidates, child: candidates[candidates.length - 1], shape: shape };
    }

    // ----------------------------- placement on the grid -------------------------------

    #fits(shape: Shape, offset: Cell, grid: Map<string, string>): boolean {
        for (let cell of shape.positions.values()) {
            if (grid.has(cellKey(cell.c + offset.c, cell.r + offset.r))) return false;
        }
        return true;
    }

    /**
     * Position for a tree whose root is the target of a non-structural edge (A8): the free cell nearest to the edge's
     * source (manhattan distance) where the whole tree fits; then the fewest objects crossed by the edge, then below,
     * then right.
     */
    #nearestFreePosition(shape: Shape, source: string, grid: Map<string, string>, cells: Map<string, Cell>): Cell {
        let s = cells.get(source)!;
        let sourceCenter: Point = { x: s.c * CELL_WIDTH, y: s.r * CELL_HEIGHT };
        // below before the same row before above, right before the same column before left
        let order = (v: number) => v > 0 ? 0 : v == 0 ? 1 : 2;
        let less = (a: number[], b: number[]) => {
            for (let i = 0; i < a.length; i++) {
                if (a[i] != b[i]) return a[i] < b[i];
            }
            return false;
        };
        for (let d = 1; d < 400; d++) {
            let best: { cell: Cell, key: number[] } | undefined;
            for (let dc = -d; dc <= d; dc++) {
                let rest = d - Math.abs(dc);
                for (let dr of rest == 0 ? [0] : [rest, -rest]) {
                    let cell = { c: s.c + dc, r: s.r + dr };
                    if (!this.#fits(shape, cell, grid)) continue;
                    let crossings = this.#crossings(sourceCenter, { x: cell.c * CELL_WIDTH, y: cell.r * CELL_HEIGHT }, source, cells);
                    let key = [crossings, order(dr), order(dc)];
                    if (!best || less(key, best.key)) best = { cell: cell, key: key };
                }
            }
            if (best) return best.cell;
        }
        return this.#rightOfEverything(shape, cells);
    }

    /** number of placed objects (other than the source) which the straight edge from p to q runs through */
    #crossings(p: Point, q: Point, source: string, cells: Map<string, Cell>): number {
        let count = 0;
        for (let [id, cell] of cells) {
            if (id == source) continue;
            if (segmentIntersectsRect(p, q, objectRect({ x: cell.c * CELL_WIDTH, y: cell.r * CELL_HEIGHT }))) count++;
        }
        return count;
    }

    /** right of the bounding box of the placed objects, top aligned */
    #rightOfEverything(shape: Shape, cells: Map<string, Cell>): Cell {
        let maxC = -Infinity, minR = Infinity;
        for (let cell of cells.values()) {
            maxC = Math.max(maxC, cell.c);
            minR = Math.min(minR, cell.r);
        }
        let shapeMinC = Infinity, shapeMinR = Infinity;
        for (let cell of shape.positions.values()) {
            shapeMinC = Math.min(shapeMinC, cell.c);
            shapeMinR = Math.min(shapeMinR, cell.r);
        }
        if (!Number.isFinite(maxC)) return { c: 0, r: 0 };
        return { c: maxC + 1 - shapeMinC, r: minR - shapeMinR };
    }
}
