import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { ValueRenderer } from "../../../../common/debugger/ValueRenderer.ts";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import type { Thread } from "../../../../common/interpreter/Thread";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { JCM } from "../../../language/JavaCompilerMessages.ts";
import { IPrimitiveTypeWrapper } from "../primitiveTypes/wrappers/IPrimitiveTypeWrapper.ts";
import type { ClassClass } from "../ClassClass.ts";
import { JavaTypeWithInstanceInitializer } from "../../../types/JavaTypeWithInstanceInitializer.ts";
import { compareTo, compareToIgnoreCase } from "../../../../../tools/StringTools.ts";
import { doubleToString, floatToString } from "../primitiveTypes/JavaNumberToString.ts";
import { Monitor } from "./Monitor.ts";
import { SystemClassKeys } from "../../../types/RuntimeNames.ts";
import type { StringMethods } from "./StringMethods.ts";

/** StringMethods in generated code, see StringClass.methods */
const stringMethods = `__t.classes["${SystemClassKeys.String}"].methods`;

export type ObjectClassOrNull = ObjectClass | null;

let identityHashState = 0x2545F491;

/**
 * Identity hash code of an object: a positive int, stored in the object when it is asked for the first time. The
 * sequence is a linear congruential generator modulo 2^31 with full period, so no two objects get the same value
 * (before 2^31 objects have been asked), but the values look like java's.
 */
export function identityHashCode(o: any): number {
    return o.__identityHash ??= (identityHashState = (Math.imul(identityHashState, 1103515245) + 12345) & 0x7fffffff);
}

export class ObjectClass {

    // declare _mj$toString$String$: (t: Thread, callback: CallbackFunction) => void;

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Object" },
        { type: "method", signature: "public Object()", native: ObjectClass.prototype._constructor },
        { type: "method", signature: "public String toString()", java: ObjectClass.prototype._mj$toString$String$, comment: JRC.objectToStringComment },
        { type: "method", signature: "public boolean equals(Object otherObject)", java: ObjectClass.prototype._mj$equals$boolean$Object, comment: JRC.objectEqualsComment },
        { type: "method", signature: "public int hashCode()", java: ObjectClass.prototype._mj$hashCode$int$, comment: JRC.hashCodeComment },
        { type: "method", signature: "public final void wait()", java: ObjectClass.prototype._mj$wait$void$, comment: JRC.objectWaitComment },
        { type: "method", signature: "public final void wait(long milliseconds)", java: ObjectClass.prototype._mj$wait$void$, comment: JRC.objectWaitWithTimeoutComment },
        { type: "method", signature: "public final void notify()", java: ObjectClass.prototype._mj$notify$void$, comment: JRC.objectNotifyComment },
        { type: "method", signature: "public final void notifyAll()", java: ObjectClass.prototype._mj$notifyAll$void$, comment: JRC.objectNotifyAllComment },
        { type: "method", signature: "public final Class<?> getClass()", native: ObjectClass.prototype._getClass, comment: JRC.objectGetClassComment },
    ]

    // declare __programs: Program[]; // only for compatibility with java classes; not used in library classes

    static type: NonPrimitiveType;

    /**
     * Lock of this object, see Monitor.of. (Only declared: fields which each object has cost memory and time, and most
     * objects never need a lock.)
     */
    declare __monitor?: Monitor;

    /** identity hash code, assigned by the first call of Object.hashCode(), see identityHashCode */
    declare __identityHash?: number;

    /**
     * Default hashCode() of java: the identity hash code. HashMap and HashSet don't call it for classes which don't
     * override it (they use the object itself as key), so it costs nothing there.
     */
    _mj$hashCode$int$(t: Thread, callback: CallbackFunction) {
        t.s.push(identityHashCode(this));
        if (callback) callback();
    }

    /**
     * In almost all cases all you need is synchronized methods, nothing else.
     */
    _mj$wait$void$(t: Thread, callback: CallbackFunction, milliseconds: number = 0) {
        this.#getOwnMonitor(t, JCM.threadWantsToWaitAndHasNoLockOnObject).wait(t, milliseconds);
        if (callback) callback();
    }

    _mj$notify$void$(t: Thread, callback: CallbackFunction) {
        this.#getOwnMonitor(t, JCM.threadWantsToNotifyAndHasNoLockOnObject).notify();
        if (callback) callback();
    }

    _mj$notifyAll$void$(t: Thread, callback: CallbackFunction) {
        this.#getOwnMonitor(t, JCM.threadWantsToNotifyAndHasNoLockOnObject).notifyAll();
        if (callback) callback();
    }

    #getOwnMonitor(t: Thread, errorMessage: () => string): Monitor {
        const monitor = Monitor.of(this);
        if (!monitor.isOwnedBy(t)) throw new t.classes[SystemClassKeys.IllegalMonitorStateException](errorMessage());
        return monitor;
    }

    _constructor() {
        return this;
    }

    getType(): JavaTypeWithInstanceInitializer {
        //@ts-ignore
        return this.constructor.type;
    }

    _getClass(): ClassClass {
        return this.getType().getClassObject();
    }

    /**
     * Name of the class as Class.getName() returns it, e.g. java.lang.ArithmeticException
     */
    getClassName(): string {
        let type: any = this.getType();
        return type?.getBinaryName ? type.getBinaryName() : type?.identifier;
    }


    _mj$toString$String$(t: Thread, callback: CallbackFunction) {
        t.s.push(new StringClass(ValueRenderer.renderValue(this, 200)));
        if (callback) callback();
        return;
    }

    _mj$equals$boolean$Object(t: Thread, callback: CallbackFunction, otherObject: ObjectClassOrNull) {
        t.s.push(this == otherObject);
        if (callback) callback();
        return;
    }

    __internalHashCode(): any {
        return this;
    }

}

export class StringClass extends ObjectClass implements IPrimitiveTypeWrapper {

    static isPrimitiveTypeWrapper: boolean = true;

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "final class String extends Object implements Comparable<String>", comment: JRC.stringClassComment },
        { type: "method", signature: "public String()", native: StringClass.prototype._emptyConstructor, comment: JRC.stringConstructorComment },
        { type: "method", signature: "public String(string original)", native: StringClass.prototype._constructor2, comment: JRC.stringConstructorComment2 },
        { type: "method", signature: "public String(char[] value)", native: StringClass.prototype._constructor3, comment: JRC.stringConstructorComment3 },
        { type: "method", signature: "public final String toString()", native: StringClass.prototype._nToString, template: "§1", comment: JRC.objectToStringComment },

        { type: "method", signature: "public final int length()", native: StringClass.prototype._nLength, template: "§1.value.length", comment: JRC.stringLengthComment },
        { type: "method", signature: "public final int indexOf(string str)", native: StringClass.prototype._nIndexOf1, template: "§1.value.indexOf(§2)", comment: JRC.stringIndexOfComment1 },
        { type: "method", signature: "public final int indexOf(string str, int fromIndex)", native: StringClass.prototype._nIndexOf2, template: "§1.value.indexOf(§2, §3)", comment: JRC.stringIndexOfComment2 },
        { type: "method", signature: "public final int indexOf(char c)", native: StringClass.prototype._nIndexOf1, template: "§1.value.indexOf(§2)", comment: JRC.stringIndexOfComment3 },
        { type: "method", signature: "public final int indexOf(char c, int fromIndex)", native: StringClass.prototype._nIndexOf2, template: "§1.value.indexOf(§2, §3)", comment: JRC.stringIndexOfComment4 },
        { type: "method", signature: "public final char charAt(int index)", native: StringClass.prototype._nCharAt, template: `(§1.value.charAt(§2) || __t.IOBE("String charAt: ${JCM.charIndexOutOfBounds()}."))`, comment: JRC.stringCharAtComment },
        { type: "method", signature: "public final int compareTo(String otherString)", java: StringClass.prototype._mj$compareTo$int$T, comment: JRC.comparableCompareToComment },
        { type: "method", signature: "public final int compareToIgnoreCase(String otherString)", java: StringClass.prototype._mj$compareToIgnoreCase$int$T, comment: JRC.compareToIgnoreCaseComment },
        { type: "method", signature: "public final string concat(string otherString)", native: StringClass.prototype._nConcat, template: `${stringMethods}.concat(§1.value, §2)`, comment: JRC.stringConcatComment },
        { type: "method", signature: "public final boolean contains(string otherString)", native: StringClass.prototype._nContains, template: `${stringMethods}.contains(§1.value, §2)`, comment: JRC.stringContainsComment },
        { type: "method", signature: "public final boolean endsWith(string otherString)", native: StringClass.prototype._nEndsWith, template: "§1.value.endsWith(§2)", comment: JRC.stringEndsWithComment },
        { type: "method", signature: "public final boolean startsWith(string otherString)", native: StringClass.prototype._nStartsWith, template: "§1.value.startsWith(§2)", comment: JRC.stringStartsWithComment },
        { type: "method", signature: "public boolean equals(Object otherObject)", java: StringClass.prototype._mj$equals$boolean$Object, comment: JRC.objectEqualsComment },
        { type: "method", signature: "public boolean equals(String otherObject)", java: StringClass.prototype._mj$equals$boolean$Object, comment: JRC.objectEqualsComment },
        { type: "method", signature: "public final boolean equalsIgnoreCase(string otherString)", native: StringClass.prototype._nEqualsIgnoreCase, template: `${stringMethods}.equalsIgnoreCase(§1.value, §2)`, comment: JRC.stringEqualsIgnoreCaseComment },
        { type: "method", signature: "public final boolean isEmpty()", native: StringClass.prototype._nIsEmpty, template: "(§1.value.length == 0)", comment: JRC.stringIsEmptyComment },
        { type: "method", signature: "public final int lastIndexOf(string str)", native: StringClass.prototype._nLastIndexOf1, template: "§1.value.lastIndexOf(§2)", comment: JRC.stringLastIndexOfComment1 },
        { type: "method", signature: "public final int lastIndexOf(string str, int fromIndex)", native: StringClass.prototype._nLastIndexOf2, template: "§1.value.lastIndexOf(§2, §3)", comment: JRC.stringLastIndexOfComment2 },
        { type: "method", signature: "public final int lastIndexOf(char c)", native: StringClass.prototype._nLastIndexOf1, template: "§1.value.lastIndexOf(§2)", comment: JRC.stringLastIndexOfComment3 },
        { type: "method", signature: "public final int lastIndexOf(char c, int fromIndex)", native: StringClass.prototype._nLastIndexOf2, template: "§1.value.lastIndexOf(§2, §3)", comment: JRC.stringLastIndexOfComment4 },
        { type: "method", signature: "public final string toLowerCase()", native: StringClass.prototype._nToLowerCase, template: "§1.value.toLocaleLowerCase()", comment: JRC.stringToLowerCaseComment },
        { type: "method", signature: "public final string toUpperCase()", native: StringClass.prototype._nToUpperCase, template: "§1.value.toLocaleUpperCase()", comment: JRC.stringToUpperCaseComment },
        { type: "method", signature: "public final string substring(int beginIndex)", native: StringClass.prototype._nSubstring1, template: `${stringMethods}.substring(§1.value, §2)`, comment: JRC.stringSubstringComment1 },
        { type: "method", signature: "public final string substring(int beginIndex, int endIndex)", native: StringClass.prototype._nSubstring2, template: `${stringMethods}.substring(§1.value, §2, §3)`, comment: JRC.stringSubstringComment2 },
        { type: "method", signature: "public final string trim()", native: StringClass.prototype._nTrim, template: "§1.value.trim()", comment: JRC.stringTrimComment },
        { type: "method", signature: "public final string strip()", native: StringClass.prototype._nStrip, template: `${stringMethods}.strip(§1.value)`, comment: JRC.stringStripComment },
        { type: "method", signature: "public final string stripLeading()", native: StringClass.prototype._nStripLeading, template: `${stringMethods}.stripLeading(§1.value)`, comment: JRC.stringStripLeadingComment },
        { type: "method", signature: "public final string stripTrailing()", native: StringClass.prototype._nStripTrailing, template: `${stringMethods}.stripTrailing(§1.value)`, comment: JRC.stringStripTrailingComment },
        { type: "method", signature: "public final boolean isBlank()", native: StringClass.prototype._nIsBlank, template: `${stringMethods}.isBlank(§1.value)`, comment: JRC.stringIsBlankComment },
        { type: "method", signature: "public final string repeat(int count)", native: StringClass.prototype._nRepeat, template: `${stringMethods}.repeat(§1.value, §2)`, comment: JRC.stringRepeatComment },
        { type: "method", signature: "public final IntStream chars()", native: StringClass.prototype._nChars, template: `${stringMethods}.chars(§1.value)`, comment: JRC.stringCharsComment },
        { type: "method", signature: "public final Stream<String> lines()", native: StringClass.prototype._nLines, template: `${stringMethods}.lines(§1.value)`, comment: JRC.stringLinesComment },
        { type: "method", signature: "public static string join(String delimiter, String... elements)", native: StringClass._join, comment: JRC.stringJoinComment },
        { type: "method", signature: "public static String join(String delimiter, Iterable<? extends String> elements)", java: StringClass._mj$join$String$String$Iterable, comment: JRC.stringJoinComment },
        { type: "method", signature: "public final string replace(string target, string replacement)", native: StringClass.prototype._nReplace, template: `${stringMethods}.replace(§1.value, §2, §3)`, comment: JRC.stringReplaceComment },
        { type: "method", signature: "public final string replaceAll(string regex, string replacement)", native: StringClass.prototype._nReplaceAll, template: `${stringMethods}.replaceAll(§1.value, §2, §3)`, comment: JRC.stringReplaceAllComment },
        { type: "method", signature: "public final boolean matches(string regex)", native: StringClass.prototype._nMatches, comment: JRC.stringMatchesComment },
        { type: "method", signature: "public final string replaceFirst(string regex, string replacement)", native: StringClass.prototype._nReplaceFirst, template: `${stringMethods}.replaceFirst(§1.value, §2, §3)`, comment: JRC.stringReplaceFirstComment },
        { type: "method", signature: "public final string[] split(string regex)", native: StringClass.prototype._nSplit, template: `${stringMethods}.split(§1.value, §2)`, comment: JRC.stringSplitComment },
        { type: "method", signature: "public final int hashCode()", native: StringClass.prototype._nHashCode, template: `${stringMethods}.hashCode(§1.value)`, comment: JRC.hashCodeComment },
        { type: "method", signature: "public final char[] toCharArray()", native: StringClass.prototype._nToCharArray, template: `${stringMethods}.toCharArray(§1.value)`, comment: JRC.stringToCharArrayComment },
        { type: "method", signature: `public static string valueOf(boolean b)`, native: StringClass.prototype._valueOf, template: `("" + §1)`, comment: JRC.stringValueOfComment },
        { type: "method", signature: `public static string valueOf(char c)`, native: StringClass.prototype._valueOf, template: `("" + §1)`, comment: JRC.stringValueOfComment },
        { type: "method", signature: `public static string valueOf(int i)`, native: StringClass.prototype._valueOf, template: `("" + §1)`, comment: JRC.stringValueOfComment },
        { type: "method", signature: `public static string valueOf(long l)`, native: StringClass.prototype._valueOf, template: `("" + §1)`, comment: JRC.stringValueOfComment },
        { type: "method", signature: `public static string valueOf(float f)`, native: StringClass.prototype._valueOfFloat, comment: JRC.stringValueOfComment },
        { type: "method", signature: `public static string valueOf(double d)`, native: StringClass.prototype._valueOfDouble, comment: JRC.stringValueOfComment },
        { type: "method", signature: `public static string valueOf(char[] data)`, native: StringClass.prototype._valueOfCharArray, comment: JRC.stringValueOfComment },
        { type: "method", signature: `public static String valueOf(Object o)`, java: StringClass.prototype._mj$valueOfObject$String$Object, comment: JRC.stringValueOfComment },
        { type: "method", signature: `public static String format(String format, Object... args)`, java: StringClass._mj$format$String$String$Object_I, comment: JRC.stringFormatComment },
        { type: "method", signature: `public final String formatted(Object... args)`, java: StringClass.prototype._mj$formatted$String$Object_I, comment: JRC.stringFormattedComment },
    ];

    /**
     * Implementation of String.format/formatted, injected by SystemModule (see StringFormatHelper).
     * A direct import of Formatter here would create an import cycle
     * ObjectClass -> Formatter -> exception classes -> ObjectClass.
     */
    static formatImplementation: (t: Thread, format: string, args: any[] | null | undefined, callback: (result: string) => void) => void;

    /**
     * Implementations of String methods, injected by SystemModule (they throw exceptions, so a direct import would
     * create an import cycle, see formatImplementation). Templates call them via __t.classes["java.lang.String"].methods.
     */
    static methods: typeof StringMethods;

    public value: string;

    static type: NonPrimitiveType;

    static null = new StringClass("null");

    constructor(value?: string) {
        super();
        this.value = value || "";
    }

    debugOutput(): string {
        return JSON.stringify(this.value);
    }

    __internalHashCode(): any {
        return this.value;
    }

    _emptyConstructor() {
        return this;
    }

    _constructor2(original: string) {
        this.value = original;
        return this;
    }

    _constructor3(original: string[]) {
        this.value = original.join("");
        return this;
    }

    _nStrip(): string { return StringClass.methods.strip(this.value); }
    _nStripLeading(): string { return StringClass.methods.stripLeading(this.value); }
    _nStripTrailing(): string { return StringClass.methods.stripTrailing(this.value); }
    _nIsBlank(): boolean { return StringClass.methods.isBlank(this.value); }
    _nRepeat(count: number): string { return StringClass.methods.repeat(this.value, count); }
    _nChars(): any { return StringClass.methods.chars(this.value); }
    _nLines(): any { return StringClass.methods.lines(this.value); }

    /** value of a String object or javascript string, "null" for null */
    static valueOrNull(s: StringClass | string | null): string {
        return s == null ? "null" : (typeof s == "string" ? s : s.value);
    }

    static _join(delimiter: StringClass | string | null, elements: (StringClass | string | null)[]): string {
        if (delimiter == null || elements == null) throw new (StringClass.methods.nullPointerException)();
        return Array.from(elements).map(e => StringClass.valueOrNull(e)).join(StringClass.valueOrNull(delimiter));
    }

    static _mj$join$String$String$Iterable(t: Thread, delimiter: StringClass | string | null, elements: any) {
        if (delimiter == null || elements == null) throw new (StringClass.methods.nullPointerException)();
        StringClass.methods.iterableElements(t, elements, (array: any[]) => {
            t.s.push(new StringClass(array.map(e => StringClass.valueOrNull(e)).join(StringClass.valueOrNull(delimiter))));
        });
    }

    _nSplit(regEx: string): string[] {
        return StringClass.methods.split(this.value, regEx);
    }

    _nToString() {
        return this;
    }

    _nLength() {
        return this.value.length;
    }

    _nIndexOf1(str: string): number {
        return this.value.indexOf(str);
    }

    _nIndexOf2(str: string, fromIndex: number): number {
        return this.value.indexOf(str, fromIndex);
    }

    _nLastIndexOf1(str: string): number {
        return this.value.lastIndexOf(str);
    }

    _nLastIndexOf2(str: string, fromIndex: number): number {
        return this.value.lastIndexOf(str, fromIndex);
    }

    _nCharAt(index: number): string {
        if (index < 0 || index > this.value.length - 1) {
            // throw new IndexOutOfBoundsExceptionClass(`String.charAt: Zugriff auf Zeichen mit Index ${index} in String der Länge ${this.value.length}.`);
            return "";
        }
        return this.value.charAt(index);
    }

    _nConcat(otherString: string) {
        return StringClass.methods.concat(this.value, otherString);
    }

    _nContains(otherString: string): boolean {
        return StringClass.methods.contains(this.value, otherString);
    }

    _nEndsWith(otherString: string): boolean {
        return this.value.endsWith(otherString);
    }

    _nStartsWith(otherString: string): boolean {
        return this.value.startsWith(otherString);
    }

    _nEqualsIgnoreCase(otherString: string): boolean {
        return StringClass.methods.equalsIgnoreCase(this.value, otherString);
    }

    _nIsEmpty(): boolean {
        return this.value.length == 0;
    }

    _nToLowerCase(): string {
        return this.value.toLocaleLowerCase();
    }

    _nToUpperCase(): string {
        return this.value.toLocaleUpperCase();
    }

    _nSubstring1(beginIndex: number): string {
        return StringClass.methods.substring(this.value, beginIndex);
    }

    _nSubstring2(beginIndex: number, endIndex: number): string {
        return StringClass.methods.substring(this.value, beginIndex, endIndex);
    }

    _nTrim(): string {
        return this.value.trim();
    }

    _nReplace(target: string, replacement: string): string {
        return StringClass.methods.replace(this.value, target, replacement);
    }

    _nReplaceAll(regEx: string, replacement: string): string {
        return StringClass.methods.replaceAll(this.value, regEx, replacement);
    }

    _nReplaceFirst(regEx: string, replacement: string): string {
        return StringClass.methods.replaceFirst(this.value, regEx, replacement);
    }

    _nMatches(regEx: string) {
        if(this.value == null) return false;
        return  new RegExp("^(?:" + regEx + ")$").test(this.value);
    }

    /** s += x for a String object s (generated code, see BinopCastCodeGenerator.compileStringObjectAppend) */
    static append(s: StringClass | null, appended: string): StringClass {
        return new StringClass((s == null ? "null" : s.value) + appended);
    }

    _mj$equals$boolean$Object(t: Thread, callback: CallbackFunction, otherString: StringClass) {
        let ret = false;
        if (otherString instanceof StringClass) {
            ret = this.value == otherString.value;
        }
        t.s.push(ret);
        if (callback) callback();
    }

    _mj$compareTo$int$T(t: Thread, callback: CallbackFunction, otherString: StringClass) {
        if (otherString === null) {
            throw new t.classes[SystemClassKeys.NullPointerException](JRC.stringCompareToNullpointerException());
        }
        t.s.push(compareTo(this.value, otherString.value));
        if (callback) callback();
    }

    /**
     * Implementation of compareTo for primitive strings: generated code calls it
     * via the template of compareTo in PrimitiveStringClass.
     */
    static compareStrings(t: Thread, s1: string, s2: string): number {
        if (s2 == null) {
            throw new t.classes[SystemClassKeys.NullPointerException](JRC.stringCompareToNullpointerException());
        }
        return compareTo(s1, s2);
    }

    _mj$compareToIgnoreCase$int$T(t: Thread, callback: CallbackFunction, otherString: StringClass) {
        if (otherString === null) {
            throw new t.classes[SystemClassKeys.NullPointerException](JRC.stringCompareToNullpointerException());
        }
        t.s.push(compareToIgnoreCase(this.value, otherString.value));
        if (callback) callback();
    }

    /**
     * Implementation of compareToIgnoreCase for primitive strings: generated code calls it
     * via the template of compareToIgnoreCase in PrimitiveStringClass.
     */
    static compareStringsIgnoreCase(t: Thread, s1: string, s2: string): number {
        if (s2 == null) {
            throw new t.classes[SystemClassKeys.NullPointerException](JRC.stringCompareToNullpointerException());
        }
        return compareToIgnoreCase(s1, s2);
    }

    _nHashCode() {
        return StringClass.methods.hashCode(this.value);
    }

    _nToCharArray() {
        return StringClass.methods.toCharArray(this.value);
    }

    _valueOf(v: any) {
        return "" + v;
    }

    _valueOfFloat(f: number) {
        return floatToString(f);
    }

    _valueOfDouble(d: number) {
        return doubleToString(d);
    }

    _valueOfCharArray(v: string[]) {
        if (v == null) return "";
        return v.join('');
    }

    _mj$valueOfObject$String$Object(t: Thread, o: ObjectClassOrNull) {
        if (o == null) return 'null';
        o._mj$toString$String$(t, () => {
        });
    }

    static _mj$format$String$String$Object_I(t: Thread, format: StringClass, args: ObjectClassOrNull[]) {
        StringClass.formatImplementation(t, format == null ? null : format.value, args, (result) => {
            t.s.push(new StringClass(result));
        });
    }

    _mj$formatted$String$Object_I(t: Thread, callback: CallbackFunction, args: ObjectClassOrNull[]) {
        StringClass.formatImplementation(t, this.value, args, (result) => {
            t.s.push(new StringClass(result));
            if (callback) callback();
        });
    }
}