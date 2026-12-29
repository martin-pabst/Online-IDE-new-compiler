import type { Farbe } from "../figures/Farbe";
import type { Point } from "../figures/Transform";
import type { Turtle } from "../figures/Turtle";

export type ShapeStyle = {
    fillColor: Farbe,
    fillStyle: number,
    lineColor: Farbe,
    lineStyle: number,
    lineWidth: number
};

export type TextLine = { text: string, position: Point };

/**
 * Draws figures. All coordinates are those of EOS: origin in the center, y axis upwards.
 */
export interface Painter {
    polygon(points: Point[], style: ShapeStyle): void;
    /** @param angle counterclockwise, in degrees */
    ellipse(center: Point, radiusX: number, radiusY: number, angle: number, style: ShapeStyle): void;
    line(from: Point, to: Point, color: Farbe, lineStyle: number, lineWidth: number): void;
    /** Position of a line: left end of its vertical center, relative to origin and rotated around it */
    text(lines: TextLine[], origin: Point, angle: number, color: Farbe, font: string, size: number): void;
    turtleTrail(turtle: Turtle): void;
    turtle(position: Point, angle: number): void;
}
