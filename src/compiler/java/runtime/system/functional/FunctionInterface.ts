import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { JRC } from "../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { implementInterface } from "../AsyncTools.ts";
import { InterfaceClass } from "../javalang/InterfaceClass.ts";
import { ObjectClass, ObjectClassOrNull } from "../javalang/ObjectClassStringClass.ts";

export class FunctionInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface Function<E,F>", comment: JRC.functionInterfaceComment },
        { type: "method", signature: "F apply(E e)", java: FunctionInterface.prototype._mj$apply$F$E, comment: JRC.functionApplyComment },
        { type: "method", signature: "default <V> Function<E, V> andThen(Function<? super F, ? extends V> after)", java: FunctionInterface.prototype._mj$andThen$Function$Function, comment: JRC.functionAndThenComment },
        { type: "method", signature: "default <V> Function<V, F> compose(Function<? super V, ? extends E> before)", java: FunctionInterface.prototype._mj$compose$Function$Function, comment: JRC.functionComposeComment },
        { type: "method", signature: "static <T> Function<T, T> identity()", native: FunctionInterface._identity, comment: JRC.functionIdentityComment },
    ]

    static type: NonPrimitiveType;

    _mj$apply$F$E(t: Thread, callback: CallbackFunction, element: ObjectClassOrNull) { }

    static create(apply: (t: Thread, callback: CallbackFunction, element: any) => void): FunctionInterface {
        return implementInterface(FunctionInterface, { _mj$apply$F$E: apply });
    }

    _mj$andThen$Function$Function(t: Thread, callback: CallbackFunction, after: FunctionInterface) {
        let first = this;
        t.s.push(FunctionInterface.create((t, callback, element) => {
            first._mj$apply$F$E(t, () => after._mj$apply$F$E(t, callback, t.s.pop()), element);
        }));
        if (callback) callback();
    }

    _mj$compose$Function$Function(t: Thread, callback: CallbackFunction, before: FunctionInterface) {
        let second = this;
        t.s.push(FunctionInterface.create((t, callback, element) => {
            before._mj$apply$F$E(t, () => second._mj$apply$F$E(t, callback, t.s.pop()), element);
        }));
        if (callback) callback();
    }

    static _identity(): FunctionInterface {
        return FunctionInterface.create((t, callback, element) => {
            t.s.push(element);
            if (callback) callback();
        });
    }

}
