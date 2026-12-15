import { DOM } from "../../../../../tools/DOM";
import type { Point } from "../graph/GraphGeometry";
import { borderColor, format, svg, TextMeasure } from "../SvgTools";
import { cssColor, isDarkColor } from "../VisualDebuggerMarks";
import { VDM } from "../VisualDebuggerMessages";
import type { AdjacencyMatrixData, MatrixNode } from "./AdjacencyMatrixExtractor";
import { DrawnEdge, drawnEdges, EDGE_LENGTH, EdgeShape, edgeShape, layoutMatrixGraph, loopDirection, neighborsOf, tangentPointOf } from "./MatrixGraphLayout";

/** pixels per unit at zoom 1 (as in the object graph) */
const UNIT_PIXELS = 28;
/** the automatic zoom ("fit") stays in this range: larger graphs are panned instead of shrunk until unreadable */
const MIN_FIT_ZOOM = 0.4;
const MAX_FIT_ZOOM = 1.5;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 4;

const NODE_FONT_SIZE = 0.5;
const WEIGHT_FONT_SIZE = 0.42;
/** radius of the nodes: depends on the longest caption (all nodes have the same size) */
const MIN_RADIUS = 0.75;
const MAX_RADIUS = 1.6;
const TEXT_PADDING = 0.22;
/** at least this much of an edge is visible between two adjacent nodes (units) */
const MIN_EDGE_GAP = 2.5;
/** edges end a little before the node's circle */
const EDGE_GAP = 0.06;
const ARROW_LENGTH = 0.4;
const ARROW_WIDTH = 0.3;
const MAX_LABEL_WIDTH = 3;
/** margin around the graph when it is fitted into the view (units) */
const FIT_MARGIN = 1;
const ANIMATION_MS = 350;
/** color of nodes without fill color set by the program */
const NODE_COLOR = "#8ecae6";

type NodeElement = {
    group: SVGGElement;
    circle: SVGCircleElement;
    /** border set by the program */
    mark: SVGCircleElement;
    caption: SVGTextElement;
    title: SVGTitleElement;
};

type EdgeElement = {
    group: SVGGElement;
    /** invisible wide path: shows the tooltip */
    hit: SVGPathElement;
    line: SVGPathElement;
    heads: SVGPathElement;
    labelBackground: SVGRectElement;
    label: SVGTextElement;
    /** fill color set by the program for an edge without label */
    dot: SVGCircleElement;
    title: SVGTitleElement;
    edge: DrawnEdge;
};

type Gesture =
    | { kind: "pan", pointerId: number, startX: number, startY: number, panX: number, panY: number }
    | { kind: "drag", pointerId: number, index: number, grab: Point, start: Point, moved: boolean }
    | { kind: "pinch", distance: number, middle: Point, zoom: number, panX: number, panY: number };

type Box = { left: number, top: number, right: number, bottom: number };

/**
 * Renderer of the visualizer "Adjacency matrix" (see adjacency_matrix_visualizer.md): the graph as SVG in units (one
 * unit is UNIT_PIXELS * zoom pixels), nodes as circles, edges as lines or arrows with their weights in the middle.
 * - Layout (MatrixGraphLayout): computed when the graph is shown the first time and when the number of nodes changes;
 *   while it stays the same, the nodes keep their positions (edges and weights that change are just redrawn). Button
 *   "arrange" computes a new layout from scratch. Nodes glide to their new positions.
 * - The user can drag nodes anywhere; dragged nodes keep their positions in later layouts until the program restarts.
 * - Zoom: mouse wheel, pinch; pan: right mouse button, left mouse button on the background, one-finger drag; button
 *   "fit" (also the default after the program starts).
 * - Marks of the program: border and fill color of nodes, color of an edge's line (border) and label (fill).
 */
export class AdjacencyMatrixRenderer {

    #root: HTMLDivElement;
    #infoDiv: HTMLDivElement;
    #messageDiv: HTMLDivElement;
    #canvasDiv: HTMLDivElement;
    #svg: SVGSVGElement;
    #viewport: SVGGElement;
    #edgeLayer: SVGGElement;
    #nodeLayer: SVGGElement;

    #measure = new TextMeasure();

    #data?: AdjacencyMatrixData;
    #edges: DrawnEdge[] = [];
    #neighbors: number[][] = [];
    /** positions of the nodes (index = node), kept while the number of nodes stays the same */
    #positions: Point[] = [];
    /** positions drawn (interpolated while nodes glide) */
    #drawnPositions: Point[] = [];
    /** nodes the user has dragged: they keep their positions in later layouts */
    #fixed: Set<number> = new Set();
    #radius: number = MIN_RADIUS;

    #nodeElements: NodeElement[] = [];
    #edgeElements: Map<string, EdgeElement> = new Map();
    #hovered?: number;

    #zoom: number = 1;
    #panX: number = 0;
    #panY: number = 0;
    #fitPending: boolean = true;

    #animationFrame?: number;
    #lastRenderTime: number = 0;
    #gesture?: Gesture;
    #touches: Map<number, Point> = new Map();
    /** data which came while the user dragged a node: rendered after the drop */
    #pendingData?: AdjacencyMatrixData;

    constructor(panel: HTMLDivElement) {
        this.#root = DOM.makeDiv(panel, "jo_vd_graph", "jo_vd_matrixGraph");
        let header = DOM.makeDiv(this.#root, "jo_vd_graphHeader");
        this.#infoDiv = DOM.makeDiv(header, "jo_vd_legend", "jo_vd_matrixInfo");
        let arrangeButton = DOM.makeDiv(header, "img_graph-layout", "jo_button", "jo_active", "jo_vd_fitButton", "jo_vd_arrangeButton");
        arrangeButton.title = VDM.rearrange();
        arrangeButton.addEventListener("click", () => this.rearrange());
        let fitButton = DOM.makeDiv(header, "img_zoom-fit", "jo_button", "jo_active", "jo_vd_fitButton");
        fitButton.title = VDM.fit();
        fitButton.addEventListener("click", () => this.fit());
        this.#messageDiv = DOM.makeDiv(this.#root, "jo_vd_message", "jo_vd_errorText");
        this.#canvasDiv = DOM.makeDiv(this.#root, "jo_vd_graphCanvas");

        this.#svg = svg(this.#canvasDiv, "svg", ["jo_vd_graphSvg"]);
        this.#viewport = svg(this.#svg, "g");
        this.#edgeLayer = svg(this.#viewport, "g", ["jo_vd_edges"]);
        this.#nodeLayer = svg(this.#viewport, "g", ["jo_vd_nodes"]);
        this.#applyView();
        this.#installInteraction();
    }

    destroy() {
        this.#stopAnimation();
        this.#root.remove();
    }

    /**
     * The program starts: no graph, no positions (also not of dragged nodes), the next rendering is fitted into the view
     */
    clear() {
        this.resetLayout();
        this.#data = undefined;
        this.#pendingData = undefined;
        this.#edges = [];
        this.#nodeElements = [];
        this.#edgeElements.clear();
        this.#nodeLayer.replaceChildren();
        this.#edgeLayer.replaceChildren();
        this.#infoDiv.textContent = "";
        this.#messageDiv.textContent = "";
    }

    /** the next rendering is fitted into the view */
    requestFit() {
        this.#fitPending = true;
    }

    /** another graph (e.g. the user edited the matrix expression): the next rendering computes a new layout and fits it */
    resetLayout() {
        this.#stopAnimation();
        this.#positions = [];
        this.#drawnPositions = [];
        this.#fixed.clear();
        this.#fitPending = true;
    }

    /** button "arrange": a new layout from scratch, also for dragged nodes */
    rearrange() {
        let data = this.#data;
        if (!data || data.nodes.length == 0) return;
        let drawn = this.#drawnPositions;
        this.resetLayout();
        this.#drawnPositions = drawn;
        this.render(data);
    }

    render(data: AdjacencyMatrixData) {
        if (this.#gesture?.kind == "drag") {
            this.#pendingData = data;
            return;
        }
        this.#data = data;
        let n = data.nodes.length;
        this.#infoDiv.textContent = n == 0 ? "" : `${data.directed ? VDM.directed() : VDM.undirected()}, ${data.weighted ? VDM.weighted() : VDM.unweighted()}`;
        this.#messageDiv.textContent = data.error ?? data.warning ?? "";
        this.#root.classList.toggle("jo_vd_staleGraph", data.stale);

        // without nodes (e.g. the expression can't be evaluated at the moment) the positions are kept for later
        let start = this.#drawnPositions.slice();
        this.#radius = this.#radiusFor(data.nodes);
        let relayout = n > 0 && this.#positions.length != n;
        if (relayout) {
            let previous = this.#positions.length > 0 ? this.#positions : undefined;
            // larger nodes (long names) are farther apart
            let edgeLength = Math.max(EDGE_LENGTH, 2 * this.#radius + MIN_EDGE_GAP);
            this.#positions = layoutMatrixGraph(n, data.entries, { previous: previous, fixed: this.#fixed, edgeLength: edgeLength });
            for (let index of Array.from(this.#fixed)) if (index >= n) this.#fixed.delete(index);
        }
        this.#neighbors = neighborsOf(n, data.entries);
        this.#edges = n > 0 ? drawnEdges(data, index => this.#nameOf(index)) : [];
        this.#updateNodeElements(data.nodes, start.length > 0);

        if (n == 0) {
            this.#stopAnimation();
            this.#drawEdges([]);
            return;
        }
        if (this.#fitPending || (relayout && !this.#isVisible())) this.fit();

        // renderings in quick succession (slow program run): shorter animations
        let now = performance.now();
        let duration = Math.min(ANIMATION_MS, (now - this.#lastRenderTime) * 0.8);
        this.#lastRenderTime = now;
        let moved = this.#positions.some((p, i) => start[i] && (start[i].x != p.x || start[i].y != p.y));
        if (moved && duration > 40) {
            this.#animate(start, duration);
        } else {
            this.#stopAnimation();
            this.#draw(this.#positions);
        }
    }

    #nameOf(index: number): string {
        return this.#data?.nodes[index]?.name ?? String(index);
    }

    #radiusFor(nodes: MatrixNode[]): number {
        let width = Math.max(0, ...nodes.map(node => this.#measure.width(node.name ?? String(node.index), NODE_FONT_SIZE)));
        return Math.max(MIN_RADIUS, Math.min(MAX_RADIUS, width / 2 + TEXT_PADDING));
    }

    // ----------------------------- view ------------------------------------------------

    #scale(): number {
        return this.#zoom * UNIT_PIXELS;
    }

    #applyView() {
        let scale = this.#scale();
        this.#viewport.setAttribute("transform", `translate(${format(this.#panX)} ${format(this.#panY)}) scale(${format(scale)})`);
        // lines at least about one pixel wide
        let stroke = Math.max(0.05, 1.2 / scale);
        this.#viewport.style.setProperty("--jo_vd_stroke", format(stroke));
        this.#edgeLayer.setAttribute("stroke-width", format(stroke));
        this.#nodeLayer.setAttribute("stroke-width", format(stroke));
    }

    /** sets the zoom, the point at (x, y) (pixels in the canvas) stays where it is */
    #zoomAt(zoom: number, x: number, y: number) {
        zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
        let ux = (x - this.#panX) / this.#scale(), uy = (y - this.#panY) / this.#scale();
        this.#zoom = zoom;
        this.#panX = x - ux * this.#scale();
        this.#panY = y - uy * this.#scale();
        this.#applyView();
    }

    /** bounding box of nodes, self-loops and their labels (units) */
    #boundingBox(): Box | undefined {
        if (this.#positions.length == 0) return undefined;
        let box: Box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
        let include = (p: Point, margin: number) => {
            box.left = Math.min(box.left, p.x - margin);
            box.top = Math.min(box.top, p.y - margin);
            box.right = Math.max(box.right, p.x + margin);
            box.bottom = Math.max(box.bottom, p.y + margin);
        };
        this.#positions.forEach(p => include(p, this.#radius));
        for (let edge of this.#edges) {
            if (edge.loop) include(this.#shapeOf(edge, this.#positions).middle, 0.6);
        }
        return box;
    }

    #isVisible(): boolean {
        let box = this.#boundingBox();
        if (!box) return true;
        let scale = this.#scale();
        return box.left * scale + this.#panX >= 0 && box.top * scale + this.#panY >= 0
            && box.right * scale + this.#panX <= this.#canvasDiv.clientWidth && box.bottom * scale + this.#panY <= this.#canvasDiv.clientHeight;
    }

    /**
     * Zoom (between 40 % and 150 %) and pan so that the whole graph is visible; if it is too large, its top left part
     */
    fit() {
        let box = this.#boundingBox();
        let width = this.#canvasDiv.clientWidth, height = this.#canvasDiv.clientHeight;
        if (!box || width == 0 || height == 0) {
            this.#fitPending = true;
            return;
        }
        this.#fitPending = false;
        let w = box.right - box.left + 2 * FIT_MARGIN, h = box.bottom - box.top + 2 * FIT_MARGIN;
        let zoom = Math.min(width / (w * UNIT_PIXELS), height / (h * UNIT_PIXELS));
        this.#zoom = Math.max(MIN_FIT_ZOOM, Math.min(MAX_FIT_ZOOM, zoom));
        let scale = this.#scale();
        this.#panX = w * scale <= width ? (width - w * scale) / 2 - (box.left - FIT_MARGIN) * scale : -(box.left - FIT_MARGIN) * scale;
        this.#panY = h * scale <= height ? (height - h * scale) / 2 - (box.top - FIT_MARGIN) * scale : -(box.top - FIT_MARGIN) * scale;
        this.#applyView();
    }

    // ----------------------------- drawing ---------------------------------------------

    #updateNodeElements(nodes: MatrixNode[], animateNew: boolean) {
        while (this.#nodeElements.length > nodes.length) this.#nodeElements.pop()!.group.remove();
        while (this.#nodeElements.length < nodes.length) {
            let element = this.#createNodeElement(this.#nodeElements.length);
            if (animateNew) element.group.classList.add("jo_vd_appearing");
            this.#nodeElements.push(element);
        }
        nodes.forEach((node, i) => this.#updateNodeElement(this.#nodeElements[i], node));
    }

    #createNodeElement(index: number): NodeElement {
        let group = svg(this.#nodeLayer, "g", ["jo_vd_matrixNode"]);
        group.dataset.index = "" + index;
        let title = svg(group, "title");
        let circle = svg(group, "circle", ["jo_vd_matrixNodeCircle"]);
        let mark = svg(group, "circle", ["jo_vd_markBorder"]);
        let caption = svg(group, "text", ["jo_vd_matrixNodeCaption"]);
        caption.setAttribute("font-size", format(NODE_FONT_SIZE));
        group.addEventListener("pointerenter", () => this.#setHovered(index));
        group.addEventListener("pointerleave", () => this.#setHovered(undefined));
        return { group: group, circle: circle, mark: mark, caption: caption, title: title };
    }

    #updateNodeElement(element: NodeElement, node: MatrixNode) {
        let r = format(this.#radius);
        let fill = node.fill === undefined ? NODE_COLOR : cssColor(node.fill);
        element.circle.setAttribute("r", r);
        element.circle.setAttribute("fill", fill);
        element.circle.setAttribute("stroke", borderColor(fill));
        element.mark.setAttribute("r", r);
        element.mark.style.display = node.border === undefined ? "none" : "";
        if (node.border !== undefined) element.mark.setAttribute("stroke", cssColor(node.border));
        let caption = node.name ?? String(node.index);
        element.caption.textContent = this.#measure.truncate(caption, NODE_FONT_SIZE, 2 * this.#radius - TEXT_PADDING);
        element.caption.classList.toggle("jo_vd_onDarkColor", node.fill !== undefined && isDarkColor(node.fill));
        element.title.textContent = VDM.node(node.index) + (node.name === undefined ? "" : ": " + node.name);
    }

    #draw(positions: Point[]) {
        this.#drawnPositions = positions;
        this.#nodeElements.forEach((element, i) => {
            let p = positions[i];
            if (p) element.group.setAttribute("transform", `translate(${format(p.x)} ${format(p.y)})`);
        });
        this.#drawEdges(positions);
    }

    #shapeOf(edge: DrawnEdge, positions: Point[]): EdgeShape {
        let outward = edge.loop ? loopDirection(edge.from, positions, this.#neighbors[edge.from] ?? []) : { x: 0, y: -1 };
        return edgeShape(edge, positions[edge.from], positions[edge.to], this.#radius + EDGE_GAP, outward);
    }

    #drawEdges(positions: Point[]) {
        let seen: Set<string> = new Set();
        for (let edge of this.#edges) {
            if (!positions[edge.from] || !positions[edge.to]) continue;
            seen.add(edge.id);
            let element = this.#edgeElements.get(edge.id);
            if (!element) {
                let group = svg(this.#edgeLayer, "g", ["jo_vd_edge"]);
                element = {
                    group: group, hit: svg(group, "path", ["jo_vd_edgeHit"]), line: svg(group, "path", ["jo_vd_edgeLine"]),
                    heads: svg(group, "path", ["jo_vd_arrowHeads"]), labelBackground: svg(group, "rect", ["jo_vd_edgeLabelBackground"]),
                    label: svg(group, "text", ["jo_vd_edgeLabel"]), dot: svg(group, "circle", ["jo_vd_edgeDot"]), title: svg(group, "title"),
                    edge: edge
                };
                element.label.setAttribute("font-size", format(WEIGHT_FONT_SIZE));
                element.dot.setAttribute("r", "0.2");
                this.#edgeElements.set(edge.id, element);
            }
            element.edge = edge;
            element.group.classList.toggle("jo_vd_highlighted", this.#hovered !== undefined && (edge.from == this.#hovered || edge.to == this.#hovered));
            this.#drawEdge(element, this.#shapeOf(edge, positions), positions);
        }
        for (let [id, element] of Array.from(this.#edgeElements.entries())) {
            if (!seen.has(id)) {
                element.group.remove();
                this.#edgeElements.delete(id);
            }
        }
    }

    #drawEdge(element: EdgeElement, shape: EdgeShape, positions: Point[]) {
        let edge = element.edge;
        let heads: string[] = [];
        // arrow head at a point, coming from the direction of the tangent point; returns where the line ends
        let head = (tip: Point, from: Point): Point => {
            let dx = tip.x - from.x, dy = tip.y - from.y;
            let length = Math.hypot(dx, dy) || 1;
            let ux = dx / length, uy = dy / length;
            let base = { x: tip.x - ux * ARROW_LENGTH, y: tip.y - uy * ARROW_LENGTH };
            let nx = -uy * ARROW_WIDTH / 2, ny = ux * ARROW_WIDTH / 2;
            heads.push(`M${format(tip.x)} ${format(tip.y)}L${format(base.x + nx)} ${format(base.y + ny)}L${format(base.x - nx)} ${format(base.y - ny)}Z`);
            return { x: tip.x - ux * ARROW_LENGTH * 0.8, y: tip.y - uy * ARROW_LENGTH * 0.8 };
        };
        let p = shape.p, q = shape.q;
        if (edge.heads != "none") q = head(shape.q, tangentPointOf(shape, false));
        if (edge.heads == "both") p = head(shape.p, tangentPointOf(shape, true));

        let d: string;
        switch (shape.kind) {
            case "line": d = `M${format(p.x)} ${format(p.y)}L${format(q.x)} ${format(q.y)}`; break;
            case "quadratic": d = `M${format(p.x)} ${format(p.y)}Q${format(shape.c.x)} ${format(shape.c.y)} ${format(q.x)} ${format(q.y)}`; break;
            case "cubic": d = `M${format(p.x)} ${format(p.y)}C${format(shape.c1.x)} ${format(shape.c1.y)} ${format(shape.c2.x)} ${format(shape.c2.y)} ${format(q.x)} ${format(q.y)}`; break;
        }
        element.line.setAttribute("d", d);
        element.hit.setAttribute("d", d);
        element.heads.setAttribute("d", heads.join(""));
        element.title.textContent = edge.tooltip;

        // border set by the program: color of the line
        let marked = edge.border !== undefined;
        element.group.classList.toggle("jo_vd_markedEdge", marked);
        element.line.style.stroke = marked ? cssColor(edge.border!) : "";
        element.heads.style.fill = marked ? cssColor(edge.border!) : "";

        let middle = shape.middle;
        if (edge.loop) {
            // beyond the loop's apex
            let outward = loopDirection(edge.from, positions, this.#neighbors[edge.from] ?? []);
            middle = { x: middle.x + outward.x * 0.35, y: middle.y + outward.y * 0.35 };
        }
        let fill = edge.fill === undefined ? undefined : cssColor(edge.fill);
        let showLabel = edge.label !== undefined && edge.label != "";
        element.label.style.display = showLabel ? "" : "none";
        element.labelBackground.style.display = showLabel ? "" : "none";
        // fill color set by the program: background of the label, a dot if there's no label
        element.dot.style.display = !showLabel && fill ? "" : "none";
        if (!showLabel && fill) {
            element.dot.setAttribute("cx", format(middle.x));
            element.dot.setAttribute("cy", format(middle.y));
            element.dot.style.fill = fill;
        }
        if (showLabel) {
            let text = this.#measure.truncate(edge.label!, WEIGHT_FONT_SIZE, MAX_LABEL_WIDTH);
            let width = this.#measure.width(text, WEIGHT_FONT_SIZE);
            element.label.textContent = text;
            element.label.setAttribute("x", format(middle.x));
            element.label.setAttribute("y", format(middle.y));
            element.label.classList.toggle("jo_vd_onDarkColor", edge.fill !== undefined && isDarkColor(edge.fill));
            element.label.classList.toggle("jo_vd_onLightColor", edge.fill !== undefined && !isDarkColor(edge.fill));
            element.labelBackground.setAttribute("x", format(middle.x - width / 2 - 0.1));
            element.labelBackground.setAttribute("y", format(middle.y - WEIGHT_FONT_SIZE * 0.68));
            element.labelBackground.setAttribute("width", format(width + 0.2));
            element.labelBackground.setAttribute("height", format(WEIGHT_FONT_SIZE * 1.36));
            element.labelBackground.setAttribute("rx", "0.1");
            element.labelBackground.classList.toggle("jo_vd_filledLabel", fill !== undefined);
            element.labelBackground.style.fill = fill ?? "";
        }
    }

    #setHovered(index: number | undefined) {
        if (this.#gesture) return;
        this.#hovered = index;
        for (let element of this.#edgeElements.values()) {
            element.group.classList.toggle("jo_vd_highlighted", index !== undefined && (element.edge.from == index || element.edge.to == index));
        }
    }

    // ----------------------------- animation -------------------------------------------

    #stopAnimation() {
        if (this.#animationFrame !== undefined) cancelAnimationFrame(this.#animationFrame);
        this.#animationFrame = undefined;
    }

    /** nodes glide from their positions in start to their new positions */
    #animate(start: Point[], duration: number) {
        this.#stopAnimation();
        let target = this.#positions;
        let begin = performance.now();
        let frame = (now: number) => {
            let t = Math.min(1, (now - begin) / duration);
            let e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            let positions = target.map((p, i) => {
                let s = start[i];
                return s ? { x: s.x + (p.x - s.x) * e, y: s.y + (p.y - s.y) * e } : p;
            });
            this.#draw(t < 1 ? positions : target);
            this.#animationFrame = t < 1 ? requestAnimationFrame(frame) : undefined;
        };
        this.#animationFrame = requestAnimationFrame(frame);
    }

    // ----------------------------- interaction -----------------------------------------

    #canvasPoint(event: { clientX: number, clientY: number }): Point {
        let rect = this.#svg.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }

    #unitPoint(p: Point): Point {
        return { x: (p.x - this.#panX) / this.#scale(), y: (p.y - this.#panY) / this.#scale() };
    }

    #installInteraction() {
        let svgElement = this.#svg;
        svgElement.addEventListener("contextmenu", (event) => event.preventDefault());

        svgElement.addEventListener("wheel", (event) => {
            event.preventDefault();
            let p = this.#canvasPoint(event);
            // pinch on touchpads comes as wheel event with ctrlKey
            let factor = Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015) * (event.deltaMode == 1 ? 20 : 1));
            this.#zoomAt(this.#zoom * factor, p.x, p.y);
        }, { passive: false });

        svgElement.addEventListener("pointerdown", (event) => {
            let p = this.#canvasPoint(event);
            if (event.pointerType == "touch") {
                this.#touches.set(event.pointerId, p);
                if (this.#touches.size == 2) {
                    this.#cancelDrag();
                    this.#startPinch();
                    return;
                }
                if (this.#touches.size > 2) return;
            }
            let nodeGroup = (<Element>event.target).closest?.(".jo_vd_matrixNode") as SVGGElement | null;
            let index = nodeGroup ? parseInt(nodeGroup.dataset.index ?? "") : NaN;
            if ((event.button == 0 || event.pointerType == "touch") && this.#positions[index]) {
                if (this.#animationFrame !== undefined) {
                    this.#stopAnimation();
                    this.#draw(this.#positions);
                }
                let position = this.#positions[index];
                let u = this.#unitPoint(p);
                this.#gesture = {
                    kind: "drag", pointerId: event.pointerId, index: index, grab: { x: u.x - position.x, y: u.y - position.y },
                    start: position, moved: false
                };
                nodeGroup!.classList.add("jo_vd_dragged");
            } else if (event.button == 0 || event.button == 1 || event.button == 2) {
                this.#gesture = { kind: "pan", pointerId: event.pointerId, startX: p.x, startY: p.y, panX: this.#panX, panY: this.#panY };
                svgElement.classList.add("jo_vd_panning");
            } else {
                return;
            }
            event.preventDefault();
            svgElement.setPointerCapture?.(event.pointerId);
        });

        svgElement.addEventListener("pointermove", (event) => {
            let p = this.#canvasPoint(event);
            if (event.pointerType == "touch" && this.#touches.has(event.pointerId)) {
                this.#touches.set(event.pointerId, p);
                if (this.#gesture?.kind == "pinch") {
                    this.#updatePinch();
                    return;
                }
            }
            let gesture = this.#gesture;
            if (!gesture || gesture.kind == "pinch" || gesture.pointerId != event.pointerId) return;
            if (gesture.kind == "pan") {
                this.#panX = gesture.panX + p.x - gesture.startX;
                this.#panY = gesture.panY + p.y - gesture.startY;
                this.#applyView();
                return;
            }
            // dragging a node: free positions (no grid)
            let u = this.#unitPoint(p);
            let position = { x: u.x - gesture.grab.x, y: u.y - gesture.grab.y };
            gesture.moved ||= Math.hypot(position.x - gesture.start.x, position.y - gesture.start.y) > 0.1;
            this.#positions = this.#positions.slice();
            this.#positions[gesture.index] = position;
            this.#draw(this.#positions);
        });

        let end = (event: PointerEvent) => {
            if (event.pointerType == "touch") {
                this.#touches.delete(event.pointerId);
                if (this.#gesture?.kind == "pinch") {
                    if (this.#touches.size < 2) this.#gesture = undefined;
                    return;
                }
            }
            let gesture = this.#gesture;
            if (!gesture || gesture.kind == "pinch" || gesture.pointerId != event.pointerId) return;
            this.#gesture = undefined;
            svgElement.classList.remove("jo_vd_panning");
            if (gesture.kind == "drag") {
                this.#nodeElements[gesture.index]?.group.classList.remove("jo_vd_dragged");
                if (gesture.moved) this.#fixed.add(gesture.index);
                if (this.#pendingData) {
                    let data = this.#pendingData;
                    this.#pendingData = undefined;
                    this.render(data);
                }
            }
        };
        svgElement.addEventListener("pointerup", end);
        svgElement.addEventListener("pointercancel", (event) => {
            if (this.#gesture?.kind == "drag" && this.#gesture.pointerId == event.pointerId) this.#cancelDrag();
            end(event);
        });
    }

    #startPinch() {
        let [a, b] = Array.from(this.#touches.values());
        this.#gesture = {
            kind: "pinch", distance: Math.hypot(a.x - b.x, a.y - b.y) || 1, middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
            zoom: this.#zoom, panX: this.#panX, panY: this.#panY
        };
    }

    #updatePinch() {
        let gesture = this.#gesture;
        if (gesture?.kind != "pinch") return;
        let [a, b] = Array.from(this.#touches.values());
        let distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        let middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        // zoom around the start's middle, then move with the fingers
        this.#zoom = gesture.zoom;
        this.#panX = gesture.panX;
        this.#panY = gesture.panY;
        this.#zoomAt(gesture.zoom * distance / gesture.distance, gesture.middle.x, gesture.middle.y);
        this.#panX += middle.x - gesture.middle.x;
        this.#panY += middle.y - gesture.middle.y;
        this.#applyView();
    }

    /** the dragged node goes back to where it was */
    #cancelDrag() {
        let gesture = this.#gesture;
        if (gesture?.kind != "drag") return;
        this.#gesture = undefined;
        this.#nodeElements[gesture.index]?.group.classList.remove("jo_vd_dragged");
        this.#positions = this.#positions.slice();
        this.#positions[gesture.index] = gesture.start;
        this.#draw(this.#positions);
    }

}
