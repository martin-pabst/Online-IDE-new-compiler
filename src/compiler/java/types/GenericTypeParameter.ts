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

/**
 * Type parameter (type variable) of a generic class, interface or method, e.g. T in class Box<T extends Shape>.
 * Wildcards (?, ? extends X, ? super X) are no type variables, see WildcardType.
 */
export class GenericTypeParameter extends NonPrimitiveType {

    readonly kind = "typeVariable";

    static uniqueID: number = 1;

    private fieldCache?: JavaField[];
    private methodCache?: JavaMethod[];

    /**
     * @param bounds T extends B1 & B2 & B3...: B1 can be a class, an interface or a type variable, B2, ... only
     *               interfaces. Type parameters without a bound of class type get Object as bound (see HeaderResolver).
     */
    constructor(identifier: string, module: JavaBaseModule, identifierRange: IRange,
        public bounds: (IJavaClass | IJavaInterface | GenericTypeParameter)[] = []) {
        super(identifier, identifierRange, identifier + "@" + GenericTypeParameter.uniqueID++, module);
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
        let bounds = this.bounds.filter(ub => ub.identifier != 'Object');
        return this.identifier + (bounds.length > 0 ? " extends " + bounds.map(ub => ub.toString()).join(" & ") : "");
    }

    toString(): string {
        return this.identifier;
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
            if (this.bounds.length == 0) {
                this.fieldCache = [];     // TODO: fields of Object class!
            } else {
                this.fieldCache = this.bounds[0].getFields();
            }
        }
        return this.fieldCache;
    }

    getOwnMethods(): JavaMethod[] {
        if (!this.methodCache) {
            this.methodCache = [];
            for (let ub of this.bounds) {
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

    canBeReplacedByConcreteType(gpType: JavaType): boolean {
        if (!(gpType instanceof NonPrimitiveType)) return false;
        for (let ub of this.bounds) {
            if (!gpType.fastExtendsImplements(ub.identifier)) return false;
        }

        return true;
    }

    canImplicitlyCastTo(otherType: JavaType): boolean {
        if (otherType.isPrimitive) return false;
        if (otherType == this) return true;

        if (otherType instanceof GenericTypeParameter) {
            // e.g. value of type U fits into variable of type T for <U extends T>
            for (let ub of this.bounds) {
                if (ub instanceof GenericTypeParameter && ub.canImplicitlyCastTo(otherType)) return true;
            }

            return false;
        }

        for (let ub of this.bounds) {
            if (ub.canImplicitlyCastTo(otherType)) return true;
        }

        return false;
    }

    canExplicitlyCastTo(otherType: JavaType): boolean {
        if (otherType.isPrimitive) return false;
        if (otherType == this) return true;

        if (otherType instanceof GenericTypeParameter) return false;

        for (let ub of this.bounds) {
            if (ub.canExplicitlyCastTo(otherType)) return true;
        }

        return false;
    }

    getCompletionItems(visibilityUpTo: Visibility, leftBracketAlreadyThere: boolean, identifierAndBracketAfterCursor: string, rangeToReplace: monaco.IRange, methodContext: JavaMethod | undefined, onlyStatic?: boolean | undefined): monaco.languages.CompletionItem[] {
        let items = [];
        for (let ub of this.bounds) {
            items = items.concat(ub.getCompletionItems(visibilityUpTo, leftBracketAlreadyThere, identifierAndBracketAfterCursor, rangeToReplace, methodContext, false));
        }
        return items;
    }

    getCompletionItemDetail(): string {
        return "";
    }

    fastExtendsImplements(identifier: string) {
        for(let ub of this.bounds) {
            if(ub.fastExtendsImplements(identifier)) return true;
        }
        return super.fastExtendsImplements(identifier);
    }


}

export type GenericTypeParameters = GenericTypeParameter[];
