import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { JRC } from "../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { asyncLoop } from "../AsyncTools.ts";
import type { IntBinaryOperatorInterface, IntConsumerInterface, IntFunctionInterface, IntPredicateInterface, IntUnaryOperatorInterface } from "../functional/MoreFunctionalInterfaces.ts";
import { ObjectClass } from "../javalang/ObjectClassStringClass.ts";
import { IntegerClass } from "../primitiveTypes/wrappers/IntegerClass.ts";
import { SystemStreamClass } from "./SystemStreamClass.ts";

/**
 * Stream of int values (java.util.stream.IntStream), e.g. String.chars(), Arrays.stream(int[]), IntStream.range.
 * In java it is an interface; here it is a class without public constructor. As the other streams of the library, it
 * holds its elements in an array (no lazy evaluation).
 */
export class IntStreamClass extends ObjectClass {

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "final class IntStream", comment: JRC.intStreamClassComment },
        { type: "method", signature: "private IntStream()", native: IntStreamClass.prototype._constructor },
        { type: "method", signature: "static IntStream range(int startInclusive, int endExclusive)", native: IntStreamClass._range, comment: JRC.intStreamRangeComment },
        { type: "method", signature: "static IntStream rangeClosed(int startInclusive, int endInclusive)", native: IntStreamClass._rangeClosed, comment: JRC.intStreamRangeClosedComment },
        { type: "method", signature: "static IntStream of(int... values)", native: IntStreamClass._of, comment: JRC.intStreamOfComment },

        { type: "method", signature: "IntStream filter(IntPredicate predicate)", java: IntStreamClass.prototype._mj$filter$IntStream$IntPredicate, comment: JRC.streamFilterComment },
        { type: "method", signature: "IntStream map(IntUnaryOperator mapper)", java: IntStreamClass.prototype._mj$map$IntStream$IntUnaryOperator, comment: JRC.streamMapComment },
        { type: "method", signature: "<U> Stream<U> mapToObj(IntFunction<? extends U> mapper)", java: IntStreamClass.prototype._mj$mapToObj$Stream$IntFunction, comment: JRC.streamMapComment },
        { type: "method", signature: "Stream<Integer> boxed()", native: IntStreamClass.prototype._boxed, comment: JRC.intStreamBoxedComment },
        { type: "method", signature: "void forEach(IntConsumer action)", java: IntStreamClass.prototype._mj$forEach$void$IntConsumer, comment: JRC.streamForEachComment },
        { type: "method", signature: "boolean anyMatch(IntPredicate predicate)", java: IntStreamClass.prototype._mj$anyMatch$boolean$IntPredicate, comment: JRC.streamAnyMatchComment },
        { type: "method", signature: "boolean allMatch(IntPredicate predicate)", java: IntStreamClass.prototype._mj$allMatch$boolean$IntPredicate, comment: JRC.streamAllMatchComment },
        { type: "method", signature: "boolean noneMatch(IntPredicate predicate)", java: IntStreamClass.prototype._mj$noneMatch$boolean$IntPredicate, comment: JRC.streamNoneMatchComment },
        { type: "method", signature: "int reduce(int identity, IntBinaryOperator op)", java: IntStreamClass.prototype._mj$reduce$int$int$IntBinaryOperator, comment: JRC.streamReduceComment },
        { type: "method", signature: "long count()", native: IntStreamClass.prototype._count, comment: JRC.streamCountComment },
        { type: "method", signature: "int sum()", native: IntStreamClass.prototype._sum, comment: JRC.intStreamSumComment },
        { type: "method", signature: "int[] toArray()", native: IntStreamClass.prototype._toArray, comment: JRC.streamToArrayComment },
        { type: "method", signature: "IntStream distinct()", native: IntStreamClass.prototype._distinct, comment: JRC.streamDistinctComment },
        { type: "method", signature: "IntStream sorted()", native: IntStreamClass.prototype._sorted, comment: JRC.streamSortedComment },
        { type: "method", signature: "IntStream limit(long maxSize)", native: IntStreamClass.prototype._limit, comment: JRC.streamLimitComment },
        { type: "method", signature: "IntStream skip(long n)", native: IntStreamClass.prototype._skip, comment: JRC.streamSkipComment },
    ]

    static type: NonPrimitiveType;

    constructor(public elements: number[] = []) {
        super();
    }

    _constructor() {
        return this;
    }

    static _range(start: number, end: number): IntStreamClass {
        let elements: number[] = [];
        for (let i = start; i < end; i++) elements.push(i);
        return new IntStreamClass(elements);
    }

    static _rangeClosed(start: number, end: number): IntStreamClass {
        return IntStreamClass._range(start, end + 1);
    }

    static _of(values: number[]): IntStreamClass {
        return new IntStreamClass(values.slice());
    }

    _mj$filter$IntStream$IntPredicate(t: Thread, callback: CallbackFunction, predicate: IntPredicateInterface) {
        let result: number[] = [];
        asyncLoop(this.elements.length, (i, next) => {
            predicate._mj$test$boolean$int(t, () => {
                if (t.s.pop()) result.push(this.elements[i]);
                next();
            }, this.elements[i]);
        }, () => {
            t.s.push(new IntStreamClass(result));
            if (callback) callback();
        });
    }

    _mj$map$IntStream$IntUnaryOperator(t: Thread, callback: CallbackFunction, mapper: IntUnaryOperatorInterface) {
        let result: number[] = [];
        asyncLoop(this.elements.length, (i, next) => {
            mapper._mj$applyAsInt$int$int(t, () => { result.push(t.s.pop()); next(); }, this.elements[i]);
        }, () => {
            t.s.push(new IntStreamClass(result));
            if (callback) callback();
        });
    }

    _mj$mapToObj$Stream$IntFunction(t: Thread, callback: CallbackFunction, mapper: IntFunctionInterface) {
        let result: any[] = [];
        asyncLoop(this.elements.length, (i, next) => {
            mapper._mj$apply$R$int(t, () => { result.push(t.s.pop()); next(); }, this.elements[i]);
        }, () => {
            t.s.push(new SystemStreamClass(result));
            if (callback) callback();
        });
    }

    _boxed(): SystemStreamClass {
        return new SystemStreamClass(this.elements.map(e => new IntegerClass(e)));
    }

    _mj$forEach$void$IntConsumer(t: Thread, callback: CallbackFunction, action: IntConsumerInterface) {
        asyncLoop(this.elements.length, (i, next) => {
            action._mj$accept$void$int(t, () => next(), this.elements[i]);
        }, () => {
            if (callback) callback();
        });
    }

    /** pushes true if predicate gives stopValue for some element */
    match(t: Thread, callback: CallbackFunction, predicate: IntPredicateInterface, stopValue: boolean) {
        let found = false;
        asyncLoop(this.elements.length, (i, next) => {
            predicate._mj$test$boolean$int(t, () => {
                if (t.s.pop() == stopValue) found = true;
                next(found);
            }, this.elements[i]);
        }, () => {
            t.s.push(found);
            if (callback) callback();
        });
    }

    _mj$anyMatch$boolean$IntPredicate(t: Thread, callback: CallbackFunction, predicate: IntPredicateInterface) {
        this.match(t, callback, predicate, true);
    }

    _mj$allMatch$boolean$IntPredicate(t: Thread, callback: CallbackFunction, predicate: IntPredicateInterface) {
        this.match(t, () => {
            t.s.push(!t.s.pop());
            if (callback) callback();
        }, predicate, false);
    }

    _mj$noneMatch$boolean$IntPredicate(t: Thread, callback: CallbackFunction, predicate: IntPredicateInterface) {
        this.match(t, () => {
            t.s.push(!t.s.pop());
            if (callback) callback();
        }, predicate, true);
    }

    _mj$reduce$int$int$IntBinaryOperator(t: Thread, callback: CallbackFunction, identity: number, op: IntBinaryOperatorInterface) {
        let result = identity;
        asyncLoop(this.elements.length, (i, next) => {
            op._mj$applyAsInt$int$int$int(t, () => { result = t.s.pop(); next(); }, result, this.elements[i]);
        }, () => {
            t.s.push(result);
            if (callback) callback();
        });
    }

    _count(): number {
        return this.elements.length;
    }

    _sum(): number {
        let sum = 0;
        for (let e of this.elements) sum = (sum + e) | 0;
        return sum;
    }

    _toArray(): number[] {
        return this.elements.slice();
    }

    _distinct(): IntStreamClass {
        return new IntStreamClass([...new Set(this.elements)]);
    }

    _sorted(): IntStreamClass {
        return new IntStreamClass(this.elements.slice().sort((a, b) => a - b));
    }

    _limit(maxSize: number): IntStreamClass {
        return new IntStreamClass(this.elements.slice(0, Math.max(0, maxSize)));
    }

    _skip(n: number): IntStreamClass {
        return new IntStreamClass(this.elements.slice(Math.max(0, n)));
    }

}
