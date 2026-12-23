import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { JRC } from "../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { implementInterface } from "../AsyncTools.ts";
import { InterfaceClass } from "../javalang/InterfaceClass.ts";
import { ObjectClassOrNull } from "../javalang/ObjectClassStringClass.ts";
import { NullPointerExceptionClass } from "../javalang/NullPointerExceptionClass.ts";
import { FunctionInterface } from "./FunctionInterface.ts";

/**
 * Functional interfaces of java.util.function (besides Consumer, BiConsumer, Function, Predicate)
 */

export class SupplierInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface Supplier<T>", comment: JRC.supplierInterfaceComment },
        { type: "method", signature: "T get()", java: SupplierInterface.prototype._mj$get$T$, comment: JRC.supplierGetComment },
    ]
    static type: NonPrimitiveType;
    _mj$get$T$(t: Thread, callback: CallbackFunction) { }
}

export class BiFunctionInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface BiFunction<T, U, R>", comment: JRC.biFunctionInterfaceComment },
        { type: "method", signature: "R apply(T t, U u)", java: BiFunctionInterface.prototype._mj$apply$R$T$U, comment: JRC.biFunctionApplyComment },
        { type: "method", signature: "default <V> BiFunction<T, U, V> andThen(Function<? super R, ? extends V> after)", java: BiFunctionInterface.prototype._mj$andThen$BiFunction$Function, comment: JRC.functionAndThenComment },
    ]
    static type: NonPrimitiveType;
    _mj$apply$R$T$U(t: Thread, callback: CallbackFunction, a: ObjectClassOrNull, b: ObjectClassOrNull) { }

    _mj$andThen$BiFunction$Function(t: Thread, callback: CallbackFunction, after: FunctionInterface) {
        let first = this;
        t.s.push(implementInterface(BiFunctionInterface, {
            _mj$apply$R$T$U: (t: Thread, callback: CallbackFunction, a: any, b: any) => {
                first._mj$apply$R$T$U(t, () => after._mj$apply$F$E(t, callback, t.s.pop()), a, b);
            }
        }));
        if (callback) callback();
    }
}

export class UnaryOperatorInterface extends FunctionInterface {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface UnaryOperator<T> extends Function<T, T>", comment: JRC.unaryOperatorInterfaceComment },
        { type: "method", signature: "static <T> UnaryOperator<T> identity()", native: UnaryOperatorInterface._identityOperator, comment: JRC.functionIdentityComment },
    ]
    static type: NonPrimitiveType;

    static _identityOperator(): UnaryOperatorInterface {
        return implementInterface(UnaryOperatorInterface, {
            _mj$apply$F$E: (t: Thread, callback: CallbackFunction, element: any) => {
                t.s.push(element);
                if (callback) callback();
            }
        });
    }
}

export class BinaryOperatorInterface extends BiFunctionInterface {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface BinaryOperator<T> extends BiFunction<T, T, T>", comment: JRC.binaryOperatorInterfaceComment },
        { type: "method", signature: "static <T> BinaryOperator<T> minBy(Comparator<? super T> comparator)", native: BinaryOperatorInterface._minBy, comment: JRC.binaryOperatorMinByComment },
        { type: "method", signature: "static <T> BinaryOperator<T> maxBy(Comparator<? super T> comparator)", native: BinaryOperatorInterface._maxBy, comment: JRC.binaryOperatorMaxByComment },
    ]
    static type: NonPrimitiveType;

    /** as in java: of two equal elements the first one */
    static byComparator(comparator: any, max: boolean): BinaryOperatorInterface {
        if (comparator == null) throw new NullPointerExceptionClass();
        return implementInterface(BinaryOperatorInterface, {
            _mj$apply$R$T$U: (t: Thread, callback: CallbackFunction, a: any, b: any) => {
                comparator._mj$compare$int$T$T(t, () => {
                    let result = t.s.pop();
                    t.s.push(max ? (result >= 0 ? a : b) : (result <= 0 ? a : b));
                    if (callback) callback();
                }, a, b);
            }
        });
    }

    static _minBy(comparator: any): BinaryOperatorInterface {
        return BinaryOperatorInterface.byComparator(comparator, false);
    }

    static _maxBy(comparator: any): BinaryOperatorInterface {
        return BinaryOperatorInterface.byComparator(comparator, true);
    }
}

export class BiPredicateInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface BiPredicate<T, U>", comment: JRC.biPredicateInterfaceComment },
        { type: "method", signature: "boolean test(T t, U u)", java: BiPredicateInterface.prototype._mj$test$boolean$T$U, comment: JRC.predicateTestComment },
    ]
    static type: NonPrimitiveType;
    _mj$test$boolean$T$U(t: Thread, callback: CallbackFunction, a: ObjectClassOrNull, b: ObjectClassOrNull) { }
}

export class IntFunctionInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface IntFunction<R>", comment: JRC.intFunctionInterfaceComment },
        { type: "method", signature: "R apply(int value)", java: IntFunctionInterface.prototype._mj$apply$R$int, comment: JRC.functionApplyComment },
    ]
    static type: NonPrimitiveType;
    _mj$apply$R$int(t: Thread, callback: CallbackFunction, value: number) { }
}

export class ToIntFunctionInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface ToIntFunction<T>", comment: JRC.toIntFunctionInterfaceComment },
        { type: "method", signature: "int applyAsInt(T value)", java: ToIntFunctionInterface.prototype._mj$applyAsInt$int$T, comment: JRC.functionApplyComment },
    ]
    static type: NonPrimitiveType;
    _mj$applyAsInt$int$T(t: Thread, callback: CallbackFunction, value: ObjectClassOrNull) { }
}

export class ToDoubleFunctionInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface ToDoubleFunction<T>", comment: JRC.toDoubleFunctionInterfaceComment },
        { type: "method", signature: "double applyAsDouble(T value)", java: ToDoubleFunctionInterface.prototype._mj$applyAsDouble$double$T, comment: JRC.functionApplyComment },
    ]
    static type: NonPrimitiveType;
    _mj$applyAsDouble$double$T(t: Thread, callback: CallbackFunction, value: ObjectClassOrNull) { }
}

export class IntPredicateInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface IntPredicate", comment: JRC.intPredicateInterfaceComment },
        { type: "method", signature: "boolean test(int value)", java: IntPredicateInterface.prototype._mj$test$boolean$int, comment: JRC.predicateTestComment },
    ]
    static type: NonPrimitiveType;
    _mj$test$boolean$int(t: Thread, callback: CallbackFunction, value: number) { }
}

export class IntUnaryOperatorInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface IntUnaryOperator", comment: JRC.intUnaryOperatorInterfaceComment },
        { type: "method", signature: "int applyAsInt(int operand)", java: IntUnaryOperatorInterface.prototype._mj$applyAsInt$int$int, comment: JRC.functionApplyComment },
    ]
    static type: NonPrimitiveType;
    _mj$applyAsInt$int$int(t: Thread, callback: CallbackFunction, value: number) { }
}

export class IntBinaryOperatorInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface IntBinaryOperator", comment: JRC.intBinaryOperatorInterfaceComment },
        { type: "method", signature: "int applyAsInt(int left, int right)", java: IntBinaryOperatorInterface.prototype._mj$applyAsInt$int$int$int, comment: JRC.functionApplyComment },
    ]
    static type: NonPrimitiveType;
    _mj$applyAsInt$int$int$int(t: Thread, callback: CallbackFunction, left: number, right: number) { }
}

export class IntConsumerInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface IntConsumer", comment: JRC.intConsumerInterfaceComment },
        { type: "method", signature: "void accept(int value)", java: IntConsumerInterface.prototype._mj$accept$void$int, comment: JRC.consumerAcceptComment },
    ]
    static type: NonPrimitiveType;
    _mj$accept$void$int(t: Thread, callback: CallbackFunction, value: number) { }
}
