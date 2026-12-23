import { InterpreterMessages } from "../../../../common/language/InterpreterMessages.ts";
import { IllegalArgumentExceptionClass } from "./IllegalArgumentException.ts";
import { IndexOutOfBoundsExceptionClass } from "./IndexOutOfBoundsExceptionClass.ts";
import { NullPointerExceptionClass } from "./NullPointerExceptionClass.ts";
import { StringIndexOutOfBoundsExceptionClass } from "./StringIndexOutOfBoundsExceptionClass.ts";
import { iterableElements } from "../AsyncTools.ts";

/**
 * Methods of class String which aren't a single javascript call. Strings are primitive javascript strings here:
 * the templates of StringClass (receiver §1.value) and of PrimitiveStringClass (receiver §1) call them via
 * __t.classes["java.lang.String"].methods (see StringClass.methods), the constant folding functions of
 * PrimitiveStringClass directly. They throw java exceptions where java does (a constant folding function which throws
 * isn't folded, see TermCodeGenerator.invokeMethodOnReceiver).
 *
 * ObjectClassStringClass.ts must not import this module (import cycle, see StringClass.formatImplementation).
 */
export class StringMethods {

    /** for StringClass, which mustn't import exception classes and AsyncTools (import cycle) */
    static nullPointerException = NullPointerExceptionClass;
    static iterableElements = iterableElements;

    /** creates an IntStream (String.chars()), injected by SystemModule (import cycle) */
    static createIntStream: (values: number[]) => any;

    /** creates a Stream<String> of the given strings (String.lines()), injected by SystemModule (import cycle) */
    static createStringStream: (values: string[]) => any;

    /** whitespace as Character.isWhitespace defines it */
    static readonly javaWhitespace = "[\\t\\n\\u000B\\f\\r\\u001C-\\u0020\\u1680\\u2000-\\u2006\\u2008-\\u200A\\u2028\\u2029\\u205F\\u3000]";
    static readonly leadingWhitespace = new RegExp("^" + StringMethods.javaWhitespace + "+");
    static readonly trailingWhitespace = new RegExp(StringMethods.javaWhitespace + "+$");

    static strip(s: string): string {
        return StringMethods.stripTrailing(StringMethods.stripLeading(s));
    }

    static stripLeading(s: string): string {
        return s.replace(StringMethods.leadingWhitespace, "");
    }

    static stripTrailing(s: string): string {
        return s.replace(StringMethods.trailingWhitespace, "");
    }

    static isBlank(s: string): boolean {
        return StringMethods.strip(s).length == 0;
    }

    static repeat(s: string, count: number): string {
        if (count < 0) throw new IllegalArgumentExceptionClass("count is negative: " + count);
        return s.repeat(count);
    }

    /** IntStream of the chars (UTF-16 code units) */
    static chars(s: string): any {
        let values: number[] = [];
        for (let i = 0; i < s.length; i++) values.push(s.charCodeAt(i));
        return StringMethods.createIntStream(values);
    }

    /** as java: lines are terminated by \n, \r or \r\n; a terminator at the end doesn't start an empty line */
    static lines(s: string): any {
        let lines = s.length == 0 ? [] : s.split(/\r\n|\r|\n/);
        if (lines.length > 0 && lines[lines.length - 1] == "" && /[\r\n]$/.test(s)) lines.pop();
        return StringMethods.createStringStream(lines);
    }

    static charAt(s: string, index: number): string {
        if (index < 0 || index >= s.length) {
            throw new StringIndexOutOfBoundsExceptionClass(`Index ${index} out of bounds for length ${s.length}`);
        }
        return s.charAt(index);
    }

    /** As in java, the indices aren't swapped or clamped (javascript's substring does both). */
    static substring(s: string, beginIndex: number, endIndex: number = s.length): string {
        if (beginIndex < 0 || endIndex > s.length || beginIndex > endIndex) {
            throw new StringIndexOutOfBoundsExceptionClass(`begin ${beginIndex}, end ${endIndex}, length ${s.length}`);
        }
        return s.substring(beginIndex, endIndex);
    }

    static concat(s: string, other: string): string {
        StringMethods.checkNotNull(other);
        return s + other;
    }

    static contains(s: string, other: string): boolean {
        StringMethods.checkNotNull(other);
        return s.indexOf(other) >= 0;
    }

    static equalsIgnoreCase(s: string, other: string | null): boolean {
        if (other == null) return false;
        return s.toLocaleUpperCase() == other.toLocaleUpperCase();
    }

    /** replace(CharSequence, CharSequence) replaces every occurrence; $ has no special meaning in the replacement */
    static replace(s: string, target: string, replacement: string): string {
        StringMethods.checkNotNull(target);
        StringMethods.checkNotNull(replacement);
        return s.replaceAll(target, () => replacement);
    }

    static replaceAll(s: string, regex: string, replacement: string): string {
        return StringMethods.replaceRegex(s, regex, replacement, true);
    }

    static replaceFirst(s: string, regex: string, replacement: string): string {
        return StringMethods.replaceRegex(s, regex, replacement, false);
    }

    /**
     * As java's split(regex) (limit 0): there is no leading empty string if the regex matches the empty string at the
     * beginning, trailing empty strings are removed, captured groups aren't part of the result (javascript's split
     * inserts them).
     */
    static split(s: string, regex: string): string[] {
        StringMethods.checkNotNull(regex);
        if (s.length == 0) return [""];

        const re = new RegExp(regex, "g");
        const parts: string[] = [];
        let start = 0;
        let match: RegExpExecArray | null;
        while ((match = re.exec(s)) !== null) {
            if (match[0].length == 0) {
                re.lastIndex++;
                if (match.index == 0) continue;
            }
            parts.push(s.substring(start, match.index));
            start = match.index + match[0].length;
        }
        parts.push(s.substring(start));

        while (parts.length > 0 && parts[parts.length - 1] == "") parts.pop();
        return parts;
    }

    /** UTF-16 code units, like length() and charAt() (Array.from would split into code points) */
    static toCharArray(s: string): string[] {
        return s.split("");
    }

    static hashCode(s: string): number {
        let hash = 0;
        for (let i = 0; i < s.length; i++) {
            hash = (Math.imul(31, hash) + s.charCodeAt(i)) | 0;
        }
        return hash;
    }

    private static replaceRegex(s: string, regex: string, replacement: string, all: boolean): string {
        StringMethods.checkNotNull(regex);
        StringMethods.checkNotNull(replacement);
        return s.replace(new RegExp(regex, all ? "g" : ""), (...args: any[]) => {
            // arguments: match, groups 1 ... n, offset, whole string and, if the regex has named groups, an object with them
            const namedGroups = typeof args[args.length - 1] == "object" ? args.pop() : undefined;
            return StringMethods.expandReplacement(replacement, args.slice(0, args.length - 2), namedGroups);
        });
    }

    /**
     * Replacement string of replaceAll/replaceFirst as java interprets it: $n and ${name} are captured groups,
     * \ escapes the next character (javascript interprets $&, $$, $` instead and knows no \).
     * @param groups groups[0] is the whole match
     */
    static expandReplacement(replacement: string, groups: (string | undefined)[],
        namedGroups: Record<string, string | undefined> | undefined): string {
        let result = "";
        for (let i = 0; i < replacement.length; i++) {
            const c = replacement.charAt(i);
            if (c == "\\") {
                i++;
                if (i >= replacement.length) throw new IllegalArgumentExceptionClass("character to be escaped is missing");
                result += replacement.charAt(i);
            } else if (c == "$") {
                i++;
                if (i >= replacement.length) throw new IllegalArgumentExceptionClass("Illegal group reference: group index is missing");
                if (replacement.charAt(i) == "{") {
                    const end = replacement.indexOf("}", i);
                    if (end < 0) throw new IllegalArgumentExceptionClass("named capturing group is missing trailing '}'");
                    const name = replacement.substring(i + 1, end);
                    if (!namedGroups || !(name in namedGroups)) throw new IllegalArgumentExceptionClass(`No group with name {${name}}`);
                    result += namedGroups[name] ?? "";
                    i = end;
                } else {
                    let group = StringMethods.digit(replacement, i);
                    if (group < 0) throw new IllegalArgumentExceptionClass("Illegal group reference");
                    // as in java: further digits belong to the group number as long as it is the number of a group
                    while (i + 1 < replacement.length) {
                        const next = StringMethods.digit(replacement, i + 1);
                        if (next < 0 || group * 10 + next >= groups.length) break;
                        group = group * 10 + next;
                        i++;
                    }
                    if (group >= groups.length) throw new IndexOutOfBoundsExceptionClass("No group " + group);
                    result += groups[group] ?? "";      // group which didn't participate in the match
                }
            } else {
                result += c;
            }
        }
        return result;
    }

    private static digit(s: string, index: number): number {
        const d = s.charCodeAt(index) - 48;
        return d >= 0 && d <= 9 ? d : -1;
    }

    private static checkNotNull(value: string | null) {
        if (value == null) throw new NullPointerExceptionClass(InterpreterMessages.NullPointerException());
    }

}
