/**
 * Code of a step in the form the linker (see Code.ts) and the StepFuser need.
 *
 * The code generator doesn't know whether its code ends up in a step of its own or in a fused step, where local variables
 * are javascript variables. Therefore it emits markers for the places which look different there. Markers are enclosed in
 * control characters, so they can't be mistaken for other code: in string literals control characters are escaped.
 */

const BEGIN = "\u0003";
const END = "\u0004";

const ANY_MARKER = /\u0003(\d+|step|readsFields)\u0004/g;

/** field of this or of an object which encloses it, e.g. this.$f_x, this.__outerClass.$f_x */
const FIELD_OF_THIS = /\u00030\u0004((?:\.__outerClass)*)\.(_*\$f_[\p{L}\p{N}_$]+)/gu;

const ANY_FIELD = /\.(_*\$f_[\p{L}\p{N}_$]+)/gu;

// What is around a variable which is assigned: assignment, compound assignment, ++ or --. The variable may be in
// parentheses. (Groups: the operator)
const PREFIX_OPERATOR = "(?:(\\+\\+|--)[\\s(]*)?";
const ASSIGNMENT = "(?:[\\s)]*(=(?![=>])|\\+\\+|--|(?:\\*\\*|<<|>>>?|&&|\\|\\||\\?\\?|[-+*/%&|^])=))?";

/** (++this.x doesn't change this.) */
const STACK_ELEMENT_WITH_OPERATORS = new RegExp(PREFIX_OPERATOR + "\u0003(\\d+)\u0004(?=(\\.|\\[|\\?\\.)?)" + ASSIGNMENT, "g");
const FIELD_OF_THIS_WITH_OPERATORS = new RegExp(PREFIX_OPERATOR + FIELD_OF_THIS.source + ASSIGNMENT, "gu");

/** path: empty or leads from this to an enclosing object (.__outerClass) */
export type FieldOfThis = {
    path: string, name: string, isWritten: boolean,
    /** The code accesses a field with this name of another object, too, which may be the same object. */
    isAccessedElsewhere: boolean
};

export class Marker {

    /** Element of the frame's part of the stack. 0 is this, parameters and local variables follow. */
    static stackElement(index: number): string {
        return BEGIN + index + END;
    }

    /** The step the code belongs to. (In the function of a fine step it is this.) */
    static readonly step = BEGIN + "step" + END;

    /** The code reads fields of any object without naming them, e.g. because it converts an object to json. */
    static readonly readsFields = BEGIN + "readsFields" + END;

    /**
     * Turns code with markers into javascript code.
     * @param stackElement javascript code for an element of the frame's part of the stack
     * @param step javascript code for the step
     */
    static replace(code: string, stackElement: (index: number) => string, step: string): string {
        if (!code.includes(BEGIN)) return code;
        return code.replace(ANY_MARKER, (_, marker: string) => {
            switch (marker) {
                case "step": return step;
                case "readsFields": return "";
                default: return stackElement(Number.parseInt(marker));
            }
        });
    }

    /**
     * Elements of the frame's part of the stack which the code uses
     * @returns key: index, value: may the code assign it? (There's no other way to change it.)
     */
    static findStackElements(code: string): Map<number, boolean> {
        const elements: Map<number, boolean> = new Map();
        for (const [_, prefixOperator, index, accessToMember, assignment] of code.matchAll(STACK_ELEMENT_WITH_OPERATORS)) {
            const key = Number.parseInt(index);
            const isWritten = !accessToMember && (!!prefixOperator || !!assignment);
            elements.set(key, !!elements.get(key) || isWritten);
        }
        return elements;
    }

    /** Fields of this and of the objects enclosing it which the code uses */
    static findFieldsOfThis(code: string): FieldOfThis[] {
        const fields: Map<string, FieldOfThis> = new Map();
        for (const [_, prefixOperator, path, name, assignment] of code.matchAll(FIELD_OF_THIS_WITH_OPERATORS)) {
            const field = fields.get(path + "." + name);
            const isWritten = !!prefixOperator || !!assignment;
            if (field) {
                field.isWritten ||= isWritten;
            } else {
                fields.set(path + "." + name, { path, name, isWritten, isAccessedElsewhere: false });
            }
        }
        if (fields.size == 0) return [];

        const otherNames = new Set([...code.replace(FIELD_OF_THIS, "").matchAll(ANY_FIELD)].map(match => match[1]));
        const result = [...fields.values()];
        for (const field of result) {
            field.isAccessedElsewhere = otherNames.has(field.name)
                || result.some(other => other !== field && other.name == field.name);
        }
        return result;
    }

    /** Replaces fields of this. The path is empty or leads to an enclosing object (.__outerClass). */
    static replaceFieldsOfThis(code: string, field: (path: string, name: string) => string): string {
        return code.includes(BEGIN) ? code.replace(FIELD_OF_THIS, (_, path: string, name: string) => field(path, name)) : code;
    }

}

/** The step returns the index of the next step. */
export type JumpPart = {
    readonly kind: "jump",
    /** index of the step */
    readonly to: number,
    /** function call which returns the index of the next step: usually to, but e.g. a finally block may come before */
    readonly via?: string
};

/** The step leaves the method. */
export type LeavePart = {
    readonly kind: "return" | "throw",
    /** javascript expression, "" if there's no return value */
    readonly value: string,
    /** return statement inside of a try statement, a synchronized block, ... (see Thread.leaveByReturn) */
    readonly leavesHandlers?: boolean
};

/** Piece of a step: javascript code with markers (a jump may be inside of its curly braces) or something which ends the step */
export type StepPart = string | JumpPart | LeavePart;
