import { InterpreterMessages } from "../../common/language/InterpreterMessages.ts";
import { ArrayStoreExceptionClass } from "./system/javalang/ArrayStoreException.ts";
import { ClassCastExceptionClass } from "./system/javalang/ClassCastExceptionClass.ts";
import { StringClass } from "./system/javalang/ObjectClassStringClass.ts";

/**
 * Array covariance for String arrays (Object[] objects = new String[2]; T[] with T = String in a generic method).
 *
 * The elements of String arrays are javascript strings, the elements of arrays of other reference types (Object[],
 * Comparable[], T[], ...) are objects, so Strings are String objects there (see BinopCastCodeGenerator.conversion).
 * A String array seen as array of a supertype is therefore a view of the same array (a Proxy): reading an element
 * gives a String object, writing a String object stores its value, writing an object of another class throws an
 * ArrayStoreException, as in java. There is one view per array and dimension, so objects == objects2 holds for two
 * views of the same array (but not objects == strings).
 */

const targetOfView = Symbol("targetOfStringArrayView");

/** views[dimension]: array -> view */
const views: WeakMap<any[], any[]>[] = [];

export function isStringArrayView(array: any): boolean {
    return array != null && array[targetOfView] !== undefined;
}

/**
 * The view of a String array (elements are javascript strings) as array of objects
 * @param dimension 2 for String[][]: elements of the view are views, too
 */
export function stringArrayView(array: any[] | null, dimension: number): any[] | null {
    if (array == null || array[targetOfView]) return array;

    let cache = views[dimension] ??= new WeakMap();
    let view = cache.get(array);
    if (view) return view;

    view = new Proxy(array, {
        get(target, key) {
            if (key === targetOfView) return target;
            let value = (<any>target)[key];
            if (typeof value == "string") return new StringClass(value);
            if (dimension > 1 && Array.isArray(value)) return stringArrayView(value, dimension - 1);
            return value;
        },
        set(target, key, value) {
            if (typeof key == "string" && /^\d+$/.test(key)) {
                value = toStoredValue(value, dimension);
            }
            (<any>target)[key] = value;
            return true;
        }
    });

    cache.set(array, view);
    return view;
}

/**
 * Value stored into a String array (of the given dimension) by its view
 */
function toStoredValue(value: any, dimension: number): any {
    if (value == null) return null;
    if (dimension == 1) {
        if (value instanceof StringClass) return value.value;
        if (typeof value == "string") return value;
    } else {
        let stringArray = stringArrayOf(value, dimension - 1, false);
        if (stringArray) return stringArray;
    }
    throw new ArrayStoreExceptionClass(typeof value?.getType == "function" ? value.getType().javaName : undefined);
}

/**
 * String array (elements are javascript strings) for a cast (String[]) objects: the array of a view, an array which
 * contains only javascript strings and null. undefined if array is no String array (ClassCastException).
 * @param convert true: an array of String objects is converted, too (copy with javascript strings)
 */
export function stringArrayOf(array: any, dimension: number, convert: boolean): any[] | null | undefined {
    if (array == null) return null;
    if (!Array.isArray(array)) return undefined;
    let target = (<any>array)[targetOfView];
    if (target) return target;

    if (array.every(e => e == null || (dimension == 1 ? typeof e == "string" : stringArrayOf(e, dimension - 1, false) === e))) return array;

    if (convert) {
        let converted = array.map(e => dimension == 1 ? (e instanceof StringClass ? e.value : e) : stringArrayOf(e, dimension - 1, true));
        if (converted.every(e => e === null || e !== undefined && (dimension > 1 || typeof e == "string"))) return converted;
    }

    return undefined;
}

/**
 * stringArrayOf, throws a ClassCastException if array is no String array
 */
export function castToStringArray(array: any, dimension: number): any[] | null {
    let stringArray = stringArrayOf(array, dimension, false);
    if (stringArray === undefined) {
        let typeName = Array.isArray(array) ? "Object" + "[]".repeat(dimension)
            : typeof array?.getType == "function" ? array.getType().javaName : "" + array;
        throw new ClassCastExceptionClass(InterpreterMessages.ClassCastException(typeName, "String" + "[]".repeat(dimension)));
    }
    return stringArray;
}
