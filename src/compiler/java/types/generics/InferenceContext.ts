import type { ErrormessageWithId } from "../../../../tools/language/LanguageManager.ts";
import { JCM } from "../../language/JavaCompilerMessages.ts";
import type { GenericTypeParameter } from "../GenericTypeParameter";
import type { JavaArrayType } from "../JavaArrayType";
import type { GenericVariantOfJavaClass, IJavaClass } from "../JavaClass";
import type { GenericVariantOfJavaInterface, IJavaInterface } from "../JavaInterface";
import type { GenericMethod } from "../JavaMethod";
import type { JavaType } from "../JavaType";
import type { NonPrimitiveType } from "../NonPrimitiveType";
import type { TypeArgument, WildcardType } from "../WildcardType";
import { MemberTypes } from "./MemberTypes";
import { Substitution } from "./Substitution";
import { TypeRelations } from "./TypeRelations";

type ParameterizedType = GenericVariantOfJavaClass | GenericVariantOfJavaInterface;

/**
 * What the code generator provides for type inference
 */
export type InferenceEnvironment = {
    /** may a value of type s be assigned to a variable of type t (including boxing and widening)? */
    isAssignable: (s: JavaType, t: JavaType) => boolean,
    /** boxed type of a primitive type (int -> Integer, string -> String), undefined for void */
    box: (primitiveType: JavaType) => NonPrimitiveType | undefined,
    objectType: NonPrimitiveType
}

/**
 * Bounds found for one type parameter of the called method
 */
class InferenceVariable {
    /** T = X, e.g. List<String> passed for List<T> */
    equalBounds: NonPrimitiveType[] = [];
    /** X <: T, e.g. String passed for T */
    lowerBounds: NonPrimitiveType[] = [];
    /** T <: X, e.g. Comparator<String> passed for Comparator<? super T> */
    upperBounds: NonPrimitiveType[] = [];

    constructor(readonly typeVariable: GenericTypeParameter) { }
}

/**
 * Infers the type arguments of one call of a generic method (JLS §18, simplified), e.g. T and R in
 *    <T, R> List<R> map(List<T> list, Function<? super T, ? extends R> f)
 *
 * One instance per call (and, during overload resolution, per candidate method). It is discarded afterwards; no
 * type object is changed.
 *
 *  1. addArgument: each argument gives bounds for the type parameters (reduction, JLS §18.2).
 *  2. Lambda arguments: their parameter types may depend on type parameters inferred from the other arguments
 *     (resolve(inputVariablesOf(...))). The types of the values returned by the lambda give further bounds
 *     (addLambdaReturnTypes).
 *  3. resolve: equal bound, else least upper bound of the lower bounds, else upper bound, else declared bound.
 *     The results are checked against the declared bounds.
 */
export class InferenceContext {

    private variables: Map<GenericTypeParameter, InferenceVariable> = new Map();

    /**
     * Type arguments of the receiver: for <U extends T> void putAll(List<U> list) of Holder<Number>, T := Number
     * has to be applied to the bound of U
     */
    private receiver: Substitution;

    constructor(readonly method: GenericMethod, private env: InferenceEnvironment) {
        for (let tv of method.genericTypeParameters) this.variables.set(tv, new InferenceVariable(tv));
        let owner = method.classEnumInterface;
        this.receiver = owner?.kind == "parameterizedClass" || owner?.kind == "parameterizedInterface"
            ? (<ParameterizedType>owner).substitution : Substitution.EMPTY;
    }

    /**
     * Declared bounds of type parameter tv, as seen from the receiver
     */
    private boundsOf(tv: GenericTypeParameter): NonPrimitiveType[] {
        return tv.bounds.map(b => this.receiver.applyRead(b));
    }

    /**
     * Does type contain one of the type parameters which are inferred?
     */
    mentionsVariables(type: JavaType | TypeArgument | undefined): boolean {
        if (!type) return false;
        switch (type.kind) {
            case "typeVariable":
                return this.variables.has(<GenericTypeParameter>type);
            case "parameterizedClass":
            case "parameterizedInterface":
                return (<ParameterizedType>type).typeArguments.some(a => this.mentionsVariables(a));
            case "array":
                return this.mentionsVariables((<JavaArrayType>type).elementType);
            case "wildcard":
                return this.mentionsVariables((<WildcardType>type).bound);
            default:
                return false;
        }
    }

    /**
     * Argument of type argType is passed to a parameter of type paramType (in a loose invocation context).
     * @returns false if this isn't possible
     */
    addArgument(argType: JavaType, paramType: JavaType): boolean {
        return this.reduceCompatible(argType, paramType);
    }

    /**
     * Types of the values returned by a lambda function (see collectReturnTypes in StatementCodeGenerator) whose
     * function type has return type returnType, e.g. Integer for x -> x * 10 and R for Function<T, R>
     */
    addLambdaReturnTypes(types: JavaType[], returnType: JavaType) {
        for (let type of types) {
            this.reduceCompatible(type, returnType);
        }
    }

    /**
     * The call is in a context which expects targetType (variable initialization, assignment, return statement), e.g.
     * Optional<String> for Optional.empty() with <T> Optional<T> empty(). Only type parameters without bounds from
     * the arguments are inferred from it (JLS §18.5.2 uses it for all of them).
     */
    addTargetType(returnType: JavaType, targetType: JavaType) {
        if (targetType.isPrimitive || !this.mentionsVariables(returnType)) return;
        let unbound = [...this.variables.values()].filter(v => !this.hasBounds(v));
        if (unbound.length == 0) return;

        let variableOf = (type: TypeArgument | undefined) => {
            let v = type ? this.variableOf(type) : undefined;
            return v && unbound.includes(v) ? v : undefined;
        }

        // T for target type X: T <: X
        let v = variableOf(<NonPrimitiveType>returnType);
        if (v) {
            v.upperBounds.push(<NonPrimitiveType>targetType);
            return;
        }

        // Optional<T> for target type Optional<String>: T = String
        if (returnType.kind != "parameterizedClass" && returnType.kind != "parameterizedInterface") return;
        if (!TypeRelations.isParameterized(targetType)) return;
        let sup = TypeRelations.asSuper(<NonPrimitiveType>returnType, TypeRelations.declarationOf(<NonPrimitiveType>targetType));
        if (!sup || !TypeRelations.isParameterized(sup)) return;

        let supArguments = (<ParameterizedType>sup).typeArguments;
        (<ParameterizedType>targetType).typeArguments.forEach((targetArgument, i) => {
            let v = variableOf(supArguments[i]);
            if (!v) return;
            if (targetArgument.kind != "wildcard") {
                v.equalBounds.push(<NonPrimitiveType>targetArgument);
            } else {
                // Optional<T> for Optional<? extends Number>: T <: Number, for Optional<? super Integer>: Integer <: T
                let wildcard = <WildcardType>targetArgument;
                if (wildcard.boundKind == "extends") v.upperBounds.push(wildcard.bound!);
                if (wildcard.boundKind == "super") v.lowerBounds.push(wildcard.bound!);
            }
        });
    }

    /**
     * Type parameters which have to be known before a lambda function for a parameter of type parameterType is
     * compiled: those inside the parameter types of its function type, e.g. T for Function<? super T, ? extends R>.
     */
    inputVariablesOf(parameterType: JavaType): GenericTypeParameter[] {
        let functionType = MemberTypes.functionType(parameterType);
        let types: JavaType[] = functionType ? functionType.method.parameters.map(p => p.type) : [parameterType];
        let result: GenericTypeParameter[] = [];
        for (let tv of this.variables.keys()) {
            if (types.some(t => this.mentionsVariable(t, tv))) result.push(tv);
        }
        return result;
    }

    private mentionsVariable(type: JavaType | TypeArgument | undefined, tv: GenericTypeParameter): boolean {
        if (!type) return false;
        if (type === tv) return true;
        switch (type.kind) {
            case "parameterizedClass":
            case "parameterizedInterface":
                return (<ParameterizedType>type).typeArguments.some(a => this.mentionsVariable(a, tv));
            case "array":
                return this.mentionsVariable((<JavaArrayType>type).elementType, tv);
            case "wildcard":
                return this.mentionsVariable((<WildcardType>type).bound, tv);
            default:
                return false;
        }
    }

    private variableOf(type: TypeArgument): InferenceVariable | undefined {
        return type.kind == "typeVariable" ? this.variables.get(<GenericTypeParameter>type) : undefined;
    }

    /**
     * JLS §18.2.2, simplified: s -> t in a loose invocation context
     */
    private reduceCompatible(s: JavaType, t: JavaType): boolean {
        if (!this.mentionsVariables(t)) return this.env.isAssignable(s, t);
        if (s.kind == "null") return true;                        // null fits everywhere and tells nothing
        if (s.isPrimitive) {
            let boxed = this.env.box(s);                            // 5 -> Integer, "x" -> String
            if (!boxed) return false;
            s = boxed;
        }
        return this.reduceSubtype(<NonPrimitiveType>s, t);
    }

    /**
     * JLS §18.2.3, simplified: s <: t, where t contains type parameters which are inferred
     */
    private reduceSubtype(s: NonPrimitiveType, t: JavaType): boolean {
        let v = this.variableOf(<NonPrimitiveType>t);
        if (v) {
            v.lowerBounds.push(s);                                  // String <: T
            return true;
        }

        switch (t.kind) {
            case "parameterizedClass":
            case "parameterizedInterface": {
                let pt = <ParameterizedType>t;
                let sup = TypeRelations.asSuper(s, pt.isGenericVariantOf);     // ArrayList<String> -> List<String>
                if (!sup) return false;
                if (!TypeRelations.isParameterized(sup)) return true;     // raw type: accepted, as before
                let supArguments = (<ParameterizedType>sup).typeArguments;
                return pt.typeArguments.every((ta, i) => this.reduceContains(supArguments[i], ta));
            }
            case "array": {
                if (s.kind != "array") return false;
                let sa = <JavaArrayType><unknown>s;
                let ta = <JavaArrayType>t;
                if (sa.dimension != ta.dimension) return false;
                if (sa.elementType.isPrimitive) return TypeRelations.isSameType(sa.elementType, ta.elementType);
                return this.reduceSubtype(<NonPrimitiveType>sa.elementType, ta.elementType);
            }
            default:
                return this.env.isAssignable(s, t);
        }
    }

    /**
     * s is contained in t (JLS §4.5.1), e.g. Comparator<String> passed for Comparator<? super T> gives String :> T
     */
    private reduceContains(s: TypeArgument, t: TypeArgument): boolean {
        if (t.kind == "wildcard") {
            let wildcard = <WildcardType>t;
            switch (wildcard.boundKind) {
                case "unbounded":
                    return true;
                case "extends":
                    return this.reduceSubtype(TypeRelations.upperOf(s) ?? this.env.objectType, wildcard.bound!);
                case "super": {
                    let lower = s.kind == "wildcard" ? (<WildcardType>s).lowerBound() : <NonPrimitiveType>s;
                    if (!lower) return false;
                    return this.reduceSupertype(lower, wildcard.bound!);
                }
            }
        }

        // List<? extends Number> passed for List<T>: T = Number ("poor man's capture", see Substitution)
        let sType = s.kind == "wildcard" ? TypeRelations.upperOf(s) ?? this.env.objectType : <NonPrimitiveType>s;
        return this.reduceEqual(sType, <NonPrimitiveType>t);
    }

    /**
     * s = t, e.g. List<String> passed for List<T> gives T = String
     */
    private reduceEqual(s: NonPrimitiveType, t: TypeArgument): boolean {
        let v = this.variableOf(t);
        if (v) {
            v.equalBounds.push(s);
            return true;
        }

        if (!this.mentionsVariables(t)) return TypeRelations.isSameTypeArgument(s, t);

        switch (t.kind) {
            case "parameterizedClass":
            case "parameterizedInterface": {
                let pt = <ParameterizedType>t;
                if (s.kind != t.kind || (<ParameterizedType>s).isGenericVariantOf !== pt.isGenericVariantOf) return false;
                let sArguments = (<ParameterizedType>s).typeArguments;
                return pt.typeArguments.every((ta, i) => this.reduceEqualArgument(sArguments[i], ta));
            }
            case "array": {
                if (s.kind != "array") return false;
                let sa = <JavaArrayType><unknown>s;
                let ta = <JavaArrayType><unknown>t;
                if (sa.dimension != ta.dimension) return false;
                if (sa.elementType.isPrimitive) return TypeRelations.isSameType(sa.elementType, ta.elementType);
                return this.reduceEqual(<NonPrimitiveType>sa.elementType, <NonPrimitiveType>ta.elementType);
            }
            default:
                return false;
        }
    }

    private reduceEqualArgument(s: TypeArgument, t: TypeArgument): boolean {
        if (s.kind == "wildcard" || t.kind == "wildcard") {
            if (s.kind != t.kind) return false;
            let ws = <WildcardType>s;
            let wt = <WildcardType>t;
            if (ws.boundKind != wt.boundKind) return false;
            if (!ws.bound || !wt.bound) return ws.bound === wt.bound;
            return this.reduceEqual(ws.bound, wt.bound);
        }
        return this.reduceEqual(<NonPrimitiveType>s, t);
    }

    /**
     * t <: s, e.g. Comparator<String> passed for Comparator<? super T> gives T <: String
     */
    private reduceSupertype(s: NonPrimitiveType, t: NonPrimitiveType): boolean {
        let v = this.variableOf(t);
        if (v) {
            v.upperBounds.push(s);
            return true;
        }
        if (!this.mentionsVariables(t)) return this.env.isAssignable(t, s);
        return true;        // e.g. ? super List<T>: no bound is inferred from it
    }

    /**
     * Resolves the type parameters (JLS §18.4, simplified):
     *   equal bound          -> that type             (List<String> for List<T>)
     *   else lower bounds    -> their lub             (String and Integer -> Object)
     *   else upper bound     -> that type             (Comparator<String> for Comparator<? super T>)
     *   else                 -> declared bound        (T extends Shape -> Shape, otherwise Object)
     *
     * @param only resolve just these type parameters (needed before compiling lambda arguments)
     * @param errors gets the contradictions found and the types which don't fit to the declared bounds
     */
    resolve(only?: GenericTypeParameter[], errors?: ErrormessageWithId[]): Substitution {
        let variables = [...this.variables.values()].filter(v => !only || only.includes(v.typeVariable));
        let types: NonPrimitiveType[] = variables.map(v => this.resolveVariable(v, errors));
        let substitution = new Substitution(variables.map(v => v.typeVariable), types);

        if (errors) {
            // T extends Comparable<T> with T = String: String has to be a subtype of Comparable<String>
            variables.forEach((v, i) => {
                if (!this.hasBounds(v)) return;      // got its declared bound
                for (let bound of this.boundsOf(v.typeVariable)) {
                    if (!this.env.isAssignable(types[i], substitution.applyRead(bound))) {
                        errors.push(JCM.typeArgumentDoesNotFitBound(types[i].toString(), v.typeVariable.getDeclaration()));
                        break;
                    }
                }
            });
        }

        return substitution;
    }

    /**
     * Are there bounds for type parameter tv (e.g. from the arguments of the call)?
     */
    isInferred(tv: GenericTypeParameter): boolean {
        let v = this.variables.get(tv);
        return !!v && this.hasBounds(v);
    }

    private hasBounds(v: InferenceVariable): boolean {
        return v.equalBounds.length + v.lowerBounds.length + v.upperBounds.length > 0;
    }

    private resolveVariable(v: InferenceVariable, errors?: ErrormessageWithId[]): NonPrimitiveType {
        let type: NonPrimitiveType;

        if (v.equalBounds.length > 0) {
            type = v.equalBounds[0];
        } else if (v.lowerBounds.length > 0) {
            type = TypeRelations.lub(v.lowerBounds, this.env.objectType);
        } else if (v.upperBounds.length > 0) {
            type = v.upperBounds[0];
        } else {
            // no bound inferred: declared bound (Object for <T>)
            return this.boundsOf(v.typeVariable)[0] ?? this.env.objectType;
        }

        // e.g. List<String> and List<Integer> for List<T>, or List<String> and 5 for (List<T>, T)
        let contradicting = [
            ...v.equalBounds.filter(other => !TypeRelations.isSameType(other, type)),
            ...v.lowerBounds.filter(other => !this.env.isAssignable(other, type)),
            ...v.upperBounds.filter(other => !this.env.isAssignable(type, other))
        ];
        if (contradicting.length > 0) {
            errors?.push(JCM.parameterContradictoryBound(v.typeVariable.identifier, [type, ...contradicting].map(t => t.toString()).join(", ")));
        }

        return type;
    }

}
