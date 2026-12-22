import type { TypeVariable } from "../TypeVariable";
import type { JavaArrayType } from "../JavaArrayType";
import type { ParameterizedClassType, IJavaClass } from "../JavaClass";
import type { JavaEnum } from "../JavaEnum";
import type { ParameterizedInterfaceType, IJavaInterface } from "../JavaInterface";
import type { JavaType } from "../JavaType";
import type { NonPrimitiveType } from "../NonPrimitiveType";
import type { TypeArgument, WildcardType } from "../WildcardType";
import type { Substitution } from "./Substitution";

type ParameterizedType = ParameterizedClassType | ParameterizedInterfaceType;

/**
 * Relations between reference types: identity, subtyping (JLS §4.10), containment of type arguments (JLS §4.5.1)
 * and castability. Every rule about these relations exists exactly once, here.
 *
 * Conversions between primitive types, boxing and unboxing are in BinopCastCodeGenerator.conversion, which uses this
 * class for reference types.
 */
export class TypeRelations {

    /** class String (set by LibraryDeclarationParser): String[] <: Object[], although String[] is stored as string[] */
    static stringClass: NonPrimitiveType | undefined;

    /**
     * Structural type identity: List<String> is the same type as List<String>, even if the two are different objects
     * (types of unchanged modules survive compilations, see TypeFactory.clearCaches). Declarations, type variables and
     * primitive types are compared by identity.
     */
    static isSameType(a: JavaType | undefined, b: JavaType | undefined): boolean {
        if (a === b) return true;
        if (!a || !b) return false;
        if (a.kind != b.kind) return false;
        switch (a.kind) {
            case "parameterizedClass":
            case "parameterizedInterface": {
                let pa = <ParameterizedType>a;
                let pb = <ParameterizedType>b;
                return pa.genericDeclaration === pb.genericDeclaration
                    && pa.isRaw == pb.isRaw
                    && pa.typeArguments.length == pb.typeArguments.length
                    && pa.typeArguments.every((arg, i) => TypeRelations.isSameTypeArgument(arg, pb.typeArguments[i]))
                    && TypeRelations.isSameType(TypeRelations.parameterizedOuterTypeOf(pa), TypeRelations.parameterizedOuterTypeOf(pb));
            }
            case "array": {
                let aa = <JavaArrayType>a;
                let ab = <JavaArrayType>b;
                // String[] is stored as string[] (see ASTNodeFactory.buildArrayTypeNode), so they are the same
                return aa.dimension == ab.dimension && (TypeRelations.isSameType(aa.elementType, ab.elementType)
                    || TypeRelations.isString(aa.elementType) && TypeRelations.isString(ab.elementType));
            }
            default:
                return false;
        }
    }

    static isSameTypeArgument(a: TypeArgument | undefined, b: TypeArgument | undefined): boolean {
        if (a === b) return true;
        if (!a || !b) return false;
        if (a.kind == "wildcard" || b.kind == "wildcard") {
            if (a.kind != b.kind) return false;
            let wa = <WildcardType>a;
            let wb = <WildcardType>b;
            return wa.boundKind == wb.boundKind && TypeRelations.isSameType(wa.bound, wb.bound);
        }
        return TypeRelations.isSameType(<NonPrimitiveType>a, <NonPrimitiveType>b);
    }

    /**
     * Is s a subtype of t (JLS §4.10, reference types only)? E.g. ArrayList<Integer> <: List<Integer>,
     * ArrayList<Integer> <: Collection<? extends Number>, Integer[] <: Number[], every reference type <: Object.
     * Raw types (e.g. List without type arguments) are compatible with all parameterizations of their class, as
     * before (no "unchecked" warnings).
     */
    static isSubtype(s: JavaType, t: JavaType): boolean {
        if (TypeRelations.isSameType(s, t)) return true;
        if (s.kind == "null") return !t.isPrimitive;
        if (s.isPrimitive || t.isPrimitive) return false;

        // pseudo types: the static type of Math in Math.sin(x), This, packages
        if (!TypeRelations.isReferenceType(s) || !TypeRelations.isReferenceType(t)) return false;

        if (TypeRelations.isObject(t)) return true;

        switch (t.kind) {
            case "typeVariable":
                // T <: T is handled above, S <: T only if S is a type variable whose bound is (a subtype of) T: <U extends T>
                return s.kind == "typeVariable" && (<TypeVariable>s).bounds.some(b => TypeRelations.isSubtype(b, t));
            case "array":
                return s.kind == "array" && TypeRelations.isArraySubtype(<JavaArrayType>s, <JavaArrayType>t);
        }

        if (s.kind == "typeVariable") return (<TypeVariable>s).bounds.some(b => TypeRelations.isSubtype(b, t));
        if (s.kind == "array") return false;            // arrays are only subtypes of Object (handled above)

        // class, interface, enum, parameterized type
        let sup = TypeRelations.asSuper(<NonPrimitiveType>s, TypeRelations.declarationOf(<NonPrimitiveType>t));
        if (!sup) return false;
        if (!TypeRelations.isParameterized(t) || !TypeRelations.isParameterized(sup)) return true;
        let supArguments = (<ParameterizedType>sup).typeArguments;
        if (!(<ParameterizedType>t).typeArguments.every((ta, i) => TypeRelations.contains(ta, supArguments[i]))) return false;

        // Outer<String>.Inner is no subtype of Outer<Integer>.Inner. (Inner without outer type arguments fits to both.)
        let tOuter = TypeRelations.parameterizedOuterTypeOf(<ParameterizedType>t);
        let supOuter = TypeRelations.parameterizedOuterTypeOf(<ParameterizedType>sup);
        return !tOuter || !supOuter || TypeRelations.isSubtype(supOuter, tOuter);
    }

    /**
     * Outer<String> for Outer<String>.Inner, see ParameterizedClassType.parameterizedOuterType
     */
    static parameterizedOuterTypeOf(t: ParameterizedType): ParameterizedClassType | undefined {
        return t.kind == "parameterizedClass" ? (<ParameterizedClassType>t).parameterizedOuterType : undefined;
    }

    private static isArraySubtype(s: JavaArrayType, t: JavaArrayType): boolean {
        if (s.dimension == t.dimension) {
            let sElement = s.elementType;
            // String[] <: Object[]: String[] is stored as string[] (see ASTNodeFactory.buildArrayTypeNode); such a
            // conversion gives a view of the array (see BinopCastCodeGenerator.stringArrayConversion)
            if (TypeRelations.isString(sElement) && !t.elementType.isPrimitive && TypeRelations.stringClass) sElement = TypeRelations.stringClass;
            if (sElement.isPrimitive || t.elementType.isPrimitive) return TypeRelations.isSameType(s, t);
            return TypeRelations.isSubtype(sElement, t.elementType);      // Integer[] <: Number[]
        }
        // e.g. int[][] <: Object[] (int[] is an Object)
        return s.dimension > t.dimension && TypeRelations.isObject(t.elementType);
    }

    /**
     * Does type argument t contain type argument s (JLS §4.5.1)? E.g. ? extends Number contains Integer and
     * ? extends Integer, ? super Integer contains Number, String contains only String.
     */
    static contains(t: TypeArgument, s: TypeArgument): boolean {
        if (t.kind != "wildcard") return s.kind != "wildcard" && TypeRelations.isSameType(<NonPrimitiveType>s, <NonPrimitiveType>t);

        let wildcard = <WildcardType>t;
        switch (wildcard.boundKind) {
            case "unbounded":
                return true;
            case "extends": {
                let upper = TypeRelations.upperOf(s);
                if (!upper) return TypeRelations.isObject(wildcard.bound!);        // ? and ? super X only fit into ? extends Object
                return TypeRelations.isSubtype(upper, wildcard.bound!);
            }
            case "super": {
                let lower = s.kind == "wildcard" ? (<WildcardType>s).lowerBound() : <NonPrimitiveType>s;
                if (!lower) return false;
                return TypeRelations.isSubtype(wildcard.bound!, lower);
            }
        }
    }

    /**
     * Is an explicit cast from s to t possible (JLS §5.5, simplified)? Up- and downcasts are, e.g. (ArrayList<String>) list.
     */
    static isCastable(s: JavaType, t: JavaType): boolean {
        return TypeRelations.isSubtype(s, t) || TypeRelations.isSubtype(t, s);
    }

    /**
     * Does type argument arg fit to the bounds of type parameter tv? s: type arguments of the parameterized type,
     * e.g. T := String for Box<String> with class Box<T extends Comparable<T>>: String <: Comparable<String>
     */
    static satisfiesBounds(arg: JavaType, tv: TypeVariable, s: Substitution): boolean {
        return tv.bounds.every(bound => TypeRelations.isSubtype(arg, s.applyRead(bound)));
    }

    /**
     * Least upper bound, simplified: the first of the types which is a supertype of all others, else the most specific
     * common superclass, else the first common interface, else Object.
     */
    static lub(types: NonPrimitiveType[], objectType: NonPrimitiveType): NonPrimitiveType {
        let isSupertypeOfAll = (candidate: NonPrimitiveType) => types.every(t => TypeRelations.isSubtype(t, candidate));

        let candidate = types.find(isSupertypeOfAll);
        if (candidate) return candidate;

        let first = types[0];
        if (first.kind == "class" || first.kind == "parameterizedClass") {
            let superclass = (<IJavaClass>first).getExtends();
            while (superclass) {
                if (!TypeRelations.isObject(superclass) && isSupertypeOfAll(superclass)) return superclass;
                superclass = superclass.getExtends();
            }
        }
        // the most specific common interface, e.g. List<String> (not Collection<String>) for ArrayList<String> and LinkedList<String>
        let commonInterfaces = TypeRelations.allSupertypes(first)
            .filter(st => (st.kind == "interface" || st.kind == "parameterizedInterface") && isSupertypeOfAll(st));
        let mostSpecific = commonInterfaces.find(st => !commonInterfaces.some(other => other !== st
            && !TypeRelations.isSameType(other, st) && TypeRelations.isSubtype(other, st)));
        if (mostSpecific) return mostSpecific;

        return objectType;
    }

    /**
     * Upper bound of a type argument: ? extends X gives X, ? and ? super X give undefined, other types themselves
     */
    static upperOf(arg: TypeArgument | undefined): NonPrimitiveType | undefined {
        if (!arg) return undefined;
        if (arg.kind != "wildcard") return <NonPrimitiveType>arg;
        let wildcard = <WildcardType>arg;
        return wildcard.boundKind == "extends" ? wildcard.bound : undefined;
    }

    /**
     * The supertype of s whose declaration is decl, expressed in the type arguments of s, e.g.
     * asSuper(ArrayList<Integer>, List) = List<Integer>, asSuper(IntList, List) = List<Integer> for
     * class IntList extends ArrayList<Integer>, asSuper(ArrayList<E>, Collection) = Collection<E>.
     * undefined if decl isn't a supertype of s.
     */
    static asSuper(s: NonPrimitiveType, decl: NonPrimitiveType): NonPrimitiveType | undefined {
        return TypeRelations.asSuperHelper(s, decl, 0);
    }

    private static asSuperHelper(s: NonPrimitiveType, decl: NonPrimitiveType, depth: number): NonPrimitiveType | undefined {
        if (TypeRelations.declarationOf(s) === decl) return s;
        if (depth > 50) return undefined;      // cyclic bounds
        for (let st of TypeRelations.directSupertypes(s)) {
            let found = TypeRelations.asSuperHelper(st, decl, depth + 1);
            if (found) return found;
        }
        return undefined;
    }

    /**
     * All supertypes of s (without s), each declaration once, nearest first
     */
    private static allSupertypes(s: NonPrimitiveType): NonPrimitiveType[] {
        let result: NonPrimitiveType[] = [];
        let declarations: Set<NonPrimitiveType> = new Set([TypeRelations.declarationOf(s)]);
        let queue = TypeRelations.directSupertypes(s);
        while (queue.length > 0) {
            let st = queue.shift()!;
            let decl = TypeRelations.declarationOf(st);
            if (declarations.has(decl)) continue;
            declarations.add(decl);
            result.push(st);
            queue.push(...TypeRelations.directSupertypes(st));
        }
        return result;
    }

    /**
     * Generic declaration of a parameterized type (List for List<String>), otherwise the type itself
     */
    static declarationOf(t: NonPrimitiveType): NonPrimitiveType {
        switch (t.kind) {
            case "parameterizedClass":
            case "parameterizedInterface":
                return (<ParameterizedType>t).genericDeclaration;
            default:
                return t;
        }
    }

    /**
     * Base class and implemented interfaces (substituted for parameterized types), for type variables their bounds
     */
    static directSupertypes(s: NonPrimitiveType): NonPrimitiveType[] {
        switch (s.kind) {
            case "class":
            case "parameterizedClass": {
                let klass = <IJavaClass>s;
                let ext = klass.getExtends();
                return ext ? [ext, ...klass.getImplements()] : klass.getImplements();
            }
            case "interface":
            case "parameterizedInterface":
                return (<IJavaInterface>s).getExtends();
            case "enum": {
                let e = <JavaEnum>s;
                return [e.getExtends(), ...e.getImplements()];
            }
            case "typeVariable":
                return (<TypeVariable>s).bounds;
            default:
                return [];
        }
    }

    /**
     * Parameterized type with type arguments, e.g. List<String>, but not the raw type List
     */
    static isParameterized(t: JavaType): boolean {
        return (t.kind == "parameterizedClass" || t.kind == "parameterizedInterface") && !(<ParameterizedType>t).isRaw;
    }

    static isObject(t: JavaType): boolean {
        return t.kind == "class" && t.identifier == "Object" && (<NonPrimitiveType>t).isLibraryType;
    }

    /**
     * Primitive type string or class String
     */
    private static isString(t: JavaType): boolean {
        return t.kind == "primitive" && t.identifier == "string" || t.kind == "class" && t.identifier == "String" && (<NonPrimitiveType>t).isLibraryType;
    }

    private static isReferenceType(t: JavaType): boolean {
        switch (t.kind) {
            case "class":
            case "interface":
            case "enum":
            case "parameterizedClass":
            case "parameterizedInterface":
            case "typeVariable":
            case "array":
            case "null":
                return true;
            default:
                return false;
        }
    }

}
