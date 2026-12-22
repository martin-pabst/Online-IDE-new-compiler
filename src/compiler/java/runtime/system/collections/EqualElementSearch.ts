import { Thread } from "../../../../common/interpreter/Thread.ts";
import { ObjectClass, ObjectClassOrNull } from "../javalang/ObjectClassStringClass.ts";

/**
 * Index of the last element of elements which equals element (as in java: element.equals(e), null equals only
 * null), -1 if there is none. element.equals is a java method, so the result is passed to callback (maybe after some
 * steps of the thread).
 */
export function lastIndexOfEqualElement(t: Thread, elements: ObjectClassOrNull[], element: ObjectClassOrNull, callback: (index: number) => void) {
    if (element == null || element._mj$equals$boolean$Object == ObjectClass.prototype._mj$equals$boolean$Object) {
        callback(elements.lastIndexOf(element));
        return;
    }

    // equals methods of library classes call their callback before they return, those of classes declared in java
    // code only after some steps. So the loop continues in the callback only in the latter case (otherwise the
    // javascript call stack would grow with each element).
    let index = elements.length - 1;
    let next = () => {
        while (index >= 0) {
            let insideLoop = true;
            let result: boolean | undefined;
            let current = index;
            element._mj$equals$boolean$Object(t, () => {
                result = t.s.pop();
                if (result) {
                    callback(current);
                } else if (!insideLoop) {
                    index--;
                    next();
                }
            }, elements[current]);
            insideLoop = false;
            if (result !== false) return;      // found or equals hasn't returned yet
            index--;
        }
        callback(-1);
    }
    next();
}
