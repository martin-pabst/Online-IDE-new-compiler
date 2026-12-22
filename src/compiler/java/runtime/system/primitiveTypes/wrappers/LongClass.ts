import { Thread } from "../../../../../common/interpreter/Thread";
import { LibraryDeclarations } from "../../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../../types/NonPrimitiveType";
import { StringClass } from "../../javalang/ObjectClassStringClass";
import { NumberClass } from "./NumberClass";
import { NumberFormatExceptionClass } from "../../javalang/NumberFormatExceptionClass";
import { JRC } from "../../../../language/JavaRuntimeLibraryComments";

/**
 * @link https://docs.oracle.com/en/java/javase/20/docs/api/java.base/java/lang/Long.html
 */
export class LongClass extends NumberClass {

    static isPrimitiveTypeWrapper: boolean = true;

    static __javaDeclarations: LibraryDeclarations = [
        {type: "declaration", signature: "class Long extends Number implements Comparable<Long>"},
        {type: "field", signature: "static final long MAX_VALUE", constantValue: Number.MAX_SAFE_INTEGER},
        {type: "field", signature: "static final long MIN_VALUE", constantValue: Number.MIN_SAFE_INTEGER},
        // for doubleValue(), floatValue(), intValue() and longValue() there are methods (if called for a Number variable containing a Long value) and templates
        // (if called fo Long variable). Offering templates to the compiler is only possible because the methods are final.

        {type: "method", signature: "public Long(long d)", native: LongClass.prototype._constructorLong},
        {type: "method", signature: "public final double doubleValue()", native: LongClass.prototype.doubleValue, template: "§1.value"},
        {type: "method", signature: "public final float floatValue()", native: LongClass.prototype.floatValue, template: "§1.value"},
        {type: "method", signature: "public final int intValue()", native: LongClass.prototype.intValue, template: "(§1.value | 0)"},
        {type: "method", signature: "public final long longValue()", native: LongClass.prototype.longValue, template: "§1.value"},
        {type: "method", signature: "public int compareTo(Long anotherLong)", java: LongClass.prototype._mj$compareTo$int$T},
        {type: "method", signature: "public static long parseLong(String s)", native: LongClass.parseLong, comment: JRC.longParseLongComment},
        {type: "method", signature: "public static long parseLong(String s, int radix)", native: LongClass.parseLong, comment: JRC.longParseLongComment},
        {type: "method", signature: "public static Long valueOf(long i)", native: LongClass.valueOf},
        {type: "method", signature: "public static Long valueOf(String s)", native: LongClass.valueOfString},
        {type: "method", signature: "public static Long valueOf(String s, int radix)", native: LongClass.valueOfString},
        {type: "method", signature: "public static int compare(long x, long y)", native: NumberClass.compareIntegral, constantFoldingFunction: (x, y) => NumberClass.compareIntegral(x, y), comment: JRC.integerCompareComment},
        {type: "method", signature: "public static long max(long a, long b)", native: LongClass.max, template: "Math.max(§1, §2)", constantFoldingFunction: (a, b) => Math.max(a, b), comment: JRC.mathMaxComment},
        {type: "method", signature: "public static long min(long a, long b)", native: LongClass.min, template: "Math.min(§1, §2)", constantFoldingFunction: (a, b) => Math.min(a, b), comment: JRC.mathMinComment},
        {type: "method", signature: "public static long sum(long a, long b)", native: LongClass.sum, template: "(§1 + §2)", constantFoldingFunction: (a, b) => a + b, comment: JRC.integerSumComment},
        {type: "method", signature: "public static int signum(long i)", native: LongClass.signum, template: "Math.sign(§1)", constantFoldingFunction: (i) => Math.sign(i), comment: JRC.integerSignumComment},
        {type: "method", signature: "public static string toString(long i)", native: LongClass.longToString, constantFoldingFunction: (i) => "" + i},
        {type: "method", signature: "public static string toBinaryString(long i)", native: LongClass.toBinaryString, comment: JRC.integerToBinaryStringComment},
        {type: "method", signature: "public static string toHexString(long i)", native: LongClass.toHexString, comment: JRC.integerToHexStringComment},
        {type: "method", signature: "public int hashCode()", native: LongClass.prototype._hashCode, comment: JRC.hashCodeComment},
    ]

    static type: NonPrimitiveType;

    constructor(i: number){
        super(i || 0);
    }

    _constructorLong(d: number) {
        this.value = d;
        return this;
    }

    _mj$compareTo$int$T(t: Thread, callback: CallableFunction, otherValue: LongClass){
        t.s.push(NumberClass.compareIntegral(this.value, otherValue.value));
        if(callback) callback();
        return;
    }

    /**
     * As in java: NumberFormatException if s isn't an integer in the given radix or out of the range of long. (long
     * values are javascript numbers: values above 2^53 aren't exact.)
     */
    static parseLong(s: StringClass | string | null, radix: number = 10): number {
        const str = s == null ? null : (typeof s === "string" ? s : s.value);
        if (str == null) throw new NumberFormatExceptionClass("Cannot parse null string");
        if (radix < 2 || radix > 36) throw new NumberFormatExceptionClass(`radix ${radix} out of range`);
        let digits = str.startsWith("-") || str.startsWith("+") ? str.substring(1) : str;
        let negative = str.startsWith("-");
        if (digits.length == 0) throw new NumberFormatExceptionClass(`For input string: "${str}"`);
        let value = 0n;
        let bigRadix = BigInt(radix);
        for (let c of digits.toLowerCase()) {
            let digit = Number.parseInt(c, 36);
            if (Number.isNaN(digit) || digit >= radix) throw new NumberFormatExceptionClass(`For input string: "${str}"`);
            value = value * bigRadix + BigInt(digit);
        }
        if (negative) value = -value;
        if (value > 9223372036854775807n || value < -9223372036854775808n) {
            throw new NumberFormatExceptionClass(`For input string: "${str}"`);
        }
        return Number(value);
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

    static signum(i: number): number {
        return Math.sign(i);
    }

    static longToString(i: number): string {
        return "" + i;
    }

    /** as in java: negative numbers as unsigned 64 bit values (two's complement) */
    static toBinaryString(i: number): string {
        return BigInt.asUintN(64, BigInt(Math.trunc(i))).toString(2);
    }

    static toHexString(i: number): string {
        return BigInt.asUintN(64, BigInt(Math.trunc(i))).toString(16);
    }

    _hashCode(): number {
        return Number(BigInt.asIntN(32, BigInt(Math.trunc(this.value)) ^ (BigInt(Math.trunc(this.value)) >> 32n)));
    }

    intValue(){
        return this.value | 0;      // low 32 bits
    }

    longValue(){
        return this.value;
    }

    floatValue(){
        return this.value;
    }

    doubleValue(){
        return this.value;
    }

    static valueOf(i: number){
        return new LongClass(i);
    }

    static valueOfString(s: StringClass | string, radix: number = 10): LongClass {
        return new LongClass(LongClass.parseLong(s, radix));
    }

}