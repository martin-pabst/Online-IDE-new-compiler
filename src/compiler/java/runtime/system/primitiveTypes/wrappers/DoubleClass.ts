import { Thread } from "../../../../../common/interpreter/Thread";
import { LibraryDeclarations } from "../../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../../types/NonPrimitiveType";
import { StringClass } from "../../javalang/ObjectClassStringClass";
import { NumberClass } from "./NumberClass";
import { doubleToString } from "../JavaNumberToString";
import { NumberFormatExceptionClass } from "../../javalang/NumberFormatExceptionClass";
import { NullPointerExceptionClass } from "../../javalang/NullPointerExceptionClass";
import { JRC } from "../../../../language/JavaRuntimeLibraryComments";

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
        {type: "field", signature: "static final double NaN", constantValue: Number.NaN, comment: JRC.doubleNaNComment},
        // for doubleValue(), floatValue(), intValue() and longValue() there are methods (if called for a Number variable containing a Long value) and templates
        // (if called fo Long variable). Offering templates to the compiler is only possible because the methods are final.
        {type: "method", signature: "public final double doubleValue()", native: DoubleClass.prototype.doubleValue, template: "§1.value"},
        {type: "method", signature: "public final float floatValue()", native: DoubleClass.prototype.floatValue, template: "Math.fround(§1.value)"},
        {type: "method", signature: "public final int intValue()", native: DoubleClass.prototype.intValue, template: "(Math.max(-2147483648, Math.min(2147483647, §1.value)) | 0)"},
        {type: "method", signature: "public final long longValue()", native: DoubleClass.prototype.longValue, template: "Math.trunc(§1.value)"},
        {type: "method", signature: "public int compareTo(Double otherValue)", java: DoubleClass.prototype._mj$compareTo$int$T},
        {type: "method", signature: "public static double parseDouble(String s)", native: DoubleClass.parseDouble, comment: JRC.doubleParseDoubleComment},
        {type: "method", signature: "public static boolean isNaN(double v)", native: DoubleClass.isNaN, template: "Number.isNaN(§1)", constantFoldingFunction: (v) => Number.isNaN(v), comment: JRC.doubleIsNaNComment},
        {type: "method", signature: "public boolean isNaN()", native: DoubleClass.prototype._isNaN, template: "Number.isNaN(§1.value)", comment: JRC.doubleIsNaNComment},
        {type: "method", signature: "public static boolean isInfinite(double v)", native: DoubleClass.isInfinite, constantFoldingFunction: (v) => DoubleClass.isInfinite(v), comment: JRC.doubleIsInfiniteComment},
        {type: "method", signature: "public boolean isInfinite()", native: DoubleClass.prototype._isInfinite, comment: JRC.doubleIsInfiniteComment},
        {type: "method", signature: "public static boolean isFinite(double d)", native: DoubleClass.isFinite, template: "Number.isFinite(§1)", constantFoldingFunction: (v) => Number.isFinite(v), comment: JRC.doubleIsFiniteComment},
        {type: "method", signature: "public static int compare(double d1, double d2)", native: NumberClass.compareFloatingPoint, constantFoldingFunction: (a, b) => NumberClass.compareFloatingPoint(a, b), comment: JRC.doubleCompareComment},
        {type: "method", signature: "public static double max(double a, double b)", native: DoubleClass.max, template: "Math.max(§1, §2)", constantFoldingFunction: (a, b) => Math.max(a, b), comment: JRC.mathMaxComment},
        {type: "method", signature: "public static double min(double a, double b)", native: DoubleClass.min, template: "Math.min(§1, §2)", constantFoldingFunction: (a, b) => Math.min(a, b), comment: JRC.mathMinComment},
        {type: "method", signature: "public static double sum(double a, double b)", native: DoubleClass.sum, template: "(§1 + §2)", constantFoldingFunction: (a, b) => a + b, comment: JRC.integerSumComment},
        {type: "method", signature: "public static string toString(double d)", native: DoubleClass.doubleToString, constantFoldingFunction: (d) => doubleToString(d)},
        {type: "method", signature: "public int hashCode()", native: DoubleClass.prototype._hashCode, comment: JRC.hashCodeComment},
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

    /**
     * As in java: leading and trailing whitespace is ignored, "NaN", "Infinity", the suffixes d/D/f/F and hexadecimal
     * literals aren't supported; everything else that isn't a decimal floating point literal is a NumberFormatException.
     */
    static parseDouble(s: StringClass | string | null): number {
        const str = s == null ? null : (typeof s === "string" ? s : s.value);
        if (str == null) throw new NullPointerExceptionClass();
        let trimmed = str.trim();
        let m = /^([+-]?)(NaN|Infinity|((\d+\.?\d*|\.\d+)([eE][+-]?\d+)?)[fFdD]?)$/.exec(trimmed);
        if (!m) throw new NumberFormatExceptionClass(trimmed.length == 0 ? "empty String" : `For input string: "${str}"`);
        if (m[2] == "NaN") return Number.NaN;
        if (m[2] == "Infinity") return m[1] == "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY;
        return Number.parseFloat(m[1] + m[3]);
    }

    static isNaN(v: number): boolean {
        return Number.isNaN(v);
    }

    _isNaN(): boolean {
        return Number.isNaN(this.value);
    }

    static isInfinite(v: number): boolean {
        return v == Number.POSITIVE_INFINITY || v == Number.NEGATIVE_INFINITY;
    }

    _isInfinite(): boolean {
        return DoubleClass.isInfinite(this.value);
    }

    static isFinite(v: number): boolean {
        return Number.isFinite(v);
    }

    static max(a: number, b: number): number {
        return Math.max(a, b);
    }

    static min(a: number, b: number): number {
        return Math.min(a, b);
    }

    static sum(a: number, b: number): number {
        return a + b;
    }

    static doubleToString(d: number): string {
        return doubleToString(d);
    }

    /** as in java: the bits of the value (doubleToLongBits), high and low 32 bits xor-ed */
    _hashCode(): number {
        let view = new DataView(new ArrayBuffer(8));
        view.setFloat64(0, Number.isNaN(this.value) ? Number.NaN : this.value);
        return view.getInt32(0) ^ view.getInt32(4);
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

    static valueOfString(s: StringClass | string): DoubleClass {
        return new DoubleClass(DoubleClass.parseDouble(s));
    }

}