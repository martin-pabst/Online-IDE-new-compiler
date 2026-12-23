import { CallbackFunction } from "../../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../../common/interpreter/Thread.ts";
import { JRC } from "../../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations } from "../../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../../types/NonPrimitiveType.ts";
import { implementInterface } from "../../AsyncTools.ts";
import { BiConsumerInterface } from "../../functional/BiConsumerInterface.ts";
import { FunctionInterface } from "../../functional/FunctionInterface.ts";
import { BinaryOperatorInterface, SupplierInterface } from "../../functional/MoreFunctionalInterfaces.ts";
import { EnumClass } from "../../javalang/EnumClass.ts";
import { InterfaceClass } from "../../javalang/InterfaceClass.ts";
import { NullPointerExceptionClass } from "../../javalang/NullPointerExceptionClass.ts";
import { ObjectClass } from "../../javalang/ObjectClassStringClass.ts";
import { UnsupportedOperationExceptionClass } from "../../javalang/UnsupportedOperationException.ts";
import { HashSetClass } from "../HashSetClass.ts";

/**
 * What a collector does, in TypeScript. Each step may call java methods, so results are passed to callbacks.
 * accumulate passes the accumulator on, which may be a new object: so immutable accumulators work (numbers for
 * counting, summingInt, ...).
 * Streams are executed sequentially, so there is no combiner.
 */
export interface CollectorSpec {
    begin(t: Thread, callback: (accumulator: any) => void): void;
    accumulate(t: Thread, accumulator: any, element: any, callback: (accumulator: any) => void): void;
    finish(t: Thread, accumulator: any, callback: (result: any) => void): void;
}

/**
 * Collector.Characteristics
 */
export class CollectorCharacteristicsEnum extends EnumClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "enum Collector.Characteristics", comment: JRC.collectorCharacteristicsComment },
    ]

    static type: NonPrimitiveType;

    static CONCURRENT = new CollectorCharacteristicsEnum("CONCURRENT", 0);
    static UNORDERED = new CollectorCharacteristicsEnum("UNORDERED", 1);
    static IDENTITY_FINISH = new CollectorCharacteristicsEnum("IDENTITY_FINISH", 2);

    static values = [CollectorCharacteristicsEnum.CONCURRENT, CollectorCharacteristicsEnum.UNORDERED, CollectorCharacteristicsEnum.IDENTITY_FINISH];
}

/**
 * java.util.stream.Collector<T, A, R>: the collectors of this library (Collectors.toList(), ...) are SystemCollector
 * objects; classes declared in java code may implement the interface, too (see collectorSpecOf).
 */
export class CollectorInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface Collector<T, A, R>", comment: JRC.collectorInterfaceComment },
        { type: "method", signature: "Supplier<A> supplier()", comment: JRC.collectorSupplierComment },
        { type: "method", signature: "BiConsumer<A, T> accumulator()", comment: JRC.collectorAccumulatorComment },
        { type: "method", signature: "BinaryOperator<A> combiner()", comment: JRC.collectorCombinerComment },
        { type: "method", signature: "Function<A, R> finisher()", comment: JRC.collectorFinisherComment },
        { type: "method", signature: "Set<Collector.Characteristics> characteristics()", comment: JRC.collectorCharacteristicsMethodComment },
        { type: "method", signature: "static <T, R> Collector<T, R, R> of(Supplier<R> supplier, BiConsumer<R, T> accumulator, BinaryOperator<R> combiner, Collector.Characteristics... characteristics)", native: CollectorInterface._of, comment: JRC.collectorOfComment },
        { type: "method", signature: "static <T, A, R> Collector<T, A, R> of(Supplier<A> supplier, BiConsumer<A, T> accumulator, BinaryOperator<A> combiner, Function<A, R> finisher, Collector.Characteristics... characteristics)", native: CollectorInterface._ofWithFinisher, comment: JRC.collectorOfComment },
    ]

    static type: NonPrimitiveType;

    static _of(supplier: any, accumulator: any, combiner: any, characteristics: any[]): SystemCollectorClass {
        return CollectorInterface._ofWithFinisher(supplier, accumulator, combiner, null, [CollectorCharacteristicsEnum.IDENTITY_FINISH, ...(characteristics ?? [])]);
    }

    static _ofWithFinisher(supplier: any, accumulator: any, combiner: any, finisher: any, characteristics: any[]): SystemCollectorClass {
        if (supplier == null || accumulator == null || combiner == null) throw new NullPointerExceptionClass();
        return new SystemCollectorClass({
            begin: (t, callback) => supplier._mj$get$T$(t, () => callback(t.s.pop())),
            accumulate: (t, a, element, callback) => accumulator._mj$accept$void$T$U(t, () => callback(a), a, element),
            finish: (t, a, callback) => {
                if (finisher == null) { callback(a); return; }
                finisher._mj$apply$F$E(t, () => callback(t.s.pop()), a);
            }
        }, characteristics ?? []);
    }
}

/**
 * Container which supplier(), accumulator() and finisher() of a SystemCollector use, because the accumulator of a
 * CollectorSpec may be an immutable value.
 */
class AccumulatorBox extends ObjectClass {
    constructor(public accumulator: any) {
        super();
    }
}

/**
 * Collector implemented in TypeScript (all collectors of class Collectors and Collector.of).
 */
export class SystemCollectorClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "private class SystemCollector<T, A, R> implements Collector<T, A, R>", comment: JRC.collectorInterfaceComment },
        { type: "method", signature: "Supplier<A> supplier()", native: SystemCollectorClass.prototype._supplier, comment: JRC.collectorSupplierComment },
        { type: "method", signature: "BiConsumer<A, T> accumulator()", native: SystemCollectorClass.prototype._accumulator, comment: JRC.collectorAccumulatorComment },
        { type: "method", signature: "BinaryOperator<A> combiner()", native: SystemCollectorClass.prototype._combiner, comment: JRC.collectorCombinerComment },
        { type: "method", signature: "Function<A, R> finisher()", native: SystemCollectorClass.prototype._finisher, comment: JRC.collectorFinisherComment },
        { type: "method", signature: "Set<Collector.Characteristics> characteristics()", native: SystemCollectorClass.prototype._characteristics, comment: JRC.collectorCharacteristicsMethodComment },
    ]

    static type: NonPrimitiveType;

    constructor(public spec: CollectorSpec, private characteristicValues: any[] = []) {
        super();
    }

    _supplier(): SupplierInterface {
        let spec = this.spec;
        return implementInterface(SupplierInterface, {
            _mj$get$T$: (t: Thread, callback: CallbackFunction) => {
                spec.begin(t, (a) => {
                    t.s.push(new AccumulatorBox(a));
                    if (callback) callback();
                });
            }
        });
    }

    _accumulator(): BiConsumerInterface {
        let spec = this.spec;
        return implementInterface(BiConsumerInterface, {
            _mj$accept$void$T$U: (t: Thread, callback: CallbackFunction, box: AccumulatorBox, element: any) => {
                spec.accumulate(t, box.accumulator, element, (a) => {
                    box.accumulator = a;
                    if (callback) callback();
                });
            }
        });
    }

    /** streams are executed sequentially: the containers of a SystemCollector can't be combined */
    _combiner(): BinaryOperatorInterface {
        return implementInterface(BinaryOperatorInterface, {
            _mj$apply$R$T$U: () => { throw new UnsupportedOperationExceptionClass("combiner()"); }
        });
    }

    _finisher(): FunctionInterface {
        let spec = this.spec;
        return FunctionInterface.create((t, callback, box: AccumulatorBox) => {
            spec.finish(t, box.accumulator, (result) => {
                t.s.push(result);
                if (callback) callback();
            });
        });
    }

    _characteristics(): HashSetClass {
        let set = new HashSetClass();
        for (let c of this.characteristicValues) set._add(c);
        return set;
    }
}

/**
 * CollectorSpec of a collector: of a SystemCollector directly, of an object of a class declared in java code via
 * its methods supplier(), accumulator(), characteristics() and finisher() (as java calls them).
 */
export function collectorSpecOf(collector: any): CollectorSpec {
    if (collector == null) throw new NullPointerExceptionClass();
    if (collector instanceof SystemCollectorClass) return collector.spec;

    let accumulator: any;
    return {
        begin: (t, callback) => {
            collector._mj$supplier$Supplier$(t, () => {
                let supplier = t.s.pop();
                collector._mj$accumulator$BiConsumer$(t, () => {
                    accumulator = t.s.pop();
                    if (supplier == null || accumulator == null) throw new NullPointerExceptionClass();
                    supplier._mj$get$T$(t, () => callback(t.s.pop()));
                });
            });
        },
        accumulate: (t, a, element, callback) => {
            accumulator._mj$accept$void$T$U(t, () => callback(a), a, element);
        },
        finish: (t, a, callback) => {
            collector._mj$characteristics$Set$(t, () => {
                let characteristics = t.s.pop();
                let withFinisher = () => {
                    collector._mj$finisher$Function$(t, () => {
                        let finisher = t.s.pop();
                        if (finisher == null) throw new NullPointerExceptionClass();
                        finisher._mj$apply$F$E(t, () => callback(t.s.pop()), a);
                    });
                }
                if (characteristics == null) { withFinisher(); return; }
                characteristics._mj$contains$boolean$E(t, () => {
                    if (t.s.pop()) callback(a); else withFinisher();
                }, CollectorCharacteristicsEnum.IDENTITY_FINISH);
            });
        }
    };
}

/**
 * Factories of the unmodifiable collections of ImmutableCollections.ts. They are injected by SystemModule, because
 * ImmutableCollections extends ArrayList, HashSet and HashMap, which import the stream classes: an import of
 * ImmutableCollections here would make the order in which the modules are evaluated matter.
 */
export const unmodifiableCollections: {
    /** unmodifiable list, null elements allowed (Stream.toList) */
    list: (elements: any[]) => any,
    /** List.copyOf: NullPointerException for null elements */
    listCopyOf: (elements: any[]) => any,
    setCopyOf: (t: Thread, elements: any[], callback: (set: any) => void) => void,
    /** keysAndValues: k1, v1, k2, v2, ... */
    mapOf: (t: Thread, keysAndValues: any[], callback: (map: any) => void) => void,
} = <any>{};
