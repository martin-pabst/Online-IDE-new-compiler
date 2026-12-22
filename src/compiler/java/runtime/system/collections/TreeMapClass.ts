import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { asyncLoop, compareWith, elementsToString, javaEquals, javaToString } from "../AsyncTools.ts";
import { BiConsumerInterface } from "../functional/BiConsumerInterface.ts";
import { NoSuchElementExceptionClass } from "../javalang/NoSuchElementException.ts";
import { NullPointerExceptionClass } from "../javalang/NullPointerExceptionClass.ts";
import { ObjectClass, ObjectClassOrNull, StringClass } from "../javalang/ObjectClassStringClass.ts";
import { UnsupportedOperationExceptionClass } from "../javalang/UnsupportedOperationException.ts";
import { ArrayListClass } from "./ArrayListClass.ts";
import { ComparatorInterface } from "./ComparatorInterface.ts";
import { HashSetClass } from "./HashSetClass.ts";
import { mapEntries } from "./HashMapClass.ts";
import { MapEntryInterface } from "./MapInterface.ts";

type Record = {
    k: ObjectClassOrNull;
    v: ObjectClassOrNull;
    entry?: MapEntryInterface;      // object returned by entrySet() and the ...Entry methods, created when needed
}

/**
 * java.util.TreeMap: map whose keys are sorted by their natural ordering (compareTo) or by a comparator. The records
 * are kept in an array sorted by key; keys are found by binary search. Comparing keys may call java methods
 * (compareTo/compare of classes declared in java), so all methods which compare keys have the java calling
 * convention.
 */
export class TreeMapClass extends ObjectClass {

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class TreeMap<K, V> implements Map<K, V>", comment: JRC.treeMapClassComment },

        { type: "method", signature: "TreeMap()", native: TreeMapClass.prototype._constructor, comment: JRC.treeMapConstructorComment },
        { type: "method", signature: "TreeMap(Comparator<? super K> comparator)", native: TreeMapClass.prototype._constructorWithComparator, comment: JRC.treeMapConstructorComparatorComment },
        { type: "method", signature: "TreeMap(Map<? extends K, ? extends V> m)", java: TreeMapClass.prototype._constructorWithMap, comment: JRC.treeMapConstructorMapComment },

        // Map
        { type: "method", signature: "int size()", native: TreeMapClass.prototype._size, comment: JRC.mapSizeComment },
        { type: "method", signature: "boolean isEmpty()", native: TreeMapClass.prototype._isEmpty, comment: JRC.mapIsEmptyComment },
        { type: "method", signature: "boolean containsKey(K key)", java: TreeMapClass.prototype._mj$containsKey$boolean$K, comment: JRC.mapContainsKeyComment },
        { type: "method", signature: "boolean containsValue(V value)", java: TreeMapClass.prototype._mj$containsValue$boolean$V, comment: JRC.mapContainsValueComment },
        { type: "method", signature: "V get(K key)", java: TreeMapClass.prototype._mj$get$V$K, comment: JRC.mapGetComment },
        { type: "method", signature: "V put(K key, V value)", java: TreeMapClass.prototype._mj$put$V$K$V, comment: JRC.mapPutComment },
        { type: "method", signature: "void clear()", native: TreeMapClass.prototype._clear, comment: JRC.mapClearComment },
        { type: "method", signature: "void forEach(BiConsumer<? super K, ? super V> action)", java: TreeMapClass.prototype._mj$forEach$void$BiConsumer, comment: JRC.mapForeachComment },
        { type: "method", signature: "Collection<V> values()", native: TreeMapClass.prototype._values, comment: JRC.mapValuesComment },
        { type: "method", signature: "Set<K> keySet()", native: TreeMapClass.prototype._keySet, comment: JRC.treeMapKeySetComment },
        { type: "method", signature: "Set<Map.Entry<K, V>> entrySet()", native: TreeMapClass.prototype._entrySet, comment: JRC.treeMapEntrySetComment },
        { type: "method", signature: "V remove(K key)", java: TreeMapClass.prototype._mj$remove$V$K, comment: JRC.mapRemoveComment1 },
        { type: "method", signature: "boolean remove(K key, V value)", java: TreeMapClass.prototype._mj$remove$boolean$K$V, comment: JRC.mapRemoveComment1 },

        // NavigableMap, SortedMap
        { type: "method", signature: "K firstKey()", native: TreeMapClass.prototype._firstKey, comment: JRC.treeMapFirstKeyComment },
        { type: "method", signature: "K lastKey()", native: TreeMapClass.prototype._lastKey, comment: JRC.treeMapLastKeyComment },
        { type: "method", signature: "Map.Entry<K, V> firstEntry()", native: TreeMapClass.prototype._firstEntry, comment: JRC.treeMapFirstEntryComment },
        { type: "method", signature: "Map.Entry<K, V> lastEntry()", native: TreeMapClass.prototype._lastEntry, comment: JRC.treeMapLastEntryComment },
        { type: "method", signature: "Map.Entry<K, V> pollFirstEntry()", native: TreeMapClass.prototype._pollFirstEntry, comment: JRC.treeMapPollFirstEntryComment },
        { type: "method", signature: "Map.Entry<K, V> pollLastEntry()", native: TreeMapClass.prototype._pollLastEntry, comment: JRC.treeMapPollLastEntryComment },
        { type: "method", signature: "K floorKey(K key)", java: TreeMapClass.prototype._mj$floorKey$K$K, comment: JRC.treeMapFloorKeyComment },
        { type: "method", signature: "K ceilingKey(K key)", java: TreeMapClass.prototype._mj$ceilingKey$K$K, comment: JRC.treeMapCeilingKeyComment },
        { type: "method", signature: "K lowerKey(K key)", java: TreeMapClass.prototype._mj$lowerKey$K$K, comment: JRC.treeMapLowerKeyComment },
        { type: "method", signature: "K higherKey(K key)", java: TreeMapClass.prototype._mj$higherKey$K$K, comment: JRC.treeMapHigherKeyComment },
        { type: "method", signature: "Map.Entry<K, V> floorEntry(K key)", java: TreeMapClass.prototype._mj$floorEntry$Map_Entry$K, comment: JRC.treeMapFloorKeyComment },
        { type: "method", signature: "Map.Entry<K, V> ceilingEntry(K key)", java: TreeMapClass.prototype._mj$ceilingEntry$Map_Entry$K, comment: JRC.treeMapCeilingKeyComment },
        { type: "method", signature: "Map.Entry<K, V> lowerEntry(K key)", java: TreeMapClass.prototype._mj$lowerEntry$Map_Entry$K, comment: JRC.treeMapLowerKeyComment },
        { type: "method", signature: "Map.Entry<K, V> higherEntry(K key)", java: TreeMapClass.prototype._mj$higherEntry$Map_Entry$K, comment: JRC.treeMapHigherKeyComment },
        { type: "method", signature: "Comparator<? super K> comparator()", native: TreeMapClass.prototype._comparator, comment: JRC.treeMapComparatorComment },

        { type: "method", signature: "String toString()", java: TreeMapClass.prototype._mj$toString$String$, comment: JRC.objectToStringComment },
    ]

    static type: NonPrimitiveType;

    /** sorted by key */
    records: Record[] = [];

    /** null: natural ordering */
    comparatorObject: ComparatorInterface | null = null;

    _constructor() {
        return this;
    }

    _constructorWithComparator(comparator: ComparatorInterface | null) {
        this.comparatorObject = comparator;
        return this;
    }

    /** as in java, a TreeMap (here: also any sorted source) keeps the comparator of m */
    _constructorWithMap(t: Thread, callback: CallbackFunction, m: any) {
        if (m == null) throw new NullPointerExceptionClass();
        if (m instanceof TreeMapClass) this.comparatorObject = m.comparatorObject;
        mapEntries(t, m, (entries) => {
            asyncLoop(entries.length, (i, next) => {
                this.putRecord(t, entries[i][0], entries[i][1], () => next());
            }, () => {
                t.s.push(this);
                if (callback) callback();
            });
        });
    }

    /** keys and values (see mapEntries) */
    getEntries(): [ObjectClassOrNull, ObjectClassOrNull][] {
        return this.records.map(r => [r.k, r.v]);
    }

    entryOf(record: Record | undefined): MapEntryInterface | null {
        if (!record) return null;
        return record.entry ??= MapEntryInterface.create(record.k, record.v, record);
    }

    // ------------------------------- search -------------------------------------------

    /**
     * Binary search for key: callback gets the index of its record if found, otherwise the index where it has to be
     * inserted.
     */
    find(t: Thread, key: ObjectClassOrNull, callback: (index: number, found: boolean) => void) {
        if (key == null && this.comparatorObject == null) throw new NullPointerExceptionClass();
        let low = 0;
        let high = this.records.length - 1;
        let step = () => {
            if (low > high) {
                callback(low, false);
                return;
            }
            let mid = (low + high) >>> 1;
            compareWith(t, this.comparatorObject, this.records[mid].k, key, (result) => {
                if (result < 0) low = mid + 1;
                else if (result > 0) high = mid - 1;
                else {
                    callback(mid, true);
                    return;
                }
                step();
            });
        }
        step();
    }

    /** puts key and value, callback gets the old value */
    putRecord(t: Thread, key: ObjectClassOrNull, value: ObjectClassOrNull, callback: (oldValue: ObjectClassOrNull) => void) {
        let insert = () => this.find(t, key, (index, found) => {
            if (found) {
                let record = this.records[index];
                let oldValue = record.v;
                record.v = value;
                callback(oldValue);
            } else {
                this.records.splice(index, 0, { k: key, v: value });
                callback(null);
            }
        });

        // as in java, the first key is compared with itself (type check and null check)
        if (this.records.length == 0) {
            compareWith(t, this.comparatorObject, key, key, () => insert());
        } else {
            insert();
        }
    }

    // ------------------------------- Map ----------------------------------------------

    _size(): number {
        return this.records.length;
    }

    _isEmpty(): boolean {
        return this.records.length == 0;
    }

    _clear() {
        this.records.length = 0;
    }

    _mj$containsKey$boolean$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull) {
        this.find(t, key, (index, found) => {
            t.s.push(found);
            if (callback) callback();
        });
    }

    _mj$containsValue$boolean$V(t: Thread, callback: CallbackFunction, value: ObjectClassOrNull) {
        let found = false;
        let values = this.records.map(r => r.v);
        asyncLoop(values.length, (i, next) => {
            javaEquals(t, value, values[i], (equal) => {
                found = equal;
                next(equal);
            });
        }, () => {
            t.s.push(found);
            if (callback) callback();
        });
    }

    _mj$get$V$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull) {
        this.find(t, key, (index, found) => {
            t.s.push(found ? this.records[index].v : null);
            if (callback) callback();
        });
    }

    _mj$put$V$K$V(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull, value: ObjectClassOrNull) {
        this.putRecord(t, key, value, (oldValue) => {
            t.s.push(oldValue);
            if (callback) callback();
        });
    }

    _mj$remove$V$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull) {
        this.find(t, key, (index, found) => {
            let oldValue = found ? this.records.splice(index, 1)[0].v : null;
            t.s.push(oldValue);
            if (callback) callback();
        });
    }

    _mj$remove$boolean$K$V(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull, value: ObjectClassOrNull) {
        this.find(t, key, (index, found) => {
            if (!found) {
                t.s.push(false);
                if (callback) callback();
                return;
            }
            let record = this.records[index];
            javaEquals(t, value, record.v, (equal) => {
                if (equal) this.records.splice(this.records.indexOf(record), 1);
                t.s.push(equal);
                if (callback) callback();
            });
        });
    }

    _mj$forEach$void$BiConsumer(t: Thread, callback: CallbackFunction, action: BiConsumerInterface) {
        let records = this.records.slice();
        asyncLoop(records.length, (i, next) => {
            action._mj$accept$void$T$U(t, () => next(), records[i].k, records[i].v);
        }, () => {
            if (callback) callback();
        });
    }

    _values(): ArrayListClass {
        return new ArrayListClass(this.records.map(r => r.v));
    }

    /** as in java, the set is a view of the keys (in ascending order): removing keys from it removes them from the map */
    _keySet(): HashSetClass {
        //@ts-ignore
        return new HashSetClass(new TreeMapView(this, r => r.k));
    }

    _entrySet(): HashSetClass {
        //@ts-ignore
        return new HashSetClass(new TreeMapView(this, r => this.entryOf(r)!));
    }

    _mj$toString$String$(t: Thread, callback: CallbackFunction) {
        let parts: string[] = [];
        let records = this.records.slice();
        asyncLoop(records.length, (i, next) => {
            javaToString(t, records[i].k, (k) => {
                javaToString(t, records[i].v, (v) => {
                    parts.push(k + "=" + v);
                    next();
                });
            });
        }, () => {
            t.s.push(new StringClass("{" + parts.join(", ") + "}"));
            if (callback) callback();
        });
    }

    // ------------------------------- NavigableMap -------------------------------------

    _firstKey(): ObjectClassOrNull {
        if (this.records.length == 0) throw new NoSuchElementExceptionClass();
        return this.records[0].k;
    }

    _lastKey(): ObjectClassOrNull {
        if (this.records.length == 0) throw new NoSuchElementExceptionClass();
        return this.records[this.records.length - 1].k;
    }

    _firstEntry(): MapEntryInterface | null {
        return this.entryOf(this.records[0]);
    }

    _lastEntry(): MapEntryInterface | null {
        return this.entryOf(this.records[this.records.length - 1]);
    }

    _pollFirstEntry(): MapEntryInterface | null {
        return this.entryOf(this.records.shift());
    }

    _pollLastEntry(): MapEntryInterface | null {
        return this.entryOf(this.records.pop());
    }

    _comparator(): ComparatorInterface | null {
        return this.comparatorObject;
    }

    /**
     * Record next to key: "floor" (greatest key <= key), "ceiling" (least key >= key), "lower" (greatest key < key),
     * "higher" (least key > key); undefined if there is none.
     */
    neighbour(t: Thread, key: ObjectClassOrNull, kind: "floor" | "ceiling" | "lower" | "higher", callback: (record: Record | undefined) => void) {
        this.find(t, key, (index, found) => {
            let i: number;
            switch (kind) {
                case "floor": i = found ? index : index - 1; break;
                case "ceiling": i = index; break;
                case "lower": i = index - 1; break;
                case "higher": i = found ? index + 1 : index; break;
            }
            callback(this.records[i]);
        });
    }

    pushNeighbourKey(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull, kind: "floor" | "ceiling" | "lower" | "higher") {
        this.neighbour(t, key, kind, (record) => {
            t.s.push(record ? record.k : null);
            if (callback) callback();
        });
    }

    pushNeighbourEntry(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull, kind: "floor" | "ceiling" | "lower" | "higher") {
        this.neighbour(t, key, kind, (record) => {
            t.s.push(this.entryOf(record));
            if (callback) callback();
        });
    }

    _mj$floorKey$K$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull) { this.pushNeighbourKey(t, callback, key, "floor"); }
    _mj$ceilingKey$K$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull) { this.pushNeighbourKey(t, callback, key, "ceiling"); }
    _mj$lowerKey$K$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull) { this.pushNeighbourKey(t, callback, key, "lower"); }
    _mj$higherKey$K$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull) { this.pushNeighbourKey(t, callback, key, "higher"); }
    _mj$floorEntry$Map_Entry$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull) { this.pushNeighbourEntry(t, callback, key, "floor"); }
    _mj$ceilingEntry$Map_Entry$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull) { this.pushNeighbourEntry(t, callback, key, "ceiling"); }
    _mj$lowerEntry$Map_Entry$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull) { this.pushNeighbourEntry(t, callback, key, "lower"); }
    _mj$higherEntry$Map_Entry$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull) { this.pushNeighbourEntry(t, callback, key, "higher"); }

}

/**
 * Map of the HashSet which TreeMap.keySet() and entrySet() return (HashSet maps hash codes to elements): a view of the
 * records of the TreeMap in ascending order. Removing elements removes the records from the TreeMap, adding isn't
 * possible. Elements are found by their internal hash code (linear search).
 */
class TreeMapView {

    constructor(private treeMap: TreeMapClass, private elementOf: (record: Record) => any) { }

    get size(): number {
        return this.treeMap.records.length;
    }

    private indexOf(hashCode: any): number {
        return this.treeMap.records.findIndex(r => {
            let element = this.elementOf(r);
            return (element == null ? null : element.__internalHashCode()) === hashCode;
        });
    }

    get(hashCode: any): any {
        let index = this.indexOf(hashCode);
        return index < 0 ? undefined : this.elementOf(this.treeMap.records[index]);
    }

    set(hashCode: any, element: any): this {
        throw new UnsupportedOperationExceptionClass();
    }

    delete(hashCode: any): boolean {
        let index = this.indexOf(hashCode);
        if (index < 0) return false;
        this.treeMap.records.splice(index, 1);
        return true;
    }

    clear() {
        this.treeMap.records.length = 0;
    }

    *values(): IterableIterator<any> {
        for (let record of this.treeMap.records) yield this.elementOf(record);
    }

    forEach(action: (element: any, hashCode: any) => void) {
        this.treeMap.records.forEach(record => {
            let element = this.elementOf(record);
            action(element, element == null ? null : element.__internalHashCode());
        });
    }

}
