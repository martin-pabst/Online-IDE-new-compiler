import type { JavaEnum } from "../JavaEnum";
import { JavaField } from "../JavaField";
import type { IJavaClass } from "../JavaClass";
import type { ParameterizedInterfaceType, IJavaInterface, JavaInterface } from "../JavaInterface";
import type { JavaMethod } from "../JavaMethod";
import { JavaParameter } from "../JavaParameter";
import { Substitution } from "./Substitution";
import type { TypeVariable } from "../TypeVariable";
import type { JavaType } from "../JavaType";
import type { NonPrimitiveType } from "../NonPrimitiveType";
import type { TypeArgument, WildcardType } from "../WildcardType";
import { TypeFactory } from "./TypeFactory";
import { TypeRelations } from "./TypeRelations";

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
        copy._isStatic = f._isStatic;
        copy._isFinal = f._isFinal;
        copy.classEnum = f.classEnum;
        copy.isRecordComponent = f.isRecordComponent;
        copy.isVarargsRecordComponent = f.isVarargsRecordComponent;
        copy.recordAccessor = f.recordAccessor;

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
        return MemberTypes.instantiate(m, owner, s, m.genericTypeParameters);
    }

    /**
     * Generic method m with its type parameters replaced by the types inferred for a call (s). The result isn't
     * generic any more.
     */
    static instantiateGenericMethod(m: JavaMethod, s: Substitution): JavaMethod {
        return MemberTypes.instantiate(m, m.classEnumInterface, s, []);
    }

    /**
     * JLS §8.4.4: before the signatures of two generic methods are compared, the type parameters of other are
     * renamed to those of m, e.g. R of <R> Stream<R> map(...) in interface Stream to R of <R> LazyStream<R> map(...)
     * in a class implementing it.
     */
    static adaptTypeParameters(m: JavaMethod, other: JavaMethod): Substitution {
        if (!m.isGeneric() || m.genericTypeParameters.length != other.genericTypeParameters.length) return Substitution.EMPTY;
        return new Substitution(other.genericTypeParameters, m.genericTypeParameters);
    }

    /**
     * JLS §9.8: a functional interface has exactly one abstract method (in itself or its super-interfaces). Default
     * and static methods and methods of class Object don't count, e.g. interface StringSupplier extends Getter<String> {}
     * is a functional interface if Getter<T> has one abstract method.
     */
    static isFunctionalInterface(type: JavaType | undefined): boolean {
        if (!type || (type.kind != "interface" && type.kind != "parameterizedInterface")) return false;
        return MemberTypes.abstractMethods(<IJavaInterface>type).length == 1;
    }

    /**
     * JLS §9.9: function type of a functional interface, i.e. the method a lambda function implements. For a
     * wildcard-parameterized interface the non-wildcard parameterization is used, e.g. Function<String, R> for
     * Function<? super String, ? extends R>. interfaceType is this parameterization: the class of the lambda
     * function implements it.
     */
    static functionType(type: JavaType | undefined): { interfaceType: IJavaInterface, method: JavaMethod } | undefined {
        if (!MemberTypes.isFunctionalInterface(type)) return undefined;
        let fi = <IJavaInterface>type;

        if (fi.kind == "parameterizedInterface") {
            let p = <ParameterizedInterfaceType>fi;
            if (p.typeArguments.some(a => a.kind == "wildcard")) {
                let typeParameters = p.genericDeclaration.genericTypeParameters;
                let args: TypeArgument[] = p.typeArguments.map((a, i) => {
                    if (a.kind != "wildcard") return a;
                    // ? extends X and ? super X: X, ?: bound of the type parameter
                    return (<WildcardType>a).bound ?? typeParameters[i].bounds[0] ?? a;
                });
                fi = TypeFactory.parameterize(p.genericDeclaration, args);
            }
        }

        return { interfaceType: fi, method: MemberTypes.abstractMethods(fi)[0] };
    }

    /**
     * Abstract methods of an interface and its super-interfaces, without methods of class Object. A method declared
     * in an interface and redeclared in a sub-interface counts once.
     */
    private static abstractMethods(fi: IJavaInterface): JavaMethod[] {
        let methods: JavaMethod[] = [];
        let signatures: Set<string> = new Set();
        for (let m of fi.getAllMethods()) {
            if (m.isDefault || m.isStatic || MemberTypes.isObjectMethod(m)) continue;
            let signature = m.getSignatureWithoutReturnParameter();
            if (signatures.has(signature)) continue;
            signatures.add(signature);
            methods.push(m);
        }
        return methods;
    }

    private static isObjectMethod(m: JavaMethod): boolean {
        switch (m.identifier) {
            case "equals": return m.parameters.length == 1;
            case "hashCode":
            case "toString": return m.parameters.length == 0;
        }
        return false;
    }

    /**
     * Element type of an Iterable for the enhanced for loop, e.g. String for List<String> or for
     * class Words implements Iterable<String>, Number for List<? extends Number> (read rule of Substitution).
     * undefined if type isn't a parameterized Iterable (e.g. a raw type).
     */
    static elementTypeOfIterable(type: NonPrimitiveType, iterableDeclaration: JavaInterface): JavaType | undefined {
        let iterable = TypeRelations.asSuper(type, iterableDeclaration);
        if (!iterable || iterable.kind != "parameterizedInterface") return undefined;
        return (<ParameterizedInterfaceType>iterable).substitution.applyRead(iterableDeclaration.genericTypeParameters[0]);
    }

    private static instantiate(m: JavaMethod, owner: IJavaClass | JavaEnum | IJavaInterface, s: Substitution,
        typeParameters: TypeVariable[] = []): JavaMethod {

        let parameters = m.parameters.map(p => MemberTypes.instantiateParameter(p, s));
        let returnType = m.returnParameterType && !m.returnParameterType.isPrimitive ? s.applyRead(m.returnParameterType) : m.returnParameterType;

        // <U extends T> void putAll(List<U> list) of Holder<Number>: the copy's owner tells InferenceContext that T is Number
        let boundsChange = typeParameters.some(tv => tv.bounds.some(b => s.applyRead(b) !== b));

        let copyNeeded = returnType !== m.returnParameterType || parameters.some((p, i) => p !== m.parameters[i]) || boundsChange;
        if (!copyNeeded) return m;

        return m.createInstantiatedCopy(owner, parameters, returnType, typeParameters);
    }

}
