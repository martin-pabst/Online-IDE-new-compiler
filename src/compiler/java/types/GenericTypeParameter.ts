import { CompilerFile } from "../../common/module/CompilerFile";
import { IRange } from "../../common/range/Range";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { JavaField } from "./JavaField";
import { IJavaClass } from "./JavaClass";
import { IJavaInterface } from "./JavaInterface";
import { JavaType } from "./JavaType";
import { JavaMethod } from "./JavaMethod";
import { NonPrimitiveType } from "./NonPrimitiveType";
import { Visibility } from "./Visibility.ts";
import { JCM } from "../language/JavaCompilerMessages.ts";
import type * as monaco from 'monaco-editor'
import { ClassClass } from "../runtime/system/ClassClass.ts";
import { Error } from "../../common/Error.ts";

export class GenericTypeParameter extends NonPrimitiveType {

    static uniqueID: number = 1;

    isWildcard: boolean;

    private fieldCache?: JavaField[];
    private methodCache?: JavaMethod[];

    // only used for generic type parameters of generic methods:
    public catches?: NonPrimitiveType[];

    /**
     *
     * @param identifier
     * @param upperBounds: ? extends B1 & B2 & B3...  B1 can be class or interface, B2, ... only interfaces; The type is SUBtype of B1, B2, ...
     *                     Wildcards may have a generic type parameter as upper bound, e.g. List<? extends T>
     * @param lowerBound : ? super B: the given type has B as its subtype; B may be a class, interface, enum or generic type parameter
     */
    constructor(identifier: string, module: JavaBaseModule, identifierRange: IRange,
        public upperBounds: (IJavaClass | IJavaInterface | GenericTypeParameter)[] = [], public lowerBound?: NonPrimitiveType) {
        super(identifier, identifierRange, identifier + "@" + GenericTypeParameter.uniqueID++, module);
        this.isWildcard = (this.identifier == '?');
    }

    getClassObject(): ClassClass {
        return null;
    }

    getField(identifier: string, uptoVisibility: Visibility, forceStatic?: boolean | undefined): JavaField | undefined {
        return undefined;
    }

    getDeclaration(): string {
        return this.getDefinition();
    }

    getDefinition(): string {
        return this.identifier +
            (this.lowerBound ? " super " + this.lowerBound?.identifier : "") +
            // (this.lowerBound ? " super " + this.lowerBound?.toString() : "") +
            // (this.upperBounds.length > 0 ? " extends " + this.upperBounds.map(ub => ub.toString()).join(" & ") : "");
            ((this.upperBounds.length > 0 && this.upperBounds[0].identifier != 'Object') ? " extends " + this.upperBounds.filter(ub => ub.identifier != 'Object').map(ub => ub.toString()).join(" & ") : "");
    }

    toString(): string {
        return this.identifier;
    }

    getAbsoluteName(): string {
        return this.pathAndIdentifierAsDotSeparatedString +
            (this.lowerBound ? " super " + this.lowerBound?.pathAndIdentifierAsDotSeparatedString : "") +
            // (this.lowerBound ? " super " + this.lowerBound?.toString() : "") +
            // (this.upperBounds.length > 0 ? " extends " + this.upperBounds.map(ub => ub.toString()).join(" & ") : "");
            (this.upperBounds.length > 0 ? " extends " + this.upperBounds.map(ub => ub.pathAndIdentifierAsDotSeparatedString).join(" & ") : "");
    }

    isGenericVariant(): boolean {
        return false;
    }

    isGenericTypeParameter(): boolean {
        return true;
    }

    getFile(): CompilerFile {
        return this.module.file;
    }

    getFields(): JavaField[] {
        if (!this.fieldCache) {
            if (this.upperBounds.length == 0) {
                this.fieldCache = [];     // TODO: fields of Object class!
            } else {
                this.fieldCache = this.upperBounds[0].getFields();
            }
        }
        return this.fieldCache;
    }

    getOwnMethods(): JavaMethod[] {
        if (!this.methodCache) {
            this.methodCache = [];
            for (let ub of this.upperBounds) {
                this.methodCache = this.methodCache.concat(ub.getAllMethods());
            }
        }
        return this.methodCache;
    }

    getAllMethods(): JavaMethod[] {
        return this.getOwnMethods();
    }

    getPossibleMethods(identifier: string, isConstructor: boolean, hasToBeStatic: boolean): JavaMethod[] {
        return this.getAllMethods().filter(m => m.identifier == identifier && m.isConstructor == isConstructor && (m.isStatic || !hasToBeStatic));
    }

    getCopyWithConcreteType(typeMap: Map<GenericTypeParameter, JavaType>): JavaType {
        let ownMappedType = typeMap.get(this);
        if (ownMappedType) return ownMappedType;

        let copy = new GenericTypeParameter(this.identifier, this.module, this.identifierRange);
        typeMap.set(this, copy);

        copy.catches = this.catches;

        if (this.lowerBound) {
            copy.lowerBound = this.lowerBound.getCopyWithConcreteType(typeMap) as NonPrimitiveType;
        }

        for (let ub of this.upperBounds) {
            copy.upperBounds.push(ub.getCopyWithConcreteType(typeMap) as IJavaClass | IJavaInterface | GenericTypeParameter);
        }

        typeMap.delete(this);

        return copy;
    }

    canBeReplacedByConcreteType(gpType: JavaType): boolean {
        if (!(gpType instanceof NonPrimitiveType)) return false;
        for (let ub of this.upperBounds) {
            if (!gpType.fastExtendsImplements(ub.identifier)) return false;
        }

        if (this.lowerBound && !this.lowerBound.fastExtendsImplements(gpType.identifier)) return false;

        return true;
    }


    /**
     * Type argument containment for wildcard type arguments: can SomeType<typeArgument> be cast to SomeType<this>?
     * e.g. List<Integer> -> List<? extends Number>: Integer has to be subtype of Number,
     *      List<Object> -> List<? super Integer>: Integer has to be subtype of Object (and not the other way round!)
     */
    containsTypeArgument(typeArgument: NonPrimitiveType): boolean {
        if (typeArgument == this) return true;

        let upperBoundsToCheck = this.upperBounds.filter(ub => ub.identifier != 'Object');

        if (typeArgument instanceof GenericTypeParameter && typeArgument.isWildcard) {
            // e.g. List<? extends Integer> -> List<? extends Number>; List<? super Number> -> List<? super Integer>
            for (let ub of upperBoundsToCheck) {
                if (!typeArgument.upperBounds.some(tub => tub.canImplicitlyCastTo(ub))) return false;
            }
            if (!this.lowerBound) return true;
            return !!typeArgument.lowerBound && this.lowerBound.canImplicitlyCastTo(typeArgument.lowerBound);
        }

        for (let ub of upperBoundsToCheck) {
            if (!typeArgument.canImplicitlyCastTo(ub)) return false;
        }

        if (!this.lowerBound) return true;

        // generic method <T> m(Comparator<? super T> c) called with Comparator<String>: infer T = String
        if (this.lowerBound instanceof GenericTypeParameter && this.lowerBound.catches) {
            this.lowerBound.catches.push(typeArgument);
            return true;
        }

        return this.lowerBound.canImplicitlyCastTo(typeArgument);
    }

    /**
     * Does a value of type valueType (class, interface, enum or generic variant of them) fit into a variable or
     * parameter of this type? Callers check the upper bounds of non-wildcard type parameters themselves (if needed).
     * - wildcard (? extends A & B, ? super C): valueType has to be a subtype of A, B and C,
     * - type parameter of a generic method whose actual type is being inferred (catches != undefined),
     *   e.g. T of static <T> void sort(List<T> list) called with List<String>: valueType is a candidate for T,
     * - any other type parameter, e.g. T inside class Box<T>: no, as T may stand for any type.
     *   E.g. a method with return type T must not return a value of type Option<T>.
     */
    acceptsValueOfType(valueType: NonPrimitiveType): boolean {
        if (this.isWildcard) {
            for (let ub of this.upperBounds) {
                if (!valueType.canImplicitlyCastTo(ub)) return false;
            }
            return !this.lowerBound || valueType.canImplicitlyCastTo(this.lowerBound);
        }

        if (this.catches) {
            this.catches.push(valueType);
            return true;
        }

        return false;
    }

    canImplicitlyCastTo(otherType: JavaType): boolean {
        if (otherType.isPrimitive) return false;
        if (otherType == this) return true;

        if (otherType instanceof GenericTypeParameter) {
            // e.g. value of type ? extends T fits into variable of type T
            for (let ub of this.upperBounds) {
                if (ub instanceof GenericTypeParameter && ub.canImplicitlyCastTo(otherType)) return true;
            }

            if(otherType.catches){
                otherType.catches.push(this);
                return true;
            }

            // e.g. value of type T fits into parameter of type ? super T
            if (otherType.isWildcard) {
                for (let ub of otherType.upperBounds) {
                    if (!this.canImplicitlyCastTo(ub)) return false;
                }
                if (otherType.lowerBound) return this.canImplicitlyCastTo(otherType.lowerBound);
                return true;
            }

            if (!otherType.lowerBound) return false;
            for (let ub of this.upperBounds) {
                if (ub.canImplicitlyCastTo(otherType.lowerBound)) return true;
            }
            return false;
        }

        for (let ub of this.upperBounds) {
            if (ub.canImplicitlyCastTo(otherType)) return true;
        }

        return false;
    }

    canExplicitlyCastTo(otherType: JavaType): boolean {
        if (otherType.isPrimitive) return false;
        if (otherType == this) return true;

        if (otherType instanceof GenericTypeParameter) {
            if (!otherType.lowerBound) return false;
            for (let ub of this.upperBounds) {
                if (ub.canExplicitlyCastTo(otherType.lowerBound)) return true;
            }
            return false;
        }

        for (let ub of this.upperBounds) {
            if (ub.canExplicitlyCastTo(otherType)) return true;
        }

        return false;
    }

    initCatches() {
        this.catches = [];
    }

    checkCatches(errors: Error[], methodCallPosition: IRange) {
        if (!this.catches || this.catches.length == 0) {
            let error = JCM.parameterNotDefined(this.identifier);
            errors.push({
                message: error.message,
                id: error.id,
                level: "error",
                range: methodCallPosition
            })
            return;
        }

        let catchesAsString = this.catches.filter(c => typeof c !== "undefined").map(c => {
            return c.toString();
        });
        let allEqual = true;
        for (let i = 0; i < catchesAsString.length && allEqual; i++) {
            for (let j = i + 1; j < catchesAsString.length && allEqual; j++) {
                if (catchesAsString[i] != catchesAsString[j]) {
                    allEqual = false;
                }
            }
        }

        if (!allEqual) {
            let error = JCM.parameterContradictoryBound(this.identifier, catchesAsString.join(", "));
            errors.push({
                message: error.message,
                id: error.id,
                level: "error",
                range: methodCallPosition
            })
        }

    }

    getCompletionItems(visibilityUpTo: Visibility, leftBracketAlreadyThere: boolean, identifierAndBracketAfterCursor: string, rangeToReplace: monaco.IRange, methodContext: JavaMethod | undefined, onlyStatic?: boolean | undefined): monaco.languages.CompletionItem[] {
        let items = [];
        for (let ub of this.upperBounds) {
            items = items.concat(ub.getCompletionItems(visibilityUpTo, leftBracketAlreadyThere, identifierAndBracketAfterCursor, rangeToReplace, methodContext, false));
        }
        return items;
    }

    getCompletionItemDetail(): string {
        return "";
    }

    fastExtendsImplements(identifier: string) {
        for(let ub of this.upperBounds) {
            if(ub.fastExtendsImplements(identifier)) return true;
        }
        return super.fastExtendsImplements(identifier);
    }


}

export type GenericTypeParameters = GenericTypeParameter[];