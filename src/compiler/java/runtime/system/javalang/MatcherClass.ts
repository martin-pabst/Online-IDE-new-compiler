import { InterpreterMessages } from "../../../../common/language/InterpreterMessages.ts";
import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { IllegalArgumentExceptionClass } from "./IllegalArgumentException.ts";
import { IllegalStateExceptionClass } from "./IllegalStateException.ts";
import { IndexOutOfBoundsExceptionClass } from "./IndexOutOfBoundsExceptionClass.ts";
import { NullPointerExceptionClass } from "./NullPointerExceptionClass.ts";
import { ObjectClass, StringClass } from "./ObjectClassStringClass";
import type { PatternClass } from "./PatternClass";
import { StringMethods } from "./StringMethods.ts";
import type { Thread } from "../../../../common/interpreter/Thread";
import type { CallbackFunction } from "../../../../common/interpreter/StepFunction";

/** java.util.regex.Matcher; created by Pattern.matcher(input) */
export class MatcherClass extends ObjectClass {

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Matcher extends Object", comment: JRC.MatcherClassComment },

        { type: "method", signature: "public boolean matches()", native: MatcherClass.prototype._matches, comment: JRC.MatcherMatchesComment },
        { type: "method", signature: "public boolean lookingAt()", native: MatcherClass.prototype._lookingAt, comment: JRC.MatcherLookingAtComment },
        { type: "method", signature: "public boolean find()", native: MatcherClass.prototype._find, comment: JRC.MatcherFindComment },
        { type: "method", signature: "public boolean find(int start)", native: MatcherClass.prototype._findFrom, comment: JRC.MatcherFindFromComment },

        { type: "method", signature: "public string group()", native: MatcherClass.prototype._group, comment: JRC.MatcherGroupComment },
        { type: "method", signature: "public string group(int group)", native: MatcherClass.prototype._group, comment: JRC.MatcherGroupIndexComment },
        { type: "method", signature: "public string group(string name)", native: MatcherClass.prototype._groupByName, comment: JRC.MatcherGroupNameComment },
        { type: "method", signature: "public int groupCount()", native: MatcherClass.prototype._groupCount, comment: JRC.MatcherGroupCountComment },
        { type: "method", signature: "public int start()", native: MatcherClass.prototype._start, comment: JRC.MatcherStartComment },
        { type: "method", signature: "public int start(int group)", native: MatcherClass.prototype._start, comment: JRC.MatcherStartGroupComment },
        { type: "method", signature: "public int start(string name)", native: MatcherClass.prototype._startByName, comment: JRC.MatcherStartGroupComment },
        { type: "method", signature: "public int end()", native: MatcherClass.prototype._end, comment: JRC.MatcherEndComment },
        { type: "method", signature: "public int end(int group)", native: MatcherClass.prototype._end, comment: JRC.MatcherEndGroupComment },
        { type: "method", signature: "public int end(string name)", native: MatcherClass.prototype._endByName, comment: JRC.MatcherEndGroupComment },

        { type: "method", signature: "public Matcher reset()", native: MatcherClass.prototype._reset, comment: JRC.MatcherResetComment },
        { type: "method", signature: "public Matcher reset(string input)", native: MatcherClass.prototype._resetInput, comment: JRC.MatcherResetInputComment },
        { type: "method", signature: "public string replaceAll(string replacement)", native: MatcherClass.prototype._replaceAll, comment: JRC.MatcherReplaceAllComment },
        { type: "method", signature: "public string replaceFirst(string replacement)", native: MatcherClass.prototype._replaceFirst, comment: JRC.MatcherReplaceFirstComment },
        { type: "method", signature: "public boolean hitEnd()", native: MatcherClass.prototype._hitEnd, comment: JRC.MatcherHitEndComment },
        { type: "method", signature: "public Pattern pattern()", native: MatcherClass.prototype._pattern, comment: JRC.MatcherPatternComment },
        { type: "method", signature: "public String toString()", java: MatcherClass.prototype._mj$toString$String$, comment: JRC.objectToStringComment },
    ]

    static type: NonPrimitiveType;

    /** last successful match, null if there is none (before the first search, after a failed one, after reset) */
    private current: RegExpExecArray | null = null;
    private nextFindIndex: number = 0;
    private reachedEnd: boolean = false;

    constructor(private patternObject: PatternClass, private text: string) {
        super();
    }

    _matches(): boolean {
        const re = this.patternObject.getRegExp("matches");
        re.lastIndex = 0;
        return this.setMatch(re.exec(this.text), true);
    }

    _lookingAt(): boolean {
        const re = this.patternObject.getRegExp("lookingAt");
        re.lastIndex = 0;
        return this.setMatch(re.exec(this.text), false);
    }

    /** continues after the previous match; after an empty match one character further, as java does */
    _find(): boolean {
        if (this.nextFindIndex > this.text.length) {
            this.current = null;
            this.reachedEnd = true;
            return false;
        }
        const re = this.patternObject.getRegExp("find");
        re.lastIndex = this.nextFindIndex;
        return this.setMatch(re.exec(this.text), false);
    }

    _findFrom(start: number): boolean {
        if (start < 0 || start > this.text.length) throw new IndexOutOfBoundsExceptionClass("Illegal start index");
        this._reset();
        this.nextFindIndex = start;
        return this._find();
    }

    _group(group: number = 0): string | null {
        const m = this.matchOrThrow();
        if (group < 0 || group > this.patternObject.getGroupCount()) throw new IndexOutOfBoundsExceptionClass("No group " + group);
        return m[group] ?? null;
    }

    _groupByName(name: string): string | null {
        const m = this.matchOrThrow();
        this.checkGroupName(m, name);
        return m.groups![name] ?? null;
    }

    _groupCount(): number {
        return this.patternObject.getGroupCount();
    }

    _start(group: number = 0): number {
        return this.indicesOfGroup(group)?.[0] ?? -1;
    }

    _end(group: number = 0): number {
        return this.indicesOfGroup(group)?.[1] ?? -1;
    }

    _startByName(name: string): number {
        return this.indicesOfName(name)?.[0] ?? -1;
    }

    _endByName(name: string): number {
        return this.indicesOfName(name)?.[1] ?? -1;
    }

    _reset(): MatcherClass {
        this.current = null;
        this.nextFindIndex = 0;
        this.reachedEnd = false;
        return this;
    }

    _resetInput(input: string): MatcherClass {
        if (input == null) throw new NullPointerExceptionClass(InterpreterMessages.NullPointerException());
        this.text = input;
        return this._reset();
    }

    _replaceAll(replacement: string): string {
        return this.replace(replacement, true);
    }

    _replaceFirst(replacement: string): string {
        return this.replace(replacement, false);
    }

    _hitEnd(): boolean {
        return this.reachedEnd;
    }

    _pattern(): PatternClass {
        return this.patternObject;
    }

    _mj$toString$String$(t: Thread, callback: CallbackFunction) {
        const m = this.current;
        t.s.push(new StringClass("java.util.regex.Matcher[pattern=" + this.patternObject._pattern() + " region=0," + this.text.length +
            " lastmatch=" + (m ? m[0] : "") + "]"));
        if (callback) callback();
    }

    private setMatch(m: RegExpExecArray | null, wholeInput: boolean): boolean {
        this.current = m;
        if (m == null) {
            this.reachedEnd = true;
            this.nextFindIndex = this.text.length + 1;
            return false;
        }
        const end = m.indices![0][1];
        this.reachedEnd = end == this.text.length;
        this.nextFindIndex = end == m.index ? end + 1 : end;
        return true;
    }

    private matchOrThrow(): RegExpExecArray {
        if (this.current == null) throw new IllegalStateExceptionClass(JRC.MatcherNoMatchFoundException());
        return this.current;
    }

    private checkGroupName(m: RegExpExecArray, name: string) {
        if (name == null) throw new NullPointerExceptionClass(InterpreterMessages.NullPointerException());
        if (!m.groups || !(name in m.groups)) throw new IllegalArgumentExceptionClass("No group with name <" + name + ">");
    }

    private indicesOfGroup(group: number): [number, number] | undefined {
        const m = this.matchOrThrow();
        if (group < 0 || group > this.patternObject.getGroupCount()) throw new IndexOutOfBoundsExceptionClass("No group " + group);
        return m.indices![group];
    }

    private indicesOfName(name: string): [number, number] | undefined {
        const m = this.matchOrThrow();
        this.checkGroupName(m, name);
        return m.indices!.groups![name];
    }

    /** the matcher is reset first and, as in java, the replacement knows $n, ${name} and \ */
    private replace(replacement: string, all: boolean): string {
        if (replacement == null) throw new NullPointerExceptionClass(InterpreterMessages.NullPointerException());
        this._reset();
        const re = this.patternObject.getRegExp("replace");
        re.lastIndex = 0;
        let first = true;
        return this.text.replace(re, (...args: any[]) => {
            // arguments: match, groups 1 ... n, offset, whole string and, if the regex has named groups, an object with them
            const namedGroups = typeof args[args.length - 1] == "object" ? args.pop() : undefined;
            if (!all && !first) return args[0];
            first = false;
            return StringMethods.expandReplacement(replacement, args.slice(0, args.length - 2), namedGroups);
        });
    }
}
