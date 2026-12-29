import { EosObject, type EosContext } from "../EosObject";
import { realToString } from "../EosMath";
import type { Painter, ShapeStyle } from "../graphics/Painter";
import { Farbe } from "./Farbe";
import { FillStyle, LineStyle } from "./Styles";
import { centerOf, Transform, type Bounds, type Point } from "./Transform";

/**
 * Base class of everything which can be drawn. Positions and lengths are exact (double); the attributes
 * show them as EosContext.measure says.
 */
export abstract class Figur extends EosObject {

    #sichtbar: boolean = true;
    #randstaerke: number = 1;
    #randart: number = LineStyle.solid;
    #randfarbe: Farbe;

    constructor(context: EosContext) {
        super(context);
        this.#randfarbe = new Farbe(context, 0, 0, 0, () => this.styleChanged("randfarbe"));
    }

    // ----------------- to be implemented by each class of figures -------------------------

    /** Moves, turns, stretches or mirrors the figure. */
    abstract transform(transform: Transform): void;

    /** Smallest rectangle around the figure (without line width) */
    abstract getBounds(): Bounds;

    /** Is there something drawn at point? */
    protected abstract coversPoint(point: Point): boolean;

    protected abstract paintShape(painter: Painter): void;

    // ----------------- common to all figures ----------------------------------------------

    /** Called after each change */
    protected changed() {
        this.context.changed();
    }

    /** An attribute which only influences the appearance has changed. */
    protected styleChanged(attribute: string) {
        this.changed();
    }

    covers(point: Point): boolean {
        return this.sichtbar && this.coversPoint(point);
    }

    paint(painter: Painter) {
        if (this.#sichtbar) this.paintShape(painter);
    }

    /** drehen and strecken use this point. */
    protected getCenter(): Point {
        return centerOf(this.getBounds());
    }

    protected get lineStyle(): Pick<ShapeStyle, "lineColor" | "lineStyle" | "lineWidth"> {
        return { lineColor: this.#randfarbe, lineStyle: this.#randart, lineWidth: this.#randstaerke };
    }

    /** Is a point with this distance to the border on the border? */
    protected isOnBorder(distance: number): boolean {
        return this.#randart != LineStyle.invisible && this.#randstaerke > 0 && distance <= Math.max(0.5, this.#randstaerke / 2);
    }

    clone(): this {
        const copy = new (<any>this.constructor)(this.context);
        copy.assign(this);
        return copy;
    }

    assign(other: Figur) {
        this.#sichtbar = other.#sichtbar;
        this.#randstaerke = other.#randstaerke;
        this.#randart = other.#randart;
        this.#randfarbe.assign(other.#randfarbe);
        this.changed();
    }

    describe(): string {
        return `(links: ${realToString(this.links)}, oben: ${realToString(this.oben)}, rechts: ${realToString(this.rechts)}, unten: ${realToString(this.unten)})`;
    }

    // ----------------- attributes ---------------------------------------------------------

    get sichtbar(): boolean { return this.#sichtbar; }
    set sichtbar(value: boolean) { this.#sichtbar = value; this.styleChanged("sichtbar"); }

    get randstaerke(): number { return this.#randstaerke; }
    set randstaerke(value: number) { this.#randstaerke = Math.max(0, value); this.styleChanged("randstaerke"); }

    get randart(): number { return this.#randart; }
    set randart(value: number) { this.#randart = value; this.styleChanged("randart"); }

    get randfarbe(): Farbe { return this.#randfarbe; }
    set randfarbe(value: Farbe) { this.#randfarbe.assign(value); }

    // Moving an edge moves the whole figure. (Unrotated rectangles behave differently.)

    get links(): number { return this.context.measure(this.getBounds().left); }
    set links(value: number) { this.verschieben(value - this.getBounds().left, 0); }

    get rechts(): number { return this.context.measure(this.getBounds().right); }
    set rechts(value: number) { this.verschieben(value - this.getBounds().right, 0); }

    get oben(): number { return this.context.measure(this.getBounds().top); }
    set oben(value: number) { this.verschieben(0, value - this.getBounds().top); }

    get unten(): number { return this.context.measure(this.getBounds().bottom); }
    set unten(value: number) { this.verschieben(0, value - this.getBounds().bottom); }

    // ----------------- methods ------------------------------------------------------------

    verschieben(dx: number, dy: number) {
        this.transform(Transform.translation(dx, dy));
    }

    verschiebenNach(links: number, oben: number) {
        const bounds = this.getBounds();
        this.verschieben(links - bounds.left, oben - bounds.top);
    }

    linksObenSetzen(links: number, oben: number) {
        this.verschiebenNach(links, oben);
    }

    drehen(winkel: number) {
        this.transform(Transform.rotation(this.getCenter(), winkel));
    }

    drehenUm(x: number, y: number, winkel: number) {
        this.transform(Transform.rotation({ x, y }, winkel));
    }

    strecken(faktor: number) {
        this.#scale(this.getCenter(), faktor);
    }

    streckenAn(x: number, y: number, faktor: number) {
        this.#scale({ x, y }, faktor);
    }

    #scale(center: Point, factor: number) {
        // A figure without extent could never be made larger again.
        if (Math.abs(factor) > 0.00001) this.transform(Transform.scaling(center, factor));
    }

    spiegleX() {
        this.transform(Transform.mirrorX(centerOf(this.getBounds()).x));
    }

    spiegleY() {
        this.transform(Transform.mirrorY(centerOf(this.getBounds()).y));
    }
}

/**
 * Figure with an interior
 */
export abstract class GefuellteFigur extends Figur {

    #fuellfarbe: Farbe;
    #fuellart: number = FillStyle.solid;

    constructor(context: EosContext) {
        super(context);
        this.#fuellfarbe = new Farbe(context, 255, 255, 255, () => this.styleChanged("fuellfarbe"));
    }

    get fuellfarbe(): Farbe { return this.#fuellfarbe; }
    set fuellfarbe(value: Farbe) { this.#fuellfarbe.assign(value); }

    get fuellart(): number { return this.#fuellart; }
    set fuellart(value: number) { this.#fuellart = value; this.styleChanged("fuellart"); }

    protected get shapeStyle(): ShapeStyle {
        return { ...this.lineStyle, fillColor: this.#fuellfarbe, fillStyle: this.#fuellart };
    }

    protected get isFilled(): boolean {
        return this.#fuellart != FillStyle.transparent;
    }

    assign(other: GefuellteFigur) {
        super.assign(other);
        this.#fuellart = other.#fuellart;
        this.#fuellfarbe.assign(other.#fuellfarbe);
    }
}
