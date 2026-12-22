import { CallbackFunction } from "../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../common/interpreter/Thread.ts";
import { NullPointerExceptionClass } from "./javalang/NullPointerExceptionClass.ts";
import { ObjectClass, ObjectClassOrNull, StringClass } from "./javalang/ObjectClassStringClass.ts";

/**
 * Object which implements a library interface (e.g. the Comparator returned by Comparator.comparing): an Object with
 * the methods of the interface's runtime class (and its super interfaces, so default methods work) and the given
 * implementations (java calling convention, e.g. _mj$compare$int$T$T). getType() is the interface's type, so
 * instanceof and getClass() see the interface.
 */
export function implementInterface<T = any>(interfaceClass: any, methods: Record<string, Function>): T {
    let o: any = new ObjectClass();
    let prototypes: any[] = [];
    for (let p = interfaceClass.prototype; p && p != Object.prototype; p = Object.getPrototypeOf(p)) prototypes.unshift(p);
    for (let p of prototypes) {
        for (let name of Object.getOwnPropertyNames(p)) {
            if (name.startsWith("_mj$")) o[name] = p[name];
        }
    }
    Object.assign(o, methods);
    o.getType = () => interfaceClass.type;
    return o;
}

/**
 * Loop of a library method which calls java methods: body(index, next) is called for index = 0, 1, ..., count - 1 and
 * calls next() once the java method it called has returned (or at once if it called none). next(true) leaves the loop.
 * done is called once at the end.
 *
 * Library methods call their callback before they return, methods declared in java code only after some steps of the
 * thread. The loop continues in the callback only in the latter case, so the javascript stack doesn't grow with each
 * element.
 */
export function asyncLoop(count: number | (() => number), body: (index: number, next: (stop?: boolean) => void) => void, done: () => void) {
    let index = 0;
    let stopped = false;
    let getCount = typeof count == "number" ? () => count : count;

    let run = () => {
        while (!stopped && index < getCount()) {
            let current = index++;
            let insideLoop = true;
            let returned = false;
            body(current, (stop?: boolean) => {
                if (stop) stopped = true;
                returned = true;
                if (!insideLoop) run();
            });
            insideLoop = false;
            if (!returned) return;
        }
        done();
    }

    run();
}

/**
 * Calls a java method which pushes its result onto the stack and passes the popped result to callback.
 */
export function callAndPop(t: Thread, call: (callback: CallbackFunction) => void, callback: (result: any) => void) {
    call(() => callback(t.s.pop()));
}

/**
 * Natural ordering as in java (Comparable.compareTo): a.compareTo(b). Javascript strings (elements of String arrays)
 * and numbers are compared directly. As in java, null leads to a NullPointerException.
 */
export function compareNaturally(t: Thread, a: any, b: any, callback: (result: number) => void) {
    if (a == null || b == null) throw new NullPointerExceptionClass();
    if (typeof a == "string" || typeof a == "number") {
        let a1 = a;
        let b1: any = b instanceof StringClass ? b.value : (typeof b == "object" ? b.value : b);
        callback(a1 < b1 ? -1 : (a1 > b1 ? 1 : 0));
        return;
    }
    if (typeof b == "string") b = new StringClass(b);
    a._mj$compareTo$int$T(t, () => callback(t.s.pop()), b);
}

/**
 * Compares a and b with the given comparator, or naturally if comparator is null.
 */
export function compareWith(t: Thread, comparator: any, a: ObjectClassOrNull, b: ObjectClassOrNull, callback: (result: number) => void) {
    if (comparator == null) {
        compareNaturally(t, a, b, callback);
    } else {
        comparator._mj$compare$int$T$T(t, () => callback(t.s.pop()), a, b);
    }
}

/**
 * Stable merge sort of elements (in place) which calls a java comparison for each pair. Comparisons are done one
 * after another (asyncLoop), then callback is called.
 */
export function asyncSort(t: Thread, elements: any[], compare: (a: any, b: any, callback: (result: number) => void) => void, callback: () => void) {
    let n = elements.length;
    if (n <= 1) { callback(); return; }

    let source = elements.slice();
    let target = new Array(n);
    let width = 1;

    // one pass merges runs of length width
    let pass = () => {
        if (width >= n) {
            for (let i = 0; i < n; i++) elements[i] = source[i];
            callback();
            return;
        }

        let runStart = 0;
        let left = 0, leftEnd = 0, right = 0, rightEnd = 0, k = 0;
        let startRun = () => {
            left = runStart; leftEnd = Math.min(runStart + width, n);
            right = leftEnd; rightEnd = Math.min(runStart + 2 * width, n);
            k = runStart;
        }
        startRun();

        // each loop iteration places one element into target
        asyncLoop(n, (_index, next) => {
            if (left < leftEnd && right < rightEnd) {
                compare(source[left], source[right], (result) => {
                    target[k++] = result <= 0 ? source[left++] : source[right++];
                    if (k == rightEnd) { runStart = rightEnd; startRun(); }
                    next();
                });
                return;
            }
            target[k++] = left < leftEnd ? source[left++] : source[right++];
            if (k == rightEnd) { runStart = rightEnd; startRun(); }
            next();
        }, () => {
            let z = source; source = target; target = z;
            width *= 2;
            pass();
        });
    }

    pass();
}

/**
 * value as java's String.valueOf(Object) converts it, passed to callback: null -> "null", objects by their toString
 * method, arrays like Arrays.deepToString (javascript strings and numbers are taken as they are).
 */
export function javaToString(t: Thread, value: any, callback: (s: string) => void) {
    if (value == null) { callback("null"); return; }
    if (Array.isArray(value)) { elementsToString(t, value, callback); return; }
    if (typeof value == "object") {
        if (value instanceof StringClass) { callback(value.value); return; }
        value._mj$toString$String$(t, () => {
            let s: any = t.s.pop();
            callback(s == null ? "null" : (typeof s == "string" ? s : s.value));
        });
        return;
    }
    callback("" + value);
}

/**
 * [e1, e2, ...] with each element converted by javaToString (as Arrays.toString and AbstractCollection.toString do).
 */
export function elementsToString(t: Thread, elements: any[], callback: (s: string) => void) {
    let parts: string[] = [];
    asyncLoop(elements.length, (i, next) => {
        javaToString(t, elements[i], (s) => { parts.push(s); next(); });
    }, () => callback("[" + parts.join(", ") + "]"));
}

/**
 * Elements of a java collection (library or user class) as array, passed to callback.
 */
export function collectionElements(t: Thread, collection: any, callback: (elements: any[]) => void) {
    if (collection == null) throw new NullPointerExceptionClass();
    if (typeof collection.getElements == "function") { callback(collection.getElements().slice()); return; }
    collection._mj$toArray$Object_I$(t, () => callback((<any[]>t.s.pop()).slice()));
}

/**
 * element1.equals(element2) as in java (null equals only null), result passed to callback
 */
export function javaEquals(t: Thread, a: any, b: any, callback: (equal: boolean) => void) {
    if (a == null || b == null) { callback(a == b); return; }
    if (typeof a != "object") {
        callback(a === (b instanceof StringClass ? b.value : (typeof b == "object" && !Array.isArray(b) ? b.value : b)));
        return;
    }
    if (typeof b == "string") b = new StringClass(b);
    a._mj$equals$boolean$Object(t, () => callback(t.s.pop()), b);
}

/**
 * Elements of a java Iterable (library or user class) as array, passed to callback
 */
export function iterableElements(t: Thread, iterable: any, callback: (elements: any[]) => void) {
    if (iterable == null) throw new NullPointerExceptionClass();
    if (typeof iterable.getElements == "function" || typeof iterable._mj$toArray$Object_I$ == "function") {
        collectionElements(t, iterable, callback);
        return;
    }
    iterable._mj$iterator$Iterator$(t, () => {
        let iterator = t.s.pop();
        let elements: any[] = [];
        let hasNext = true;
        asyncLoop(() => hasNext ? Number.MAX_SAFE_INTEGER : 0, (_i, next) => {
            iterator._mj$hasNext$boolean$(t, () => {
                hasNext = t.s.pop();
                if (!hasNext) { next(true); return; }
                iterator._mj$next$E$(t, () => { elements.push(t.s.pop()); next(); });
            });
        }, () => callback(elements));
    });
}
