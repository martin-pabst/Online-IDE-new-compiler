import { BaseType } from "../../common/BaseType";
import { IRange } from "../../common/range/Range";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { PrimitiveType } from "../runtime/system/primitiveTypes/PrimitiveType";
import { GenericTypeParameters } from "./GenericTypeParameter.ts";

/**
 * Kind of a type. Algorithms on types (see types/generics/) switch on it instead of using instanceof, which would
 * need imports of the type classes (and cause import cycles).
 */
export type TypeKind =
    "primitive"                 // int, ..., void and the primitive type string
    | "null" | "static" | "this" | "package"
    | "class" | "interface" | "enum"
    | "parameterizedClass" | "parameterizedInterface"
    | "typeVariable"            // type parameter, and until now also wildcard (see GenericTypeParameter.isWildcard)
    | "array";

export abstract class JavaType extends BaseType {

    static nextTypeId: number = 1;

    abstract readonly kind: TypeKind;

    /**
     * Unique number of this type object, used for cache keys (see TypeFactory)
     */
    readonly typeId: number = JavaType.nextTypeId++;

    isPrimitive: boolean;
    genericTypeParameters: GenericTypeParameters | undefined;

    declare module: JavaBaseModule;

    constructor(identifier: string, identifierRange: IRange, module: JavaBaseModule){
        super(identifier, identifierRange, module);
        this.isPrimitive = false;
    }

    hasGenericParameters(): boolean {
        if(this.isPrimitive) return false;
        if(!this.genericTypeParameters) return false;
        return this.genericTypeParameters.length > 0;
    }

    isUsableAsIndex(): boolean {
        return this.isPrimitive && (<PrimitiveType><any>this).isUsableAsIndex();
    }

    abstract getDefaultValue(): any;

    public registerExtendsImplementsOnAncestors(){
    }

    abstract toString(): string;

    /**
     * This is used to generate method identifiers in runtime classes. It yields identifier for
     * every type except for JavaArrayType, where e.g. int[][] yields int_I_I
     */
    getInternalName(): string {
        return this.identifier;
    }

    getChildTypeByIdentifier(identifier: string): JavaType | undefined {
        return undefined;
    }

    getPath(): string[] {
        return [this.identifier];
    }

}
