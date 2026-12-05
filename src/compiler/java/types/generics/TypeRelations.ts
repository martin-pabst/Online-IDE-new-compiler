import type { GenericTypeParameter } from "../GenericTypeParameter";
import type { JavaArrayType } from "../JavaArrayType";
import type { GenericVariantOfJavaClass, IJavaClass } from "../JavaClass";
import type { JavaEnum } from "../JavaEnum";
import type { GenericVariantOfJavaInterface, IJavaInterface } from "../JavaInterface";
import type { JavaType } from "../JavaType";
import type { NonPrimitiveType } from "../NonPrimitiveType";
import type { TypeArgument, WildcardType } from "../WildcardType";

type ParameterizedType = GenericVariantOfJavaClass | GenericVariantOfJavaInterface;

/**
 * Relations between types.
 */
export class TypeRelations {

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
                return pa.isGenericVariantOf === pb.isGenericVariantOf
                    && pa.typeArguments.length == pb.typeArguments.length
                    && pa.typeArguments.every((arg, i) => TypeRelations.isSameTypeArgument(arg, pb.typeArguments[i]));
            }
            case "array": {
                let aa = <JavaArrayType>a;
                let ab = <JavaArrayType>b;
                return aa.dimension == ab.dimension && TypeRelations.isSameType(aa.elementType, ab.elementType);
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
     * JLS §4.5.1: does wildcard t contain type argument s? E.g. ? extends Number contains Integer and ? extends Integer,
     * ? super Integer contains Number.
     * isSubtype: until TypeRelations.isSubtype exists, the subtype relation of the type classes (canImplicitlyCastTo)
     */
    static contains(t: WildcardType, s: TypeArgument, isSubtype: (a: NonPrimitiveType, b: NonPrimitiveType) => boolean): boolean {
        switch (t.boundKind) {
            case "unbounded":
                return true;
            case "extends": {
                let upper = s.kind == "wildcard" ? (<WildcardType>s).boundKind == "extends" ? (<WildcardType>s).bound : undefined : <NonPrimitiveType>s;
                if (!upper) return t.bound!.identifier == "Object";       // ? and ? super X only fit into ? extends Object
                return isSubtype(upper, t.bound!);
            }
            case "super": {
                let lower = s.kind == "wildcard" ? (<WildcardType>s).lowerBound() : <NonPrimitiveType>s;
                if (!lower) return false;
                // generic method <T> m(Comparator<? super T> c) called with Comparator<String>: infer T = String
                let tv = <GenericTypeParameter>t.bound!;
                if (tv.kind == "typeVariable" && tv.catches) {
                    tv.catches.push(lower);
                    return true;
                }
                return isSubtype(t.bound!, lower);
            }
        }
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
     * Generic declaration of a parameterized type (List for List<String>), otherwise the type itself
     */
    static declarationOf(t: NonPrimitiveType): NonPrimitiveType {
        switch (t.kind) {
            case "parameterizedClass":
            case "parameterizedInterface":
                return (<ParameterizedType>t).isGenericVariantOf;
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
                return (<GenericTypeParameter>s).bounds;
            default:
                return [];
        }
    }

}
