/**
 * Automatic placement of new class boxes in the class diagram (see ClassDiagram.placeNewClassBoxes).
 *
 * Boxes that are placed already (by the user or earlier) keep their position. The new boxes are split into
 * groups: boxes connected by arrows among each other. Each group gets a layered layout: superclasses,
 * interfaces and wholes of compositions above their subclasses, implementing classes and parts (so arrows
 * point upwards), ordered within their layer so that few arrows cross, and centered above/below the boxes
 * they are connected to. Then each group goes to the free position nearest to where it belongs: next to the
 * placed boxes it has arrows to (a new subclass below its superclass, ...), or else as near as possible to
 * the top left corner.
 *
 * All lengths are cm.
 */

export type LayoutNode = {
    width: number,
    height: number,
    /** position: input for placed boxes, output for the others */
    left: number,
    top: number,
    placed: boolean
};

/** Arrow from source to dest. dest is the superclass, interface or whole and goes above source. */
export type LayoutEdge = { source: number, dest: number, type: string };

export type LayoutOptions = {
    /** minimum distance of the boxes from the left and top border (boxes placed above placed boxes may violate it) */
    margin: number,
    /** minimum horizontal and vertical distance between boxes */
    gapX: number,
    gapY: number,
    /** positions are multiples of raster */
    raster: number
};

const defaultOptions: LayoutOptions = { margin: 1, gapX: 1.6, gapY: 1.6, raster: 0.2 };

/** Sets left and top of all nodes that aren't placed yet. */
export function placeBoxes(nodes: LayoutNode[], edges: LayoutEdge[], options: Partial<LayoutOptions> = {}) {
    new BoxPlacer(nodes, edges, { ...defaultOptions, ...options }).place();
}

type Rect = { left: number, top: number, width: number, height: number };
type Position = { left: number, top: number };

/** Positions where a group of new boxes belongs (the first one is the best) */
type Preferred = { targets: Position[], anchored: boolean };

/** Layered layout of a group of new boxes. */
type GroupLayout = {
    /** node indices */
    nodes: number[],
    /** positions relative to the group's top left corner, in the order of nodes */
    positions: { left: number, top: number }[],
    width: number,
    height: number
};

class BoxPlacer {

    private readonly edges: LayoutEdge[];

    constructor(private readonly nodes: LayoutNode[], edges: LayoutEdge[], private readonly options: LayoutOptions) {
        const seen = new Set<string>();
        this.edges = edges.filter(e => {
            const key = e.source + "/" + e.dest;
            if (e.source == e.dest || nodes[e.source] == null || nodes[e.dest] == null || seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }

    place() {
        const obstacles: Rect[] = this.nodes.filter(n => n.placed);

        const groups = this.groupsOfNewNodes().map(group => {
            const layout = this.layoutGroup(group);
            return { layout, preferred: this.preferredPosition(layout) };
        });
        // groups that belong next to placed boxes first, then the bigger ones
        groups.sort((g1, g2) => Number(g2.preferred.anchored) - Number(g1.preferred.anchored)
            || g2.layout.nodes.length - g1.layout.nodes.length
            || g1.layout.nodes[0] - g2.layout.nodes[0]);

        for (const { layout, preferred } of groups) {
            const position = this.freePosition(layout, preferred, obstacles);
            layout.nodes.forEach((n, i) => {
                this.nodes[n].left = position.left + layout.positions[i].left;
                this.nodes[n].top = position.top + layout.positions[i].top;
                this.nodes[n].placed = true;
            });
            // the whole area of the group, so that unrelated boxes don't end up in its gaps
            obstacles.push({ left: position.left, top: position.top, width: layout.width, height: layout.height });
        }
    }

    /** New nodes, grouped by the edges among them. */
    private groupsOfNewNodes(): number[][] {
        const root = this.nodes.map((_, i) => i);
        const find = (i: number): number => root[i] == i ? i : (root[i] = find(root[i]));
        for (const e of this.edges) {
            if (!this.nodes[e.source].placed && !this.nodes[e.dest].placed) root[find(e.source)] = find(e.dest);
        }
        const groups: Map<number, number[]> = new Map();
        this.nodes.forEach((node, i) => {
            if (node.placed) return;
            const r = find(i);
            if (!groups.has(r)) groups.set(r, []);
            groups.get(r).push(i);
        });
        return [...groups.values()];
    }

    private layoutGroup(nodes: number[]): GroupLayout {
        const n = nodes.length;
        const local: Map<number, number> = new Map(nodes.map((node, i) => [node, i]));
        const width = (i: number) => this.nodes[nodes[i]].width;
        const height = (i: number) => this.nodes[nodes[i]].height;

        // up[i]: boxes above box i (its superclasses, interfaces, wholes), down[i]: boxes below it
        const up: number[][] = nodes.map(() => []);
        const down: number[][] = nodes.map(() => []);
        const isHierarchy = (e: LayoutEdge) => e.type == "inheritance" || e.type == "realization";
        const groupEdges = this.edges.filter(e => local.has(e.source) && local.has(e.dest));
        // Compositions may form cycles: inheritance edges first, then the compositions that don't close a cycle.
        for (const e of [...groupEdges.filter(isHierarchy), ...groupEdges.filter(e => !isHierarchy(e))]) {
            const s = local.get(e.source), d = local.get(e.dest);
            if (this.reaches(up, d, s)) continue;
            up[s].push(d);
            down[d].push(s);
        }

        // layers: each box one layer below the lowest box above it ...
        const layer: number[] = new Array(n).fill(-1);
        const layerOf = (i: number): number => {
            if (layer[i] < 0) layer[i] = Math.max(0, ...up[i].map(j => layerOf(j) + 1));
            return layer[i];
        };
        for (let i = 0; i < n; i++) layerOf(i);
        // ... and boxes with nothing above them right above the highest box below them
        for (let i = 0; i < n; i++) {
            if (up[i].length == 0 && down[i].length > 0) layer[i] = Math.min(...down[i].map(j => layer[j])) - 1;
        }

        // order within the layers: depth first from the top, so that related boxes are next to each other ...
        const layers: number[][] = [];
        for (let i = 0; i <= Math.max(...layer); i++) layers.push([]);
        const visited: boolean[] = new Array(n).fill(false);
        const visit = (i: number) => {
            if (visited[i]) return;
            visited[i] = true;
            layers[layer[i]].push(i);
            down[i].forEach(visit);
        };
        for (let i = 0; i < n; i++) if (up[i].length == 0) visit(i);

        // ... then sorted by the mean position of the connected boxes above (below), to avoid crossings
        const index: number[] = new Array(n);
        const updateIndex = (l: number) => layers[l].forEach((node, i) => index[node] = i);
        layers.forEach((_, l) => updateIndex(l));
        const sortLayer = (l: number, neighbors: number[][]) => {
            const key = (i: number) => neighbors[i].length == 0 ? index[i] : mean(neighbors[i].map(j => index[j]));
            const keys = new Map(layers[l].map(i => [i, key(i)]));
            layers[l].sort((i, j) => keys.get(i) - keys.get(j));
            updateIndex(l);
        };
        for (let round = 0; round < 4; round++) {
            for (let l = 1; l < layers.length; l++) sortLayer(l, up);
            for (let l = layers.length - 2; l >= 0; l--) sortLayer(l, down);
        }

        // x: each box centered below (above) the boxes it is connected to, as far as the order and gaps allow
        const left: number[] = new Array(n).fill(0);
        for (const l of layers) {
            let x = 0;
            for (const i of l) { left[i] = x; x += width(i) + this.options.gapX; }
        }
        const placeLayer = (l: number, neighbors: number[][]) => {
            const desired = layers[l].map(i => neighbors[i].length == 0 ? left[i] :
                mean(neighbors[i].map(j => left[j] + width(j) / 2)) - width(i) / 2);
            const placed = spread(desired, layers[l].map(width), this.options.gapX);
            layers[l].forEach((i, k) => left[i] = placed[k]);
        };
        for (let round = 0; round < 4; round++) {
            for (let l = 1; l < layers.length; l++) placeLayer(l, up);
            for (let l = layers.length - 2; l >= 0; l--) placeLayer(l, down);
        }

        // on the raster, without making gaps smaller
        const r = this.options.raster;
        const onRaster = (value: number) => Math.ceil(value / r - 1e-6) * r;
        const minLeft = Math.min(...left);
        const positions: { left: number, top: number }[] = new Array(n);
        let y = 0;
        for (const l of layers) {
            let minX = 0;
            for (const i of l) {
                const x = Math.max(Math.round((left[i] - minLeft) / r) * r, onRaster(minX));
                positions[i] = { left: x, top: y };
                minX = x + width(i) + this.options.gapX;
            }
            // y: layers one below the other
            if (l.length > 0) y = onRaster(y + Math.max(...l.map(height)) + this.options.gapY);
        }
        return {
            nodes, positions,
            width: Math.max(...positions.map((p, i) => p.left + width(i))),
            height: Math.max(...positions.map((p, i) => p.top + height(i)))
        };
    }

    /** Is box `to` above box `from` (along the edges in up)? */
    private reaches(up: number[][], from: number, to: number): boolean {
        const stack = [from];
        const seen = new Set<number>();
        while (stack.length > 0) {
            const i = stack.pop();
            if (i == to) return true;
            if (seen.has(i)) continue;
            seen.add(i);
            stack.push(...up[i]);
        }
        return false;
    }

    /**
     * Where the group's top left corner belongs: below the placed boxes it points to and above the placed boxes
     * pointing to it, centered (mean over all such arrows), or else next to the boxes connected to them in the
     * same way (e.g. a new subclass next to the other subclasses of its superclass). anchored is false if the
     * group has no arrows to placed boxes; then it belongs to the top left corner.
     */
    private preferredPosition(layout: GroupLayout): Preferred {
        const { gapX, gapY } = this.options;
        const local: Map<number, number> = new Map(layout.nodes.map((node, i) => [node, i]));
        const centered: Position[] = [];
        const besideSiblings: Position[] = [];
        /** targets for the group so that its box i is next to box sibling */
        const beside = (i: number, sibling: LayoutNode) => {
            const box = this.nodes[layout.nodes[i]], p = layout.positions[i];
            besideSiblings.push({ left: sibling.left + sibling.width + gapX - p.left, top: sibling.top - p.top });
            besideSiblings.push({ left: sibling.left - gapX - box.width - p.left, top: sibling.top - p.top });
        };
        const isPlacedOutside = (node: number) => this.nodes[node].placed && !local.has(node);

        for (const e of this.edges) {
            const s = local.get(e.source), d = local.get(e.dest);
            if (s != null && isPlacedOutside(e.dest)) {
                const above = this.nodes[e.dest], box = this.nodes[e.source];
                centered.push({
                    left: above.left + above.width / 2 - box.width / 2 - layout.positions[s].left,
                    top: above.top + above.height + gapY - layout.positions[s].top
                });
                for (const e2 of this.edges) {
                    if (e2.dest == e.dest && e2.type == e.type && isPlacedOutside(e2.source)) beside(s, this.nodes[e2.source]);
                }
            } else if (d != null && isPlacedOutside(e.source)) {
                const below = this.nodes[e.source], box = this.nodes[e.dest];
                centered.push({
                    left: below.left + below.width / 2 - box.width / 2 - layout.positions[d].left,
                    top: below.top - gapY - box.height - layout.positions[d].top
                });
                for (const e2 of this.edges) {
                    if (e2.source == e.source && e2.type == e.type && isPlacedOutside(e2.dest)) beside(d, this.nodes[e2.dest]);
                }
            }
        }
        if (centered.length == 0) {
            return { targets: [{ left: this.options.margin, top: this.options.margin }], anchored: false };
        }
        const middle = { left: mean(centered.map(c => c.left)), top: mean(centered.map(c => c.top)) };
        return { targets: [middle, ...besideSiblings], anchored: true };
    }

    /**
     * The position (on the raster) nearest to one of the preferred ones where no box of the group comes closer
     * than gapX/gapY to an obstacle. Not left of the margin, and not above it unless the group belongs above a
     * placed box (then ClassDiagram moves the whole diagram down). A group that belongs next to placed boxes
     * rather moves sideways than up or down.
     */
    private freePosition(layout: GroupLayout, preferred: Preferred, obstacles: Rect[]): Position {
        const r = this.options.raster;
        const minX = Math.ceil(this.options.margin / r - 1e-9);
        const minY = preferred.anchored ? -Infinity : minX;
        const yWeight = preferred.anchored ? 3 : 1;

        let best: { x: number, y: number } = null;
        let bestDistance = Infinity;   // squared, in raster units
        for (const target of preferred.targets) {
            const x0 = Math.round(target.left / r), y0 = Math.round(target.top / r);
            const check = (dx: number, dy: number) => {
                const x = x0 + dx, y = y0 + dy;
                const distance = dx * dx + yWeight * yWeight * dy * dy;
                if (x < minX || y < minY || distance >= bestDistance) return;
                if (this.fits(layout, x * r, y * r, obstacles)) {
                    best = { x, y };
                    bestDistance = distance;
                }
            };
            // rings of growing size around the target; no position of ring k is nearer than k
            for (let k = 0; k * k < bestDistance; k++) {
                if (k == 0) { check(0, 0); continue; }
                for (let t = -k; t <= k; t++) { check(t, -k); check(t, k); }
                for (let t = -k + 1; t < k; t++) { check(-k, t); check(k, t); }
            }
        }
        return { left: best.x * r, top: best.y * r };
    }

    private fits(layout: GroupLayout, left: number, top: number, obstacles: Rect[]): boolean {
        const { gapX, gapY } = this.options;
        const epsilon = 1e-6;
        for (let i = 0; i < layout.nodes.length; i++) {
            const box = this.nodes[layout.nodes[i]];
            const x = left + layout.positions[i].left, y = top + layout.positions[i].top;
            for (const o of obstacles) {
                if (x < o.left + o.width + gapX - epsilon && o.left < x + box.width + gapX - epsilon &&
                    y < o.top + o.height + gapY - epsilon && o.top < y + box.height + gapY - epsilon) {
                    return false;
                }
            }
        }
        return true;
    }
}

function mean(values: number[]): number {
    return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/**
 * Left positions of boxes in a row (in this order, at least gap apart) that are as close as possible to the
 * desired ones: minimizes the sum of the squared differences ("pool adjacent violators").
 */
function spread(desired: number[], widths: number[], gap: number): number[] {
    // with offset[i] = (widths and gaps of the boxes before box i), x[i] - offset[i] must not decrease
    const offset: number[] = [];
    let o = 0;
    for (let i = 0; i < desired.length; i++) {
        offset.push(o);
        o += widths[i] + gap;
    }
    const blocks: { sum: number, count: number }[] = [];
    for (let i = 0; i < desired.length; i++) {
        blocks.push({ sum: desired[i] - offset[i], count: 1 });
        while (blocks.length > 1) {
            const b2 = blocks[blocks.length - 1], b1 = blocks[blocks.length - 2];
            if (b1.sum / b1.count <= b2.sum / b2.count) break;
            b1.sum += b2.sum;
            b1.count += b2.count;
            blocks.pop();
        }
    }
    const result: number[] = [];
    for (const b of blocks) {
        for (let j = 0; j < b.count; j++) result.push(b.sum / b.count + offset[result.length]);
    }
    return result;
}
