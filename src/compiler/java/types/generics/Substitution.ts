import type { TypeVariable } from "../TypeVariable";
import type { JavaArrayType } from "../JavaArrayType";
import type { JavaClass, ParameterizedClassType } from "../JavaClass";
import type { ParameterizedInterfaceType } from "../JavaInterface";
import type { JavaType } from "../JavaType";
import type { NonPrimitiveType } from "../NonPrimitiveType";
import type { TypeArgument, WildcardType } from "../WildcardType";
import { TypeFactory } from "./TypeFactory";

type ParameterizedType = ParameterizedClassType | ParameterizedInterfaceType;

/**
 * Type at a "read" position (return type, field type, supertype) or at a "write" position (parameter type)
 */
type Position = "read" | "write";

/**
 * Replaces type variables by type arguments, e.g. E by String in the member types of List<String>.
 * This is the only place where types are substituted.
 *
 * "Poor man's capture conversion": Java's capture conversion invents fresh type variables for wildcards. Here a type
 * variable which is replaced by a wildcard at the top level of a member type gets
 *
 *     receiver                 read (E get(), field type)        write (add(E e))
 *     List<? extends Number>   Number                            null type, so only null may be passed
 *     List<? super Integer>    bound of E (Object)               Integer
 *     List<?>                  bound of E (Object)               null type
 *
 * Inside type arguments wildcards stay wildcards: List<E> subList() of List<? extends Number> gives
 * List<? extends Number>. So no expression ever has a wildcard type.
 */
export class Substitution {

    static readonly EMPTY = new Substitution([], []);

    private map: Map<TypeVariable, TypeArgument> = new Map();

    constructor(variables: readonly TypeVariable[], args: readonly (TypeArgument | undefined)[]) {
        variables.forEach((v, i) => { if (args[i]) this.map.set(v, args[i]!); });
    }

    static fromMap(map: Map<TypeVariable, TypeArgument>): Substitution {
        let s = new Substitution([], []);
        map.forEach((type, variable) => s.map.set(variable, type));
        return s;
    }

    /**
     * This substitution plus the replacements of other (other wins), e.g. T := String of Outer<String> plus U := Integer
     * for Outer<String>.Inner<Integer>
     */
    extendedBy(other: Substitution): Substitution {
        if (other.isEmpty()) return this;
        let s = Substitution.fromMap(this.map);
        other.map.forEach((type, variable) => s.map.set(variable, type));
        return s;
    }

    get(v: TypeVariable): TypeArgument | undefined {
        return this.map.get(v);
    }

    isEmpty(): boolean {
        return this.map.size == 0;
    }

    /** type at a "read" position: return type, field type, supertype */
    applyRead<T extends JavaType>(type: T): T | NonPrimitiveType {
        return <T>substitute(type, this, "read", 0);
    }

    /** type at a "write" position: parameter type */
    applyWrite<T extends JavaType>(type: T): T | NonPrimitiveType {
        return <T>substitute(type, this, "write", 0);
    }

    /** type argument, e.g. List<E> in Map<String, List<E>>: wildcards stay wildcards */
    applyToTypeArgument(arg: TypeArgument): TypeArgument {
        return substituteArgument(arg, this);
    }

}

function substitute(type: JavaType, s: Substitution, position: Position, depth: number): JavaType {
    if (s.isEmpty() || !type) return type;

    switch (type.kind) {
        case "typeVariable": {
            let tv = <TypeVariable>type;
            let arg = s.get(tv);
            if (arg === undefined) return type;
            if (arg.kind != "wildcard") return <NonPrimitiveType>arg;

            // wildcard at the top level, e.g. return type E of get() in List<? extends Number>
            let wildcard = <WildcardType>arg;
            if (position == "write") return wildcard.lowerBound() ?? TypeFactory.nullType;

            if (wildcard.boundKind == "extends") return wildcard.bound!;
            // ? and ? super X: bound of the type parameter. It may contain type parameters itself, e.g. Comparable<T>
            // for T extends Comparable<T> (then T stays a wildcard inside: Comparable<?>)
            let bound = tv.bounds[0];
            if (!bound) return type;
            return depth < 5 ? substitute(bound, s, "read", depth + 1) : bound;
        }
        case "class":
        case "parameterizedClass":
        case "parameterizedInterface":
            return <JavaType>substituteArgument(<NonPrimitiveType>type, s);
        case "array": {
            // the element type gets the rule of the position, e.g. E[] toArray() of List<? extends Number> gives Number[]
            let a = <JavaArrayType>type;
            let element = substitute(a.elementType, s, position, depth);
            if (element === TypeFactory.nullType) return element;
            return element === a.elementType ? type : TypeFactory.arrayOf(element, a.dimension);
        }
        default:
            return type;        // primitive types, non-generic classes/interfaces, enums, ...
    }
}

/**
 * Inside a type argument a wildcard may stay a wildcard: List<E> with E := ? extends Number gives List<? extends Number>
 */
function substituteArgument(arg: TypeArgument, s: Substitution): TypeArgument {
    if (s.isEmpty()) return arg;

    switch (arg.kind) {
        case "wildcard": {
            let wildcard = <WildcardType>arg;
            if (!wildcard.bound) return wildcard;
            let bound = substituteArgument(wildcard.bound, s);
            if (bound.kind == "wildcard") return TypeFactory.flattenWildcard(wildcard.boundKind, <WildcardType>bound);   // ? extends (? extends X) = ? extends X
            return bound === wildcard.bound ? wildcard : TypeFactory.wildcard(wildcard.boundKind, <NonPrimitiveType>bound);
        }
        case "typeVariable":
            return s.get(<TypeVariable>arg) ?? arg;
        case "class": {
            // non-static inner class of a generic class: Inner inside Outer<T> stands for Outer<T>.Inner, so with
            // T := String it becomes Outer<String>.Inner
            let decl = <JavaClass>arg;
            let outer = TypeFactory.implicitOuterType(decl);
            if (!outer) return arg;
            let newOuter = substituteArgument(outer, s);
            if (newOuter === outer) return arg;
            return TypeFactory.parameterize(decl, decl.genericTypeParameters, false, <ParameterizedClassType>newOuter);
        }
        case "parameterizedClass":
        case "parameterizedInterface": {
            let p = <ParameterizedType>arg;
            if (p.isRaw) return arg;
            let args = p.typeArguments.map(a => substituteArgument(a, s));
            // Outer<T>.Inner<U>: the type arguments of the outer class are substituted, too
            let explicitOuter = p.kind == "parameterizedClass" ? (<ParameterizedClassType>p).parameterizedOuterType : undefined;
            let outer = p.kind == "parameterizedClass" ? explicitOuter ?? TypeFactory.implicitOuterType(p.genericDeclaration) : undefined;
            let newOuter = outer ? <ParameterizedClassType>substituteArgument(outer, s) : undefined;
            if (args.every((a, i) => a === p.typeArguments[i]) && newOuter === outer) return arg;
            return TypeFactory.parameterize(p.genericDeclaration, args, false, newOuter === outer ? explicitOuter : newOuter);
        }
        case "array":
            // List<E[]> with E := ? extends Number: wildcards can't be array elements, List<Number[]>
            return <NonPrimitiveType>substitute(<JavaArrayType><unknown>arg, s, "read", 0);
        default:
            return arg;
    }
}
