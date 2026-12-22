import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { JRC } from "../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { javaToString } from "../AsyncTools.ts";
import { doubleToString, floatToString } from "../primitiveTypes/JavaNumberToString.ts";
import { NegativeArraySizeExceptionClass } from "./NegativeArraySizeExceptionClass.ts";
import { NullPointerExceptionClass } from "./NullPointerExceptionClass.ts";
import { ObjectClass, StringClass } from "./ObjectClassStringClass.ts";
import { StringIndexOutOfBoundsExceptionClass } from "./StringIndexOutOfBoundsExceptionClass.ts";

type StringValue = StringClass | string | null;

function valueOf(s: StringValue): string {
    return s == null ? "null" : (typeof s == "string" ? s : s.value);
}

/**
 * Declarations of StringBuilder and StringBuffer (same methods, the methods which return the object itself have the
 * class as return type)
 */
function declarations(c: string, klass: typeof StringBuilderClass): LibraryDeclarations {
    let p = klass.prototype;
    return [
        { type: "declaration", signature: `final class ${c} implements Comparable<${c}>`, comment: JRC.stringBuilderClassComment },
        { type: "method", signature: `public ${c}()`, native: p._constructor, comment: JRC.stringBuilderConstructorComment },
        { type: "method", signature: `public ${c}(String str)`, native: p._constructorString, comment: JRC.stringBuilderConstructorStringComment },
        { type: "method", signature: `public ${c}(int capacity)`, native: p._constructorCapacity, comment: JRC.stringBuilderConstructorCapacityComment },

        { type: "method", signature: `public ${c} append(String str)`, native: p._appendString, comment: JRC.stringBuilderAppendComment },
        { type: "method", signature: `public ${c} append(char c)`, native: p._appendPrimitive, comment: JRC.stringBuilderAppendComment },
        { type: "method", signature: `public ${c} append(int i)`, native: p._appendPrimitive, comment: JRC.stringBuilderAppendComment },
        { type: "method", signature: `public ${c} append(long l)`, native: p._appendPrimitive, comment: JRC.stringBuilderAppendComment },
        { type: "method", signature: `public ${c} append(boolean b)`, native: p._appendPrimitive, comment: JRC.stringBuilderAppendComment },
        { type: "method", signature: `public ${c} append(float f)`, native: p._appendFloat, comment: JRC.stringBuilderAppendComment },
        { type: "method", signature: `public ${c} append(double d)`, native: p._appendDouble, comment: JRC.stringBuilderAppendComment },
        { type: "method", signature: `public ${c} append(char[] str)`, native: p._appendCharArray, comment: JRC.stringBuilderAppendComment },
        { type: "method", signature: `public ${c} append(Object obj)`, java: p._mj$append$StringBuilder$Object, comment: JRC.stringBuilderAppendComment },

        { type: "method", signature: `public ${c} insert(int offset, String str)`, native: p._insertString, comment: JRC.stringBuilderInsertComment },
        { type: "method", signature: `public ${c} insert(int offset, char c)`, native: p._insertPrimitive, comment: JRC.stringBuilderInsertComment },
        { type: "method", signature: `public ${c} insert(int offset, int i)`, native: p._insertPrimitive, comment: JRC.stringBuilderInsertComment },
        { type: "method", signature: `public ${c} insert(int offset, long l)`, native: p._insertPrimitive, comment: JRC.stringBuilderInsertComment },
        { type: "method", signature: `public ${c} insert(int offset, boolean b)`, native: p._insertPrimitive, comment: JRC.stringBuilderInsertComment },
        { type: "method", signature: `public ${c} insert(int offset, double d)`, native: p._insertDouble, comment: JRC.stringBuilderInsertComment },
        { type: "method", signature: `public ${c} insert(int offset, Object obj)`, java: p._mj$insert$StringBuilder$int$Object, comment: JRC.stringBuilderInsertComment },

        { type: "method", signature: `public ${c} reverse()`, native: p._reverse, comment: JRC.stringBuilderReverseComment },
        { type: "method", signature: `public ${c} delete(int start, int end)`, native: p._delete, comment: JRC.stringBuilderDeleteComment },
        { type: "method", signature: `public ${c} deleteCharAt(int index)`, native: p._deleteCharAt, comment: JRC.stringBuilderDeleteCharAtComment },
        { type: "method", signature: `public ${c} replace(int start, int end, String str)`, native: p._replace, comment: JRC.stringBuilderReplaceComment },
        { type: "method", signature: `public void setCharAt(int index, char ch)`, native: p._setCharAt, comment: JRC.stringBuilderSetCharAtComment },
        { type: "method", signature: `public void setLength(int newLength)`, native: p._setLength, comment: JRC.stringBuilderSetLengthComment },

        { type: "method", signature: `public int length()`, native: p._length, comment: JRC.stringLengthComment },
        { type: "method", signature: `public boolean isEmpty()`, native: p._isEmpty, comment: JRC.stringIsEmptyComment },
        { type: "method", signature: `public char charAt(int index)`, native: p._charAt, comment: JRC.stringCharAtComment },
        { type: "method", signature: `public int indexOf(String str)`, native: p._indexOf, comment: JRC.stringIndexOfComment1 },
        { type: "method", signature: `public int indexOf(String str, int fromIndex)`, native: p._indexOf, comment: JRC.stringIndexOfComment2 },
        { type: "method", signature: `public int lastIndexOf(String str)`, native: p._lastIndexOf, comment: JRC.stringLastIndexOfComment1 },
        { type: "method", signature: `public int lastIndexOf(String str, int fromIndex)`, native: p._lastIndexOf, comment: JRC.stringLastIndexOfComment2 },
        { type: "method", signature: `public string substring(int start)`, native: p._substring, comment: JRC.stringSubstringComment1 },
        { type: "method", signature: `public string substring(int start, int end)`, native: p._substring, comment: JRC.stringSubstringComment2 },
        { type: "method", signature: `public int compareTo(${c} another)`, native: p._compareTo, java: p._mj$compareTo$int$T, comment: JRC.comparableCompareToComment },
        { type: "method", signature: `public String toString()`, native: p._toString, comment: JRC.objectToStringComment },
    ];
}

/**
 * java.lang.StringBuilder: mutable sequence of characters
 */
export class StringBuilderClass extends ObjectClass {

    static __javaDeclarations: LibraryDeclarations = declarations("StringBuilder", StringBuilderClass);

    static type: NonPrimitiveType;

    value: string = "";

    _constructor() {
        return this;
    }

    _constructorString(str: StringValue) {
        if (str == null) throw new NullPointerExceptionClass();
        this.value = valueOf(str);
        return this;
    }

    _constructorCapacity(capacity: number) {
        if (capacity < 0) throw new NegativeArraySizeExceptionClass("" + capacity);
        return this;
    }

    /** shown in the debugger */
    _debugOutput(): string {
        return JSON.stringify(this.value);
    }

    checkIndex(index: number, length: number) {
        if (index < 0 || index >= length) {
            throw new StringIndexOutOfBoundsExceptionClass(`index ${index},length ${length}`);
        }
    }

    checkOffset(offset: number) {
        if (offset < 0 || offset > this.value.length) {
            throw new StringIndexOutOfBoundsExceptionClass(`offset ${offset}, length ${this.value.length}`);
        }
    }

    // ------------------------------- append -------------------------------------------

    _appendString(str: StringValue) {
        this.value += valueOf(str);
        return this;
    }

    /** char, int, long, boolean: javascript converts them as java does */
    _appendPrimitive(v: any) {
        this.value += v;
        return this;
    }

    _appendFloat(f: number) {
        this.value += floatToString(f);
        return this;
    }

    _appendDouble(d: number) {
        this.value += doubleToString(d);
        return this;
    }

    _appendCharArray(chars: string[]) {
        if (chars == null) throw new NullPointerExceptionClass();
        this.value += chars.join("");
        return this;
    }

    /** as in java: String.valueOf(obj), i.e. obj.toString() or "null" */
    _mj$append$StringBuilder$Object(t: Thread, callback: CallbackFunction, obj: any) {
        javaToString(t, obj, (s) => {
            this.value += s;
            t.s.push(this);
            if (callback) callback();
        });
    }

    // ------------------------------- insert -------------------------------------------

    insert(offset: number, s: string) {
        this.checkOffset(offset);
        this.value = this.value.substring(0, offset) + s + this.value.substring(offset);
        return this;
    }

    _insertString(offset: number, str: StringValue) {
        return this.insert(offset, valueOf(str));
    }

    _insertPrimitive(offset: number, v: any) {
        return this.insert(offset, "" + v);
    }

    _insertDouble(offset: number, d: number) {
        return this.insert(offset, doubleToString(d));
    }

    _mj$insert$StringBuilder$int$Object(t: Thread, callback: CallbackFunction, offset: number, obj: any) {
        this.checkOffset(offset);
        javaToString(t, obj, (s) => {
            this.insert(offset, s);
            t.s.push(this);
            if (callback) callback();
        });
    }

    // ------------------------------- changes ------------------------------------------

    /** as in java, surrogate pairs stay in their order */
    _reverse() {
        this.value = Array.from(this.value).reverse().join("");
        return this;
    }

    /** as in java: end may be greater than the length */
    _delete(start: number, end: number) {
        let length = this.value.length;
        if (end > length) end = length;
        if (start < 0 || start > end) {
            throw new StringIndexOutOfBoundsExceptionClass(`start ${start}, end ${end}, length ${length}`);
        }
        this.value = this.value.substring(0, start) + this.value.substring(end);
        return this;
    }

    _deleteCharAt(index: number) {
        this.checkIndex(index, this.value.length);
        this.value = this.value.substring(0, index) + this.value.substring(index + 1);
        return this;
    }

    _replace(start: number, end: number, str: StringValue) {
        if (str == null) throw new NullPointerExceptionClass();
        let length = this.value.length;
        if (start < 0 || start > length || start > end) {
            throw new StringIndexOutOfBoundsExceptionClass(`start ${start}, end ${end}, length ${length}`);
        }
        if (end > length) end = length;
        this.value = this.value.substring(0, start) + valueOf(str) + this.value.substring(end);
        return this;
    }

    _setCharAt(index: number, c: string) {
        this.checkIndex(index, this.value.length);
        this.value = this.value.substring(0, index) + c + this.value.substring(index + 1);
    }

    /** as in java: a longer sequence is filled with '\u0000' */
    _setLength(newLength: number) {
        if (newLength < 0) throw new StringIndexOutOfBoundsExceptionClass("String index out of range: " + newLength);
        this.value = newLength <= this.value.length ? this.value.substring(0, newLength)
            : this.value + "\u0000".repeat(newLength - this.value.length);
    }

    // ------------------------------- queries ------------------------------------------

    _length(): number {
        return this.value.length;
    }

    _isEmpty(): boolean {
        return this.value.length == 0;
    }

    _charAt(index: number): string {
        this.checkIndex(index, this.value.length);
        return this.value.charAt(index);
    }

    _indexOf(str: StringValue, fromIndex?: number): number {
        if (str == null) throw new NullPointerExceptionClass();
        return this.value.indexOf(valueOf(str), fromIndex);
    }

    _lastIndexOf(str: StringValue, fromIndex?: number): number {
        if (str == null) throw new NullPointerExceptionClass();
        return fromIndex === undefined ? this.value.lastIndexOf(valueOf(str)) : (fromIndex < 0 ? -1 : this.value.lastIndexOf(valueOf(str), fromIndex));
    }

    _substring(start: number, end?: number): string {
        let length = this.value.length;
        if (end === undefined) end = length;
        if (start < 0 || end > length || start > end) {
            throw new StringIndexOutOfBoundsExceptionClass(`start ${start}, end ${end}, length ${length}`);
        }
        return this.value.substring(start, end);
    }

    /** lexicographic comparison of the char values, as String.compareTo */
    _compareTo(other: StringBuilderClass): number {
        if (other == null) throw new NullPointerExceptionClass();
        let a = this.value, b = other.value;
        let n = Math.min(a.length, b.length);
        for (let i = 0; i < n; i++) {
            let d = a.charCodeAt(i) - b.charCodeAt(i);
            if (d != 0) return d;
        }
        return a.length - b.length;
    }

    /** compareTo via interface Comparable */
    _mj$compareTo$int$T(t: Thread, callback: CallbackFunction, other: StringBuilderClass) {
        t.s.push(this._compareTo(other));
        if (callback) callback();
    }

    _toString(): StringClass {
        return new StringClass(this.value);
    }

}

/**
 * java.lang.StringBuffer: like StringBuilder (in java its methods are synchronized)
 */
export class StringBufferClass extends StringBuilderClass {

    static __javaDeclarations: LibraryDeclarations = declarations("StringBuffer", StringBufferClass);

    static type: NonPrimitiveType;

}
