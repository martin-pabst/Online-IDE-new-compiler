import { realToString } from "../EosMath";
import type { Painter } from "../graphics/Painter";
import { GefuellteFigur } from "./Figur";
import { boundsOf, distanceToSegment, isInsideConvexPolygon, type Bounds, type Point, type Transform } from "./Transform";

export class Dreieck extends GefuellteFigur {

    #points: Point[] = [{ x: -10, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 0 }];

    getBounds(): Bounds {
        return boundsOf(this.#points);
    }

    /** center of mass */
    protected getCenter(): Point {
        const [a, b, c] = this.#points;
        return { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
    }

    transform(transform: Transform) {
        this.#points = this.#points.map(p => transform.apply(p));
        this.changed();
    }

    assign(other: Dreieck) {
        this.#points = other.#points;
        super.assign(other);
    }

    protected coversPoint(point: Point): boolean {
        return this.isFilled && isInsideConvexPolygon(point, this.#points)
            || this.#points.some((p, i) => this.isOnBorder(distanceToSegment(point, p, this.#points[(i + 1) % 3])));
    }

    protected paintShape(painter: Painter) {
        painter.polygon(this.#points, this.shapeStyle);
    }

    describe(): string {
        const text = (coordinate: number) => realToString(this.context.measure(coordinate));
        return this.#points.map(p => `(${text(p.x)}, ${text(p.y)})`).join(" ");
    }

    eckenSetzen(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) {
        this.#points = [{ x: x1, y: y1 }, { x: x2, y: y2 }, { x: x3, y: y3 }];
        this.changed();
    }
}
