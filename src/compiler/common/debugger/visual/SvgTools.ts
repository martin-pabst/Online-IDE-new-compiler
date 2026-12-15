/**
 * Helpers of the SVG renderers of the visual debugger (ObjectGraphRenderer, AdjacencyMatrixRenderer)
 */

const SVG_NS = "http://www.w3.org/2000/svg";

export const FONT_FAMILY = "'Segoe UI', Roboto, Arial, sans-serif";

export function svg<K extends keyof SVGElementTagNameMap>(parent: Element, tag: K, classes: string[] = []): SVGElementTagNameMap[K] {
    let element = document.createElementNS(SVG_NS, tag);
    if (classes.length > 0) element.classList.add(...classes);
    parent.appendChild(element);
    return element;
}

/** number for svg attributes (at most 3 decimals) */
export function format(n: number): string {
    return (Math.round(n * 1000) / 1000).toString();
}

/** darker shade of a #rrggbb color for borders */
export function borderColor(color: string): string {
    let match = /^#([0-9a-f]{6})$/i.exec(color);
    if (!match) return "#606060";
    let n = parseInt(match[1], 16);
    let darken = (c: number) => Math.max(0, Math.floor(c * 0.6));
    let r = darken((n >> 16) & 255), g = darken((n >> 8) & 255), b = darken(n & 255);
    return "#" + ((r << 16) | (g << 8) | b).toString(16).padStart(6, "0");
}

/** widths of texts, measured once per text and font size */
export class TextMeasure {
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
