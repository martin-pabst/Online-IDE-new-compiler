import { Thread } from "../../../../common/interpreter/Thread.ts";
import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { LibraryDeclarations, LibraryMethodDeclaration } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { asyncLoop, asyncSort, compareWith, elementsToString, javaEquals } from "../AsyncTools.ts";
import { ArrayIndexOutOfBoundsExceptionClass } from "../javalang/ArrayIndexOutOfBoundsExceptionClass.ts";
import { IllegalArgumentExceptionClass } from "../javalang/IllegalArgumentException.ts";
import { NegativeArraySizeExceptionClass } from "../javalang/NegativeArraySizeExceptionClass.ts";
import { NullPointerExceptionClass } from "../javalang/NullPointerExceptionClass.ts";
import { ObjectClass, StringClass } from "../javalang/ObjectClassStringClass";
import { doubleToString, floatToString } from "../primitiveTypes/JavaNumberToString.ts";
import { NumberClass } from "../primitiveTypes/wrappers/NumberClass.ts";
import { ArrayListClass } from "./ArrayListClass";
import { ComparatorInterface } from "./ComparatorInterface.ts";
import { DoubleStreamClass, IntStreamClass, LongStreamClass } from "./stream/PrimitiveStreamClass.ts";
import { SystemStreamClass } from "./stream/SystemStreamClass.ts";
import { ArraySource } from "./stream/StreamPipeline.ts";

const allPrimitiveTypes = ["boolean", "char", "byte", "short", "int", "long", "float", "double"];
const integralTypes = ["byte", "short", "int", "long"];

function method(signature: string, f: Function, comment: () => string, java: boolean = false): LibraryMethodDeclaration {
    return java ? { type: "method", signature, java: f, comment } : { type: "method", signature, native: f, comment };
}

/**
 * java.util.Arrays. Methods for arrays of primitive types are declared for each type; they share the implementations
 * (named static methods, see LibraryDeclarationParser: the wrapper for the java calling convention calls them by name).
 */
export class ArraysClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Arrays extends Object", comment: JRC.ArraysClassComment },
        { type: "method", signature: "private Arrays()", native: ArraysClass.prototype._constructor },
        method("public static <T> List<T> asList(T... a)", ArraysClass._asList, JRC.ArraysClassAsListComment),
        method("public static <T> List<T> asList(T[] a)", ArraysClass._asList, JRC.ArraysClassAsListComment),

        // toString
        method("public static String toString(double[] a)", ArraysClass._toStringDouble, JRC.arraysToStringComment),
        method("public static String toString(float[] a)", ArraysClass._toStringFloat, JRC.arraysToStringComment),
        ...["boolean", "char", "byte", "short", "int", "long"].map(type =>
            method(`public static String toString(${type}[] a)`, ArraysClass._toStringPrimitive, JRC.arraysToStringComment)),
        method("public static String toString(Object[] a)", ArraysClass._toStringObjects, JRC.arraysToStringComment, true),
        method("public static String deepToString(Object[] a)", ArraysClass._toStringObjects, JRC.arraysDeepToStringComment, true),

        // sort
        ...[...integralTypes, "char"].flatMap(type => [
            method(`public static void sort(${type}[] a)`, ArraysClass._sortPrimitive, JRC.arraysSortComment),
            method(`public static void sort(${type}[] a, int fromIndex, int toIndex)`, ArraysClass._sortPrimitive, JRC.arraysSortRangeComment),
        ]),
        ...["float", "double"].flatMap(type => [
            method(`public static void sort(${type}[] a)`, ArraysClass._sortFloatingPoint, JRC.arraysSortComment),
            method(`public static void sort(${type}[] a, int fromIndex, int toIndex)`, ArraysClass._sortFloatingPoint, JRC.arraysSortRangeComment),
        ]),
        method("public static void sort(Object[] a)", ArraysClass._sortObjects, JRC.arraysSortObjectsComment, true),
        method("public static void sort(Object[] a, int fromIndex, int toIndex)", ArraysClass._sortObjectsRange, JRC.arraysSortObjectsComment, true),
        method("public static <T> void sort(T[] a, Comparator<? super T> c)", ArraysClass._sortWithComparator, JRC.arraysSortWithComparatorComment, true),
        method("public static <T> void sort(T[] a, int fromIndex, int toIndex, Comparator<? super T> c)", ArraysClass._sortRangeWithComparator, JRC.arraysSortWithComparatorComment, true),

        // fill
        ...allPrimitiveTypes.flatMap(type => [
            method(`public static void fill(${type}[] a, ${type} val)`, ArraysClass._fill, JRC.arraysFillComment),
            method(`public static void fill(${type}[] a, int fromIndex, int toIndex, ${type} val)`, ArraysClass._fillRange, JRC.arraysFillComment),
        ]),
        method("public static void fill(Object[] a, Object val)", ArraysClass._fill, JRC.arraysFillComment),
        method("public static void fill(Object[] a, int fromIndex, int toIndex, Object val)", ArraysClass._fillRange, JRC.arraysFillComment),

        // equals
        ...["boolean", "char", "byte", "short", "int", "long"].map(type =>
            method(`public static boolean equals(${type}[] a, ${type}[] a2)`, ArraysClass._equalsPrimitive, JRC.arraysEqualsComment)),
        ...["float", "double"].map(type =>
            method(`public static boolean equals(${type}[] a, ${type}[] a2)`, ArraysClass._equalsFloatingPoint, JRC.arraysEqualsComment)),
        method("public static boolean equals(Object[] a, Object[] a2)", ArraysClass._equalsObjects, JRC.arraysEqualsComment, true),

        // copyOf, copyOfRange
        ...allPrimitiveTypes.flatMap(type => [
            method(`public static ${type}[] copyOf(${type}[] original, int newLength)`, ArraysClass.copyFunction(type, false), JRC.arraysCopyOfComment),
            method(`public static ${type}[] copyOfRange(${type}[] original, int from, int to)`, ArraysClass.copyFunction(type, true), JRC.arraysCopyOfRangeComment),
        ]),
        method("public static <T> T[] copyOf(T[] original, int newLength)", ArraysClass._copyOfObject, JRC.arraysCopyOfComment),
        method("public static <T> T[] copyOfRange(T[] original, int from, int to)", ArraysClass._copyOfRangeObject, JRC.arraysCopyOfRangeComment),

        // binarySearch
        ...[...integralTypes, "char", "float", "double"].map(type =>
            method(`public static int binarySearch(${type}[] a, ${type} key)`, ArraysClass._binarySearch, JRC.arraysBinarySearchComment)),

        // stream
        method("public static IntStream stream(int[] array)", ArraysClass._streamInt, JRC.arraysStreamComment),
        method("public static IntStream stream(int[] array, int startInclusive, int endExclusive)", ArraysClass._streamInt, JRC.arraysStreamRangeComment),
        method("public static LongStream stream(long[] array)", ArraysClass._streamLong, JRC.arraysStreamComment),
        method("public static LongStream stream(long[] array, int startInclusive, int endExclusive)", ArraysClass._streamLong, JRC.arraysStreamRangeComment),
        method("public static DoubleStream stream(double[] array)", ArraysClass._streamDouble, JRC.arraysStreamComment),
        method("public static DoubleStream stream(double[] array, int startInclusive, int endExclusive)", ArraysClass._streamDouble, JRC.arraysStreamRangeComment),
        method("public static <T> Stream<T> stream(T[] array)", ArraysClass._streamObjects, JRC.arraysStreamComment),
        method("public static <T> Stream<T> stream(T[] array, int startInclusive, int endExclusive)", ArraysClass._streamObjects, JRC.arraysStreamRangeComment),
    ];

    static type: NonPrimitiveType;

    /** implementation of copyOf/copyOfRange for arrays of the given primitive type */
    static copyFunction(type: string, range: boolean): Function {
        switch (type) {
            case "boolean": return range ? ArraysClass._copyOfRangeBoolean : ArraysClass._copyOfBoolean;
            case "char": return range ? ArraysClass._copyOfRangeChar : ArraysClass._copyOfChar;
            default: return range ? ArraysClass._copyOfRangeNumber : ArraysClass._copyOfNumber;
        }
    }

    _constructor() {
        return this;
    }

    static _asList(a: any[]): any {
        return new ArrayListClass(a);
    }

    static checkNotNull(...arrays: any[]) {
        for (let a of arrays) if (a == null) throw new NullPointerExceptionClass();
    }

    /** as in java: IllegalArgumentException if fromIndex > toIndex, ArrayIndexOutOfBoundsException if out of bounds */
    static checkRange(length: number, fromIndex: number, toIndex: number) {
        if (fromIndex > toIndex) throw new IllegalArgumentExceptionClass(`fromIndex(${fromIndex}) > toIndex(${toIndex})`);
        if (fromIndex < 0) throw new ArrayIndexOutOfBoundsExceptionClass(`Array index out of range: ${fromIndex}`);
        if (toIndex > length) throw new ArrayIndexOutOfBoundsExceptionClass(`Array index out of range: ${toIndex}`);
    }

    // ------------------------------- toString -----------------------------------------

    static primitiveArrayToString(a: any[] | null, toString: (e: any) => string): StringClass {
        if (a == null) return new StringClass("null");
        return new StringClass("[" + a.map(toString).join(", ") + "]");
    }

    static _toStringDouble(a: number[]): StringClass {
        return ArraysClass.primitiveArrayToString(a, doubleToString);
    }

    static _toStringFloat(a: number[]): StringClass {
        return ArraysClass.primitiveArrayToString(a, floatToString);
    }

    static _toStringPrimitive(a: any[]): StringClass {
        return ArraysClass.primitiveArrayToString(a, e => "" + e);
    }

    /** toString(Object[]), deepToString(Object[]): elements by their toString methods, arrays recursively */
    static _toStringObjects(t: Thread, a: any[]) {
        if (a == null) {
            t.s.push(new StringClass("null"));
            return;
        }
        elementsToString(t, Array.from(a), (s) => t.s.push(new StringClass(s)));
    }

    // ------------------------------- sort ---------------------------------------------

    static sortRange(a: any[], fromIndex: number | undefined, toIndex: number | undefined, compare: (x: any, y: any) => number) {
        ArraysClass.checkNotNull(a);
        if (fromIndex === undefined) {
            a.sort(compare);
            return;
        }
        ArraysClass.checkRange(a.length, fromIndex, toIndex!);
        let part = a.slice(fromIndex, toIndex).sort(compare);
        for (let i = 0; i < part.length; i++) a[fromIndex + i] = part[i];
    }

    /** integral types and char (chars are javascript strings of length 1) */
    static _sortPrimitive(a: any[], fromIndex?: number, toIndex?: number) {
        ArraysClass.sortRange(a, fromIndex, toIndex, (x, y) => x < y ? -1 : (x > y ? 1 : 0));
    }

    /** as in java: -0.0 before 0.0, NaN at the end */
    static _sortFloatingPoint(a: number[], fromIndex?: number, toIndex?: number) {
        ArraysClass.sortRange(a, fromIndex, toIndex, NumberClass.compareFloatingPoint);
    }

    /**
     * Sorts a[fromIndex..toIndex - 1] with comparator (null: natural ordering). The sort is stable, as in java.
     * a may be a view of a String array (array covariance), so elements are read and written one by one.
     */
    static sortObjects(t: Thread, a: any[], fromIndex: number, toIndex: number, comparator: ComparatorInterface | null) {
        ArraysClass.checkNotNull(a);
        ArraysClass.checkRange(a.length, fromIndex, toIndex);
        let part: any[] = [];
        for (let i = fromIndex; i < toIndex; i++) part.push(a[i]);
        asyncSort(t, part, (x, y, callback) => compareWith(t, comparator, x, y, callback), () => {
            for (let i = 0; i < part.length; i++) a[fromIndex + i] = part[i];
        });
    }

    static _sortObjects(t: Thread, a: any[]) {
        ArraysClass.checkNotNull(a);
        ArraysClass.sortObjects(t, a, 0, a.length, null);
    }

    static _sortObjectsRange(t: Thread, a: any[], fromIndex: number, toIndex: number) {
        ArraysClass.sortObjects(t, a, fromIndex, toIndex, null);
    }

    static _sortWithComparator(t: Thread, a: any[], comparator: ComparatorInterface) {
        ArraysClass.checkNotNull(a);
        ArraysClass.sortObjects(t, a, 0, a.length, comparator);
    }

    static _sortRangeWithComparator(t: Thread, a: any[], fromIndex: number, toIndex: number, comparator: ComparatorInterface) {
        ArraysClass.sortObjects(t, a, fromIndex, toIndex, comparator);
    }

    // ------------------------------- fill ---------------------------------------------

    static _fill(a: any[], value: any) {
        ArraysClass.checkNotNull(a);
        for (let i = 0; i < a.length; i++) a[i] = value;
    }

    static _fillRange(a: any[], fromIndex: number, toIndex: number, value: any) {
        ArraysClass.checkNotNull(a);
        ArraysClass.checkRange(a.length, fromIndex, toIndex);
        for (let i = fromIndex; i < toIndex; i++) a[i] = value;
    }

    // ------------------------------- equals -------------------------------------------

    static _equalsPrimitive(a: any[], b: any[]): boolean {
        if (a == null || b == null) return a == b;
        return a.length == b.length && a.every((e, i) => e === b[i]);
    }

    /** as Double.equals: NaN equals NaN, 0.0 doesn't equal -0.0 */
    static _equalsFloatingPoint(a: number[], b: number[]): boolean {
        if (a == null || b == null) return a == b;
        return a.length == b.length && a.every((e, i) => Object.is(e, b[i]));
    }

    static _equalsObjects(t: Thread, a: any[], b: any[]) {
        if (a == null || b == null || a.length != b.length) {
            t.s.push(a == b);
            return;
        }
        let result = true;
        asyncLoop(a.length, (i, next) => {
            javaEquals(t, a[i], b[i], (equal) => {
                if (!equal) result = false;
                next(!equal);
            });
        }, () => t.s.push(result));
    }

    // ------------------------------- copyOf -------------------------------------------

    static copyOf(original: any[], newLength: number, defaultValue: any): any[] {
        ArraysClass.checkNotNull(original);
        if (newLength < 0) throw new NegativeArraySizeExceptionClass("" + newLength);
        let copy = Array.from(original).slice(0, newLength);
        while (copy.length < newLength) copy.push(defaultValue);
        return copy;
    }

    static copyOfRange(original: any[], from: number, to: number, defaultValue: any): any[] {
        ArraysClass.checkNotNull(original);
        if (from > to) throw new IllegalArgumentExceptionClass(from + " > " + to);
        if (from < 0 || from > original.length) throw new ArrayIndexOutOfBoundsExceptionClass(`Array index out of range: ${from}`);
        let copy = Array.from(original).slice(from, to);
        while (copy.length < to - from) copy.push(defaultValue);
        return copy;
    }

    static _copyOfNumber(original: any[], newLength: number) { return ArraysClass.copyOf(original, newLength, 0); }
    static _copyOfBoolean(original: any[], newLength: number) { return ArraysClass.copyOf(original, newLength, false); }
    static _copyOfChar(original: any[], newLength: number) { return ArraysClass.copyOf(original, newLength, "\u0000"); }
    static _copyOfObject(original: any[], newLength: number) { return ArraysClass.copyOf(original, newLength, null); }
    static _copyOfRangeNumber(original: any[], from: number, to: number) { return ArraysClass.copyOfRange(original, from, to, 0); }
    static _copyOfRangeBoolean(original: any[], from: number, to: number) { return ArraysClass.copyOfRange(original, from, to, false); }
    static _copyOfRangeChar(original: any[], from: number, to: number) { return ArraysClass.copyOfRange(original, from, to, "\u0000"); }
    static _copyOfRangeObject(original: any[], from: number, to: number) { return ArraysClass.copyOfRange(original, from, to, null); }

    // ------------------------------- binarySearch -------------------------------------

    /** as in java: index of key, or -(insertion point) - 1 if a doesn't contain key */
    static _binarySearch(a: any[], key: any): number {
        ArraysClass.checkNotNull(a);
        let low = 0;
        let high = a.length - 1;
        while (low <= high) {
            let mid = (low + high) >>> 1;
            if (a[mid] < key) low = mid + 1;
            else if (a[mid] > key) high = mid - 1;
            else return mid;
        }
        return -(low + 1);
    }

    // ------------------------------- stream -------------------------------------------

    /**
     * Elements of the array (from startInclusive to endExclusive). As in java, the stream reads them when it is used,
     * so changes of the array before the terminal operation are visible.
     */
    static streamElements(a: any[], startInclusive?: number, endExclusive?: number): () => any[] {
        ArraysClass.checkNotNull(a);
        let from = startInclusive ?? 0;
        let to = endExclusive ?? a.length;
        ArraysClass.checkRange(a.length, from, to);
        // Array.from reads the elements of a view of a String array as String objects
        return () => Array.from(a).slice(from, to);
    }

    static _streamInt(a: number[], startInclusive?: number, endExclusive?: number): IntStreamClass {
        return new IntStreamClass(new ArraySource(ArraysClass.streamElements(a, startInclusive, endExclusive)));
    }

    static _streamLong(a: number[], startInclusive?: number, endExclusive?: number): LongStreamClass {
        return new LongStreamClass(new ArraySource(ArraysClass.streamElements(a, startInclusive, endExclusive)));
    }

    static _streamDouble(a: number[], startInclusive?: number, endExclusive?: number): DoubleStreamClass {
        return new DoubleStreamClass(new ArraySource(ArraysClass.streamElements(a, startInclusive, endExclusive)));
    }

    static _streamObjects(a: any[], startInclusive?: number, endExclusive?: number): SystemStreamClass {
        return new SystemStreamClass(ArraysClass.streamElements(a, startInclusive, endExclusive));
    }
}

