import type { JavaEnum } from "../JavaEnum";
import { JavaField } from "../JavaField";
import type { IJavaClass } from "../JavaClass";
import type { IJavaInterface } from "../JavaInterface";
import { GenericMethod, JavaMethod } from "../JavaMethod";
import { JavaParameter } from "../JavaParameter";
import { Substitution } from "./Substitution";
import { GenericTypeParameter } from "../GenericTypeParameter";

/**
 * Members (fields, methods) as seen from a parameterized type, e.g. E get(int index) of List<E> becomes
 * String get(int index) for List<String>.
 */
export class MemberTypes {

    /**
     * Field with substituted type. Returns f itself if its type doesn't change.
     */
    static instantiateField(f: JavaField, s: Substitution): JavaField {
        let newType = s.applyRead(f.type);
        if (newType === f.type) return f;

        let copy = new JavaField(f.identifier, f.identifierRange, f.module, newType, f.visibility);
        copy.documentation = f.documentation;
        copy.internalName = f.getInternalName();

        return copy;
    }

    static instantiateParameter(p: JavaParameter, s: Substitution): JavaParameter {
        let newType = s.applyWrite(p.type);
        if (newType === p.type) return p;
        return new JavaParameter(p.identifier, p.identifierRange, p.module, newType, p.isFinal, p.isEllipsis, p.trackMissingReadAccess);
    }

    /**
     * Method with substituted parameter and return types, as seen from owner (a parameterized type).
     * The type parameters of generic methods stay as they are (they aren't affected by s).
     * Returns m itself if no type changes.
     */
    static instantiateMethod(m: JavaMethod, owner: IJavaClass | JavaEnum | IJavaInterface, s: Substitution): JavaMethod {
        let typeParameters = m instanceof GenericMethod ? m.genericTypeParameters : undefined;
        return MemberTypes.instantiate(m, owner, s, typeParameters);
    }

    /**
     * Generic method m with some of its type parameters replaced (s), e.g. after they have been inferred.
     * remainingTypeParameters: type parameters of the result, undefined if it isn't generic any more.
     */
    static instantiateGenericMethod(m: JavaMethod, s: Substitution, remainingTypeParameters?: GenericTypeParameter[]): JavaMethod {
        return MemberTypes.instantiate(m, m.classEnumInterface, s, remainingTypeParameters);
    }

    /**
     * JLS §8.4.4: before the signatures of two generic methods are compared, the type parameters of other are
     * renamed to those of m, e.g. R of <R> Stream<R> map(...) in interface Stream to R of <R> LazyStream<R> map(...)
     * in a class implementing it.
     */
    static adaptTypeParameters(m: JavaMethod, other: JavaMethod): Substitution {
        if (!(m instanceof GenericMethod && other instanceof GenericMethod)) return Substitution.EMPTY;
        if (m.genericTypeParameters.length != other.genericTypeParameters.length) return Substitution.EMPTY;
        return new Substitution(other.genericTypeParameters, m.genericTypeParameters);
    }

    private static instantiate(m: JavaMethod, owner: IJavaClass | JavaEnum | IJavaInterface, s: Substitution,
        typeParameters: GenericTypeParameter[] | undefined): JavaMethod {

        let parameters = m.parameters.map(p => MemberTypes.instantiateParameter(p, s));
        let returnType = m.returnParameterType && !m.returnParameterType.isPrimitive ? s.applyRead(m.returnParameterType) : m.returnParameterType;

        let copyNeeded = returnType !== m.returnParameterType || parameters.some((p, i) => p !== m.parameters[i]);
        if (!copyNeeded) return m;

        return m.createInstantiatedCopy(owner, parameters, returnType, typeParameters);
    }

}
