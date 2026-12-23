import { CallbackFunction } from "../../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../../common/interpreter/Thread.ts";
import { JRC } from "../../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations, LibraryMethodDeclaration } from "../../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../../types/NonPrimitiveType.ts";
import { compareNaturally, compareWith, implementInterface } from "../../AsyncTools.ts";
import { ConsumerInterface } from "../../functional/ConsumerInterface.ts";
import { InterfaceClass } from "../../javalang/InterfaceClass.ts";
import { ClassCastExceptionClass } from "../../javalang/ClassCastExceptionClass.ts";
import { IllegalStateExceptionClass } from "../../javalang/IllegalStateException.ts";
import { NullPointerExceptionClass } from "../../javalang/NullPointerExceptionClass.ts";
import { ObjectClass, ObjectClassOrNull } from "../../javalang/ObjectClassStringClass.ts";
import { OptionalClass } from "../../javalang/OptionalClass.ts";
import { HashSetClass } from "../HashSetClass.ts";
import { AbstractStreamClass } from "./AbstractStreamClass.ts";
import { collectorSpecOf, unmodifiableCollections } from "./CollectorInterface.ts";
import { DoubleStreamClass, IntStreamClass, LongStreamClass } from "./PrimitiveStreamClass.ts";
import {
    ArraySource, DistinctStage, DropWhileStage, END, FilterStage, FlatMapStage, forEachElement, drainToArray,
    javaBiConsumer, javaBiFunction, javaConsumer, javaFunction, JavaComparison, LimitStage, MapMultiStage, MapStage,
    PeekStage, SkipStage, sortedStage, Stage, TakeWhileStage
} from "./StreamPipeline.ts";

/** Runtime names of the methods of functional interfaces */
export const FN = {
    predicate: "_mj$test$boolean$T",
    function: "_mj$apply$F$E",
    consumer: "_mj$accept$void$T",
    biConsumer: "_mj$accept$void$T$U",
    biFunction: "_mj$apply$R$T$U",
    supplier: "_mj$get$T$",
    comparator: "_mj$compare$int$T$T",
    toInt: "_mj$applyAsInt$int$T",
    toLong: "_mj$applyAsLong$long$T",
    toDouble: "_mj$applyAsDouble$double$T",
    intFunction: "_mj$apply$R$int",
    runnable: "_mj$run$void$",
}

/**
 * Natural ordering for sorted(): as in java, elements which aren't Comparable lead to a ClassCastException
 */
export const naturalOrder: JavaComparison = (t, a, b, callback) => {
    for (let e of [a, b]) {
        if (e != null && typeof e == "object" && typeof e._mj$compareTo$int$T != "function") {
            throw new ClassCastExceptionClass(`class ${e.getClassName?.() ?? "?"} cannot be cast to class java.lang.Comparable`);
        }
    }
    compareNaturally(t, a, b, callback);
}

export function comparison(comparator: any): JavaComparison {
    if (comparator == null) return naturalOrder;
    return (t, a, b, callback) => compareWith(t, comparator, a, b, callback);
}

type Kind = "native" | "java";

/**
 * The instance methods of Stream<T>: [signature, name of the implementation in SystemStreamClass, calling convention,
 * comment]. The interface Stream and the class SystemStream (which implements it) declare them with the same
 * signatures, so their runtime names are the same.
 */
const streamMethods: [string, string, Kind, () => string][] = [
    // intermediate operations: they only build the pipeline, so they don't call java methods (native)
    ["Stream<T> filter(Predicate<? super T> predicate)", "_filter", "native", JRC.streamFilterComment],
    ["<R> Stream<R> map(Function<? super T, ? extends R> mapper)", "_map", "native", JRC.streamMapComment],
    ["IntStream mapToInt(ToIntFunction<? super T> mapper)", "_mapToInt", "native", JRC.streamMapComment],
    ["LongStream mapToLong(ToLongFunction<? super T> mapper)", "_mapToLong", "native", JRC.streamMapComment],
    ["DoubleStream mapToDouble(ToDoubleFunction<? super T> mapper)", "_mapToDouble", "native", JRC.streamMapComment],
    ["<R> Stream<R> flatMap(Function<? super T, ? extends Stream<? extends R>> mapper)", "_flatMap", "native", JRC.streamFlatMapComment],
    ["IntStream flatMapToInt(Function<? super T, ? extends IntStream> mapper)", "_flatMapToInt", "native", JRC.streamFlatMapComment],
    ["LongStream flatMapToLong(Function<? super T, ? extends LongStream> mapper)", "_flatMapToLong", "native", JRC.streamFlatMapComment],
    ["DoubleStream flatMapToDouble(Function<? super T, ? extends DoubleStream> mapper)", "_flatMapToDouble", "native", JRC.streamFlatMapComment],
    ["<R> Stream<R> mapMulti(BiConsumer<? super T, ? super Consumer<R>> mapper)", "_mapMulti", "native", JRC.streamMapMultiComment],
    ["Stream<T> distinct()", "_distinct", "native", JRC.streamDistinctComment],
    ["Stream<T> sorted()", "_sorted", "native", JRC.streamSortedComment],
    ["Stream<T> sorted(Comparator<? super T> comparator)", "_sortedWithComparator", "native", JRC.streamSortedWithComparatorComment],
    ["Stream<T> peek(Consumer<? super T> action)", "_peek", "native", JRC.streamPeekComment],
    ["Stream<T> limit(long maxSize)", "_limit", "native", JRC.streamLimitComment],
    ["Stream<T> skip(long n)", "_skip", "native", JRC.streamSkipComment],
    ["Stream<T> takeWhile(Predicate<? super T> predicate)", "_takeWhile", "native", JRC.streamTakeWhileComment],
    ["Stream<T> dropWhile(Predicate<? super T> predicate)", "_dropWhile", "native", JRC.streamDropWhileComment],
    ["Stream<T> parallel()", "_parallel", "native", JRC.streamParallelComment],
    ["Stream<T> sequential()", "_sequential", "native", JRC.streamSequentialComment],
    ["Stream<T> unordered()", "_unordered", "native", JRC.streamUnorderedComment],
    ["Stream<T> onClose(Runnable closeHandler)", "_onClose", "native", JRC.streamOnCloseComment],
    ["boolean isParallel()", "_isParallel", "native", JRC.streamIsParallelComment],
    ["Iterator<T> iterator()", "_iterator", "native", JRC.streamIteratorComment],

    // terminal operations
    ["void forEach(Consumer<? super T> action)", "_forEach", "java", JRC.streamForEachComment],
    ["void forEachOrdered(Consumer<? super T> action)", "_forEach", "java", JRC.streamForEachComment],
    ["Object[] toArray()", "_toArray", "java", JRC.streamToArrayComment],
    ["<A> A[] toArray(IntFunction<A[]> generator)", "_toArrayWithGenerator", "java", JRC.streamToArrayWithGeneratorComment],
    ["T reduce(T identity, BinaryOperator<T> accumulator)", "_reduce", "java", JRC.streamReduceComment],
    ["Optional<T> reduce(BinaryOperator<T> accumulator)", "_reduceToOptional", "java", JRC.streamReduceToOptionalComment],
    ["<U> U reduce(U identity, BiFunction<U, ? super T, U> accumulator, BinaryOperator<U> combiner)", "_reduceWithCombiner", "java", JRC.streamReduceWithCombinerComment],
    ["<R, A> R collect(Collector<? super T, A, R> collector)", "_collect", "java", JRC.streamCollectComment],
    ["<R> R collect(Supplier<R> supplier, BiConsumer<R, ? super T> accumulator, BiConsumer<R, R> combiner)", "_collectWithSupplier", "java", JRC.streamCollectWithSupplierComment],
    ["List<T> toList()", "_toList", "java", JRC.streamToListComment],
    ["Optional<T> min(Comparator<? super T> comparator)", "_min", "java", JRC.streamMinComment],
    ["Optional<T> max(Comparator<? super T> comparator)", "_max", "java", JRC.streamMaxComment],
    ["long count()", "_count", "java", JRC.streamCountComment],
    ["boolean anyMatch(Predicate<? super T> predicate)", "_anyMatch", "java", JRC.streamAnyMatchComment],
    ["boolean allMatch(Predicate<? super T> predicate)", "_allMatch", "java", JRC.streamAllMatchComment],
    ["boolean noneMatch(Predicate<? super T> predicate)", "_noneMatch", "java", JRC.streamNoneMatchComment],
    ["Optional<T> findFirst()", "_findFirst", "java", JRC.streamFindFirstComment],
    ["Optional<T> findAny()", "_findFirst", "java", JRC.streamFindAnyComment],
    ["void close()", "_close", "java", JRC.streamCloseComment],
];

/**
 * Declarations of the instance methods of Stream: with implementations (prototype of SystemStreamClass) or without
 * (interface Stream)
 */
export function streamMethodDeclarations(implementation?: any): LibraryMethodDeclaration[] {
    return streamMethods.map(([signature, name, kind, comment]) => {
        let declaration: LibraryMethodDeclaration = { type: "method", signature, comment };
        if (implementation) declaration[kind] = implementation[name];
        return declaration;
    });
}

/**
 * The streams of objects (java.util.stream.Stream<T>). Stream is an interface (StreamInterface), this class
 * implements it. See AbstractStreamClass and StreamPipeline.
 */
export class SystemStreamClass extends AbstractStreamClass {

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "private class SystemStream<T> implements Stream<T>", comment: JRC.streamInterfaceComment },
        ...streamMethodDeclarations(SystemStreamClass.prototype),
        { type: "method", signature: "String toString()", native: SystemStreamClass.prototype._toString, comment: JRC.objectToStringComment },
    ]

    static type: NonPrimitiveType;

    /**
     * @param source elements or stage of the stream. Elements may be given by a function which is called when the
     *          stream is used (late binding, see ArraySource)
     */
    constructor(source: any[] | (() => any[]) | Stage, state?: any) {
        super(source instanceof Stage ? source : new ArraySource(source), state);
    }

    private next(stage: Stage): SystemStreamClass {
        return this.derive(SystemStreamClass, stage);
    }

    // ------------------------------------- intermediate operations -------------------------------------

    _filter(predicate: any): SystemStreamClass {
        let f = javaFunction(predicate, FN.predicate);
        return this.next(new FilterStage(this.takeStage(), f));
    }

    _map(mapper: any): SystemStreamClass {
        let f = javaFunction(mapper, FN.function);
        return this.next(new MapStage(this.takeStage(), f));
    }

    _mapToInt(mapper: any): IntStreamClass {
        let f = javaFunction(mapper, FN.toInt);
        return this.derive(IntStreamClass, new MapStage(this.takeStage(), f));
    }

    _mapToLong(mapper: any): LongStreamClass {
        let f = javaFunction(mapper, FN.toLong);
        return this.derive(LongStreamClass, new MapStage(this.takeStage(), f));
    }

    _mapToDouble(mapper: any): DoubleStreamClass {
        let f = javaFunction(mapper, FN.toDouble);
        return this.derive(DoubleStreamClass, new MapStage(this.takeStage(), f));
    }

    /** stage of flatMap: mapper gives a stream for each element */
    private flatMapStage(mapper: any): Stage {
        let f = javaFunction(mapper, FN.function);
        return new FlatMapStage(this.takeStage(), (t, value, callback) => {
            f(t, value, (stream) => callback(AbstractStreamClass.stageOf(stream)));
        });
    }

    _flatMap(mapper: any): SystemStreamClass {
        return this.next(this.flatMapStage(mapper));
    }

    _flatMapToInt(mapper: any): IntStreamClass {
        return this.derive(IntStreamClass, this.flatMapStage(mapper));
    }

    _flatMapToLong(mapper: any): LongStreamClass {
        return this.derive(LongStreamClass, this.flatMapStage(mapper));
    }

    _flatMapToDouble(mapper: any): DoubleStreamClass {
        return this.derive(DoubleStreamClass, this.flatMapStage(mapper));
    }

    _mapMulti(mapper: any): SystemStreamClass {
        let f = javaBiConsumer(mapper, FN.biConsumer);
        return this.next(new MapMultiStage(this.takeStage(), (t, value, emit, done) => {
            let consumer = implementInterface(ConsumerInterface, {
                _mj$accept$void$T: (t: Thread, callback: CallbackFunction, v: any) => {
                    emit(v);
                    if (callback) callback();
                }
            });
            f(t, value, consumer, () => done());
        }));
    }

    /** as in java, elements are compared with equals (and hashCode) */
    _distinct(): SystemStreamClass {
        let seen = new HashSetClass();
        return this.next(new DistinctStage(this.takeStage(), (t, value, callback) => {
            seen._mj$add$boolean$E(t, () => callback(t.s.pop()), value);
        }));
    }

    _sorted(): SystemStreamClass {
        return this.next(sortedStage(this.takeStage(), naturalOrder));
    }

    _sortedWithComparator(comparator: any): SystemStreamClass {
        return this.next(sortedStage(this.takeStage(), comparison(comparator)));
    }

    _peek(action: any): SystemStreamClass {
        let f = javaConsumer(action, FN.consumer);
        return this.next(new PeekStage(this.takeStage(), f));
    }

    _limit(maxSize: number): SystemStreamClass {
        AbstractStreamClass.checkNotNegative(maxSize);
        return this.next(new LimitStage(this.takeStage(), maxSize));
    }

    _skip(n: number): SystemStreamClass {
        AbstractStreamClass.checkNotNegative(n);
        return this.next(new SkipStage(this.takeStage(), n));
    }

    _takeWhile(predicate: any): SystemStreamClass {
        let f = javaFunction(predicate, FN.predicate);
        return this.next(new TakeWhileStage(this.takeStage(), f));
    }

    _dropWhile(predicate: any): SystemStreamClass {
        let f = javaFunction(predicate, FN.predicate);
        return this.next(new DropWhileStage(this.takeStage(), f));
    }

    _iterator() {
        return this.iteratorImpl(value => value);
    }

    // ------------------------------------- terminal operations -------------------------------------

    _forEach(t: Thread, callback: CallbackFunction, action: any) {
        this.forEachImpl(t, callback, javaConsumer(action, FN.consumer));
    }

    _toArray(t: Thread, callback: CallbackFunction) {
        drainToArray(t, this.takeStage(), (elements) => {
            t.s.push(elements);
            if (callback) callback();
        });
    }

    /**
     * toArray(String[]::new): generator creates the array. For a String array it gets a view of the array (see
     * StringArrayView), which stores String objects as javascript strings.
     */
    _toArrayWithGenerator(t: Thread, callback: CallbackFunction, generator: any) {
        if (generator == null) throw new NullPointerExceptionClass();
        drainToArray(t, this.takeStage(), (elements) => {
            generator[FN.intFunction](t, () => {
                let array: any[] = t.s.pop();
                if (array == null) throw new NullPointerExceptionClass();
                if (array.length != elements.length) {
                    throw new IllegalStateExceptionClass(`Begin size ${elements.length} is not equal to fixed size ${array.length}`);
                }
                for (let i = 0; i < elements.length; i++) array[i] = elements[i];
                t.s.push(array);
                if (callback) callback();
            }, elements.length);
        });
    }

    _reduce(t: Thread, callback: CallbackFunction, identity: any, accumulator: any) {
        this.reduceImpl(t, callback, identity, javaBiFunction(accumulator, FN.biFunction));
    }

    _reduceToOptional(t: Thread, callback: CallbackFunction, accumulator: any) {
        this.reduceWithoutIdentityImpl(t, callback, javaBiFunction(accumulator, FN.biFunction), optionalOf);
    }

    _reduceWithCombiner(t: Thread, callback: CallbackFunction, identity: any, accumulator: any, combiner: any) {
        if (combiner == null) throw new NullPointerExceptionClass();
        this.reduceImpl(t, callback, identity, javaBiFunction(accumulator, FN.biFunction));
    }

    _collect(t: Thread, callback: CallbackFunction, collector: any) {
        let spec = collectorSpecOf(collector);
        let stage = this.takeStage();
        spec.begin(t, (accumulator) => {
            forEachElement(t, stage, (value, next) => {
                spec.accumulate(t, accumulator, value, (a) => {
                    accumulator = a;
                    next();
                });
            }, () => {
                spec.finish(t, accumulator, (result) => {
                    t.s.push(result);
                    if (callback) callback();
                });
            });
        });
    }

    _collectWithSupplier(t: Thread, callback: CallbackFunction, supplier: any, accumulator: any, combiner: any) {
        if (combiner == null) throw new NullPointerExceptionClass();
        this.collectWithSupplierImpl(t, callback, supplier, javaBiConsumer(accumulator, FN.biConsumer));
    }

    /** as in java: an unmodifiable list which may contain null */
    _toList(t: Thread, callback: CallbackFunction) {
        drainToArray(t, this.takeStage(), (elements) => {
            t.s.push(unmodifiableCollections.list(elements));
            if (callback) callback();
        });
    }

    /** as BinaryOperator.minBy/maxBy: the first of several smallest/greatest elements */
    private extremum(t: Thread, callback: CallbackFunction, comparator: any, max: boolean) {
        if (comparator == null) throw new NullPointerExceptionClass();
        let compare = comparison(comparator);
        this.reduceWithoutIdentityImpl(t, callback, (t, a, b, cb) => {
            compare(t, a, b, (result) => cb(max ? (result >= 0 ? a : b) : (result <= 0 ? a : b)));
        }, optionalOf);
    }

    _min(t: Thread, callback: CallbackFunction, comparator: any) {
        this.extremum(t, callback, comparator, false);
    }

    _max(t: Thread, callback: CallbackFunction, comparator: any) {
        this.extremum(t, callback, comparator, true);
    }

    _count(t: Thread, callback: CallbackFunction) {
        this.countImpl(t, callback);
    }

    _anyMatch(t: Thread, callback: CallbackFunction, predicate: any) {
        this.matchImpl(t, callback, javaFunction(predicate, FN.predicate), "any");
    }

    _allMatch(t: Thread, callback: CallbackFunction, predicate: any) {
        this.matchImpl(t, callback, javaFunction(predicate, FN.predicate), "all");
    }

    _noneMatch(t: Thread, callback: CallbackFunction, predicate: any) {
        this.matchImpl(t, callback, javaFunction(predicate, FN.predicate), "none");
    }

    _findFirst(t: Thread, callback: CallbackFunction) {
        this.findFirstImpl(t, callback, optionalOf);
    }

}

/**
 * Optional of the result of a terminal operation: empty for END, as in java a NullPointerException for null
 */
function optionalOf(value: any): OptionalClass {
    if (value === END) return OptionalClass.create(null);
    if (value == null) throw new NullPointerExceptionClass();
    return OptionalClass.create(value);
}

/**
 * Stream.Builder<T>: elements are added one after another, then build() returns the stream.
 */
export class StreamBuilderInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface Stream.Builder<T> extends Consumer<T>", comment: JRC.streamBuilderInterfaceComment },
        { type: "method", signature: "void accept(T t)", comment: JRC.streamBuilderAddComment },
        { type: "method", signature: "Stream.Builder<T> add(T t)", comment: JRC.streamBuilderAddComment },
        { type: "method", signature: "Stream<T> build()", comment: JRC.streamBuilderBuildComment },
    ]

    static type: NonPrimitiveType;
}

export class SystemStreamBuilderClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "private class SystemStreamBuilder<T> implements Stream.Builder<T>", comment: JRC.streamBuilderInterfaceComment },
        { type: "method", signature: "void accept(T t)", native: SystemStreamBuilderClass.prototype._accept, comment: JRC.streamBuilderAddComment },
        { type: "method", signature: "Stream.Builder<T> add(T t)", native: SystemStreamBuilderClass.prototype._add, comment: JRC.streamBuilderAddComment },
        { type: "method", signature: "Stream<T> build()", native: SystemStreamBuilderClass.prototype._build, comment: JRC.streamBuilderBuildComment },
    ]

    static type: NonPrimitiveType;

    private elements: ObjectClassOrNull[] = [];
    private built = false;

    private check() {
        if (this.built) throw new IllegalStateExceptionClass();
    }

    _accept(element: ObjectClassOrNull) {
        this.check();
        this.elements.push(element);
    }

    _add(element: ObjectClassOrNull): SystemStreamBuilderClass {
        this._accept(element);
        return this;
    }

    _build(): SystemStreamClass {
        this.check();
        this.built = true;
        return new SystemStreamClass(this.elements);
    }
}
