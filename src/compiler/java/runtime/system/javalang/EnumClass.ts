import { CallbackFunction } from "../../../../common/interpreter/StepFunction";
import { Thread } from "../../../../common/interpreter/Thread";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { ObjectClass, StringClass } from "./ObjectClassStringClass";
import { IllegalArgumentExceptionClass } from "./IllegalArgumentException";
import { NullPointerExceptionClass } from "./NullPointerExceptionClass";

export class EnumClass extends ObjectClass {

    static __javaDeclarations: LibraryDeclarations = [
        {type: "declaration", signature: "class Enum extends Object"},
        {type: "method", signature: "public String name()", native: EnumClass.prototype._name},
        {type: "method", signature: "public int ordinal()", native: EnumClass.prototype._ordinal},
        {type: "method", signature: "public String toString()", java: EnumClass.prototype._mj$toString$String$},
    ]

    public name: string;
    public ordinal: number;

    static type: NonPrimitiveType;

    static values: EnumClass[] = [];

    constructor(name: string, ordinal: number){
        super();
        this.name = name;
        this.ordinal = ordinal;
    }

    _name(): StringClass {
        return new StringClass(this.name);
    }

    _ordinal(): number {
        return this.ordinal;
    }

    _mj$toString$String$(t: Thread, callback: CallbackFunction) {
        t.s.push(new StringClass(this.name));
        if(callback) callback();
    }

    /**
     * Implementation of valueOf(String) of every enum type (see JavaEnum.addValuesMethod), called on the runtime class
     * of the enum type: as in java, IllegalArgumentException if there is no constant with this name (static fields
     * which aren't constants don't count)
     * @param enumName name of the enum type for the message
     */
    static valueOfName(name: string, enumName: string): EnumClass {
        if (name == null) throw new NullPointerExceptionClass("Name is null");
        let value = this.values.find(v => v.name === name);
        if (!value) throw new IllegalArgumentExceptionClass(`No enum constant ${enumName}.${name}`);
        return value;
    }

    /**
     * compareTo(E other) of every enum type (see JavaEnum.addCompareToMethod): difference of the ordinals, as in java
     */
    _compareTo(other: EnumClass): number {
        if (other == null) throw new NullPointerExceptionClass();
        return this.ordinal - other.ordinal;
    }

    /** compareTo called via interface Comparable */
    _mj$compareTo$int$T(t: Thread, callback: CallbackFunction, other: EnumClass) {
        t.s.push(this._compareTo(other));
        if (callback) callback();
    }

}