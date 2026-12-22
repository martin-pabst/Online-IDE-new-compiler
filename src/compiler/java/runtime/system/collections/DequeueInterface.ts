import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ObjectClass } from "../javalang/ObjectClassStringClass.ts";
import { CollectionInterface } from "./CollectionInterface.ts";
import { QueueInterface } from "./QueueInterface.ts";
import { NoSuchElementExceptionClass } from "../javalang/NoSuchElementException.ts";

export class DequeInterface extends QueueInterface {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface Deque<E> extends Queue<E>", comment: JRC.dequeInterfaceComment },

        { type: "method", signature: "boolean removeFirstOccurrence(E element)", java: DequeInterface.prototype._mj$removeFirstOccurrence$boolean$E, comment: JRC.dequeRemoveFirstOccurrenceComment },
        { type: "method", signature: "boolean removeLastOccurrence(E element)", java: DequeInterface.prototype._mj$removeLastOccurrence$boolean$E, comment: JRC.dequeRemoveLastOccurrenceComment },
        { type: "method", signature: "void addFirst(E element)", java: DequeInterface.prototype._mj$addFirst$void$E, comment: JRC.dequeAddFirstComment },
        { type: "method", signature: "void addLast(E element)", java: DequeInterface.prototype._mj$addLast$void$E, comment: JRC.dequeAddLastComment },
        { type: "method", signature: "E removeFirst()", java: DequeInterface.prototype._mj$removeFirst$E$, comment: JRC.dequeRemoveFirstComment },
        { type: "method", signature: "E removeLast()", java: DequeInterface.prototype._mj$removeLast$E$, comment: JRC.dequeRemoveLastComment },
        { type: "method", signature: "E peekFirst()", java: DequeInterface.prototype._mj$peekFirst$E$, comment: JRC.dequePeekFirstComment },
        { type: "method", signature: "E peekLast()", java: DequeInterface.prototype._mj$peekLast$E$, comment: JRC.dequePeekLastComment },
        { type: "method", signature: "E pop()", java: DequeInterface.prototype._mj$pop$E$, comment: JRC.dequePopComment },
        { type: "method", signature: "void push(E element)", java: DequeInterface.prototype._mj$push$void$E, comment: JRC.dequePushComment },
        { type: "method", signature: "Iterator<E> descendingIterator()", java: DequeInterface.prototype._mj$descendingIterator$Iterator$, comment: JRC.dequeDescendingIteratorComment },
        { type: "method", signature: "default E pollFirst()", java: DequeInterface.prototype._mj$pollFirst$E$, comment: JRC.dequePollFirstComment },
        { type: "method", signature: "default E pollLast()", java: DequeInterface.prototype._mj$pollLast$E$, comment: JRC.dequePollLastComment },
        { type: "method", signature: "default boolean offerFirst(E element)", java: DequeInterface.prototype._mj$offerFirst$boolean$E, comment: JRC.dequeOfferFirstComment },
        { type: "method", signature: "default boolean offerLast(E element)", java: DequeInterface.prototype._mj$offerLast$boolean$E, comment: JRC.dequeOfferLastComment },
        { type: "method", signature: "default E getFirst()", java: DequeInterface.prototype._mj$getFirst$E$, comment: JRC.dequeGetFirstComment },
        { type: "method", signature: "default E getLast()", java: DequeInterface.prototype._mj$getLast$E$, comment: JRC.dequeGetLastComment },

    ]

    static type: NonPrimitiveType;

    _mj$removeFirstOccurrence$boolean$E(t: Thread, callback: CallbackFunction, element: ObjectClass) { }

    _mj$removeLastOccurrence$boolean$E(t: Thread, callback: CallbackFunction, element: ObjectClass) { }

    _mj$addFirst$void$E(t: Thread, callback: CallbackFunction, element: ObjectClass) { }

    _mj$addLast$void$E(t: Thread, callback: CallbackFunction, element: ObjectClass) { }

    _mj$removeFirst$E$(t: Thread, callback: CallbackFunction) { }

    _mj$removeLast$E$(t: Thread, callback: CallbackFunction) { }

    _mj$peekFirst$E$(t: Thread, callback: CallbackFunction) { }

    _mj$peekLast$E$(t: Thread, callback: CallbackFunction) { }

    _mj$pop$E$(t: Thread, callback: CallbackFunction) { }

    _mj$push$void$E(t: Thread, callback: CallbackFunction, element: ObjectClass) { }

    _mj$descendingIterator$Iterator$(t: Thread, callback: CallbackFunction) { }

    // default methods (copied to the classes which implement Deque, so 'this' is the deque)

    /** removeFirst/removeLast if the deque isn't empty, null otherwise */
    pollAt(t: Thread, callback: CallbackFunction, remove: (t: Thread, callback: CallbackFunction) => void) {
        this._mj$isEmpty$boolean$(t, () => {
            if (t.s.pop()) {
                t.s.push(null);
                if (callback) callback();
            } else {
                remove.call(this, t, callback);
            }
        });
    }

    /** peekFirst/peekLast if the deque isn't empty, NoSuchElementException otherwise */
    getAt(t: Thread, callback: CallbackFunction, peek: (t: Thread, callback: CallbackFunction) => void) {
        this._mj$isEmpty$boolean$(t, () => {
            if (t.s.pop()) throw new NoSuchElementExceptionClass();
            peek.call(this, t, callback);
        });
    }

    _mj$pollFirst$E$(t: Thread, callback: CallbackFunction) {
        DequeInterface.prototype.pollAt.call(this, t, callback, this._mj$removeFirst$E$);
    }

    _mj$pollLast$E$(t: Thread, callback: CallbackFunction) {
        DequeInterface.prototype.pollAt.call(this, t, callback, this._mj$removeLast$E$);
    }

    _mj$getFirst$E$(t: Thread, callback: CallbackFunction) {
        DequeInterface.prototype.getAt.call(this, t, callback, this._mj$peekFirst$E$);
    }

    _mj$getLast$E$(t: Thread, callback: CallbackFunction) {
        DequeInterface.prototype.getAt.call(this, t, callback, this._mj$peekLast$E$);
    }

    _mj$offerFirst$boolean$E(t: Thread, callback: CallbackFunction, element: ObjectClass) {
        this._mj$addFirst$void$E(t, () => {
            t.s.push(true);
            if (callback) callback();
        }, element);
    }

    _mj$offerLast$boolean$E(t: Thread, callback: CallbackFunction, element: ObjectClass) {
        this._mj$addLast$void$E(t, () => {
            t.s.push(true);
            if (callback) callback();
        }, element);
    }


}