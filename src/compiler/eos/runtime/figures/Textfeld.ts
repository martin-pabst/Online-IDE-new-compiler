import type { EosContext } from "../EosObject";
import { eosRound } from "../EosMath";
import type { Painter, TextLine } from "../graphics/Painter";
import { Farbe } from "./Farbe";
import { Rechteck } from "./Rechteck";
import { HorizontalAlignment, VerticalAlignment } from "./Styles";
import type { Point, Transform } from "./Transform";

export class Textfeld extends Rechteck {

    #lines: string[] = [];
    #fitsText: boolean = true;
    #horizontal: number = HorizontalAlignment.center;
    #vertical: number = VerticalAlignment.center;
    #font: string = "Arial";
    #fontSize: number = 12;
    #textColor: Farbe;
    #transparent: boolean = false;

    constructor(context: EosContext) {
        super(context);
        this.#textColor = new Farbe(context, 0, 0, 0, () => this.changed());
    }

    /** gap: between lines and between text and border */
    #measure(): { widths: number[], lineHeight: number, gap: number } {
        const sizes = this.#lines.map(line => this.context.measureText(line, this.#font, this.#fontSize));
        const lineHeight = Math.max(0, ...sizes.map(size => size.height));
        return { widths: sizes.map(size => size.width), lineHeight, gap: Math.round(lineHeight / 4) };
    }

    #fitText() {
        if (this.#fitsText && this.#lines.length > 0) {
            const { widths, lineHeight, gap } = this.#measure();
            const n = this.#lines.length;
            this.setSize(Math.max(...widths) + 2 * gap, n * lineHeight + (n + 1) * gap);
        }
        this.changed();
    }

    transform(transform: Transform) {
        super.transform(transform);
        this.#fontSize *= transform.factor;
    }

    assign(other: Textfeld) {
        this.#lines = [...other.#lines];
        this.#fitsText = other.#fitsText;
        this.#horizontal = other.#horizontal;
        this.#vertical = other.#vertical;
        this.#font = other.#font;
        this.#fontSize = other.#fontSize;
        this.#transparent = other.#transparent;
        this.#textColor.assign(other.#textColor);
        super.assign(other);
    }

    protected coversPoint(point: Point): boolean {
        return !this.#transparent && super.coversPoint(point);
    }

    protected paintShape(painter: Painter) {
        if (!this.#transparent) super.paintShape(painter);
        if (this.#lines.length > 0) painter.text(this.#layOut(), this.center, this.angle, this.#textColor, this.#font, this.#fontSize);
    }

    /** Positions relative to the center of the text field */
    #layOut(): TextLine[] {
        const { widths, lineHeight, gap } = this.#measure();
        const n = this.#lines.length;
        const textHeight = n * lineHeight + (n - 1) * gap;
        const top = this.#vertical == VerticalAlignment.top ? this.height / 2 - gap
            : this.#vertical == VerticalAlignment.bottom ? -this.height / 2 + gap + textHeight
                : textHeight / 2;
        return this.#lines.map((text, i) => {
            const x = this.#horizontal == HorizontalAlignment.left ? -this.width / 2 + gap
                : this.#horizontal == HorizontalAlignment.right ? this.width / 2 - gap - widths[i]
                    : -widths[i] / 2;
            return { text, position: { x, y: top - i * (lineHeight + gap) - lineHeight / 2 } };
        });
    }

    describe(): string {
        return this.#lines.map(line => `'${line}'`).join(", ");
    }

    // ----------------- attributes and methods of EOS --------------------------------------

    zeileHinzufuegen(text: string) {
        this.#lines.push(text);
        this.#fitText();
    }

    zeilenLoeschen() {
        this.#lines = [];
        this.changed();
    }

    get groesseAutomatischAnpassen(): boolean { return this.#fitsText; }
    set groesseAutomatischAnpassen(value: boolean) { this.#fitsText = value; this.#fitText(); }

    get ausrichtungHorizontal(): number { return this.#horizontal; }
    set ausrichtungHorizontal(value: number) { this.#horizontal = value; this.changed(); }

    get ausrichtungVertikal(): number { return this.#vertical; }
    set ausrichtungVertikal(value: number) { this.#vertical = value; this.changed(); }

    get schriftart(): string { return this.#font; }
    set schriftart(value: string) { this.#font = value; this.#fitText(); }

    get schriftgroesse(): number { return eosRound(this.#fontSize); }
    set schriftgroesse(value: number) { this.#fontSize = Math.max(1, value); this.#fitText(); }

    get schriftfarbe(): Farbe { return this.#textColor; }
    set schriftfarbe(value: Farbe) { this.#textColor.assign(value); }

    get durchsichtig(): boolean { return this.#transparent; }
    set durchsichtig(value: boolean) { this.#transparent = value; this.changed(); }
}
