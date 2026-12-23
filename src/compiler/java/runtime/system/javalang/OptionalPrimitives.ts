import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ObjectClass, ObjectClassOrNull, StringClass } from "./ObjectClassStringClass.ts";
import { NullPointerExceptionClass } from "./NullPointerExceptionClass.ts";
import { NoSuchElementExceptionClass } from "./NoSuchElementException.ts";
import { doubleKind, fillTemplate, intKind, longKind, PrimitiveKind } from "./PrimitiveKinds.ts";
import { DoubleStreamClass, IntStreamClass, LongStreamClass, type PrimitiveStreamClass } from "../collections/stream/PrimitiveStreamClass.ts";

/**
 * OptionalInt, OptionalLong, OptionalDouble: a primitive value or nothing.
 */
export abstract class OptionalPrimitiveClass extends ObjectClass {

    static declarationsFor(kind: PrimitiveKind, klass: any): LibraryDeclarations {
        let p = klass.prototype;
        let m = (template: string, implementation: Function, comment: () => string, java: boolean = false) => {
            let signature = fillTemplate(template, kind);
            return java ? { type: <const>"method", signature, java: implementation, comment } : { type: <const>"method", signature, native: implementation, comment };
        }
        return [
            { type: "declaration", signature: fillTemplate("final class Optional$N", kind), comment: JRC.optionalPrimitiveClassComment },
            m("private Optional$N()", p._nconstructor, JRC.optionalPrimitiveClassComment),
            m("public static Optional$N empty()", klass._empty, JRC.optionalEmptyComment),
            m("public static Optional$N of($p value)", klass._of, JRC.optionalOfComment),
            m("public $p getAs$N()", p._get, JRC.optionalGetComment),
            m("public boolean isPresent()", p._isPresent, JRC.optionalIsPresentComment),
            m("public boolean isEmpty()", p._isEmpty, JRC.optionalIsEmptyComment),
            m("public void ifPresent($NConsumer action)", p._ifPresent, JRC.optionalIfPresentComment, true),
            m("public void ifPresentOrElse($NConsumer action, Runnable emptyAction)", p._ifPresentOrElse, JRC.optionalIfPresentOrElseComment, true),
            m("public $NStream stream()", p._stream, JRC.optionalStreamComment),
            m("public $p orElse($p other)", p._orElse, JRC.optionalOrElseComment),
            m("public $p orElseGet($NSupplier supplier)", p._orElseGet, JRC.optionalOrElseGetComment, true),
            m("public $p orElseThrow()", p._get, JRC.optionalOrElseThrowComment),
            m("public <X extends Throwable> $p orElseThrow(Supplier<? extends X> exceptionSupplier)", p._orElseThrow, JRC.optionalOrElseThrowSupplierComment, true),
            m("public boolean equals(Object o)", p._equals, JRC.optionalEqualsComment),
            m("public int hashCode()", p._hashCode, JRC.optionalHashCodeComment),
            m("public String toString()", p._toString, JRC.optionalToStringComment),
        ];
    }

    /** undefined: empty */
    value: number | undefined;

    abstract kind(): PrimitiveKind;

    abstract newStream(values: number[]): PrimitiveStreamClass;

    _nconstructor() {
        return this;
    }

    _get(): number {
        if (this.value === undefined) throw new NoSuchElementExceptionClass("No value present");
        return this.value;
    }

    _isPresent(): boolean {
        return this.value !== undefined;
    }

    _isEmpty(): boolean {
        return this.value === undefined;
    }

    _ifPresent(t: Thread, callback: CallbackFunction, action: any) {
        if (this.value !== undefined) {
            if (action == null) throw new NullPointerExceptionClass();
            action[`_mj$accept$void$${this.kind().primitive}`](t, callback, this.value);
        } else {
            if (callback) callback();
        }
    }

    _ifPresentOrElse(t: Thread, callback: CallbackFunction, action: any, emptyAction: any) {
        if (this.value !== undefined) {
            this._ifPresent(t, callback, action);
        } else {
            if (emptyAction == null) throw new NullPointerExceptionClass();
            emptyAction._mj$run$void$(t, callback);
        }
    }

    _stream(): PrimitiveStreamClass {
        return this.newStream(this.value === undefined ? [] : [this.value]);
    }

    _orElse(other: number): number {
        return this.value !== undefined ? this.value : other;
    }

    _orElseGet(t: Thread, callback: CallbackFunction, supplier: any) {
        if (this.value !== undefined) {
            t.s.push(this.value);
            if (callback) callback();
            return;
        }
        if (supplier == null) throw new NullPointerExceptionClass();
        let kind = this.kind();
        supplier[`_mj$getAs${kind.name}$${kind.primitive}$`](t, callback);
    }

    _orElseThrow(t: Thread, callback: CallbackFunction, exceptionSupplier: any) {
        if (this.value !== undefined) {
            t.s.push(this.value);
            if (callback) callback();
            return;
        }
        if (exceptionSupplier == null) throw new NullPointerExceptionClass();
        exceptionSupplier._mj$get$T$(t, () => {
            let exception = t.s.pop();
            if (exception == null) throw new NullPointerExceptionClass();
            throw exception;
        });
    }

    _equals(o: ObjectClassOrNull): boolean {
        if (!(o instanceof OptionalPrimitiveClass) || o.constructor !== this.constructor) return false;
        if (this.value === undefined || o.value === undefined) return this.value === o.value;
        // Double.compare semantics: NaN equals NaN
        return this.value === o.value || (Number.isNaN(this.value) && Number.isNaN(o.value));
    }

    _hashCode(): number {
        if (this.value === undefined) return 0;
        return Math.trunc(this.value) | 0;
    }

    /** as in java: OptionalInt[5], OptionalDouble.empty */
    _toString(): StringClass {
        let kind = this.kind();
        if (this.value === undefined) return new StringClass(`Optional${kind.name}.empty`);
        return new StringClass(`Optional${kind.name}[${kind.toString(this.value)}]`);
    }

}

export class OptionalIntClass extends OptionalPrimitiveClass {
    static __javaDeclarations: LibraryDeclarations = OptionalPrimitiveClass.declarationsFor(intKind, OptionalIntClass);
    static type: NonPrimitiveType;

    static create(value: number | undefined): OptionalIntClass {
        let o = new OptionalIntClass();
        o.value = value;
        return o;
    }
    static _empty(): OptionalIntClass { return OptionalIntClass.create(undefined); }
    static _of(value: number): OptionalIntClass { return OptionalIntClass.create(value); }
    kind(): PrimitiveKind { return intKind; }
    newStream(values: number[]): PrimitiveStreamClass { return new IntStreamClass(values); }
}

export class OptionalLongClass extends OptionalPrimitiveClass {
    static __javaDeclarations: LibraryDeclarations = OptionalPrimitiveClass.declarationsFor(longKind, OptionalLongClass);
    static type: NonPrimitiveType;

    static create(value: number | undefined): OptionalLongClass {
        let o = new OptionalLongClass();
        o.value = value;
        return o;
    }
    static _empty(): OptionalLongClass { return OptionalLongClass.create(undefined); }
    static _of(value: number): OptionalLongClass { return OptionalLongClass.create(value); }
    kind(): PrimitiveKind { return longKind; }
    newStream(values: number[]): PrimitiveStreamClass { return new LongStreamClass(values); }
}

export class OptionalDoubleClass extends OptionalPrimitiveClass {
    static __javaDeclarations: LibraryDeclarations = OptionalPrimitiveClass.declarationsFor(doubleKind, OptionalDoubleClass);
    static type: NonPrimitiveType;

    static create(value: number | undefined): OptionalDoubleClass {
        let o = new OptionalDoubleClass();
        o.value = value;
        return o;
    }
    static _empty(): OptionalDoubleClass { return OptionalDoubleClass.create(undefined); }
    static _of(value: number): OptionalDoubleClass { return OptionalDoubleClass.create(value); }
    kind(): PrimitiveKind { return doubleKind; }
    newStream(values: number[]): PrimitiveStreamClass { return new DoubleStreamClass(values); }
}
