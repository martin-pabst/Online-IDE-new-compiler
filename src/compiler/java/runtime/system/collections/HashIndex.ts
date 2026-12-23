import { Thread } from "../../../../common/interpreter/Thread.ts";
import { asyncLoop } from "../AsyncTools.ts";
import { ObjectClass } from "../javalang/ObjectClassStringClass.ts";

let objectHashCode: Function | undefined;
let objectInternalHashCode: Function | undefined;

/**
 * true if key is an object of a class which overrides hashCode() (typically a class declared in java code) and which
 * is not compared by value by __internalHashCode (String, wrappers, ...). Only such keys need hashCode() and equals().
 * All other keys are found by the javascript Map directly (key.__internalHashCode()), which is the fast path of
 * HashMap and HashSet.
 */
export function hasUserDefinedHash(key: any): boolean {
    return key._mj$hashCode$int$ !== (objectHashCode ??= ObjectClass.prototype._mj$hashCode$int$)
        && key.__internalHashCode === (objectInternalHashCode ??= ObjectClass.prototype.__internalHashCode);
}

/**
 * Buckets for the keys of one HashMap/HashSet which have a user defined hashCode(): hashCode -> keys with this hashCode.
 *
 * The javascript Map of the HashMap/HashSet stays the only place where keys are stored: a key with user defined
 * hashCode is stored under the first key object which has been inserted for it (the identity of the object, as
 * Object.__internalHashCode returns it). The buckets only tell which stored key object is equal to a given key.
 * Keys removed from the Map (also through a view like keySet()) are dropped from the buckets when they are looked at
 * the next time.
 */
export class HashIndex {

    private buckets: Map<number, any[]> | undefined;

    /**
     * Passes the key under which key is (or would be) stored in store (the javascript Map) to callback. For keys with
     * user defined hashCode this is the stored key which equals key, if there is one, otherwise key itself. Their
     * hashCode is passed as second argument, so that the caller can register new keys (register).
     *
     * hashCode() and equals() are java methods: callback may be called after some steps of the thread.
     */
    resolve(t: Thread, store: { get(key: any): any }, key: any, callback: (mapKey: any, hashCode?: number) => void) {
        if (key == null) { callback(null); return; }
        if (!hasUserDefinedHash(key)) { callback(key.__internalHashCode()); return; }

        key._mj$hashCode$int$(t, () => {
            let hashCode: number = t.s.pop();
            let bucket = this.buckets?.get(hashCode);
            if (!bucket) { callback(key, hashCode); return; }

            // drop keys which have been removed from store
            let candidates = bucket.filter(k => store.get(k) !== undefined);
            if (candidates.length != bucket.length) {
                if (candidates.length == 0) this.buckets!.delete(hashCode); else this.buckets!.set(hashCode, candidates);
            }

            let found: any = undefined;
            asyncLoop(candidates.length, (i, next) => {
                key._mj$equals$boolean$Object(t, () => {
                    if (t.s.pop()) {
                        found = candidates[i];
                        next(true);
                    } else {
                        next();
                    }
                }, candidates[i]);
            }, () => callback(found === undefined ? key : found, hashCode));
        });
    }

    /** key has just been inserted into the store under its own identity */
    register(hashCode: number, key: any) {
        this.buckets ??= new Map();
        let bucket = this.buckets.get(hashCode);
        if (bucket) bucket.push(key); else this.buckets.set(hashCode, [key]);
    }

    clear() {
        this.buckets?.clear();
    }

}
