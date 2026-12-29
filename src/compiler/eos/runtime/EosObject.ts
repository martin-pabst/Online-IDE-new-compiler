import type { EosClassType } from "../types/EosTypes";
import type { Point } from "./figures/Transform";
import type { TextSize } from "./graphics/TextMeasurement";

/**
 * What objects need from the program run they belong to
 */
export interface EosContext {
    /** Something visible may have changed. */
    changed(): void;
    /**
     * Position or length as the program sees it: an attribute of type Integer or Real, depending on the settings. The
     * figures themselves always calculate with exact values.
     */
    measure(value: number): number;
    measureText(text: string, font: string, size: number): TextSize;
    /** Is a figure (turtles don't count) drawn at this position? */
    isCovered(point: Point): boolean;
}

/**
 * Object of an EOS program. The generated code accesses attributes as javascript properties, whose names are those of
 * the attributes without umlauts (see EosClassTable.ts).
 */
export abstract class EosObject {

    /** set by EosClassTable */
    static type: EosClassType;

    constructor(readonly context: EosContext) {
    }

    /** Used by the debugger, too */
    getType(): EosClassType {
        return (<typeof EosObject>this.constructor).type;
    }

    /**
     * Assignment in EOS (a := b): the object takes over the state of the other one, both stay independent.
     */
    abstract assign(other: EosObject): void;

    /** Short description for the debugger, the console and ausgabe(...) */
    abstract describe(): string;

    _debugOutput(): string {
        return this.describe();
    }

    toString(): string {
        return this.getType().identifier + " " + this.describe();
    }
}
