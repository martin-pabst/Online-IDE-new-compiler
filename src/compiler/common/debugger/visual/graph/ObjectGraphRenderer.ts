import { DataSet, Network } from "vis-network/standalone";
import { DOM } from "../../../../../tools/DOM";
import { VDM } from "../VisualDebuggerMessages";
import type { EdgeDirection } from "./EdgeDirections";
import type { GraphEdgeData, GraphNodeData, ObjectGraphData } from "./ObjectGraphExtractor";

const POINTER_EDGE_COLOR = "#e53935";
const EDGE_COLOR = "#9e9e9e";
const SETTLE_ITERATIONS = 200;
/** distance of a new node from the neighbour it is placed next to */
const PLACEMENT_DISTANCE = 150;
const ARROW_LENGTH = 9;
const LABEL_FONT = "11px arial";

type Point = { x: number, y: number };
type Box = { left: number, right: number, top: number, bottom: number };

const VECTORS: Record<EdgeDirection, Point> = {
    top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 }
};

const OPPOSITE: Record<EdgeDirection, EdgeDirection> = { top: "bottom", right: "left", bottom: "top", left: "right" };

/** an arrow while it is drawn */
type DrawnEdge = {
    data: GraphEdgeData;
    from: Box;
    to: Box;
    startSide: EdgeDirection;
    endSide: EdgeDirection;
    start?: Point;
    end?: Point;
};

/** all arrow ends at one side of a node */
type SideAnchors = {
    box: Box;
    side: EdgeDirection;
    anchors: { edge: DrawnEdge, isStart: boolean, other: Point }[];
};

function center(box: Box): Point {
    return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}

function isHorizontalSide(side: EdgeDirection): boolean {
    return side == "top" || side == "bottom";
}

/** point on a side of a box; along is the x (top, bottom) or y (left, right) coordinate */
function pointOnSide(box: Box, side: EdgeDirection, along: number): Point {
    switch (side) {
        case "top": return { x: along, y: box.top };
        case "bottom": return { x: along, y: box.bottom };
        case "left": return { x: box.left, y: along };
        case "right": return { x: box.right, y: along };
    }
}

function middleOfSide(box: Box, side: EdgeDirection): Point {
    let c = center(box);
    return pointOnSide(box, side, isHorizontalSide(side) ? c.x : c.y);
}

function add(p: Point, v: Point, factor: number): Point {
    return { x: p.x + v.x * factor, y: p.y + v.y * factor };
}

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}

function bezierPoint(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
    let u = 1 - t;
    let a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return { x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y };
}

/** darker shade of a css color for borders */
function borderColor(color: string): string {
    let match = /^#([0-9a-f]{6})$/i.exec(color);
    if (!match) return "#606060";
    let n = parseInt(match[1], 16);
    let darken = (c: number) => Math.max(0, Math.floor(c * 0.6));
    let r = darken((n >> 16) & 255), g = darken((n >> 8) & 255), b = darken(n & 255);
    return "#" + ((r << 16) | (g << 8) | b).toString(16).padStart(6, "0");
}

/**
 * Renderer of the visualizer "Object graph with pointers" (vis-network): force-directed layout. Nodes with known ids
 * keep their position, new nodes are placed next to a neighbour in the direction of the arrow between them and
 * physics settles briefly (old nodes are fixed meanwhile). Afterwards physics is switched off, so nodes the user
 * drags stay where they are.
 *
 * vis-network can't let an edge leave its node at a given side, so its edges are hidden (they still are springs of
 * the physics) and the arrows are drawn after each redraw (#drawEdges): each one leaves its node at the side given by
 * its direction (GraphEdgeData.direction), the ends of several arrows at the same side are spread along it.
 */
export class ObjectGraphRenderer {

    #root: HTMLDivElement;
    #legendDiv: HTMLDivElement;
    #messageDiv: HTMLDivElement;
    #graphDiv: HTMLDivElement;

    #nodes: DataSet<any> = new DataSet<any>();
    #edges: DataSet<any> = new DataSet<any>();
    #network?: Network;
    #settling: boolean = false;
    #settleTimer?: any;

    /** the arrows drawn by #drawEdges */
    #edgeList: GraphEdgeData[] = [];
    #hoveredNode?: string;
    #fontColor: string = "#c0c0c0";
    #labelBackground: string = "#1e1e1e";

    constructor(panel: HTMLDivElement) {
        this.#root = DOM.makeDiv(panel, "jo_vd_graph");
        this.#legendDiv = DOM.makeDiv(this.#root, "jo_vd_legend");
        this.#messageDiv = DOM.makeDiv(this.#root, "jo_vd_message", "jo_vd_errorText");
        this.#graphDiv = DOM.makeDiv(this.#root, "jo_vd_graphCanvas");
    }

    #createNetwork() {
        this.#network = new Network(this.#graphDiv, { nodes: this.#nodes, edges: this.#edges }, {
            autoResize: true,
            layout: { improvedLayout: false },
            interaction: { hover: true, tooltipDelay: 200, dragNodes: true, dragView: true, zoomView: true },
            physics: {
                enabled: true,
                solver: "forceAtlas2Based",
                forceAtlas2Based: { gravitationalConstant: -60, springLength: 110, springConstant: 0.06, avoidOverlap: 0.6 },
                stabilization: { enabled: false }
            },
            nodes: {
                shape: "box",
                margin: { top: 6, right: 8, bottom: 6, left: 8 },
                font: { face: "Consolas, Roboto Mono, monospace", size: 13, color: "#000000" },
                borderWidth: 1
            },
            edges: {
                // drawn by #drawEdges
                hidden: true,
                physics: true,
                smooth: false
            }
        });
        this.#network.on("stabilized", () => this.#endSettling());
        this.#network.on("afterDrawing", (ctx: CanvasRenderingContext2D) => this.#drawEdges(ctx));
        this.#network.on("hoverNode", (params: { node: string }) => {
            this.#hoveredNode = "" + params.node;
            this.#network?.redraw();
        });
        this.#network.on("blurNode", () => {
            this.#hoveredNode = undefined;
            this.#network?.redraw();
        });
    }

    destroy() {
        clearTimeout(this.#settleTimer);
        this.#network?.destroy();
        this.#network = undefined;
        this.#root.remove();
    }

    clear() {
        this.#nodes.clear();
        this.#edges.clear();
        this.#edgeList = [];
        this.#legendDiv.innerHTML = "";
        this.#messageDiv.textContent = "";
    }

    render(data: ObjectGraphData) {
        if (!this.#network) this.#createNetwork();
        let network = this.#network!;
        this.#fontColor = getComputedStyle(this.#root).getPropertyValue("--fontColorNormal").trim() || "#c0c0c0";
        this.#labelBackground = getComputedStyle(this.#root).getPropertyValue("--backgroundDark").trim() || "#1e1e1e";

        this.#renderLegend(data);
        let errors = Object.values(data.errors);
        this.#messageDiv.textContent = data.nodes.length == 0 && errors.length > 0 ? errors[0] : "";

        let known: Set<string> = new Set(this.#nodes.getIds().map(id => "" + id));
        let newIds: Set<string> = new Set(data.nodes.map(n => n.id));

        // removed nodes and edges
        let removed = Array.from(known).filter(id => !newIds.has(id));
        this.#nodes.remove(removed);
        removed.forEach(id => known.delete(id));
        let edgeIds: Set<string> = new Set(data.edges.map(e => e.id));
        this.#edges.remove(this.#edges.getIds().filter(id => !edgeIds.has("" + id)));

        // half width and height: drawn nodes have a bounding box, the size of new ones is estimated from the caption
        let captions: Map<string, string> = new Map(data.nodes.map(n => [n.id, n.caption]));
        let halfSize = (id: string): Point => {
            let box = known.has(id) ? network.getBoundingBox(id) : undefined;
            if (box) return { x: (box.right - box.left) / 2, y: (box.bottom - box.top) / 2 };
            // monospace font of size 13: about 8 pixels per character, plus margins
            return { x: (captions.get(id)?.length ?? 3) * 4 + 10, y: 14 };
        };
        let newPositions = this.#placeNewNodes(data, known, known.size > 0 ? network.getPositions() : {}, halfSize);
        let addedNodes: any[] = [];
        let updatedNodes: any[] = [];
        for (let node of data.nodes) {
            let visNode = this.#visNode(node);
            if (known.has(node.id)) {
                updatedNodes.push(visNode);
            } else {
                let position = newPositions.get(node.id);
                if (position) {
                    visNode.x = position.x;
                    visNode.y = position.y;
                }
                addedNodes.push(visNode);
            }
        }

        // existing nodes keep their position while the new ones settle
        let settle = addedNodes.length > 0;
        if (settle && known.size > 0) {
            updatedNodes.forEach(n => n.fixed = { x: true, y: true });
        }
        this.#nodes.update(updatedNodes);
        this.#nodes.add(addedNodes);

        this.#edgeList = data.edges;
        this.#edges.update(data.edges.map(edge => ({ id: edge.id, from: edge.from, to: edge.to })));
        network.redraw();

        if (settle) {
            this.#settling = true;
            network.setOptions({ physics: { enabled: true } });
            network.stabilize(SETTLE_ITERATIONS);
            clearTimeout(this.#settleTimer);
            // in case the event doesn't come
            this.#settleTimer = setTimeout(() => this.#endSettling(), 1500);
            if (known.size == 0) setTimeout(() => network.fit({ animation: false }), 50);
        }
    }

    #endSettling() {
        if (!this.#settling) return;
        this.#settling = false;
        clearTimeout(this.#settleTimer);
        this.#network?.setOptions({ physics: { enabled: false } });
        this.#nodes.update(this.#nodes.getIds().map(id => ({ id: id, fixed: { x: false, y: false } })));
    }

    /**
     * Positions of new nodes: breadth-first from the nodes which already have a position, each new node next to a
     * neighbour in the direction of the arrow between them (the target of an arrow leaving at the right is placed
     * right of its source, a pointer above its object). Nodes without placed neighbours start a new group right of
     * the others.
     */
    #placeNewNodes(data: ObjectGraphData, known: Set<string>, positions: Record<string, Point>,
        halfSizeOf: (id: string) => Point): Map<string, Point> {
        let placed: Map<string, Point> = new Map();
        for (let id of known) {
            if (positions[id]) placed.set(id, positions[id]);
        }
        let result: Map<string, Point> = new Map();

        let neighbours: Map<string, { other: string, direction: EdgeDirection, outgoing: boolean }[]> = new Map();
        let link = (id: string, other: string, direction: EdgeDirection, outgoing: boolean) => {
            let list = neighbours.get(id);
            if (!list) neighbours.set(id, list = []);
            list.push({ other: other, direction: direction, outgoing: outgoing });
        };
        for (let edge of data.edges) {
            if (edge.from == edge.to) continue;
            link(edge.from, edge.to, edge.direction, true);
            link(edge.to, edge.from, edge.direction, false);
        }

        let halfSizes: Map<string, Point> = new Map();
        let halfSize = (id: string) => {
            let size = halfSizes.get(id);
            if (!size) halfSizes.set(id, size = halfSizeOf(id));
            return size;
        };
        let isFree = (id: string, p: Point) => {
            let size = halfSize(id);
            for (let [other, q] of placed) {
                let otherSize = halfSize(other);
                if (Math.abs(q.x - p.x) < size.x + otherSize.x + 20 && Math.abs(q.y - p.y) < size.y + otherSize.y + 15) return false;
            }
            return true;
        };
        let queue: string[] = Array.from(placed.keys());
        let place = (id: string, p: Point) => {
            placed.set(id, p);
            result.set(id, p);
            queue.push(id);
        };

        let newNodes = data.nodes.filter(node => !known.has(node.id));
        while (true) {
            while (queue.length > 0) {
                let id = queue.shift()!;
                let p = placed.get(id)!;
                // new neighbours in the same direction (e.g. elements of a list) side by side, in the order of
                // their arrows
                let groups: Map<string, { direction: EdgeDirection, outgoing: boolean, others: string[] }> = new Map();
                for (let neighbour of neighbours.get(id) ?? []) {
                    if (placed.has(neighbour.other)) continue;
                    let key = neighbour.direction + neighbour.outgoing;
                    let group = groups.get(key);
                    if (!group) groups.set(key, group = { direction: neighbour.direction, outgoing: neighbour.outgoing, others: [] });
                    if (!group.others.includes(neighbour.other)) group.others.push(neighbour.other);
                }
                for (let group of groups.values()) {
                    let v = VECTORS[group.direction];
                    let others = group.others.filter(other => !placed.has(other));
                    let sideways: Point = v.x == 0
                        ? { x: Math.max(110, ...others.map(other => 2 * halfSize(other).x + 30)), y: 0 }
                        : { x: 0, y: Math.max(60, ...others.map(other => 2 * halfSize(other).y + 30)) };
                    others.forEach((other, index) => {
                        let candidate = add(add(p, v, group.outgoing ? PLACEMENT_DISTANCE : -PLACEMENT_DISTANCE),
                            sideways, index - (others.length - 1) / 2);
                        // occupied: move it sideways
                        let position = candidate;
                        for (let i = 1; i < 12 && !isFree(other, position); i++) {
                            position = add(candidate, sideways, (i % 2 == 1 ? 1 : -1) * Math.ceil(i / 2));
                        }
                        place(other, position);
                    });
                }
            }
            let next = newNodes.find(node => !placed.has(node.id));
            if (!next) break;
            let all = Array.from(placed.entries());
            place(next.id, all.length == 0 ? { x: 0, y: 0 } : {
                x: Math.max(...all.map(([id, p]) => p.x + halfSize(id).x)) + halfSize(next.id).x + 100,
                y: Math.min(...all.map(([, p]) => p.y))
            });
        }
        return result;
    }

    /**
     * Draws the arrows (called after vis-network has drawn the nodes, so the bounding boxes are up to date).
     * "destination-over" puts them below the nodes, so everything is drawn in reverse order: label texts, label
     * backgrounds, arrows.
     */
    #drawEdges(ctx: CanvasRenderingContext2D) {
        let network = this.#network;
        if (!network || this.#edgeList.length == 0) return;

        let boxes: Map<string, Box | undefined> = new Map();
        let boxOf = (id: string) => {
            if (!boxes.has(id)) boxes.set(id, network.getBoundingBox(id));
            return boxes.get(id);
        };

        let sides: Map<string, SideAnchors> = new Map();
        let addAnchor = (nodeId: string, box: Box, side: EdgeDirection, edge: DrawnEdge, isStart: boolean, other: Point) => {
            let key = nodeId + "\u0000" + side;
            let entry = sides.get(key);
            if (!entry) sides.set(key, entry = { box: box, side: side, anchors: [] });
            entry.anchors.push({ edge: edge, isStart: isStart, other: other });
        };

        let edges: DrawnEdge[] = [];
        for (let data of this.#edgeList) {
            let from = boxOf(data.from), to = boxOf(data.to);
            if (!from || !to) continue;
            let endSide = data.from == data.to ? data.direction : this.#entrySide(from, data.direction, to);
            let edge: DrawnEdge = { data: data, from: from, to: to, startSide: data.direction, endSide: endSide };
            edges.push(edge);
            addAnchor(data.from, from, data.direction, edge, true, center(to));
            addAnchor(data.to, to, endSide, edge, false, center(from));
        }

        // spread the ends at each side along it, ordered by the position of the node at the other end; arrows between
        // the same nodes by id, so their order stays the same and is the same at both ends (they don't cross)
        for (let { box, side, anchors } of sides.values()) {
            let horizontal = isHorizontalSide(side);
            anchors.sort((a, b) => (horizontal ? a.other.x - b.other.x : a.other.y - b.other.y)
                || (a.edge.data.id < b.edge.data.id ? -1 : a.edge.data.id > b.edge.data.id ? 1 : 0));
            let begin = horizontal ? box.left : box.top;
            let length = horizontal ? box.right - box.left : box.bottom - box.top;
            let margin = Math.min(8, length / 4);
            anchors.forEach((anchor, i) => {
                let point = pointOnSide(box, side, begin + margin + (length - 2 * margin) * (i + 0.5) / anchors.length);
                if (anchor.isStart) anchor.edge.start = point;
                else anchor.edge.end = point;
            });
        }

        let highlighted: Set<string> = new Set(network.getSelectedNodes().map(id => "" + id));
        if (this.#hoveredNode) highlighted.add(this.#hoveredNode);

        let curves = edges.map(edge => ({ edge: edge, points: this.#controlPoints(edge) }));

        ctx.save();
        ctx.globalCompositeOperation = "destination-over";
        ctx.font = LABEL_FONT;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        let labels = curves.filter(c => c.edge.data.caption != "").map(c => {
            let middle = bezierPoint(c.points[0], c.points[1], c.points[2], c.points[3], 0.5);
            let isLoop = c.edge.data.from == c.edge.data.to;
            // the label of a loop goes beyond its tip, so that it doesn't hide the loop
            let width = ctx.measureText(c.edge.data.caption).width;
            let v = VECTORS[c.edge.startSide];
            return {
                text: c.edge.data.caption,
                position: isLoop ? add(middle, v, (v.x != 0 ? width / 2 : 7) + 4) : middle
            };
        });
        ctx.fillStyle = this.#fontColor;
        for (let label of labels) ctx.fillText(label.text, label.position.x, label.position.y);
        ctx.fillStyle = this.#labelBackground;
        for (let label of labels) {
            let width = ctx.measureText(label.text).width;
            ctx.fillRect(label.position.x - width / 2 - 2, label.position.y - 7, width + 4, 14);
        }

        for (let { edge, points } of curves) {
            let isHighlighted = highlighted.has(edge.data.from) || highlighted.has(edge.data.to);
            let color = edge.data.isPointerEdge ? POINTER_EDGE_COLOR : isHighlighted ? this.#fontColor : EDGE_COLOR;
            let [p0, p1, p2, p3] = points;
            // arrow head pointing into the target node
            let outward = VECTORS[edge.endSide];
            let base = add(p3, outward, ARROW_LENGTH);
            let across = { x: -outward.y, y: outward.x };
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(p3.x, p3.y);
            ctx.lineTo(base.x + across.x * 4.5, base.y + across.y * 4.5);
            ctx.lineTo(base.x - across.x * 4.5, base.y - across.y * 4.5);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = color;
            ctx.lineWidth = (edge.data.isPointerEdge ? 2 : 1.2) + (isHighlighted ? 0.8 : 0);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, base.x, base.y);
            ctx.stroke();
        }
        ctx.restore();
    }

    /**
     * Side where an arrow enters its target: if the target lies ahead in the direction of the arrow, the side facing
     * its source, otherwise the one facing the point where the arrow leaves its source. If the target lies behind
     * that point (and the arrow would have to cross the source), it enters at the side of the target which is turned
     * to the way around.
     */
    #entrySide(from: Box, direction: EdgeDirection, to: Box): EdgeDirection {
        let v = VECTORS[direction];
        let exit = add(middleOfSide(from, direction), v, 10);
        let c = center(to);
        let width = to.right - to.left, height = to.bottom - to.top;
        let ahead = (c.x - exit.x) * v.x + (c.y - exit.y) * v.y - (v.x != 0 ? width : height) / 2;
        if (ahead > 15) return OPPOSITE[direction];

        let dx = exit.x - c.x, dy = exit.y - c.y;
        let side: EdgeDirection = Math.abs(dx) * height >= Math.abs(dy) * width
            ? (dx >= 0 ? "right" : "left")
            : (dy >= 0 ? "bottom" : "top");
        if (side != direction) return side;

        let horizontal = v.y == 0;
        let overlapping = horizontal
            ? to.top < from.bottom + 10 && to.bottom > from.top - 10
            : to.left < from.right + 10 && to.right > from.left - 10;
        if (!overlapping) return side;
        let fromCenter = center(from);
        return horizontal ? (c.y < fromCenter.y - 1 ? "top" : "bottom") : (c.x < fromCenter.x - 1 ? "left" : "right");
    }

    /** start point, two control points and end point of the bezier curve of an arrow */
    #controlPoints(edge: DrawnEdge): Point[] {
        let start = edge.start!, end = edge.end!;
        let v = VECTORS[edge.startSide];
        if (edge.data.from == edge.data.to) {
            // loop leaving and entering the same side
            let along = isHorizontalSide(edge.startSide) ? { x: 1, y: 0 } : { x: 0, y: 1 };
            let sign = (end.x - start.x) * along.x + (end.y - start.y) * along.y >= 0 ? 1 : -1;
            return [start, add(add(start, v, 40), along, -15 * sign), add(add(end, v, 40), along, 15 * sign), end];
        }
        let k = clamp(Math.hypot(end.x - start.x, end.y - start.y) * 0.45, 25, 120);
        return [start, add(start, v, k), add(end, VECTORS[edge.endSide], k), end];
    }

    #visNode(node: GraphNodeData): any {
        let tooltip = document.createElement("div");
        tooltip.classList.add("jo_vd_tooltip");
        let heading = DOM.makeDiv(tooltip, "jo_vd_tooltipHeading");
        heading.textContent = node.isPointer ? node.caption : node.className;
        if (node.stale) {
            let stale = DOM.makeDiv(tooltip, "jo_vd_tooltipStale");
            stale.textContent = VDM.stale();
        }
        for (let detail of node.details) {
            let line = DOM.makeDiv(tooltip, "jo_vd_tooltipLine");
            line.textContent = `${detail.name} = ${detail.value}`;
        }

        return {
            id: node.id,
            label: node.caption,
            title: tooltip,
            shape: node.isPointer ? "ellipse" : "box",
            opacity: node.stale ? 0.4 : 1,
            color: {
                background: node.color,
                border: node.isPointer ? POINTER_EDGE_COLOR : borderColor(node.color),
                highlight: { background: node.color, border: "#ffffff" },
                hover: { background: node.color, border: "#ffffff" }
            },
            font: { bold: node.isPointer ? { color: "#000000" } : undefined },
            borderWidth: node.hasMore ? 2 : 1,
            shapeProperties: { borderDashes: node.hasMore ? [5, 4] : false }
        };
    }

    #renderLegend(data: ObjectGraphData) {
        this.#legendDiv.innerHTML = "";
        if (data.legend.length == 0) return;
        let caption = DOM.makeSpan(this.#legendDiv, "jo_vd_legendCaption");
        caption.textContent = VDM.legend();
        for (let entry of data.legend) {
            let chip = DOM.makeSpan(this.#legendDiv, "jo_vd_legendChip");
            chip.style.backgroundColor = entry.color;
            chip.textContent = entry.className;
        }
    }

}
