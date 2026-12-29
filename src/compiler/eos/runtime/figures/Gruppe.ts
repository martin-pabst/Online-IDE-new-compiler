import { eosRound } from "../EosMath";
import { EosRuntimeException } from "../EosRuntimeException";
import { EosRuntimeMessages } from "../../language/EosRuntimeMessages";
import type { Painter } from "../graphics/Painter";
import { Figur, GefuellteFigur } from "./Figur";
import { PivotTracker } from "./PivotTracker";
import { boundsOf, type Bounds, type Point, type Transform } from "./Transform";
import { Turtle } from "./Turtle";

/**
 * Colors, line and fill styles which are set for a group apply to all its members.
 */
export class Gruppe extends GefuellteFigur {

    #members: Figur[] = [];
    #pivot = new PivotTracker();

    getBounds(): Bounds {
        if (this.#members.length == 0) return { left: -10, top: 10, right: 10, bottom: -10 };
        const all = this.#members.map(member => member.getBounds());
        return boundsOf(all.flatMap(b => [{ x: b.left, y: b.top }, { x: b.right, y: b.bottom }]));
    }

    protected getCenter(): Point {
        return this.#pivot.get(this.getBounds());
    }

    transform(transform: Transform) {
        this.#pivot.beforeTransform(this.getBounds(), transform);
        this.#members.forEach(member => member.transform(transform));
        this.#pivot.afterTransform(this.getBounds());
        this.changed();
    }

    protected styleChanged(attribute: string) {
        for (const member of this.#members) {
            if (attribute in member) (<any>member)[attribute] = (<any>this)[attribute];
        }
        super.styleChanged(attribute);
    }

    assign(other: Gruppe) {
        const members = other.#members.map(member => member.clone());
        this.#members = [];     // the attributes of the group mustn't change its members
        super.assign(other);
        this.#members = members;
        this.#pivot = other.#pivot.clone();
        this.changed();
    }

    contains(figure: Figur): boolean {
        return this.#members.some(member => member === figure || member instanceof Gruppe && member.contains(figure));
    }

    /** Turtles are drawn after all other figures. */
    get turtles(): Turtle[] {
        if (!this.sichtbar) return [];
        return this.#members.flatMap(member => member instanceof Turtle ? [member] : member instanceof Gruppe ? member.turtles : []);
    }

    protected coversPoint(point: Point): boolean {
        return this.#members.some(member => member.covers(point));
    }

    protected paintShape(painter: Painter) {
        for (const member of this.#members) {
            if (!(member instanceof Turtle)) member.paint(painter);
        }
    }

    describe(): string {
        return `(${this.#members.map(member => member.getType().identifier).join(", ")})`;
    }

    // ----------------- attributes and methods of EOS --------------------------------------

    get breite(): number {
        const bounds = this.getBounds();
        return eosRound(bounds.right - bounds.left);
    }
    set breite(value: number) {
        const bounds = this.getBounds();
        if (bounds.right > bounds.left) this.strecken(Math.abs(value) / (bounds.right - bounds.left));
    }

    get hoehe(): number {
        const bounds = this.getBounds();
        return eosRound(bounds.top - bounds.bottom);
    }
    set hoehe(value: number) {
        const bounds = this.getBounds();
        if (bounds.top > bounds.bottom) this.strecken(Math.abs(value) / (bounds.top - bounds.bottom));
    }

    rechtsUntenSetzen(rechts: number, unten: number) {
        const bounds = this.getBounds();
        this.verschieben(rechts - bounds.right, unten - bounds.bottom);
    }

    kopiere(figur: Figur) {
        const copy = figur.clone();
        if (copy instanceof Turtle) copy.turtleSichtbar = false;
        this.#add(copy);
    }

    schlucke(figur: Figur) {
        if (figur === this || figur instanceof Gruppe && figur.contains(this)) {
            throw new EosRuntimeException(EosRuntimeMessages.GroupContainsItself());
        }
        if (!this.#members.includes(figur)) this.#add(figur);
    }

    #add(figure: Figur) {
        this.#members.push(figure);
        this.changed();
    }
}
