import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { IllegalArgumentExceptionClass } from "../javalang/IllegalArgumentException.ts";
import { NullPointerExceptionClass } from "../javalang/NullPointerExceptionClass.ts";
import { ObjectClassOrNull } from "../javalang/ObjectClassStringClass.ts";
import { UnsupportedOperationExceptionClass } from "../javalang/UnsupportedOperationException.ts";
import { ArrayListClass } from "./ArrayListClass.ts";
import { HashMapClass } from "./HashMapClass.ts";
import { HashSetClass } from "./HashSetClass.ts";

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

    static of(elements: ObjectClassOrNull[]): ImmutableSetClass {
        checkNotNull(elements);
        let set = new ImmutableSetClass();
        for (let e of elements) {
            if (!HashSetClass.prototype._add.call(set, e)) {
                throw new IllegalArgumentExceptionClass("duplicate element: " + set.debugString(e));
            }
        }
        return set;
    }

    /** Set.copyOf: duplicates are allowed */
    static copyOf(elements: ObjectClassOrNull[]): ImmutableSetClass {
        checkNotNull(elements);
        let set = new ImmutableSetClass();
        for (let e of elements) HashSetClass.prototype._add.call(set, e);
        return set;
    }

    debugString(e: any): string {
        return typeof e?.debugOutput == "function" ? e.debugOutput() : "" + e;
    }

    _add(element: ObjectClassOrNull): boolean { unsupported(); }
    _mj$addAll$boolean$Collection() { unsupported(); }
    _mj$clear$void$() { unsupported(); }
    _mj$remove$boolean$E() { unsupported(); }
    _mj$removeAll$boolean$Collection() { unsupported(); }
}

export class ImmutableMapClass extends HashMapClass {

    /** keysAndValues: k1, v1, k2, v2, ... */
    static of(keysAndValues: ObjectClassOrNull[]): ImmutableMapClass {
        checkNotNull(keysAndValues);
        let map = new ImmutableMapClass();
        for (let i = 0; i < keysAndValues.length; i += 2) {
            let key = keysAndValues[i];
            if (map._containsKey(key!)) throw new IllegalArgumentExceptionClass("duplicate key: " + ImmutableSetClass.prototype.debugString(key));
            HashMapClass.prototype._put.call(map, key, keysAndValues[i + 1]);
        }
        return map;
    }

    _put(key: any, value: any): any { unsupported(); }
    _clear() { unsupported(); }
    _mj$remove$V$K(t: Thread, callback: CallbackFunction, key: any) { unsupported(); }
    _mj$remove$boolean$K$V(t: Thread, callback: CallbackFunction, key: any, value: any) { unsupported(); }
}

