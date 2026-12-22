import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { JRC } from "../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { implementInterface } from "../AsyncTools.ts";
import { InterfaceClass } from "../javalang/InterfaceClass.ts";
import { ObjectClass } from "../javalang/ObjectClassStringClass.ts";

export class PredicateInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface Predicate<T>", comment: JRC.predicateInterfaceComment },
        { type: "method", signature: "boolean test(T t)", java: PredicateInterface.prototype._mj$test$boolean$T, comment: JRC.predicateTestComment },
        { type: "method", signature: "default Predicate<T> negate()", java: PredicateInterface.prototype._mj$negate$Predicate$, comment: JRC.predicateNegateComment },
        { type: "method", signature: "default Predicate<T> and(Predicate<? super T> other)", java: PredicateInterface.prototype._mj$and$Predicate$Predicate, comment: JRC.predicateAndComment },
        { type: "method", signature: "default Predicate<T> or(Predicate<? super T> other)", java: PredicateInterface.prototype._mj$or$Predicate$Predicate, comment: JRC.predicateOrComment },
        { type: "method", signature: "static <T> Predicate<T> not(Predicate<? super T> target)", native: PredicateInterface._not, comment: JRC.predicateNotComment },
    ]

    static type: NonPrimitiveType;

    _mj$test$boolean$T(t: Thread, callback: CallbackFunction, element: ObjectClass) { }

    static create(test: (t: Thread, callback: CallbackFunction, element: any) => void): PredicateInterface {
        return implementInterface(PredicateInterface, { _mj$test$boolean$T: test });
    }

    _mj$negate$Predicate$(t: Thread, callback: CallbackFunction) {
        t.s.push(PredicateInterface._not(this));
        if (callback) callback();
    }

    static _not(target: PredicateInterface): PredicateInterface {
        return PredicateInterface.create((t, callback, element) => {
            target._mj$test$boolean$T(t, () => {
                t.s.push(!t.s.pop());
                if (callback) callback();
            }, element);
        });
    }

    _mj$and$Predicate$Predicate(t: Thread, callback: CallbackFunction, other: PredicateInterface) {
        let first = this;
        t.s.push(PredicateInterface.create((t, callback, element) => {
            first._mj$test$boolean$T(t, () => {
                if (!t.s.pop()) {
                    t.s.push(false);
                    if (callback) callback();
                } else {
                    other._mj$test$boolean$T(t, callback, element);
                }
            }, element);
        }));
        if (callback) callback();
    }

    _mj$or$Predicate$Predicate(t: Thread, callback: CallbackFunction, other: PredicateInterface) {
        let first = this;
        t.s.push(PredicateInterface.create((t, callback, element) => {
            first._mj$test$boolean$T(t, () => {
                if (t.s.pop()) {
                    t.s.push(true);
                    if (callback) callback();
                } else {
                    other._mj$test$boolean$T(t, callback, element);
                }
            }, element);
        }));
        if (callback) callback();
    }

}
