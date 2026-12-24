import type { VisualDebuggerStructure } from "../../../debugger/visual/JavaDataFetcher.ts";
import type { JavaThread } from "../../JavaThread";
import { BaseListType } from "../../../../common/BaseType.ts";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { JRC } from "../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ObjectClass, ObjectClassOrNull, StringClass } from "../../system/javalang/ObjectClassStringClass.ts";
import { NRWLang } from "./NRWLang.ts";

/** java: private static nested class Queue.QueueNode */
export class QueueNode extends ObjectClass implements VisualDebuggerStructure {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "nrw", signature: "private static class Queue.QueueNode<CT>" },
        { type: "field", signature: "private CT contentObject", nativeIdentifier: "contentObject" },
        { type: "field", signature: "private nrw.Queue.QueueNode<CT> next", nativeIdentifier: "next" },
    ]

    static type: NonPrimitiveType;

    next: QueueNode = null;

    constructor(public contentObject: ObjectClassOrNull) {
        super();
    }

    _visualDebuggerFields() {
        return [
            { name: "contentObject", value: this.contentObject, caption: true },
            { name: "next", value: this.next },
        ];
    }
}


export class NRWQueueClass extends ObjectClass implements BaseListType, VisualDebuggerStructure {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "nrw", signature: "class Queue<ContentType>", comment: NRWLang.queueClassComment },

        { type: "method", signature: "Queue()", native: NRWQueueClass.prototype._constructor, comment: NRWLang.queueClassConstructorComment },

        { type: "method", signature: "boolean isEmpty()", native: NRWQueueClass.prototype._isEmpty, comment: NRWLang.queueClassIsEmptyComment },
        { type: "method", signature: "void enqueue(ContentType pContent)", native: NRWQueueClass.prototype._enqueue, comment: NRWLang.queueClassEnqueueComment },
        { type: "method", signature: "void dequeue()", native: NRWQueueClass.prototype._dequeue, comment: NRWLang.queueClassDequeueComment },
        { type: "method", signature: "ContentType front()", native: NRWQueueClass.prototype._front, comment: NRWLang.queueClassFrontComment },

        { type: "method", signature: "String toString()", java: NRWQueueClass.prototype._mj$toString$String$, comment: JRC.objectToStringComment },
        { type: "field", signature: "private nrw.Queue.QueueNode<ContentType> head", nativeIdentifier: "head" },
        { type: "field", signature: "private nrw.Queue.QueueNode<ContentType> tail", nativeIdentifier: "tail" },
    ]

    static type: NonPrimitiveType;

    head: QueueNode = null;
    tail: QueueNode = null;


    constructor() {
        super();
    }

    _visualDebuggerFields() {
        return [
            { name: "head", value: this.head },
            { name: "tail", value: this.tail },
        ];
    }

    _constructor() {
        return this;
    }

    _isEmpty(): boolean {
        return this.head == null;
    }

    _enqueue(pContent: ObjectClassOrNull) {
        if (pContent != null) {
            const newNode: QueueNode = new QueueNode(pContent);
            if (this._isEmpty()) {
                this.head = newNode;
                this.tail = newNode;
            } else {
                this.tail.next = newNode;
                this.tail = newNode;
            }
        }
    }

    _dequeue() {
        if (!this._isEmpty()) {
            this.head = this.head.next;
            if (this._isEmpty()) {
                this.head = null;
                this.tail = null;
            }
        }
    }

    _front(): ObjectClassOrNull {
        if (this._isEmpty()) {
			return null;
		} else {
			return this.head.contentObject;
		}

    }




    _mj$toString$String$(t: Thread, callback: CallbackFunction) {
        if (this.head == null) {
            t.s.push("[]");
            if (callback) callback();
            return;
        }
        let element = this.head.contentObject;
        if (typeof element == "object" || Array.isArray(element) || element == null) {
            (<JavaThread>t)._arrayOfObjectsToString(this.getElements(), () => {
                t.s.push(new StringClass(t.s.pop()));
                if (callback) callback();
            })
            return;
        } else {
            t.s.push(new StringClass((<JavaThread>t)._primitiveElementOrArrayToString(this.getElements())));
            if (callback) callback();
            return;
        }
    }

    getElements(): ObjectClassOrNull[] {
        if (this.head == null) return [];
        const elements: ObjectClassOrNull[] = [];
        let node = this.head;
        while (node != null) {
            elements.push(node.contentObject);
            node = node.next;
        }
        return elements;
    }




}