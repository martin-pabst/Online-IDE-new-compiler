import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { InterfaceClass } from "../javalang/InterfaceClass.ts";
import { ObjectClassOrNull } from "../javalang/ObjectClassStringClass.ts";
import { compareNaturally, implementInterface } from "../AsyncTools.ts";
import type { FunctionInterface } from "../functional/FunctionInterface.ts";
import type { ToDoubleFunctionInterface, ToIntFunctionInterface } from "../functional/MoreFunctionalInterfaces.ts";
import { NumberClass } from "../primitiveTypes/wrappers/NumberClass.ts";

type CompareFunction = (t: Thread, callback: CallbackFunction, a: any, b: any) => void;

export class ComparatorInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface Comparator<T>", comment: JRC.comparatorInterfaceComment },
        { type: "method", signature: "int compare(T object1, T object2)", java: ComparatorInterface.prototype._mj$compare$int$T$T, comment: JRC.compataratorCompareComment },

        { type: "method", signature: "default Comparator<T> reversed()", java: ComparatorInterface.prototype._mj$reversed$Comparator$, comment: JRC.comparatorReversedComment },
        { type: "method", signature: "default Comparator<T> thenComparing(Comparator<? super T> other)", java: ComparatorInterface.prototype._mj$thenComparing$Comparator$Comparator, comment: JRC.comparatorThenComparingComment },
        { type: "method", signature: "default <U extends Comparable<? super U>> Comparator<T> thenComparing(Function<? super T, ? extends U> keyExtractor)", java: ComparatorInterface.prototype._mj$thenComparing$Comparator$Function, comment: JRC.comparatorThenComparingKeyComment },
        { type: "method", signature: "default Comparator<T> thenComparingInt(ToIntFunction<? super T> keyExtractor)", java: ComparatorInterface.prototype._mj$thenComparingInt$Comparator$ToIntFunction, comment: JRC.comparatorThenComparingKeyComment },
        { type: "method", signature: "default Comparator<T> thenComparingDouble(ToDoubleFunction<? super T> keyExtractor)", java: ComparatorInterface.prototype._mj$thenComparingDouble$Comparator$ToDoubleFunction, comment: JRC.comparatorThenComparingKeyComment },

        { type: "method", signature: "static <T, U extends Comparable<? super U>> Comparator<T> comparing(Function<? super T, ? extends U> keyExtractor)", native: ComparatorInterface._comparing, comment: JRC.comparatorComparingComment },
        { type: "method", signature: "static <T, U> Comparator<T> comparing(Function<? super T, ? extends U> keyExtractor, Comparator<? super U> keyComparator)", native: ComparatorInterface._comparing, comment: JRC.comparatorComparingComment },
        { type: "method", signature: "static <T> Comparator<T> comparingInt(ToIntFunction<? super T> keyExtractor)", native: ComparatorInterface._comparingInt, comment: JRC.comparatorComparingComment },
        { type: "method", signature: "static <T> Comparator<T> comparingDouble(ToDoubleFunction<? super T> keyExtractor)", native: ComparatorInterface._comparingDouble, comment: JRC.comparatorComparingComment },
        { type: "method", signature: "static <T extends Comparable<? super T>> Comparator<T> naturalOrder()", native: ComparatorInterface._naturalOrder, comment: JRC.comparatorNaturalOrderComment },
        { type: "method", signature: "static <T extends Comparable<? super T>> Comparator<T> reverseOrder()", native: ComparatorInterface._reverseOrder, comment: JRC.comparatorReverseOrderComment },
    ]

    static type: NonPrimitiveType;

    _mj$compare$int$T$T(t: Thread, callback: CallbackFunction, object1: ObjectClassOrNull, object2: ObjectClassOrNull) { }

    static create(compare: CompareFunction): ComparatorInterface {
        return implementInterface(ComparatorInterface, { _mj$compare$int$T$T: compare });
    }

    /** comparator which compares the keys extractKey returns (with keyComparator or naturally) */
    static byKey(extractKey: (t: Thread, element: any, callback: (key: any) => void) => void,
        compareKeys: (t: Thread, a: any, b: any, callback: (result: number) => void) => void): ComparatorInterface {
        return ComparatorInterface.create((t, callback, a, b) => {
            extractKey(t, a, (keyA) => {
                extractKey(t, b, (keyB) => {
                    compareKeys(t, keyA, keyB, (result) => {
                        t.s.push(result);
                        if (callback) callback();
                    });
                });
            });
        });
    }

    static _comparing(keyExtractor: FunctionInterface, keyComparator?: ComparatorInterface): ComparatorInterface {
        return ComparatorInterface.byKey(
            (t, element, callback) => keyExtractor._mj$apply$F$E(t, () => callback(t.s.pop()), element),
            keyComparator ? (t, a, b, callback) => keyComparator._mj$compare$int$T$T(t, () => callback(t.s.pop()), a, b)
                : compareNaturally);
    }

    static _comparingInt(keyExtractor: ToIntFunctionInterface): ComparatorInterface {
        return ComparatorInterface.byKey(
            (t, element, callback) => keyExtractor._mj$applyAsInt$int$T(t, () => callback(t.s.pop()), element),
            (t, a, b, callback) => callback(NumberClass.compareIntegral(a, b)));
    }

    static _comparingDouble(keyExtractor: ToDoubleFunctionInterface): ComparatorInterface {
        return ComparatorInterface.byKey(
            (t, element, callback) => keyExtractor._mj$applyAsDouble$double$T(t, () => callback(t.s.pop()), element),
            (t, a, b, callback) => callback(NumberClass.compareFloatingPoint(a, b)));
    }

    static _naturalOrder(): ComparatorInterface {
        return ComparatorInterface.create((t, callback, a, b) => {
            compareNaturally(t, a, b, (result) => {
                t.s.push(result);
                if (callback) callback();
            });
        });
    }

    static _reverseOrder(): ComparatorInterface {
        return ComparatorInterface.create((t, callback, a, b) => {
            compareNaturally(t, b, a, (result) => {
                t.s.push(result);
                if (callback) callback();
            });
        });
    }

    _mj$reversed$Comparator$(t: Thread, callback: CallbackFunction) {
        let original = this;
        t.s.push(ComparatorInterface.create((t, callback, a, b) => original._mj$compare$int$T$T(t, callback, b, a)));
        if (callback) callback();
    }

    /** comparator which compares with this comparator, and if the result is 0, with second */
    private thenComparingWith(second: CompareFunction): ComparatorInterface {
        let first = this;
        return ComparatorInterface.create((t, callback, a, b) => {
            first._mj$compare$int$T$T(t, () => {
                let result = t.s.pop();
                if (result != 0) {
                    t.s.push(result);
                    if (callback) callback();
                } else {
                    second(t, callback, a, b);
                }
            }, a, b);
        });
    }

    _mj$thenComparing$Comparator$Comparator(t: Thread, callback: CallbackFunction, other: ComparatorInterface) {
        t.s.push(ComparatorInterface.prototype.thenComparingWith.call(this, (t: Thread, callback: CallbackFunction, a: any, b: any) => other._mj$compare$int$T$T(t, callback, a, b)));
        if (callback) callback();
    }

    _mj$thenComparing$Comparator$Function(t: Thread, callback: CallbackFunction, keyExtractor: FunctionInterface) {
        let other = ComparatorInterface._comparing(keyExtractor);
        ComparatorInterface.prototype._mj$thenComparing$Comparator$Comparator.call(this, t, callback, other);
    }

    _mj$thenComparingInt$Comparator$ToIntFunction(t: Thread, callback: CallbackFunction, keyExtractor: ToIntFunctionInterface) {
        let other = ComparatorInterface._comparingInt(keyExtractor);
        ComparatorInterface.prototype._mj$thenComparing$Comparator$Comparator.call(this, t, callback, other);
    }

    _mj$thenComparingDouble$Comparator$ToDoubleFunction(t: Thread, callback: CallbackFunction, keyExtractor: ToDoubleFunctionInterface) {
        let other = ComparatorInterface._comparingDouble(keyExtractor);
        ComparatorInterface.prototype._mj$thenComparing$Comparator$Comparator.call(this, t, callback, other);
    }

}
