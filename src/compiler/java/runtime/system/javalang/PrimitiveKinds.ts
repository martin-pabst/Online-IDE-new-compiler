import { doubleToString } from "../primitiveTypes/JavaNumberToString.ts";

/**
 * Description of a primitive type for the classes generated per type (OptionalInt, IntStream, ...)
 */
export type PrimitiveKind = {
    /** int, long, double */
    primitive: "int" | "long" | "double",
    /** Int, Long, Double */
    name: "Int" | "Long" | "Double",
    /** Integer, Long, Double */
    wrapper: string,
    /** value as java's String.valueOf prints it */
    toString: (value: number) => string,
}

export const intKind: PrimitiveKind = { primitive: "int", name: "Int", wrapper: "Integer", toString: (v) => "" + v };
export const longKind: PrimitiveKind = { primitive: "long", name: "Long", wrapper: "Long", toString: (v) => "" + v };
export const doubleKind: PrimitiveKind = { primitive: "double", name: "Double", wrapper: "Double", toString: (v) => doubleToString(v) };

/**
 * Replaces the placeholders of a declaration template: $p primitive type (int), $N name (Int), $W wrapper class
 * (Integer)
 */
export function fillTemplate(template: string, kind: PrimitiveKind): string {
    return template.replace(/\$p/g, kind.primitive).replace(/\$N/g, kind.name).replace(/\$W/g, kind.wrapper);
}
