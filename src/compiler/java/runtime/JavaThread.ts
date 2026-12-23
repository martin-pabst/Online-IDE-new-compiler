import type { CallbackFunction } from "../../common/interpreter/StepFunction.ts";
import { Thread } from "../../common/interpreter/Thread.ts";
import { InterpreterMessages } from "../../common/language/InterpreterMessages.ts";
import type { IRange } from "../../common/range/Range.ts";
import type { NonPrimitiveType } from "../types/NonPrimitiveType.ts";
import { ArrayToStringCaster, TextContainer } from "./ArrayToStringCaster.ts";
import { JavaRuntime } from "./JavaRuntime.ts";
import { ArithmeticExceptionClass } from "./system/javalang/ArithmeticExceptionClass.ts";
import { ClassCastExceptionClass } from "./system/javalang/ClassCastExceptionClass.ts";
import { ConcurrentModificationExceptionClass } from "./system/javalang/ConcurrentModificationException.ts";
import { IndexOutOfBoundsExceptionClass } from "./system/javalang/IndexOutOfBoundsExceptionClass.ts";
import { ArrayIndexOutOfBoundsExceptionClass } from "./system/javalang/ArrayIndexOutOfBoundsExceptionClass.ts";
import { NegativeArraySizeExceptionClass } from "./system/javalang/NegativeArraySizeExceptionClass.ts";
import { Monitor } from "./system/javalang/Monitor.ts";
import { NullPointerExceptionClass } from "./system/javalang/NullPointerExceptionClass.ts";
import { MatchExceptionClass } from "./system/javalang/MatchExceptionClass.ts";
import { ObjectClass, StringClass } from "./system/javalang/ObjectClassStringClass.ts";
import { RuntimeExceptionClass } from "./system/javalang/RuntimeException.ts";
import { StackOverflowErrorClass } from "./system/javalang/StackOverflowErrorClass.ts";
import type { ThrowableClass } from "./system/javalang/ThrowableClass.ts";
import { doubleToString, floatToString } from "./system/primitiveTypes/JavaNumberToString.ts";
import { stripLibraryKeyPrefix } from "../types/RuntimeNames.ts";
import { castToStringArray, stringArrayOf, stringArrayView } from "./StringArrayView.ts";

/**
 * Thread which executes a java program. The methods are called by generated code (see Helpers in
 * codegenerator/Helpers.ts) and by library classes.
 */
export class JavaThread extends Thread {

    /**
     * Hidden local variables (e.g. of switch statements) of a console statement in a paused program: it runs in the
     * frame of the paused method, so they can't be put on the stack (see StatementCodeGenerator.hiddenLocalVariable)
     */
    replTemporaries: any[] = [];

    // ----------------- exceptions -----------------------------------------------------

    #throwAt(exception: ThrowableClass, startLineNumber: number, startColumn: number, endLineNumber: number, endColumn: number): never {
        const range: IRange = {
            startLineNumber: startLineNumber,
            startColumn: startColumn,
            endLineNumber: endLineNumber,
            endColumn: endColumn
        }
        exception.range = range;
        throw exception;
    }

    /** throws ArithmeticException */
    AE(message: string, startLineNumber: number, startColumn: number, endLineNumber: number, endColumn: number) {
        this.#throwAt(new ArithmeticExceptionClass(message), startLineNumber, startColumn, endLineNumber, endColumn);
    }

    /** throws MatchException: no label of a switch which is exhaustive without default label matches */
    MatchE(startLineNumber: number, startColumn: number, endLineNumber: number, endColumn: number) {
        this.#throwAt(new MatchExceptionClass(InterpreterMessages.MatchException()), startLineNumber, startColumn, endLineNumber, endColumn);
    }

    /** throws NullPointerException */
    NPE(startLineNumber: number, startColumn: number, endLineNumber: number, endColumn: number) {
        this.#throwAt(new NullPointerExceptionClass(InterpreterMessages.NullPointerException()), startLineNumber, startColumn, endLineNumber, endColumn);
    }

    protected createStackOverflowException(message: string): ThrowableClass {
        return new StackOverflowErrorClass(message);
    }

    /** throws IndexOutOfBoundsException */
    IOBE(message: string) {
        throw new IndexOutOfBoundsExceptionClass(message);
    }

    /** throws ConcurrentModificationException (enhanced for loop over a collection which has been changed) */
    CME() {
        throw new ConcurrentModificationExceptionClass();
    }

    // ----------------- types ----------------------------------------------------------

    CheckCast(object: ObjectClass, destType: string, startLineNumber: number, startColumn: number, endLineNumber: number, endColumn: number): ObjectClass {
        if (object == null) return object;

        const type = object.getType() as NonPrimitiveType;
        if (type.fastExtendsImplements(destType)) return object;

        this.#throwAt(new ClassCastExceptionClass(InterpreterMessages.ClassCastException(type.javaName, stripLibraryKeyPrefix(destType))),
            startLineNumber, startColumn, endLineNumber, endColumn);
    }

    CheckCastToArray(object: ObjectClass, startLineNumber: number, startColumn: number, endLineNumber: number, endColumn: number): ObjectClass {
        if (object == null || Array.isArray(object)) return object;

        const type = object.getType() as NonPrimitiveType;
        this.#throwAt(new ClassCastExceptionClass(InterpreterMessages.CastToArrayException(type.identifier)),
            startLineNumber, startColumn, endLineNumber, endColumn);
    }

    /** String array seen as array of a supertype, see StringArrayView.ts */
    StringArrayView(array: any[] | null, dimension: number): any[] | null {
        return stringArrayView(array, dimension);
    }

    /** (String[]) objects: String array of a view, see StringArrayView.ts */
    CastToStringArray(array: any, dimension: number, startLineNumber: number, startColumn: number, endLineNumber: number, endColumn: number): any[] | null {
        try {
            return castToStringArray(array, dimension);
        } catch (exception) {
            this.#throwAt(<ThrowableClass>exception, startLineNumber, startColumn, endLineNumber, endColumn);
        }
    }

    /** array of type String[] in generic code (elements are String objects or it is a view) -> String array */
    ToStringArray(array: any, dimension: number): any[] | null {
        return stringArrayOf(array, dimension, true) ?? array;
    }

    Instanceof(object: ObjectClass, type: string): boolean {
        return object != null && (object.getType() as NonPrimitiveType).fastExtendsImplements(type);
    }

    /** value of the pattern variable in object instanceof type variable; null: object isn't an instance of type */
    ObjectIfInstanceof(object: ObjectClass, type: string): ObjectClass | null {
        return this.Instanceof(object, type) ? object : null;
    }

    // ----------------- arrays ---------------------------------------------------------

    newArray(defaultValue: any, ...dimensions: number[]): Array<any> {
        const n0 = dimensions[0];

        if (n0 < 0) throw new NegativeArraySizeExceptionClass(InterpreterMessages.ArrayLengthNegative());
        if (dimensions.length == 1) return Array(n0).fill(defaultValue);

        const subdimensions = dimensions.slice(1);
        const array = [];
        for (let i = 0; i < n0; i++) {
            array.push(this.newArray(defaultValue, ...subdimensions));
        }
        return array;
    }

    /*
     * Access to array elements, see TermCodeGenerator.compileSelectArrayElement:
     *   java: x = a[3]     javascript: x = (a?.[3] ?? __t.MissingElement(a, 3, 1, ...))
     *   java: a[3] = 17    javascript: a[__t.CheckIndex(a, 3, 1)] = 17
     */

    /**
     * @param dimension a[1][5]: 5 is the index of dimension 2
     */
    CheckIndex(array: any[] | null, index: number, dimension: number): number {
        if (array == null) throw new NullPointerExceptionClass(InterpreterMessages.AccessingElementOfNullArray());
        if (index < 0 || index >= array.length) {
            throw new ArrayIndexOutOfBoundsExceptionClass(InterpreterMessages.ArrayIndexOutOfBoundsException(index, array.length, dimension));
        }
        return index;
    }

    /**
     * Called if reading array[index] gave null or undefined: the element is null or it doesn't exist. The other
     * parameters are the position of the index in the source code.
     */
    MissingElement(array: any[] | null, index: number, dimension: number,
        startLineNumber: number, startColumn: number, endLineNumber: number, endColumn: number): any {
        try {
            return array![this.CheckIndex(array, index, dimension)];
        } catch (exception) {
            this.#throwAt(<ThrowableClass>exception, startLineNumber, startColumn, endLineNumber, endColumn);
        }
    }

    // ----------------- strings --------------------------------------------------------

    /** Pushes the result of object.toString() onto the stack. */
    ToString(callback: CallbackFunction, object: ObjectClass, maximumLength: number = 200) {
        if (object == null) {
            this.s.push(null);
            if (callback) callback();
        } else if (Array.isArray(object)) {
            this._arrayOfObjectsToString(object, () => {
                this.s.push(new StringClass(this.s.pop()));
                if (callback) callback();
            }, maximumLength);
        } else if (typeof object == "object") {
            object._mj$toString$String$(this, callback);
        } else {
            this.s.push("" + object);    // parameter object is indeed no object
            if (callback) callback();
        }
    }

    NullstringIfNull(s: StringClass): string {
        return s == null ? "null" : s.value;
    }

    /** double value (or null) as java converts it to a string */
    DoubleToString(d: number | null | undefined): string {
        return doubleToString(d);
    }

    /** float value (or null) as java converts it to a string */
    FloatToString(f: number | null | undefined): string {
        return floatToString(f);
    }

    primitiveStringToStringObject(s: string | null): StringClass | null {
        return s == null ? null : new StringClass(s);
    }

    /** the value of a String object, every other object unchanged (== between Object and String) */
    StringValueOrObject(o: any): any {
        return o instanceof StringClass ? o.value : o;
    }

    _arrayOfObjectsToString(array: any[], callback?: CallbackFunction, maximumLength: number = 200) {
        const textContainer: TextContainer = { text: "" };
        ArrayToStringCaster.arrayOfObjectsToString(textContainer, this, array, () => {
            this.s.push(textContainer.text);
            if (callback) callback();
        }, maximumLength);
    }

    /**
     * toString() of a collection (ArrayList, HashSet, ...) with the given elements: pushes a String object onto the
     * stack. As in java, the elements are converted by their toString method, so strings appear without quotes:
     * [a, b]. (Arrays put strings in quotes, see _arrayOfObjectsToString.)
     */
    _collectionToString(elements: any[], callback?: CallbackFunction) {
        if (elements.length == 0) {
            this.s.push(new StringClass("[]"));
            if (callback) callback();
            return;
        }
        const textContainer: TextContainer = { text: "" };
        ArrayToStringCaster.arrayOfObjectsToString(textContainer, this, elements, () => {
            this.s.push(new StringClass(textContainer.text));
            if (callback) callback();
        }, 200, false);
    }

    _primitiveElementOrArrayToString(element: any): string {
        if (Array.isArray(element)) {
            return "[" + element.map(e => this._primitiveElementOrArrayToString(e)).join(", ") + "]";
        }

        if (typeof element == "string") return '"' + element + '"';

        return "" + element;
    }

    // ----------------- main program ---------------------------------------------------

    /**
     * Object of the main class of a file, see JavaRuntime.getMainObject
     * @param className e.g. $MainClass3
     */
    mainObject(className: string): any {
        return JavaRuntime.of(this.scheduler.interpreter).getMainObject(this.classes[className]);
    }

    // ----------------- synchronized, assertions ---------------------------------------

    /**
     * Beginning of a synchronized block or method. If another thread holds the lock, this thread is blocked after the
     * current step until it gets it. The end of the block is leaveResource.
     */
    enterSynchronized(lockObject: any) {
        const monitor = Monitor.of(lockObject);
        this.currentFrame!.pushHandler(monitor);
        monitor.enter(this);
    }

    registerCodeReached(key: string) {
        JavaRuntime.of(this.scheduler.interpreter).codeReachedAssertions.registerAssertionReached(key);
    }

}
