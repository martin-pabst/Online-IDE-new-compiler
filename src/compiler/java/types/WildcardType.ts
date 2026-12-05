import type { GenericTypeParameter } from "./GenericTypeParameter";
import { JavaType } from "./JavaType";
import type { NonPrimitiveType } from "./NonPrimitiveType";

export type WildcardBoundKind = "unbounded" | "extends" | "super";

/**
 * Wildcard ?, ? extends X or ? super X. Only allowed as a type argument, e.g. List<? extends Number>. It is never the
 * type of a variable, parameter or expression: members of List<? extends Number> get the types described in
 * Substitution ("poor man's capture conversion"). Therefore WildcardType deliberately isn't a JavaType.
 *
 * Only TypeFactory.wildcard creates wildcards.
 */
export class WildcardType {

    readonly kind = "wildcard";

    readonly typeId: number = JavaType.nextTypeId++;

    constructor(readonly boundKind: WildcardBoundKind, readonly bound?: NonPrimitiveType) { }

    /**
     * ? extends X: X; ? and ? super X: the bound of the type parameter declared, e.g. Shape for Box<?> with
     * class Box<T extends Shape>. The bound may contain type parameters of the declaration (T extends Comparable<T>).
     */
    upperBound(declared: GenericTypeParameter): NonPrimitiveType | undefined {
        return this.boundKind == "extends" ? this.bound : declared.bounds[0];
    }

    /**
     * ? super X: X, otherwise undefined
     */
    lowerBound(): NonPrimitiveType | undefined {
        return this.boundKind == "super" ? this.bound : undefined;
    }

    toString(): string {
        switch (this.boundKind) {
            case "unbounded": return "?";
            case "extends": return "? extends " + this.bound!.toString();
            case "super": return "? super " + this.bound!.toString();
        }
    }

    getDeclaration(): string {
        return this.toString();
    }

}

/**
 * Type argument of a parameterized type: a type or a wildcard
 */
export type TypeArgument = NonPrimitiveType | WildcardType;
