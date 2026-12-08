import { Thread } from "../../../../../common/interpreter/Thread";
import { LibraryDeclarations } from "../../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../../types/NonPrimitiveType";
import { StringClass } from "../../javalang/ObjectClassStringClass";
import { NumberClass } from "./NumberClass";
import { doubleToString } from "../JavaNumberToString";

/**
 * @link https://docs.oracle.com/en/java/javase/20/docs/api/java.base/java/lang/Double.html
 */
export class DoubleClass extends NumberClass {

    static isPrimitiveTypeWrapper: boolean = true;

    static __javaDeclarations: LibraryDeclarations = [
        {type: "declaration", signature: "class Double extends Number implements Comparable<Double>"},
        {type: "method", signature: "public Double(double d)", native: DoubleClass.prototype._constructorDouble},
        {type: "field", signature: "static final double MAX_VALUE", constantValue: Number.MAX_VALUE},
        {type: "field", signature: "static final double POSITIVE_INFINITY", constantValue: Number.POSITIVE_INFINITY},
        {type: "field", signature: "static final double NEGATIVE_INFINITY", constantValue: Number.NEGATIVE_INFINITY},
        {type: "field", signature: "static final double MIN_VALUE", constantValue: Number.MIN_VALUE},
        // for doubleValue(), floatValue(), intValue() and longValue() there are methods (if called for a Number variable containing a Long value) and templates
        // (if called fo Long variable). Offering templates to the compiler is only possible because the methods are final.
        {type: "method", signature: "public final double doubleValue()", native: DoubleClass.prototype.doubleValue, template: "§1.value"},
        {type: "method", signature: "public final float floatValue()", native: DoubleClass.prototype.floatValue, template: "Math.fround(§1.value)"},
        {type: "method", signature: "public final int intValue()", native: DoubleClass.prototype.intValue, template: "(Math.max(-2147483648, Math.min(2147483647, §1.value)) | 0)"},
        {type: "method", signature: "public final long longValue()", native: DoubleClass.prototype.longValue, template: "Math.trunc(§1.value)"},
        {type: "method", signature: "public int compareTo(Double otherValue)", java: DoubleClass.prototype._mj$compareTo$int$T},
        {type: "method", signature: "public static double parseDouble(String s)", native: DoubleClass.parseDouble},
        {type: "method", signature: "public static Double valueOf(double f)", native: DoubleClass.valueOf},
        {type: "method", signature: "public static Double valueOf(string s)", native: DoubleClass.valueOfString},
    ]

    static type: NonPrimitiveType;

    constructor(i: number){
        super(i ?? 0);      // not i || 0: NaN and -0.0 have to be preserved
    }

    _constructorDouble(d: number) {
        this.value = d;
        return this;
    }

    _mj$compareTo$int$T(t: Thread, callback: CallableFunction, otherValue: DoubleClass){
        t.s.push(NumberClass.compareFloatingPoint(this.value, otherValue.value));
        if(callback) callback();
        return;
    }

    static parseDouble(s: StringClass){
        return Number.parseFloat(s.value);
    }

    intValue(){
        return Math.max(-2147483648, Math.min(2147483647, this.value)) | 0;
    }

    valueToString(): string {
        return doubleToString(this.value);
    }

    longValue(){
        return Math.trunc(this.value);
    }

    floatValue(){
        return Math.fround(this.value);
    }

    doubleValue(){
        return this.value;
    }

    static valueOf(i: number){
        return new DoubleClass(i);
    }

    static valueOfString(s: string): DoubleClass {
        return new DoubleClass(Number.parseFloat(s));
    }

}