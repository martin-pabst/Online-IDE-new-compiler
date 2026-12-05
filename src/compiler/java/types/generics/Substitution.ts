import type { GenericTypeParameter } from "../GenericTypeParameter";
import type { JavaArrayType } from "../JavaArrayType";
import type { GenericVariantOfJavaClass } from "../JavaClass";
import type { GenericVariantOfJavaInterface } from "../JavaInterface";
import type { JavaType } from "../JavaType";
import type { NonPrimitiveType } from "../NonPrimitiveType";
import { TypeFactory } from "./TypeFactory";

type ParameterizedType = GenericVariantOfJavaClass | GenericVariantOfJavaInterface;

/**
 * Replaces type variables by types, e.g. E by String in the member types of List<String>.
 * This is the only place where types are substituted.
 *
 * applyRead is for types at "read" positions (return types, field types, supertypes), applyWrite for types at
 * "write" positions (parameter types). Both behave the same as long as wildcards are type parameters (see
 * GenericTypeParameter.isWildcard).
 */
export class Substitution {

    static readonly EMPTY = new Substitution([], []);

    private map: Map<GenericTypeParameter, NonPrimitiveType> = new Map();

    constructor(variables: readonly GenericTypeParameter[], args: readonly (NonPrimitiveType | undefined)[]) {
        variables.forEach((v, i) => { if (args[i]) this.map.set(v, args[i]!); });
    }

    static fromMap(map: Map<GenericTypeParameter, NonPrimitiveType>): Substitution {
        let s = new Substitution([], []);
        map.forEach((type, variable) => s.map.set(variable, type));
        return s;
    }

    get(v: GenericTypeParameter): NonPrimitiveType | undefined {
        return this.map.get(v);
    }

    isEmpty(): boolean {
        return this.map.size == 0;
    }

    /** type at a "read" position: return type, field type, supertype */
    applyRead<T extends JavaType>(type: T): T | NonPrimitiveType {
        return <T>substitute(type, this);
    }

    /** type at a "write" position: parameter type */
    applyWrite<T extends JavaType>(type: T): T | NonPrimitiveType {
        return <T>substitute(type, this);
    }

}

function substitute(type: JavaType, s: Substitution): JavaType {
    if (s.isEmpty() || !type) return type;

    switch (type.kind) {
        case "typeVariable": {
            let tv = <GenericTypeParameter>type;
            if (tv.isWildcard) return substituteWildcard(tv, s);
            return s.get(tv) ?? type;
        }
        case "parameterizedClass":
        case "parameterizedInterface": {
            let p = <ParameterizedType>type;
            let args = p.typeArguments.map(a => <NonPrimitiveType>substitute(a, s));
            if (args.every((a, i) => a === p.typeArguments[i])) return type;
            return TypeFactory.parameterize(p.isGenericVariantOf, args);
        }
        case "array": {
            let a = <JavaArrayType>type;
            let element = substitute(a.elementType, s);
            return element === a.elementType ? type : TypeFactory.arrayOf(element, a.dimension);
        }
        default:
            return type;        // primitive types, non-generic classes/interfaces, enums, ...
    }
}

/**
 * ? extends T with T := Integer gives ? extends Integer
 */
function substituteWildcard(wildcard: GenericTypeParameter, s: Substitution): GenericTypeParameter {
    let upperBounds = wildcard.upperBounds.map(ub => <NonPrimitiveType>substitute(ub, s));
    let lowerBound = wildcard.lowerBound ? <NonPrimitiveType>substitute(wildcard.lowerBound, s) : undefined;

    if (upperBounds.every((ub, i) => ub === wildcard.upperBounds[i]) && lowerBound === wildcard.lowerBound) return wildcard;

    return wildcard.copyWithBounds(upperBounds, lowerBound);
}
