import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { compareTo, compareToIgnoreCase } from "../../../../../tools/StringTools.ts";
import { ObjectClass, StringClass } from "./ObjectClassStringClass";
import { SystemClassKeys } from "../../../types/RuntimeNames.ts";
import { JCM } from "../../../language/JavaCompilerMessages.ts";
import { StringMethods } from "./StringMethods.ts";

/** StringMethods in generated code, see StringClass.methods */
const stringMethods = `__t.classes["${SystemClassKeys.String}"].methods`;

/**
 * Methods of strings which are javascript strings (string literals, fields and array elements of type String).
 * Methods which aren't declared here (e.g. the step-aware ones) are called on the boxed value, see
 * TermCodeGenerator.searchMethodOfReceiver. A constant folding function which throws isn't folded.
 */

export class PrimitiveStringClass extends ObjectClass {

    static __javaDeclarations: LibraryDeclarations = [
        {type: "declaration", signature: "class string extends Object"},
        {type: "method", signature: "public final int length()", template: "§1.length", constantFoldingFunction: (str) => str.length},
        {type: "method", signature: "public final int indexOf(string str)", template: "§1.indexOf(§2)", constantFoldingFunction: (obj, str) => obj.indexOf(str)},
        {type: "method", signature: "public final int indexOf(string str, int fromIndex)", template: "§1.indexOf(§2, §3)", constantFoldingFunction: (obj, str, index) => obj.indexOf(str, index)},
        {type: "method", signature: "public final int indexOf(char c)", template: "§1.indexOf(§2)", constantFoldingFunction: (obj, str) => obj.indexOf(str)},
        {type: "method", signature: "public final int indexOf(char c, int fromIndex)", template: "§1.indexOf(§2, §3)", constantFoldingFunction: (obj, str, index) => obj.indexOf(str, index)},
        {type: "method", signature: "public final char charAt(int index)", template: `(§1.charAt(§2) || __t.IOBE("String charAt: ${JCM.charIndexOutOfBounds()}."))`, constantFoldingFunction: (obj, index) => StringMethods.charAt(obj, index)},
        {type: "method", signature: "public final int compareTo(string otherString)", template: `__t.classes["${SystemClassKeys.String}"].${StringClass.compareStrings.name}(__t, §1, §2)`, constantFoldingFunction: (obj, otherString) => compareTo(obj, otherString)},
        {type: "method", signature: "public final int compareToIgnoreCase(string otherString)", template: `__t.classes["${SystemClassKeys.String}"].${StringClass.compareStringsIgnoreCase.name}(__t, §1, §2)`, constantFoldingFunction: (obj, otherString) => compareToIgnoreCase(obj, otherString)},
        {type: "method", signature: "public final string concat(string otherString)", template: `${stringMethods}.concat(§1, §2)`, constantFoldingFunction: (obj, otherString) => StringMethods.concat(obj, otherString)},
        {type: "method", signature: "public final boolean contains(string otherString)", template: `${stringMethods}.contains(§1, §2)`, constantFoldingFunction: (obj, otherString) => StringMethods.contains(obj, otherString)},
        {type: "method", signature: "public final boolean endsWith(string otherString)", template: "§1.endsWith(§2)", constantFoldingFunction: (obj, otherString) => obj.endsWith(otherString)},
        {type: "method", signature: "public final boolean startsWith(string otherString)", template: "§1.startsWith(§2)", constantFoldingFunction: (obj, otherString) => obj.startsWith(otherString)},
        {type: "method", signature: "public final boolean equals(string otherString)", template: "§1 == §2", constantFoldingFunction: (obj, otherString) => obj == otherString},
        {type: "method", signature: "public final boolean equalsIgnoreCase(string otherString)", template: `${stringMethods}.equalsIgnoreCase(§1, §2)`, constantFoldingFunction: (obj, otherString) => StringMethods.equalsIgnoreCase(obj, otherString)},
        {type: "method", signature: "public final boolean isEmpty()", template: "(§1.length == 0)", constantFoldingFunction: (obj) => obj.length == 0},
        {type: "method", signature: "public final int lastIndexOf(string str)", template: "§1.lastIndexOf(§2)", constantFoldingFunction: (obj, str) => obj.lastIndexOf(str)},
        {type: "method", signature: "public final int lastIndexOf(string str, int fromIndex)", template: "§1.lastIndexOf(§2, §3)", constantFoldingFunction: (obj, str, index) => obj.lastIndexOf(str, index)},
        {type: "method", signature: "public final int lastIndexOf(char c)", template: "§1.lastIndexOf(§2)", constantFoldingFunction: (obj, str) => obj.lastIndexOf(str)},
        {type: "method", signature: "public final int lastIndexOf(char c, int fromIndex)", template: "§1.lastIndexOf(§2, §3)", constantFoldingFunction: (obj, str, index) => obj.lastIndexOf(str, index)},
        {type: "method", signature: "public final string toLowerCase()", template: "§1.toLocaleLowerCase()", constantFoldingFunction: (obj) => obj.toLocaleLowerCase()},
        {type: "method", signature: "public final string toUpperCase()", template: "§1.toLocaleUpperCase()", constantFoldingFunction: (obj) => obj.toLocaleUpperCase()},
        {type: "method", signature: "public final string substring(int beginIndex)", template: `${stringMethods}.substring(§1, §2)`, constantFoldingFunction: (obj, index) => StringMethods.substring(obj, index)},
        {type: "method", signature: "public final string substring(int beginIndex, int endIndex)", template: `${stringMethods}.substring(§1, §2, §3)`, constantFoldingFunction: (obj, beginIndex, endIndex) => StringMethods.substring(obj, beginIndex, endIndex)},
        {type: "method", signature: "public final string trim()", template: "§1.trim()", constantFoldingFunction: (obj) => obj.trim()},
        {type: "method", signature: "public final string strip()", template: `${stringMethods}.strip(§1)`, constantFoldingFunction: (obj) => StringMethods.strip(obj)},
        {type: "method", signature: "public final string stripLeading()", template: `${stringMethods}.stripLeading(§1)`, constantFoldingFunction: (obj) => StringMethods.stripLeading(obj)},
        {type: "method", signature: "public final string stripTrailing()", template: `${stringMethods}.stripTrailing(§1)`, constantFoldingFunction: (obj) => StringMethods.stripTrailing(obj)},
        {type: "method", signature: "public final boolean isBlank()", template: `${stringMethods}.isBlank(§1)`, constantFoldingFunction: (obj) => StringMethods.isBlank(obj)},
        {type: "method", signature: "public final string repeat(int count)", template: `${stringMethods}.repeat(§1, §2)`, constantFoldingFunction: (obj, count) => StringMethods.repeat(obj, count)},
        {type: "method", signature: "public final IntStream chars()", template: `${stringMethods}.chars(§1)`},
        {type: "method", signature: "public final string replace(string target, string replacement)", template: `${stringMethods}.replace(§1, §2, §3)`, constantFoldingFunction: (obj, target, replacement) => StringMethods.replace(obj, target, replacement)},
        {type: "method", signature: "public final string replaceAll(string regex, string replacement)", template: `${stringMethods}.replaceAll(§1, §2, §3)`, constantFoldingFunction: (obj, regex, replacement) => StringMethods.replaceAll(obj, regex, replacement)},
        {type: "method", signature: "public final boolean matches(string regex)", template: "(new RegExp('^(?:' + §2 + ')$').test(§1))", constantFoldingFunction: (obj, regex) => new RegExp('^(?:' + regex + ')$').test(obj)},
        {type: "method", signature: "public final string replaceFirst(string regex, string replacement)", template: `${stringMethods}.replaceFirst(§1, §2, §3)`, constantFoldingFunction: (obj, regex, replacement) => StringMethods.replaceFirst(obj, regex, replacement)},
        {type: "method", signature: "public final string[] split(string regex)", template: `${stringMethods}.split(§1, §2)`},
        {type: "method", signature: "public final int hashCode()", template: `${stringMethods}.hashCode(§1)`, constantFoldingFunction: (obj: string) => StringMethods.hashCode(obj)},
        {type: "method", signature: "public final char[] toCharArray()", template: `${stringMethods}.toCharArray(§1)`, constantFoldingFunction: (obj: string) => StringMethods.toCharArray(obj)},
        {type: "method", signature: "public final string toString()", template: `§1`, constantFoldingFunction: (obj: string) => obj}
    ]

    static type: NonPrimitiveType;

    constructor(){
        super();
    }


}