import type { Farbe } from "../figures/Farbe";
import type { Fenster } from "../figures/Fenster";
import { FillStyle, lineDash, LineStyle } from "../figures/Styles";
import { cosDegrees, RADIANS_PER_DEGREE, sinDegrees, type Point } from "../figures/Transform";
import type { Turtle } from "../figures/Turtle";
import type { Painter, ShapeStyle, TextLine } from "./Painter";
import { cssFont, pointsToPixels } from "./TextMeasurement";

/** Distance of the lines of fill patterns */
const HATCH_DISTANCE = 8;

/** Trails of turtles may consist of many thousands of lines, so each one has a canvas which only gets the new lines. */
type TrailLayer = { canvas: HTMLCanvasElement, version: number, segmentCount: number };

/**
 * Draws a window onto a canvas
 */
export class EosCanvasPainter implements Painter {

    #context: CanvasRenderingContext2D;
    /** canvas pixels per unit */
    #scale: number = 1;
    #width: number = 0;
    #height: number = 0;

    #patterns: Map<string, CanvasPattern | null> = new Map();
    #trailLayers: WeakMap<Turtle, TrailLayer> = new WeakMap();

    constructor(private canvas: HTMLCanvasElement) {
        this.#context = canvas.getContext("2d")!;
    }

    paint(window: Fenster) {
        const scale = this.canvas.width / window.breite;
        if (scale != this.#scale) this.#patterns.clear();
        this.#scale = scale;
        this.#width = window.breite;
        this.#height = window.hoehe;

        const context = this.#context;
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.setLineDash([]);
        context.fillStyle = window.hintergrundfarbe.css;
        context.fillRect(0, 0, this.canvas.width, this.canvas.height);
        this.#useWorldCoordinates(context);
        if (window.gridVisible) this.#paintGrid(window);
        window.paintFigures(this);
    }

    /** Origin in the center. The y axis still points downwards (otherwise text would be upside down): use -y. */
    #useWorldCoordinates(context: CanvasRenderingContext2D) {
        context.setTransform(this.#scale, 0, 0, this.#scale, this.#width / 2 * this.#scale, this.#height / 2 * this.#scale);
    }

    #paintGrid(window: Fenster) {
        const context = this.#context;
        const right = this.#width / 2;
        const bottom = this.#height / 2;
        context.fillStyle = window.gitterfarbe.css;

        // Rectangles at whole canvas pixels, so all lines look the same
        const verticalLine = (x: number, width: number) => context.fillRect(this.#snapX(x) - width / 2, -bottom, width, 2 * bottom);
        const horizontalLine = (y: number, width: number) => context.fillRect(-right, this.#snapY(y) - width / 2, 2 * right, width);
        const lineWidth = Math.max(1, Math.round(this.#scale)) / this.#scale;
        const axisWidth = Math.max(3, Math.round(3 * this.#scale)) / this.#scale;

        const distance = window.strichabstand;
        for (let x = distance; x <= right; x += distance) {
            verticalLine(x, lineWidth);
            verticalLine(-x, lineWidth);
        }
        for (let y = distance; y <= bottom; y += distance) {
            horizontalLine(y, lineWidth);
            horizontalLine(-y, lineWidth);
        }
        verticalLine(0, axisWidth);
        horizontalLine(0, axisWidth);
    }

    /** Coordinate of the center of the canvas pixel which contains x */
    #snapX(x: number): number {
        const origin = this.#width / 2;
        return (Math.floor((x + origin) * this.#scale) + 0.5) / this.#scale - origin;
    }

    #snapY(y: number): number {
        const origin = this.#height / 2;
        return (Math.floor((y + origin) * this.#scale) + 0.5) / this.#scale - origin;
    }

    // ----------------- shapes -------------------------------------------------------------

    #fillAndStroke(style: ShapeStyle) {
        const context = this.#context;
        const fill = this.#fillStyle(style);
        if (fill) {
            context.fillStyle = fill;
            context.fill();
        }
        this.#stroke(context, style.lineColor.css, style.lineStyle, style.lineWidth);
    }

    #stroke(context: CanvasRenderingContext2D, color: string, lineStyle: number, lineWidth: number) {
        if (lineStyle == LineStyle.invisible) return;
        // programs use width 0 for the thinnest line (see example Baum), invisible lines have a style of their own
        lineWidth = Math.max(1, lineWidth);
        context.strokeStyle = color;
        context.lineWidth = lineWidth;
        context.setLineDash(lineDash(lineStyle, lineWidth) ?? []);
        context.stroke();
    }

    #fillStyle(style: ShapeStyle): string | CanvasPattern | undefined {
        if (style.fillStyle == FillStyle.transparent) return undefined;
        if (style.fillStyle == FillStyle.solid) return style.fillColor.css;

        const key = style.fillStyle + style.fillColor.css;
        if (!this.#patterns.has(key)) this.#patterns.set(key, this.#createPattern(style.fillColor, style.fillStyle));
        return this.#patterns.get(key) ?? undefined;
    }

    /** Lines in fillColor, the space between them is transparent */
    #createPattern(color: Farbe, fillStyle: number): CanvasPattern | null {
        const size = Math.max(4, Math.round(HATCH_DISTANCE * this.#scale));
        const tile = document.createElement("canvas");
        tile.width = tile.height = size;
        const context = tile.getContext("2d")!;
        context.strokeStyle = color.css;
        context.lineWidth = size / HATCH_DISTANCE;
        context.beginPath();
        if (fillStyle == FillStyle.checked) {
            context.moveTo(size / 2, 0);
            context.lineTo(size / 2, size);
            context.moveTo(0, size / 2);
            context.lineTo(size, size / 2);
        } else {
            // the corners belong to the lines of the neighboring tiles
            for (const offset of [-size, 0, size]) {
                context.moveTo(offset - 1, size + 1);
                context.lineTo(offset + size + 1, -1);
            }
        }
        context.stroke();
        const pattern = this.#context.createPattern(tile, "repeat");
        pattern?.setTransform(new DOMMatrix().scale(HATCH_DISTANCE / size));
        return pattern;
    }

    polygon(points: Point[], style: ShapeStyle) {
        const context = this.#context;
        context.lineJoin = "miter";
        context.lineCap = "butt";
        context.beginPath();
        points.forEach((p, i) => i == 0 ? context.moveTo(p.x, -p.y) : context.lineTo(p.x, -p.y));
        context.closePath();
        this.#fillAndStroke(style);
    }

    ellipse(center: Point, radiusX: number, radiusY: number, angle: number, style: ShapeStyle) {
        const context = this.#context;
        context.lineCap = "butt";
        context.beginPath();
        context.ellipse(center.x, -center.y, radiusX, radiusY, -angle * RADIANS_PER_DEGREE, 0, 2 * Math.PI);
        context.closePath();
        this.#fillAndStroke(style);
    }

    line(from: Point, to: Point, color: Farbe, lineStyle: number, lineWidth: number) {
        this.#line(this.#context, from, to, color.css, lineStyle, lineWidth);
    }

    #line(context: CanvasRenderingContext2D, from: Point, to: Point, color: string, lineStyle: number, lineWidth: number) {
        context.lineCap = lineStyle == LineStyle.solid ? "round" : "butt";
        context.beginPath();
        context.moveTo(from.x, -from.y);
        context.lineTo(to.x, -to.y);
        this.#stroke(context, color, lineStyle, lineWidth);
    }

    text(lines: TextLine[], origin: Point, angle: number, color: Farbe, font: string, size: number) {
        const context = this.#context;
        context.save();
        context.translate(origin.x, -origin.y);
        context.rotate(-angle * RADIANS_PER_DEGREE);
        context.font = cssFont(font, size);
        context.fillStyle = color.css;
        context.textBaseline = "alphabetic";
        for (const { text, position } of lines) {
            // position is the vertical center of the line; the center of the letters is above the baseline
            context.fillText(text, position.x, -position.y + pointsToPixels(size) * 0.35);
        }
        context.restore();
    }

    // ----------------- turtles ------------------------------------------------------------

    turtleTrail(turtle: Turtle) {
        const { width, height } = this.canvas;
        let layer = this.#trailLayers.get(turtle);
        if (!layer) {
            layer = { canvas: document.createElement("canvas"), version: -1, segmentCount: 0 };
            this.#trailLayers.set(turtle, layer);
        }
        const layerContext = layer.canvas.getContext("2d")!;
        if (layer.canvas.width != width || layer.canvas.height != height || layer.version != turtle.trailVersion) {
            layer.canvas.width = width;         // clears the canvas
            layer.canvas.height = height;
            layer.version = turtle.trailVersion;
            layer.segmentCount = 0;
        }
        this.#useWorldCoordinates(layerContext);

        const trail = turtle.trail;
        for (; layer.segmentCount < trail.length; layer.segmentCount++) {
            const { from, to, color, lineStyle, lineWidth } = trail[layer.segmentCount];
            this.#line(layerContext, from, to, color, lineStyle, lineWidth);
        }

        this.#context.setTransform(1, 0, 0, 1, 0, 0);
        this.#context.drawImage(layer.canvas, 0, 0);
        this.#useWorldCoordinates(this.#context);
    }

    turtle(position: Point, angle: number) {
        const corner = (radius: number, direction: number): Point =>
            ({ x: position.x + radius * cosDegrees(direction), y: position.y + radius * sinDegrees(direction) });
        const corners = [corner(20, angle), corner(10, angle + 120), corner(10, angle + 240)];

        const context = this.#context;
        context.lineJoin = "round";
        context.beginPath();
        corners.forEach((p, i) => i == 0 ? context.moveTo(p.x, -p.y) : context.lineTo(p.x, -p.y));
        context.closePath();
        this.#stroke(context, "rgb(255, 0, 0)", LineStyle.solid, 2);
        context.beginPath();
        context.arc(position.x, -position.y, 1, 0, 2 * Math.PI);
        context.fillStyle = "rgb(255, 0, 0)";
        context.fill();
    }
}
