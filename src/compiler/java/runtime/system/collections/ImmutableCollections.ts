import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { IllegalArgumentExceptionClass } from "../javalang/IllegalArgumentException.ts";
import { NullPointerExceptionClass } from "../javalang/NullPointerExceptionClass.ts";
import { ObjectClassOrNull } from "../javalang/ObjectClassStringClass.ts";
import { UnsupportedOperationExceptionClass } from "../javalang/UnsupportedOperationException.ts";
import { ArrayListClass } from "./ArrayListClass.ts";
import { HashMapClass } from "./HashMapClass.ts";
import { HashSetClass } from "./HashSetClass.ts";
import { asyncLoop } from "../AsyncTools.ts";
import type { Throwable } from "../../../../common/interpreter/ThrowableType.ts";

/**
 * Unmodifiable collections returned by List.of, Set.of, Map.of, List.copyOf, ... As in java, every method which would
 * change them throws an UnsupportedOperationException and they don't accept null elements.
 *
 * They are subclasses of ArrayList, HashSet and HashMap without declarations of their own, so getClass() shows these
 * classes (java: java.util.ImmutableCollections$ListN, ...). The methods which change the collections are overridden
 * under the names the calls via the interfaces use (native methods are called by their java wrappers).
 */

function unsupported(): never {
    throw new UnsupportedOperationExceptionClass();
}

function checkNotNull(elements: any[]) {
    for (let e of elements) if (e == null) throw new NullPointerExceptionClass();
}

export class ImmutableListClass extends ArrayListClass {

    static of(elements: ObjectClassOrNull[]): ImmutableListClass {
        checkNotNull(elements);
        return new ImmutableListClass(Array.from(elements));
    }

    _add(element: ObjectClassOrNull): boolean { unsupported(); }
    _addWithIndex(index: number, element: ObjectClassOrNull): boolean { unsupported(); }
    _removeWithIndex(index: number): ObjectClassOrNull { unsupported(); }
    _setWithIndex(index: number, element: ObjectClassOrNull): ObjectClassOrNull { unsupported(); }
    _clear() { unsupported(); }
    _mj$addAll$boolean$Collection() { unsupported(); }
    _mj$addAll$boolean$int$Collection() { unsupported(); }
    _mj$remove$boolean$E() { unsupported(); }
    _mj$removeAll$boolean$Collection() { unsupported(); }
    _mj$sort$void$Comparator() { unsupported(); }
}

export class ImmutableSetClass extends HashSetClass {

    /**
     * Set.of: duplicates are an error. The elements are added with the java calling convention, because they may
     * have a hashCode() declared in java code; so the set is passed to callback (maybe after some steps of the thread).
     */
    static of(t: Thread, elements: ObjectClassOrNull[], callback: (set: ImmutableSetClass) => void) {
        ImmutableSetClass.create(t, elements, true, callback);
    }

    /** Set.copyOf: duplicates are allowed */
    static copyOf(t: Thread, elements: ObjectClassOrNull[], callback: (set: ImmutableSetClass) => void) {
        ImmutableSetClass.create(t, elements, false, callback);
    }

    private static create(t: Thread, elements: ObjectClassOrNull[], rejectDuplicates: boolean, callback: (set: ImmutableSetClass) => void) {
        checkNotNull(elements);
        let set = new ImmutableSetClass();
        let error: Throwable | undefined;
        let synchronous = true;
        asyncLoop(elements.length, (i, next) => {
            HashSetClass.prototype._mj$add$boolean$E.call(set, t, () => {
                if (!t.s.pop() && rejectDuplicates) {
                    error = new IllegalArgumentExceptionClass("duplicate element: " + set.debugString(elements[i]));
                    next(true);
                } else {
                    next();
                }
            }, elements[i]);
        }, () => {
            if (error) {
                if (synchronous) throw error; else t.throwAsSoonAsPossible(error);
                return;
            }
            callback(set);
        });
        synchronous = false;
    }

    debugString(e: any): string {
        return typeof e?.debugOutput == "function" ? e.debugOutput() : "" + e;
    }

    _add(element: ObjectClassOrNull): boolean { unsupported(); }
    _mj$add$boolean$E() { unsupported(); }
    _mj$addAll$boolean$Collection() { unsupported(); }
    _mj$clear$void$() { unsupported(); }
    _mj$remove$boolean$E() { unsupported(); }
    _mj$removeAll$boolean$Collection() { unsupported(); }
}

export class ImmutableMapClass extends HashMapClass {

    /** keysAndValues: k1, v1, k2, v2, ... */
    static of(t: Thread, keysAndValues: ObjectClassOrNull[], callback: (map: ImmutableMapClass) => void) {
        checkNotNull(keysAndValues);
        let map = new ImmutableMapClass();
        let error: Throwable | undefined;
        let synchronous = true;
        // the keys may have a hashCode() declared in java code: java calling convention
        asyncLoop(keysAndValues.length / 2, (i, next) => {
            let key = keysAndValues[2 * i];
            HashMapClass.prototype._mj$containsKey$boolean$K.call(map, t, () => {
                if (t.s.pop()) {
                    error = new IllegalArgumentExceptionClass("duplicate key: " + ImmutableSetClass.prototype.debugString(key));
                    next(true);
                    return;
                }
                HashMapClass.prototype._mj$put$V$K$V.call(map, t, () => { t.s.pop(); next(); }, key, keysAndValues[2 * i + 1]);
            }, key);
        }, () => {
            if (error) {
                if (synchronous) throw error; else t.throwAsSoonAsPossible(error);
                return;
            }
            callback(map);
        });
        synchronous = false;
    }

    _put(key: any, value: any): any { unsupported(); }
    _mj$put$V$K$V() { unsupported(); }
    _clear() { unsupported(); }
    _mj$remove$V$K(t: Thread, callback: CallbackFunction, key: any) { unsupported(); }
    _mj$remove$boolean$K$V(t: Thread, callback: CallbackFunction, key: any, value: any) { unsupported(); }
}

