import type { EosClassType, MeasureTypeName } from "../types/EosTypes";
import { eosRound, withoutRoundingErrors } from "./EosMath";
import type { EosContext, EosObject } from "./EosObject";
import { Fenster } from "./figures/Fenster";
import { Figur } from "./figures/Figur";
import type { Point } from "./figures/Transform";
import { measureText, type TextSize } from "./graphics/TextMeasurement";

/**
 * Everything a program draws. It doesn't know how the figures get onto the screen, so programs also run without one
 * (tests).
 */
export class EosScene implements EosContext {

    /** Programs which don't declare a window have one nevertheless: it shows all figures. */
    showsAllFigures: boolean = true;

    /** undefined: nothing to see so far */
    window?: Fenster;

    constructor(private onChange: () => void, private getMeasureType: () => MeasureTypeName) {
    }

    createObject(type: EosClassType): EosObject {
        const object = new type.runtimeClass!(this);
        if (object instanceof Fenster) {
            this.window = object;
            this.changed();
        } else if (object instanceof Figur && this.showsAllFigures) {
            this.window ??= new Fenster(this);
            this.window.zeichne(object);
        }
        return object;
    }

    changed() {
        if (this.window) this.onChange();
    }

    measure(value: number): number {
        return this.getMeasureType() == "Integer" ? eosRound(value) : withoutRoundingErrors(value);
    }

    measureText(text: string, font: string, size: number): TextSize {
        return measureText(text, font, size);
    }

    isCovered(point: Point): boolean {
        return !!this.window?.isCovered(point);
    }
}
