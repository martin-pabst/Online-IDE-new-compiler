import {
    API_TYPE_VALUES, ARRAY_KEY, JAVA_API_NAMES, NODE_NAMES_KEY, START_KEY, VisualDebuggerApi, VisualDebuggerApiError, VisualDebuggerApiMethod
} from "../../../../common/debugger/visual/VisualDebuggerApi";
import type { VisualDebuggerConfiguration } from "../../../../common/debugger/visual/VisualDebuggerConfiguration";
import { checkMarkCall, RibbonCorner, VisualDebuggerMarkMethod } from "../../../../common/debugger/visual/VisualDebuggerMarks";
import { VDM } from "../../../../common/debugger/visual/VisualDebuggerMessages";
import type { Interpreter } from "../../../../common/interpreter/Interpreter";
import type { Thread } from "../../../../common/interpreter/Thread";
import { lm } from "../../../../../tools/language/LanguageManager";
import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { IllegalArgumentExceptionClass } from "./IllegalArgumentException";
import { IllegalStateExceptionClass } from "./IllegalStateException";
import { ObjectClass } from "./ObjectClassStringClass";

/** configuration the current program run builds, values it has passed (datasource key -> value) */
type ProgramState = { api: VisualDebuggerApi, values: Record<string, any> };

/** one per interpreter (IDE instance), forgotten when the next program starts */
const programStates: WeakMap<Interpreter, ProgramState> = new WeakMap();

/** declaration of a constant with the name of a corner */
function cornerConstant(identifier: string, corner: RibbonCorner): LibraryDeclarations[number] {
    return {
        type: "field", signature: "public static final string " + identifier, template: `"${corner}"`, constantValue: corner,
        comment: JRC.visualDebuggerCornerComment
    };
}

/**
 * Class VisualDebugger: static methods with which programs configure the visual debugger by method chaining, e.g.
 *
 *     VisualDebugger.setType(VisualDebugger.arrayType).setArrayExpression("numbers").addIndexExpressions("i", "j");
 *
 * Each method returns null: the next method of the chain is a static method called via an expression (see
 * TermCodeGenerator.invokeMethod). The configuration is built by VisualDebuggerApi. Where no visual debugger is shown
 * (test runner, console without running program) the calls are checked, but have no effect.
 *
 * Further methods mark objects of the object graph and elements of the array resp. nodes and edges of the adjacency
 * matrix (see VisualDebuggerMarks), e.g.
 *
 *     VisualDebugger.setObjectBorder(node, 0xff0000).addObjectRibbon(node, 0x0000ff, VisualDebugger.topLeft);
 */
export class VisualDebuggerClass extends ObjectClass {

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class VisualDebugger extends Object", comment: JRC.visualDebuggerClassComment },
        { type: "field", signature: "public static final string arrayType", template: `"${API_TYPE_VALUES.array}"`, constantValue: API_TYPE_VALUES.array, comment: JRC.visualDebuggerArrayTypeComment },
        { type: "field", signature: "public static final string objectType", template: `"${API_TYPE_VALUES.objects}"`, constantValue: API_TYPE_VALUES.objects, comment: JRC.visualDebuggerObjectTypeComment },
        { type: "field", signature: "public static final string adjacencyMatrixType", template: `"${API_TYPE_VALUES.adjacencyMatrix}"`, constantValue: API_TYPE_VALUES.adjacencyMatrix, comment: JRC.visualDebuggerAdjacencyMatrixTypeComment },
        cornerConstant("topLeft", "top-left"),
        cornerConstant("topRight", "top-right"),
        cornerConstant("bottomLeft", "bottom-left"),
        cornerConstant("bottomRight", "bottom-right"),

        { type: "method", signature: "public static VisualDebugger setType(string type)", java: VisualDebuggerClass._mj$setType$VisualDebugger$string, comment: JRC.visualDebuggerSetTypeComment },
        { type: "method", signature: "public static VisualDebugger setArrayExpression(string expression)", java: VisualDebuggerClass._mj$setArrayExpression$VisualDebugger$string, comment: JRC.visualDebuggerSetArrayExpressionComment },
        { type: "method", signature: "public static VisualDebugger setArray(Object array)", java: VisualDebuggerClass._mj$setArray$VisualDebugger$Object, comment: JRC.visualDebuggerSetArrayComment },
        { type: "method", signature: "public static VisualDebugger addIndexExpressions(string... expressions)", java: VisualDebuggerClass._mj$addIndexExpressions$VisualDebugger$string_I, comment: JRC.visualDebuggerAddIndexExpressionsComment },
        { type: "method", signature: "public static VisualDebugger addIndexExpression(string expression, int dimension)", java: VisualDebuggerClass._mj$addIndexExpression$VisualDebugger$string$int, comment: JRC.visualDebuggerAddIndexExpressionComment },
        { type: "method", signature: "public static VisualDebugger addTempValueExpressions(string... expressions)", java: VisualDebuggerClass._mj$addTempValueExpressions$VisualDebugger$string_I, comment: JRC.visualDebuggerAddTempValueExpressionsComment },
        { type: "method", signature: "public static VisualDebugger setStartObjectExpression(string expression)", java: VisualDebuggerClass._mj$setStartObjectExpression$VisualDebugger$string, comment: JRC.visualDebuggerSetStartObjectExpressionComment },
        { type: "method", signature: "public static VisualDebugger setStartObject(Object startObject)", java: VisualDebuggerClass._mj$setStartObject$VisualDebugger$Object, comment: JRC.visualDebuggerSetStartObjectComment },
        { type: "method", signature: "public static VisualDebugger addReferenceExpression(string expression)", java: VisualDebuggerClass._mj$addReferenceExpression$VisualDebugger$string, comment: JRC.visualDebuggerAddReferenceExpressionComment },
        { type: "method", signature: "public static VisualDebugger setMaxDepth(int maxDepth)", java: VisualDebuggerClass._mj$setMaxDepth$VisualDebugger$int, comment: JRC.visualDebuggerSetMaxDepthComment },
        { type: "method", signature: "public static VisualDebugger setNodeNames(string[] names)", java: VisualDebuggerClass._mj$setNodeNames$VisualDebugger$string_I, comment: JRC.visualDebuggerSetNodeNamesComment },

        { type: "method", signature: "public static VisualDebugger setObjectBorder(Object object, int color)", java: VisualDebuggerClass._mj$setObjectBorder$VisualDebugger$Object$int, comment: JRC.visualDebuggerSetObjectBorderComment },
        { type: "method", signature: "public static VisualDebugger addObjectRibbon(Object object, int color, string corner)", java: VisualDebuggerClass._mj$addObjectRibbon$VisualDebugger$Object$int$string, comment: JRC.visualDebuggerAddObjectRibbonComment },
        { type: "method", signature: "public static VisualDebugger removeObjectBorder(Object object)", java: VisualDebuggerClass._mj$removeObjectBorder$VisualDebugger$Object, comment: JRC.visualDebuggerRemoveObjectBorderComment },
        { type: "method", signature: "public static VisualDebugger removeObjectRibbon(Object object, string corner)", java: VisualDebuggerClass._mj$removeObjectRibbon$VisualDebugger$Object$string, comment: JRC.visualDebuggerRemoveObjectRibbonComment },
        { type: "method", signature: "public static VisualDebugger setArrayElementsBorder(int indexFrom, int indexTo, int color)", java: VisualDebuggerClass._mj$setArrayElementsBorder$VisualDebugger$int$int$int, comment: JRC.visualDebuggerSetArrayElementsBorderComment },
        { type: "method", signature: "public static VisualDebugger fillArrayElements(int indexFrom, int indexTo, int color)", java: VisualDebuggerClass._mj$fillArrayElements$VisualDebugger$int$int$int, comment: JRC.visualDebuggerFillArrayElementsComment },
        { type: "method", signature: "public static VisualDebugger setArrayElementsBorder2D(int index1, int index2, int color)", java: VisualDebuggerClass._mj$setArrayElementsBorder2D$VisualDebugger$int$int$int, comment: JRC.visualDebuggerSetArrayElementsBorder2DComment },
        { type: "method", signature: "public static VisualDebugger fillArrayElements2D(int index1, int index2, int color)", java: VisualDebuggerClass._mj$fillArrayElements2D$VisualDebugger$int$int$int, comment: JRC.visualDebuggerFillArrayElements2DComment },
        { type: "method", signature: "public static VisualDebugger removeBorderFromArrayElements(int indexFrom, int indexTo)", java: VisualDebuggerClass._mj$removeBorderFromArrayElements$VisualDebugger$int$int, comment: JRC.visualDebuggerRemoveBorderFromArrayElementsComment },
        { type: "method", signature: "public static VisualDebugger removeFillFromArrayElements(int indexFrom, int indexTo)", java: VisualDebuggerClass._mj$removeFillFromArrayElements$VisualDebugger$int$int, comment: JRC.visualDebuggerRemoveFillFromArrayElementsComment },
        { type: "method", signature: "public static VisualDebugger removeBorderFromArrayElements2D(int index1, int index2)", java: VisualDebuggerClass._mj$removeBorderFromArrayElements2D$VisualDebugger$int$int, comment: JRC.visualDebuggerRemoveBorderFromArrayElements2DComment },
        { type: "method", signature: "public static VisualDebugger removeFillFromArrayElements2D(int index1, int index2)", java: VisualDebuggerClass._mj$removeFillFromArrayElements2D$VisualDebugger$int$int, comment: JRC.visualDebuggerRemoveFillFromArrayElements2DComment },
    ];

    static type: NonPrimitiveType;

    static #programState(t: Thread): ProgramState {
        let interpreter = t.scheduler.interpreter;
        let state = programStates.get(interpreter);
        if (!state) {
            state = { api: new VisualDebuggerApi(JAVA_API_NAMES), values: {} };
            programStates.set(interpreter, state);
            interpreter.eventManager.once("resetRuntime", () => programStates.delete(interpreter));
        }
        return state;
    }

    /**
     * Changes the configuration and hands it to the visual debugger; pushes the return value null.
     * @param value value passed by the program for the datasource with this key
     */
    static #call(t: Thread, method: VisualDebuggerApiMethod, args: any[], value?: { key: string, value: any }) {
        let state = VisualDebuggerClass.#programState(t);
        let configuration: VisualDebuggerConfiguration;
        try {
            configuration = state.api.call(method, args);
        } catch (error) {
            if (!(error instanceof VisualDebuggerApiError)) throw error;
            let message = VDM.bilingual(error.text);
            throw error.kind == "type" ? new IllegalStateExceptionClass(message) : new IllegalArgumentExceptionClass(message);
        }
        if (method == "setType") state.values = {};
        if (value) state.values[value.key] = value.value;
        t.scheduler.interpreter.getMain()?.getDebugger()?.visualDebugger?.configureFromProgram(JSON.stringify(configuration), { ...state.values });
        t.s.push(null);
    }

    static _mj$setType$VisualDebugger$string(t: Thread, type: string) {
        VisualDebuggerClass.#call(t, "setType", [type]);
    }

    static _mj$setArrayExpression$VisualDebugger$string(t: Thread, expression: string) {
        VisualDebuggerClass.#call(t, "setArrayExpression", [expression]);
    }

    static _mj$setArray$VisualDebugger$Object(t: Thread, array: any) {
        if (!Array.isArray(array)) {
            throw new IllegalArgumentExceptionClass(array == null
                ? lm({ "de": "VisualDebugger.setArray: Das Array darf nicht null sein.", "en": "VisualDebugger.setArray: The array must not be null." })
                : lm({ "de": "VisualDebugger.setArray: Der übergebene Wert ist kein Array.", "en": "VisualDebugger.setArray: The value passed is no array." }));
        }
        VisualDebuggerClass.#call(t, "setArray", [], { key: ARRAY_KEY, value: array });
    }

    static _mj$addIndexExpressions$VisualDebugger$string_I(t: Thread, expressions: string[]) {
        VisualDebuggerClass.#call(t, "addIndexExpressions", [expressions ?? []]);
    }

    static _mj$addIndexExpression$VisualDebugger$string$int(t: Thread, expression: string, dimension: number) {
        VisualDebuggerClass.#call(t, "addIndexExpression", [expression, dimension]);
    }

    static _mj$addTempValueExpressions$VisualDebugger$string_I(t: Thread, expressions: string[]) {
        VisualDebuggerClass.#call(t, "addTempValueExpressions", [expressions ?? []]);
    }

    static _mj$setStartObjectExpression$VisualDebugger$string(t: Thread, expression: string) {
        VisualDebuggerClass.#call(t, "setStartObjectExpression", [expression]);
    }

    static _mj$setStartObject$VisualDebugger$Object(t: Thread, startObject: any) {
        if (startObject === null || startObject === undefined) {
            throw new IllegalArgumentExceptionClass(lm({
                "de": "VisualDebugger.setStartObject: Das Startobjekt darf nicht null sein.",
                "en": "VisualDebugger.setStartObject: The start object must not be null."
            }));
        }
        if (Array.isArray(startObject)) {
            throw new IllegalArgumentExceptionClass(lm({
                "de": "VisualDebugger.setStartObject: Das Startobjekt darf kein Array sein (für Arrays gibt es VisualDebugger.setArray).",
                "en": "VisualDebugger.setStartObject: The start object must not be an array (use VisualDebugger.setArray for arrays)."
            }));
        }
        VisualDebuggerClass.#call(t, "setStartObject", [], { key: START_KEY, value: startObject });
    }

    static _mj$addReferenceExpression$VisualDebugger$string(t: Thread, expression: string) {
        VisualDebuggerClass.#call(t, "addReferenceExpression", [expression]);
    }

    static _mj$setMaxDepth$VisualDebugger$int(t: Thread, maxDepth: number) {
        VisualDebuggerClass.#call(t, "setMaxDepth", [maxDepth]);
    }

    static _mj$setNodeNames$VisualDebugger$string_I(t: Thread, names: any) {
        if (!Array.isArray(names)) {
            throw new IllegalArgumentExceptionClass(lm({
                "de": "VisualDebugger.setNodeNames: Das Array der Knotennamen darf nicht null sein.",
                "en": "VisualDebugger.setNodeNames: The array of node names must not be null."
            }));
        }
        VisualDebuggerClass.#call(t, "setNodeNames", [], { key: NODE_NAMES_KEY, value: names });
    }

    /**
     * Marks an object or array elements (or removes marks); pushes the return value null.
     * @param args arguments without the object
     */
    static #mark(t: Thread, method: VisualDebuggerMarkMethod, args: any[], object?: any) {
        try {
            checkMarkCall(JAVA_API_NAMES, method, args);
        } catch (error) {
            if (!(error instanceof VisualDebuggerApiError)) throw error;
            throw new IllegalArgumentExceptionClass(VDM.bilingual(error.text));
        }
        t.scheduler.interpreter.getMain()?.getDebugger()?.visualDebugger?.markFromProgram(method, args, object);
        t.s.push(null);
    }

    static _mj$setObjectBorder$VisualDebugger$Object$int(t: Thread, object: any, color: number) {
        VisualDebuggerClass.#mark(t, "setObjectBorder", [color], object);
    }

    static _mj$addObjectRibbon$VisualDebugger$Object$int$string(t: Thread, object: any, color: number, corner: string) {
        VisualDebuggerClass.#mark(t, "addObjectRibbon", [color, corner], object);
    }

    static _mj$removeObjectBorder$VisualDebugger$Object(t: Thread, object: any) {
        VisualDebuggerClass.#mark(t, "removeObjectBorder", [], object);
    }

    static _mj$removeObjectRibbon$VisualDebugger$Object$string(t: Thread, object: any, corner: string) {
        VisualDebuggerClass.#mark(t, "removeObjectRibbon", [corner], object);
    }

    static _mj$setArrayElementsBorder$VisualDebugger$int$int$int(t: Thread, indexFrom: number, indexTo: number, color: number) {
        VisualDebuggerClass.#mark(t, "setArrayElementsBorder", [indexFrom, indexTo, color]);
    }

    static _mj$fillArrayElements$VisualDebugger$int$int$int(t: Thread, indexFrom: number, indexTo: number, color: number) {
        VisualDebuggerClass.#mark(t, "fillArrayElements", [indexFrom, indexTo, color]);
    }

    static _mj$setArrayElementsBorder2D$VisualDebugger$int$int$int(t: Thread, index1: number, index2: number, color: number) {
        VisualDebuggerClass.#mark(t, "setArrayElementsBorder2D", [index1, index2, color]);
    }

    static _mj$fillArrayElements2D$VisualDebugger$int$int$int(t: Thread, index1: number, index2: number, color: number) {
        VisualDebuggerClass.#mark(t, "fillArrayElements2D", [index1, index2, color]);
    }

    static _mj$removeBorderFromArrayElements$VisualDebugger$int$int(t: Thread, indexFrom: number, indexTo: number) {
        VisualDebuggerClass.#mark(t, "removeBorderFromArrayElements", [indexFrom, indexTo]);
    }

    static _mj$removeFillFromArrayElements$VisualDebugger$int$int(t: Thread, indexFrom: number, indexTo: number) {
        VisualDebuggerClass.#mark(t, "removeFillFromArrayElements", [indexFrom, indexTo]);
    }

    static _mj$removeBorderFromArrayElements2D$VisualDebugger$int$int(t: Thread, index1: number, index2: number) {
        VisualDebuggerClass.#mark(t, "removeBorderFromArrayElements2D", [index1, index2]);
    }

    static _mj$removeFillFromArrayElements2D$VisualDebugger$int$int(t: Thread, index1: number, index2: number) {
        VisualDebuggerClass.#mark(t, "removeFillFromArrayElements2D", [index1, index2]);
    }

}
