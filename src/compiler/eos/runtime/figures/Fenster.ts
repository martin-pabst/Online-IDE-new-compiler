import { EosObject, type EosContext } from "../EosObject";
import { Farbe } from "./Farbe";
import type { Figur } from "./Figur";
import { Gruppe } from "./Gruppe";
import type { Point } from "./Transform";
import { Turtle } from "./Turtle";
import type { Painter } from "../graphics/Painter";

/**
 * The drawing window. There's only one, so its position has no meaning any more; links, oben and verschiebe only exist
 * for old programs.
 */
export class Fenster extends EosObject {

    #figures: Figur[] = [];

    #name: string = "";
    #breite: number = 448;
    #hoehe: number = 384;
    #strichabstand: number = 10;
    #hintergrundfarbe: Farbe;
    #gitterfarbe: Farbe;

    gridVisible: boolean = true;

    #links: number = 0;
    #oben: number = 0;

    constructor(context: EosContext) {
        super(context);
        this.#hintergrundfarbe = new Farbe(context, 0x80, 0x80, 0x80, () => context.changed());
        this.#gitterfarbe = new Farbe(context, 0xC0, 0xC0, 0xC0, () => context.changed());
        context.changed();
    }

    /** All attributes; the figures stay in the window they are drawn in. */
    assign(other: Fenster) {
        this.#name = other.#name;
        this.#breite = other.#breite;
        this.#hoehe = other.#hoehe;
        this.#strichabstand = other.#strichabstand;
        this.#hintergrundfarbe.assign(other.#hintergrundfarbe);
        this.#gitterfarbe.assign(other.#gitterfarbe);
        this.gridVisible = other.gridVisible;
        this.context.changed();
    }

    paintFigures(painter: Painter) {
        const turtles: Turtle[] = [];
        for (const figure of this.#figures) {
            if (figure instanceof Turtle) {
                turtles.push(figure);
            } else {
                figure.paint(painter);
                if (figure instanceof Gruppe) turtles.push(...figure.turtles);
            }
        }
        turtles.forEach(turtle => turtle.paint(painter));
    }

    isCovered(point: Point): boolean {
        return this.#figures.some(figure => figure.covers(point));
    }

    describe(): string {
        return `(name: '${this.#name}')`;
    }

    // ----------------- attributes and methods of EOS --------------------------------------

    zeichne(figur: Figur) {
        if (!this.#figures.includes(figur)) this.#figures.push(figur);
        this.context.changed();
    }

    gitterein() { this.gridVisible = true; this.context.changed(); }

    gitteraus() { this.gridVisible = false; this.context.changed(); }

    get strichabstand(): number { return this.#strichabstand; }
    set strichabstand(value: number) { this.#strichabstand = Math.max(1, value); this.context.changed(); }

    get name(): string { return this.#name; }
    set name(value: string) { this.#name = value; this.context.changed(); }

    get breite(): number { return this.#breite; }
    set breite(value: number) { this.#breite = Math.max(20, Math.min(4000, value)); this.context.changed(); }

    get hoehe(): number { return this.#hoehe; }
    set hoehe(value: number) { this.#hoehe = Math.max(20, Math.min(4000, value)); this.context.changed(); }

    get hintergrundfarbe(): Farbe { return this.#hintergrundfarbe; }
    set hintergrundfarbe(value: Farbe) { this.#hintergrundfarbe.assign(value); }

    get gitterfarbe(): Farbe { return this.#gitterfarbe; }
    set gitterfarbe(value: Farbe) { this.#gitterfarbe.assign(value); }

    get links(): number { return this.#links; }
    set links(value: number) { this.#links = value; }

    get oben(): number { return this.#oben; }
    set oben(value: number) { this.#oben = value; }

    verschiebe(dx: number, dy: number) {
        this.#links += dx;
        this.#oben -= dy;
    }
}
