/**
 * Marks with which a program highlights elements in the visual debugger (see
 * documentation/claude-tasks/visual_debugger_mark_elements.md), e.g.
 *
 *     VisualDebugger.setObjectBorder(node, 0xff0000).addObjectRibbon(node, 0x0000ff, VisualDebugger.topLeft);
 *     VisualDebugger.fillArrayElements(left, right, 0xffff00);
 *
 * - Objects of the object graph have a border and up to four ribbons (one per corner). The marks belong to the object,
 *   no matter whether it is shown at the moment.
 * - Elements of the array have a border and a fill color. These marks belong to the indices of the array shown, not to
 *   the values: they stay where they are if values are swapped. indexTo is inclusive, indices outside of the array are
 *   ignored. In a two-dimensional array an element is a whole row; the methods ...2D mark a single cell of it. The last
 *   call wins: marking a row (or removing its marks) also removes the marks of its cells.
 * - The adjacency matrix visualizer shows the marks of elements (rows) i as marks of node i, the marks of cell (i, j) as
 *   marks of the edge i -> j (border: the edge's line, fill: its weight label). Here the marks of nodes and edges are
 *   independent of each other (CellMarks).
 *
 * The marks aren't part of the configuration. They don't depend on the visualizer type and are removed when the next
 * program starts. The renderings show them from the next update on (pause, step): the DataFetcher delivers them with
 * the objects (VObject.marks, FetchResult.arrayMarks). Java programs keep them in VisualDebuggerMarks (owned by
 * JavaDataFetcher), python programs in the engine (ide_visual.py), where their objects are.
 *
 * This module has no dependencies on the GUI or on LanguageManager: the python engine (web worker) uses it, too.
 */
import { VisualDebuggerApiError, VisualDebuggerApiNames } from "./VisualDebuggerApi";

export type RibbonCorner = "top-left" | "top-right" | "bottom-left" | "bottom-right";

/** values of the constants VisualDebugger.topLeft, ... */
export const RIBBON_CORNERS: RibbonCorner[] = ["top-left", "top-right", "bottom-left", "bottom-right"];

/** colors are numbers 0xrrggbb */
export type ObjectMarks = { border?: number, ribbons?: Partial<Record<RibbonCorner, number>> };

/** from and to are inclusive; the ranges of a list don't overlap */
export type MarkRange = { from: number, to: number, color: number };

/**
 * ranges: elements (rows of two-dimensional arrays); cells: cells of two-dimensional arrays (key: see cellKeyOf) whose
 * color differs from the one of their row, null: no color (removed from a cell of a colored row)
 */
export type ElementColors = { ranges: MarkRange[], cells: Record<string, number | null> };

/**
 * colors of cells (key: see cellKeyOf) exactly as the methods ...2D have set them: unlike ElementColors.cells they don't
 * depend on the marks of the rows. The adjacency matrix visualizer shows them as marks of the edges (row -> column),
 * the marks of rows as marks of the nodes.
 */
export type CellMarks = { borders: Record<string, number>, fills: Record<string, number> };

export type ArrayMarks = { borders: ElementColors, fills: ElementColors, cellMarks?: CellMarks };

function noArrayMarks(): ArrayMarks {
    return { borders: { ranges: [], cells: {} }, fills: { ranges: [], cells: {} }, cellMarks: { borders: {}, fills: {} } };
}

/** methods that mark an object, with their arguments after the object */
export type ObjectMarkMethod = "setObjectBorder" | "addObjectRibbon" | "removeObjectBorder" | "removeObjectRibbon";
export type ArrayMarkMethod = "setArrayElementsBorder" | "fillArrayElements" | "setArrayElementsBorder2D" | "fillArrayElements2D"
    | "removeBorderFromArrayElements" | "removeFillFromArrayElements" | "removeBorderFromArrayElements2D" | "removeFillFromArrayElements2D";
export type VisualDebuggerMarkMethod = ObjectMarkMethod | ArrayMarkMethod;

/** positions of the color and of the corner in the arguments (without the object) */
const MARK_ARGUMENTS: Record<VisualDebuggerMarkMethod, { color?: number, corner?: number }> = {
    setObjectBorder: { color: 0 }, addObjectRibbon: { color: 0, corner: 1 }, removeObjectBorder: {}, removeObjectRibbon: { corner: 0 },
    setArrayElementsBorder: { color: 2 }, fillArrayElements: { color: 2 }, setArrayElementsBorder2D: { color: 2 }, fillArrayElements2D: { color: 2 },
    removeBorderFromArrayElements: {}, removeFillFromArrayElements: {}, removeBorderFromArrayElements2D: {}, removeFillFromArrayElements2D: {}
};

export function isMarkMethod(method: string): method is VisualDebuggerMarkMethod {
    return Object.prototype.hasOwnProperty.call(MARK_ARGUMENTS, method);
}

/**
 * Checks color and corner of a call
 * @param args arguments without the object
 * @throws VisualDebuggerApiError
 */
export function checkMarkCall(names: VisualDebuggerApiNames, method: VisualDebuggerMarkMethod, args: any[]) {
    let name = names.method(method);
    let positions = MARK_ARGUMENTS[method];
    if (positions.color !== undefined) {
        let color = args[positions.color];
        if (!Number.isInteger(color) || color < 0 || color > 0xffffff) {
            throw new VisualDebuggerApiError("argument", {
                de: `${name}: Die Farbe muss eine ganze Zahl zwischen 0 und 0xffffff sein (z. B. 0xff0000 für rot), nicht ${color}.`,
                en: `${name}: The color has to be an integer between 0 and 0xffffff (e.g. 0xff0000 for red), not ${color}.`
            });
        }
    }
    if (positions.corner !== undefined) {
        let corner = args[positions.corner];
        if (!RIBBON_CORNERS.includes(corner)) {
            let given = typeof corner == "string" ? `"${corner}"` : String(corner);
            let allowed = RIBBON_CORNERS.map(c => `"${c}"`).join(", ");
            throw new VisualDebuggerApiError("argument", {
                de: `${name}: Unbekannte Ecke ${given}. Erlaubt sind ${allowed}.`,
                en: `${name}: Unknown corner ${given}. Allowed are ${allowed}.`
            });
        }
    }
}

/** the ranges after elements from..to (inclusive) got the color (undefined: their color has been removed) */
export function markRange(ranges: MarkRange[], from: number, to: number, color: number | undefined): MarkRange[] {
    if (from > to) return ranges;
    let result: MarkRange[] = [];
    for (let range of ranges) {
        if (range.from < from) result.push({ from: range.from, to: Math.min(range.to, from - 1), color: range.color });
        if (range.to > to) result.push({ from: Math.max(range.from, to + 1), to: range.to, color: range.color });
    }
    if (color !== undefined) result.push({ from: from, to: to, color: color });
    return result;
}

export function colorAt(ranges: MarkRange[] | undefined, index: number): number | undefined {
    return ranges?.find(range => range.from <= index && index <= range.to)?.color;
}

/** key of a cell in ElementColors.cells and CellMarks (also used by ide_visual.py) */
export function cellKeyOf(row: number, column: number): string {
    return row + "," + column;
}

/** color of a cell of a two-dimensional array: its own one or the one of its row */
export function colorOfCell(colors: ElementColors | undefined, row: number, column: number): number | undefined {
    let color = colors?.cells[cellKeyOf(row, column)];
    return color === undefined ? colorAt(colors?.ranges, row) : color ?? undefined;
}

/** removes the color of a cell, also if it's the color of its row */
function uncolorCell(colors: ElementColors, row: number, column: number) {
    if (colorAt(colors.ranges, row) === undefined) {
        delete colors.cells[cellKeyOf(row, column)];
    } else {
        colors.cells[cellKeyOf(row, column)] = null;
    }
}

/** color of elements from..to (undefined: remove it); rows lose the colors of their cells */
function colorElements(colors: ElementColors, from: number, to: number, color: number | undefined) {
    colors.ranges = markRange(colors.ranges, from, to, color);
    for (let key of Object.keys(colors.cells)) {
        let row = parseInt(key);
        if (from <= row && row <= to) delete colors.cells[key];
    }
}

export function cssColor(color: number): string {
    return "#" + color.toString(16).padStart(6, "0");
}

/** black text is hard to read on this color */
export function isDarkColor(color: number): boolean {
    return 0.299 * (color >> 16 & 255) + 0.587 * (color >> 8 & 255) + 0.114 * (color & 255) < 110;
}

/**
 * The marks of a java program. Marked objects can still be garbage collected.
 */
export class VisualDebuggerMarks {

    #objects: WeakMap<object, ObjectMarks> = new WeakMap();
    #array: ArrayMarks = noArrayMarks();

    clear() {
        this.#objects = new WeakMap();
        this.#array = noArrayMarks();
    }

    /**
     * Carries out a call (checked by checkMarkCall)
     * @param args arguments without the object
     * @param object the object to mark; null and values which are no objects are ignored
     */
    apply(method: VisualDebuggerMarkMethod, args: any[], object?: any) {
        let { borders, fills } = this.#array;
        let cellMarks = this.#array.cellMarks!;
        switch (method) {
            case "setArrayElementsBorder": colorElements(borders, args[0], args[1], args[2]); return;
            case "removeBorderFromArrayElements": colorElements(borders, args[0], args[1], undefined); return;
            case "setArrayElementsBorder2D":
                borders.cells[cellKeyOf(args[0], args[1])] = args[2];
                cellMarks.borders[cellKeyOf(args[0], args[1])] = args[2];
                return;
            case "removeBorderFromArrayElements2D":
                uncolorCell(borders, args[0], args[1]);
                delete cellMarks.borders[cellKeyOf(args[0], args[1])];
                return;
            case "fillArrayElements": colorElements(fills, args[0], args[1], args[2]); return;
            case "removeFillFromArrayElements": colorElements(fills, args[0], args[1], undefined); return;
            case "fillArrayElements2D":
                fills.cells[cellKeyOf(args[0], args[1])] = args[2];
                cellMarks.fills[cellKeyOf(args[0], args[1])] = args[2];
                return;
            case "removeFillFromArrayElements2D":
                uncolorCell(fills, args[0], args[1]);
                delete cellMarks.fills[cellKeyOf(args[0], args[1])];
                return;
        }

        if (object === null || typeof object != "object") return;
        // a new object: data already handed to a renderer doesn't change
        let before = this.#objects.get(object);
        let marks = { border: before?.border, ribbons: { ...before?.ribbons } };
        switch (method) {
            case "setObjectBorder": marks.border = args[0]; break;
            case "removeObjectBorder": marks.border = undefined; break;
            case "addObjectRibbon": marks.ribbons[<RibbonCorner>args[1]] = args[0]; break;
            case "removeObjectRibbon": delete marks.ribbons[<RibbonCorner>args[0]]; break;
        }
        this.#objects.set(object, marks);
    }

    ofObject(object: object): ObjectMarks | undefined {
        return this.#objects.get(object);
    }

    /** changes with the next calls: read it before the program continues */
    ofArray(): ArrayMarks {
        return this.#array;
    }
}
