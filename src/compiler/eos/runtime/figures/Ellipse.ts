import { realToString } from "../EosMath";
import type { Painter } from "../graphics/Painter";
import { GefuellteFigur } from "./Figur";
import { cosDegrees, sinDegrees, type Bounds, type Point, type Transform } from "./Transform";

/** Common to circles and ellipses */
abstract class Rundfigur extends GefuellteFigur {

    protected center: Point = { x: 0, y: 0 };
    protected rx: number = 10;
    protected ry: number = 10;
    /** direction of the axis with radius rx */
    protected angle: number = 0;

    protected getCenter(): Point {
        return this.center;
    }

    getBounds(): Bounds {
        const cos = cosDegrees(this.angle);
        const sin = sinDegrees(this.angle);
        const halfWidth = Math.hypot(this.rx * cos, this.ry * sin);
        const halfHeight = Math.hypot(this.rx * sin, this.ry * cos);
        return {
            left: this.center.x - halfWidth, right: this.center.x + halfWidth,
            top: this.center.y + halfHeight, bottom: this.center.y - halfHeight
        };
    }

    transform(transform: Transform) {
        this.center = transform.apply(this.center);
        this.angle = transform.applyToDirection(this.angle) % 180;
        this.rx *= transform.factor;
        this.ry *= transform.factor;
        this.changed();
    }

    assign(other: Rundfigur) {
        this.center = other.center;
        this.rx = other.rx;
        this.ry = other.ry;
        this.angle = other.angle;
        super.assign(other);
    }

    protected coversPoint(point: Point): boolean {
        const dx = point.x - this.center.x;
        const dy = point.y - this.center.y;
        const cos = cosDegrees(this.angle);
        const sin = sinDegrees(this.angle);
        const x = dx * cos + dy * sin;
        const y = dy * cos - dx * sin;
        if (this.rx == 0 || this.ry == 0) return false;

        const k = Math.hypot(x / this.rx, y / this.ry);     // 1: on the border
        if (this.isFilled && k <= 1) return true;
        // distance to the border along the ray from the center, corrected by the slope of the border (exact for circles)
        const gradient = Math.hypot(x / (this.rx * this.rx), y / (this.ry * this.ry));
        return gradient > 0 && this.isOnBorder(Math.abs(k * k - 1) * k / (gradient * (k + 1)));
    }

    protected paintShape(painter: Painter) {
        painter.ellipse(this.center, this.rx, this.ry, this.angle, this.shapeStyle);
    }

    // ----------------- attributes and methods of EOS --------------------------------------

    get mitteX(): number { return this.context.measure(this.center.x); }
    set mitteX(value: number) { this.mittelpunktSetzen(value, this.center.y); }

    get mitteY(): number { return this.context.measure(this.center.y); }
    set mitteY(value: number) { this.mittelpunktSetzen(this.center.x, value); }

    mittelpunktSetzen(x: number, y: number) {
        this.center = { x, y };
        this.changed();
    }
}

export class Ellipse extends Rundfigur {

    get radiusX(): number { return this.context.measure(this.rx); }
    set radiusX(value: number) { this.rx = Math.abs(value); this.changed(); }

    get radiusY(): number { return this.context.measure(this.ry); }
    set radiusY(value: number) { this.ry = Math.abs(value); this.changed(); }

    describe(): string {
        return `(mitteX: ${realToString(this.mitteX)}, mitteY: ${realToString(this.mitteY)}, radiusX: ${realToString(this.radiusX)}, radiusY: ${realToString(this.radiusY)})`;
    }
}

export class Kreis extends Rundfigur {

    get radius(): number { return this.context.measure(this.rx); }
    set radius(value: number) { this.rx = this.ry = Math.abs(value); this.changed(); }

    describe(): string {
        return `(mitteX: ${realToString(this.mitteX)}, mitteY: ${realToString(this.mitteY)}, radius: ${realToString(this.radius)})`;
    }
}
