import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { ConcurrentModificationExceptionClass } from "../javalang/ConcurrentModificationException.ts";
import { NoSuchElementExceptionClass } from "../javalang/NoSuchElementException.ts";
import { ObjectClass, ObjectClassOrNull } from "../javalang/ObjectClassStringClass.ts";

/**
 * Iterator over the elements of a collection which keeps them in an array, with the behaviour of java's iterators:
 * hasNext() is false when the next position is the current size, next() throws a NoSuchElementException after the
 * last element and, if checkModification is true, a ConcurrentModificationException if the number of elements has
 * changed since the iterator was created (the same rule as for enhanced for loops, see CHECK_CONCURRENT_MODIFICATION).
 * @param getElements returns the current array of the collection
 * @param descending iterates from the last element to the first one
 */
export function createListIterator(getElements: () => ObjectClassOrNull[], checkModification: boolean, descending: boolean = false): ObjectClass {
    let iterator = new ObjectClass();
    let size = getElements().length;
    let position = 0;

    //@ts-ignore
    iterator["_mj$hasNext$boolean$"] = (t: Thread, callback: CallbackFunction) => {
        t.s.push(position != getElements().length);
        if (callback) callback();
    }

    //@ts-ignore
    iterator["_mj$next$E$"] = (t: Thread, callback: CallbackFunction) => {
        let elements = getElements();
        if (checkModification && elements.length != size) throw new ConcurrentModificationExceptionClass();
        if (position >= elements.length) throw new NoSuchElementExceptionClass();
        let index = descending ? elements.length - 1 - position : position;
        position++;
        t.s.push(elements[index]);
        if (callback) callback();
    }

    return iterator;
}
