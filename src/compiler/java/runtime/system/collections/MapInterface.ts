import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { BiConsumerInterface } from "../functional/BiConsumerInterface.ts";
import type { FunctionInterface } from "../functional/FunctionInterface.ts";
import type { BiFunctionInterface } from "../functional/MoreFunctionalInterfaces.ts";
import { ObjectClass, ObjectClassOrNull, StringClass } from "../javalang/ObjectClassStringClass.ts";
import { InterfaceClass } from "../javalang/InterfaceClass.ts";
import { compareNaturally, implementInterface, javaEquals, javaToString } from "../AsyncTools.ts";
import { ComparatorInterface } from "./ComparatorInterface.ts";

/** The methods of a Map with java calling convention which the default methods use */
type JavaMap = {
    _mj$get$V$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull): void;
    _mj$put$V$K$V(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull, value: ObjectClassOrNull): void;
    _mj$containsKey$boolean$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull): void;
    _mj$remove$V$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull): void;
}

/**
 * Pushes the value of key in map (undefined: no value) and calls callback, which gets the value and whether the
 * map contains key.
 */
function getEntry(t: Thread, map: JavaMap, key: ObjectClassOrNull, callback: (value: ObjectClassOrNull, containsKey: boolean) => void) {
    map._mj$containsKey$boolean$K(t, () => {
        let containsKey: boolean = t.s.pop();
        if (!containsKey) {
            callback(null, false);
            return;
        }
        map._mj$get$V$K(t, () => callback(t.s.pop(), true), key);
    }, key);
}

/** value == null: removes key, otherwise puts value; then callback */
function putOrRemove(t: Thread, map: JavaMap, key: ObjectClassOrNull, value: ObjectClassOrNull, callback: () => void) {
    if (value == null) {
        map._mj$remove$V$K(t, () => { t.s.pop(); callback(); }, key);
    } else {
        map._mj$put$V$K$V(t, () => { t.s.pop(); callback(); }, key, value);
    }
}

export class MapInterface extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface Map<K, V>", comment: JRC.mapInterfaceComment },
        { type: "method", signature: "int size()", java: MapInterface.prototype._mj$size$int$, comment: JRC.mapSizeComment },
        { type: "method", signature: "boolean isEmpty()", java: MapInterface.prototype._mj$isEmpty$boolean$, comment: JRC.mapIsEmptyComment },
        { type: "method", signature: "boolean containsKey(K key)", java: MapInterface.prototype._mj$containsKey$boolean$K, comment: JRC.mapContainsKeyComment },
        { type: "method", signature: "boolean containsValue(V value)", java: MapInterface.prototype._mj$containsValue$boolean$V, comment: JRC.mapContainsValueComment },
        { type: "method", signature: "V get(K key)", java: MapInterface.prototype._mj$get$V$K, comment: JRC.mapGetComment },
        { type: "method", signature: "V put(K key, V value)", java: MapInterface.prototype._mj$put$V$K$V, comment: JRC.mapPutComment },
        { type: "method", signature: "void clear()", java: MapInterface.prototype._mj$clear$void$, comment: JRC.mapClearComment },
        { type: "method", signature: "void forEach(BiConsumer<? super K, ? super V> action)", java: MapInterface.prototype._mj$forEach$void$BiConsumer, comment: JRC.mapForeachComment },
        { type: "method", signature: "Collection<V> values()", java: MapInterface.prototype._mj$values$Collection$, comment: JRC.mapValuesComment },
        { type: "method", signature: "Set<K> keySet()", java: MapInterface.prototype._mj$keySet$Set$, comment: JRC.mapKeySetComment },
        { type: "method", signature: "Set<Map.Entry<K, V>> entrySet()", java: MapInterface.prototype._mj$entrySet$Set$, comment: JRC.mapEntrySetComment },

        { type: "method", signature: "V remove(K key)", java: MapInterface.prototype._mj$remove$V$K, comment: JRC.mapRemoveComment1 },
        { type: "method", signature: "boolean remove(K key, V value)", java: MapInterface.prototype._mj$remove$boolean$K$V, comment: JRC.mapRemoveComment1 },

        { type: "method", signature: "default V getOrDefault(K key, V defaultValue)", java: MapInterface.prototype._mj$getOrDefault$V$K$V, comment: JRC.mapGetOrDefaultComment },
        { type: "method", signature: "default V putIfAbsent(K key, V value)", java: MapInterface.prototype._mj$putIfAbsent$V$K$V, comment: JRC.mapPutIfAbsentComment },
        { type: "method", signature: "default V merge(K key, V value, BiFunction<? super V, ? super V, ? extends V> remappingFunction)", java: MapInterface.prototype._mj$merge$V$K$V$BiFunction, comment: JRC.mapMergeComment },
        { type: "method", signature: "default V computeIfAbsent(K key, Function<? super K, ? extends V> mappingFunction)", java: MapInterface.prototype._mj$computeIfAbsent$V$K$Function, comment: JRC.mapComputeIfAbsentComment },
        { type: "method", signature: "default V computeIfPresent(K key, BiFunction<? super K, ? super V, ? extends V> remappingFunction)", java: MapInterface.prototype._mj$computeIfPresent$V$K$BiFunction, comment: JRC.mapComputeIfPresentComment },
        { type: "method", signature: "default V compute(K key, BiFunction<? super K, ? super V, ? extends V> remappingFunction)", java: MapInterface.prototype._mj$compute$V$K$BiFunction, comment: JRC.mapComputeComment },
        { type: "method", signature: "default V replace(K key, V value)", java: MapInterface.prototype._mj$replace$V$K$V, comment: JRC.mapReplaceComment },

        ...MapInterface.ofDeclarations(),
        { type: "method", signature: "static <K, V> Map.Entry<K, V> entry(K k, V v)", native: MapInterface._entry, comment: JRC.mapEntryComment },
    ]

    static type: NonPrimitiveType;

    /** Map.of() ... Map.of(k1, v1, ..., k10, v10) as in java */
    static ofDeclarations(): LibraryDeclarations {
        let declarations: LibraryDeclarations = [];
        for (let n = 0; n <= 10; n++) {
            let parameters: string[] = [];
            for (let i = 1; i <= n; i++) parameters.push(`K k${i}`, `V v${i}`);
            // java calling convention (the keys may have a hashCode() declared in java code); static methods of
            // interfaces have to be properties of the class with exactly the internal name
            let name = "_mj$of$Map$" + Array(n).fill("K$V").join("$");
            let f = { [name]: function (t: Thread, ...keysAndValues: any[]) {
                MapInterface.ofImplementation(t, keysAndValues, (map) => t.s.push(map));
            } }[name];
            Object.defineProperty(MapInterface, name, { value: f });
            declarations.push({ type: "method", signature: `static <K, V> Map<K, V> of(${parameters.join(", ")})`, java: f, comment: JRC.mapOfComment });
        }
        return declarations;
    }

    /** implementation of Map.of, injected by SystemModule (ImmutableCollections imports HashMap, which imports this file) */
    static ofImplementation: (t: Thread, keysAndValues: any[], callback: (map: any) => void) => void;

    static _entry(key: ObjectClassOrNull, value: ObjectClassOrNull) {
        return MapEntryInterface.create(key, value, undefined);
    }

    _mj$size$int$(t: Thread, callback: CallbackFunction) { }
    _mj$isEmpty$boolean$(t: Thread, callback: CallbackFunction) { }
    _mj$containsKey$boolean$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull) { }
    _mj$containsValue$boolean$V(t: Thread, callback: CallbackFunction, value: ObjectClassOrNull) { }
    _mj$get$V$K(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull) { }
    _mj$put$V$K$V(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull, value: ObjectClassOrNull) { }
    _mj$clear$void$(t: Thread, callback: CallbackFunction) { }
    _mj$forEach$void$BiConsumer(t: Thread, callback: CallbackFunction, biConsumer: BiConsumerInterface) { }
    _mj$values$Collection$(t: Thread, callback: CallbackFunction) { }
    _mj$keySet$Set$(t: Thread, callback: CallbackFunction) { }
    _mj$entrySet$Set$(t: Thread, callback: CallbackFunction) { }

    _mj$remove$V$K(t: Thread, callback: CallbackFunction, key: ObjectClass) { }
    _mj$remove$boolean$K$V(t: Thread, callback: CallbackFunction, key: ObjectClass, value: ObjectClass) { }

    // default methods: they are copied to the classes which implement Map, so `this` is the map

    _mj$getOrDefault$V$K$V(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull, defaultValue: ObjectClassOrNull) {
        getEntry(t, <JavaMap><any>this, key, (value, containsKey) => {
            t.s.push(containsKey ? value : defaultValue);
            if (callback) callback();
        });
    }

    _mj$putIfAbsent$V$K$V(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull, value: ObjectClassOrNull) {
        let map = <JavaMap><any>this;
        map._mj$get$V$K(t, () => {
            let oldValue = t.s.pop();
            if (oldValue != null) {
                t.s.push(oldValue);
                if (callback) callback();
                return;
            }
            map._mj$put$V$K$V(t, () => {
                t.s.pop();
                t.s.push(null);
                if (callback) callback();
            }, key, value);
        }, key);
    }

    _mj$merge$V$K$V$BiFunction(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull, value: ObjectClassOrNull, remappingFunction: BiFunctionInterface) {
        let map = <JavaMap><any>this;
        let finish = (newValue: ObjectClassOrNull) => putOrRemove(t, map, key, newValue, () => {
            t.s.push(newValue);
            if (callback) callback();
        });
        map._mj$get$V$K(t, () => {
            let oldValue = t.s.pop();
            if (oldValue == null) {
                finish(value);
            } else {
                remappingFunction._mj$apply$R$T$U(t, () => finish(t.s.pop()), oldValue, value);
            }
        }, key);
    }

    _mj$computeIfAbsent$V$K$Function(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull, mappingFunction: FunctionInterface) {
        let map = <JavaMap><any>this;
        map._mj$get$V$K(t, () => {
            let oldValue = t.s.pop();
            if (oldValue != null) {
                t.s.push(oldValue);
                if (callback) callback();
                return;
            }
            mappingFunction._mj$apply$F$E(t, () => {
                let newValue = t.s.pop();
                if (newValue == null) {
                    t.s.push(null);
                    if (callback) callback();
                    return;
                }
                map._mj$put$V$K$V(t, () => {
                    t.s.pop();
                    t.s.push(newValue);
                    if (callback) callback();
                }, key, newValue);
            }, key);
        }, key);
    }

    _mj$computeIfPresent$V$K$BiFunction(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull, remappingFunction: BiFunctionInterface) {
        let map = <JavaMap><any>this;
        map._mj$get$V$K(t, () => {
            let oldValue = t.s.pop();
            if (oldValue == null) {
                t.s.push(null);
                if (callback) callback();
                return;
            }
            remappingFunction._mj$apply$R$T$U(t, () => {
                let newValue = t.s.pop();
                putOrRemove(t, map, key, newValue, () => {
                    t.s.push(newValue);
                    if (callback) callback();
                });
            }, key, oldValue);
        }, key);
    }

    _mj$compute$V$K$BiFunction(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull, remappingFunction: BiFunctionInterface) {
        let map = <JavaMap><any>this;
        getEntry(t, map, key, (oldValue, containsKey) => {
            remappingFunction._mj$apply$R$T$U(t, () => {
                let newValue = t.s.pop();
                if (newValue == null && !containsKey) {
                    t.s.push(null);
                    if (callback) callback();
                    return;
                }
                putOrRemove(t, map, key, newValue, () => {
                    t.s.push(newValue);
                    if (callback) callback();
                });
            }, key, oldValue);
        });
    }

    _mj$replace$V$K$V(t: Thread, callback: CallbackFunction, key: ObjectClassOrNull, value: ObjectClassOrNull) {
        let map = <JavaMap><any>this;
        getEntry(t, map, key, (oldValue, containsKey) => {
            if (!containsKey) {
                t.s.push(null);
                if (callback) callback();
                return;
            }
            map._mj$put$V$K$V(t, callback, key, value);
        });
    }

}

/**
 * Map.Entry<K, V>: key-value pair of a map (entrySet()), or created by Map.entry(k, v).
 */
export class MapEntryInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface Map.Entry<K, V>", comment: JRC.mapEntryInterfaceComment },
        { type: "method", signature: "K getKey()", java: MapEntryInterface.prototype._mj$getKey$K$, comment: JRC.mapEntryGetKeyComment },
        { type: "method", signature: "V getValue()", java: MapEntryInterface.prototype._mj$getValue$V$, comment: JRC.mapEntryGetValueComment },
        { type: "method", signature: "V setValue(V value)", java: MapEntryInterface.prototype._mj$setValue$V$V, comment: JRC.mapEntrySetValueComment },
        { type: "method", signature: "static <K extends Comparable<? super K>, V> Comparator<Map.Entry<K, V>> comparingByKey()", native: MapEntryInterface._comparingByKey, comment: JRC.mapEntryComparingByKeyComment },
        { type: "method", signature: "static <K, V extends Comparable<? super V>> Comparator<Map.Entry<K, V>> comparingByValue()", native: MapEntryInterface._comparingByValue, comment: JRC.mapEntryComparingByValueComment },
        { type: "method", signature: "static <K, V> Comparator<Map.Entry<K, V>> comparingByKey(Comparator<? super K> cmp)", native: MapEntryInterface._comparingByKey, comment: JRC.mapEntryComparingByKeyComment },
        { type: "method", signature: "static <K, V> Comparator<Map.Entry<K, V>> comparingByValue(Comparator<? super V> cmp)", native: MapEntryInterface._comparingByValue, comment: JRC.mapEntryComparingByValueComment },
    ]

    static type: NonPrimitiveType;

    _mj$getKey$K$(t: Thread, callback: CallbackFunction) { }
    _mj$getValue$V$(t: Thread, callback: CallbackFunction) { }
    _mj$setValue$V$V(t: Thread, callback: CallbackFunction, value: ObjectClassOrNull) { }

    /**
     * Entry with the given key and value. If record is given, it is the record of a map which stores the entry
     * ({k, v}): the entry reads and writes its value there.
     */
    static create(key: ObjectClassOrNull, value: ObjectClassOrNull, record?: { k: ObjectClassOrNull, v: ObjectClassOrNull }): MapEntryInterface {
        let r = record ?? { k: key, v: value };
        let entry = implementInterface<MapEntryInterface>(MapEntryInterface, {
            _mj$getKey$K$: (t: Thread, callback: CallbackFunction) => {
                t.s.push(r.k);
                if (callback) callback();
            },
            _mj$getValue$V$: (t: Thread, callback: CallbackFunction) => {
                t.s.push(r.v);
                if (callback) callback();
            },
            _mj$setValue$V$V: (t: Thread, callback: CallbackFunction, value: ObjectClassOrNull) => {
                let oldValue = r.v;
                r.v = value;
                t.s.push(oldValue);
                if (callback) callback();
            },
            _mj$toString$String$: (t: Thread, callback: CallbackFunction) => {
                javaToString(t, r.k, (k) => {
                    javaToString(t, r.v, (v) => {
                        t.s.push(new StringClass(k + "=" + v));
                        if (callback) callback();
                    });
                });
            },
            _mj$equals$boolean$Object: (t: Thread, callback: CallbackFunction, other: any) => {
                if (other == null || typeof other._mj$getKey$K$ != "function") {
                    t.s.push(false);
                    if (callback) callback();
                    return;
                }
                other._mj$getKey$K$(t, () => {
                    let otherKey = t.s.pop();
                    other._mj$getValue$V$(t, () => {
                        let otherValue = t.s.pop();
                        javaEquals(t, r.k, otherKey, (keysEqual) => {
                            if (!keysEqual) {
                                t.s.push(false);
                                if (callback) callback();
                                return;
                            }
                            javaEquals(t, r.v, otherValue, (valuesEqual) => {
                                t.s.push(valuesEqual);
                                if (callback) callback();
                            });
                        });
                    });
                });
            },
        });
        (<any>entry).record = r;
        return entry;
    }

    static entryComparator(part: "_mj$getKey$K$" | "_mj$getValue$V$", comparator?: ComparatorInterface): ComparatorInterface {
        return ComparatorInterface.byKey(
            (t, entry, callback) => entry[part](t, () => callback(t.s.pop())),
            comparator ? (t, a, b, callback) => comparator._mj$compare$int$T$T(t, () => callback(t.s.pop()), a, b) : compareNaturally);
    }

    static _comparingByKey(comparator?: ComparatorInterface): ComparatorInterface {
        return MapEntryInterface.entryComparator("_mj$getKey$K$", comparator);
    }

    static _comparingByValue(comparator?: ComparatorInterface): ComparatorInterface {
        return MapEntryInterface.entryComparator("_mj$getValue$V$", comparator);
    }
}
