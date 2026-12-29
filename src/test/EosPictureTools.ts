import type { Farbe } from "../compiler/eos/runtime/figures/Farbe";
import type { Point } from "../compiler/eos/runtime/figures/Transform";
import type { Turtle } from "../compiler/eos/runtime/figures/Turtle";
import type { EosScene } from "../compiler/eos/runtime/EosScene";
import type { Painter, ShapeStyle, TextLine } from "../compiler/eos/runtime/graphics/Painter";

const round = (x: number) => Math.round(x * 100) / 100 + 0;
const pointText = (p: Point) => `(${round(p.x)}|${round(p.y)})`;

/**
 * Describes a picture by one line of text per shape, in the order in which they are drawn, e.g.
 * "ellipse (0|0) 50 50 rot"
 */
class DescribingPainter implements Painter {

    lines: string[] = [];

    #style(style: ShapeStyle): string {
        return ` fill ${style.fillColor.describe()} ${style.fillStyle} line ${style.lineColor.describe()} ${style.lineStyle} ${round(style.lineWidth)}`;
    }

    polygon(points: Point[], style: ShapeStyle) {
        this.lines.push("polygon " + points.map(pointText).join(" ") + this.#style(style));
    }

    ellipse(center: Point, radiusX: number, radiusY: number, angle: number, style: ShapeStyle) {
        this.lines.push(`ellipse ${pointText(center)} ${round(radiusX)} ${round(radiusY)} angle ${round(angle)}` + this.#style(style));
    }

    line(from: Point, to: Point, color: Farbe, lineStyle: number, lineWidth: number) {
        this.lines.push(`line ${pointText(from)} ${pointText(to)} ${color.describe()} ${lineStyle} ${round(lineWidth)}`);
    }

    text(lines: TextLine[], origin: Point, angle: number, color: Farbe, font: string, size: number) {
        this.lines.push(`text ${lines.map(l => `'${l.text}'`).join(" ")} ${pointText(origin)} angle ${round(angle)} ${color.describe()} ${font} ${round(size)}`);
    }

    turtleTrail(turtle: Turtle) {
        for (const { from, to, color, lineStyle, lineWidth } of turtle.trail) {
            this.lines.push(`trail ${pointText(from)} ${pointText(to)} ${color} ${lineStyle} ${round(lineWidth)}`);
        }
    }

    turtle(position: Point, angle: number) {
        this.lines.push(`turtle ${pointText(position)} angle ${round(angle)}`);
    }
}

export function describePicture(scene: EosScene): string[] {
    const painter = new DescribingPainter();
    scene.window?.paintFigures(painter);
    return painter.lines;
}
