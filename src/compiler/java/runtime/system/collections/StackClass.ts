import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { ObjectClassOrNull } from "../javalang/ObjectClassStringClass";
import { EmptyStackExceptionClass } from "./EmptyStackException";
import { VectorClass } from "./VectorClass";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction";
import { Thread } from "../../../../common/interpreter/Thread";
import { lastIndexOfEqualElement } from "./EqualElementSearch";

export class StackClass extends VectorClass {
    static __javaDeclarations: LibraryDeclarations = [
        {type: "declaration", signature: "class Stack<E> extends Vector<E>", comment: JRC.stackClassComment},
        {type: "method", signature: "Stack()", native: StackClass.prototype._constructor, comment: JRC.stackConstructorComment},
        {type: "method", signature: "E push(E element)", native: StackClass.prototype._push, comment: JRC.stackPushComment},
        {type: "method", signature: "E pop()", native: StackClass.prototype._pop, comment: JRC.stackPopComment},
        {type: "method", signature: "E peek()", native: StackClass.prototype._peek, comment: JRC.stackPeekComment},
        {type: "method", signature: "boolean empty()", native: StackClass.prototype._empty, comment: JRC.stackEmptyComment},
        {type: "method", signature: "int search(E element)", java: StackClass.prototype._mj$search$int$E, comment: JRC.stackSearchComment},
    ];

    static type: NonPrimitiveType;

    _push(element: ObjectClassOrNull): ObjectClassOrNull {
        this.elements.push(element);
        return element;
    }

    _pop(): ObjectClassOrNull {
        if(this.elements.length == 0){
            throw new EmptyStackExceptionClass();
        }
        return this.elements.pop()!;
    }

    _peek(): ObjectClassOrNull {
        if(this.elements.length == 0){
            throw new EmptyStackExceptionClass();
        }
        return this.elements[this.elements.length - 1];
    }

    _empty(): boolean {
        return this.elements.length == 0;
    }

    /**
     * As in java: 1-based position from the top of the stack of the topmost element which equals element, -1 if
     * there is none
     */
    _mj$search$int$E(t: Thread, callback: CallbackFunction, element: ObjectClassOrNull) {
        lastIndexOfEqualElement(t, this.elements, element, (index) => {
            t.s.push(index < 0 ? -1 : this.elements.length - index);
            if (callback) callback();
        });
    }

}