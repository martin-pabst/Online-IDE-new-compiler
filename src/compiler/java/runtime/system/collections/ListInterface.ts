import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ObjectClassOrNull } from "../javalang/ObjectClassStringClass.ts";
import { CollectionInterface } from "./CollectionInterface.ts";
import { ComparatorInterface } from "./ComparatorInterface.ts";
import { asyncLoop, asyncSort, collectionElements, compareWith } from "../AsyncTools.ts";

export class ListInterface extends CollectionInterface {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface List<E> extends Collection<E>" },
        { type: "method", signature: "boolean add(int index, E element)", java: ListInterface.prototype._mj$add$boolean$int$E, comment: JRC.listAddElementComment },
        { type: "method", signature: "boolean addAll(int index, Collection<? extends E> c)", java: ListInterface.prototype._mj$addAll$boolean$int$Collection, comment: JRC.listAddAllElementsComment },
        { type: "method", signature: "E get (int index)", java: ListInterface.prototype._mj$get$E$int, comment: JRC.listGetComment },
        { type: "method", signature: "int indexOf (E element)", java: ListInterface.prototype._mj$indexOf$int$E, comment: JRC.listIndexOfComment },
        { type: "method", signature: "E remove (int index)", java: ListInterface.prototype._mj$remove$E$int, comment: JRC.listRemoveComment },
        { type: "method", signature: "E set (int index, E element)", java: ListInterface.prototype._mj$set$E$int$E, comment: JRC.listSetComment },
        { type: "method", signature: "default void sort(Comparator<? super E> comparator)", java: ListInterface.prototype._mj$sort$void$Comparator, comment: JRC.listSortComment },
        { type: "method", signature: "static <E> List<E> of(E... elements)", native: ListInterface._of, comment: JRC.listOfComment },
        { type: "method", signature: "static <E> List<E> copyOf(Collection<? extends E> coll)", java: ListInterface._mj$copyOf$List$Collection, comment: JRC.listCopyOfComment },

        // TODO: sort, subList, ...
    ]

    static type: NonPrimitiveType;

    /** implementation of List.of and List.copyOf, injected by SystemModule (ImmutableCollections imports ArrayList) */
    static ofImplementation: (elements: any[]) => any;

    static _of(elements: any[]) {
        return ListInterface.ofImplementation(elements);
    }

    static _mj$copyOf$List$Collection(t: Thread, collection: any) {
        collectionElements(t, collection, (elements) => t.s.push(ListInterface.ofImplementation(elements)));
    }

    _mj$add$boolean$int$E(t: Thread, callback: CallbackFunction) { }

    _mj$addAll$boolean$int$Collection(t: Thread, callback: CallbackFunction) { }

    _mj$get$E$int(t: Thread, callback: CallbackFunction, index: number) { }

    _mj$indexOf$int$E(t: Thread, callback: CallbackFunction, element: ObjectClassOrNull) { }

    _mj$remove$E$int(t: Thread, callback: CallbackFunction, index: number) { }

    _mj$set$E$int$E(t: Thread, callback: CallbackFunction, index: number, element: ObjectClassOrNull) { }

    /** like java's default method: copies the elements, sorts the copy and writes it back with set */
    _mj$sort$void$Comparator(t: Thread, callback: CallbackFunction, comparator: ComparatorInterface) {
        this._mj$size$int$(t, () => {
            let size: number = t.s.pop();
            let elements: any[] = [];
            asyncLoop(size, (i, next) => {
                this._mj$get$E$int(t, () => { elements.push(t.s.pop()); next(); }, i);
            }, () => {
                asyncSort(t, elements, (a, b, compared) => compareWith(t, comparator, a, b, compared), () => {
                    asyncLoop(size, (i, next) => {
                        this._mj$set$E$int$E(t, () => { t.s.pop(); next(); }, i, elements[i]);
                    }, () => { if (callback) callback(); });
                });
            });
        });
    }

}
