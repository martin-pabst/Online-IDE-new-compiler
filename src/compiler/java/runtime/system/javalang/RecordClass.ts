import { ValueRenderer } from "../../../../common/debugger/ValueRenderer.ts";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import type { Thread } from "../../../../common/interpreter/Thread.ts";
import { JRC } from "../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import type { JavaArrayType } from "../../../types/JavaArrayType.ts";
import type { IJavaClass } from "../../../types/JavaClass.ts";
import type { JavaType } from "../../../types/JavaType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { asyncLoop, javaEquals, javaToString } from "../AsyncTools.ts";
import { doubleToString, floatToString } from "../primitiveTypes/JavaNumberToString.ts";
import { identityHashCode, ObjectClass, ObjectClassOrNull, StringClass } from "./ObjectClassStringClass.ts";
import { StringMethods } from "./StringMethods.ts";

/**
 * How a value of a record component is compared, hashed and converted to a string
 */
type ComponentKind = "double" | "float" | "long" | "boolean" | "char" | "string" | "integral" | "object";

type RecordComponentInfo = {
    identifier: string,
    internalName: string,
    /** kind of the component's value; for arrays: kind of the elements (of the innermost arrays) */
    kind: ComponentKind,
    isArray: boolean
}

function kindOf(type: JavaType): ComponentKind {
    if (!type.isPrimitive) return "object";
    switch (type.identifier) {
        case "double": case "float": case "long": case "boolean": case "char": case "string": return type.identifier;
        default: return "integral";     // int, short, byte
    }
}

const doubleView = new DataView(new ArrayBuffer(8));

/**
 * java.lang.Record, the base class of all records (JLS §8.10). equals, hashCode and toString work on the record's
 * components, which the type of the object describes (IJavaClass.getRecordComponents): no generated code per record.
 * Records which declare these methods override them as usual.
 */
export class RecordClass extends ObjectClass {

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "abstract class Record extends Object", comment: JRC.recordClassComment },
        { type: "method", signature: "protected Record()", native: RecordClass.prototype._constructor },
        { type: "method", signature: "public String toString()", java: RecordClass.prototype._mj$toString$String$, comment: JRC.recordToStringComment },
        { type: "method", signature: "public boolean equals(Object other)", java: RecordClass.prototype._mj$equals$boolean$Object, comment: JRC.recordEqualsComment },
        { type: "method", signature: "public int hashCode()", java: RecordClass.prototype._mj$hashCode$int$, comment: JRC.recordHashCodeComment },
    ];

    static type: NonPrimitiveType;

    /**
     * Components of the record class of this object, cached in its runtime class (which is built anew by each
     * compilation, so the cache never gets stale)
     */
    recordComponentInfos(): RecordComponentInfo[] {
        let runtimeClass: any = this.constructor;
        if (Object.prototype.hasOwnProperty.call(runtimeClass, "__recordComponentInfos")) return runtimeClass.__recordComponentInfos;

        let type = <IJavaClass>this.getType();
        let infos: RecordComponentInfo[] = (type?.getRecordComponents?.() ?? []).map(field => {
            let isArray = field.type.kind == "array";
            return {
                identifier: field.identifier,
                internalName: field.getInternalName(),
                kind: kindOf(isArray ? (<JavaArrayType>field.type).elementType : field.type),
                isArray: isArray
            }
        });
        runtimeClass.__recordComponentInfos = infos;
        return infos;
    }

    recordName(): string {
        return this.getType()?.identifier ?? "Record";
    }

    /**
     * e.g. Point[x=1, y=2.5]; components of reference type are converted by their toString method, arrays like
     * Arrays.toString does (in Java they look like [I@1b6d3586)
     */
    _mj$toString$String$(t: Thread, callback: CallbackFunction) {
        let components = this.recordComponentInfos();
        let parts: string[] = [];
        asyncLoop(components.length, (i, next) => {
            let component = components[i];
            RecordClass.valueToString(t, this[component.internalName], component.kind, component.isArray, s => {
                parts.push(component.identifier + "=" + s);
                next();
            });
        }, () => {
            t.s.push(new StringClass(this.recordName() + "[" + parts.join(", ") + "]"));
            if (callback) callback();
        });
    }

    private static valueToString(t: Thread, value: any, kind: ComponentKind, isArray: boolean, callback: (s: string) => void) {
        if (value == null) { callback("null"); return; }
        if (Array.isArray(value)) {
            let parts: string[] = [];
            asyncLoop(value.length, (i, next) => {
                RecordClass.valueToString(t, value[i], kind, true, s => { parts.push(s); next(); });
            }, () => callback("[" + parts.join(", ") + "]"));
            return;
        }
        switch (kind) {
            case "double": callback(doubleToString(value)); return;
            case "float": callback(floatToString(value)); return;
            case "object": javaToString(t, value, callback); return;
            default: callback("" + value);
        }
    }

    /**
     * true if other is a record of the same class whose components are equal: primitive values by value (float and
     * double as Double.compare does: NaN equals NaN, 0.0 doesn't equal -0.0), arrays by identity, other references by
     * their equals method
     */
    _mj$equals$boolean$Object(t: Thread, callback: CallbackFunction, other: ObjectClassOrNull) {
        let done = (result: boolean) => {
            t.s.push(result);
            if (callback) callback();
        }

        if (other === this) { done(true); return; }
        if (other == null || other.constructor !== this.constructor) { done(false); return; }

        let components = this.recordComponentInfos();
        let result = true;
        asyncLoop(components.length, (i, next) => {
            let component = components[i];
            let a = this[component.internalName];
            let b = other[component.internalName];
            if (component.isArray || component.kind != "object") {
                let equal = !component.isArray && (component.kind == "double" || component.kind == "float") ? Object.is(a, b) : a === b;
                if (!equal) result = false;
                next(!equal);
                return;
            }
            javaEquals(t, a, b, equal => {
                if (!equal) result = false;
                next(!equal);
            });
        }, () => done(result));
    }

    /**
     * 31 * h + hash of the component, for each component (as the records of the JDK do). Hashes of primitive values
     * as their wrapper classes compute them, of strings as String.hashCode, of other references by their hashCode
     * method; arrays: identity hash code.
     */
    _mj$hashCode$int$(t: Thread, callback: CallbackFunction) {
        let components = this.recordComponentInfos();
        let h = 0;
        asyncLoop(components.length, (i, next) => {
            let component = components[i];
            let value = this[component.internalName];
            if (component.isArray || component.kind != "object" || value == null || typeof value != "object") {
                // javascript strings and numbers in a component of reference type: as String/Double would hash them
                let kind: ComponentKind = component.isArray ? "object" : component.kind != "object" ? component.kind
                    : typeof value == "string" ? "string" : typeof value == "number" ? "double" : "object";
                h = (Math.imul(31, h) + RecordClass.primitiveHashCode(value, kind)) | 0;
                next();
                return;
            }
            value._mj$hashCode$int$(t, () => {
                h = (Math.imul(31, h) + t.s.pop()) | 0;
                next();
            });
        }, () => {
            t.s.push(h);
            if (callback) callback();
        });
    }

    /**
     * Hash code of a value which needs no java code: primitive values, strings, null, arrays (identity)
     */
    private static primitiveHashCode(value: any, kind: ComponentKind): number {
        if (value == null) return 0;
        switch (kind) {
            case "integral": return value | 0;
            case "boolean": return value ? 1231 : 1237;
            case "char": return value.charCodeAt(0);
            case "string": return StringMethods.hashCode(value);
            case "long": {
                let v = BigInt(Math.trunc(value));
                return Number(BigInt.asIntN(32, v ^ (v >> 32n)));
            }
            case "double":
                doubleView.setFloat64(0, Number.isNaN(value) ? Number.NaN : value);
                return doubleView.getInt32(0) ^ doubleView.getInt32(4);
            case "float":
                doubleView.setFloat32(0, Number.isNaN(value) ? Number.NaN : value);
                return doubleView.getInt32(0);
            default: return identityHashCode(value);
        }
    }

    /**
     * Caption in the debugger, e.g. Point[x=1, y=2.5] (synchronous, no java code runs: nested records recursively,
     * other objects as the debugger renders them)
     */
    _debugOutput(maxLength: number = 200): string {
        let s = this.recordName() + "[";
        let components = this.recordComponentInfos();
        for (let i = 0; i < components.length && s.length < maxLength; i++) {
            let component = components[i];
            if (i > 0) s += ", ";
            s += component.identifier + "=" + RecordClass.debugValue(this[component.internalName], component, maxLength - s.length);
        }
        if (s.length > maxLength) s = s.substring(0, maxLength) + "...";
        return s + "]";
    }

    private static debugValue(value: any, component: RecordComponentInfo, maxLength: number): string {
        if (value == null) return "null";
        if (value instanceof RecordClass) return value._debugOutput(maxLength);
        if (!component.isArray) {
            switch (component.kind) {
                case "double": return doubleToString(value);
                case "float": return floatToString(value);
                case "string": return '"' + value + '"';
                case "char": return "'" + value + "'";
            }
        }
        return ValueRenderer.renderValue(value, maxLength);
    }

}
