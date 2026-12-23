import { CallbackFunction } from "../../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../../common/interpreter/Thread.ts";
import { JRC } from "../../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations, LibraryMethodDeclaration } from "../../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../../types/NonPrimitiveType.ts";
import { NullPointerExceptionClass } from "../../javalang/NullPointerExceptionClass.ts";
import { ObjectClass } from "../../javalang/ObjectClassStringClass.ts";
import { OptionalDoubleClass, OptionalIntClass, OptionalLongClass, OptionalPrimitiveClass } from "../../javalang/OptionalPrimitives.ts";
import { doubleKind, fillTemplate, intKind, longKind, PrimitiveKind } from "../../javalang/PrimitiveKinds.ts";
import { CompensatedSum, DoubleSummaryStatisticsClass, IntSummaryStatisticsClass, LongSummaryStatisticsClass, SummaryStatisticsClass } from "../../javalang/SummaryStatistics.ts";
import { DoubleClass } from "../../primitiveTypes/wrappers/DoubleClass.ts";
import { IntegerClass } from "../../primitiveTypes/wrappers/IntegerClass.ts";
import { LongClass } from "../../primitiveTypes/wrappers/LongClass.ts";
import { AbstractStreamClass } from "./AbstractStreamClass.ts";
import {
    ArraySource, BufferStage, ConcatSource, ConvertStage, DistinctStage, DropWhileStage, END, FilterStage, FlatMapStage,
    forEachElement, drainToArray, GenerateSource, IterateSource, javaBiConsumer, javaBiFunction, javaConsumer,
    javaFunction, javaSupplier, LimitStage, MapStage, PeekStage, RangeSource, SkipStage, Stage, TakeWhileStage
} from "./StreamPipeline.ts";
import { SystemStreamClass } from "./SystemStreamClass.ts";

type Kind = "native" | "java" | "static";

/**
 * Methods of IntStream, LongStream and DoubleStream: [signature template (see fillTemplate), implementation, calling
 * convention, comment, only for these primitive types].
 */
const primitiveStreamMethods: [string, string, Kind, () => string, string[]?][] = [
    ["private $NStream()", "_constructor", "native", JRC.primitiveStreamClassComment],

    ["static $NStream empty()", "_empty", "static", JRC.streamEmptyComment],
    ["static $NStream of($p t)", "_ofSingle", "static", JRC.streamOfComment],
    ["static $NStream of($p... values)", "_of", "static", JRC.streamOfComment],
    ["static $NStream iterate($p seed, $NUnaryOperator f)", "_iterate", "static", JRC.streamIterateComment],
    ["static $NStream iterate($p seed, $NPredicate hasNext, $NUnaryOperator next)", "_iterateWithCondition", "static", JRC.streamIterateWithConditionComment],
    ["static $NStream generate($NSupplier s)", "_generate", "static", JRC.streamGenerateComment],
    ["static $NStream concat($NStream a, $NStream b)", "_concat", "static", JRC.streamConcatComment],
    ["static $NStream range($p startInclusive, $p endExclusive)", "_range", "static", JRC.intStreamRangeComment, ["int", "long"]],
    ["static $NStream rangeClosed($p startInclusive, $p endInclusive)", "_rangeClosed", "static", JRC.intStreamRangeClosedComment, ["int", "long"]],

    // intermediate operations: they only build the pipeline (native)
    ["$NStream filter($NPredicate predicate)", "_filter", "native", JRC.streamFilterComment],
    ["$NStream map($NUnaryOperator mapper)", "_map", "native", JRC.streamMapComment],
    ["<U> Stream<U> mapToObj($NFunction<? extends U> mapper)", "_mapToObj", "native", JRC.streamMapComment],
    ["IntStream mapToInt($NToIntFunction mapper)", "_mapToInt", "native", JRC.streamMapComment, ["long", "double"]],
    ["LongStream mapToLong($NToLongFunction mapper)", "_mapToLong", "native", JRC.streamMapComment, ["int", "double"]],
    ["DoubleStream mapToDouble($NToDoubleFunction mapper)", "_mapToDouble", "native", JRC.streamMapComment, ["int", "long"]],
    ["LongStream asLongStream()", "_asLongStream", "native", JRC.primitiveStreamAsLongStreamComment, ["int"]],
    ["DoubleStream asDoubleStream()", "_asDoubleStream", "native", JRC.primitiveStreamAsDoubleStreamComment, ["int", "long"]],
    ["$NStream flatMap($NFunction<? extends $NStream> mapper)", "_flatMap", "native", JRC.streamFlatMapComment],
    ["Stream<$W> boxed()", "_boxed", "native", JRC.intStreamBoxedComment],
    ["$NStream distinct()", "_distinct", "native", JRC.streamDistinctComment],
    ["$NStream sorted()", "_sorted", "native", JRC.streamSortedComment],
    ["$NStream peek($NConsumer action)", "_peek", "native", JRC.streamPeekComment],
    ["$NStream limit(long maxSize)", "_limit", "native", JRC.streamLimitComment],
    ["$NStream skip(long n)", "_skip", "native", JRC.streamSkipComment],
    ["$NStream takeWhile($NPredicate predicate)", "_takeWhile", "native", JRC.streamTakeWhileComment],
    ["$NStream dropWhile($NPredicate predicate)", "_dropWhile", "native", JRC.streamDropWhileComment],
    ["$NStream parallel()", "_parallel", "native", JRC.streamParallelComment],
    ["$NStream sequential()", "_sequential", "native", JRC.streamSequentialComment],
    ["$NStream unordered()", "_unordered", "native", JRC.streamUnorderedComment],
    ["$NStream onClose(Runnable closeHandler)", "_onClose", "native", JRC.streamOnCloseComment],
    ["boolean isParallel()", "_isParallel", "native", JRC.streamIsParallelComment],
    ["Iterator<$W> iterator()", "_iterator", "native", JRC.streamIteratorComment],
    ["String toString()", "_toString", "native", JRC.objectToStringComment],

    // terminal operations
    ["void forEach($NConsumer action)", "_forEach", "java", JRC.streamForEachComment],
    ["void forEachOrdered($NConsumer action)", "_forEach", "java", JRC.streamForEachComment],
    ["$p[] toArray()", "_toArray", "java", JRC.streamToArrayComment],
    ["$p reduce($p identity, $NBinaryOperator op)", "_reduce", "java", JRC.streamReduceComment],
    ["Optional$N reduce($NBinaryOperator op)", "_reduceToOptional", "java", JRC.streamReduceToOptionalComment],
    ["<R> R collect(Supplier<R> supplier, Obj$NConsumer<R> accumulator, BiConsumer<R, R> combiner)", "_collect", "java", JRC.streamCollectWithSupplierComment],
    ["$p sum()", "_sum", "java", JRC.intStreamSumComment],
    ["Optional$N min()", "_min", "java", JRC.primitiveStreamMinComment],
    ["Optional$N max()", "_max", "java", JRC.primitiveStreamMaxComment],
    ["long count()", "_count", "java", JRC.streamCountComment],
    ["OptionalDouble average()", "_average", "java", JRC.primitiveStreamAverageComment],
    ["$NSummaryStatistics summaryStatistics()", "_summaryStatistics", "java", JRC.primitiveStreamSummaryStatisticsComment],
    ["boolean anyMatch($NPredicate predicate)", "_anyMatch", "java", JRC.streamAnyMatchComment],
    ["boolean allMatch($NPredicate predicate)", "_allMatch", "java", JRC.streamAllMatchComment],
    ["boolean noneMatch($NPredicate predicate)", "_noneMatch", "java", JRC.streamNoneMatchComment],
    ["Optional$N findFirst()", "_findFirst", "java", JRC.streamFindFirstComment],
    ["Optional$N findAny()", "_findFirst", "java", JRC.streamFindAnyComment],
    ["void close()", "_close", "java", JRC.streamCloseComment],
];

/** Double.compare: -0.0 < 0.0, NaN is greater than everything */
function compareDoubles(a: number, b: number): number {
    if (a < b) return -1;
    if (a > b) return 1;
    if (a == b) return a == 0 ? (Object.is(a, -0) ? (Object.is(b, -0) ? 0 : -1) : (Object.is(b, -0) ? 1 : 0)) : 0;
    return Number.isNaN(a) ? (Number.isNaN(b) ? 0 : 1) : -1;
}

/**
 * IntStream, LongStream and DoubleStream (in java interfaces, here final classes without public constructor). They
 * share this implementation; the declarations are generated for each type from primitiveStreamMethods.
 * Values are javascript numbers; int results of sum() wrap around as in java, long values are exact up to 2^53 only.
 */
export abstract class PrimitiveStreamClass extends AbstractStreamClass {

    static declarationsFor(kind: PrimitiveKind, klass: any): LibraryDeclarations {
        let methods: LibraryMethodDeclaration[] = primitiveStreamMethods
            .filter(([, , , , only]) => !only || only.includes(kind.primitive))
            .map(([template, name, convention, comment]) => {
                let signature = fillTemplate(template, kind);
                switch (convention) {
                    case "static": return { type: "method", signature, native: klass[name], comment };
                    case "native": return { type: "method", signature, native: klass.prototype[name], comment };
                    case "java": return { type: "method", signature, java: klass.prototype[name], comment };
                }
            });
        return [
            { type: "declaration", signature: fillTemplate("final class $NStream", kind), comment: JRC.primitiveStreamClassComment },
            ...methods
        ];
    }

    /**
     * @param source values or stage of the stream
     */
    constructor(source: number[] | Stage, state?: any) {
        super(source instanceof Stage ? source : new ArraySource(source), state);
    }

    abstract kind(): PrimitiveKind;

    /** boxed value: Integer, Long, Double */
    abstract box(value: number): ObjectClass;

    abstract createOptional(value: number | undefined): OptionalPrimitiveClass;

    abstract createStatistics(): SummaryStatisticsClass;

    /** sum as java computes it (int: with overflow, double: with compensation) */
    protected abstract sumOf(t: Thread, stage: Stage, callback: (sum: number) => void): void;

    /** runtime name of the method of the functional interface $N<suffix> (e.g. IntPredicate) */
    private fn(method: "test" | "unary" | "binary" | "function" | "consumer" | "supplier" | "objConsumer"): string {
        let { primitive: p, name: n } = this.kind();
        switch (method) {
            case "test": return `_mj$test$boolean$${p}`;
            case "unary": return `_mj$applyAs${n}$${p}$${p}`;
            case "binary": return `_mj$applyAs${n}$${p}$${p}$${p}`;
            case "function": return `_mj$apply$R$${p}`;
            case "consumer": return `_mj$accept$void$${p}`;
            case "supplier": return `_mj$getAs${n}$${p}$`;
            case "objConsumer": return `_mj$accept$void$T$${p}`;
        }
    }

    /** runtime name of the method of <this type>To<target>Function, e.g. applyAsLong of IntToLongFunction */
    private conversionFn(target: PrimitiveKind): string {
        return `_mj$applyAs${target.name}$${target.primitive}$${this.kind().primitive}`;
    }

    private same(stage: Stage): this {
        return this.derive(<any>this.constructor, stage);
    }

    _constructor() {
        return this;
    }

    // ------------------------------------- static methods (called with the class as this) -------------------------------------

    static _empty(this: any): PrimitiveStreamClass {
        return new this([]);
    }

    static _ofSingle(this: any, value: number): PrimitiveStreamClass {
        return new this([value]);
    }

    static _of(this: any, values: number[]): PrimitiveStreamClass {
        if (values == null) throw new NullPointerExceptionClass();
        return new this(values.slice());
    }

    static _iterate(this: any, seed: number, f: any): PrimitiveStreamClass {
        let kind: PrimitiveKind = this.prototype.kind();
        return new this(new IterateSource(seed, javaFunction(f, `_mj$applyAs${kind.name}$${kind.primitive}$${kind.primitive}`)));
    }

    static _iterateWithCondition(this: any, seed: number, hasNext: any, next: any): PrimitiveStreamClass {
        let kind: PrimitiveKind = this.prototype.kind();
        return new this(new IterateSource(seed, javaFunction(next, `_mj$applyAs${kind.name}$${kind.primitive}$${kind.primitive}`),
            javaFunction(hasNext, `_mj$test$boolean$${kind.primitive}`)));
    }

    static _generate(this: any, supplier: any): PrimitiveStreamClass {
        let kind: PrimitiveKind = this.prototype.kind();
        return new this(new GenerateSource(javaSupplier(supplier, `_mj$getAs${kind.name}$${kind.primitive}$`)));
    }

    static _concat(this: any, a: any, b: any): PrimitiveStreamClass {
        if (a == null || b == null) throw new NullPointerExceptionClass();
        return new this(new ConcatSource(AbstractStreamClass.stageOf(a)!, AbstractStreamClass.stageOf(b)!));
    }

    static _range(this: any, startInclusive: number, endExclusive: number): PrimitiveStreamClass {
        return new this(new RangeSource(startInclusive, endExclusive));
    }

    static _rangeClosed(this: any, startInclusive: number, endInclusive: number): PrimitiveStreamClass {
        return new this(new RangeSource(startInclusive, endInclusive + 1));
    }

    // ------------------------------------- intermediate operations -------------------------------------

    _filter(predicate: any): this {
        let f = javaFunction(predicate, this.fn("test"));
        return this.same(new FilterStage(this.takeStage(), f));
    }

    _map(mapper: any): this {
        let f = javaFunction(mapper, this.fn("unary"));
        return this.same(new MapStage(this.takeStage(), f));
    }

    _mapToObj(mapper: any): SystemStreamClass {
        let f = javaFunction(mapper, this.fn("function"));
        return this.derive(SystemStreamClass, new MapStage(this.takeStage(), f));
    }

    _mapToInt(mapper: any): IntStreamClass {
        let f = javaFunction(mapper, this.conversionFn(intKind));
        return this.derive(IntStreamClass, new MapStage(this.takeStage(), f));
    }

    _mapToLong(mapper: any): LongStreamClass {
        let f = javaFunction(mapper, this.conversionFn(longKind));
        return this.derive(LongStreamClass, new MapStage(this.takeStage(), f));
    }

    _mapToDouble(mapper: any): DoubleStreamClass {
        let f = javaFunction(mapper, this.conversionFn(doubleKind));
        return this.derive(DoubleStreamClass, new MapStage(this.takeStage(), f));
    }

    _asLongStream(): LongStreamClass {
        return this.derive(LongStreamClass, this.takeStage());
    }

    _asDoubleStream(): DoubleStreamClass {
        return this.derive(DoubleStreamClass, this.takeStage());
    }

    _flatMap(mapper: any): this {
        let f = javaFunction(mapper, this.fn("function"));
        return this.same(new FlatMapStage(this.takeStage(), (t, value, callback) => {
            f(t, value, (stream) => callback(AbstractStreamClass.stageOf(stream)));
        }));
    }

    _boxed(): SystemStreamClass {
        return this.derive(SystemStreamClass, new ConvertStage(this.takeStage(), (value) => this.box(value)));
    }

    /** as in java (boxed values compared with equals): NaN occurs once, 0.0 and -0.0 are distinct */
    _distinct(): this {
        let seen = new Set<any>();
        return this.same(new DistinctStage(this.takeStage(), (t, value, callback) => {
            let key = Object.is(value, -0) ? "-0" : value;
            let isNew = !seen.has(key);
            seen.add(key);
            callback(isNew);
        }));
    }

    _sorted(): this {
        let compare = this.kind() == doubleKind ? compareDoubles : (a: number, b: number) => a - b;
        return this.same(new BufferStage(this.takeStage(), (t, elements, callback) => callback(elements.sort(compare)), true));
    }

    _peek(action: any): this {
        let f = javaConsumer(action, this.fn("consumer"));
        return this.same(new PeekStage(this.takeStage(), f));
    }

    _limit(maxSize: number): this {
        AbstractStreamClass.checkNotNegative(maxSize);
        return this.same(new LimitStage(this.takeStage(), maxSize));
    }

    _skip(n: number): this {
        AbstractStreamClass.checkNotNegative(n);
        return this.same(new SkipStage(this.takeStage(), n));
    }

    _takeWhile(predicate: any): this {
        let f = javaFunction(predicate, this.fn("test"));
        return this.same(new TakeWhileStage(this.takeStage(), f));
    }

    _dropWhile(predicate: any): this {
        let f = javaFunction(predicate, this.fn("test"));
        return this.same(new DropWhileStage(this.takeStage(), f));
    }

    _iterator() {
        return this.iteratorImpl(value => this.box(value));
    }

    // ------------------------------------- terminal operations -------------------------------------

    _forEach(t: Thread, callback: CallbackFunction, action: any) {
        this.forEachImpl(t, callback, javaConsumer(action, this.fn("consumer")));
    }

    _toArray(t: Thread, callback: CallbackFunction) {
        drainToArray(t, this.takeStage(), (elements) => {
            t.s.push(elements);
            if (callback) callback();
        });
    }

    _reduce(t: Thread, callback: CallbackFunction, identity: number, op: any) {
        this.reduceImpl(t, callback, identity, javaBiFunction(op, this.fn("binary")));
    }

    _reduceToOptional(t: Thread, callback: CallbackFunction, op: any) {
        this.reduceWithoutIdentityImpl(t, callback, javaBiFunction(op, this.fn("binary")),
            (value) => this.createOptional(value === END ? undefined : value));
    }

    _collect(t: Thread, callback: CallbackFunction, supplier: any, accumulator: any, combiner: any) {
        if (combiner == null) throw new NullPointerExceptionClass();
        this.collectWithSupplierImpl(t, callback, supplier, javaBiConsumer(accumulator, this.fn("objConsumer")));
    }

    _sum(t: Thread, callback: CallbackFunction) {
        this.sumOf(t, this.takeStage(), (sum) => {
            t.s.push(sum);
            if (callback) callback();
        });
    }

    private extremum(t: Thread, callback: CallbackFunction, max: boolean) {
        let result: number | undefined = undefined;
        forEachElement(t, this.takeStage(), (value, next) => {
            result = result === undefined ? value : (max ? Math.max(result, value) : Math.min(result, value));
            next();
        }, () => {
            t.s.push(this.createOptional(result));
            if (callback) callback();
        });
    }

    _min(t: Thread, callback: CallbackFunction) {
        this.extremum(t, callback, false);
    }

    _max(t: Thread, callback: CallbackFunction) {
        this.extremum(t, callback, true);
    }

    _count(t: Thread, callback: CallbackFunction) {
        this.countImpl(t, callback);
    }

    /** as in java: int and long values are summed up without overflow, double values with compensation */
    _average(t: Thread, callback: CallbackFunction) {
        let count = 0;
        let sum = 0;
        let compensatedSum = new CompensatedSum();
        let isDouble = this.kind() == doubleKind;
        forEachElement(t, this.takeStage(), (value, next) => {
            count++;
            if (isDouble) compensatedSum.add(value); else sum += value;
            next();
        }, () => {
            let average = count == 0 ? undefined : (isDouble ? compensatedSum.get() : sum) / count;
            t.s.push(OptionalDoubleClass.create(average));
            if (callback) callback();
        });
    }

    _summaryStatistics(t: Thread, callback: CallbackFunction) {
        let statistics = this.createStatistics();
        forEachElement(t, this.takeStage(), (value, next) => {
            statistics._accept(value);
            next();
        }, () => {
            t.s.push(statistics);
            if (callback) callback();
        });
    }

    _anyMatch(t: Thread, callback: CallbackFunction, predicate: any) {
        this.matchImpl(t, callback, javaFunction(predicate, this.fn("test")), "any");
    }

    _allMatch(t: Thread, callback: CallbackFunction, predicate: any) {
        this.matchImpl(t, callback, javaFunction(predicate, this.fn("test")), "all");
    }

    _noneMatch(t: Thread, callback: CallbackFunction, predicate: any) {
        this.matchImpl(t, callback, javaFunction(predicate, this.fn("test")), "none");
    }

    _findFirst(t: Thread, callback: CallbackFunction) {
        this.findFirstImpl(t, callback, (value) => this.createOptional(value === END ? undefined : value));
    }

}

/** sum of the elements of stage with the given addition */
function sumWith(t: Thread, stage: Stage, add: (sum: number, value: number) => number, callback: (sum: number) => void) {
    let sum = 0;
    forEachElement(t, stage, (value, next) => {
        sum = add(sum, value);
        next();
    }, () => callback(sum));
}

export class IntStreamClass extends PrimitiveStreamClass {
    static __javaDeclarations: LibraryDeclarations = PrimitiveStreamClass.declarationsFor(intKind, IntStreamClass);
    static type: NonPrimitiveType;

    kind(): PrimitiveKind { return intKind; }
    box(value: number): ObjectClass { return new IntegerClass(value); }
    createOptional(value: number | undefined): OptionalPrimitiveClass { return OptionalIntClass.create(value); }
    createStatistics(): SummaryStatisticsClass { return new IntSummaryStatisticsClass(); }

    protected sumOf(t: Thread, stage: Stage, callback: (sum: number) => void) {
        sumWith(t, stage, (sum, value) => (sum + value) | 0, callback);
    }
}

export class LongStreamClass extends PrimitiveStreamClass {
    static __javaDeclarations: LibraryDeclarations = PrimitiveStreamClass.declarationsFor(longKind, LongStreamClass);
    static type: NonPrimitiveType;

    kind(): PrimitiveKind { return longKind; }
    box(value: number): ObjectClass { return new LongClass(value); }
    createOptional(value: number | undefined): OptionalPrimitiveClass { return OptionalLongClass.create(value); }
    createStatistics(): SummaryStatisticsClass { return new LongSummaryStatisticsClass(); }

    protected sumOf(t: Thread, stage: Stage, callback: (sum: number) => void) {
        sumWith(t, stage, (sum, value) => sum + value, callback);
    }
}

export class DoubleStreamClass extends PrimitiveStreamClass {
    static __javaDeclarations: LibraryDeclarations = PrimitiveStreamClass.declarationsFor(doubleKind, DoubleStreamClass);
    static type: NonPrimitiveType;

    kind(): PrimitiveKind { return doubleKind; }
    box(value: number): ObjectClass { return new DoubleClass(value); }
    createOptional(value: number | undefined): OptionalPrimitiveClass { return OptionalDoubleClass.create(value); }
    createStatistics(): SummaryStatisticsClass { return new DoubleSummaryStatisticsClass(); }

    protected sumOf(t: Thread, stage: Stage, callback: (sum: number) => void) {
        let sum = new CompensatedSum();
        forEachElement(t, stage, (value, next) => {
            sum.add(value);
            next();
        }, () => callback(sum.get()));
    }
}
