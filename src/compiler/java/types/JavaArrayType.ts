import { BaseArrayType } from "../../common/BaseType";
import { CompilerFile } from "../../common/module/CompilerFile";
import { EmptyRange } from "../../common/range/Range";
import { JavaTypeStore } from "../module/JavaTypeStore";
import { BinaryOperator, UnaryPrefixOperator } from "../parser/AST";
import { TypeFactory } from "./generics/TypeFactory.ts";
import { JavaType } from "./JavaType";

/**
 * Array type, e.g. int[][]. Immutable; only TypeFactory.arrayOf creates array types.
 */
export class JavaArrayType extends JavaType implements BaseArrayType {

    readonly kind = "array";

    getCompletionItemDetail(): string {
        return "";
    }

    /**
     * Only TypeFactory.arrayOf calls this constructor. elementType is no array type.
     */
    constructor(readonly elementType: JavaType, readonly dimension: number) {
        super(elementType.identifier + "[]".repeat(dimension), EmptyRange.instance, elementType.module);
        this.isPrimitive = false;
        this.genericTypeParameters = undefined;
    }

    getDefaultValue(){
        return null;
    }

    getFile(): CompilerFile {
        throw new Error("Method not implemented.");
    }

    getBinaryResultType(_destType: JavaType, _operator: BinaryOperator, _typeStore: JavaTypeStore): JavaType | undefined {
        return undefined;
    }
    getUnaryResultType(_operator: UnaryPrefixOperator): JavaType | undefined {
        return undefined;
    }
    toString(): string {
        let s: string = this.elementType.toString();
        for(let i = 0; i < this.dimension; i++) s += "[]";
        return s;
    }

    getDeclaration(): string {
        let s: string = this.elementType.getDeclaration();
        for(let i = 0; i < this.dimension; i++) s += "[]";
        return s;
    }

    getInternalName(): string {
        let internalName = this.elementType.identifier;
        for(let i = 0; i < this.dimension; i++) internalName += "_I";
        return internalName;
    }

    getElementType(): JavaType {
        if(this.dimension == 1) return this.elementType;
        return TypeFactory.arrayOf(this.elementType, this.dimension - 1);
    }


}

TypeFactory.constructors.array = (element, dimension) => new JavaArrayType(element, dimension);
