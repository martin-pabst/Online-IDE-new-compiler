import type { TypeVariable } from "../TypeVariable";
import type { JavaArrayType } from "../JavaArrayType";
import type { IJavaClass, JavaClass, ParameterizedClassType } from "../JavaClass";
import type { IJavaInterface, JavaInterface } from "../JavaInterface";
import type { JavaType } from "../JavaType";
import type { NonPrimitiveType } from "../NonPrimitiveType";
import { type TypeArgument, type WildcardBoundKind, WildcardType } from "../WildcardType";

/**
 * Constructors of the type classes. They register themselves when their modules are loaded (see the end of
 * JavaClass.ts, JavaInterface.ts and JavaArrayType.ts). Therefore this module, Substitution and TypeRelations only
 * import types, and every type class may use them without import cycles.
 */
type TypeConstructors = {
    parameterizedClass: (decl: JavaClass, args: readonly TypeArgument[], isRaw: boolean, outer?: ParameterizedClassType) => IJavaClass,
    parameterizedInterface: (decl: JavaInterface, args: readonly TypeArgument[], isRaw: boolean) => IJavaInterface,
    array: (element: JavaType, dimension: number) => JavaArrayType
}

/**
 * The only place where parameterized types (List<String>) and array types (int[][]) are created. Each of them
 * exists only once as long as the caches aren't cleared, so === is the normal case when comparing types.
 * Correctness doesn't depend on it, though: TypeRelations.isSameType compares structurally.
 */
export class TypeFactory {

    static readonly constructors: Partial<TypeConstructors> = {};

    /**
     * Type of parameters which only accept null, e.g. of add(E e) for List<? extends Number> (see Substitution).
     * Registered by NullType.
     */
    static nullType: JavaType;

    /**
     * Class Object, registered by JavaLibraryModuleManager. Only needed if a type parameter has no bound yet.
     */
    static objectType: NonPrimitiveType;

    /**
     * declaration -> (type ids of the type arguments -> parameterized type)
     */
    private static instantiations: WeakMap<JavaClass | JavaInterface, Map<string, IJavaClass | IJavaInterface>> = new WeakMap();

    /**
     * element type -> (dimension -> array type)
     */
    private static arrayTypes: WeakMap<JavaType, Map<number, JavaArrayType>> = new WeakMap();

    /**
     * bound -> (kind of bound -> wildcard)
     */
    private static wildcards: WeakMap<NonPrimitiveType, Map<WildcardBoundKind, WildcardType>> = new WeakMap();
    private static readonly unboundedWildcard = new WildcardType("unbounded");

    /**
     * Library declarations and the types of unchanged modules survive compilations. Their caches would keep
     * parameterized types with outdated type arguments (e.g. List<MyClass> with MyClass of an earlier compilation).
     * So the JavaCompiler clears the caches before each compilation.
     */
    static clearCaches() {
        TypeFactory.instantiations = new WeakMap();
        TypeFactory.arrayTypes = new WeakMap();
        TypeFactory.wildcards = new WeakMap();
    }

    /**
     * decl with the given type arguments, e.g. List<String>. Declarations without type parameters are returned unchanged
     * (unless outer is given).
     * @param outer type of the enclosing object of a non-static inner class of a generic class, e.g. Outer<String> for
     *          Outer<String>.Inner (see ParameterizedClassType.parameterizedOuterType)
     */
    static parameterize(decl: JavaClass, args: readonly TypeArgument[], isRaw?: boolean, outer?: ParameterizedClassType): IJavaClass;
    static parameterize(decl: JavaInterface, args: readonly TypeArgument[], isRaw?: boolean): IJavaInterface;
    static parameterize(decl: JavaClass | JavaInterface, args: readonly TypeArgument[], isRaw?: boolean, outer?: ParameterizedClassType): IJavaClass | IJavaInterface;
    static parameterize(decl: JavaClass | JavaInterface, args: readonly TypeArgument[], isRaw: boolean = false, outer?: ParameterizedClassType): IJavaClass | IJavaInterface {
        if (decl.kind != "class") outer = undefined;
        if (decl.genericTypeParameters.length == 0 && !outer) return decl;

        let cache = TypeFactory.instantiations.get(decl);
        if (!cache) {
            cache = new Map();
            TypeFactory.instantiations.set(decl, cache);
        }

        let key = (outer ? outer.typeId + "." : "") + (isRaw ? "raw:" : "") + args.map(a => a?.typeId).join(",");
        let type = cache.get(key);
        if (!type) {
            type = decl.kind == "class" ? TypeFactory.constructors.parameterizedClass!(<JavaClass>decl, args, isRaw, outer)
                : TypeFactory.constructors.parameterizedInterface!(<JavaInterface>decl, args, isRaw);
            cache.set(key, type);
        }
        return type;
    }

    /**
     * Type of the enclosing object of a non-static inner class of a generic class, as seen inside the inner class:
     * Outer<T> for class Inner inside class Outer<T> (the members of Inner may use T). Inside Outer, Inner stands for
     * Outer<T>.Inner. undefined if decl is no such inner class.
     */
    static implicitOuterType(decl: JavaClass): ParameterizedClassType | undefined {
        if (decl.isStatic) return undefined;
        let outer = decl.outerType;
        // a local class inside a static method has the static type of its class as outer type (kind "static")
        if (outer?.kind != "class") return undefined;
        let outerDecl = <JavaClass>outer;
        let outerOfOuter = TypeFactory.implicitOuterType(outerDecl);
        if (outerDecl.genericTypeParameters.length == 0 && !outerOfOuter) return undefined;
        return <ParameterizedClassType>TypeFactory.parameterize(outerDecl, outerDecl.genericTypeParameters, false, outerOfOuter);
    }

    /**
     * Raw type, e.g. Box without type arguments: every type parameter is replaced by its erasure, so
     * List ≙ List<Object> and Group ≙ Group<Shape> for class Group<T extends Shape>.
     */
    static raw(decl: JavaClass | JavaInterface, objectType: NonPrimitiveType = TypeFactory.objectType): IJavaClass | IJavaInterface {
        if (decl.genericTypeParameters.length == 0) return decl;
        return TypeFactory.parameterize(decl, decl.genericTypeParameters.map(tv => TypeFactory.erasure(tv, objectType)), true);
    }

    /**
     * Raw type of the class or interface of type, e.g. List for List<String>; other types unchanged
     */
    static rawOf(type: NonPrimitiveType): NonPrimitiveType {
        switch (type.kind) {
            case "parameterizedClass":
            case "parameterizedInterface":
                return TypeFactory.raw((<any>type).genericDeclaration);
            default:
                return type;
        }
    }

    /**
     * Erasure of a type variable: its first bound (for <U extends T>: the erasure of T). Type variables get Object as
     * bound if they have no bound of class type, so objectType is only needed while bounds are resolved.
     */
    static erasure(tv: TypeVariable, objectType: NonPrimitiveType): NonPrimitiveType {
        let bound: NonPrimitiveType | undefined = tv.bounds[0];
        for (let depth = 0; bound?.kind == "typeVariable" && depth < 10; depth++) {
            bound = (<TypeVariable>bound).bounds[0];
        }
        if (!bound || bound.kind == "typeVariable") return objectType;
        return bound;
    }

    /**
     * ?, ? extends bound or ? super bound
     */
    static wildcard(kind: WildcardBoundKind, bound?: NonPrimitiveType): WildcardType {
        if (kind == "unbounded" || !bound) return TypeFactory.unboundedWildcard;

        let cache = TypeFactory.wildcards.get(bound);
        if (!cache) {
            cache = new Map();
            TypeFactory.wildcards.set(bound, cache);
        }

        let wildcard = cache.get(kind);
        if (!wildcard) {
            wildcard = new WildcardType(kind, bound);
            cache.set(kind, wildcard);
        }
        return wildcard;
    }

    /**
     * outerKind applied to a wildcard: ? extends (? extends X) = ? extends X, ? super (? super X) = ? super X,
     * everything else is ?. Needed when a type variable in the bound of a wildcard is replaced by a wildcard.
     */
    static flattenWildcard(outerKind: WildcardBoundKind, inner: WildcardType): WildcardType {
        if (outerKind == inner.boundKind) return inner;
        return TypeFactory.unboundedWildcard;
    }

    /**
     * Array type with the given element type, e.g. arrayOf(int, 2) = int[][]. If element is an array type itself,
     * the dimensions are added: arrayOf(int[], 1) = int[][].
     */
    static arrayOf(element: JavaType, dimension: number): JavaArrayType {
        if (element.kind == "array") {
            dimension += (<JavaArrayType>element).dimension;
            element = (<JavaArrayType>element).elementType;
        }

        let cache = TypeFactory.arrayTypes.get(element);
        if (!cache) {
            cache = new Map();
            TypeFactory.arrayTypes.set(element, cache);
        }

        let type = cache.get(dimension);
        if (!type) {
            type = TypeFactory.constructors.array!(element, dimension);
            cache.set(dimension, type);
        }
        return type;
    }

}
