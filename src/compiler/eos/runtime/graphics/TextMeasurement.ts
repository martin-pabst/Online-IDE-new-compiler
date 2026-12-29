export type TextSize = { width: number, height: number };

/** Font sizes are given in points, 1 pt = 4/3 px. */
export function pointsToPixels(points: number): number {
    return points * 4 / 3;
}

export function cssFont(font: string, size: number): string {
    return `${pointsToPixels(size)}px "${font.replace(/["\\]/g, "")}", Arial, sans-serif`;
}

let measuringContext: CanvasRenderingContext2D | null | undefined;

/**
 * Size of a line of text. Without canvas (tests) it is estimated.
 */
export function measureText(text: string, font: string, size: number): TextSize {
    const height = Math.round(pointsToPixels(size) * 1.15);
    if (measuringContext === undefined) {
        measuringContext = null;
        // (jsdom only prints "not implemented" instead of returning a context)
        if (typeof document != "undefined" && typeof CanvasRenderingContext2D != "undefined") {
            measuringContext = document.createElement("canvas").getContext("2d");
        }
    }
    if (!measuringContext) return { width: Math.round(text.length * pointsToPixels(size) * 0.5), height };
    measuringContext.font = cssFont(font, size);
    return { width: Math.ceil(measuringContext.measureText(text).width), height };
}
