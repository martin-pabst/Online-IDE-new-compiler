import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ObjectClass, ObjectClassOrNull, StringClass } from "./ObjectClassStringClass.ts";
import { javaEquals, javaToString } from "../AsyncTools.ts";
import { NullPointerExceptionClass } from "./NullPointerExceptionClass.ts";
import { NoSuchElementExceptionClass } from "./NoSuchElementException.ts";
import { SystemStreamClass } from "../collections/stream/SystemStreamClass.ts";

/**
 * java.util.Optional: a value or nothing (empty). As in java, an Optional never contains null.
 */
export class OptionalClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "final class Optional<T>", comment: JRC.optionalClassComment },
        { type: "method", signature: "private Optional()", native: OptionalClass.prototype._nconstructor },

        { type: "method", signature: "public static <T> Optional<T> empty()", native: OptionalClass._empty, comment: JRC.optionalEmptyComment },
        { type: "method", signature: "public static <T> Optional<T> of(T value)", native: OptionalClass._of, comment: JRC.optionalOfComment },
        { type: "method", signature: "public static <T> Optional<T> ofNullable(T value)", native: OptionalClass._ofNullable, comment: JRC.optionalOfNullableComment },

        { type: "method", signature: "public T get()", native: OptionalClass.prototype._get, comment: JRC.optionalGetComment },
        { type: "method", signature: "public boolean isPresent()", native: OptionalClass.prototype._isPresent, comment: JRC.optionalIsPresentComment },
        { type: "method", signature: "public boolean isEmpty()", native: OptionalClass.prototype._isEmpty, comment: JRC.optionalIsEmptyComment },
        { type: "method", signature: "public void ifPresent(Consumer<? super T> action)", java: OptionalClass.prototype._mj$ifPresent$void$Consumer, comment: JRC.optionalIfPresentComment },
        { type: "method", signature: "public void ifPresentOrElse(Consumer<? super T> action, Runnable emptyAction)", java: OptionalClass.prototype._mj$ifPresentOrElse$void$Consumer$Runnable, comment: JRC.optionalIfPresentOrElseComment },
        { type: "method", signature: "public Optional<T> filter(Predicate<? super T> predicate)", java: OptionalClass.prototype._mj$filter$Optional$Predicate, comment: JRC.optionalFilterComment },
        { type: "method", signature: "public <U> Optional<U> map(Function<? super T, ? extends U> mapper)", java: OptionalClass.prototype._mj$map$Optional$Function, comment: JRC.optionalMapComment },
        { type: "method", signature: "public <U> Optional<U> flatMap(Function<? super T, ? extends Optional<? extends U>> mapper)", java: OptionalClass.prototype._mj$flatMap$Optional$Function, comment: JRC.optionalFlatMapComment },
        { type: "method", signature: "public Optional<T> or(Supplier<? extends Optional<? extends T>> supplier)", java: OptionalClass.prototype._mj$or$Optional$Supplier, comment: JRC.optionalOrComment },
        { type: "method", signature: "public Stream<T> stream()", native: OptionalClass.prototype._stream, comment: JRC.optionalStreamComment },
        { type: "method", signature: "public T orElse(T other)", native: OptionalClass.prototype._orElse, comment: JRC.optionalOrElseComment },
        { type: "method", signature: "public T orElseGet(Supplier<? extends T> supplier)", java: OptionalClass.prototype._mj$orElseGet$T$Supplier, comment: JRC.optionalOrElseGetComment },
        { type: "method", signature: "public T orElseThrow()", native: OptionalClass.prototype._get, comment: JRC.optionalOrElseThrowComment },
        { type: "method", signature: "public <X extends Throwable> T orElseThrow(Supplier<? extends X> exceptionSupplier)", java: OptionalClass.prototype._mj$orElseThrow$T$Supplier, comment: JRC.optionalOrElseThrowSupplierComment },

        { type: "method", signature: "public boolean equals(Object o)", java: OptionalClass.prototype._mj$equals$boolean$Object, comment: JRC.optionalEqualsComment },
        { type: "method", signature: "public int hashCode()", java: OptionalClass.prototype._mj$hashCode$int$, comment: JRC.optionalHashCodeComment },
        { type: "method", signature: "public String toString()", java: OptionalClass.prototype._mj$toString$String$, comment: JRC.optionalToStringComment },
    ]

    static type: NonPrimitiveType;

    /** null: empty */
    value: ObjectClassOrNull = null;

    _nconstructor() {
        return this;
    }

    /** Optional of value (empty if value is null) */
    static create(value: any): OptionalClass {
        let o = new OptionalClass();
        o.value = value ?? null;
        return o;
    }

    static _empty(): OptionalClass {
        return OptionalClass.create(null);
    }

    static _of(value: ObjectClassOrNull): OptionalClass {
        if (value == null) throw new NullPointerExceptionClass();
        return OptionalClass.create(value);
    }

    static _ofNullable(value: ObjectClassOrNull): OptionalClass {
        return OptionalClass.create(value);
    }

    _get(): ObjectClassOrNull {
        if (this.value == null) throw new NoSuchElementExceptionClass("No value present");
        return this.value;
    }

    _isPresent(): boolean {
        return this.value != null;
    }

    _isEmpty(): boolean {
        return this.value == null;
    }

    _mj$ifPresent$void$Consumer(t: Thread, callback: CallbackFunction, action: any) {
        if (this.value != null) {
            if (action == null) throw new NullPointerExceptionClass();
            action._mj$accept$void$T(t, callback, this.value);
        } else {
            if (callback) callback();
        }
    }

    _mj$ifPresentOrElse$void$Consumer$Runnable(t: Thread, callback: CallbackFunction, action: any, emptyAction: any) {
        if (this.value != null) {
            if (action == null) throw new NullPointerExceptionClass();
            action._mj$accept$void$T(t, callback, this.value);
        } else {
            if (emptyAction == null) throw new NullPointerExceptionClass();
            emptyAction._mj$run$void$(t, callback);
        }
    }

    _mj$filter$Optional$Predicate(t: Thread, callback: CallbackFunction, predicate: any) {
        if (predicate == null) throw new NullPointerExceptionClass();
        if (this.value == null) {
            t.s.push(this);
            if (callback) callback();
            return;
        }
        predicate._mj$test$boolean$T(t, () => {
            t.s.push(t.s.pop() ? this : OptionalClass._empty());
            if (callback) callback();
        }, this.value);
    }

    /** as in java: empty if mapper returns null */
    _mj$map$Optional$Function(t: Thread, callback: CallbackFunction, mapper: any) {
        if (mapper == null) throw new NullPointerExceptionClass();
        if (this.value == null) {
            t.s.push(this);
            if (callback) callback();
            return;
        }
        mapper._mj$apply$F$E(t, () => {
            t.s.push(OptionalClass.create(t.s.pop()));
            if (callback) callback();
        }, this.value);
    }

    _mj$flatMap$Optional$Function(t: Thread, callback: CallbackFunction, mapper: any) {
        if (mapper == null) throw new NullPointerExceptionClass();
        if (this.value == null) {
            t.s.push(this);
            if (callback) callback();
            return;
        }
        mapper._mj$apply$F$E(t, () => {
            let result = t.s.pop();
            if (result == null) throw new NullPointerExceptionClass();
            t.s.push(result);
            if (callback) callback();
        }, this.value);
    }

    _mj$or$Optional$Supplier(t: Thread, callback: CallbackFunction, supplier: any) {
        if (supplier == null) throw new NullPointerExceptionClass();
        if (this.value != null) {
            t.s.push(this);
            if (callback) callback();
            return;
        }
        supplier._mj$get$T$(t, () => {
            let result = t.s.pop();
            if (result == null) throw new NullPointerExceptionClass();
            t.s.push(result);
            if (callback) callback();
        });
    }

    _stream(): SystemStreamClass {
        return new SystemStreamClass(this.value == null ? [] : [this.value]);
    }

    _orElse(other: ObjectClassOrNull): ObjectClassOrNull {
        return this.value != null ? this.value : other;
    }

    _mj$orElseGet$T$Supplier(t: Thread, callback: CallbackFunction, supplier: any) {
        if (this.value != null) {
            t.s.push(this.value);
            if (callback) callback();
            return;
        }
        if (supplier == null) throw new NullPointerExceptionClass();
        supplier._mj$get$T$(t, callback);
    }

    _mj$orElseThrow$T$Supplier(t: Thread, callback: CallbackFunction, exceptionSupplier: any) {
        if (this.value != null) {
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

    _mj$equals$boolean$Object(t: Thread, callback: CallbackFunction, o: ObjectClassOrNull) {
        if (!(o instanceof OptionalClass)) {
            t.s.push(false);
            if (callback) callback();
            return;
        }
        javaEquals(t, this.value, o.value, (equal) => {
            t.s.push(equal);
            if (callback) callback();
        });
    }

    _mj$hashCode$int$(t: Thread, callback: CallbackFunction) {
        if (this.value == null) {
            t.s.push(0);
            if (callback) callback();
            return;
        }
        this.value._mj$hashCode$int$(t, callback);
    }

    /** as in java: Optional[value] or Optional.empty */
    _mj$toString$String$(t: Thread, callback: CallbackFunction) {
        if (this.value == null) {
            t.s.push(new StringClass("Optional.empty"));
            if (callback) callback();
            return;
        }
        javaToString(t, this.value, (s) => {
            t.s.push(new StringClass("Optional[" + s + "]"));
            if (callback) callback();
        });
    }

}
