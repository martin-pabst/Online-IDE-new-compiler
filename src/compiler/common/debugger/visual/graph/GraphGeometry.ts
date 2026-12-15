/**
 * Geometry of the object graph (see documentation/claude-tasks/optimize_visual_debugger/optimize_visual_debugger.md):
 * objects are rounded rectangles of 3 x 2 units whose centers lie on an invisible grid of cells, 5 units wide and
 * 4 units high. Each object has 16 anchors for edges, named by compass directions.
 *
 * All coordinates are in units, y grows downwards (screen coordinates). Angles are in degrees: right == 0, up == 90,
 * left == 180, down == 270.
 */
import type { RibbonCorner } from "../VisualDebuggerMarks";

export type Direction = "E" | "ENE" | "NE" | "NNE" | "N" | "NNW" | "NW" | "WNW" | "W" | "WSW" | "SW" | "SSW" | "S" | "SSE" | "SE" | "ESE";

/** in order of their angles: DIRECTIONS[i] has the angle i * 22.5 */
export const DIRECTIONS: Direction[] = ["E", "ENE", "NE", "NNE", "N", "NNW", "NW", "WNW", "W", "WSW", "SW", "SSW", "S", "SSE", "SE", "ESE"];

/** the eight directions of neighbouring cells */
export type CellDirection = "E" | "NE" | "N" | "NW" | "W" | "SW" | "S" | "SE";

export type Point = { x: number, y: number };

/** grid cell: column c, row r (rows grow downwards) */
export type Cell = { c: number, r: number };

export type Rect = { left: number, top: number, right: number, bottom: number };

/** horizontal distance of neighbouring cells */
export const CELL_WIDTH = 5;
/** vertical distance of neighbouring cells */
export const CELL_HEIGHT = 4;
export const OBJECT_WIDTH = 3;
export const OBJECT_HEIGHT = 2;
export const CORNER_RADIUS = 0.35;

/** distance of a ribbon from its corner, width of the ribbon (both measured along the edges of the object) */
const RIBBON_DISTANCE = OBJECT_HEIGHT * 0.15;
const RIBBON_WIDTH = OBJECT_HEIGHT * 0.06;
/** a ribbon is at least this many pixels thick (measured across the ribbon) */
const MIN_RIBBON_PIXELS = 2;

/**
 * Width of the ribbons (units, measured along the edges of the object)
 * @param scale pixels per unit
 */
export function ribbonWidth(scale: number): number {
    return Math.max(RIBBON_WIDTH, MIN_RIBBON_PIXELS * Math.SQRT2 / scale);
}

/** polygon of the ribbon (45 degrees) at a corner of an object whose center is at (0, 0) */
export function ribbonPolygon(corner: RibbonCorner, width: number): Point[] {
    // the corner and the directions from there into the object
    let left = corner.endsWith("left"), top = corner.startsWith("top");
    let x = left ? -OBJECT_WIDTH / 2 : OBJECT_WIDTH / 2, y = top ? -OBJECT_HEIGHT / 2 : OBJECT_HEIGHT / 2;
    let dx = left ? 1 : -1, dy = top ? 1 : -1;
    let near = RIBBON_DISTANCE, far = RIBBON_DISTANCE + width;
    return [{ x: x + dx * near, y: y }, { x: x + dx * far, y: y }, { x: x, y: y + dy * far }, { x: x, y: y + dy * near }];
}

export function angleOf(direction: Direction): number {
    return DIRECTIONS.indexOf(direction) * 22.5;
}

export function oppositeDirection(direction: Direction): Direction {
    return DIRECTIONS[(DIRECTIONS.indexOf(direction) + 8) % 16];
}

/** unit vector of a direction (screen coordinates) */
export function directionVector(direction: Direction): Point {
    let angle = angleOf(direction) * Math.PI / 180;
    return { x: Math.cos(angle), y: -Math.sin(angle) };
}

/** angle of a vector given in screen coordinates, 0 <= angle < 360 */
export function angleOfVector(dx: number, dy: number): number {
    let angle = Math.atan2(-dy, dx) * 180 / Math.PI;
    return angle < 0 ? angle + 360 : angle;
}

/** difference of two angles, 0 <= difference <= 180 */
export function angleDifference(a: number, b: number): number {
    let d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d;
}

/** the direction whose angle is nearest to the given one */
export function nearestDirection(angle: number): Direction {
    return DIRECTIONS[((Math.round(angle / 22.5) % 16) + 16) % 16];
}

/**
 * Offset of the cell a direction points to (A1): the eight 45-degree directions are the neighbouring cells, the
 * 22.5-degree directions use the cell of the nearest of E, N, W, S (ENE and ESE -> E, NNE and NNW -> N, ...). They only
 * differ in the anchor.
 */
export function cellOffset(direction: Direction): Cell {
    let index = DIRECTIONS.indexOf(direction);
    if (index % 2 == 1) {
        // the neighbour whose index is a multiple of 4 is one of E, N, W, S
        index = (index - 1) % 4 == 0 ? index - 1 : (index + 1) % 16;
    }
    let angle = index * 22.5 * Math.PI / 180;
    // + 0: no -0
    return { c: Math.round(Math.cos(angle)) + 0, r: -Math.round(Math.sin(angle)) + 0 };
}

/** direction of a cell offset (signs of its coordinates) */
export function cellDirection(dc: number, dr: number): CellDirection {
    let c = Math.sign(dc), r = Math.sign(dr);
    if (c == 0 && r == 0) return "E";
    return <CellDirection>nearestDirection(angleOfVector(c, r));
}

/** position of an anchor relative to the center of its object */
export function anchorOffset(direction: Direction): Point {
    let w = OBJECT_WIDTH / 2, h = OBJECT_HEIGHT / 2;
    // corner anchors lie on the rounded corner
    let k = CORNER_RADIUS * (1 - Math.SQRT1_2);
    switch (direction) {
        case "E": return { x: w, y: 0 };
        case "ENE": return { x: w, y: -h / 2 };
        case "NE": return { x: w - k, y: -h + k };
        case "NNE": return { x: w / 2, y: -h };
        case "N": return { x: 0, y: -h };
        case "NNW": return { x: -w / 2, y: -h };
        case "NW": return { x: -w + k, y: -h + k };
        case "WNW": return { x: -w, y: -h / 2 };
        case "W": return { x: -w, y: 0 };
        case "WSW": return { x: -w, y: h / 2 };
        case "SW": return { x: -w + k, y: h - k };
        case "SSW": return { x: -w / 2, y: h };
        case "S": return { x: 0, y: h };
        case "SSE": return { x: w / 2, y: h };
        case "SE": return { x: w - k, y: h - k };
        case "ESE": return { x: w, y: h / 2 };
    }
}

export function anchorPoint(center: Point, direction: Direction): Point {
    let offset = anchorOffset(direction);
    return { x: center.x + offset.x, y: center.y + offset.y };
}

export function cellKey(c: number, r: number): string {
    return c + "," + r;
}

export function objectRect(center: Point, margin: number = 0): Rect {
    return {
        left: center.x - OBJECT_WIDTH / 2 - margin, right: center.x + OBJECT_WIDTH / 2 + margin,
        top: center.y - OBJECT_HEIGHT / 2 - margin, bottom: center.y + OBJECT_HEIGHT / 2 + margin
    };
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
    return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** does the segment p-q run through the rectangle? (Liang-Barsky clipping) */
export function segmentIntersectsRect(p: Point, q: Point, rect: Rect): boolean {
    let t0 = 0, t1 = 1;
    let dx = q.x - p.x, dy = q.y - p.y;
    let clip = (denominator: number, numerator: number): boolean => {
        if (denominator == 0) return numerator >= 0;
        let t = numerator / denominator;
        if (denominator < 0) {
            if (t > t1) return false;
            if (t > t0) t0 = t;
        } else {
            if (t < t0) return false;
            if (t < t1) t1 = t;
        }
        return true;
    };
    return clip(-dx, p.x - rect.left) && clip(dx, rect.right - p.x) && clip(-dy, p.y - rect.top) && clip(dy, rect.bottom - p.y)
        && t0 <= t1;
}

export function polylineIntersectsRect(points: Point[], rect: Rect): boolean {
    for (let i = 0; i + 1 < points.length; i++) {
        if (segmentIntersectsRect(points[i], points[i + 1], rect)) return true;
    }
    return false;
}
