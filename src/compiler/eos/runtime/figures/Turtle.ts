import type { EosContext } from "../EosObject";
import { realToString } from "../EosMath";
import type { Painter } from "../graphics/Painter";
import type { Farbe } from "./Farbe";
import { Figur } from "./Figur";
import { PivotTracker } from "./PivotTracker";
import { boundsOf, cosDegrees, sinDegrees, type Bounds, type Point, type Transform } from "./Transform";

export type TrailSegment = { from: Point, to: Point, color: string, lineStyle: number, lineWidth: number };

export class Turtle extends Figur {

    #position: Point = { x: 0, y: 0 };
    /** 0: to the right, counterclockwise; 0 <= direction < 360 */
    #direction: number = 0;
    #penIsDown: boolean = true;
    #cursorVisible: boolean = true;
    #pivot = new PivotTracker();

    #segments: TrailSegment[] = [];
    /** Changes whenever segments change in another way than by appending new ones (see EosCanvasPainter) */
    trailVersion: number = 0;

    constructor(context: EosContext) {
        super(context);
        this.randstaerke = 3;
    }

    get trail(): readonly TrailSegment[] {
        return this.#segments;
    }

    #bounds?: Bounds;

    getBounds(): Bounds {
        if (this.#segments.length == 0) {
            const { x, y } = this.#position;
            return { left: x - 10, right: x + 10, top: y + 10, bottom: y - 10 };
        }
        // (not with Math.min(...): there may be more segments than a function may have parameters)
        return this.#bounds ??= this.#segments.reduce((b, s) => Turtle.#extend(b, s), boundsOf([this.#segments[0].from]));
    }

    static #extend(b: Bounds, s: TrailSegment): Bounds {
        return {
            left: Math.min(b.left, s.from.x, s.to.x), right: Math.max(b.right, s.from.x, s.to.x),
            top: Math.max(b.top, s.from.y, s.to.y), bottom: Math.min(b.bottom, s.from.y, s.to.y)
        };
    }

    protected getCenter(): Point {
        return this.#pivot.get(this.getBounds());
    }

    transform(transform: Transform) {
        this.#pivot.beforeTransform(this.getBounds(), transform);
        this.#segments = this.#segments.map(s => ({ ...s, from: transform.apply(s.from), to: transform.apply(s.to) }));
        this.#bounds = undefined;
        this.#position = transform.apply(this.#position);
        this.kurs = transform.applyToDirection(this.#direction);
        this.trailVersion++;
        this.#pivot.afterTransform(this.getBounds());
        this.changed();
    }

    assign(other: Turtle) {
        this.#position = other.#position;
        this.#direction = other.#direction;
        this.#penIsDown = other.#penIsDown;
        this.#cursorVisible = other.#cursorVisible;
        this.#segments = [...other.#segments];
        this.#bounds = other.#bounds;
        this.#pivot = other.#pivot.clone();
        this.trailVersion++;
        super.assign(other);
    }

    /** aufPunkt and vorPunkt don't see turtles. */
    protected coversPoint(): boolean {
        return false;
    }

    protected paintShape(painter: Painter) {
        painter.turtleTrail(this);
        if (this.#cursorVisible) painter.turtle(this.#position, this.#direction);
    }

    describe(): string {
        return `(x: ${realToString(this.x)}, y: ${realToString(this.y)}, kurs: ${realToString(this.kurs)})`;
    }

    #moveTo(target: Point) {
        if (this.#penIsDown) {
            const segment: TrailSegment = {
                from: this.#position, to: target,
                color: this.randfarbe.css, lineStyle: this.randart, lineWidth: this.randstaerke
            };
            this.#segments.push(segment);
            if (this.#bounds) this.#bounds = Turtle.#extend(this.#bounds, segment);
        }
        this.#position = target;
        this.changed();
    }

    #pointAhead(distance: number): Point {
        return {
            x: this.#position.x + distance * cosDegrees(this.#direction),
            y: this.#position.y + distance * sinDegrees(this.#direction)
        };
    }

    // ----------------- attributes and methods of EOS --------------------------------------

    get farbe(): Farbe { return this.randfarbe; }
    set farbe(value: Farbe) { this.randfarbe = value; }

    get linienstaerke(): number { return this.randstaerke; }
    set linienstaerke(value: number) { this.randstaerke = value; }

    get turtleSichtbar(): boolean { return this.#cursorVisible; }
    set turtleSichtbar(value: boolean) { this.#cursorVisible = value; this.changed(); }

    get x(): number { return this.#position.x; }
    set x(value: number) { this.setzeXY(value, this.#position.y); }

    get y(): number { return this.#position.y; }
    set y(value: number) { this.setzeXY(this.#position.x, value); }

    get kurs(): number { return this.#direction; }
    set kurs(value: number) {
        const direction = value % 360;
        this.#direction = direction < 0 ? direction + 360 : direction + 0;
        this.changed();
    }

    vor(strecke: number) {
        this.#moveTo(this.#pointAhead(strecke));
    }

    zurueck(strecke: number) {
        this.#moveTo(this.#pointAhead(-strecke));
    }

    linksdrehen(winkel: number) {
        this.kurs = this.#direction + winkel;
    }

    rechtsdrehen(winkel: number) {
        this.kurs = this.#direction - winkel;
    }

    setzeXY(x: number, y: number) {
        this.#moveTo({ x, y });
    }

    stiftAuf() {
        this.#penIsDown = false;
    }

    stiftAb() {
        this.#penIsDown = true;
    }

    allesLoeschen() {
        this.#segments = [];
        this.#bounds = undefined;
        this.trailVersion++;
        this.changed();
    }

    aufPunkt(): boolean {
        return this.context.isCovered(this.#position);
    }

    vorPunkt(): boolean {
        return this.context.isCovered(this.#pointAhead(1));
    }
}
