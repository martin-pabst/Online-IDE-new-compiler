import { EosObject, type EosContext } from "../EosObject";

function toByte(value: number): number {
    return Math.max(0, Math.min(255, Math.round(value)));
}

export class Farbe extends EosObject {

    /** names of the predefined colors, key: css color; set by EosConstants */
    static names: Map<string, string> = new Map();

    #rot: number;
    #gruen: number;
    #blau: number;

    /**
     * @param onChange the color is an attribute of another object
     */
    constructor(context: EosContext, rot: number = 0, gruen: number = 0, blau: number = 0, private onChange?: () => void) {
        super(context);
        this.#rot = rot;
        this.#gruen = gruen;
        this.#blau = blau;
    }

    get rot(): number { return this.#rot; }
    set rot(value: number) { this.setzeRGB(value, this.#gruen, this.#blau); }

    get gruen(): number { return this.#gruen; }
    set gruen(value: number) { this.setzeRGB(this.#rot, value, this.#blau); }

    get blau(): number { return this.#blau; }
    set blau(value: number) { this.setzeRGB(this.#rot, this.#gruen, value); }

    setzeRGB(rot: number, gruen: number, blau: number) {
        this.#rot = toByte(rot);
        this.#gruen = toByte(gruen);
        this.#blau = toByte(blau);
        this.onChange?.();
    }

    assign(other: Farbe) {
        this.setzeRGB(other.#rot, other.#gruen, other.#blau);
    }

    equals(other: Farbe): boolean {
        return this.css == other.css;
    }

    get css(): string {
        return `rgb(${this.#rot}, ${this.#gruen}, ${this.#blau})`;
    }

    describe(): string {
        return Farbe.names.get(this.css) ?? `(${this.#rot}, ${this.#gruen}, ${this.#blau})`;
    }
}
