import type { GenericTypeParameter } from "../GenericTypeParameter";
import type { JavaArrayType } from "../JavaArrayType";
import type { GenericVariantOfJavaClass } from "../JavaClass";
import type { GenericVariantOfJavaInterface } from "../JavaInterface";
import type { JavaType } from "../JavaType";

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
                    && pa.typeArguments.every((arg, i) => TypeRelations.isSameType(arg, pb.typeArguments[i]));
            }
            case "array": {
                let aa = <JavaArrayType>a;
                let ab = <JavaArrayType>b;
                return aa.dimension == ab.dimension && TypeRelations.isSameType(aa.elementType, ab.elementType);
            }
            case "typeVariable": {
                // wildcards, e.g. ? extends Number
                let wa = <GenericTypeParameter>a;
                let wb = <GenericTypeParameter>b;
                if (!wa.isWildcard || !wb.isWildcard) return false;
                return wa.upperBounds.length == wb.upperBounds.length
                    && wa.upperBounds.every((ub, i) => TypeRelations.isSameType(ub, wb.upperBounds[i]))
                    && TypeRelations.isSameType(wa.lowerBound, wb.lowerBound);
            }
            default:
                return false;
        }
    }

}
