import { SystemException } from "../../common/interpreter/SystemException";
import { Thread } from "../../common/interpreter/Thread";
import type { Throwable } from "../../common/interpreter/ThrowableType";
import { EosRuntimeMessages } from "../language/EosRuntimeMessages";
import type { EosReference } from "../checker/EosSymbols";
import { findType } from "../types/EosClassTable";
import type { EosClassType, EosTypeKind } from "../types/EosTypes";
import { requestInput } from "./EosInput";
import { eosRound, realToString } from "./EosMath";
import type { EosObject } from "./EosObject";
import { EosRuntime } from "./EosRuntime";
import { EosRuntimeException } from "./EosRuntimeException";
import { Farbe } from "./figures/Farbe";
import { cosDegrees, RADIANS_PER_DEGREE, sinDegrees } from "./figures/Transform";

/** var parameter which stands for an attribute or a global variable */
class FieldReference implements EosReference {

    constructor(private object: any, private field: string, private defaultValue: any) {
    }

    get v(): any { return this.object[this.field] ?? this.defaultValue; }
    set v(value: any) { this.object[this.field] = value; }
}

/** var parameter which stands for a variable on the stack (only for calls in the console while the program is paused) */
class StackReference implements EosReference {

    constructor(private stack: any[], private index: number) {
    }

    get v(): any { return this.stack[this.index]; }
    set v(value: any) { this.stack[this.index] = value; }
}

/**
 * Offers what the generated code needs in addition to Thread (names: see EosCodeGenerator).
 */
export class EosThread extends Thread {

    get #runtime(): EosRuntime {
        return EosRuntime.of(this.scheduler.interpreter);
    }

    // ----------------- objects, references ------------------------------------------------

    createObject(className: string): EosObject {
        return this.#runtime.createObject(<EosClassType>findType(className));
    }

    /** constant */
    color(red: number, green: number, blue: number): Farbe {
        return new Farbe(this.#runtime.scene, red, green, blue);
    }

    /** A method uses a global variable before the program has reached its declaration. */
    notDeclaredYet(name: string): never {
        throw new EosRuntimeException(EosRuntimeMessages.ObjectNotDeclaredYet(name));
    }

    fieldReference(object: any, field: string, defaultValue: any): EosReference {
        return new FieldReference(object, field, defaultValue);
    }

    stackReference(index: number): EosReference {
        return new StackReference(this.s, index);
    }

    // ----------------- calculations -------------------------------------------------------

    #toInteger(result: number): number {
        if (result > 2147483647 || result < -2147483648) throw new EosRuntimeException(EosRuntimeMessages.IntegerOverflow());
        return result;
    }

    add(a: number, b: number): number {
        return this.#toInteger(a + b);
    }

    subtract(a: number, b: number): number {
        return this.#toInteger(a - b);
    }

    multiply(a: number, b: number): number {
        return this.#toInteger(a * b) + 0;      // no -0
    }

    /** Integer / Integer */
    divideIntegers(a: number, b: number): number {
        if (b == 0) throw new EosRuntimeException(EosRuntimeMessages.DivisionByZero());
        return this.#toInteger(Math.trunc(a / b)) + 0;
    }

    divide(a: number, b: number): number {
        if (b == 0) throw new EosRuntimeException(EosRuntimeMessages.DivisionByZero());
        return a / b;
    }

    // ----------------- functions ----------------------------------------------------------

    sin(degrees: number): number { return sinDegrees(degrees); }

    cos(degrees: number): number { return cosDegrees(degrees); }

    tan(degrees: number): number { return this.divide(sinDegrees(degrees), cosDegrees(degrees)); }

    arctan(value: number): number { return Math.round(Math.atan(value) / RADIANS_PER_DEGREE * 1e13) / 1e13; }

    #realToInteger(value: number, integer: number): number {
        if (!(Math.abs(integer) <= 2147483647)) throw new EosRuntimeException(EosRuntimeMessages.NumberTooLargeForInteger(realToString(value)));
        return integer;
    }

    round(value: number): number { return this.#realToInteger(value, eosRound(value)); }

    trunc(value: number): number { return this.#realToInteger(value, Math.trunc(value) + 0); }

    zufall(from: number, to: number): number {
        if (from > to) throw new EosRuntimeException(EosRuntimeMessages.RandomRange(from, to));
        return from + Math.floor(Math.random() * (to - from + 1));
    }

    // ----------------- texts, input -------------------------------------------------------

    /** Text of any value */
    text(value: any): string {
        switch (typeof value) {
            case "string": return value;
            case "number": return realToString(value);
            case "boolean": return value ? "wahr" : "falsch";
            default: return String(value);
        }
    }

    /** Blocks the thread until the user has entered a value, which is then on the stack. */
    eingabe(question: string | undefined, kind: EosTypeKind) {
        requestInput(this, question || EosRuntimeMessages.EnterValue(), kind);
    }

    protected createStackOverflowException(): Throwable {
        return new EosRuntimeException(EosRuntimeMessages.StackOverflow());
    }
}
