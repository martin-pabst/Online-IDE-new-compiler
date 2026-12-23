import { CallbackFunction } from "../../../../../common/interpreter/StepFunction";
import { Thread } from "../../../../../common/interpreter/Thread";
import { LibraryDeclarations } from "../../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../../types/NonPrimitiveType";
import { ObjectClass, StringClass } from "../../javalang/ObjectClassStringClass";
import { IPrimitiveTypeWrapper } from "./IPrimitiveTypeWrapper";
import { NumberClass } from "./NumberClass";
import { JRC } from "../../../../language/JavaRuntimeLibraryComments";

/**
 * @link https://docs.oracle.com/en/java/javase/20/docs/api/java.base/java/lang/Boolean.html
 */
export class CharacterClass extends ObjectClass implements IPrimitiveTypeWrapper {

    static isPrimitiveTypeWrapper: boolean = true;

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Character extends Object implements Comparable<Character>" },

        { type: "method", signature: "Character(char value)", native: CharacterClass.prototype._constructor1 },
        { type: "method", signature: "public final char charValue()", template: "§1.value" },
        // java-implementation is needed for calls via interface Comparable (method identifier _mj$compareTo$int$T)
        { type: "method", signature: "public int compareTo(Character otherCharacter)", native: CharacterClass.prototype._compareTo, java: CharacterClass.prototype._mj$compareTo$int$T },
        { type: "method", signature: "public static Character valueOf(char c)", native: CharacterClass._valueOf },
        { type: "method", signature: "public static boolean isLetter(char c)", native: CharacterClass._isLetter },
        { type: "method", signature: "public static boolean isLetterOrDigit(char c)", native: CharacterClass._isLetterOrDigit },
        { type: "method", signature: "public static boolean isDigit(char c)", native: CharacterClass._isDigit },
        { type: "method", signature: "public static boolean isLowerCase(char c)", native: CharacterClass._isLowerCase },
        { type: "method", signature: "public static boolean isUpperCase(char c)", native: CharacterClass._isUpperCase },
        { type: "method", signature: "public static char toUpperCase(char c)", native: CharacterClass._toUpperCase },
        { type: "method", signature: "public static char toLowerCase(char c)", native: CharacterClass._toLowerCase },
        { type: "method", signature: "public static boolean isWhitespace(char c)", native: CharacterClass._isWhitespace, constantFoldingFunction: (c) => CharacterClass._isWhitespace(c), comment: JRC.characterIsWhitespaceComment },
        { type: "method", signature: "public static boolean isSpaceChar(char c)", native: CharacterClass._isSpaceChar, constantFoldingFunction: (c) => CharacterClass._isSpaceChar(c), comment: JRC.characterIsSpaceCharComment },
        { type: "method", signature: "public static boolean isAlphabetic(int codePoint)", native: CharacterClass._isAlphabetic, comment: JRC.characterIsAlphabeticComment },
        // code point versions, e.g. for "text".chars().filter(Character::isLetter)
        { type: "method", signature: "public static boolean isLetter(int codePoint)", native: CharacterClass._isLetterCodePoint },
        { type: "method", signature: "public static boolean isLetterOrDigit(int codePoint)", native: CharacterClass._isLetterOrDigitCodePoint },
        { type: "method", signature: "public static boolean isDigit(int codePoint)", native: CharacterClass._isDigitCodePoint },
        { type: "method", signature: "public static boolean isLowerCase(int codePoint)", native: CharacterClass._isLowerCaseCodePoint },
        { type: "method", signature: "public static boolean isUpperCase(int codePoint)", native: CharacterClass._isUpperCaseCodePoint },
        { type: "method", signature: "public static boolean isWhitespace(int codePoint)", native: CharacterClass._isWhitespaceCodePoint, comment: JRC.characterIsWhitespaceComment },
        { type: "method", signature: "public static int toUpperCase(int codePoint)", native: CharacterClass._toUpperCaseCodePoint },
        { type: "method", signature: "public static int toLowerCase(int codePoint)", native: CharacterClass._toLowerCaseCodePoint },
        { type: "method", signature: "public static int getNumericValue(char c)", native: CharacterClass._getNumericValue, constantFoldingFunction: (c) => CharacterClass._getNumericValue(c), comment: JRC.characterGetNumericValueComment },
        { type: "method", signature: "public static int digit(char c, int radix)", native: CharacterClass._digit, constantFoldingFunction: (c, radix) => CharacterClass._digit(c, radix), comment: JRC.characterDigitComment },
        { type: "method", signature: "public static char forDigit(int digit, int radix)", native: CharacterClass._forDigit, constantFoldingFunction: (digit, radix) => CharacterClass._forDigit(digit, radix), comment: JRC.characterForDigitComment },
        { type: "method", signature: "public static string toString(char c)", native: CharacterClass._charToString, constantFoldingFunction: (c) => c, comment: JRC.characterToStringComment },
        { type: "method", signature: "public static int compare(char x, char y)", native: CharacterClass._compare, constantFoldingFunction: (x, y) => CharacterClass._compare(x, y), comment: JRC.integerCompareComment },
        { type: "method", signature: "public int hashCode()", native: CharacterClass.prototype._hashCode, comment: JRC.hashCodeComment },
        { type: "field", signature: "static final char MIN_VALUE", constantValue: "\u0000" },
        { type: "field", signature: "static final char MAX_VALUE", constantValue: "\uffff" },



        { type: "method", signature: "public String toString()", native: CharacterClass.prototype._toString },
    ]

    static type: NonPrimitiveType;


    constructor(public value: string) {
        super();
    }

    debugOutput(): string {
        return "'" + this.value + "'";
    }

    static _valueOf(c: string) {
        return new CharacterClass(c);
    }

    _constructor1(c: string) {
        this.value = c;
        return this;
    }

    __internalHashCode(): any {
        return this.value;
    }

    /**
     * like java: difference of char codes
     */
    _compareTo(otherValue: CharacterClass): number {
        return this.value.charCodeAt(0) - otherValue.value.charCodeAt(0);
    }

    _mj$compareTo$int$T(t: Thread, callback: CallbackFunction, otherValue: CharacterClass) {
        t.s.push(this._compareTo(otherValue));
        if (callback) callback();
    }

    _toString() {
        return new StringClass(this.value);
    }

    _mj$equals$boolean$Object(t: Thread, callback: CallbackFunction, otherCharacter: CharacterClass) {
        t.s.push(otherCharacter != null && otherCharacter.value == this.value);
        if (callback) callback();
    }

    // as in java, the methods know all unicode letters and digits

    static _isLetter(c: string){
        return /^\p{L}$/u.test(c);
    }

    static _isDigit(c: string){
        return /^\p{Nd}$/u.test(c);
    }

    static _isLetterOrDigit(c: string){
        return /^[\p{L}\p{Nd}]$/u.test(c);
    }

    static _isLowerCase(c: string){
        return /^\p{Lowercase}$/u.test(c);
    }

    static _isUpperCase(c: string){
        return /^\p{Uppercase}$/u.test(c);
    }

    static _isAlphabetic(codePoint: number){
        return /^\p{Alphabetic}$/u.test(String.fromCodePoint(codePoint));
    }

    /** as in java: space separators (except non-breaking spaces) and the control characters \t, \n, \u000B, \f, \r, \u001C-\u001F */
    static _isWhitespace(c: string){
        if (/^[\t\n\u000B\f\r\u001C-\u001F]$/.test(c)) return true;
        return /^[\p{Zs}\p{Zl}\p{Zp}]$/u.test(c) && c != "\u00A0" && c != "\u2007" && c != "\u202F";
    }

    static _isSpaceChar(c: string){
        return /^[\p{Zs}\p{Zl}\p{Zp}]$/u.test(c);
    }

    /** value of digits (0-9) and letters (a-z, A-Z: 10-35), -1 otherwise (java knows further numeric characters) */
    static _getNumericValue(c: string): number {
        let code = c.charCodeAt(0);
        if (/^\p{Nd}$/u.test(c)) {
            // digits of all scripts come in runs of ten, starting with zero
            let k = 0;
            while (/^\p{Nd}$/u.test(String.fromCharCode(code - k - 1))) k++;
            return k % 10;
        }
        if (code >= 97 && code <= 122) return code - 97 + 10;
        if (code >= 65 && code <= 90) return code - 65 + 10;
        if (code >= 0xFF41 && code <= 0xFF5A) return code - 0xFF41 + 10;   // full width latin letters
        if (code >= 0xFF21 && code <= 0xFF3A) return code - 0xFF21 + 10;
        return -1;
    }

    static _digit(c: string, radix: number): number {
        if (radix < 2 || radix > 36) return -1;
        let value = CharacterClass._getNumericValue(c);
        return value >= 0 && value < radix ? value : -1;
    }

    static _forDigit(digit: number, radix: number): string {
        if (radix < 2 || radix > 36 || digit < 0 || digit >= radix) return "\u0000";
        return digit.toString(radix);
    }

    static _charToString(c: string): string {
        return c;
    }

    static _compare(x: string, y: string): number {
        return x.charCodeAt(0) - y.charCodeAt(0);
    }

    _hashCode(): number {
        return this.value.charCodeAt(0);
    }

    static _toUpperCase(c: string){
        return c.toLocaleUpperCase();
    }

    /** character of a code point, "" for invalid code points (no method accepts it) */
    static charOf(codePoint: number): string {
        return codePoint >= 0 && codePoint <= 0x10FFFF ? String.fromCodePoint(codePoint) : "";
    }

    static _isLetterCodePoint(codePoint: number) { return CharacterClass._isLetter(CharacterClass.charOf(codePoint)); }
    static _isLetterOrDigitCodePoint(codePoint: number) { return CharacterClass._isLetterOrDigit(CharacterClass.charOf(codePoint)); }
    static _isDigitCodePoint(codePoint: number) { return CharacterClass._isDigit(CharacterClass.charOf(codePoint)); }
    static _isLowerCaseCodePoint(codePoint: number) { return CharacterClass._isLowerCase(CharacterClass.charOf(codePoint)); }
    static _isUpperCaseCodePoint(codePoint: number) { return CharacterClass._isUpperCase(CharacterClass.charOf(codePoint)); }
    static _isWhitespaceCodePoint(codePoint: number) { return CharacterClass._isWhitespace(CharacterClass.charOf(codePoint)); }

    /** as in java: the code point itself if the uppercase form isn't a single character */
    static _toUpperCaseCodePoint(codePoint: number): number {
        let c = CharacterClass.charOf(codePoint);
        let u = c.toLocaleUpperCase();
        return [...u].length == 1 ? u.codePointAt(0)! : codePoint;
    }

    static _toLowerCaseCodePoint(codePoint: number): number {
        let c = CharacterClass.charOf(codePoint);
        let l = c.toLocaleLowerCase();
        return [...l].length == 1 ? l.codePointAt(0)! : codePoint;
    }

    static _toLowerCase(c: string){
        return c.toLocaleLowerCase();
    }

}