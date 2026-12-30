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
 * Layers may be much wider than the visible area (e.g. many subclasses of one class). So several variants are
 * computed in which wide layers are split into two or more rows. The one that fits best into the visible area
 * is taken. Groups without arrows to each other are spread according to its aspect ratio.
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
    raster: number,
    /** size of the visible area, which the layout should fit into */
    visibleWidth: number,
    visibleHeight: number
};

/** Sets left and top of all nodes that aren't placed yet. */
export function placeBoxes(nodes: LayoutNode[], edges: LayoutEdge[], options: LayoutOptions) {
    if (nodes.every(node => node.placed)) return;

    let best: LayoutNode[];
    let bestScale = 0;
    let widestLayer = Infinity;
    for (let rows = 1; rows <= 8; rows++) {
        const variant = nodes.map(node => ({ ...node }));
        const placer = new BoxPlacer(variant, edges, options, widestLayer / rows);
        placer.place();
        if (rows == 1) widestLayer = placer.widestLayer;
        const scale = getScaleToFit(variant, options);
        // The first variant has the shortest arrows, so the others must be clearly better.
        if (best == null || scale > bestScale * 1.05) {
            best = variant;
            bestScale = scale;
        }
    }
    nodes.forEach((node, i) => Object.assign(node, best[i]));
}

/** Zoom factor at which the whole diagram is visible, at most 1 */
function getScaleToFit(nodes: LayoutNode[], options: LayoutOptions): number {
    // if there are boxes beyond the left or top margin, ClassDiagram moves the whole diagram
    const left = Math.min(options.margin, ...nodes.map(n => n.left)), top = Math.min(options.margin, ...nodes.map(n => n.top));
    const width = Math.max(...nodes.map(n => n.left + n.width)) - left + 2 * options.margin;
    const height = Math.max(...nodes.map(n => n.top + n.height)) - top + 2 * options.margin;
    return Math.min(1, options.visibleWidth / width, options.visibleHeight / height);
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

    /** width of the widest layer before splitting it */
    widestLayer: number = 0;

    /** @param maxLayerWidth wider layers are split into several rows */
    constructor(private readonly nodes: LayoutNode[], edges: LayoutEdge[], private readonly options: LayoutOptions,
        private readonly maxLayerWidth: number) {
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
            const position = preferred.anchored ? this.freePosition(layout, preferred, obstacles) :
                this.freePositionInCorner(layout, obstacles);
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
        let layers: number[][] = [];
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

        layers = layers.flatMap(l => this.splitLayer(l, width));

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

    /**
     * Splits a layer that is wider than maxLayerWidth into rows of similar width. The order of the boxes is kept. There are
     * about two boxes or more in a row: if all boxes are in one column, then most arrows have to run around other boxes.
     */
    private splitLayer(layer: number[], width: (i: number) => number): number[][] {
        const totalWidth = layer.reduce((sum, i) => sum + width(i) + this.options.gapX, 0);
        this.widestLayer = Math.max(this.widestLayer, totalWidth);

        const rowCount = Math.min(Math.ceil(layer.length / 2), Math.ceil(totalWidth / this.maxLayerWidth - 1e-6));
        if (rowCount <= 1) return [layer];

        const rows: number[][] = Array.from({ length: rowCount }, () => []);
        let x = 0;
        for (const i of layer) {
            const boxWidth = width(i) + this.options.gapX;
            rows[Math.floor((x + boxWidth / 2) / totalWidth * rowCount)].push(i);
            x += boxWidth;
        }
        return rows.filter(row => row.length > 0);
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
     * than gapX/gapY to an obstacle. Not left of the margin, but maybe above it if the group belongs above a placed
     * box (then ClassDiagram moves the whole diagram down). The group rather moves sideways than up or down, unless it
     * would then reach beyond the visible area and the diagram as it is.
     */
    private freePosition(layout: GroupLayout, preferred: Preferred, obstacles: Rect[]): Position {
        const r = this.options.raster;
        const minX = Math.ceil(this.options.margin / r - 1e-9);
        const yWeight = 3, outsideWeight = 10;
        const { margin, visibleWidth, visibleHeight } = this.options;
        const maxRight = Math.max(visibleWidth - margin, ...obstacles.map(o => o.left + o.width));
        const maxBottom = Math.max(visibleHeight - margin, ...obstacles.map(o => o.top + o.height));

        let best: { x: number, y: number } = null;
        let bestDistance = Infinity;   // squared, in raster units
        for (const target of preferred.targets) {
            const x0 = Math.round(target.left / r), y0 = Math.round(target.top / r);
            const check = (dx: number, dy: number) => {
                const x = x0 + dx, y = y0 + dy;
                const outside = outsideWeight / r * (Math.max(0, x * r + layout.width - maxRight) + Math.max(0, y * r + layout.height - maxBottom));
                const distance = dx * dx + yWeight * yWeight * dy * dy + outside * outside;
                if (x < minX || distance >= bestDistance) return;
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

    /**
     * The position nearest to the top left corner where no box of the group comes closer than gapX/gapY to an obstacle.
     * Distances are measured in relation to the size of the visible area, so that it is filled evenly.
     */
    private freePositionInCorner(layout: GroupLayout, obstacles: Rect[]): Position {
        const { margin, gapX, gapY, raster, visibleWidth, visibleHeight } = this.options;
        const onRaster = (value: number) => Math.ceil(value / raster - 1e-6) * raster;
        // The best position is always next to an obstacle or at the margin. There's always one below all obstacles.
        const lefts = [margin, ...obstacles.map(o => o.left + o.width + gapX)].map(onRaster).filter(x => x >= margin);
        const tops = [margin, ...obstacles.map(o => o.top + o.height + gapY)].map(onRaster).filter(y => y >= margin);

        let best: Position = null;
        let bestDistance = Infinity;
        for (const top of new Set(tops)) {
            for (const left of new Set(lefts)) {
                const right = (left + layout.width) / visibleWidth, bottom = (top + layout.height) / visibleHeight;
                // the smaller one of the two only decides between otherwise equal positions
                const distance = Math.max(right, bottom) + 0.001 * Math.min(right, bottom);
                if (distance < bestDistance && this.fits(layout, left, top, obstacles)) {
                    best = { left, top };
                    bestDistance = distance;
                }
            }
        }
        return best;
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
