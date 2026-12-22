import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction";
import { Thread } from "../../../../common/interpreter/Thread";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { ObjectClass, StringClass } from "../javalang/ObjectClassStringClass";
import { StringFormatHelper } from "./StringFormatHelper";
import { doubleToString, floatToString } from "../primitiveTypes/JavaNumberToString";
import { SystemClassKeys } from "../../../types/RuntimeNames";

export class PrintStreamClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class PrintStream extends Object", comment: JRC.PrintStreamClassComment },
        { type: "method", signature: "void print(char c)", java: PrintStreamClass.prototype._mj$print$void$char, comment: JRC.PrintStreamPrintComment},
        { type: "method", signature: "void print(string text)", java: PrintStreamClass.prototype._mj$print$void$string, comment: JRC.PrintStreamPrintComment},
        { type: "method", signature: "void print(int number)", java: PrintStreamClass.prototype._mj$print$void$int, comment: JRC.PrintStreamPrintComment},
        { type: "method", signature: "void print(long number)", java: PrintStreamClass.prototype._mj$print$void$int, comment: JRC.PrintStreamPrintComment},
        { type: "method", signature: "void print(float number)", java: PrintStreamClass.prototype._mj$print$void$float, comment: JRC.PrintStreamPrintComment},
        { type: "method", signature: "void print(double number)", java: PrintStreamClass.prototype._mj$print$void$double, comment: JRC.PrintStreamPrintComment},
        { type: "method", signature: "void print(boolean b)", java: PrintStreamClass.prototype._mj$print$void$boolean, comment: JRC.PrintStreamPrintComment},
        { type: "method", signature: "void print(char[] chars)", java: PrintStreamClass.prototype._mj$print$void$char_I, comment: JRC.PrintStreamPrintComment},
        { type: "method", signature: "void print(Object o)", java: PrintStreamClass.prototype._mj$print$void$Object, comment: JRC.PrintStreamPrintComment},
        { type: "method", signature: "void println(char c)", java: PrintStreamClass.prototype._mj$println$void$char, comment: JRC.PrintStreamPrintlnComment},
        { type: "method", signature: "void println(string text)", java: PrintStreamClass.prototype._mj$println$void$string, comment: JRC.PrintStreamPrintlnComment},
        { type: "method", signature: "void println(int number)", java: PrintStreamClass.prototype._mj$println$void$int, comment: JRC.PrintStreamPrintlnComment},
        { type: "method", signature: "void println(long number)", java: PrintStreamClass.prototype._mj$println$void$int, comment: JRC.PrintStreamPrintlnComment},
        { type: "method", signature: "void println(float number)", java: PrintStreamClass.prototype._mj$println$void$float, comment: JRC.PrintStreamPrintlnComment},
        { type: "method", signature: "void println(double number)", java: PrintStreamClass.prototype._mj$println$void$double, comment: JRC.PrintStreamPrintlnComment},
        { type: "method", signature: "void println(boolean b)", java: PrintStreamClass.prototype._mj$println$void$boolean, comment: JRC.PrintStreamPrintlnComment},
        { type: "method", signature: "void println(char[] chars)", java: PrintStreamClass.prototype._mj$println$void$char_I, comment: JRC.PrintStreamPrintlnComment},
        { type: "method", signature: "void println(Object o)", java: PrintStreamClass.prototype._mj$println$void$Object, comment: JRC.PrintStreamPrintlnComment},
        { type: "method", signature: "void println()", java: PrintStreamClass.prototype._mj$println$void$, comment: JRC.PrintStreamPrintlnComment2},
        { type: "method", signature: "void printf(String format, Object... args)", java: PrintStreamClass.prototype._mj$printf$void$String$Object_I, comment: JRC.PrintStreamPrintfComment},
    ];

    static type: NonPrimitiveType;

    // Generated code calls these methods with the java calling convention, but without callback (they don't call
    // java methods). Values which are null: see doubleToString

    _mj$print$void$char(t: Thread, callback: CallbackFunction, c: string) {
        this.#print(t, callback, c, false);
    }

    _mj$print$void$string(t: Thread, callback: CallbackFunction, text: string | null) {
        this.#print(t, callback, text ?? "null", false);
    }

    _mj$print$void$int(t: Thread, callback: CallbackFunction, n: number | null) {
        this.#print(t, callback, n == null ? "null" : "" + n, false);
    }

    _mj$print$void$float(t: Thread, callback: CallbackFunction, n: number | null) {
        this.#print(t, callback, floatToString(n), false);
    }

    _mj$print$void$double(t: Thread, callback: CallbackFunction, n: number | null) {
        this.#print(t, callback, doubleToString(n), false);
    }

    _mj$print$void$boolean(t: Thread, callback: CallbackFunction, b: boolean | null) {
        this.#print(t, callback, b == null ? "null" : "" + b, false);
    }

    _mj$print$void$char_I(t: Thread, callback: CallbackFunction, chars: string[] | null) {
        this.#print(t, callback, PrintStreamClass.#charsToString(t, chars), false);
    }

    _mj$println$void$(t: Thread, callback: CallbackFunction) {
        this.#print(t, callback, "", true);
    }

    _mj$println$void$char(t: Thread, callback: CallbackFunction, c: string) {
        this.#print(t, callback, c, true);
    }

    _mj$println$void$string(t: Thread, callback: CallbackFunction, text: string | null) {
        this.#print(t, callback, text ?? "null", true);
    }

    _mj$println$void$int(t: Thread, callback: CallbackFunction, n: number | null) {
        this.#print(t, callback, n == null ? "null" : "" + n, true);
    }

    _mj$println$void$float(t: Thread, callback: CallbackFunction, n: number | null) {
        this.#print(t, callback, floatToString(n), true);
    }

    _mj$println$void$double(t: Thread, callback: CallbackFunction, n: number | null) {
        this.#print(t, callback, doubleToString(n), true);
    }

    _mj$println$void$boolean(t: Thread, callback: CallbackFunction, b: boolean | null) {
        this.#print(t, callback, b == null ? "null" : "" + b, true);
    }

    _mj$println$void$char_I(t: Thread, callback: CallbackFunction, chars: string[] | null) {
        this.#print(t, callback, PrintStreamClass.#charsToString(t, chars), true);
    }

    #print(t: Thread, callback: CallbackFunction, text: string, newLine: boolean) {
        if (newLine) {
            t.println(text, undefined);
        } else {
            t.print(text, undefined);
        }
        if (callback) callback();
    }

    /** as in java, print(char[]) throws a NullPointerException if the array is null (print(Object) would print "null") */
    static #charsToString(t: Thread, chars: string[] | null): string {
        if (chars == null) throw new t.classes[SystemClassKeys.NullPointerException]();
        return chars.join("");
    }

    _mj$println$void$Object(t: Thread, callback: CallbackFunction, n: ObjectClass){
        if(n == null){
            t.println("null", undefined);
            if(callback) callback();
            return;
        } else {
            n._mj$toString$String$(t, () => {
                let str = t.s.pop() as StringClass;
                if(str == null){
                    t.println("null", undefined);
                } else {
                    t.println(str.value, undefined);
                }
                if(callback) callback();
                return;
            });
        }
    }

    _mj$printf$void$String$Object_I(t: Thread, callback: CallbackFunction, format: StringClass, args: ObjectClass[]){
        StringFormatHelper.format(t, format == null ? null : format.value, args, (result) => {
            t.print(result, undefined);
            if(callback) callback();
        });
    }

    _mj$print$void$Object(t: Thread, callback: CallbackFunction, n: ObjectClass){
        if(n == null){
            t.print("null", undefined);
            if(callback) callback();
            return;
        } else {
            n._mj$toString$String$(t, () => {
                let str = t.s.pop() as StringClass;
                if(str == null){
                    t.print("null", undefined);
                } else {
                    t.print(str.value, undefined);
                }
                if(callback) callback();
                return;
            });
        }
    }


}

export class SystemClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class System extends Object", comment: JRC.SystemClassComment },
        { type: "field", signature: "static PrintStream out", comment: JRC.SystemOutComment},
        { type: "method", signature: "static void exit(int status)", java: SystemClass._mj$exit$void$int, comment: JRC.SystemExitComment },
        { type: "method", signature: "static int currentTimeMillis()", native: SystemClass._currentTimeMillis, comment: JRC.SystemCurrentTimeMillisComment },
        { type: "method", signature: "static long nanoTime()", native: SystemClass._currentTimeNano, comment: JRC.SystemNanoTimeComment },
    ];

    static type: NonPrimitiveType;
    static deltaTimeMillis: number = 0;   // when using WebSocket then the Server sends time synchronization
    static out = new PrintStreamClass();

    static _mj$exit$void$int(t: Thread, status: number){
        t.scheduler.interpreter.exit(status);
    }

    /**
     * Deliberately int (not long as in java), so that student programs may store it in an int variable.
     * Therefore the value has to stay in int range, otherwise int arithmetic on it wraps around (e.g.
     * System.currentTimeMillis() - lastTime is negative): milliseconds since page load; after
     * synchronizeToServerTimeMillis the server's time modulo 2^31, which is the same on all clients.
     */
    static _currentTimeMillis(){
        return Math.floor(performance.now() + SystemClass.deltaTimeMillis) % 2147483648;
    }

    static _currentTimeNano(){
        return Math.round(performance.now() * 1e6) + SystemClass.deltaTimeMillis * 1e6;
    }

    static synchronizeToServerTimeMillis(serverTimeMillis: number){
        SystemClass.deltaTimeMillis = serverTimeMillis - performance.now();
    }



}


