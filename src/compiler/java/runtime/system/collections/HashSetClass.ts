import type { JavaThread } from "../../JavaThread";
import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ConsumerInterface } from "../functional/ConsumerInterface.ts";
import { NullPointerExceptionClass } from "../javalang/NullPointerExceptionClass.ts";
import { ObjectClass, ObjectClassOrNull, StringClass } from "../javalang/ObjectClassStringClass.ts";
import { CollectionInterface } from "./CollectionInterface.ts";
import { IteratorInterface } from "./IteratorInterface.ts";
import { SystemCollection } from "./SystemCollection.ts";
import { SystemStreamClass } from "./stream/SystemStreamClass.ts";
import { ConcurrentModificationExceptionClass } from "../javalang/ConcurrentModificationException.ts";
import { NoSuchElementExceptionClass } from "../javalang/NoSuchElementException.ts";
import { asyncLoop } from "../AsyncTools.ts";
import { HashIndex, hasUserDefinedHash } from "./HashIndex.ts";


export class HashSetClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class HashSet<E> implements Set<E>", comment: JRC.hashSetClassComment },

        { type: "method", signature: "HashSet()", native: HashSetClass.prototype._constructor, comment: JRC.hashSetConstructorComment },

        // from Iterable
        { type: "method", signature: "Iterator<E> iterator()", java: HashSetClass.prototype._mj$iterator$Iterator$, comment: JRC.iterableIteratorComment },
        { type: "method", signature: "void forEach(Consumer<? super E> action)", java: HashSetClass.prototype._mj$forEach$void$Consumer, comment: JRC.iterableForEachComment },

        // from Collection
        { type: "method", signature: "boolean add(E e)", java: HashSetClass.prototype._mj$add$boolean$E, comment: JRC.collectionAddElementComment },
        { type: "method", signature: "boolean addAll(Collection<? extends E> c)", java: HashSetClass.prototype._mj$addAll$boolean$Collection, comment: JRC.collectionAddAllComment },
        { type: "method", signature: "void clear()", java: HashSetClass.prototype._mj$clear$void$, comment: JRC.collectionClearComment },
        { type: "method", signature: "boolean contains(E element)", java: HashSetClass.prototype._mj$contains$boolean$E, comment: JRC.collectionContainsComment },
        { type: "method", signature: "boolean containsAll(Collection<?> c)", java: HashSetClass.prototype._mj$containsAll$boolean$Collection, comment: JRC.collectionContainsAllComment },
        { type: "method", signature: "boolean isEmpty()", java: HashSetClass.prototype._mj$isEmpty$boolean$, comment: JRC.collectionIsEmptyComment },
        { type: "method", signature: "boolean remove(E element)", java: HashSetClass.prototype._mj$remove$boolean$E, comment: JRC.collectionRemoveObjectComment },
        { type: "method", signature: "boolean removeAll(Collection<?> c)", java: HashSetClass.prototype._mj$removeAll$boolean$Collection, comment: JRC.collectionRemoveAllComment },
        { type: "method", signature: "int size()", java: HashSetClass.prototype._mj$size$int$, comment: JRC.collectionSizeComment },
        { type: "method", signature: "Object[] toArray()", java: HashSetClass.prototype._mj$toArray$Object_I$, comment: JRC.collectionToArrayComment },
        { type: "method", signature: "<T> T[] toArray(T[] a)", java: HashSetClass.prototype._mj$toArray$T_I$T_I, comment: JRC.collectionToArrayComment2 },
        { type: "method", signature: "Stream<E> stream()", java: HashSetClass.prototype._mj$stream$Stream$, comment: JRC.collectionStreamComment },

        // from Set
        // { type: "method", signature: "boolean contains(E element)", java: HashSetClass.prototype._mj$contains$boolean$E, comment: JRC.setContainsComment },
        // { type: "method", signature: "boolean containsAll(Collection c)", java: HashSetClass.prototype._mj$containsAll$boolean$Collection, comment: JRC.setContainsAllComment },

        // override toString-method
        { type: "method", signature: "String toString()", java: HashSetClass.prototype._mj$toString$String$, comment: JRC.objectToStringComment },

    ]

    static type: NonPrimitiveType;

    map: Map<any, any>; // maps keys/hashCodes to original keys

    /** buckets of the elements which have a user defined hashCode(); shared with the HashMap if the set is its keySet() */
    index: HashIndex;

    constructor(map?: Map<any, any>) {
        super();
        this.map = map || new Map();
        this.index = (<any>map)?.index ?? new HashIndex();
    }

    _constructor() {
        return this;
    }


    _mj$contains$boolean$E(t: Thread, callback: CallbackFunction, element: ObjectClass | null) {
        if (element != null && !hasUserDefinedHash(element)) {
            t.s.push(this.map.get(element.__internalHashCode()) !== undefined);
            if (callback) callback();
            return;
        }
        this.index.resolve(t, this.map, element, (mapKey) => {
            t.s.push(this.map.get(mapKey) !== undefined);
            if (callback) callback();
        });
    }

    _mj$containsAll$boolean$Collection(t: Thread, callback: CallbackFunction, collection: CollectionInterface) {
        if (collection == null) {
            throw new NullPointerExceptionClass(JRC.collectionContainsAllNullPointerException());
        }


        let f = (t: Thread, callback: CallbackFunction, elementsToCheck: ObjectClassOrNull[]) => {

            if (elementsToCheck.length > 0) {
                this._mj$contains$boolean$E(t, () => {
                    if (t.s.pop()) {
                        f(t, callback, elementsToCheck);
                    } else {
                        t.s.push(false);
                        if (callback) callback();
                    }
                }, elementsToCheck.pop()!);
            } else {
                t.s.push(true);
                if (callback) callback();
            }

        }

        if (collection instanceof SystemCollection) {
            let elementsToCheck = collection.getElements().slice();
            f(t, callback, elementsToCheck);
            return;
        } else {
            collection._mj$toArray$Object_I$(t, () => {
                let elementsToCheck = <any[]>t.s.pop();
                f(t, callback, elementsToCheck.slice());
                return;
            })
        }

    }

    /** only for elements without user defined hashCode(), see _mj$add$boolean$E */
    _add(element: ObjectClassOrNull): boolean {
        return this.addByKey(element);
    }

    private addByKey(element: ObjectClassOrNull): boolean {
        if (element == null) {
            let oldValue = this.map.get(null);
            this.map.set(null, element);
            return typeof oldValue == "undefined";
        } else {
            let hashCode = element.__internalHashCode();
            let oldValue = this.map.get(hashCode);
            this.map.set(hashCode, element);
            return typeof oldValue == "undefined";
        }
    };

    _mj$add$boolean$E(t: Thread, callback: CallbackFunction, element: ObjectClassOrNull) {
        if (element != null && !hasUserDefinedHash(element)) {
            t.s.push(this.addByKey(element));
            if (callback) callback();
            return;
        }
        this.index.resolve(t, this.map, element, (mapKey, hashCode) => {
            // as in java, an element which is already in the set stays
            let isNew = this.map.get(mapKey) === undefined;
            if (isNew) {
                this.map.set(mapKey, element);
                if (hashCode !== undefined) this.index.register(hashCode, element);
            }
            t.s.push(isNew);
            if (callback) callback();
        });
    }

    /** adds all elements (java calling convention: they may have a user defined hashCode()) */
    private addElements(t: Thread, elements: ObjectClassOrNull[], callback: CallbackFunction) {
        asyncLoop(elements.length, (i, next) => {
            this._mj$add$boolean$E(t, () => { t.s.pop(); next(); }, elements[i]);
        }, () => {
            t.s.push(true);
            if (callback) callback();
        });
    }

    _mj$addAll$boolean$Collection(t: Thread, callback: CallbackFunction, collection: CollectionInterface) {
        if (collection == null) {
            throw new NullPointerExceptionClass(JRC.collectionAddAllNullPointerException());
        }

        if (collection instanceof SystemCollection) {
            this.addElements(t, collection.getElements().slice(), callback);
            return;
        }

        collection._mj$toArray$Object_I$(t, () => {
            let newElements = t.s.pop();
            if (newElements != null && Array.isArray(newElements)) {
                this.addElements(t, newElements, callback);
            }
        })

    };

    /**
     * only for elements without user defined hashCode()
     * @returns true if set contained element
     */
    _remove(element: ObjectClassOrNull): boolean {
        let key = element == null ? null : element.__internalHashCode();
        return this.map.delete(key);
    }

    _mj$remove$boolean$E(t: Thread, callback: CallbackFunction, element: ObjectClassOrNull) {
        if (element != null && !hasUserDefinedHash(element)) {
            t.s.push(this._remove(element));
            if (callback) callback();
            return;
        }
        this.index.resolve(t, this.map, element, (mapKey) => {
            t.s.push(this.map.delete(mapKey));
            if (callback) callback();
        });
    };

    /** removes all elements (java calling convention: they may have a user defined hashCode()) */
    private removeElements(t: Thread, elements: ObjectClassOrNull[], callback: CallbackFunction) {
        asyncLoop(elements.length, (i, next) => {
            this._mj$remove$boolean$E(t, () => { t.s.pop(); next(); }, elements[i]);
        }, () => {
            t.s.push(true);
            if (callback) callback();
        });
    }

    _mj$removeAll$boolean$Collection(t: Thread, callback: CallbackFunction, collection: CollectionInterface) {
        if (collection == null) {
            throw new NullPointerExceptionClass(JRC.collectionAddAllNullPointerException());
        }

        if (collection instanceof SystemCollection) {
            this.removeElements(t, collection.getElements().slice(), callback);
            return;
        }

        collection._mj$toArray$Object_I$(t, () => {
            let newElements = t.s.pop();
            if (newElements != null && Array.isArray(newElements)) {
                this.removeElements(t, newElements, callback);
            }
        })

    };

    private toArray(): ObjectClass[] {
        let keys: ObjectClass[] = [];
        for (let v of this.map.values()) {
            keys.push(v);
        }
        return keys;
    }

    _mj$toArray$Object_I$(t: Thread, callback: CallbackFunction) {
        t.s.push(this.toArray());
        if (callback) callback();
    };

    _mj$toArray$T_I$T_I(t: Thread, callback: CallbackFunction, templateArray: any) {
        this._mj$toArray$Object_I$(t, callback);
    };

    _mj$stream$Stream$(t: Thread, callback: CallbackFunction) {
        t.s.push(new SystemStreamClass(() => this.toArray()));
        if (callback) callback();
    }


    _mj$size$int$(t: Thread, callback: CallbackFunction) {
        t.s.push(this.map.size);
        if (callback) callback();
        return;
    }

    _mj$isEmpty$boolean$(t: Thread, callback: CallbackFunction) {
        t.s.push(this.map.size == 0);
        if (callback) callback();
        return;
    }

    _mj$clear$void$(t: Thread, callback: CallbackFunction) {
        this.map.clear();
        this.index.clear();
        if (callback) callback();
    }

    _mj$iterator$Iterator$(t: Thread, callback: CallbackFunction) {
        let iterator = new ObjectClass();

        let nextIndex = 0;

        let elements: ObjectClass[] = this.toArray();

        //@ts-ignore
        iterator["_mj$hasNext$boolean$"] = (t: Thread, callback: CallbackFunction) => {
            t.s.push(nextIndex < elements.length);
            if (callback) callback();
        }

        // as in java: ConcurrentModificationException if elements have been added or removed since the iterator was
        // created (e.g. in an enhanced for loop over the set)
        let size = this.map.size;

        //@ts-ignore
        iterator["_mj$next$E$"] = (t: Thread, callback: CallbackFunction) => {
            if (this.map.size != size) throw new ConcurrentModificationExceptionClass();
            if (nextIndex >= elements.length) throw new NoSuchElementExceptionClass();
            t.s.push(elements[nextIndex++]);
            if (callback) callback();
        }

        t.s.push(iterator);
        if (callback) callback();
        return;
    }

    _mj$forEach$void$Consumer(t: Thread, callback: CallbackFunction, consumer: ConsumerInterface) {

        let index: number = -1;
        let elements = this.toArray();

        let f = () => {
            index++;
            if (index < elements.length) {
                consumer._mj$accept$void$T(t, f, elements[index]);
            } else {
                if (callback) callback();
            }
        }

        f();


    }

    _mj$toString$String$(t: Thread, callback: CallbackFunction) {

        let keys: ObjectClass[] = [];
        this.map.forEach((v, k) => keys.push(v));

        (<JavaThread>t)._collectionToString(keys, callback);
    }

}