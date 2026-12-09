/**
 * Router for the arrows of the class diagram. It runs in a web worker (RouterWorker.ts), started by
 * ClassDiagram.updateArrows.
 *
 * All coordinates are grid units (DiagramUnitCm = 0.2 cm). Every arrow is an orthogonal polyline. The arrows
 * are routed one after another, each by an A* search on the grid:
 *
 *  - A search state is a grid point together with the direction in which the route arrived there, so every
 *    bend can cost extra.
 *  - The search starts at all ports of the source box at once and ends at any port of the destination box, so
 *    it chooses the sides and the positions of both ends itself. A port is a grid point on a side of a box.
 *    The route leaves it perpendicular to the side and keeps straight for stubLength units (the "stub"), so
 *    that the search proper starts outside the box's margin.
 *  - Class boxes are obstacles. Grid points next to them (closer than distanceFromRectangles) cost extra, so
 *    routes keep their distance unless there is no room. Running on top of an arrow that was routed before
 *    costs a lot, crossing it costs less.
 *  - Inheritance (and realization) arrows with the same destination form a tree with one arrowhead (UML
 *    "shared target style"): an arrow may end perpendicularly on an arrow of its tree (junction) instead of at
 *    a port.
 *
 * Of several routes with the same cost the search returns an arbitrary one. So afterwards the middle
 * segments of Z-shaped parts are moved to the best of their equally cheap positions (nudge). Then the route
 * becomes an obstacle for the following arrows.
 */

export type Point = { x: number, y: number };

/** Class box, in grid units. */
export type Rectangle = { left: number, top: number, width: number, height: number };

export type RoutingArrow = {
    identifier: string,
    sourceRectangleIndex: number,
    destRectangleIndex: number,
    arrowType: string,
    destinationIdentifier: string,

    // output:
    /** Corners of the route from the source box to the destination box (or to the arrow it ends on). */
    points?: Point[],
    /** Set if the arrow ends on another arrow of the same type and destination; then it has no arrowhead. */
    endsOnArrowWithIdentifier?: string,
    /** Set by ClassDiagram. */
    color?: string
}

export type RoutingInput = {
    /** size of the diagram in grid units */
    xMax: number,
    yMax: number,
    rectangles: Rectangle[],
    arrows: RoutingArrow[],
    /** Routes keep this distance from boxes, if there is room (default: 2). */
    distanceFromRectangles?: number,
    /** Minimum length of the straight part of a route next to a box (at least distanceFromRectangles + 1). */
    straightArrowSectionAfterRectangle?: number,
    /**
     * Minimum distance between the ports of two arrows on the same side of a box (default: 2). Parallel routes
     * closer than that cost extra.
     */
    slotDistance?: number,
    /** Arrows of these types with the same destination form a tree (default: inheritance and realization). */
    treeArrowTypes?: string[],
    version?: number
}

export type RoutingOutput = {
    arrows: RoutingArrow[],
    version: number
}

/** Routes all arrows of the input; the results are stored in the arrows. */
export function routeArrows(input: RoutingInput): RoutingOutput {
    if (input.rectangles != null && input.arrows != null) {
        new Router(input).routeAll();
    }
    return { arrows: input.arrows ?? [], version: input.version };
}

/**
 * Costs of a route. A grid unit of length costs 1.
 */
const Cost = {
    bend: 4,
    /** crossing an arrow routed before */
    crossing: 6,
    /** per grid unit on top of an arrow routed before (also: bend on top of it) */
    overlap: 30,
    /** per grid unit parallel to an arrow routed before, closer than slotDistance */
    near: 2,
    /** per grid unit inside a class box */
    obstacle: 300,
    /** per grid unit closer than distanceFromRectangles to a class box */
    margin: 3,
    /** per grid unit distance of a port from the middle of its side ... */
    portOffset: 0.5,
    /** ... plus a little more for longer distances, so that ties are resolved towards the middle */
    portOffsetSquared: 0.002,
    /** port closer than slotDistance to a port used by another arrow */
    portReserved: 40,
    /** an arrow of a tree ends at a port, with an arrowhead of its own, instead of on the tree */
    separateHead: 15,
    /** nudge: per grid point on an arrow of the own tree (other than at the end) */
    ownTree: 1000
};

/*
 * Directions: 0 = right, 1 = down, 2 = left, 3 = up. (d & 1) == 0 for horizontal directions, d ^ 2 is the
 * opposite direction. A side of a box is denoted by the direction pointing out of the box:
 * 0 = right side, 1 = bottom, 2 = left side, 3 = top.
 */
const DX = [1, 0, -1, 0];
const DY = [0, 1, 0, -1];
/** straight on, turn right, turn left (no U-turns) */
const TURNS = [0, 1, 3];

type Port = {
    side: number,
    /** distance from the side's first corner (top or left) */
    position: number,
    /** on the box's border */
    x: number,
    y: number,
    /** grid point at the end of the stub, where the search starts or ends */
    exitCell: number,
    /** preference of the position, reservation and the costs of the stub */
    cost: number
};

type Route = {
    /** all grid points from the source port to the end */
    points: Point[],
    cost: number,
    sourcePort: Port,
    /** null if the route ends on an arrow of its tree */
    destPort: Port | null,
    /** index of the arrow the route ends on, or -1 */
    junctionArrow: number
};

/** Grid point of a routed arrow, needed by the following arrows of its tree. */
type TreeCell = {
    cell: number,
    horizontal: boolean,
    vertical: boolean,
    /** may later arrows end here? (not on the stubs) */
    junction: boolean,
    arrow: number
};

type PathCell = { cell: number, horizontal: boolean, vertical: boolean };

class Router {

    private readonly rects: Rectangle[];
    private readonly arrows: RoutingArrow[];

    /** number of grid points per row and per column */
    private readonly width: number;
    private readonly height: number;

    private readonly margin: number;
    private readonly stubLength: number;
    private readonly slotDistance: number;
    private readonly treeArrowTypes: string[];

    /** per grid point: costs because of class boxes */
    private readonly staticCost: Float32Array;
    /** per grid point: number of routed arrows passing horizontally/vertically */
    private readonly hCount: Uint16Array;
    private readonly vCount: Uint16Array;

    /*
     * Tree of the arrow being routed (arrows with the same type and destination, routed before). Only valid
     * while one arrow is routed, see markTree.
     */
    private readonly treeH: Uint16Array;
    private readonly treeV: Uint16Array;
    /** arrow of the tree that a route may end on at this grid point, or -1 */
    private readonly junctionArrow: Int32Array;

    /** during a search: index of the destination port whose exit cell is this grid point, or -1 */
    private readonly destPortAt: Int32Array;

    /** A*, per state (grid point * 4 + direction): cost of the cheapest route found so far ... */
    private readonly g: Float64Array;
    /** ... and the state before, or -1 - (index of the source port) at the start */
    private readonly parent: Int32Array;

    /** rectangle index * 4 + side -> positions of the ports in use */
    private readonly usedPorts: Map<number, number[]> = new Map();
    /** tree key -> grid points of its routed arrows */
    private readonly trees: Map<string, TreeCell[]> = new Map();
    private readonly treeSizes: Map<string, number> = new Map();

    constructor(input: RoutingInput) {
        this.rects = input.rectangles;
        this.arrows = input.arrows;
        this.width = Math.max(1, Math.ceil(input.xMax) + 1);
        this.height = Math.max(1, Math.ceil(input.yMax) + 1);

        this.margin = Math.max(0, input.distanceFromRectangles ?? 2);
        this.stubLength = Math.max(input.straightArrowSectionAfterRectangle ?? 2, this.margin + 1);
        this.slotDistance = Math.max(1, input.slotDistance ?? 2);
        this.treeArrowTypes = input.treeArrowTypes ?? ["inheritance", "realization"];

        const n = this.width * this.height;
        this.staticCost = new Float32Array(n);
        this.hCount = new Uint16Array(n);
        this.vCount = new Uint16Array(n);
        this.treeH = new Uint16Array(n);
        this.treeV = new Uint16Array(n);
        this.junctionArrow = new Int32Array(n).fill(-1);
        this.destPortAt = new Int32Array(n).fill(-1);
        this.g = new Float64Array(4 * n);
        this.parent = new Int32Array(4 * n);

        this.initStaticCost();
    }

    routeAll() {
        for (let index = 0; index < this.arrows.length; index++) {
            const key = this.treeKey(index);
            this.treeSizes.set(key, (this.treeSizes.get(key) ?? 0) + 1);
        }
        for (const index of this.routingOrder()) {
            const a = this.arrows[index];
            a.points = [];
            a.endsOnArrowWithIdentifier = undefined;
            if (this.rects[a.sourceRectangleIndex] != null && this.rects[a.destRectangleIndex] != null) {
                this.routeArrow(index);
            }
        }
    }

    /** Arrows with the same key form a tree. */
    private treeKey(index: number): string {
        const a = this.arrows[index];
        if (this.treeArrowTypes.includes(a.arrowType) && a.sourceRectangleIndex != a.destRectangleIndex) {
            return a.arrowType + "\u0000" + a.destRectangleIndex;
        }
        return "single arrow\u0000" + index;
    }

    /**
     * The arrows of a tree are routed one after another, the shortest first: it becomes the trunk the
     * others join. Trees (and single arrows) are routed in the order of their shortest arrow, because short
     * arrows have few alternatives. Arrows from a box to itself come last.
     */
    private routingOrder(): number[] {
        const length = (index: number) => {
            const a = this.arrows[index];
            const s = this.rects[a.sourceRectangleIndex];
            const d = this.rects[a.destRectangleIndex];
            if (s == null || d == null || s == d) return Infinity;
            return Math.abs(s.left + s.width / 2 - d.left - d.width / 2) + Math.abs(s.top + s.height / 2 - d.top - d.height / 2);
        };
        const byLength = (i: number, j: number) => (length(i) - length(j)) || (i - j);

        const trees: Map<string, number[]> = new Map();
        for (let index = 0; index < this.arrows.length; index++) {
            const key = this.treeKey(index);
            if (!trees.has(key)) trees.set(key, []);
            trees.get(key).push(index);
        }

        const sortedTrees = [...trees.values()];
        sortedTrees.forEach(tree => tree.sort(byLength));
        sortedTrees.sort((t1, t2) => byLength(t1[0], t2[0]));
        return sortedTrees.flat();
    }

    private routeArrow(index: number) {
        const a = this.arrows[index];
        const key = this.treeKey(index);
        const tree = this.trees.get(key) ?? [];

        this.markTree(tree, true);

        let route: Route = null;
        if (a.sourceRectangleIndex == a.destRectangleIndex) {
            // loop: leave the box on one side and come back on another one
            for (let side = 0; side < 4; side++) {
                const r = this.search(a, [side], [0, 1, 2, 3].filter(s => s != side), tree);
                if (r != null && (route == null || r.cost < route.cost)) route = r;
            }
        } else {
            route = this.search(a, [0, 1, 2, 3], [0, 1, 2, 3], tree);
            const straight = this.shortStraightRoute(a, tree.length > 0);
            if (straight != null && (route == null || straight.cost <= route.cost)) route = straight;
        }

        if (route != null) {
            const corners = this.nudge(this.corners(route.points), route.destPort != null, this.treeSizes.get(key) > 1);
            a.points = corners;
            if (route.junctionArrow >= 0) {
                a.endsOnArrowWithIdentifier = this.arrows[route.junctionArrow].identifier;
            }
            this.markTree(tree, false);
            this.commit(index, route, corners, tree);
            this.trees.set(key, tree);
        } else {
            this.markTree(tree, false);
        }
    }

    /**
     * A* search for the cheapest route from a port on one of the sourceSides of the arrow's source box to a
     * port on one of the destSides of its destination box or to a junction with its tree.
     */
    private search(a: RoutingArrow, sourceSides: number[], destSides: number[], tree: TreeCell[]): Route | null {
        const W = this.width;
        // The costs of the source port's stub up to and including the exit cell are part of the start;
        // the search enters a destination port's exit cell, its stub's remaining grid points are part of the goal.
        const sourcePorts = this.ports(a.sourceRectangleIndex, sourceSides, this.stubLength);
        const destPorts = this.ports(a.destRectangleIndex, destSides, this.stubLength - 1);
        if (sourcePorts.length == 0 || destPorts.length == 0 && tree.length == 0) return null;

        // bounding box of all grid points where a route may end, for the heuristic
        let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
        const includeInGoalArea = (cell: number) => {
            const x = cell % W, y = (cell - x) / W;
            left = Math.min(left, x); right = Math.max(right, x);
            top = Math.min(top, y); bottom = Math.max(bottom, y);
        };
        destPorts.forEach((p, i) => {
            this.destPortAt[p.exitCell] = i;
            includeInGoalArea(p.exitCell);
        });
        for (const t of tree) if (t.junction) includeInGoalArea(t.cell);

        // Every step costs at least 1, so the distance to the goal area never overestimates.
        const h = (cell: number) => {
            const x = cell % W, y = (cell - x) / W;
            return Math.max(left - x, 0, x - right) + Math.max(top - y, 0, y - bottom);
        };

        this.g.fill(Infinity);
        const queue = new StateQueue();
        sourcePorts.forEach((p, i) => {
            const state = p.exitCell * 4 + p.side;
            if (p.cost < this.g[state]) {
                this.g[state] = p.cost;
                this.parent[state] = -1 - i;
                queue.push(state, p.cost + h(p.exitCell), h(p.exitCell));
            }
        });

        const separateHead = tree.length > 0 ? Cost.separateHead : 0;
        let bestCost = Infinity;
        let bestState = -1;
        let bestPort: Port = null;
        let bestJunctionArrow = -1;

        while (queue.size > 0 && queue.minF < bestCost) {
            const f = queue.minF;
            const state = queue.pop();
            const cell = state >> 2;
            const d = state & 3;
            const g = this.g[state];
            if (f > g + h(cell) + 1e-9) continue;   // there is a cheaper route to this state

            if (this.isJunction(cell, d)) {
                if (g < bestCost) {
                    bestCost = g; bestState = state; bestPort = null;
                    bestJunctionArrow = this.junctionArrow[cell];
                }
                continue;   // never cross the own tree
            }

            const portIndex = this.destPortAt[cell];
            if (portIndex >= 0) {
                const port = destPorts[portIndex];
                if (d != port.side) {   // coming from the box would need a U-turn
                    const cost = g + port.cost + separateHead + (d == (port.side ^ 2) ? 0 : Cost.bend);
                    if (cost < bestCost) {
                        bestCost = cost; bestState = state; bestPort = port; bestJunctionArrow = -1;
                    }
                }
            }

            const x = cell % W, y = (cell - x) / W;
            for (const turn of TURNS) {
                const nd = (d + turn) & 3;
                const nx = x + DX[nd], ny = y + DY[nd];
                if (nx < 0 || ny < 0 || nx >= W || ny >= this.height) continue;
                const nextCell = ny * W + nx;
                const nextState = nextCell * 4 + nd;
                const ng = g + this.stepCost(nextCell, nd) + (turn == 0 ? 0 : Cost.bend);
                if (ng < this.g[nextState]) {
                    this.g[nextState] = ng;
                    this.parent[nextState] = state;
                    const hn = h(nextCell);
                    queue.push(nextState, ng + hn, hn);
                }
            }
        }

        for (const p of destPorts) this.destPortAt[p.exitCell] = -1;
        if (bestState < 0) return null;

        const cells: number[] = [];
        let state = bestState;
        while (state >= 0) {
            cells.push(state >> 2);
            state = this.parent[state];
        }
        cells.reverse();
        const sourcePort = sourcePorts[-1 - state];

        const points: Point[] = [];
        for (let k = 0; k < this.stubLength; k++) {
            points.push({ x: sourcePort.x + DX[sourcePort.side] * k, y: sourcePort.y + DY[sourcePort.side] * k });
        }
        for (const cell of cells) {
            points.push({ x: cell % W, y: Math.floor(cell / W) });
        }
        if (bestPort != null) {
            for (let k = this.stubLength - 1; k >= 0; k--) {
                points.push({ x: bestPort.x + DX[bestPort.side] * k, y: bestPort.y + DY[bestPort.side] * k });
            }
        }

        return { points, cost: bestCost, sourcePort, destPort: bestPort, junctionArrow: bestJunctionArrow };
    }

    /**
     * The search needs at least 2 * stubLength grid units between two boxes for a straight route. Boxes that
     * face each other at a smaller distance get their straight route here.
     */
    private shortStraightRoute(a: RoutingArrow, hasTree: boolean): Route | null {
        const s = this.rects[a.sourceRectangleIndex];
        const d = this.rects[a.destRectangleIndex];
        let best: Route = null;

        for (let side = 0; side < 4; side++) {
            const horizontal = (side & 1) == 0;   // route runs horizontally from the right or left side
            let gap: number;
            switch (side) {
                case 0: gap = d.left - (s.left + s.width); break;
                case 1: gap = d.top - (s.top + s.height); break;
                case 2: gap = s.left - (d.left + d.width); break;
                case 3: gap = s.top - (d.top + d.height); break;
            }
            if (gap < 1 || gap >= 2 * this.stubLength) continue;

            // positions along the sides that both boxes share, without the corners
            const sStart = horizontal ? s.top : s.left;
            const dStart = horizontal ? d.top : d.left;
            const sLength = horizontal ? s.height : s.width;
            const dLength = horizontal ? d.height : d.width;
            const from = Math.max(sStart, dStart) + 1;
            const to = Math.min(sStart + sLength, dStart + dLength) - 1;

            for (let t = from; t <= to; t++) {
                const sourcePort = this.port(a.sourceRectangleIndex, side, t - sStart);
                const destPort = this.port(a.destRectangleIndex, side ^ 2, t - dStart);
                if (sourcePort == null || destPort == null) continue;

                let cost = sourcePort.cost + destPort.cost + (hasTree ? Cost.separateHead : 0);
                const points: Point[] = [];
                for (let k = 0; k <= gap; k++) {
                    const x = sourcePort.x + DX[side] * k, y = sourcePort.y + DY[side] * k;
                    points.push({ x, y });
                    if (k > 0 && k < gap) {
                        cost += 1 + this.staticCostIgnoring(x, y, a.sourceRectangleIndex, a.destRectangleIndex)
                            + this.occupancyCost(y * this.width + x, side, false);
                    }
                }
                if (best == null || cost < best.cost) {
                    best = { points, cost, sourcePort, destPort, junctionArrow: -1 };
                }
            }
        }
        return best;
    }

    /**
     * Ports on the given sides of a box. The costs of the first stubCells grid points of their stubs (not counting
     * the port itself) are part of the port's costs.
     */
    private ports(rectIndex: number, sides: number[], stubCells: number): Port[] {
        const r = this.rects[rectIndex];
        const ports: Port[] = [];
        for (const side of sides) {
            const length = (side & 1) == 1 ? r.width : r.height;
            for (let position = 1; position < length; position++) {
                const port = this.port(rectIndex, side, position);
                if (port == null) continue;
                for (let k = 1; k <= stubCells; k++) {
                    const x = port.x + DX[side] * k, y = port.y + DY[side] * k;
                    port.cost += 1 + this.staticCostIgnoring(x, y, rectIndex, rectIndex) + this.occupancyCost(y * this.width + x, side, false);
                }
                ports.push(port);
            }
        }
        return ports;
    }

    /** Port with the costs of its position, or null if it or its stub leave the grid. */
    private port(rectIndex: number, side: number, position: number): Port | null {
        const r = this.rects[rectIndex];
        const x = side == 0 ? r.left + r.width : side == 2 ? r.left : r.left + position;
        const y = side == 1 ? r.top + r.height : side == 3 ? r.top : r.top + position;
        const exitX = x + DX[side] * this.stubLength;
        const exitY = y + DY[side] * this.stubLength;
        if (!this.inGrid(x, y) || !this.inGrid(exitX, exitY)) return null;

        const offset = position - ((side & 1) == 1 ? r.width : r.height) / 2;
        let cost = Cost.portOffset * Math.abs(offset) + Cost.portOffsetSquared * offset * offset;
        const used = this.usedPorts.get(rectIndex * 4 + side);
        if (used != null && used.some(p => Math.abs(p - position) < this.slotDistance)) {
            cost += Cost.portReserved;
        }
        return { side, position, x, y, exitCell: exitY * this.width + exitX, cost };
    }

    private inGrid(x: number, y: number): boolean {
        return x >= 0 && y >= 0 && x < this.width && y < this.height;
    }

    private stepCost(cell: number, direction: number): number {
        return 1 + this.staticCost[cell] + this.occupancyCost(cell, direction, this.isJunction(cell, direction));
    }

    /**
     * Costs because of arrows routed before, for a route passing a grid point in the given direction.
     * ignoreTree: the route ends here on its tree, so the tree's arrows don't count.
     */
    private occupancyCost(cell: number, direction: number, ignoreTree: boolean): number {
        let h = this.hCount[cell];
        let v = this.vCount[cell];
        if (ignoreTree) {
            h -= this.treeH[cell];
            v -= this.treeV[cell];
        }
        const horizontal = (direction & 1) == 0;
        if (horizontal ? h > 0 : v > 0) return Cost.overlap;
        if (horizontal ? v > 0 : h > 0) return Cost.crossing;
        if (ignoreTree) return 0;

        // parallel to an arrow closer than slotDistance?
        const count = horizontal ? this.hCount : this.vCount;
        const step = horizontal ? this.width : 1;   // to the next grid point perpendicular to the direction
        const x = cell % this.width, y = (cell - x) / this.width;
        const position = horizontal ? y : x;
        const size = horizontal ? this.height : this.width;
        for (let k = 1; k < this.slotDistance; k++) {
            if (position - k >= 0 && count[cell - k * step] > 0) return Cost.near;
            if (position + k < size && count[cell + k * step] > 0) return Cost.near;
        }
        return 0;
    }

    /** May a route arriving at this grid point in this direction end here on its tree? Only perpendicularly. */
    private isJunction(cell: number, direction: number): boolean {
        if (this.junctionArrow[cell] < 0) return false;
        return (direction & 1) == 0 ? this.treeV[cell] > 0 : this.treeH[cell] > 0;
    }

    private initStaticCost() {
        for (const r of this.rects) {
            const x0 = Math.max(0, r.left - this.margin), x1 = Math.min(this.width - 1, r.left + r.width + this.margin);
            const y0 = Math.max(0, r.top - this.margin), y1 = Math.min(this.height - 1, r.top + r.height + this.margin);
            for (let y = y0; y <= y1; y++) {
                for (let x = x0; x <= x1; x++) {
                    const cell = y * this.width + x;
                    this.staticCost[cell] = Math.max(this.staticCost[cell], this.rectCost(r, x, y));
                }
            }
        }
    }

    private rectCost(r: Rectangle, x: number, y: number): number {
        if (x >= r.left && x <= r.left + r.width && y >= r.top && y <= r.top + r.height) return Cost.obstacle;
        const m = this.margin;
        if (x >= r.left - m && x <= r.left + r.width + m && y >= r.top - m && y <= r.top + r.height + m) return Cost.margin;
        return 0;
    }

    /** Costs because of class boxes, without the costs of two of them (e.g. along a stub of their own). */
    private staticCostIgnoring(x: number, y: number, rectIndex1: number, rectIndex2: number): number {
        let cost = 0;
        this.rects.forEach((r, i) => {
            if (i != rectIndex1 && i != rectIndex2) cost = Math.max(cost, this.rectCost(r, x, y));
        });
        return cost;
    }

    /** Stores the tree of the arrow being routed in the grid (add == true) or removes it. */
    private markTree(tree: TreeCell[], add: boolean) {
        const delta = add ? 1 : -1;
        for (const t of tree) {
            if (t.horizontal) this.treeH[t.cell] += delta;
            if (t.vertical) this.treeV[t.cell] += delta;
            if (!add) {
                this.junctionArrow[t.cell] = -1;
            } else if (t.junction && this.junctionArrow[t.cell] < 0) {
                this.junctionArrow[t.cell] = t.arrow;
            }
        }
    }

    /** The route becomes an obstacle for the following arrows and part of its tree. */
    private commit(index: number, route: Route, corners: Point[], tree: TreeCell[]) {
        const a = this.arrows[index];
        this.reservePort(a.sourceRectangleIndex, route.sourcePort);
        if (route.destPort != null) this.reservePort(a.destRectangleIndex, route.destPort);

        const cells = this.cellsOf(corners);
        const last = cells.length - 1;
        // no junctions on the stubs (and not at the end of a route that ends on its tree)
        const lastJunction = last - (route.destPort != null ? this.stubLength : 1);
        cells.forEach((c, i) => {
            if (c.horizontal) this.hCount[c.cell]++;
            if (c.vertical) this.vCount[c.cell]++;
            tree.push({
                cell: c.cell, horizontal: c.horizontal, vertical: c.vertical,
                junction: i >= this.stubLength && i <= lastJunction,
                arrow: index
            });
        });
    }

    private reservePort(rectIndex: number, port: Port) {
        const key = rectIndex * 4 + port.side;
        if (!this.usedPorts.has(key)) this.usedPorts.set(key, []);
        this.usedPorts.get(key).push(port.position);
    }

    /** All grid points of a route given by its corners, with the directions of the segments through them. */
    private cellsOf(corners: Point[]): PathCell[] {
        const cells: PathCell[] = [];
        for (let i = 0; i + 1 < corners.length; i++) {
            const p = corners[i], q = corners[i + 1];
            const dx = Math.sign(q.x - p.x), dy = Math.sign(q.y - p.y);
            const horizontal = dy == 0;
            let x = p.x, y = p.y;
            if (i > 0) {
                // p is the last grid point of the previous segment
                const corner = cells[cells.length - 1];
                corner.horizontal ||= horizontal;
                corner.vertical ||= !horizontal;
                x += dx; y += dy;
            }
            while (true) {
                cells.push({ cell: y * this.width + x, horizontal, vertical: !horizontal });
                if (x == q.x && y == q.y) break;
                x += dx; y += dy;
            }
        }
        return cells;
    }

    /** First and last grid point of a route and the grid points where it changes direction. */
    private corners(points: Point[]): Point[] {
        const corners = [points[0]];
        for (let i = 1; i + 1 < points.length; i++) {
            const p = points[i - 1], q = points[i], r = points[i + 1];
            if (q.x - p.x != r.x - q.x || q.y - p.y != r.y - q.y) corners.push(q);
        }
        if (points.length > 1) corners.push(points[points.length - 1]);
        return corners;
    }

    /**
     * In a Z-shaped part of a route (three segments, the first and the last in the same direction) the middle
     * segment can slide without changing length and number of bends. Move it to the cheapest position. Of
     * several equally cheap positions take the one in the middle or - for arrows of a tree - the one next to
     * the start: the other arrows of the tree join it as early as possible, so this puts the junctions of a
     * tree on one line.
     */
    private nudge(corners: Point[], endsAtPort: boolean, towardsStart: boolean): Point[] {
        for (let k = 1; k + 2 < corners.length; k++) {
            const a = corners[k - 1], b = corners[k], c = corners[k + 1], e = corners[k + 2];
            const horizontal = b.y == c.y;   // the middle segment b-c
            const coordinate = (p: Point) => horizontal ? p.y : p.x;
            const dir = Math.sign(coordinate(b) - coordinate(a));
            if (dir == 0 || dir != Math.sign(coordinate(e) - coordinate(c))) continue;

            // the stubs keep their length
            const minFirst = k == 1 ? this.stubLength : 1;
            const minLast = k + 2 == corners.length - 1 && endsAtPort ? this.stubLength : 1;
            const from = coordinate(a) + dir * minFirst;
            const to = coordinate(e) - dir * minLast;
            if ((to - from) * dir < 0) continue;
            const target = towardsStart ? from : (coordinate(a) + coordinate(e)) / 2;

            let bestValue = coordinate(b), bestCost = Infinity, bestDistance = Infinity;
            for (let value = from; (to - value) * dir >= 0; value += dir) {
                const b1 = horizontal ? { x: b.x, y: value } : { x: value, y: b.y };
                const c1 = horizontal ? { x: c.x, y: value } : { x: value, y: c.y };
                const cost = this.innerCost([a, b1, c1, e]);
                const distance = Math.abs(value - target);
                if (cost < bestCost - 1e-6 || cost < bestCost + 1e-6 && distance < bestDistance) {
                    bestValue = value; bestCost = cost; bestDistance = distance;
                }
            }
            if (horizontal) {
                corners[k] = { x: b.x, y: bestValue };
                corners[k + 1] = { x: c.x, y: bestValue };
            } else {
                corners[k] = { x: bestValue, y: b.y };
                corners[k + 1] = { x: bestValue, y: c.y };
            }
        }
        return corners;
    }

    /** Costs of the grid points of a route, without its first and last point (bends not included). */
    private innerCost(corners: Point[]): number {
        const cells = this.cellsOf(corners);
        let cost = 0;
        for (let i = 1; i < cells.length - 1; i++) {
            const c = cells[i];
            const cell = c.cell;
            // direction of the movement into this grid point: the one of the segment it comes from
            const horizontal = cells[i - 1].cell + 1 == cell || cells[i - 1].cell - 1 == cell;
            cost += 1 + this.staticCost[cell] + this.occupancyCost(cell, horizontal ? 0 : 1, false);
            if (this.treeH[cell] + this.treeV[cell] > 0) cost += Cost.ownTree;
        }
        return cost;
    }
}

/** Binary heap of search states, ordered by f and then by h (states closer to the goal first). */
class StateQueue {
    private states: number[] = [];
    private f: number[] = [];
    private h: number[] = [];

    get size(): number {
        return this.states.length;
    }

    get minF(): number {
        return this.f[0];
    }

    push(state: number, f: number, h: number) {
        let i = this.states.length;
        while (i > 0) {
            const parent = (i - 1) >> 1;
            if (this.f[parent] < f || this.f[parent] == f && this.h[parent] <= h) break;
            this.set(i, this.states[parent], this.f[parent], this.h[parent]);
            i = parent;
        }
        this.set(i, state, f, h);
    }

    pop(): number {
        const top = this.states[0];
        const state = this.states.pop(), f = this.f.pop(), h = this.h.pop();
        const n = this.states.length;
        if (n > 0) {
            let i = 0;
            while (true) {
                let child = 2 * i + 1;
                if (child >= n) break;
                if (child + 1 < n && this.less(child + 1, child)) child++;
                if (f < this.f[child] || f == this.f[child] && h <= this.h[child]) break;
                this.set(i, this.states[child], this.f[child], this.h[child]);
                i = child;
            }
            this.set(i, state, f, h);
        }
        return top;
    }

    private less(i: number, j: number): boolean {
        return this.f[i] < this.f[j] || this.f[i] == this.f[j] && this.h[i] < this.h[j];
    }

    private set(i: number, state: number, f: number, h: number) {
        this.states[i] = state;
        this.f[i] = f;
        this.h[i] = h;
    }
}
