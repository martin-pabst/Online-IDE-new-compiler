import type { Thread } from "../../../../common/interpreter/Thread.ts";
import { JRC } from "../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { asyncLoop, javaEquals, javaToString } from "../AsyncTools.ts";
import { NullPointerExceptionClass } from "./NullPointerExceptionClass.ts";
import { ObjectClass, StringClass } from "./ObjectClassStringClass.ts";
import { StringMethods } from "./StringMethods.ts";

/**
 * java.util.Objects: null-safe helpers, e.g. for compact constructors of records (Objects.requireNonNull) and
 * hand-written equals/hashCode methods (Objects.equals, Objects.hash)
 */
export class ObjectsClass extends ObjectClass {

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "final class Objects extends Object", comment: JRC.objectsClassComment },
        { type: "method", signature: "public static boolean equals(Object a, Object b)", java: ObjectsClass._mj$equals$boolean$Object$Object, comment: JRC.objectsEqualsComment },
        { type: "method", signature: "public static int hash(Object... values)", java: ObjectsClass._mj$hash$int$Object_I, comment: JRC.objectsHashComment },
        { type: "method", signature: "public static int hashCode(Object o)", java: ObjectsClass._mj$hashCode$int$Object, comment: JRC.objectsHashCodeComment },
        { type: "method", signature: "public static String toString(Object o)", java: ObjectsClass._mj$toString$String$Object, comment: JRC.objectsToStringComment },
        { type: "method", signature: "public static String toString(Object o, String nullDefault)", java: ObjectsClass._mj$toString$String$Object$String, comment: JRC.objectsToStringWithDefaultComment },
        { type: "method", signature: "public static <T> T requireNonNull(T obj)", native: ObjectsClass.requireNonNull, comment: JRC.objectsRequireNonNullComment },
        { type: "method", signature: "public static <T> T requireNonNull(T obj, String message)", native: ObjectsClass.requireNonNullWithMessage, comment: JRC.objectsRequireNonNullWithMessageComment },
        { type: "method", signature: "public static <T> T requireNonNullElse(T obj, T defaultObj)", native: ObjectsClass.requireNonNullElse, comment: JRC.objectsRequireNonNullElseComment },
        { type: "method", signature: "public static boolean isNull(Object obj)", native: ObjectsClass.isNull, comment: JRC.objectsIsNullComment },
        { type: "method", signature: "public static boolean nonNull(Object obj)", native: ObjectsClass.nonNull, comment: JRC.objectsNonNullComment },
    ];

    static type: NonPrimitiveType;

    static _mj$equals$boolean$Object$Object(t: Thread, a: any, b: any) {
        if (a === b) { t.s.push(true); return; }
        javaEquals(t, a, b, equal => t.s.push(equal));
    }

    /** as Arrays.hashCode(values): 31 * h + hash of each value, starting with 1 */
    static _mj$hash$int$Object_I(t: Thread, values: any[] | null) {
        if (values == null) { t.s.push(0); return; }
        let h = 1;
        asyncLoop(values.length, (i, next) => {
            ObjectsClass.hashCodeOf(t, values[i], hash => {
                h = (Math.imul(31, h) + hash) | 0;
                next();
            });
        }, () => t.s.push(h));
    }

    static _mj$hashCode$int$Object(t: Thread, o: any) {
        ObjectsClass.hashCodeOf(t, o, hash => t.s.push(hash));
    }

    /** hash code of o (0 for null), javascript strings and numbers as String and Integer would compute it */
    private static hashCodeOf(t: Thread, o: any, callback: (hash: number) => void) {
        if (o == null) { callback(0); return; }
        if (typeof o == "string") { callback(StringMethods.hashCode(o)); return; }
        if (typeof o != "object") { callback(typeof o == "boolean" ? (o ? 1231 : 1237) : o | 0); return; }
        o._mj$hashCode$int$(t, () => callback(t.s.pop()));
    }

    static _mj$toString$String$Object(t: Thread, o: any) {
        javaToString(t, o, s => t.s.push(new StringClass(s)));
    }

    static _mj$toString$String$Object$String(t: Thread, o: any, nullDefault: StringClass | null) {
        if (o == null) { t.s.push(nullDefault); return; }
        javaToString(t, o, s => t.s.push(new StringClass(s)));
    }

    static requireNonNull(obj: any): any {
        if (obj == null) throw new NullPointerExceptionClass();
        return obj;
    }

    static requireNonNullWithMessage(obj: any, message: StringClass | null): any {
        if (obj == null) throw new NullPointerExceptionClass(message?.value);
        return obj;
    }

    static requireNonNullElse(obj: any, defaultObj: any): any {
        if (obj != null) return obj;
        if (defaultObj == null) throw new NullPointerExceptionClass("defaultObj");
        return defaultObj;
    }

    static isNull(obj: any): boolean {
        return obj == null;
    }

    static nonNull(obj: any): boolean {
        return obj != null;
    }

}
