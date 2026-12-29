import { realToString } from "../EosMath";
import type { Painter } from "../graphics/Painter";
import { GefuellteFigur } from "./Figur";
import { boundsOf, cosDegrees, distanceToSegment, isInsideConvexPolygon, sinDegrees, type Bounds, type Point, type Transform } from "./Transform";

/**
 * Rectangle, may be rotated. breite and höhe are always the lengths of its sides; links, oben, rechts and unten are the
 * edges of the smallest unrotated rectangle around it.
 */
export class Rechteck extends GefuellteFigur {

    protected center: Point = { x: 0, y: 0 };
    protected width: number = 20;
    protected height: number = 20;
    /** direction of the horizontal sides: -90 < angle <= 90 (a rectangle looks the same when turned by 180 degrees) */
    protected angle: number = 0;

    protected get isRotated(): boolean {
        return this.angle != 0;
    }

    protected setAngle(degrees: number) {
        let angle = degrees % 180;
        if (angle > 90) angle -= 180;
        if (angle <= -90) angle += 180;
        this.angle = Math.abs(angle) < 1e-8 ? 0 : angle;
    }

    /** Point given relative to the center and the direction of the rectangle */
    #toWorld(x: number, y: number): Point {
        const cos = cosDegrees(this.angle);
        const sin = sinDegrees(this.angle);
        return { x: this.center.x + x * cos - y * sin, y: this.center.y + x * sin + y * cos };
    }

    protected get corners(): Point[] {
        const x = this.width / 2;
        const y = this.height / 2;
        return [this.#toWorld(-x, y), this.#toWorld(x, y), this.#toWorld(x, -y), this.#toWorld(-x, -y)];
    }

    getBounds(): Bounds {
        return boundsOf(this.corners);
    }

    protected getCenter(): Point {
        return this.center;
    }

    transform(transform: Transform) {
        this.center = transform.apply(this.center);
        this.setAngle(transform.applyToDirection(this.angle));
        this.width *= transform.factor;
        this.height *= transform.factor;
        this.changed();
    }

    protected setEdges(left: number, top: number, right: number, bottom: number) {
        this.width = Math.abs(right - left);
        this.height = Math.abs(top - bottom);
        this.center = { x: (left + right) / 2, y: (top + bottom) / 2 };
        this.angle = 0;
        this.changed();
    }

    /**
     * New lengths of the sides. The upper left corner stays where it is, if the rectangle is rotated: its center.
     */
    protected setSize(width: number, height: number) {
        if (this.isRotated) {
            this.width = Math.abs(width);
            this.height = Math.abs(height);
            this.changed();
        } else {
            const { left, top } = this.getBounds();
            this.setEdges(left, top, left + width, top - height);
        }
    }

    assign(other: Rechteck) {
        this.center = other.center;
        this.width = other.width;
        this.height = other.height;
        this.angle = other.angle;
        super.assign(other);
    }

    protected coversPoint(point: Point): boolean {
        const corners = this.corners;
        return this.isFilled && isInsideConvexPolygon(point, corners)
            || corners.some((corner, i) => this.isOnBorder(distanceToSegment(point, corner, corners[(i + 1) % 4])));
    }

    protected paintShape(painter: Painter) {
        painter.polygon(this.corners, this.shapeStyle);
    }

    // ----------------- attributes and methods of EOS --------------------------------------

    get breite(): number { return this.context.measure(this.width); }
    set breite(value: number) { this.setSize(value, this.height); }

    get hoehe(): number { return this.context.measure(this.height); }
    set hoehe(value: number) { this.setSize(this.width, value); }

    // An edge which is moved beyond the opposite one pushes it along. A rotated rectangle is moved as a whole.

    get links(): number { return super.links; }
    set links(value: number) {
        const b = this.getBounds();
        if (this.isRotated) super.links = value;
        else this.setEdges(value, b.top, value <= b.right ? b.right : value + this.width, b.bottom);
    }

    get rechts(): number { return super.rechts; }
    set rechts(value: number) {
        const b = this.getBounds();
        if (this.isRotated) super.rechts = value;
        else this.setEdges(value >= b.left ? b.left : value - this.width, b.top, value, b.bottom);
    }

    get oben(): number { return super.oben; }
    set oben(value: number) {
        const b = this.getBounds();
        if (this.isRotated) super.oben = value;
        else this.setEdges(b.left, value, b.right, value >= b.bottom ? b.bottom : value - this.height);
    }

    get unten(): number { return super.unten; }
    set unten(value: number) {
        const b = this.getBounds();
        if (this.isRotated) super.unten = value;
        else this.setEdges(b.left, value <= b.top ? b.top : value + this.height, b.right, value);
    }

    eckenSetzen(links: number, oben: number, rechts: number, unten: number) {
        this.setEdges(links, oben, rechts, unten);
    }

    rechtsUntenSetzen(rechts: number, unten: number) {
        const b = this.getBounds();
        if (this.isRotated) this.verschieben(rechts - b.right, unten - b.bottom);
        else this.setEdges(b.left, b.top, rechts, unten);
    }
}

export class Quadrat extends Rechteck {

    get seitenlaenge(): number { return this.breite; }
    set seitenlaenge(value: number) { this.setSize(Math.abs(value), Math.abs(value)); }

    describe(): string {
        return `(seitenlänge: ${realToString(this.seitenlaenge)}, links: ${realToString(this.links)}, oben: ${realToString(this.oben)})`;
    }
}
