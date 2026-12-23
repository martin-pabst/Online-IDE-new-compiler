import type { JavaThread } from "../../JavaThread";
import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { BiConsumerInterface } from "../functional/BiConsumerInterface.ts";
import { ObjectClass, ObjectClassOrNull, StringClass } from "../javalang/ObjectClassStringClass.ts";
import { ArrayListClass } from "./ArrayListClass.ts";
import { HashSetClass } from "./HashSetClass.ts";
import { lastIndexOfEqualElement } from "./EqualElementSearch.ts";
import { UnsupportedOperationExceptionClass } from "../javalang/UnsupportedOperationException.ts";
import { NullPointerExceptionClass } from "../javalang/NullPointerExceptionClass.ts";
import { MapEntryInterface } from "./MapInterface.ts";
import { asyncLoop, collectionElements } from "../AsyncTools.ts";
import { HashIndex, hasUserDefinedHash } from "./HashIndex.ts";

type Value = {
    k: ObjectClass | null;
    v: ObjectClass | null;
    entry?: MapEntryInterface;      // object returned by entrySet(), created when needed
}

export class HashMapClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class HashMap<K, V> implements Map<K, V>", comment: JRC.hashMapClassComment },

        { type: "method", signature: "HashMap()", native: HashMapClass.prototype._constructor, comment: JRC.hashMapConstructorComment },
        { type: "method", signature: "HashMap(Map<? extends K, ? extends V> m)", java: HashMapClass.prototype._constructorWithMap, comment: JRC.hashMapCopyConstructorComment },

        // from Map-interface
        { type: "method", signature: "int size()", native: HashMapClass.prototype._size, comment: JRC.mapSizeComment },
        { type: "method", signature: "boolean isEmpty()", native: HashMapClass.prototype._isEmpty, comment: JRC.mapIsEmptyComment },
        // get, put, containsKey and remove call hashCode() and equals() of keys of classes which override hashCode()
        // (java methods), so they use the java calling convention. For all other keys they work without any call.
        { type: "method", signature: "boolean containsKey(K key)", java: HashMapClass.prototype._mj$containsKey$boolean$K, comment: JRC.mapContainsKeyComment },
        { type: "method", signature: "boolean containsValue(V value)", java: HashMapClass.prototype._mj$containsValue$boolean$V, comment: JRC.mapContainsValueComment },
        { type: "method", signature: "V get(K key)", java: HashMapClass.prototype._mj$get$V$K, comment: JRC.mapGetComment },
        { type: "method", signature: "V put(K key, V value)", java: HashMapClass.prototype._mj$put$V$K$V, comment: JRC.mapPutComment },
        { type: "method", signature: "void clear()", native: HashMapClass.prototype._clear, comment: JRC.mapClearComment },
        { type: "method", signature: "void forEach(BiConsumer<? super K, ? super V> action)", java: HashMapClass.prototype._mj$forEach$void$BiConsumer, comment: JRC.mapForeachComment },
        { type: "method", signature: "Collection<V> values()", java: HashMapClass.prototype._mj$values$Collection$, comment: JRC.mapValuesComment },
        { type: "method", signature: "Set<K> keySet()", java: HashMapClass.prototype._mj$keySet$Set$, comment: JRC.mapKeySetComment },
        { type: "method", signature: "Set<Map.Entry<K, V>> entrySet()", java: HashMapClass.prototype._mj$entrySet$Set$, comment: JRC.mapEntrySetComment },

        { type: "method", signature: "V remove(K key)", java: HashMapClass.prototype._mj$remove$V$K, comment: JRC.mapRemoveComment1 },
        { type: "method", signature: "boolean remove(K key, V value)", java: HashMapClass.prototype._mj$remove$boolean$K$V, comment: JRC.mapRemoveComment1 },


        // override toString-method
        { type: "method", signature: "String toString()", java: HashMapClass.prototype._mj$toString$String$, comment: JRC.objectToStringComment },


    ]

    static type: NonPrimitiveType;

    map: Map<any, Value> = new Map();

    /** buckets of the keys which have a user defined hashCode() */
    index: HashIndex = new HashIndex();

    _constructor() {
        return this;
    }

    /** new HashMap(m): the entries of m (any Map) */
    _constructorWithMap(t: Thread, callback: CallbackFunction, m: any) {
        if (m == null) throw new NullPointerExceptionClass();
        mapEntries(t, m, (entries) => {
            asyncLoop(entries.length, (i, next) => {
                this._mj$put$V$K$V(t, () => { t.s.pop(); next(); }, entries[i][0], entries[i][1]);
            }, () => {
                t.s.push(this);
                if (callback) callback();
            });
        });
    }

    _size() {
        return this.map.size;
    }

    _isEmpty() {
        return this.map.size == 0;
    }

    /** only for keys without user defined hashCode(), see _mj$containsKey$boolean$K */
    _containsKey(key: ObjectClass) {
        if (key == null) {
            return (typeof this.map.get(null)) !== "undefined";
        } else {
            let hashCode = key.__internalHashCode();
            return (typeof this.map.get(hashCode)) !== "undefined";
        }
    }

    _mj$containsKey$boolean$K(t: Thread, callback: CallbackFunction, key: ObjectClass) {
        if (key != null && !hasUserDefinedHash(key)) {
            t.s.push(this.map.has(key.__internalHashCode()));
            if (callback) callback();
            return;
        }
        this.index.resolve(t, this.map, key, (mapKey) => {
            t.s.push(this.map.has(mapKey));
            if (callback) callback();
        });
    }

    _values() {
        let values: (ObjectClass | null)[] = [];
        this.map.forEach((v, k) => values.push(v.v));
        return values;
    }

    /** as in java, values are compared with equals */
    _mj$containsValue$boolean$V(t: Thread, callback: CallbackFunction, value: ObjectClassOrNull) {
        lastIndexOfEqualElement(t, this._values(), value, (index) => {
            t.s.push(index >= 0);
            if (callback) callback();
        });
    }

    /** only for keys without user defined hashCode(), see _mj$get$V$K */
    _get(key: ObjectClass) {
        if (key == null) {
            return this.map.get(null)?.v ?? null;
        } else {
            let hashCode = key.__internalHashCode();
            return this.map.get(hashCode)?.v ?? null;
        }
    }

    _mj$get$V$K(t: Thread, callback: CallbackFunction, key: ObjectClass) {
        if (key != null && !hasUserDefinedHash(key)) {
            t.s.push(this.map.get(key.__internalHashCode())?.v ?? null);
            if (callback) callback();
            return;
        }
        this.index.resolve(t, this.map, key, (mapKey) => {
            t.s.push(this.map.get(mapKey)?.v ?? null);
            if (callback) callback();
        });
    }

    /** only for keys without user defined hashCode(), see _mj$put$V$K$V. Returns the previous value of key (null if there was none) */
    _put(key: ObjectClass, value: ObjectClass) {
        return this.putAt(key == null ? null : key.__internalHashCode(), key, value);
    }

    private putAt(mapKey: any, key: ObjectClass | null, value: ObjectClass | null) {
        let oldEntry = this.map.get(mapKey);
        if (oldEntry) {
            // as in java, the key which is already in the map stays (and the entry of entrySet() sees the new value)
            let oldValue = oldEntry.v;
            oldEntry.v = value;
            return oldValue;
        }
        this.map.set(mapKey, { k: key, v: value });
        return null;
    }

    _mj$put$V$K$V(t: Thread, callback: CallbackFunction, key: ObjectClass, value: ObjectClass) {
        if (key != null && !hasUserDefinedHash(key)) {
            t.s.push(this.putAt(key.__internalHashCode(), key, value));
            if (callback) callback();
            return;
        }
        this.index.resolve(t, this.map, key, (mapKey, hashCode) => {
            let isNew = !this.map.has(mapKey);
            let oldValue = this.putAt(mapKey, key, value);
            if (isNew && hashCode !== undefined) this.index.register(hashCode, key);
            t.s.push(oldValue);
            if (callback) callback();
        });
    }

    _clear() {
        this.map.clear();
        this.index.clear();
    }

    _mj$forEach$void$BiConsumer(t: Thread, callback: CallbackFunction, biConsumer: BiConsumerInterface) {

        let index: number = -1;
        let elements: Value[] = [];
        this.map.forEach((v, k) => elements.push(v));

        let f = () => {
            index++;
            if (index < elements.length) {
                biConsumer._mj$accept$void$T$U(t, f, elements[index].k!, elements[index].v!);
            } else {
                if (callback) callback();
            }
        }

        f();

    }

    _mj$values$Collection$(t: Thread, callback: CallbackFunction) {
        //@ts-ignore
        t.s.push(new ArrayListClass(this._values()))
        if (callback) callback();
    }

    /** as in java, the set is a view of the keys: removing keys from it removes them from the map */
    _mj$keySet$Set$(t: Thread, callback: CallbackFunction) {
        //@ts-ignore
        t.s.push(new HashSetClass(new KeySetView(this.map, this.index)));
        if (callback) callback();
    }

    /** as in java, the set is a view of the entries: removing entries from it removes them from the map */
    _mj$entrySet$Set$(t: Thread, callback: CallbackFunction) {
        //@ts-ignore
        t.s.push(new HashSetClass(new EntrySetView(this.map)));
        if (callback) callback();
    }

    /**
     * Like java: {key1=value1, key2=value2}, keys and values converted by their toString method
     */
    _mj$toString$String$(t: Thread, callback: CallbackFunction) {
        // keys and values alternately
        let objects: (ObjectClass | null)[] = [];
        this.map.forEach(entry => objects.push(entry.k, entry.v));

        let s = "{";
        let i = 0;

        // toString methods of library classes call their callback before they return, those of classes declared
        // in java code only after some steps. So the loop continues in the callback only in the latter case (otherwise
        // the javascript call stack would grow with each entry).
        let next = () => {
            while (i < objects.length) {
                let index = i++;
                let insideLoop = true;
                let done = false;
                (<JavaThread>t).ToString(() => {
                    let str: StringClass | string | null = t.s.pop();
                    s += (index % 2 == 1 ? "=" : index > 0 ? ", " : "")
                        + (str == null ? "null" : typeof str == "string" ? str : str.value);
                    done = true;
                    if (!insideLoop) next();
                }, objects[index]!);
                insideLoop = false;
                if (!done) return;
            }

            t.s.push(new StringClass(s + "}"));
            if (callback) callback();
        }

        next();
    }


    _mj$remove$V$K(t: Thread, callback: CallbackFunction, key: ObjectClass) {
        this.index.resolve(t, this.map, key, (mapKey) => {
            let entry = this.map.get(mapKey);
            this.map.delete(mapKey);
            t.s.push(entry ? entry.v : null);
            if (callback) callback();
        });
    }

    _mj$remove$boolean$K$V(t: Thread, callback: CallbackFunction, key: ObjectClass, value: ObjectClass) {
        this.index.resolve(t, this.map, key, (hashCode) => {
            let value1: Value | undefined = this.map.get(hashCode);

            if (typeof value1 !== "undefined") {

                // test if value.equals(value1.v);
                let v1 = value1.v;
                if (v1 == null) {
                    if (value == null) {
                        this.map.delete(hashCode);
                    }
                    t.s.push(value == null);
                    if (callback) callback();
                    return;
                }

                v1._mj$equals$boolean$Object(t, () => {
                    const ret = t.s.pop();
                    if (ret) {
                        this.map.delete(hashCode);
                    }
                    t.s.push(ret);
                    if (callback) callback();
                    return;
                }, value);

                return;

            }

            t.s.push(false);
            if (callback) callback();
        });
    }


}

/**
 * Map of the HashSet which HashMap.keySet() returns (HashSet maps hash codes to elements): a view of the keys of the
 * HashMap, as in java. Removing elements removes them from the HashMap, adding elements isn't possible.
 */
class KeySetView {

    constructor(private map: Map<any, Value>, public index: HashIndex) { }

    get size(): number {
        return this.map.size;
    }

    get(hashCode: any): ObjectClassOrNull | undefined {
        let entry = this.map.get(hashCode);
        return entry ? entry.k : undefined;
    }

    set(hashCode: any, element: ObjectClassOrNull): this {
        throw new UnsupportedOperationExceptionClass();
    }

    delete(hashCode: any): boolean {
        return this.map.delete(hashCode);
    }

    clear() {
        this.map.clear();
        this.index.clear();
    }

    *values(): IterableIterator<ObjectClassOrNull> {
        for (let entry of this.map.values()) yield entry.k;
    }

    forEach(action: (element: ObjectClassOrNull, hashCode: any) => void) {
        this.map.forEach((entry, hashCode) => action(entry.k, hashCode));
    }

}

/**
 * Map of the HashSet which HashMap.entrySet() returns: a view of the entries of the HashMap (see KeySetView). The
 * entries read and write the values in the map.
 */
class EntrySetView {

    constructor(private map: Map<any, Value>) { }

    get size(): number {
        return this.map.size;
    }

    private entryOf(record: Value): MapEntryInterface {
        return record.entry ??= MapEntryInterface.create(record.k, record.v, record);
    }

    /**
     * HashSet looks up elements by their internal hash code, which is the entry object itself. Returns the key of the
     * map's record which has this entry object.
     */
    private keyOf(entry: any): { found: boolean, key?: any } {
        let record = entry?.record;
        if (!record) return { found: false };
        let key = record.k == null ? null : record.k.__internalHashCode();
        return { found: this.map.get(key) === record, key };
    }

    get(hashCode: any): MapEntryInterface | undefined {
        let { found, key } = this.keyOf(hashCode);
        return found ? this.entryOf(this.map.get(key)!) : undefined;
    }

    set(hashCode: any, element: ObjectClassOrNull): this {
        throw new UnsupportedOperationExceptionClass();
    }

    delete(hashCode: any): boolean {
        let { found, key } = this.keyOf(hashCode);
        return found && this.map.delete(key);
    }

    clear() {
        this.map.clear();
    }

    *values(): IterableIterator<MapEntryInterface> {
        for (let record of this.map.values()) yield this.entryOf(record);
    }

    forEach(action: (element: MapEntryInterface, hashCode: any) => void) {
        this.map.forEach((record, hashCode) => action(this.entryOf(record), hashCode));
    }

}

/**
 * Keys and values of a map (any class implementing Map) as array of pairs, passed to callback
 */
export function mapEntries(t: Thread, m: any, callback: (entries: [ObjectClassOrNull, ObjectClassOrNull][]) => void) {
    if (m instanceof HashMapClass) {
        let entries: [ObjectClassOrNull, ObjectClassOrNull][] = [];
        m.map.forEach(record => entries.push([record.k, record.v]));
        callback(entries);
        return;
    }
    if (typeof m.getEntries == "function") {
        callback(m.getEntries());
        return;
    }
    m._mj$entrySet$Set$(t, () => {
        let entrySet = t.s.pop();
        collectionElements(t, entrySet, (entryObjects) => {
            let entries: [ObjectClassOrNull, ObjectClassOrNull][] = [];
            asyncLoop(entryObjects.length, (i, next) => {
                let entry = entryObjects[i];
                entry._mj$getKey$K$(t, () => {
                    let key = t.s.pop();
                    entry._mj$getValue$V$(t, () => {
                        entries.push([key, t.s.pop()]);
                        next();
                    });
                });
            }, () => callback(entries));
        });
    });
}

