import { DOM } from "../../../../../tools/DOM";
import { cssColor, RIBBON_CORNERS, RibbonCorner } from "../VisualDebuggerMarks";
import { VDM } from "../VisualDebuggerMessages";
import { EdgePath, edgePath, pointOnPath, REFERENCE_FONT_SIZE, REFERENCE_LINE_HEIGHT, routeGraph, tangentPoint } from "./EdgeRouting";
import { Cell, CELL_HEIGHT, CELL_WIDTH, cellDirection, cellKey, CORNER_RADIUS, OBJECT_HEIGHT, OBJECT_WIDTH, Point, ribbonPolygon, ribbonWidth } from "./GraphGeometry";
import type { GraphLayout, LayoutResult, Pin, RoutedEdge, RoutedReferenceGroup } from "./GraphLayout";
import { centerOfGravity, pinKey, StructuralGridLayout } from "./GridLayout";
import type { GraphObjectData, ObjectGraphData } from "./ObjectGraphExtractor";

const SVG_NS = "http://www.w3.org/2000/svg";

/** pixels per unit at zoom 1 */
const UNIT_PIXELS = 28;
/** the automatic zoom ("fit") stays in this range: larger graphs are panned instead of shrunk until unreadable */
const MIN_FIT_ZOOM = 0.4;
const MAX_FIT_ZOOM = 1;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 4;

const FONT_FAMILY = "'Segoe UI', Roboto, Arial, sans-serif";
const CAPTION_FONT_SIZE = 0.46;
const VALUE_FONT_SIZE = 0.4;
const EDGE_LABEL_FONT_SIZE = 0.36;
const TEXT_PADDING = 0.18;
const ARROW_LENGTH = 0.34;
const ARROW_WIDTH = 0.26;
/** margin around the graph when it is fitted into the view (units) */
const FIT_MARGIN = 0.8;
const ANIMATION_MS = 350;

function svg<K extends keyof SVGElementTagNameMap>(parent: Element, tag: K, classes: string[] = []): SVGElementTagNameMap[K] {
    let element = document.createElementNS(SVG_NS, tag);
    if (classes.length > 0) element.classList.add(...classes);
    parent.appendChild(element);
    return element;
}

function format(n: number): string {
    return (Math.round(n * 1000) / 1000).toString();
}

/** darker shade of a #rrggbb color for borders */
function borderColor(color: string): string {
    let match = /^#([0-9a-f]{6})$/i.exec(color);
    if (!match) return "#606060";
    let n = parseInt(match[1], 16);
    let darken = (c: number) => Math.max(0, Math.floor(c * 0.6));
    let r = darken((n >> 16) & 255), g = darken((n >> 8) & 255), b = darken(n & 255);
    return "#" + ((r << 16) | (g << 8) | b).toString(16).padStart(6, "0");
}

/** widths of texts, measured once per text and font size */
class TextMeasure {
    #context?: CanvasRenderingContext2D | null;
    #cache: Map<string, number> = new Map();

    /** width of the text in units at the given font size (units) */
    width(text: string, fontSize: number): number {
        let key = fontSize + "\u0000" + text;
        let width = this.#cache.get(key);
        if (width !== undefined) return width;
        if (this.#context === undefined) {
            try {
                this.#context = document.createElement("canvas").getContext("2d");
            } catch (e) {
                this.#context = null;
            }
        }
        if (this.#context) {
            this.#context.font = `100px ${FONT_FAMILY}`;
            width = this.#context.measureText(text).width / 100 * fontSize;
        } else {
            width = text.length * fontSize * 0.55;
        }
        if (this.#cache.size > 5000) this.#cache.clear();
        this.#cache.set(key, width);
        return width;
    }

    /** the text, shortened with an ellipsis so that it fits into maxWidth */
    truncate(text: string, fontSize: number, maxWidth: number): string {
        if (this.width(text, fontSize) <= maxWidth) return text;
        let low = 0, high = text.length;
        while (low < high) {
            let middle = Math.ceil((low + high) / 2);
            if (this.width(text.substring(0, middle) + "…", fontSize) <= maxWidth) low = middle;
            else high = middle - 1;
        }
        return text.substring(0, low) + "…";
    }
}

type ObjectElement = {
    group: SVGGElement;
    rect: SVGRectElement;
    /** border and ribbons set by the program (see VisualDebuggerMarks) */
    marks: SVGGElement;
    caption: SVGTextElement;
    value: SVGTextElement;
    title: SVGTitleElement;
};

type EdgeElement = {
    group: SVGGElement;
    line: SVGPathElement;
    heads: SVGPathElement;
    labelBackground: SVGRectElement;
    label: SVGTextElement;
    edge: RoutedEdge;
};

type Gesture =
    | { kind: "pan", pointerId: number, startX: number, startY: number, panX: number, panY: number }
    | { kind: "drag", pointerId: number, id: string, grab: Point, startCell: Cell, startPosition: Point, moved: boolean }
    | { kind: "pinch", distance: number, middle: Point, zoom: number, panX: number, panY: number };

/**
 * Renderer of the visualizer "Object graph" (see optimize_visual_debugger.md): an SVG whose coordinates are units of the
 * layout's grid (one unit is UNIT_PIXELS * zoom pixels). The layout (GraphLayout) gives the positions of the objects and
 * the routes of the edges, the renderer only draws them.
 * - Stability: each layout is computed from scratch and translated to the center of gravity of the previous rendering;
 *   objects which moved glide to their new positions.
 * - Zoom: mouse wheel, pinch; pan: right mouse button, left mouse button on the background, one-finger drag; button
 *   "fit" (also the default after the program starts) fits the graph into the view, but zooms not below 40 %.
 * - The user can drag objects to other cells; objects in the way evade. The arrangement is remembered as direction
 *   from object to object along the edges of the dragged object (pins, see GraphLayout.Pin) until the program restarts.
 */
export class ObjectGraphRenderer {

    #root: HTMLDivElement;
    #legendDiv: HTMLDivElement;
    #messageDiv: HTMLDivElement;
    #canvasDiv: HTMLDivElement;
    #svg: SVGSVGElement;
    #viewport: SVGGElement;
    #edgeLayer: SVGGElement;
    #objectLayer: SVGGElement;
    #labelLayer: SVGGElement;

    #layout: GraphLayout = new StructuralGridLayout();
    #measure = new TextMeasure();

    #data?: ObjectGraphData;
    #result?: LayoutResult;
    /** final positions of the objects (the drawn ones may be interpolated while objects glide) */
    #positions: Map<string, Point> = new Map();
    #drawnPositions: Map<string, Point> = new Map();
    #origin: Point = { x: 0, y: 0 };
    #lastCenter?: Point;
    #edges: RoutedEdge[] = [];
    #references: RoutedReferenceGroup[] = [];
    #pins: Map<string, Pin> = new Map();

    #objectElements: Map<string, ObjectElement> = new Map();
    #edgeElements: Map<string, EdgeElement> = new Map();
    #hovered?: string;

    #zoom: number = 1;
    #panX: number = 0;
    #panY: number = 0;
    #fitPending: boolean = true;
    /** width of the ribbons at the current zoom (units) */
    #ribbonWidth: number = ribbonWidth(UNIT_PIXELS);

    #animationFrame?: number;
    #lastRenderTime: number = 0;
    #gesture?: Gesture;
    #touches: Map<number, Point> = new Map();
    /** data which came while the user dragged an object: rendered after the drop */
    #pendingData?: ObjectGraphData;

    constructor(panel: HTMLDivElement) {
        this.#root = DOM.makeDiv(panel, "jo_vd_graph");
        let header = DOM.makeDiv(this.#root, "jo_vd_graphHeader");
        this.#legendDiv = DOM.makeDiv(header, "jo_vd_legend");
        let fitButton = DOM.makeDiv(header, "img_zoom-fit", "jo_button", "jo_active", "jo_vd_fitButton");
        fitButton.title = VDM.fit();
        fitButton.addEventListener("click", () => this.fit());
        this.#messageDiv = DOM.makeDiv(this.#root, "jo_vd_message", "jo_vd_errorText");
        this.#canvasDiv = DOM.makeDiv(this.#root, "jo_vd_graphCanvas");

        this.#svg = svg(this.#canvasDiv, "svg", ["jo_vd_graphSvg"]);
        this.#viewport = svg(this.#svg, "g");
        this.#edgeLayer = svg(this.#viewport, "g", ["jo_vd_edges"]);
        this.#objectLayer = svg(this.#viewport, "g", ["jo_vd_objects"]);
        this.#labelLayer = svg(this.#viewport, "g", ["jo_vd_labels"]);
        this.#applyView();
        this.#installInteraction();
    }

    destroy() {
        this.#stopAnimation();
        this.#root.remove();
    }

    /**
     * The program starts: no graph, no arrangement of the user, the next rendering is fitted into the view
     */
    clear() {
        this.#stopAnimation();
        this.#data = undefined;
        this.#pendingData = undefined;
        this.#result = undefined;
        this.#positions = new Map();
        this.#drawnPositions = new Map();
        this.#lastCenter = undefined;
        this.#edges = [];
        this.#references = [];
        this.#pins.clear();
        this.#objectElements.clear();
        this.#edgeElements.clear();
        this.#objectLayer.replaceChildren();
        this.#edgeLayer.replaceChildren();
        this.#labelLayer.replaceChildren();
        this.#legendDiv.replaceChildren();
        this.#messageDiv.textContent = "";
        this.#fitPending = true;
    }

    /** the next rendering is fitted into the view (e.g. another start object: another graph) */
    requestFit() {
        this.#fitPending = true;
    }

    render(data: ObjectGraphData) {
        if (this.#gesture?.kind == "drag") {
            this.#pendingData = data;
            return;
        }
        this.#data = data;
        this.#renderLegend(data);
        let errors = Object.values(data.errors);
        this.#messageDiv.textContent = data.graph.objects.length == 0 && errors.length > 0 ? errors[0] : "";

        // arrangements of edges which don't exist any more are forgotten
        let edgeKeys: Set<string> = new Set(data.graph.edges.map(e => pinKey(e.from, e.to, e.property)));
        for (let key of Array.from(this.#pins.keys())) {
            if (!edgeKeys.has(key)) this.#pins.delete(key);
        }

        // the center of gravity stays where it was (also if the graph was empty in between)
        this.#lastCenter = centerOfGravity(this.#positions.values()) ?? this.#lastCenter;
        let result = this.#layout.layout(data.graph, { pins: Array.from(this.#pins.values()), previousCenter: this.#lastCenter });
        let start = new Map(this.#drawnPositions);
        let isFirst = this.#positions.size == 0;
        this.#result = result;
        this.#positions = result.positions;
        this.#origin = result.origin;
        this.#edges = result.edges;
        this.#references = result.references;

        this.#updateObjectElements(data, !isFirst);
        if (this.#fitPending && this.#positions.size > 0) this.fit();

        // renderings in quick succession (slow program run): shorter animations
        let now = performance.now();
        let duration = Math.min(ANIMATION_MS, (now - this.#lastRenderTime) * 0.8);
        this.#lastRenderTime = now;
        let moved = Array.from(this.#positions.entries()).some(([id, p]) => {
            let q = start.get(id);
            return q && (q.x != p.x || q.y != p.y);
        });
        if (moved && duration > 40 && this.#positions.size <= 300) {
            this.#animate(start, duration);
        } else {
            this.#stopAnimation();
            this.#draw(this.#positions);
        }
    }

    // ----------------------------- view ------------------------------------------------

    #scale(): number {
        return this.#zoom * UNIT_PIXELS;
    }

    #applyView() {
        let scale = this.#scale();
        this.#viewport.setAttribute("transform", `translate(${format(this.#panX)} ${format(this.#panY)}) scale(${format(scale)})`);
        // lines at least about one pixel wide
        let stroke = Math.max(0.045, 1.1 / scale);
        this.#viewport.style.setProperty("--jo_vd_stroke", format(stroke));
        this.#edgeLayer.setAttribute("stroke-width", format(stroke));
        this.#objectLayer.setAttribute("stroke-width", format(stroke));
        this.#labelLayer.setAttribute("stroke-width", format(stroke * 1.2));
        // ribbons keep a minimum width in pixels
        let width = ribbonWidth(scale);
        if (width != this.#ribbonWidth) {
            this.#ribbonWidth = width;
            this.#objectLayer.querySelectorAll<SVGPolygonElement>(".jo_vd_ribbon").forEach(polygon => this.#drawRibbon(polygon));
        }
    }

    #drawRibbon(polygon: SVGPolygonElement) {
        let points = ribbonPolygon(<RibbonCorner>polygon.dataset.corner, this.#ribbonWidth);
        polygon.setAttribute("points", points.map(p => format(p.x) + "," + format(p.y)).join(" "));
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

    /** bounding box of objects and reference labels (units) */
    #boundingBox(): { left: number, top: number, right: number, bottom: number } | undefined {
        if (this.#positions.size == 0) return undefined;
        let box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
        let include = (left: number, top: number, right: number, bottom: number) => {
            box.left = Math.min(box.left, left);
            box.top = Math.min(box.top, top);
            box.right = Math.max(box.right, right);
            box.bottom = Math.max(box.bottom, bottom);
        };
        for (let p of this.#positions.values()) include(p.x - OBJECT_WIDTH / 2, p.y - OBJECT_HEIGHT / 2, p.x + OBJECT_WIDTH / 2, p.y + OBJECT_HEIGHT / 2);
        for (let group of this.#references) {
            let p = this.#positions.get(group.target);
            if (!p) continue;
            let x = p.x + group.center.x, y = p.y + group.center.y;
            include(x - group.width / 2, y - group.height / 2, x + group.width / 2, y + group.height / 2);
        }
        return box;
    }

    /**
     * Zoom (between 40 % and 100 %) and pan so that the whole graph is visible; if it is too large, its top left part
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

    #updateObjectElements(data: ObjectGraphData, animateNew: boolean) {
        for (let [id, element] of Array.from(this.#objectElements.entries())) {
            if (!data.objects.has(id)) {
                element.group.remove();
                this.#objectElements.delete(id);
            }
        }
        for (let object of data.objects.values()) {
            let element = this.#objectElements.get(object.id);
            if (!element) {
                element = this.#createObjectElement(object.id);
                if (animateNew) element.group.classList.add("jo_vd_appearing");
                this.#objectElements.set(object.id, element);
            }
            this.#updateObjectElement(element, object);
            // the object whose method runs in the selected frame (this/self): thick green border
            element.group.classList.toggle("jo_vd_thisObject", object.id == data.thisId);
        }
    }

    #createObjectElement(id: string): ObjectElement {
        let group = svg(this.#objectLayer, "g", ["jo_vd_object"]);
        group.dataset.id = id;
        let title = svg(group, "title");
        let rect = this.#objectRect(group, "jo_vd_objectRect");
        let marks = svg(group, "g", ["jo_vd_marks"]);
        let caption = svg(group, "text", ["jo_vd_objectCaption"]);
        caption.setAttribute("font-size", format(CAPTION_FONT_SIZE));
        let value = svg(group, "text", ["jo_vd_objectValue"]);
        value.setAttribute("font-size", format(VALUE_FONT_SIZE));
        value.setAttribute("y", "0.42");
        group.addEventListener("pointerenter", () => this.#setHovered(id));
        group.addEventListener("pointerleave", () => this.#setHovered(undefined));
        return { group: group, rect: rect, marks: marks, caption: caption, value: value, title: title };
    }

    #objectRect(parent: Element, cssClass: string): SVGRectElement {
        let rect = svg(parent, "rect", [cssClass]);
        rect.setAttribute("x", format(-OBJECT_WIDTH / 2));
        rect.setAttribute("y", format(-OBJECT_HEIGHT / 2));
        rect.setAttribute("width", format(OBJECT_WIDTH));
        rect.setAttribute("height", format(OBJECT_HEIGHT));
        rect.setAttribute("rx", format(CORNER_RADIUS));
        return rect;
    }

    /** border and ribbons: above the object's rectangle (ribbons above the border), below its texts */
    #updateMarks(element: ObjectElement, object: GraphObjectData) {
        element.marks.replaceChildren();
        let border = object.marks?.border;
        element.group.classList.toggle("jo_vd_markedObject", border !== undefined);
        if (border !== undefined) {
            this.#objectRect(element.marks, "jo_vd_markBorder").setAttribute("stroke", cssColor(border));
        }
        for (let corner of RIBBON_CORNERS) {
            let color = object.marks?.ribbons?.[corner];
            if (color === undefined) continue;
            let polygon = svg(element.marks, "polygon", ["jo_vd_ribbon"]);
            polygon.dataset.corner = corner;
            this.#drawRibbon(polygon);
            polygon.setAttribute("fill", cssColor(color));
        }
    }

    #updateObjectElement(element: ObjectElement, object: GraphObjectData) {
        let maxWidth = OBJECT_WIDTH - 2 * TEXT_PADDING;
        element.rect.setAttribute("fill", object.color);
        element.rect.setAttribute("stroke", borderColor(object.color));
        element.rect.classList.toggle("jo_vd_hasMore", object.hasMore);
        element.group.classList.toggle("jo_vd_staleObject", object.stale);
        element.caption.textContent = this.#measure.truncate(object.caption, CAPTION_FONT_SIZE, maxWidth);
        element.caption.setAttribute("y", object.value === undefined ? "0" : "-0.24");
        element.value.textContent = object.value === undefined ? "" : this.#measure.truncate(object.value, VALUE_FONT_SIZE, maxWidth);
        element.title.textContent = object.tooltip.join("\n");
        this.#updateMarks(element, object);
    }

    #draw(positions: Map<string, Point>) {
        this.#drawnPositions = positions;
        for (let [id, element] of this.#objectElements) {
            let p = positions.get(id);
            if (p) element.group.setAttribute("transform", `translate(${format(p.x)} ${format(p.y)})`);
        }
        this.#drawEdges(positions);
        this.#drawReferences(positions);
    }

    #drawEdges(positions: Map<string, Point>) {
        let seen: Set<string> = new Set();
        for (let edge of this.#edges) {
            let from = positions.get(edge.from), to = positions.get(edge.to);
            if (!from || !to) continue;
            seen.add(edge.id);
            let element = this.#edgeElements.get(edge.id);
            if (!element) {
                let group = svg(this.#edgeLayer, "g", ["jo_vd_edge"]);
                element = {
                    group: group, line: svg(group, "path", ["jo_vd_edgeLine"]), heads: svg(group, "path", ["jo_vd_arrowHeads"]),
                    labelBackground: svg(group, "rect", ["jo_vd_edgeLabelBackground"]), label: svg(group, "text", ["jo_vd_edgeLabel"]),
                    edge: edge
                };
                element.label.setAttribute("font-size", format(EDGE_LABEL_FONT_SIZE));
                this.#edgeElements.set(edge.id, element);
            }
            element.edge = edge;
            element.group.classList.toggle("jo_vd_highlighted", this.#hovered !== undefined && (edge.from == this.#hovered || edge.to == this.#hovered));
            this.#drawEdge(element, edgePath(edge, from, to));
        }
        for (let [id, element] of Array.from(this.#edgeElements.entries())) {
            if (!seen.has(id)) {
                element.group.remove();
                this.#edgeElements.delete(id);
            }
        }
    }

    #drawEdge(element: EdgeElement, path: EdgePath) {
        let edge = element.edge;
        let heads: string[] = [];
        // arrow head at a point, coming from the direction of the tangent point; returns the base of the head
        let head = (tip: Point, from: Point): Point => {
            let dx = tip.x - from.x, dy = tip.y - from.y;
            let length = Math.hypot(dx, dy) || 1;
            let ux = dx / length, uy = dy / length;
            let base = { x: tip.x - ux * ARROW_LENGTH, y: tip.y - uy * ARROW_LENGTH };
            let nx = -uy * ARROW_WIDTH / 2, ny = ux * ARROW_WIDTH / 2;
            heads.push(`M${format(tip.x)} ${format(tip.y)}L${format(base.x + nx)} ${format(base.y + ny)}L${format(base.x - nx)} ${format(base.y - ny)}Z`);
            return { x: tip.x - ux * ARROW_LENGTH * 0.8, y: tip.y - uy * ARROW_LENGTH * 0.8 };
        };
        let p = path.p, q = path.q;
        if (edge.arrows != "none") q = head(path.q, tangentPoint(path, false));
        if (edge.arrows == "both") p = head(path.p, tangentPoint(path, true));

        let d: string;
        switch (path.kind) {
            case "line": d = `M${format(p.x)} ${format(p.y)}L${format(q.x)} ${format(q.y)}`; break;
            case "quadratic": d = `M${format(p.x)} ${format(p.y)}Q${format(path.c.x)} ${format(path.c.y)} ${format(q.x)} ${format(q.y)}`; break;
            case "cubic": d = `M${format(p.x)} ${format(p.y)}C${format(path.c1.x)} ${format(path.c1.y)} ${format(path.c2.x)} ${format(path.c2.y)} ${format(q.x)} ${format(q.y)}`; break;
        }
        element.line.setAttribute("d", d);
        element.heads.setAttribute("d", heads.join(""));

        let showLabel = edge.showLabel && edge.label != "";
        element.label.style.display = showLabel ? "" : "none";
        element.labelBackground.style.display = showLabel ? "" : "none";
        if (showLabel) {
            let middle = pointOnPath(path, 0.5);
            if (edge.loop) {
                // beyond the arc's apex
                let corner = pointOnPath(path, 0.5);
                let anchorMiddle = { x: (path.p.x + path.q.x) / 2, y: (path.p.y + path.q.y) / 2 };
                let dx = corner.x - anchorMiddle.x, dy = corner.y - anchorMiddle.y, length = Math.hypot(dx, dy) || 1;
                middle = { x: corner.x + dx / length * 0.35, y: corner.y + dy / length * 0.35 };
            }
            let width = this.#measure.width(edge.label, EDGE_LABEL_FONT_SIZE);
            element.label.textContent = edge.label;
            element.label.setAttribute("x", format(middle.x));
            element.label.setAttribute("y", format(middle.y));
            element.labelBackground.setAttribute("x", format(middle.x - width / 2 - 0.08));
            element.labelBackground.setAttribute("y", format(middle.y - EDGE_LABEL_FONT_SIZE * 0.65));
            element.labelBackground.setAttribute("width", format(width + 0.16));
            element.labelBackground.setAttribute("height", format(EDGE_LABEL_FONT_SIZE * 1.3));
        }
    }

    #drawReferences(positions: Map<string, Point>) {
        this.#labelLayer.replaceChildren();
        for (let group of this.#references) {
            let p = positions.get(group.target);
            if (!p) continue;
            let g = svg(this.#labelLayer, "g", ["jo_vd_reference"]);
            let line = svg(g, "line", ["jo_vd_referenceLine"]);
            line.setAttribute("x1", format(p.x + group.lineFrom.x));
            line.setAttribute("y1", format(p.y + group.lineFrom.y));
            line.setAttribute("x2", format(p.x + group.lineTo.x));
            line.setAttribute("y2", format(p.y + group.lineTo.y));
            let cx = p.x + group.center.x, cy = p.y + group.center.y;
            let anchor = group.side == "W" ? "end" : group.side == "E" ? "start" : "middle";
            let x = group.side == "W" ? cx + group.width / 2 : group.side == "E" ? cx - group.width / 2 : cx;
            group.labels.forEach((label, i) => {
                let text = svg(g, "text", ["jo_vd_referenceLabel"]);
                text.setAttribute("font-size", format(REFERENCE_FONT_SIZE));
                text.setAttribute("text-anchor", anchor);
                text.setAttribute("x", format(x));
                text.setAttribute("y", format(cy - group.height / 2 + (i + 0.5) * REFERENCE_LINE_HEIGHT));
                text.textContent = label.label;
            });
        }
    }

    #setHovered(id: string | undefined) {
        if (this.#gesture) return;
        this.#hovered = id;
        for (let element of this.#edgeElements.values()) {
            element.group.classList.toggle("jo_vd_highlighted", id !== undefined && (element.edge.from == id || element.edge.to == id));
        }
    }

    // ----------------------------- animation -------------------------------------------

    #stopAnimation() {
        if (this.#animationFrame !== undefined) cancelAnimationFrame(this.#animationFrame);
        this.#animationFrame = undefined;
    }

    /** objects glide from their positions in start to their new positions */
    #animate(start: Map<string, Point>, duration: number) {
        this.#stopAnimation();
        let target = this.#positions;
        let begin = performance.now();
        let frame = (now: number) => {
            let t = Math.min(1, (now - begin) / duration);
            let e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            let positions: Map<string, Point> = new Map();
            for (let [id, p] of target) {
                let s = start.get(id);
                positions.set(id, s ? { x: s.x + (p.x - s.x) * e, y: s.y + (p.y - s.y) * e } : p);
            }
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

    #cellOf(p: Point): Cell {
        return { c: Math.round((p.x - this.#origin.x) / CELL_WIDTH), r: Math.round((p.y - this.#origin.y) / CELL_HEIGHT) };
    }

    #positionOf(cell: Cell): Point {
        return { x: this.#origin.x + cell.c * CELL_WIDTH, y: this.#origin.y + cell.r * CELL_HEIGHT };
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
            let objectGroup = (<Element>event.target).closest?.(".jo_vd_object") as SVGGElement | null;
            let id = objectGroup?.dataset.id;
            if ((event.button == 0 || event.pointerType == "touch") && id && this.#positions.has(id)) {
                if (this.#animationFrame !== undefined) {
                    this.#stopAnimation();
                    this.#draw(this.#positions);
                }
                let position = this.#positions.get(id)!;
                let u = this.#unitPoint(p);
                this.#gesture = {
                    kind: "drag", pointerId: event.pointerId, id: id, grab: { x: u.x - position.x, y: u.y - position.y },
                    startCell: this.#cellOf(position), startPosition: position, moved: false
                };
                objectGroup!.classList.add("jo_vd_dragged");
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
            // dragging an object: it snaps to the cells of the grid
            let u = this.#unitPoint(p);
            let cell = this.#cellOf({ x: u.x - gesture.grab.x, y: u.y - gesture.grab.y });
            let current = this.#cellOf(this.#positions.get(gesture.id)!);
            if (cell.c == current.c && cell.r == current.r) return;
            gesture.moved = cell.c != gesture.startCell.c || cell.r != gesture.startCell.r;
            this.#positions.set(gesture.id, this.#positionOf(cell));
            this.#reroute();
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
                this.#objectElements.get(gesture.id)?.group.classList.remove("jo_vd_dragged");
                if (gesture.moved) this.#drop(gesture.id);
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

    /** the dragged object goes back to where it was */
    #cancelDrag() {
        let gesture = this.#gesture;
        if (gesture?.kind != "drag") return;
        this.#gesture = undefined;
        this.#objectElements.get(gesture.id)?.group.classList.remove("jo_vd_dragged");
        this.#positions.set(gesture.id, gesture.startPosition);
        this.#reroute();
    }

    /** routes the edges for the current positions (after dragging) and draws everything */
    #reroute() {
        if (!this.#data || !this.#result) return;
        let routing = routeGraph(this.#data.graph, this.#positions, this.#result.anchorHints, Array.from(this.#pins.values()));
        this.#edges = routing.edges;
        this.#references = routing.references;
        this.#stopAnimation();
        this.#draw(new Map(this.#positions));
    }

    /**
     * The user dropped an object in another cell: an object lying there evades to the nearest free cell, the
     * directions to the objects connected to the dropped one are remembered (pins).
     */
    #drop(id: string) {
        let cell = this.#cellOf(this.#positions.get(id)!);
        let occupied: Map<string, string> = new Map();
        for (let [other, p] of this.#positions) {
            if (other == id) continue;
            let c = this.#cellOf(p);
            occupied.set(cellKey(c.c, c.r), other);
        }
        let occupant = occupied.get(cellKey(cell.c, cell.r));
        if (occupant) {
            occupied.delete(cellKey(cell.c, cell.r));
            occupied.set(cellKey(cell.c, cell.r), id);
            this.#positions.set(occupant, this.#positionOf(this.#nearestFreeCell(cell, occupied)));
        }

        for (let edge of this.#data?.graph.edges ?? []) {
            if (edge.from == edge.to || (edge.from != id && edge.to != id)) continue;
            let from = this.#positions.get(edge.from), to = this.#positions.get(edge.to);
            if (!from || !to) continue;
            let a = this.#cellOf(from), b = this.#cellOf(to);
            this.#pins.set(pinKey(edge.from, edge.to, edge.property), {
                from: edge.from, to: edge.to, property: edge.property, direction: cellDirection(b.c - a.c, b.r - a.r)
            });
        }
        this.#reroute();
    }

    #nearestFreeCell(cell: Cell, occupied: Map<string, string>): Cell {
        for (let d = 1; d < 1000; d++) {
            // below before right before left before above
            for (let [dc, dr] of [[0, d], [d, 0], [-d, 0], [0, -d]]) {
                if (!occupied.has(cellKey(cell.c + dc, cell.r + dr))) return { c: cell.c + dc, r: cell.r + dr };
            }
            for (let dc = -d + 1; dc < d; dc++) {
                let rest = d - Math.abs(dc);
                for (let dr of [rest, -rest]) {
                    if (dc != 0 && !occupied.has(cellKey(cell.c + dc, cell.r + dr))) return { c: cell.c + dc, r: cell.r + dr };
                }
            }
        }
        return { c: cell.c, r: cell.r + 1 };
    }

    // ----------------------------- legend ----------------------------------------------

    #renderLegend(data: ObjectGraphData) {
        this.#legendDiv.replaceChildren();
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
