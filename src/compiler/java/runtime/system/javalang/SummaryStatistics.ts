import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { LibraryDeclarations, LibraryMethodDeclaration } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { Formatter } from "../../../../../tools/formatter/Formatter.ts";
import { ObjectClass, StringClass } from "./ObjectClassStringClass.ts";
import { NullPointerExceptionClass } from "./NullPointerExceptionClass.ts";
import { doubleKind, fillTemplate, intKind, longKind, PrimitiveKind } from "./PrimitiveKinds.ts";

/**
 * Sum of double values with compensation (Kahan summation) as java's DoubleSummaryStatistics, DoubleStream.sum and
 * Collectors.summingDouble compute it, so the results are the same to the last digit.
 */
export class CompensatedSum {
    private sum = 0;
    private compensation = 0;
    /** without compensation, for infinite values */
    private simpleSum = 0;

    add(value: number) {
        let tmp = value - this.compensation;
        let velvel = this.sum + tmp;
        this.compensation = (velvel - this.sum) - tmp;
        this.sum = velvel;
        this.simpleSum += value;
    }

    get(): number {
        let tmp = this.sum - this.compensation;
        if (Number.isNaN(tmp) && !Number.isFinite(this.simpleSum) && !Number.isNaN(this.simpleSum)) return this.simpleSum;
        return tmp;
    }
}

function method(kind: PrimitiveKind, template: string, implementation: Function, comment: () => string): LibraryMethodDeclaration {
    return { type: "method", signature: fillTemplate(template, kind), native: implementation, comment };
}

/**
 * IntSummaryStatistics, LongSummaryStatistics, DoubleSummaryStatistics: count, sum, min, max and average of values.
 */
export abstract class SummaryStatisticsClass extends ObjectClass {

    static declarationsFor(kind: PrimitiveKind, klass: any): LibraryDeclarations {
        let p = klass.prototype;
        let sumType = kind == doubleKind ? "double" : "long";
        return [
            { type: "declaration", signature: fillTemplate("class $NSummaryStatistics implements $NConsumer", kind), comment: JRC.summaryStatisticsClassComment },
            method(kind, "$NSummaryStatistics()", p._constructor, JRC.summaryStatisticsConstructorComment),
            method(kind, "void accept($p value)", p._accept, JRC.summaryStatisticsAcceptComment),
            method(kind, "void combine($NSummaryStatistics other)", p._combine, JRC.summaryStatisticsCombineComment),
            method(kind, "long getCount()", p._getCount, JRC.summaryStatisticsGetCountComment),
            method(kind, sumType + " getSum()", p._getSum, JRC.summaryStatisticsGetSumComment),
            method(kind, "$p getMin()", p._getMin, JRC.summaryStatisticsGetMinComment),
            method(kind, "$p getMax()", p._getMax, JRC.summaryStatisticsGetMaxComment),
            method(kind, "double getAverage()", p._getAverage, JRC.summaryStatisticsGetAverageComment),
            method(kind, "String toString()", p._toString, JRC.objectToStringComment),
        ];
    }

    count = 0;
    min: number;
    max: number;

    abstract kind(): PrimitiveKind;

    _constructor() {
        return this;
    }

    abstract _accept(value: number): void;

    abstract _getSum(): number;

    _combine(other: SummaryStatisticsClass) {
        if (other == null) throw new NullPointerExceptionClass();
        this.combineWith(other);
    }

    protected combineWith(other: SummaryStatisticsClass) {
        this.count += other.count;
        this.min = Math.min(this.min, other.min);
        this.max = Math.max(this.max, other.max);
    }

    _getCount(): number {
        return this.count;
    }

    _getMin(): number {
        return this.min;
    }

    _getMax(): number {
        return this.max;
    }

    _getAverage(): number {
        return this.count > 0 ? this._getSum() / this.count : 0;
    }

    /** as in java, e.g. IntSummaryStatistics{count=3, sum=6, min=1, average=2.000000, max=3} (locale of Formatter) */
    _toString(): StringClass {
        let kind = this.kind();
        let f = kind == doubleKind ? "%f" : "%d";
        return new StringClass(Formatter.format(`%s{count=%d, sum=${f}, min=${f}, average=%f, max=${f}}`,
            kind.name + "SummaryStatistics", this.count, this._getSum(), this.min, this._getAverage(), this.max));
    }
}

export class IntSummaryStatisticsClass extends SummaryStatisticsClass {
    static __javaDeclarations: LibraryDeclarations = SummaryStatisticsClass.declarationsFor(intKind, IntSummaryStatisticsClass);
    static type: NonPrimitiveType;

    min = 2147483647;
    max = -2147483648;
    sum = 0;

    kind(): PrimitiveKind { return intKind; }

    _accept(value: number) {
        this.count++;
        this.sum += value;
        this.min = Math.min(this.min, value);
        this.max = Math.max(this.max, value);
    }

    _getSum(): number { return this.sum; }

    protected combineWith(other: IntSummaryStatisticsClass) {
        super.combineWith(other);
        this.sum += other.sum;
    }
}

export class LongSummaryStatisticsClass extends SummaryStatisticsClass {
    static __javaDeclarations: LibraryDeclarations = SummaryStatisticsClass.declarationsFor(longKind, LongSummaryStatisticsClass);
    static type: NonPrimitiveType;

    // Long.MAX_VALUE and Long.MIN_VALUE of this IDE (long values are javascript numbers)
    min = Number.MAX_SAFE_INTEGER;
    max = Number.MIN_SAFE_INTEGER;
    sum = 0;

    kind(): PrimitiveKind { return longKind; }

    _accept(value: number) {
        this.count++;
        this.sum += value;
        this.min = Math.min(this.min, value);
        this.max = Math.max(this.max, value);
    }

    _getSum(): number { return this.sum; }

    protected combineWith(other: LongSummaryStatisticsClass) {
        super.combineWith(other);
        this.sum += other.sum;
    }
}

export class DoubleSummaryStatisticsClass extends SummaryStatisticsClass {
    static __javaDeclarations: LibraryDeclarations = SummaryStatisticsClass.declarationsFor(doubleKind, DoubleSummaryStatisticsClass);
    static type: NonPrimitiveType;

    min = Infinity;
    max = -Infinity;
    sum = new CompensatedSum();

    kind(): PrimitiveKind { return doubleKind; }

    _accept(value: number) {
        this.count++;
        this.sum.add(value);
        this.min = Math.min(this.min, value);
        this.max = Math.max(this.max, value);
    }

    _getSum(): number { return this.sum.get(); }

    protected combineWith(other: DoubleSummaryStatisticsClass) {
        super.combineWith(other);
        this.sum.add(other.sum.get());
    }
}
