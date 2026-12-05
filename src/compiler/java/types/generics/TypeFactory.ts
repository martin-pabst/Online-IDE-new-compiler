import type { GenericTypeParameter } from "../GenericTypeParameter";
import type { JavaArrayType } from "../JavaArrayType";
import type { IJavaClass, JavaClass } from "../JavaClass";
import type { IJavaInterface, JavaInterface } from "../JavaInterface";
import type { JavaType } from "../JavaType";
import type { NonPrimitiveType } from "../NonPrimitiveType";

/**
 * Constructors of the type classes. They register themselves when their modules are loaded (see the end of
 * JavaClass.ts, JavaInterface.ts and JavaArrayType.ts). Therefore this module, Substitution and TypeRelations only
 * import types, and every type class may use them without import cycles.
 */
type TypeConstructors = {
    parameterizedClass: (decl: JavaClass, args: readonly NonPrimitiveType[]) => IJavaClass,
    parameterizedInterface: (decl: JavaInterface, args: readonly NonPrimitiveType[]) => IJavaInterface,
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
     * declaration -> (type ids of the type arguments -> parameterized type)
     */
    private static instantiations: WeakMap<JavaClass | JavaInterface, Map<string, IJavaClass | IJavaInterface>> = new WeakMap();

    /**
     * element type -> (dimension -> array type)
     */
    private static arrayTypes: WeakMap<JavaType, Map<number, JavaArrayType>> = new WeakMap();

    /**
     * Library declarations and the types of unchanged modules survive compilations. Their caches would keep
     * parameterized types with outdated type arguments (e.g. List<MyClass> with MyClass of an earlier compilation).
     * So the JavaCompiler clears the caches before each compilation.
     */
    static clearCaches() {
        TypeFactory.instantiations = new WeakMap();
        TypeFactory.arrayTypes = new WeakMap();
    }

    /**
     * decl with the given type arguments, e.g. List<String>. Declarations without type parameters are returned unchanged.
     */
    static parameterize(decl: JavaClass, args: readonly NonPrimitiveType[]): IJavaClass;
    static parameterize(decl: JavaInterface, args: readonly NonPrimitiveType[]): IJavaInterface;
    static parameterize(decl: JavaClass | JavaInterface, args: readonly NonPrimitiveType[]): IJavaClass | IJavaInterface;
    static parameterize(decl: JavaClass | JavaInterface, args: readonly NonPrimitiveType[]): IJavaClass | IJavaInterface {
        if (decl.genericTypeParameters.length == 0) return decl;

        let cache = TypeFactory.instantiations.get(decl);
        if (!cache) {
            cache = new Map();
            TypeFactory.instantiations.set(decl, cache);
        }

        let key = args.map(a => a?.typeId).join(",");
        let type = cache.get(key);
        if (!type) {
            type = decl.kind == "class" ? TypeFactory.constructors.parameterizedClass!(<JavaClass>decl, args)
                : TypeFactory.constructors.parameterizedInterface!(<JavaInterface>decl, args);
            cache.set(key, type);
        }
        return type;
    }

    /**
     * Raw type, e.g. Box without type arguments: every type parameter is replaced by its erasure, so
     * List ≙ List<Object> and Group ≙ Group<Shape> for class Group<T extends Shape>.
     */
    static raw(decl: JavaClass | JavaInterface, objectType: NonPrimitiveType): IJavaClass | IJavaInterface {
        if (decl.genericTypeParameters.length == 0) return decl;
        return TypeFactory.parameterize(decl, decl.genericTypeParameters.map(tv => TypeFactory.erasure(tv, objectType)));
    }

    /**
     * Erasure of a type variable: its first bound (for <U extends T>: the erasure of T), otherwise Object
     */
    static erasure(tv: GenericTypeParameter, objectType: NonPrimitiveType): NonPrimitiveType {
        let bound: NonPrimitiveType | undefined = tv.upperBounds[0];
        for (let depth = 0; bound?.kind == "typeVariable" && depth < 10; depth++) {
            bound = (<GenericTypeParameter>bound).upperBounds[0];
        }
        if (!bound || bound.kind == "typeVariable") return objectType;
        return bound;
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
