import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { LibraryDeclarations, LibraryMethodDeclaration } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { NullPointerExceptionClass } from "../javalang/NullPointerExceptionClass.ts";
import { ObjectClassOrNull } from "../javalang/ObjectClassStringClass.ts";
import { LinkedListClass } from "./LinkedListClass.ts";

/** methods of LinkedList which ArrayDeque doesn't have (those of List) */
const listMethods = ["LinkedList()", "add(int index", "addAll(int index", "get (int index)", "indexOf (", "remove (int index)", "set (int index", "sort("];

/**
 * java.util.ArrayDeque: a Deque (stack and queue) without the methods of List. It shares the implementation of
 * LinkedList (elements in an array). As in java, it doesn't accept null elements.
 */
export class ArrayDequeClass extends LinkedListClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class ArrayDeque<E> implements Deque<E>", comment: JRC.arrayDequeClassComment },
        { type: "method", signature: "ArrayDeque()", native: LinkedListClass.prototype._constructor, comment: JRC.arrayDequeConstructorComment },
        ...LinkedListClass.__javaDeclarations.filter(d => d.type == "method" && !listMethods.some(m => d.signature.includes(m)))
            .map(d => ArrayDequeClass.withNullCheck(<LibraryMethodDeclaration>d)),
    ]

    /**
     * Declarations of the methods which add elements get implementations which check for null (and no templates,
     * which would bypass the check).
     */
    static withNullCheck(d: LibraryMethodDeclaration): LibraryMethodDeclaration {
        let p = ArrayDequeClass.prototype;
        if (d.signature.startsWith("boolean add(E") || d.signature.startsWith("boolean offer(E")) return { ...d, native: p._add, template: undefined };
        if (d.signature.startsWith("void addFirst(")) return { ...d, java: p._mj$addFirst$void$E };
        if (d.signature.startsWith("void addLast(")) return { ...d, java: p._mj$addLast$void$E };
        if (d.signature.startsWith("void push(")) return { ...d, java: p._mj$push$void$E };
        return { ...d };
    }

    static type: NonPrimitiveType;

    _add(element: ObjectClassOrNull) {
        if (element == null) throw new NullPointerExceptionClass();
        return super._add(element);
    }

    _mj$addFirst$void$E(t: Thread, callback: CallbackFunction, element: ObjectClassOrNull) {
        if (element == null) throw new NullPointerExceptionClass();
        super._mj$addFirst$void$E(t, callback, element);
    }

    _mj$addLast$void$E(t: Thread, callback: CallbackFunction, element: ObjectClassOrNull) {
        if (element == null) throw new NullPointerExceptionClass();
        super._mj$addLast$void$E(t, callback, element);
    }

    _mj$push$void$E(t: Thread, callback: CallbackFunction, element: ObjectClassOrNull) {
        if (element == null) throw new NullPointerExceptionClass();
        super._mj$push$void$E(t, callback, element);
    }

}
