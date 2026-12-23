import { JRC } from "../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { InterfaceClass } from "../javalang/InterfaceClass.ts";

/**
 * Functional interfaces of java.util.function for primitive types (LongFunction, DoublePredicate, ObjIntConsumer,
 * IntSupplier, ...) which the stream API needs. All of them consist of one abstract method, so their runtime classes
 * are built from a table. The interface methods have no implementation: calls use the java calling convention, and
 * lambda functions and method references implement them.
 *
 * Runtime names of their methods (used by the stream classes): _mj$<name>$<returnType>$<parameterTypes>, e.g.
 * _mj$applyAsLong$long$T for long applyAsLong(T value).
 */

type FunctionalInterfaceKlass = typeof InterfaceClass & { __javaDeclarations: LibraryDeclarations, type: NonPrimitiveType };

function functionalInterface(name: string, declaration: string, method: string, comment: () => string, methodComment: () => string): FunctionalInterfaceKlass {
    let klass = class extends InterfaceClass {
        static __javaDeclarations: LibraryDeclarations = [
            { type: "declaration", signature: declaration, comment },
            { type: "method", signature: method, comment: methodComment },
        ];
        static type: NonPrimitiveType;
    };
    Object.defineProperty(klass, "name", { value: name + "Interface" });
    return klass;
}

export const LongFunctionInterface = functionalInterface("LongFunction", "interface LongFunction<R>", "R apply(long value)", JRC.longFunctionInterfaceComment, JRC.functionApplyComment);
export const DoubleFunctionInterface = functionalInterface("DoubleFunction", "interface DoubleFunction<R>", "R apply(double value)", JRC.doubleFunctionInterfaceComment, JRC.functionApplyComment);
export const ToLongFunctionInterface = functionalInterface("ToLongFunction", "interface ToLongFunction<T>", "long applyAsLong(T value)", JRC.toLongFunctionInterfaceComment, JRC.functionApplyComment);
export const ToIntBiFunctionInterface = functionalInterface("ToIntBiFunction", "interface ToIntBiFunction<T, U>", "int applyAsInt(T t, U u)", JRC.toIntBiFunctionInterfaceComment, JRC.functionApplyComment);
export const ToLongBiFunctionInterface = functionalInterface("ToLongBiFunction", "interface ToLongBiFunction<T, U>", "long applyAsLong(T t, U u)", JRC.toLongBiFunctionInterfaceComment, JRC.functionApplyComment);
export const ToDoubleBiFunctionInterface = functionalInterface("ToDoubleBiFunction", "interface ToDoubleBiFunction<T, U>", "double applyAsDouble(T t, U u)", JRC.toDoubleBiFunctionInterfaceComment, JRC.functionApplyComment);

export const LongPredicateInterface = functionalInterface("LongPredicate", "interface LongPredicate", "boolean test(long value)", JRC.longPredicateInterfaceComment, JRC.predicateTestComment);
export const DoublePredicateInterface = functionalInterface("DoublePredicate", "interface DoublePredicate", "boolean test(double value)", JRC.doublePredicateInterfaceComment, JRC.predicateTestComment);

export const LongUnaryOperatorInterface = functionalInterface("LongUnaryOperator", "interface LongUnaryOperator", "long applyAsLong(long operand)", JRC.longUnaryOperatorInterfaceComment, JRC.functionApplyComment);
export const DoubleUnaryOperatorInterface = functionalInterface("DoubleUnaryOperator", "interface DoubleUnaryOperator", "double applyAsDouble(double operand)", JRC.doubleUnaryOperatorInterfaceComment, JRC.functionApplyComment);
export const LongBinaryOperatorInterface = functionalInterface("LongBinaryOperator", "interface LongBinaryOperator", "long applyAsLong(long left, long right)", JRC.longBinaryOperatorInterfaceComment, JRC.functionApplyComment);
export const DoubleBinaryOperatorInterface = functionalInterface("DoubleBinaryOperator", "interface DoubleBinaryOperator", "double applyAsDouble(double left, double right)", JRC.doubleBinaryOperatorInterfaceComment, JRC.functionApplyComment);

export const IntToLongFunctionInterface = functionalInterface("IntToLongFunction", "interface IntToLongFunction", "long applyAsLong(int value)", JRC.primitiveConversionFunctionInterfaceComment, JRC.functionApplyComment);
export const IntToDoubleFunctionInterface = functionalInterface("IntToDoubleFunction", "interface IntToDoubleFunction", "double applyAsDouble(int value)", JRC.primitiveConversionFunctionInterfaceComment, JRC.functionApplyComment);
export const LongToIntFunctionInterface = functionalInterface("LongToIntFunction", "interface LongToIntFunction", "int applyAsInt(long value)", JRC.primitiveConversionFunctionInterfaceComment, JRC.functionApplyComment);
export const LongToDoubleFunctionInterface = functionalInterface("LongToDoubleFunction", "interface LongToDoubleFunction", "double applyAsDouble(long value)", JRC.primitiveConversionFunctionInterfaceComment, JRC.functionApplyComment);
export const DoubleToIntFunctionInterface = functionalInterface("DoubleToIntFunction", "interface DoubleToIntFunction", "int applyAsInt(double value)", JRC.primitiveConversionFunctionInterfaceComment, JRC.functionApplyComment);
export const DoubleToLongFunctionInterface = functionalInterface("DoubleToLongFunction", "interface DoubleToLongFunction", "long applyAsLong(double value)", JRC.primitiveConversionFunctionInterfaceComment, JRC.functionApplyComment);

export const LongConsumerInterface = functionalInterface("LongConsumer", "interface LongConsumer", "void accept(long value)", JRC.longConsumerInterfaceComment, JRC.consumerAcceptComment);
export const DoubleConsumerInterface = functionalInterface("DoubleConsumer", "interface DoubleConsumer", "void accept(double value)", JRC.doubleConsumerInterfaceComment, JRC.consumerAcceptComment);
export const ObjIntConsumerInterface = functionalInterface("ObjIntConsumer", "interface ObjIntConsumer<T>", "void accept(T t, int value)", JRC.objPrimitiveConsumerInterfaceComment, JRC.consumerAcceptComment);
export const ObjLongConsumerInterface = functionalInterface("ObjLongConsumer", "interface ObjLongConsumer<T>", "void accept(T t, long value)", JRC.objPrimitiveConsumerInterfaceComment, JRC.consumerAcceptComment);
export const ObjDoubleConsumerInterface = functionalInterface("ObjDoubleConsumer", "interface ObjDoubleConsumer<T>", "void accept(T t, double value)", JRC.objPrimitiveConsumerInterfaceComment, JRC.consumerAcceptComment);

export const IntSupplierInterface = functionalInterface("IntSupplier", "interface IntSupplier", "int getAsInt()", JRC.primitiveSupplierInterfaceComment, JRC.supplierGetComment);
export const LongSupplierInterface = functionalInterface("LongSupplier", "interface LongSupplier", "long getAsLong()", JRC.primitiveSupplierInterfaceComment, JRC.supplierGetComment);
export const DoubleSupplierInterface = functionalInterface("DoubleSupplier", "interface DoubleSupplier", "double getAsDouble()", JRC.primitiveSupplierInterfaceComment, JRC.supplierGetComment);
export const BooleanSupplierInterface = functionalInterface("BooleanSupplier", "interface BooleanSupplier", "boolean getAsBoolean()", JRC.primitiveSupplierInterfaceComment, JRC.supplierGetComment);

export const primitiveFunctionalInterfaces = [
    LongFunctionInterface, DoubleFunctionInterface, ToLongFunctionInterface, ToIntBiFunctionInterface, ToLongBiFunctionInterface,
    ToDoubleBiFunctionInterface, LongPredicateInterface, DoublePredicateInterface, LongUnaryOperatorInterface,
    DoubleUnaryOperatorInterface, LongBinaryOperatorInterface, DoubleBinaryOperatorInterface, IntToLongFunctionInterface,
    IntToDoubleFunctionInterface, LongToIntFunctionInterface, LongToDoubleFunctionInterface, DoubleToIntFunctionInterface,
    DoubleToLongFunctionInterface, LongConsumerInterface, DoubleConsumerInterface, ObjIntConsumerInterface,
    ObjLongConsumerInterface, ObjDoubleConsumerInterface, IntSupplierInterface, LongSupplierInterface,
    DoubleSupplierInterface, BooleanSupplierInterface,
];
