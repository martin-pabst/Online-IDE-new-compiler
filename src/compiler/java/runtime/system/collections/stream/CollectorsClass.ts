import { Thread } from "../../../../../common/interpreter/Thread.ts";
import { JRC } from "../../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations, LibraryMethodDeclaration } from "../../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../../types/NonPrimitiveType.ts";
import { asyncLoop, javaToString } from "../../AsyncTools.ts";
import { IllegalStateExceptionClass } from "../../javalang/IllegalStateException.ts";
import { NullPointerExceptionClass } from "../../javalang/NullPointerExceptionClass.ts";
import { ObjectClass, StringClass } from "../../javalang/ObjectClassStringClass.ts";
import { OptionalClass } from "../../javalang/OptionalClass.ts";
import { CompensatedSum, DoubleSummaryStatisticsClass, IntSummaryStatisticsClass, LongSummaryStatisticsClass, SummaryStatisticsClass } from "../../javalang/SummaryStatistics.ts";
import { BooleanClass } from "../../primitiveTypes/wrappers/BooleanClass.ts";
import { DoubleClass } from "../../primitiveTypes/wrappers/DoubleClass.ts";
import { IntegerClass } from "../../primitiveTypes/wrappers/IntegerClass.ts";
import { LongClass } from "../../primitiveTypes/wrappers/LongClass.ts";
import { ArrayListClass } from "../ArrayListClass.ts";
import { HashMapClass, mapEntries } from "../HashMapClass.ts";
import { HashSetClass } from "../HashSetClass.ts";
import { AbstractStreamClass } from "./AbstractStreamClass.ts";
import { CollectorSpec, collectorSpecOf, SystemCollectorClass, unmodifiableCollections } from "./CollectorInterface.ts";
import { END, forEachElement, javaBiFunction, javaFunction, JavaFunction, javaSupplier } from "./StreamPipeline.ts";
import { comparison, FN } from "./SystemStreamClass.ts";

function collector(spec: CollectorSpec): SystemCollectorClass {
    return new SystemCollectorClass(spec);
}

/** Collector whose steps don't call java methods */
function simpleCollector(begin: () => any, accumulate: (accumulator: any, element: any) => any, finish: (accumulator: any) => any): SystemCollectorClass {
    return collector({
        begin: (t, callback) => callback(begin()),
        accumulate: (t, a, element, callback) => callback(accumulate(a, element)),
        finish: (t, a, callback) => callback(finish(a)),
    });
}

/** Collector which applies mapper to each element and accumulates the results synchronously */
function mappingCollector(mapper: JavaFunction, begin: () => any, accumulate: (accumulator: any, value: any) => any, finish: (accumulator: any) => any): SystemCollectorClass {
    return collector({
        begin: (t, callback) => callback(begin()),
        accumulate: (t, a, element, callback) => mapper(t, element, (value) => callback(accumulate(a, value))),
        finish: (t, a, callback) => callback(finish(a)),
    });
}

/** value of a String parameter (String object or javascript string), NullPointerException for null */
function stringValue(s: any): string {
    if (s == null) throw new NullPointerExceptionClass();
    return typeof s == "string" ? s : s.value;
}

/** Map operations with the java calling convention: they work with each class implementing Map */
const mapGet = (t: Thread, map: any, key: any, callback: (value: any) => void) => map._mj$get$V$K(t, () => callback(t.s.pop()), key);
const mapPut = (t: Thread, map: any, key: any, value: any, callback: () => void) => map._mj$put$V$K$V(t, () => { t.s.pop(); callback(); }, key, value);
const mapRemove = (t: Thread, map: any, key: any, callback: () => void) => map._mj$remove$V$K(t, () => { t.s.pop(); callback(); }, key);

/** group of groupingBy: key and accumulator of the downstream collector */
type Group = { key: any, accumulator: any };

function method(signature: string, implementation: Function, comment: () => string): LibraryMethodDeclaration {
    return { type: "method", signature, native: implementation, comment };
}

/**
 * java.util.stream.Collectors. All methods create SystemCollector objects (see CollectorSpec); downstream collectors
 * are combined by combining their specs.
 * Deviations from java: joining accepts Strings only (there is no CharSequence), the maps of groupingBy, toMap and
 * partitioningBy are HashMaps of this IDE, whose order of iteration is the order of insertion.
 */
export class CollectorsClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "final class Collectors", comment: JRC.collectorsClassComment },
        { type: "method", signature: "private Collectors()", native: CollectorsClass.prototype._constructor },

        method("static <T> Collector<T, ?, List<T>> toList()", CollectorsClass._toList, JRC.collectorsToListComment),
        method("static <T> Collector<T, ?, List<T>> toUnmodifiableList()", CollectorsClass._toUnmodifiableList, JRC.collectorsToUnmodifiableListComment),
        method("static <T> Collector<T, ?, Set<T>> toSet()", CollectorsClass._toSet, JRC.collectorsToSetComment),
        method("static <T> Collector<T, ?, Set<T>> toUnmodifiableSet()", CollectorsClass._toUnmodifiableSet, JRC.collectorsToUnmodifiableSetComment),
        method("static <T, C extends Collection<T>> Collector<T, ?, C> toCollection(Supplier<C> collectionFactory)", CollectorsClass._toCollection, JRC.collectorsToCollectionComment),

        method("static Collector<String, ?, String> joining()", CollectorsClass._joining, JRC.collectorsJoiningComment),
        method("static Collector<String, ?, String> joining(String delimiter)", CollectorsClass._joining, JRC.collectorsJoiningComment),
        method("static Collector<String, ?, String> joining(String delimiter, String prefix, String suffix)", CollectorsClass._joining, JRC.collectorsJoiningComment),

        method("static <T> Collector<T, ?, Long> counting()", CollectorsClass._counting, JRC.collectorsCountingComment),
        method("static <T> Collector<T, ?, Integer> summingInt(ToIntFunction<? super T> mapper)", CollectorsClass._summingInt, JRC.collectorsSummingComment),
        method("static <T> Collector<T, ?, Long> summingLong(ToLongFunction<? super T> mapper)", CollectorsClass._summingLong, JRC.collectorsSummingComment),
        method("static <T> Collector<T, ?, Double> summingDouble(ToDoubleFunction<? super T> mapper)", CollectorsClass._summingDouble, JRC.collectorsSummingComment),
        method("static <T> Collector<T, ?, Double> averagingInt(ToIntFunction<? super T> mapper)", CollectorsClass._averagingInt, JRC.collectorsAveragingComment),
        method("static <T> Collector<T, ?, Double> averagingLong(ToLongFunction<? super T> mapper)", CollectorsClass._averagingLong, JRC.collectorsAveragingComment),
        method("static <T> Collector<T, ?, Double> averagingDouble(ToDoubleFunction<? super T> mapper)", CollectorsClass._averagingDouble, JRC.collectorsAveragingComment),
        method("static <T> Collector<T, ?, IntSummaryStatistics> summarizingInt(ToIntFunction<? super T> mapper)", CollectorsClass._summarizingInt, JRC.collectorsSummarizingComment),
        method("static <T> Collector<T, ?, LongSummaryStatistics> summarizingLong(ToLongFunction<? super T> mapper)", CollectorsClass._summarizingLong, JRC.collectorsSummarizingComment),
        method("static <T> Collector<T, ?, DoubleSummaryStatistics> summarizingDouble(ToDoubleFunction<? super T> mapper)", CollectorsClass._summarizingDouble, JRC.collectorsSummarizingComment),

        method("static <T> Collector<T, ?, Optional<T>> minBy(Comparator<? super T> comparator)", CollectorsClass._minBy, JRC.collectorsMinByComment),
        method("static <T> Collector<T, ?, Optional<T>> maxBy(Comparator<? super T> comparator)", CollectorsClass._maxBy, JRC.collectorsMaxByComment),
        method("static <T> Collector<T, ?, T> reducing(T identity, BinaryOperator<T> op)", CollectorsClass._reducing, JRC.collectorsReducingComment),
        method("static <T> Collector<T, ?, Optional<T>> reducing(BinaryOperator<T> op)", CollectorsClass._reducingToOptional, JRC.collectorsReducingComment),
        method("static <T, U> Collector<T, ?, U> reducing(U identity, Function<? super T, ? extends U> mapper, BinaryOperator<U> op)", CollectorsClass._reducingWithMapper, JRC.collectorsReducingComment),

        method("static <T, U, A, R> Collector<T, ?, R> mapping(Function<? super T, ? extends U> mapper, Collector<? super U, A, R> downstream)", CollectorsClass._mapping, JRC.collectorsMappingComment),
        method("static <T, A, R> Collector<T, ?, R> filtering(Predicate<? super T> predicate, Collector<? super T, A, R> downstream)", CollectorsClass._filtering, JRC.collectorsFilteringComment),
        method("static <T, U, A, R> Collector<T, ?, R> flatMapping(Function<? super T, ? extends Stream<? extends U>> mapper, Collector<? super U, A, R> downstream)", CollectorsClass._flatMapping, JRC.collectorsFlatMappingComment),
        method("static <T, A, R, RR> Collector<T, A, RR> collectingAndThen(Collector<T, A, R> downstream, Function<R, RR> finisher)", CollectorsClass._collectingAndThen, JRC.collectorsCollectingAndThenComment),
        method("static <T, R1, R2, R> Collector<T, ?, R> teeing(Collector<? super T, ?, R1> downstream1, Collector<? super T, ?, R2> downstream2, BiFunction<? super R1, ? super R2, R> merger)", CollectorsClass._teeing, JRC.collectorsTeeingComment),

        method("static <T, K> Collector<T, ?, Map<K, List<T>>> groupingBy(Function<? super T, ? extends K> classifier)", CollectorsClass._groupingBy, JRC.collectorsGroupingByComment),
        method("static <T, K, A, D> Collector<T, ?, Map<K, D>> groupingBy(Function<? super T, ? extends K> classifier, Collector<? super T, A, D> downstream)", CollectorsClass._groupingByWithDownstream, JRC.collectorsGroupingByComment),
        method("static <T, K, D, A, M extends Map<K, D>> Collector<T, ?, M> groupingBy(Function<? super T, ? extends K> classifier, Supplier<M> mapFactory, Collector<? super T, A, D> downstream)", CollectorsClass._groupingByWithMapFactory, JRC.collectorsGroupingByComment),
        method("static <T> Collector<T, ?, Map<Boolean, List<T>>> partitioningBy(Predicate<? super T> predicate)", CollectorsClass._partitioningBy, JRC.collectorsPartitioningByComment),
        method("static <T, D, A> Collector<T, ?, Map<Boolean, D>> partitioningBy(Predicate<? super T> predicate, Collector<? super T, A, D> downstream)", CollectorsClass._partitioningByWithDownstream, JRC.collectorsPartitioningByComment),

        method("static <T, K, U> Collector<T, ?, Map<K, U>> toMap(Function<? super T, ? extends K> keyMapper, Function<? super T, ? extends U> valueMapper)", CollectorsClass._toMap, JRC.collectorsToMapComment),
        method("static <T, K, U> Collector<T, ?, Map<K, U>> toMap(Function<? super T, ? extends K> keyMapper, Function<? super T, ? extends U> valueMapper, BinaryOperator<U> mergeFunction)", CollectorsClass._toMap, JRC.collectorsToMapWithMergeComment),
        method("static <T, K, U, M extends Map<K, U>> Collector<T, ?, M> toMap(Function<? super T, ? extends K> keyMapper, Function<? super T, ? extends U> valueMapper, BinaryOperator<U> mergeFunction, Supplier<M> mapFactory)", CollectorsClass._toMap, JRC.collectorsToMapWithMergeComment),
        method("static <T, K, U> Collector<T, ?, Map<K, U>> toUnmodifiableMap(Function<? super T, ? extends K> keyMapper, Function<? super T, ? extends U> valueMapper)", CollectorsClass._toUnmodifiableMap, JRC.collectorsToUnmodifiableMapComment),
        method("static <T, K, U> Collector<T, ?, Map<K, U>> toUnmodifiableMap(Function<? super T, ? extends K> keyMapper, Function<? super T, ? extends U> valueMapper, BinaryOperator<U> mergeFunction)", CollectorsClass._toUnmodifiableMap, JRC.collectorsToUnmodifiableMapComment),
    ]

    static type: NonPrimitiveType;

    _constructor() {
        return this;
    }

    // ------------------------------------------- collections -------------------------------------------

    /** as in java in practice: a modifiable ArrayList */
    static _toList(): SystemCollectorClass {
        return simpleCollector(() => [], (a, e) => { a.push(e); return a; }, (a) => new ArrayListClass(a));
    }

    static _toUnmodifiableList(): SystemCollectorClass {
        return simpleCollector(() => [], (a, e) => { a.push(e); return a; }, (a) => unmodifiableCollections.listCopyOf(a));
    }

    /** as in java, elements are compared with equals and hashCode */
    static _toSet(): SystemCollectorClass {
        return collector({
            begin: (t, callback) => callback(new HashSetClass()),
            accumulate: (t, set, element, callback) => set._mj$add$boolean$E(t, () => { t.s.pop(); callback(set); }, element),
            finish: (t, set, callback) => callback(set),
        });
    }

    static _toUnmodifiableSet(): SystemCollectorClass {
        return collector({
            begin: (t, callback) => callback([]),
            accumulate: (t, a, element, callback) => { a.push(element); callback(a); },
            finish: (t, a, callback) => unmodifiableCollections.setCopyOf(t, a, callback),
        });
    }

    static _toCollection(collectionFactory: any): SystemCollectorClass {
        let supplier = javaSupplier(collectionFactory, FN.supplier);
        return collector({
            begin: (t, callback) => supplier(t, callback),
            accumulate: (t, c, element, callback) => c._mj$add$boolean$E(t, () => { t.s.pop(); callback(c); }, element),
            finish: (t, c, callback) => callback(c),
        });
    }

    // ------------------------------------------- joining -------------------------------------------

    static _joining(delimiter?: any, prefix?: any, suffix?: any): SystemCollectorClass {
        let d = delimiter === undefined ? "" : stringValue(delimiter);
        let p = prefix === undefined ? "" : stringValue(prefix);
        let s = suffix === undefined ? "" : stringValue(suffix);
        return collector({
            begin: (t, callback) => callback([]),
            accumulate: (t, parts, element, callback) => javaToString(t, element, (str) => { parts.push(str); callback(parts); }),
            finish: (t, parts, callback) => callback(new StringClass(p + parts.join(d) + s)),
        });
    }

    // ------------------------------------------- numbers -------------------------------------------

    static _counting(): SystemCollectorClass {
        return simpleCollector(() => 0, (n) => n + 1, (n) => new LongClass(n));
    }

    /** int sum wraps around as in java */
    static _summingInt(mapper: any): SystemCollectorClass {
        return mappingCollector(javaFunction(mapper, FN.toInt), () => 0, (sum, v) => (sum + v) | 0, (sum) => new IntegerClass(sum));
    }

    static _summingLong(mapper: any): SystemCollectorClass {
        return mappingCollector(javaFunction(mapper, FN.toLong), () => 0, (sum, v) => sum + v, (sum) => new LongClass(sum));
    }

    static _summingDouble(mapper: any): SystemCollectorClass {
        return mappingCollector(javaFunction(mapper, FN.toDouble), () => new CompensatedSum(), (sum, v) => { sum.add(v); return sum; },
            (sum) => new DoubleClass(sum.get()));
    }

    private static averaging(mapper: JavaFunction, compensated: boolean): SystemCollectorClass {
        return mappingCollector(mapper, () => ({ count: 0, sum: 0, compensatedSum: new CompensatedSum() }),
            (a, v) => {
                a.count++;
                if (compensated) a.compensatedSum.add(v); else a.sum += v;
                return a;
            },
            (a) => new DoubleClass(a.count == 0 ? 0 : (compensated ? a.compensatedSum.get() : a.sum) / a.count));
    }

    static _averagingInt(mapper: any): SystemCollectorClass {
        return CollectorsClass.averaging(javaFunction(mapper, FN.toInt), false);
    }

    static _averagingLong(mapper: any): SystemCollectorClass {
        return CollectorsClass.averaging(javaFunction(mapper, FN.toLong), false);
    }

    static _averagingDouble(mapper: any): SystemCollectorClass {
        return CollectorsClass.averaging(javaFunction(mapper, FN.toDouble), true);
    }

    private static summarizing(mapper: JavaFunction, create: () => SummaryStatisticsClass): SystemCollectorClass {
        return mappingCollector(mapper, create, (statistics, v) => { statistics._accept(v); return statistics; }, (statistics) => statistics);
    }

    static _summarizingInt(mapper: any): SystemCollectorClass {
        return CollectorsClass.summarizing(javaFunction(mapper, FN.toInt), () => new IntSummaryStatisticsClass());
    }

    static _summarizingLong(mapper: any): SystemCollectorClass {
        return CollectorsClass.summarizing(javaFunction(mapper, FN.toLong), () => new LongSummaryStatisticsClass());
    }

    static _summarizingDouble(mapper: any): SystemCollectorClass {
        return CollectorsClass.summarizing(javaFunction(mapper, FN.toDouble), () => new DoubleSummaryStatisticsClass());
    }

    // ------------------------------------------- reductions -------------------------------------------

    /** reducing(op) as java: result is Optional.ofNullable(value) */
    private static reduceToOptional(op: (t: Thread, a: any, b: any, callback: (result: any) => void) => void): SystemCollectorClass {
        return collector({
            begin: (t, callback) => callback(END),
            accumulate: (t, a, element, callback) => {
                if (a === END) callback(element); else op(t, a, element, callback);
            },
            finish: (t, a, callback) => callback(OptionalClass.create(a === END ? null : a)),
        });
    }

    private static extremum(comparator: any, max: boolean): SystemCollectorClass {
        if (comparator == null) throw new NullPointerExceptionClass();
        let compare = comparison(comparator);
        return CollectorsClass.reduceToOptional((t, a, b, callback) => {
            compare(t, a, b, (result) => callback(max ? (result >= 0 ? a : b) : (result <= 0 ? a : b)));
        });
    }

    static _minBy(comparator: any): SystemCollectorClass {
        return CollectorsClass.extremum(comparator, false);
    }

    static _maxBy(comparator: any): SystemCollectorClass {
        return CollectorsClass.extremum(comparator, true);
    }

    static _reducing(identity: any, op: any): SystemCollectorClass {
        let f = javaBiFunction(op, FN.biFunction);
        return collector({
            begin: (t, callback) => callback(identity),
            accumulate: (t, a, element, callback) => f(t, a, element, callback),
            finish: (t, a, callback) => callback(a),
        });
    }

    static _reducingToOptional(op: any): SystemCollectorClass {
        return CollectorsClass.reduceToOptional(javaBiFunction(op, FN.biFunction));
    }

    static _reducingWithMapper(identity: any, mapper: any, op: any): SystemCollectorClass {
        let m = javaFunction(mapper, FN.function);
        let f = javaBiFunction(op, FN.biFunction);
        return collector({
            begin: (t, callback) => callback(identity),
            accumulate: (t, a, element, callback) => m(t, element, (value) => f(t, a, value, callback)),
            finish: (t, a, callback) => callback(a),
        });
    }

    // ------------------------------------------- downstream collectors -------------------------------------------

    static _mapping(mapper: any, downstream: any): SystemCollectorClass {
        let m = javaFunction(mapper, FN.function);
        let d = collectorSpecOf(downstream);
        return collector({
            begin: (t, callback) => d.begin(t, callback),
            accumulate: (t, a, element, callback) => m(t, element, (value) => d.accumulate(t, a, value, callback)),
            finish: (t, a, callback) => d.finish(t, a, callback),
        });
    }

    static _filtering(predicate: any, downstream: any): SystemCollectorClass {
        let p = javaFunction(predicate, FN.predicate);
        let d = collectorSpecOf(downstream);
        return collector({
            begin: (t, callback) => d.begin(t, callback),
            accumulate: (t, a, element, callback) => p(t, element, (ok) => {
                if (ok) d.accumulate(t, a, element, callback); else callback(a);
            }),
            finish: (t, a, callback) => d.finish(t, a, callback),
        });
    }

    static _flatMapping(mapper: any, downstream: any): SystemCollectorClass {
        let m = javaFunction(mapper, FN.function);
        let d = collectorSpecOf(downstream);
        return collector({
            begin: (t, callback) => d.begin(t, callback),
            accumulate: (t, a, element, callback) => m(t, element, (stream) => {
                let stage = AbstractStreamClass.stageOf(stream);
                if (!stage) { callback(a); return; }
                forEachElement(t, stage, (value, next) => d.accumulate(t, a, value, (a1) => { a = a1; next(); }), () => callback(a));
            }),
            finish: (t, a, callback) => d.finish(t, a, callback),
        });
    }

    static _collectingAndThen(downstream: any, finisher: any): SystemCollectorClass {
        let d = collectorSpecOf(downstream);
        let f = javaFunction(finisher, FN.function);
        return collector({
            begin: (t, callback) => d.begin(t, callback),
            accumulate: (t, a, element, callback) => d.accumulate(t, a, element, callback),
            finish: (t, a, callback) => d.finish(t, a, (result) => f(t, result, callback)),
        });
    }

    static _teeing(downstream1: any, downstream2: any, merger: any): SystemCollectorClass {
        let d1 = collectorSpecOf(downstream1);
        let d2 = collectorSpecOf(downstream2);
        let m = javaBiFunction(merger, FN.biFunction);
        return collector({
            begin: (t, callback) => d1.begin(t, (a1) => d2.begin(t, (a2) => callback([a1, a2]))),
            accumulate: (t, a, element, callback) => d1.accumulate(t, a[0], element, (a1) => {
                a[0] = a1;
                d2.accumulate(t, a[1], element, (a2) => {
                    a[1] = a2;
                    callback(a);
                });
            }),
            finish: (t, a, callback) => d1.finish(t, a[0], (r1) => d2.finish(t, a[1], (r2) => m(t, r1, r2, callback))),
        });
    }

    // ------------------------------------------- maps -------------------------------------------

    /**
     * groupingBy: during accumulation the map contains a group object (key and accumulator of downstream) for each
     * key; at the end the results of downstream replace them.
     */
    private static grouping(classifier: any, mapFactory: ((t: Thread, callback: (map: any) => void) => void) | undefined, downstream: CollectorSpec): SystemCollectorClass {
        let c = javaFunction(classifier, FN.function);
        return collector({
            begin: (t, callback) => {
                if (!mapFactory) { callback({ map: new HashMapClass(), groups: [] }); return; }
                mapFactory(t, (map) => {
                    if (map == null) throw new NullPointerExceptionClass();
                    callback({ map, groups: [] });
                });
            },
            accumulate: (t, a, element, callback) => {
                c(t, element, (key) => {
                    if (key == null) throw new NullPointerExceptionClass("element cannot be mapped to a null key");
                    mapGet(t, a.map, key, (group: Group | null) => {
                        let accumulate = (group: Group) => downstream.accumulate(t, group.accumulator, element, (accumulator) => {
                            group.accumulator = accumulator;
                            callback(a);
                        });
                        if (group != null) { accumulate(group); return; }
                        downstream.begin(t, (accumulator) => {
                            let newGroup: Group = { key, accumulator };
                            a.groups.push(newGroup);
                            mapPut(t, a.map, key, newGroup, () => accumulate(newGroup));
                        });
                    });
                });
            },
            finish: (t, a, callback) => {
                let groups: Group[] = a.groups;
                asyncLoop(groups.length, (i, next) => {
                    downstream.finish(t, groups[i].accumulator, (result) => mapPut(t, a.map, groups[i].key, result, () => next()));
                }, () => callback(a.map));
            },
        });
    }

    static _groupingBy(classifier: any): SystemCollectorClass {
        return CollectorsClass.grouping(classifier, undefined, CollectorsClass._toList().spec);
    }

    static _groupingByWithDownstream(classifier: any, downstream: any): SystemCollectorClass {
        return CollectorsClass.grouping(classifier, undefined, collectorSpecOf(downstream));
    }

    static _groupingByWithMapFactory(classifier: any, mapFactory: any, downstream: any): SystemCollectorClass {
        let factory = javaSupplier(mapFactory, FN.supplier);
        return CollectorsClass.grouping(classifier, factory, collectorSpecOf(downstream));
    }

    /** as in java, the map contains both keys false and true (in this order) */
    private static partitioning(predicate: any, downstream: CollectorSpec): SystemCollectorClass {
        let p = javaFunction(predicate, FN.predicate);
        return collector({
            begin: (t, callback) => downstream.begin(t, (forFalse) => downstream.begin(t, (forTrue) => callback([forFalse, forTrue]))),
            accumulate: (t, a, element, callback) => p(t, element, (ok) => {
                let index = ok ? 1 : 0;
                downstream.accumulate(t, a[index], element, (accumulator) => {
                    a[index] = accumulator;
                    callback(a);
                });
            }),
            finish: (t, a, callback) => downstream.finish(t, a[0], (forFalse) => downstream.finish(t, a[1], (forTrue) => {
                let map = new HashMapClass();
                map._put(BooleanClass.FALSE, forFalse);
                map._put(BooleanClass.TRUE, forTrue);
                callback(map);
            })),
        });
    }

    static _partitioningBy(predicate: any): SystemCollectorClass {
        return CollectorsClass.partitioning(predicate, CollectorsClass._toList().spec);
    }

    static _partitioningByWithDownstream(predicate: any, downstream: any): SystemCollectorClass {
        return CollectorsClass.partitioning(predicate, collectorSpecOf(downstream));
    }

    /**
     * toMap: as in java, values must not be null; without merge function a duplicate key leads to an
     * IllegalStateException, otherwise the merged value replaces the old one (null removes the key, as Map.merge).
     */
    private static toMapSpec(keyMapper: any, valueMapper: any, mergeFunction: any, mapFactory: any): CollectorSpec {
        let k = javaFunction(keyMapper, FN.function);
        let v = javaFunction(valueMapper, FN.function);
        let merge = mergeFunction == null ? undefined : javaBiFunction(mergeFunction, FN.biFunction);
        let factory = mapFactory == null ? undefined : javaSupplier(mapFactory, FN.supplier);
        return {
            begin: (t, callback) => {
                if (!factory) { callback(new HashMapClass()); return; }
                factory(t, (map) => {
                    if (map == null) throw new NullPointerExceptionClass();
                    callback(map);
                });
            },
            accumulate: (t, map, element, callback) => k(t, element, (key) => v(t, element, (value) => {
                if (value == null) throw new NullPointerExceptionClass();
                map._mj$containsKey$boolean$K(t, () => {
                    if (!t.s.pop()) { mapPut(t, map, key, value, () => callback(map)); return; }
                    mapGet(t, map, key, (oldValue) => {
                        if (!merge) {
                            CollectorsClass.throwDuplicateKey(t, key, oldValue, value);
                            return;
                        }
                        merge(t, oldValue, value, (merged) => {
                            if (merged == null) mapRemove(t, map, key, () => callback(map));
                            else mapPut(t, map, key, merged, () => callback(map));
                        });
                    });
                }, key);
            })),
            finish: (t, map, callback) => callback(map),
        };
    }

    /** as in java: Duplicate key K (attempted merging values A and B) */
    private static throwDuplicateKey(t: Thread, key: any, oldValue: any, value: any) {
        javaToString(t, key, (k) => javaToString(t, oldValue, (a) => javaToString(t, value, (b) => {
            throw new IllegalStateExceptionClass(`Duplicate key ${k} (attempted merging values ${a} and ${b})`);
        })));
    }

    static _toMap(keyMapper: any, valueMapper: any, mergeFunction?: any, mapFactory?: any): SystemCollectorClass {
        if (mergeFunction === null) throw new NullPointerExceptionClass();
        return collector(CollectorsClass.toMapSpec(keyMapper, valueMapper, mergeFunction, mapFactory));
    }

    /** as in java, keys and values must not be null */
    static _toUnmodifiableMap(keyMapper: any, valueMapper: any, mergeFunction?: any): SystemCollectorClass {
        if (mergeFunction === null) throw new NullPointerExceptionClass();
        let spec = CollectorsClass.toMapSpec(keyMapper, valueMapper, mergeFunction, undefined);
        return collector({
            begin: spec.begin,
            accumulate: spec.accumulate,
            finish: (t, map, callback) => mapEntries(t, map, (entries) => unmodifiableCollections.mapOf(t, entries.flat(), callback)),
        });
    }

}
