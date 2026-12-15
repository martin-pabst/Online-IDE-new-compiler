import { DOM } from "../../../../../tools/DOM";
import { cssColor, isDarkColor } from "../VisualDebuggerMarks";
import { VDM } from "../VisualDebuggerMessages";
import type { ArrayIndexData, ArrayVisualizationData, ElementMarks } from "./ArrayExtractor";

type Rect = { x: number, y: number, w: number, h: number };

type RenderedItem = { rect: Rect, identity: string, caption: string, kind: "cell" | "temp" };

/** state of a rendering: positions of cells, temporary values and index arrows (for animations) */
type RenderState = {
    arrayId?: string;
    items: Map<string, RenderedItem>;
    /** index key -> position of its arrow (x, y of the arrow's tip) */
    arrows: Map<string, { x: number, y: number }>;
    /** ids of the cells an index pointed at */
    indexedCells: Set<string>;
};

const CELL_W = 40, CELL_H = 28, GAP = 6, MARGIN = 14;
const ARROW_LEN = 26, LABEL_H = 15, CHAR_W = 7;
const MOVE_DURATION = 600;

/**
 * Renderer of the visualizer "Array with indices" (HTML, arrows in SVG): index cells (blue), element cells (white),
 * index arrows, temporary values (orange) below the array. Before rendering it compares the data with the data of the
 * last rendering and animates copies of values (element <-> temporary value, element -> element), gliding index arrows
 * and changed values.
 */
export class ArrayRenderer {

    #root: HTMLDivElement;
    #previous?: RenderState;

    constructor(private panel: HTMLDivElement) {
        this.#root = DOM.makeDiv(panel, "jo_vd_array");
    }

    destroy() {
        this.#root.remove();
    }

    clear() {
        this.#previous = undefined;
        DOM.clear(this.#root);
    }

    render(data: ArrayVisualizationData) {
        DOM.clear(this.#root);
        let state: RenderState = { arrayId: data.arrayId, items: new Map(), arrows: new Map(), indexedCells: new Set() };

        if (!data.arrayId) {
            let errorDiv = DOM.makeDiv(this.#root, "jo_vd_message", "jo_vd_errorText");
            errorDiv.textContent = data.error ?? VDM.notEvaluated();
            this.#previous = undefined;
            return;
        }

        let rows = data.rows;
        let columnCount = Math.max(data.columnCount, 1);
        let twoDim = data.dimensions == 2;
        let rowCount = rows.length;

        let columnIndices = data.indices.filter(i => twoDim ? i.dimension == 2 : true);
        let rowIndices = twoDim ? data.indices.filter(i => i.dimension == 1) : [];

        // labels of row arrows are left of them
        let rowLabelWidth = rowIndices.length == 0 ? 0 : Math.max(...rowIndices.map(i => this.#label(i).length)) * CHAR_W + 8;
        let needsLeftColumn = columnIndices.some(i => i.value !== undefined && i.value < 0);
        let needsTopRow = rowIndices.some(i => i.value !== undefined && i.value < 0);

        let rowHeaderX = MARGIN + rowLabelWidth + (twoDim && rowIndices.length > 0 ? ARROW_LEN + 4 : 0);
        let x0 = (twoDim ? rowHeaderX + CELL_W + GAP : MARGIN) + (needsLeftColumn ? CELL_W + GAP : 0);
        let headerY = MARGIN;
        let y0 = headerY + CELL_H + GAP + (needsTopRow ? CELL_H + GAP : 0);
        let columnX = (c: number) => x0 + c * (CELL_W + GAP);
        let rowY = (r: number) => y0 + r * (CELL_H + GAP);

        let content = DOM.makeDiv(this.#root, "jo_vd_arrayContent");
        if (data.stale) content.classList.add("jo_vd_stale");

        // column header
        for (let c = 0; c < data.columnCount; c++) {
            this.#box(content, { x: columnX(c), y: headerY, w: CELL_W, h: CELL_H }, "" + c, "jo_vd_indexCell");
        }

        // rows
        rows.forEach((row, r) => {
            let y = rowY(r);
            if (twoDim) this.#box(content, { x: rowHeaderX, y: y, w: CELL_W, h: CELL_H }, "" + r, "jo_vd_indexCell");
            if (row.isNull) {
                this.#mark(this.#box(content, { x: columnX(0), y: y, w: CELL_W, h: CELL_H }, "null", "jo_vd_nullRow"), row.marks);
            }
            row.cells.forEach((cell, c) => {
                let rect = { x: columnX(c), y: y, w: CELL_W, h: CELL_H };
                let div = this.#box(content, rect, cell.caption, "jo_vd_elementCell");
                div.dataset.id = cell.id;
                this.#mark(div, cell.marks);
                state.items.set(cell.id, { rect: rect, identity: cell.identity, caption: cell.caption, kind: "cell" });
            });
        });

        let lastRowBottom = rowY(rowCount - 1 + (rowIndices.some(i => i.value !== undefined && i.value >= rowCount) ? 1 : 0)) + CELL_H;
        let maxX = columnX(Math.max(data.columnCount, 1)) + (columnIndices.some(i => i.value !== undefined && i.value >= data.columnCount) ? CELL_W + GAP : 0);

        // arrows below the array (indices of one-dimensional arrays, second indices)
        let groups = this.#groupByValue(columnIndices);
        let maxLabels = 0;
        let invalidIndices: ArrayIndexData[] = [];
        for (let [value, indices] of groups) {
            if (value === undefined) {
                invalidIndices.push(...indices);
                continue;
            }
            let outOfRange = value < 0 || value >= data.columnCount;
            let column = value < 0 ? -1 : value;
            let x = columnX(column) + CELL_W / 2;
            let tipY = lastRowBottom + 2;
            let group = this.#arrow(content, x, tipY, "up", indices, outOfRange);
            maxLabels = Math.max(maxLabels, indices.length);
            this.#animateArrow(group, indices, x, tipY, state);
            if (!outOfRange) {
                for (let index of indices) {
                    if (twoDim) {
                        for (let rowIndex of rowIndices) {
                            if (rowIndex.value !== undefined) state.indexedCells.add(rows[rowIndex.value]?.cells[value]?.id ?? "");
                        }
                    } else {
                        state.indexedCells.add(rows[0].cells[value]?.id ?? "");
                    }
                }
            }
        }

        // arrows left of the rows (first indices)
        for (let [value, indices] of this.#groupByValue(rowIndices)) {
            if (value === undefined) {
                invalidIndices.push(...indices);
                continue;
            }
            let outOfRange = value < 0 || value >= rowCount;
            let tipX = rowHeaderX - 2;
            let y = (value < 0 ? y0 - CELL_H - GAP : rowY(value)) + CELL_H / 2;
            let group = this.#arrow(content, tipX, y, "right", indices, outOfRange);
            this.#animateArrow(group, indices, tipX, y, state);
        }

        let hasColumnArrows = columnIndices.some(i => i.value !== undefined);
        let y = lastRowBottom + (hasColumnArrows ? ARROW_LEN + 4 + maxLabels * LABEL_H : 0) + GAP;

        // indices which are no int: label only
        if (invalidIndices.length > 0) {
            for (let index of invalidIndices) {
                let label = DOM.makeDiv(content, "jo_vd_indexLabel", "jo_vd_errorText");
                label.textContent = `${index.expression} = ${index.valueText}`;
                if (index.stale) label.classList.add("jo_vd_stale");
                label.style.left = MARGIN + "px";
                label.style.top = y + "px";
                y += LABEL_H;
            }
            y += GAP;
        }

        // temporary values
        if (data.temporaryValues.length > 0) {
            y += GAP;
            let x = MARGIN + (twoDim ? CELL_W + GAP : 0);
            for (let tv of data.temporaryValues) {
                let width = Math.max(CELL_W, Math.min(160, (tv.cell?.caption.length ?? 3) * CHAR_W + 10));
                let rect = { x: x, y: y, w: width, h: CELL_H };
                let box = this.#box(content, rect, tv.cell ? tv.cell.caption : "?", "jo_vd_tempCell");
                if (tv.stale) box.classList.add("jo_vd_stale");
                if (!tv.cell) box.classList.add("jo_vd_errorCell");
                let label = DOM.makeDiv(content, "jo_vd_tempLabel");
                label.textContent = tv.expression;
                label.title = tv.expression;
                label.style.left = x + "px";
                label.style.top = (y + CELL_H + 2) + "px";
                label.style.width = Math.max(width, tv.expression.length * CHAR_W) + "px";
                if (tv.cell) state.items.set(tv.key, { rect: rect, identity: tv.cell.identity, caption: tv.cell.caption, kind: "temp" });
                x += Math.max(width, tv.expression.length * CHAR_W) + 2 * GAP;
                maxX = Math.max(maxX, x);
            }
            y += CELL_H + LABEL_H + GAP;
        }

        content.style.width = (maxX + MARGIN) + "px";
        content.style.height = (y + MARGIN) + "px";

        if (this.#previous && this.#previous.arrayId == state.arrayId) {
            this.#animateChanges(content, this.#previous, state);
        }
        this.#previous = state;

        this.#scrollToFirstArrow(columnIndices, columnX);
    }

    #label(index: ArrayIndexData): string {
        return index.value !== undefined && index.value !== null && index.error === undefined ? index.expression : `${index.expression} = ${index.valueText}`;
    }

    #groupByValue(indices: ArrayIndexData[]): Map<number | undefined, ArrayIndexData[]> {
        let groups: Map<number | undefined, ArrayIndexData[]> = new Map();
        for (let index of indices) {
            let list = groups.get(index.value);
            if (!list) {
                list = [];
                groups.set(index.value, list);
            }
            list.push(index);
        }
        return groups;
    }

    #box(parent: HTMLElement, rect: Rect, caption: string, cssClass: string): HTMLDivElement {
        let div = DOM.makeDiv(parent, "jo_vd_cell", cssClass);
        div.style.left = rect.x + "px";
        div.style.top = rect.y + "px";
        div.style.width = rect.w + "px";
        div.style.height = rect.h + "px";
        div.textContent = caption;
        div.title = caption;
        return div;
    }

    /** border and fill color set by the program (see VisualDebuggerMarks) */
    #mark(div: HTMLDivElement, marks: ElementMarks | undefined) {
        if (marks?.border !== undefined) {
            div.classList.add("jo_vd_markedBorder");
            div.style.setProperty("--jo_vd_markColor", cssColor(marks.border));
        }
        if (marks?.fill !== undefined) {
            div.style.backgroundColor = cssColor(marks.fill);
            div.style.color = isDarkColor(marks.fill) ? "#ffffff" : "#000000";
        }
    }

    /**
     * Arrow with labels. direction "up": tip at (x, y), labels below; "right": tip at (x, y), labels left of it.
     * Out of range indices are drawn in red and labeled with their value.
     */
    #arrow(parent: HTMLElement, x: number, y: number, direction: "up" | "right", indices: ArrayIndexData[], outOfRange: boolean): HTMLDivElement {
        let group = DOM.makeDiv(parent, "jo_vd_arrowGroup");
        if (outOfRange) group.classList.add("jo_vd_outOfRange");
        if (indices.every(i => i.stale)) group.classList.add("jo_vd_stale");
        group.style.left = x + "px";
        group.style.top = y + "px";

        const svgNS = "http://www.w3.org/2000/svg" as const;
        let svg = document.createElementNS(svgNS, "svg");
        svg.classList.add("jo_vd_arrowSvg");
        let line = document.createElementNS(svgNS, "path");
        if (direction == "up") {
            svg.setAttribute("width", "12");
            svg.setAttribute("height", "" + ARROW_LEN);
            svg.style.left = "-6px";
            svg.style.top = "0px";
            line.setAttribute("d", `M6 ${ARROW_LEN} L6 1 M1 7 L6 1 L11 7`);
        } else {
            svg.setAttribute("width", "" + ARROW_LEN);
            svg.setAttribute("height", "12");
            svg.style.left = (-ARROW_LEN) + "px";
            svg.style.top = "-6px";
            line.setAttribute("d", `M0 6 L${ARROW_LEN - 1} 6 M${ARROW_LEN - 7} 1 L${ARROW_LEN - 1} 6 L${ARROW_LEN - 7} 11`);
        }
        svg.appendChild(line);
        group.appendChild(svg);

        indices.forEach((index, i) => {
            let label = DOM.makeDiv(group, "jo_vd_indexLabel");
            label.textContent = outOfRange || index.error ? `${index.expression} = ${index.valueText}` : index.expression;
            label.title = `${index.expression} = ${index.valueText}`;
            if (index.stale) label.classList.add("jo_vd_stale");
            if (direction == "up") {
                label.style.top = (ARROW_LEN + i * LABEL_H) + "px";
                label.style.left = "0px";
                label.style.transform = "translateX(-50%)";
            } else {
                label.style.top = (-LABEL_H * indices.length / 2 + i * LABEL_H) + "px";
                label.style.right = (ARROW_LEN + 4) + "px";
            }
        });
        return group;
    }

    #animateArrow(group: HTMLDivElement, indices: ArrayIndexData[], x: number, y: number, state: RenderState) {
        let from: { x: number, y: number } | undefined;
        for (let index of indices) {
            state.arrows.set(index.key, { x: x, y: y });
            from = from ?? this.#previous?.arrows.get(index.key);
        }
        if (!from || (from.x == x && from.y == y) || typeof group.animate != "function") return;
        group.animate([
            { transform: `translate(${from.x - x}px, ${from.y - y}px)` },
            { transform: "translate(0px, 0px)" }
        ], { duration: MOVE_DURATION, easing: "ease-in-out" });
    }

    /**
     * Values which have been copied are animated as moving rectangles: "obvious" means that the target's value changed
     * to v and exactly one item had the value v before (candidates an index pointed at are preferred). Other changed
     * values flash.
     */
    #animateChanges(content: HTMLDivElement, previous: RenderState, current: RenderState) {
        for (let [id, item] of current.items) {
            let before = previous.items.get(id);
            if (!before || before.identity == item.identity) continue;

            let candidates: RenderedItem[] = [];
            let preferred: RenderedItem[] = [];
            for (let [sourceId, source] of previous.items) {
                if (source.identity != item.identity) continue;
                candidates.push(source);
                if (previous.indexedCells.has(sourceId) || source.kind == "temp") preferred.push(source);
            }
            let source = candidates.length == 1 ? candidates[0] : preferred.length == 1 ? preferred[0] : undefined;

            let targetDiv = id.startsWith("temp")
                ? this.#findTemp(content, item)
                : content.querySelector<HTMLDivElement>(`.jo_vd_elementCell[data-id="${CSS.escape(id)}"]`);
            if (source) {
                this.#move(content, source, item, targetDiv ?? undefined);
            } else {
                this.#flash(targetDiv ?? undefined);
            }
        }
    }

    #findTemp(content: HTMLDivElement, item: RenderedItem): HTMLDivElement | undefined {
        for (let div of Array.from(content.querySelectorAll<HTMLDivElement>(".jo_vd_tempCell"))) {
            if (div.style.left == item.rect.x + "px" && div.style.top == item.rect.y + "px") return div;
        }
        return undefined;
    }

    #move(content: HTMLDivElement, source: RenderedItem, target: RenderedItem, targetDiv?: HTMLDivElement) {
        let ghost = this.#box(content, source.rect, source.caption, source.kind == "temp" ? "jo_vd_tempCell" : "jo_vd_elementCell");
        ghost.classList.add("jo_vd_ghost");
        if (typeof ghost.animate != "function") {
            ghost.remove();
            return;
        }
        targetDiv?.style.setProperty("visibility", "hidden");
        let animation = ghost.animate([
            { transform: "translate(0px, 0px)", width: source.rect.w + "px" },
            { transform: `translate(${target.rect.x - source.rect.x}px, ${target.rect.y - source.rect.y}px)`, width: target.rect.w + "px" }
        ], { duration: MOVE_DURATION, easing: "ease-in-out" });
        animation.onfinish = () => {
            ghost.remove();
            targetDiv?.style.removeProperty("visibility");
        };
        animation.oncancel = animation.onfinish;
    }

    #flash(div?: HTMLDivElement) {
        if (!div || typeof div.animate != "function") return;
        div.animate([
            { backgroundColor: "#ffe600" },
            { backgroundColor: "" }
        ], { duration: 800, easing: "ease-out" });
    }

    /** long arrays: the panel scrolls so that the first index arrow is visible */
    #scrollToFirstArrow(indices: ArrayIndexData[], columnX: (c: number) => number) {
        let first = indices.find(i => i.value !== undefined);
        if (!first) return;
        let x = columnX(Math.max(-1, first.value!));
        let panel = this.panel;
        if (x < panel.scrollLeft + 10 || x + CELL_W > panel.scrollLeft + panel.clientWidth - 10) {
            panel.scrollLeft = Math.max(0, x - panel.clientWidth / 2);
        }
    }

}
