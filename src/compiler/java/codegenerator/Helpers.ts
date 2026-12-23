import { Marker } from "../../common/interpreter/StepCode.ts";
import { StepParams } from "../../common/interpreter/StepFunction.ts";
import type { IRange } from "../../common/range/Range.ts";
import type { JavaThread } from "../runtime/JavaThread.ts";

/** e.g. __t.pushProgram (type check: the method exists) */
function threadMember(name: keyof JavaThread): string {
    return StepParams.thread + "." + name;
}

/**
 * Names of the methods and fields of JavaThread which generated code uses
 */
export class Helpers {

    static classes = threadMember("classes");
    static mainObject = threadMember("mainObject");
    static replTemporaries = threadMember("replTemporaries");
    static threadStack = threadMember("s");
    static print = threadMember("print");
    static println = threadMember("println");

    static return = threadMember("return");
    static pushProgram = threadMember("pushProgram");

    static enterTry = threadMember("enterTry");
    static exitTry = threadMember("exitTry");
    static caughtException = threadMember("caughtException");
    static endFinally = threadMember("endFinally");
    static leaveByReturn = threadMember("leaveByReturn");
    static leaveByJump = threadMember("leaveByJump");
    static enterSynchronized = threadMember("enterSynchronized");
    static enterFullspeedMode = threadMember("enterFullspeedMode");
    static leaveResource = threadMember("leaveResource");

    static throwArithmeticException = threadMember("AE");
    static throwNPE = threadMember("NPE");
    static throwMatchException = threadMember("MatchE");
    static throwConcurrentModificationException = threadMember("CME");
    static checkCast = threadMember("CheckCast");
    static checkCastToArray = threadMember("CheckCastToArray");
    static stringArrayView = threadMember("StringArrayView");
    static castToStringArray = threadMember("CastToStringArray");
    static toStringArray = threadMember("ToStringArray");
    static instanceof = threadMember("Instanceof");
    static objectIfInstanceof = threadMember("ObjectIfInstanceof");

    static newArray = threadMember("newArray");
    static checkIndex = threadMember("CheckIndex");
    static missingElement = threadMember("MissingElement");

    static toString = threadMember("ToString");
    static nullstringIfNull = threadMember("NullstringIfNull");
    static doubleToString = threadMember("DoubleToString");
    static floatToString = threadMember("FloatToString");
    static primitiveStringToStringObject = threadMember("primitiveStringToStringObject");
    static stringValueOrObject = threadMember("StringValueOrObject");
    static primitiveArrayToString = threadMember("_primitiveElementOrArrayToString");
    static objectArrayToString = threadMember("_arrayOfObjectsToString");

    static assertionObservers = threadMember("assertionObservers");
    static registerCodeReached = threadMember("registerCodeReached");

    static startReplProgram = threadMember("startREPLProgram");
    static returnFromReplProgram = threadMember("returnFromREPLProgram");

    static callbackParameter = "callback";

    /** this (index 0), parameter or local variable. Gives a marker, see StepCode.ts. */
    static elementRelativeToStackbase(index: number) {
        return Marker.stackElement(index);
    }

    /** Javascript code for the function of a fine step */
    static replaceMarkers(code: string): string {
        return Marker.replace(code, index => `${StepParams.stack}[${StepParams.stackBase}${index != 0 ? " + " + index : ""}]`, "this");
    }

    /** Arguments for the position in the source code of runtime functions which throw exceptions, e.g. NPE(...) */
    static rangeArgs(range: IRange): string {
        return `${range.startLineNumber}, ${range.startColumn}, ${range.endLineNumber}, ${range.endColumn}`;
    }

    static checkNPE(object: string, range: IRange) {
        return `(${object} ?? ${Helpers.throwNPE}(${Helpers.rangeArgs(range)}))`;
    }

    static outerClassAttributeIdentifier = "__outerClass";
}
