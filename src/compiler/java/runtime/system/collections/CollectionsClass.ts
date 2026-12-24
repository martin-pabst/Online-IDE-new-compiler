import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction";
import { Thread } from "../../../../common/interpreter/Thread";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { ObjectClass } from "../javalang/ObjectClassStringClass";
import { ComparableInterface } from "./ComparableInterface";
import { ComparatorInterface } from "./ComparatorInterface";
import { ListInterface } from "./ListInterface";
import { Program } from "../../../../common/interpreter/Program.ts";
import { asyncLoop, collectionElements, compareWith, javaEquals } from "../AsyncTools.ts";
import { NoSuchElementExceptionClass } from "../javalang/NoSuchElementException.ts";
import { NullPointerExceptionClass } from "../javalang/NullPointerExceptionClass.ts";
import { IndexOutOfBoundsExceptionClass } from "../javalang/IndexOutOfBoundsExceptionClass.ts";
import { IllegalArgumentExceptionClass } from "../javalang/IllegalArgumentException.ts";
import { ImmutableListClass } from "./ImmutableCollections.ts";
import { ArrayListClass } from "./ArrayListClass.ts";
import { LinkedListClass } from "./LinkedListClass.ts";
import { UnsupportedOperationExceptionClass } from "../javalang/UnsupportedOperationException.ts";

export class CollectionsClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Collections extends Object", comment: JRC.CollectionsClassComment },
        { type: "method", signature: "static void shuffle(List<?> list)", java: CollectionsClass.shuffleIterative, comment: JRC.CollectionsShuffleComment },
        { type: "method", signature: "static <T extends Comparable> void sort(List<T> list)", java: CollectionsClass.sortComparableList, comment: JRC.CollectionsSortComparableListComment },
        { type: "method", signature: "static <T> void sort(List<T> list, Comparator<? super T> comparator)", java: CollectionsClass.sortListWithComparator, comment: JRC.CollectionsSortComparableListComment },
        { type: "method", signature: "static <T extends Comparable<? super T>> T max(Collection<? extends T> coll)", java: CollectionsClass.maxNatural, comment: JRC.collectionsMaxComment },
        { type: "method", signature: "static <T> T max(Collection<? extends T> coll, Comparator<? super T> comp)", java: CollectionsClass.maxWithComparator, comment: JRC.collectionsMaxComment },
        { type: "method", signature: "static <T extends Comparable<? super T>> T min(Collection<? extends T> coll)", java: CollectionsClass.minNatural, comment: JRC.collectionsMinComment },
        { type: "method", signature: "static <T> T min(Collection<? extends T> coll, Comparator<? super T> comp)", java: CollectionsClass.minWithComparator, comment: JRC.collectionsMinComment },
        { type: "method", signature: "static void reverse(List<?> list)", java: CollectionsClass.reverse, comment: JRC.collectionsReverseComment },
        { type: "method", signature: "static void swap(List<?> list, int i, int j)", java: CollectionsClass.swap, comment: JRC.collectionsSwapComment },
        { type: "method", signature: "static int frequency(Collection<?> c, Object o)", java: CollectionsClass.frequency, comment: JRC.collectionsFrequencyComment },
        { type: "method", signature: "static <T> void fill(List<? super T> list, T obj)", java: CollectionsClass.fill, comment: JRC.collectionsFillComment },
        { type: "method", signature: "static <T> boolean addAll(Collection<? super T> c, T... elements)", java: CollectionsClass.addAll, comment: JRC.collectionsAddAllComment },
        { type: "method", signature: "static <T> Comparator<T> reverseOrder()", native: CollectionsClass._reverseOrder, comment: JRC.comparatorReverseOrderComment },
        { type: "method", signature: "static <T> Comparator<T> reverseOrder(Comparator<T> cmp)", native: CollectionsClass._reverseOrder, comment: JRC.comparatorReverseOrderComment },
        { type: "method", signature: "static <T> List<T> nCopies(int n, T o)", native: CollectionsClass._nCopies, comment: JRC.collectionsNCopiesComment },
        { type: "method", signature: "static <T> List<T> emptyList()", native: CollectionsClass._emptyList, comment: JRC.collectionsEmptyListComment },
        { type: "method", signature: "static <T> List<T> unmodifiableList(List<? extends T> list)", java: CollectionsClass.unmodifiableList, comment: JRC.collectionsUnmodifiableListComment },
    ];

    static type: NonPrimitiveType;

    /** Fisher-Yates shuffle directly in the array, without calling methods of the list */
    private static shuffleArray(elements: any[]) {
        for (let i = elements.length - 1; i > 0; i--) {
            let j = Math.floor(Math.random() * (i + 1));
            let z = elements[i];
            elements[i] = elements[j];
            elements[j] = z;
        }
    }

    static shuffleProgram: Program;
    static shuffleIterative(t: Thread, list: ListInterface) {

        if (list instanceof ArrayListClass || list instanceof LinkedListClass) {
            let elements = list.getElements();
            // as in java, lists with less than two elements are never changed
            if (list instanceof ImmutableListClass && elements.length > 1) throw new UnsupportedOperationExceptionClass();
            CollectionsClass.shuffleArray(elements);
            return;
        }

        if (!CollectionsClass.shuffleProgram) {

            CollectionsClass.shuffleProgram = new Program(CollectionsClass.type.module, undefined, "Collections.shuffle");
            CollectionsClass.shuffleProgram.numberOfParameters = 1;
            CollectionsClass.shuffleProgram.numberOfThisObjects = 0;

            // Fisher-Yates shuffle for any list: swaps element i (from the last one down to the second one) with a
            // random element up to i
            let index = 0;
            let listIndex = index++;
            let iIndex = index++;
            let jIndex = index++;
            let elementIIndex = index++;
            let elementJIndex = index++;

            CollectionsClass.shuffleProgram.numberOfLocalVariables = index;

            CollectionsClass.shuffleProgram.addCompiledSteps([
                (t, s, sb) => {  // 0
                    t.s[sb + listIndex]._mj$size$int$(t, undefined);
                    return 1;
                },
                (t, s, sb) => {  // 1
                    t.s[sb + iIndex] = t.s.pop() - 1;
                    return 2;
                },
                (t, s, sb) => {  // 2
                    if (t.s[sb + iIndex] <= 0) {
                        return 7;
                    }
                    t.s[sb + jIndex] = Math.floor(Math.random() * (t.s[sb + iIndex] + 1));

                    t.s[sb + listIndex]._mj$get$E$int(t, undefined, t.s[sb + iIndex]);
                    return 3;
                },
                (t, s, sb) => {  // 3
                    t.s[sb + elementIIndex] = t.s.pop();
                    t.s[sb + listIndex]._mj$get$E$int(t, undefined, t.s[sb + jIndex]);
                    return 4;
                },
                (t, s, sb) => {  // 4
                    t.s[sb + elementJIndex] = t.s.pop();
                    t.s[sb + listIndex]._mj$set$E$int$E(t, undefined, t.s[sb + iIndex], t.s[sb + elementJIndex]);
                    return 5;
                },
                (t, s, sb) => {  // 5
                    t.s.pop();  // previous element returned by set
                    t.s[sb + listIndex]._mj$set$E$int$E(t, undefined, t.s[sb + jIndex], t.s[sb + elementIIndex]);
                    return 6;
                },
                (t, s, sb) => {  // 6
                    t.s.pop();
                    t.s[sb + iIndex]--;
                    return 2;
                },
                (t, s, sb) => {  // 7
                    t.return(undefined);
                    return 8;
                },
            ])

        }

        t.s.push(list);

        t.pushProgram(CollectionsClass.shuffleProgram, () => {  });

    }

    /**
     * Maximum (sign 1) or minimum (sign -1) of the elements of collection, compared by comparator or naturally (as
     * in java: the first one of equal elements). Pushes it onto the stack.
     */
    static extremum(t: Thread, collection: any, comparator: ComparatorInterface | null, sign: number) {
        collectionElements(t, collection, (elements) => {
            if (elements.length == 0) throw new NoSuchElementExceptionClass();
            let best = elements[0];
            asyncLoop(elements.length - 1, (i, next) => {
                let candidate = elements[i + 1];
                compareWith(t, comparator, candidate, best, (result) => {
                    if (result * sign > 0) best = candidate;
                    next();
                });
            }, () => t.s.push(best));
        });
    }

    static maxNatural(t: Thread, collection: any) { CollectionsClass.extremum(t, collection, null, 1); }
    static maxWithComparator(t: Thread, collection: any, comparator: ComparatorInterface) { CollectionsClass.extremum(t, collection, comparator, 1); }
    static minNatural(t: Thread, collection: any) { CollectionsClass.extremum(t, collection, null, -1); }
    static minWithComparator(t: Thread, collection: any, comparator: ComparatorInterface) { CollectionsClass.extremum(t, collection, comparator, -1); }

    /** swaps the elements i and j of list (any class implementing List), then callback */
    static swapElements(t: Thread, list: ListInterface, i: number, j: number, callback: () => void) {
        list._mj$get$E$int(t, () => {
            let a = t.s.pop();
            list._mj$get$E$int(t, () => {
                let b = t.s.pop();
                list._mj$set$E$int$E(t, () => {
                    t.s.pop();
                    list._mj$set$E$int$E(t, () => {
                        t.s.pop();
                        callback();
                    }, j, a);
                }, i, b);
            }, j);
        }, i);
    }

    static reverse(t: Thread, list: ListInterface) {
        if (list == null) throw new NullPointerExceptionClass();
        list._mj$size$int$(t, () => {
            let size: number = t.s.pop();
            asyncLoop(Math.floor(size / 2), (i, next) => {
                CollectionsClass.swapElements(t, list, i, size - 1 - i, () => next());
            }, () => { });
        });
    }

    static swap(t: Thread, list: ListInterface, i: number, j: number) {
        if (list == null) throw new NullPointerExceptionClass();
        list._mj$size$int$(t, () => {
            let size: number = t.s.pop();
            for (let index of [i, j]) {
                if (index < 0 || index >= size) throw new IndexOutOfBoundsExceptionClass(`Index ${index} out of bounds for length ${size}`);
            }
            CollectionsClass.swapElements(t, list, i, j, () => { });
        });
    }

    static frequency(t: Thread, collection: any, o: any) {
        collectionElements(t, collection, (elements) => {
            let count = 0;
            asyncLoop(elements.length, (i, next) => {
                javaEquals(t, o, elements[i], (equal) => {
                    if (equal) count++;
                    next();
                });
            }, () => t.s.push(count));
        });
    }

    static fill(t: Thread, list: ListInterface, o: any) {
        if (list == null) throw new NullPointerExceptionClass();
        list._mj$size$int$(t, () => {
            let size: number = t.s.pop();
            asyncLoop(size, (i, next) => {
                list._mj$set$E$int$E(t, () => { t.s.pop(); next(); }, i, o);
            }, () => { });
        });
    }

    static addAll(t: Thread, collection: any, elements: any[]) {
        if (collection == null || elements == null) throw new NullPointerExceptionClass();
        let changed = false;
        let array = Array.from(elements);
        asyncLoop(array.length, (i, next) => {
            collection._mj$add$boolean$E(t, () => {
                if (t.s.pop()) changed = true;
                next();
            }, array[i]);
        }, () => t.s.push(changed));
    }

    static _reverseOrder(comparator?: ComparatorInterface | null): ComparatorInterface {
        if (comparator == null) return ComparatorInterface._reverseOrder();
        return ComparatorInterface.create((t, callback, a, b) => comparator._mj$compare$int$T$T(t, callback, b, a));
    }

    static _nCopies(n: number, o: any) {
        if (n < 0) throw new IllegalArgumentExceptionClass("List length = " + n);
        return new ImmutableListClass(new Array(n).fill(o));
    }

    static _emptyList() {
        return new ImmutableListClass([]);
    }

    static unmodifiableList(t: Thread, list: any) {
        collectionElements(t, list, (elements) => t.s.push(new ImmutableListClass(elements)));
    }

    static sortListWithComparator(t: Thread, list: ListInterface, comparator: ComparatorInterface) {
        list._mj$sort$void$Comparator(t, undefined, comparator);
    }


    static sortComparableList(t: Thread, list: ListInterface) {

        let comparator = ComparatorInterface.create(function (t: Thread, callback: CallbackFunction, object1: ObjectClass, object2: ObjectClass): void {
            if (object1 == null) {
                t.s.push(1);
                if (callback) callback();
                return;
            }

            if (object2 == null) {
                t.s.push(-1);
                if (callback) callback();
                return;
            }

            (<ComparableInterface><any>object1)._mj$compareTo$int$T(t, callback, object2);
            return;
        });

        CollectionsClass.sortListWithComparator(t, list, comparator);

    }


}