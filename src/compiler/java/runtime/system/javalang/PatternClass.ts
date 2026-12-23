import { CallbackFunction } from "../../../../common/interpreter/StepFunction";
import { Thread } from "../../../../common/interpreter/Thread";
import { Stacktrace } from "../../../../common/interpreter/ThrowableType.ts";
import { InterpreterMessages } from "../../../../common/language/InterpreterMessages.ts";
import { StringMethods } from "./StringMethods.ts";
import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { IllegalArgumentExceptionClass } from "./IllegalArgumentException.ts";
import { MatcherClass } from "./MatcherClass";
import { NullPointerExceptionClass } from "./NullPointerExceptionClass.ts";
import { ObjectClass, StringClass } from "./ObjectClassStringClass";
import { ThrowableClass } from "./ThrowableClass.ts";

/** java.util.regex.PatternSyntaxException */
export class PatternSyntaxExceptionClass extends IllegalArgumentExceptionClass {

    stacktrace: Stacktrace = [];

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class PatternSyntaxException extends IllegalArgumentException", comment: JRC.PatternSyntaxExceptionClassComment },
        { type: "method", signature: "public PatternSyntaxException(string desc, string regex, int index)", native: PatternSyntaxExceptionClass.prototype._constructor_d },
        { type: "method", signature: "public string getDescription()", native: PatternSyntaxExceptionClass.prototype._getDescription },
        { type: "method", signature: "public string getPattern()", native: PatternSyntaxExceptionClass.prototype._getPattern },
        { type: "method", signature: "public int getIndex()", native: PatternSyntaxExceptionClass.prototype._getIndex },
        { type: "method", signature: "public String toString()", native: ThrowableClass.prototype._toString }
    ]

    static type: NonPrimitiveType;

    description: string = "";
    regex: string = "";
    index: number = -1;

    constructor(description?: string, regex?: string, index: number = -1) {
        super();
        if (description != null) this._constructor_d(description, regex!, index);
    }

    /** as in java: description, " near index n" (if known), the pattern */
    _constructor_d(description: string, regex: string, index: number): PatternSyntaxExceptionClass {
        this.description = description;
        this.regex = regex;
        this.index = index;
        this.message = description + (index >= 0 ? " near index " + index : "") + "\n" + regex;
        return this;
    }

    _getDescription(): string { return this.description; }
    _getPattern(): string { return this.regex; }
    _getIndex(): number { return this.index; }
}

/**
 * java.util.regex.Pattern on top of javascript's RegExp. The java regex syntax is translated (see translate); the
 * differences which are left: possessive quantifiers and atomic groups are treated as greedy ones/normal groups, inline
 * flags like (?i) switch the flag on for the whole pattern, nested character classes and && in classes aren't supported.
 */
export class PatternClass extends ObjectClass {

    static readonly UNIX_LINES = 1;
    static readonly CASE_INSENSITIVE = 2;
    static readonly COMMENTS = 4;
    static readonly MULTILINE = 8;
    static readonly LITERAL = 16;
    static readonly DOTALL = 32;
    static readonly UNICODE_CASE = 64;

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Pattern extends Object", comment: JRC.PatternClassComment },

        { type: "field", signature: "public static final int UNIX_LINES", template: '1', constantValue: 1, comment: JRC.PatternFlagComment },
        { type: "field", signature: "public static final int CASE_INSENSITIVE", template: '2', constantValue: 2, comment: JRC.PatternFlagComment },
        { type: "field", signature: "public static final int COMMENTS", template: '4', constantValue: 4, comment: JRC.PatternFlagComment },
        { type: "field", signature: "public static final int MULTILINE", template: '8', constantValue: 8, comment: JRC.PatternFlagComment },
        { type: "field", signature: "public static final int LITERAL", template: '16', constantValue: 16, comment: JRC.PatternFlagComment },
        { type: "field", signature: "public static final int DOTALL", template: '32', constantValue: 32, comment: JRC.PatternFlagComment },
        { type: "field", signature: "public static final int UNICODE_CASE", template: '64', constantValue: 64, comment: JRC.PatternFlagComment },

        { type: "method", signature: "public static Pattern compile(string regex)", native: PatternClass._compile, comment: JRC.PatternCompileComment },
        { type: "method", signature: "public static Pattern compile(string regex, int flags)", native: PatternClass._compile, comment: JRC.PatternCompileComment },
        { type: "method", signature: "public static boolean matches(string regex, string input)", native: PatternClass._staticMatches, comment: JRC.PatternStaticMatchesComment },
        { type: "method", signature: "public static string quote(string s)", native: PatternClass._quote, comment: JRC.PatternQuoteComment },

        { type: "method", signature: "public Matcher matcher(string input)", native: PatternClass.prototype._matcher, comment: JRC.PatternMatcherComment },
        { type: "method", signature: "public string pattern()", native: PatternClass.prototype._pattern, comment: JRC.PatternPatternComment },
        { type: "method", signature: "public int flags()", native: PatternClass.prototype._flags, comment: JRC.PatternFlagsComment },
        { type: "method", signature: "public string[] split(string input)", native: PatternClass.prototype._split, comment: JRC.PatternSplitComment },
        { type: "method", signature: "public string[] split(string input, int limit)", native: PatternClass.prototype._split, comment: JRC.PatternSplitLimitComment },
        { type: "method", signature: "public Stream<String> splitAsStream(string input)", native: PatternClass.prototype._splitAsStream, comment: JRC.patternSplitAsStreamComment },

        { type: "method", signature: "public String toString()", java: PatternClass.prototype._mj$toString$String$, comment: JRC.PatternPatternComment },
    ]

    static type: NonPrimitiveType;

    private regexSource: string = "";
    private patternFlags: number = 0;
    private jsSource: string = "";
    private jsFlags: string = "";
    private cache: { [kind: string]: RegExp } = {};
    private groupNumber: number = 0;

    constructor() {
        super();
    }

    static _compile(regex: string, flags: number = 0): PatternClass {
        if (regex == null) throw new NullPointerExceptionClass(InterpreterMessages.NullPointerException());
        const p = new PatternClass();
        p.regexSource = regex;
        p.patternFlags = flags;
        const t = PatternClass.translate(regex, flags);
        p.jsSource = t.source;
        p.jsFlags = t.flags;
        try {
            p.groupNumber = (new RegExp(t.source + "|", t.flags).exec("") as RegExpExecArray).length - 1;
        } catch (e) {
            throw new PatternSyntaxExceptionClass(PatternClass.errorDescription(e), regex, -1);
        }
        return p;
    }

    static _staticMatches(regex: string, input: string): boolean {
        if (input == null) throw new NullPointerExceptionClass(InterpreterMessages.NullPointerException());
        return PatternClass._compile(regex)._matcher(input)._matches();
    }

    /** as java: \Q...\E, a contained \E is closed and reopened */
    static _quote(s: string): string {
        if (s == null) throw new NullPointerExceptionClass(InterpreterMessages.NullPointerException());
        if (s.indexOf("\\E") < 0) return "\\Q" + s + "\\E";
        return "\\Q" + s.split("\\E").join("\\E\\\\E\\Q") + "\\E";
    }

    _matcher(input: string): MatcherClass {
        if (input == null) throw new NullPointerExceptionClass(InterpreterMessages.NullPointerException());
        return new MatcherClass(this, input);
    }

    _pattern(): string { return this.regexSource; }
    _flags(): number { return this.patternFlags; }

    getGroupCount(): number { return this.groupNumber; }

    /**
     * Fresh-state-free regular expressions of this pattern; callers set lastIndex before every use.
     * "find": global, with indices; "matches": sticky and anchored at the end of the text; "lookingAt": sticky;
     * "replace": global, no indices
     */
    getRegExp(kind: "find" | "matches" | "lookingAt" | "replace"): RegExp {
        let re = this.cache[kind];
        if (!re) {
            switch (kind) {
                case "find": re = new RegExp(this.jsSource, this.jsFlags + "gd"); break;
                case "matches": re = new RegExp("(?:" + this.jsSource + ")(?![\\s\\S])", this.jsFlags + "yd"); break;
                case "lookingAt": re = new RegExp(this.jsSource, this.jsFlags + "yd"); break;
                case "replace": re = new RegExp(this.jsSource, this.jsFlags + "g"); break;
            }
            this.cache[kind] = re;
        }
        return re;
    }

    /** the parts of split(input) as stream (as in java, trailing empty strings are discarded) */
    _splitAsStream(input: string): any {
        return StringMethods.createStringStream(this._split(input));
    }

    /**
     * As java's split: no empty leading substring for a match of width 0 at the beginning; limit > 0: at most limit
     * parts, limit == 0: trailing empty strings are removed, limit < 0: they are kept. Captured groups aren't part of the result.
     */
    _split(input: string, limit: number = 0): string[] {
        if (input == null) throw new NullPointerExceptionClass(InterpreterMessages.NullPointerException());
        const re = this.getRegExp("find");
        re.lastIndex = 0;
        const parts: string[] = [];
        let start = 0;
        let found = false;
        let match: RegExpExecArray | null;
        while ((match = re.exec(input)) !== null) {
            if (match[0].length == 0) {
                re.lastIndex++;
                if (match.index == 0) continue;
            }
            if (limit > 0 && parts.length == limit - 1) break;
            found = true;
            parts.push(input.substring(start, match.index));
            start = match.index + match[0].length;
        }
        if (!found) return [input];
        parts.push(input.substring(start));
        if (limit == 0) {
            while (parts.length > 0 && parts[parts.length - 1] == "") parts.pop();
        }
        return parts;
    }

    _mj$toString$String$(t: Thread, callback: CallbackFunction) {
        t.s.push(new StringClass(this.regexSource));
        if (callback) callback();
    }

    private static errorDescription(e: any): string {
        // "Invalid regular expression: /(/: Unterminated group" -> "Unterminated group"
        const m = /: ([^:]*)$/.exec(String(e?.message ?? e));
        return m ? m[1] : String(e?.message ?? e);
    }

    private static readonly posix: { [name: string]: string } = {
        "Lower": "a-z", "Upper": "A-Z", "ASCII": "\\x00-\\x7F", "Alpha": "a-zA-Z", "Digit": "0-9", "Alnum": "a-zA-Z0-9",
        "Punct": "!-\\/:-@\\[-`{-~", "Graph": "!-~", "Print": " -~", "Blank": " \\t", "Cntrl": "\\x00-\\x1F\\x7F",
        "XDigit": "0-9a-fA-F", "Space": " \\t\\n\\x0B\\f\\r",
        "L": "a-zA-Z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u024F\\u0370-\\u03FF\\u0400-\\u04FF",
        "Lu": "A-Z\\u00C0-\\u00D6\\u00D8-\\u00DE", "Ll": "a-z\\u00DF-\\u00F6\\u00F8-\\u00FF",
        "N": "0-9", "Nd": "0-9", "P": "!-#%-*,-\\/:;?@\\[-\\]_{}",
        "IsAlphabetic": "a-zA-Z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u024F\\u0370-\\u03FF\\u0400-\\u04FF",
        "IsDigit": "0-9", "javaLowerCase": "a-z\\u00DF-\\u00F6\\u00F8-\\u00FF", "javaUpperCase": "A-Z\\u00C0-\\u00D6\\u00D8-\\u00DE",
    };

    private static escapeLiteral(s: string): string {
        return s.replace(/[.*+?^${}()|[\]\\\/-]/g, "\\$&");
    }

    /** java regex syntax -> javascript regex source and flags */
    private static translate(regex: string, flags: number): { source: string, flags: string } {
        let jsFlags = "";
        const addFlag = (f: string) => { if (jsFlags.indexOf(f) < 0) jsFlags += f; };
        if (flags & PatternClass.CASE_INSENSITIVE) addFlag("i");
        if (flags & PatternClass.MULTILINE) addFlag("m");
        if (flags & PatternClass.DOTALL) addFlag("s");
        let comments = (flags & PatternClass.COMMENTS) != 0;

        if (flags & PatternClass.LITERAL) return { source: PatternClass.escapeLiteral(regex), flags: jsFlags };

        const END = "\uE000";   // placeholder of "$", resolved when all flags are known
        let out = "";
        let inClass = false;
        let afterQuantifier = false;

        for (let i = 0; i < regex.length; i++) {
            const c = regex.charAt(i);
            const wasQuantifier = afterQuantifier;
            afterQuantifier = false;

            if (c == "\\") {
                i++;
                if (i >= regex.length) throw new PatternSyntaxExceptionClass("Unexpected internal error", regex, i);
                const n = regex.charAt(i);
                switch (n) {
                    case "Q": {
                        let end = regex.indexOf("\\E", i + 1);
                        if (end < 0) end = regex.length;
                        out += PatternClass.escapeLiteral(regex.substring(i + 1, end));
                        i = Math.min(end + 1, regex.length);
                        break;
                    }
                    case "E": break;
                    case "A": out += "(?<![\\s\\S])"; break;
                    case "z": out += "(?![\\s\\S])"; break;
                    case "Z": out += "(?=\\n?(?![\\s\\S]))"; break;
                    case "h": out += inClass ? " \\t\\xA0\\u1680\\u2000-\\u200a\\u202f\\u205f\\u3000" : "[ \\t\\xA0\\u1680\\u2000-\\u200a\\u202f\\u205f\\u3000]"; break;
                    case "R": out += "(?:\\r\\n|[\\n\\x0B\\f\\r\\x85\\u2028\\u2029])"; break;
                    case "p": case "P": {
                        let name: string;
                        if (regex.charAt(i + 1) == "{") {
                            const end = regex.indexOf("}", i);
                            if (end < 0) throw new PatternSyntaxExceptionClass("Unclosed character family", regex, regex.length - 1);
                            name = regex.substring(i + 2, end);
                            i = end;
                        } else {
                            name = regex.charAt(i + 1);
                            i++;
                        }
                        name = name.replace(/^Is(?=Alphabetic|Digit)/, "Is").replace(/^(Is|In)(?!Alphabetic|Digit)/, "");
                        const set = PatternClass.posix[name] ?? PatternClass.posix["Is" + name];
                        if (set == null) throw new PatternSyntaxExceptionClass("Unknown character property name {" + name + "}", regex, i);
                        if (inClass) {
                            if (n == "P") throw new PatternSyntaxExceptionClass("Negated property inside a character class isn't supported", regex, i);
                            out += set;
                        } else {
                            out += (n == "P" ? "[^" : "[") + set + "]";
                        }
                        break;
                    }
                    default: out += "\\" + n;
                }
                continue;
            }

            if (inClass) {
                if (c == "]") { inClass = false; out += c; }
                else if (c == "[") out += "\\[";
                else out += c;
                continue;
            }

            switch (c) {
                case "[":
                    inClass = true;
                    out += c;
                    if (regex.charAt(i + 1) == "^") { out += "^"; i++; }
                    if (regex.charAt(i + 1) == "]") { out += "\\]"; i++; }
                    break;
                case "$": out += END; break;
                case "*": case "?": case "+":
                    if (wasQuantifier) {
                        if (c != "+") out += c;                        // "+" after a quantifier is possessive: dropped; "?" is lazy
                    } else {
                        out += c;
                        afterQuantifier = true;
                    }
                    break;
                case "{": {
                    const m = /^\{\d+(,\d*)?\}/.exec(regex.substring(i));
                    if (m) {
                        out += m[0];
                        i += m[0].length - 1;
                        afterQuantifier = true;
                    } else {
                        out += "\\{";
                    }
                    break;
                }
                case "(":
                    if (regex.charAt(i + 1) == "?") {
                        const m = /^\(\?([idmsuxU]*)(?:-([idmsuxU]*))?([:)])/.exec(regex.substring(i));
                        if (m && (m[1] || m[2] != null)) {
                            for (const f of m[1]) {
                                if (f == "i") addFlag("i");
                                else if (f == "m") addFlag("m");
                                else if (f == "s") addFlag("s");
                                else if (f == "x") comments = true;
                            }
                            out += m[3] == ":" ? "(?:" : "";
                            i += m[0].length - 1;
                        } else if (regex.charAt(i + 2) == ">") {       // atomic group
                            out += "(?:";
                            i += 2;
                        } else {
                            out += "(";
                        }
                    } else {
                        out += c;
                    }
                    break;
                case " ": case "\t": case "\n": case "\r": case "\f":
                    if (!comments) out += c;
                    break;
                case "#":
                    if (comments) {
                        while (i + 1 < regex.length && regex.charAt(i + 1) != "\n") i++;
                    } else out += c;
                    break;
                default: out += c;
            }
        }

        if (inClass) throw new PatternSyntaxExceptionClass("Unclosed character class", regex, regex.length - 1);

        // $ in java: end of input or before a final line terminator; with MULTILINE before every line terminator
        out = out.split(END).join(jsFlags.indexOf("m") >= 0 ? "$" : "(?=\\n?(?![\\s\\S]))");
        return { source: out, flags: jsFlags };
    }
}
