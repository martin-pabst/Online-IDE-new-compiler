import type { ErrormessageWithId } from "../../../../tools/language/LanguageManager.ts";
import { JCM } from "../../language/JavaCompilerMessages.ts";
import type { TypeVariable } from "../TypeVariable";
import type { JavaArrayType } from "../JavaArrayType";
import type { ParameterizedClassType, IJavaClass } from "../JavaClass";
import type { ParameterizedInterfaceType, IJavaInterface } from "../JavaInterface";
import type { JavaMethod } from "../JavaMethod";
import type { JavaType } from "../JavaType";
import type { NonPrimitiveType } from "../NonPrimitiveType";
import type { TypeArgument, WildcardType } from "../WildcardType";
import { MemberTypes } from "./MemberTypes";
import { Substitution } from "./Substitution";
import { TypeRelations } from "./TypeRelations";
import { TypeFactory } from "./TypeFactory";

type ParameterizedType = ParameterizedClassType | ParameterizedInterfaceType;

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
    /**
     * T = ?, e.g. Collector<String, ?, List<String>> passed for Collector<? super T, A, R> (A = ?). Java's capture
     * conversion would invent a fresh type variable; here T is replaced by the wildcard if there are no other bounds
     * ("poor man's capture", see Substitution), otherwise the wildcard's upper bound counts as equal bound.
     */
    wildcardBounds: WildcardType[] = [];

    constructor(readonly typeVariable: TypeVariable) { }
}

/**
 * Infers the type arguments of one call of a generic method (JLS §18, simplified), e.g. T and R in
 *    <T, R> List<R> map(List<T> list, Function<? super T, ? extends R> f)
 *
 * One instance per call (and, during overload resolution, per candidate method). It is discarded afterwards; no
 * type object is changed.
 *
 *  1. addArgument: each argument gives bounds for the type parameters (reduction, JLS §18.2).
 *  2. addTargetType: the type expected by the context of the call gives bounds for the type parameters the arguments
 *     don't determine, e.g. T in Optional<String> o = Optional.empty().
 *  3. Lambda arguments: their parameter types may depend on type parameters inferred so far
 *     (resolve(inputVariablesOf(...))). The types of the values returned by the lambda give further bounds
 *     (addLambdaReturnTypes).
 *  4. resolve: equal bound, else least upper bound of the lower bounds, else upper bound, else declared bound.
 *     The results are checked against the declared bounds.
 */
export class InferenceContext {

    private variables: Map<TypeVariable, InferenceVariable> = new Map();

    /**
     * Type arguments of the receiver: for <U extends T> void putAll(List<U> list) of Holder<Number>, T := Number
     * has to be applied to the bound of U
     */
    private receiver: Substitution;

    /**
     * @param explicitTypeArguments type arguments given in the call, e.g. String in Util.<String>id(x). Nothing is
     *          inferred then; the context only checks them against the declared bounds and provides them to lambda
     *          arguments.
     */
    constructor(readonly method: JavaMethod, private env: InferenceEnvironment, readonly explicitTypeArguments?: readonly NonPrimitiveType[]) {
        method.genericTypeParameters.forEach((tv, i) => {
            let v = new InferenceVariable(tv);
            if (explicitTypeArguments?.[i]) v.equalBounds.push(explicitTypeArguments[i]);
            this.variables.set(tv, v);
        });
        let owner = method.classEnumInterface;
        this.receiver = owner?.kind == "parameterizedClass" || owner?.kind == "parameterizedInterface"
            ? (<ParameterizedType>owner).substitution : Substitution.EMPTY;
    }

    /**
     * Declared bounds of type parameter tv, as seen from the receiver
     */
    private boundsOf(tv: TypeVariable): NonPrimitiveType[] {
        return tv.bounds.map(b => this.receiver.applyRead(b));
    }

    /**
     * Does type contain one of the type parameters which are inferred?
     */
    mentionsVariables(type: JavaType | TypeArgument | undefined): boolean {
        if (!type) return false;
        switch (type.kind) {
            case "typeVariable":
                return this.variables.has(<TypeVariable>type);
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
     * Optional<String> for Optional.empty() with <T> Optional<T> empty().
     * Type parameters without other bounds get all bounds the target type gives. Type parameters which the arguments
     * determine only get the target's type argument as equal bound, and only if it fits to their other bounds, e.g.
     * T = Number for List<Number> l = Arrays.asList(1, 2) (T :> Integer from the arguments). If it doesn't fit, the
     * assignment of the result is reported as error. (JLS §18.5.2 reports contradicting bounds instead.)
     */
    addTargetType(returnType: JavaType, targetType: JavaType) {
        if (this.explicitTypeArguments || targetType.isPrimitive || !this.mentionsVariables(returnType)) return;
        let unbound = [...this.variables.values()].filter(v => !this.hasBounds(v));

        // T for target type X: T <: X (other bounds of T win anyway, see resolveVariable)
        let v = this.variableOf(<NonPrimitiveType>returnType);
        if (v) {
            if (unbound.includes(v)) v.upperBounds.push(<NonPrimitiveType>targetType);
            return;
        }

        // Optional<T> for target type Optional<String>: T = String
        if (returnType.kind != "parameterizedClass" && returnType.kind != "parameterizedInterface") return;
        if (!TypeRelations.isParameterized(targetType)) return;
        let sup = TypeRelations.asSuper(<NonPrimitiveType>returnType, TypeRelations.declarationOf(<NonPrimitiveType>targetType));
        if (!sup || !TypeRelations.isParameterized(sup)) return;

        let supArguments = (<ParameterizedType>sup).typeArguments;
        (<ParameterizedType>targetType).typeArguments.forEach((targetArgument, i) => {
            let v = this.variableOf(supArguments[i]);
            if (!v) {
                this.addTargetTypeArgument(supArguments[i], targetArgument, unbound);
                return;
            }
            if (targetArgument.kind != "wildcard") {
                let type = <NonPrimitiveType>targetArgument;
                if (unbound.includes(v) || this.fitsToBounds(v, type)) v.equalBounds.push(type);
            } else if (unbound.includes(v)) {
                // Optional<T> for Optional<? extends Number>: T <: Number, for Optional<? super Integer>: Integer <: T
                let wildcard = <WildcardType>targetArgument;
                if (wildcard.boundKind == "extends") v.upperBounds.push(wildcard.bound!);
                if (wildcard.boundKind == "super") v.lowerBounds.push(wildcard.bound!);
            }
        });
    }

    /**
     * Type argument of the return type which contains type parameters without being one, e.g. Map.Entry<K, V> in
     * Comparator<Map.Entry<K, V>> for target type Comparator<? super Map.Entry<String, Integer>>: K = String,
     * V = Integer. Only if the arguments don't determine these type parameters.
     */
    private addTargetTypeArgument(returnTypeArgument: TypeArgument, targetArgument: TypeArgument, unbound: InferenceVariable[]) {
        if (returnTypeArgument.kind == "wildcard" || !this.mentionsVariables(returnTypeArgument)) return;
        let type = <JavaType>returnTypeArgument;
        if (!this.variablesIn(type).every(tv => unbound.includes(this.variables.get(tv)!))) return;
        let bound: TypeArgument | undefined = targetArgument;
        if (targetArgument.kind == "wildcard") {
            let wildcard = <WildcardType>targetArgument;
            bound = wildcard.boundKind == "super" ? wildcard.bound : undefined;
        }
        if (bound) this.reduceCompatible(<JavaType>bound, type);
    }

    /**
     * Can type be the type argument of v with respect to the bounds found so far and to its declared bounds?
     */
    private fitsToBounds(v: InferenceVariable, type: NonPrimitiveType): boolean {
        return v.equalBounds.every(b => TypeRelations.isSameType(b, type))
            && v.lowerBounds.every(b => this.env.isAssignable(b, type))
            && v.upperBounds.every(b => this.env.isAssignable(type, b))
            // declared bounds which contain type parameters (T extends Comparable<T>) are checked by resolve
            && this.boundsOf(v.typeVariable).every(b => this.mentionsVariables(b) || this.env.isAssignable(type, b));
    }

    /**
     * Target type of an argument whose type depends on it (a pending argument, see TermCodeGenerator), e.g.
     * Collectors.toList() in Collectors.mapping(f, Collectors.toList()): parameterType with the type parameters
     * inferred so far. Inside type arguments, type parameters without bounds become unbounded wildcards instead of
     * their declared bound, because the argument would take the bound as its type, e.g. R = Object in
     * <T, U, A, R> Collector<T, ?, R> mapping(Function<? super T, ? extends U> f, Collector<? super U, A, R> d)
     * called as argument of groupingBy(f, mapping(g, toList())), where D of groupingBy is still unknown.
     */
    targetTypeForPendingArgument(parameterType: JavaType): JavaType {
        let variables = this.variablesIn(parameterType);
        let resolved = this.resolve(variables);
        let unbound = variables.filter(tv => !this.hasBounds(this.variables.get(tv)!));
        if (parameterType.kind == "typeVariable" || unbound.length == 0) return resolved.applyWrite(parameterType);
        let wildcards = new Substitution(unbound, unbound.map(() => TypeFactory.wildcard("unbounded")));
        return resolved.extendedBy(wildcards).applyWrite(parameterType);
    }

    /**
     * If returnType is a type parameter without bounds whose declared bound contains other type parameters (M extends
     * Map<K, D> for Supplier<M> mapFactory in Collectors.groupingBy): that type parameter and its bound
     */
    private boundedVariable(returnType: JavaType | undefined): { variable: InferenceVariable, bound: NonPrimitiveType } | undefined {
        let v = returnType ? this.variableOf(<NonPrimitiveType>returnType) : undefined;
        if (!v || this.hasBounds(v)) return undefined;
        let bound = this.boundsOf(v.typeVariable)[0];
        if (!bound || !this.mentionsVariables(bound)) return undefined;
        return { variable: v, bound };
    }

    /**
     * Type parameters which have to be inferred before a lambda function or method reference for a parameter of type
     * parameterType is compiled: inputVariablesOf, and those in the bound of the type parameter it returns, if there
     * is one (see lambdaReturnTargetType)
     */
    variablesNeededByLambda(parameterType: JavaType): TypeVariable[] {
        let result = this.inputVariablesOf(parameterType);
        let r = this.boundedVariable(MemberTypes.functionType(parameterType)?.method.returnParameterType);
        if (r) result.push(...this.variablesIn(r.bound).filter(tv => !result.includes(tv)));
        return result;
    }

    /**
     * Target type for the values returned by a lambda function or method reference whose function type returns
     * returnType: if it is a type parameter whose declared bound contains other type parameters, the bound with what
     * is inferred so far, e.g. Map<String, Long> for Supplier<M> with M extends Map<K, D>. So the constructor
     * reference TreeMap::new creates a TreeMap<String, Long> (and M = TreeMap<String, Long>), as in java.
     */
    lambdaReturnTargetType(returnType: JavaType | undefined): JavaType | undefined {
        let r = this.boundedVariable(returnType);
        if (!r) return undefined;
        return this.resolve(this.variablesIn(r.bound)).applyRead(r.bound);
    }

    /**
     * Type parameters which have to be known before a lambda function for a parameter of type parameterType is
     * compiled: those inside the parameter types of its function type, e.g. T for Function<? super T, ? extends R>.
     */
    inputVariablesOf(parameterType: JavaType): TypeVariable[] {
        let functionType = MemberTypes.functionType(parameterType);
        let types: JavaType[] = functionType ? functionType.method.parameters.map(p => p.type) : [parameterType];
        let result: TypeVariable[] = [];
        for (let tv of this.variables.keys()) {
            if (types.some(t => this.mentionsVariable(t, tv))) result.push(tv);
        }
        return result;
    }

    /**
     * Type parameters which occur in type
     */
    variablesIn(type: JavaType): TypeVariable[] {
        return [...this.variables.keys()].filter(tv => this.mentionsVariable(type, tv));
    }

    /**
     * Does the type of the call depend on the type its context expects, i.e. does returnType contain a type parameter
     * which the arguments added so far don't determine? E.g. T in Optional.empty(), or T in comparing(s -> s.length())
     * for <T> Comparator<T> comparing(Function<T, Integer> key) (lambda arguments are added later on).
     */
    dependsOnTargetType(returnType: JavaType | undefined): boolean {
        if (!returnType) return false;
        return [...this.variables.values()].some(v => !this.hasBounds(v) && this.mentionsVariable(returnType, v.typeVariable));
    }

    private mentionsVariable(type: JavaType | TypeArgument | undefined, tv: TypeVariable): boolean {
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
        return type.kind == "typeVariable" ? this.variables.get(<TypeVariable>type) : undefined;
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
                let sup = TypeRelations.asSuper(s, pt.genericDeclaration);     // ArrayList<String> -> List<String>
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
                let sElement = sa.elementType;
                // String[] (stored as string[]) passed for T[] gives String <: T (the argument becomes a view of the
                // array, see BinopCastCodeGenerator.stringArrayConversion)
                if (sElement.isPrimitive && sElement.identifier == "string" && !ta.elementType.isPrimitive) sElement = this.env.box(sElement) ?? sElement;
                if (sElement.isPrimitive) return TypeRelations.isSameType(sElement, ta.elementType);
                return this.reduceSubtype(<NonPrimitiveType>sElement, ta.elementType);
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

        // List<? extends Number> passed for List<T>: T = ? extends Number, so T is Number at the top level of read
        // positions ("poor man's capture", see Substitution and InferenceVariable.wildcardBounds)
        if (s.kind == "wildcard") {
            let v = this.variableOf(t);
            if (v) {
                v.wildcardBounds.push(<WildcardType>s);
                return true;
            }
        }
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
                if (s.kind != t.kind || (<ParameterizedType>s).genericDeclaration !== pt.genericDeclaration) return false;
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
    resolve(only?: TypeVariable[], errors?: ErrormessageWithId[]): Substitution {
        let variables = [...this.variables.values()].filter(v => !only || only.includes(v.typeVariable));
        let types: TypeArgument[] = variables.map(v => this.resolveVariable(v, errors));
        let substitution = new Substitution(variables.map(v => v.typeVariable), types);

        if (errors) {
            // T extends Comparable<T> with T = String: String has to be a subtype of Comparable<String>
            variables.forEach((v, i) => {
                if (!this.hasBounds(v)) return;      // got its declared bound
                if (types[i].kind == "wildcard") return;
                for (let bound of this.boundsOf(v.typeVariable)) {
                    if (!this.env.isAssignable(<NonPrimitiveType>types[i], substitution.applyRead(bound))) {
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
    isInferred(tv: TypeVariable): boolean {
        let v = this.variables.get(tv);
        return !!v && this.hasBounds(v);
    }

    private hasBounds(v: InferenceVariable): boolean {
        return v.equalBounds.length + v.lowerBounds.length + v.upperBounds.length + v.wildcardBounds.length > 0;
    }

    private resolveVariable(v: InferenceVariable, errors?: ErrormessageWithId[]): TypeArgument {
        let type: NonPrimitiveType;

        // only wildcards, e.g. A = ? for Collector<String, ?, List<String>> passed for Collector<? super T, A, R>
        if (v.equalBounds.length + v.lowerBounds.length + v.upperBounds.length == 0 && v.wildcardBounds.length > 0) {
            return v.wildcardBounds[0];
        }
        let equalBounds = v.equalBounds.concat(v.wildcardBounds.map(w => TypeRelations.upperOf(w) ?? this.env.objectType));

        if (equalBounds.length > 0) {
            type = equalBounds[0];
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
            ...equalBounds.filter(other => !TypeRelations.isSameType(other, type)),
            ...v.lowerBounds.filter(other => !this.env.isAssignable(other, type)),
            ...v.upperBounds.filter(other => !this.env.isAssignable(type, other))
        ];
        if (contradicting.length > 0) {
            errors?.push(JCM.parameterContradictoryBound(v.typeVariable.identifier, [type, ...contradicting].map(t => t.toString()).join(", ")));
        }

        return type;
    }

}
