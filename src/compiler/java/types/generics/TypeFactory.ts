import { GenericTypeParameter } from "../GenericTypeParameter";
import { IJavaClass, JavaClass } from "../JavaClass";
import { IJavaInterface, JavaInterface } from "../JavaInterface";
import { NonPrimitiveType } from "../NonPrimitiveType";

export class TypeFactory {

    /**
     * Raw type, e.g. Box without type arguments: every type parameter is replaced by its erasure, so
     * List ≙ List<Object> and Group ≙ Group<Shape> for class Group<T extends Shape>.
     */
    static raw(decl: JavaClass | JavaInterface, objectType: NonPrimitiveType): IJavaClass | IJavaInterface {
        if (decl.genericTypeParameters.length == 0) return decl;
        let typeMap: Map<GenericTypeParameter, NonPrimitiveType> = new Map();
        for (let tv of decl.genericTypeParameters) {
            typeMap.set(tv, TypeFactory.erasure(tv, objectType));
        }
        return decl.getCopyWithConcreteType(typeMap);
    }

    /**
     * Erasure of a type variable: its first bound (for <U extends T>: the erasure of T), otherwise Object
     */
    static erasure(tv: GenericTypeParameter, objectType: NonPrimitiveType): NonPrimitiveType {
        let bound: NonPrimitiveType | undefined = tv.upperBounds[0];
        for (let depth = 0; bound instanceof GenericTypeParameter && depth < 10; depth++) {
            bound = bound.upperBounds[0];
        }
        if (!bound || bound instanceof GenericTypeParameter) return objectType;
        return bound;
    }

}
