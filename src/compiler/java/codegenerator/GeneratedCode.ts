import { StepParams } from "../../common/interpreter/StepFunction";
import type { IRange } from "../../common/range/Range";
import type { JavaMethod } from "../types/JavaMethod";
import type { NonPrimitiveType } from "../types/NonPrimitiveType";
import type { StaticNonPrimitiveType } from "../types/StaticNonPrimitiveType";
import { javaCall, term, type Expr } from "./Expr";
import { Helpers } from "./Helpers";

/**
 * Idioms of the javascript code which the code generator emits. Each of them is spelled out only here.
 */

/** The object whose method (or constructor) is running: position 0 of the method's stack frame */
export const THIS = Helpers.elementRelativeToStackbase(0);

/** Objects of the classes annotated with @Instance("name"), by name (see CodeGenerator.compileDependencyInjectionInstance) */
export const DI_INSTANCES = `${Helpers.classes}.__di_instances`;

/**
 * Class object (runtime class) of type at runtime. The class object registry uses the path of a type as key (e.g.
 * "Outer.Inner", see JavaTypeStore.populateClassObjectRegistry), so the identifier alone doesn't find nested types.
 */
export function classObject(type: NonPrimitiveType | StaticNonPrimitiveType): string {
    const declaration = type.kind == "static" ? (<StaticNonPrimitiveType>type).nonPrimitiveType : <NonPrimitiveType>type;
    return `${Helpers.classes}["${declaration.pathAndIdentifierAsDotSeparatedString}"]`;
}

/**
 * Object of the main class of a file (see JavaRuntime.getMainObject). Code inside of the main class uses THIS instead.
 */
export function mainObject(mainClass: NonPrimitiveType): string {
    return `${Helpers.mainObject}("${mainClass.pathAndIdentifierAsDotSeparatedString}")`;
}

/**
 * First statement of the constructors of non-static inner classes: they get the enclosing object as invisible first
 * parameter (position 1 of the stack frame). Field initializers may need it, so it is stored before they run.
 */
export function storeOuterObject(): string {
    return `${THIS}.${Helpers.outerClassAttributeIdentifier} = ${Helpers.elementRelativeToStackbase(1)};\n`;
}

/**
 * Call of a java constructor on an object which already exists, for both calling conventions. The value of the
 * returned term is the object:
 * - native calling convention: the constructor is a plain javascript function which returns the object;
 * - java calling convention: the constructor runs in the following steps and pushes the object onto the stack.
 *
 * new-expressions are compiled by TermCodeGenerator.invokeConstructor instead: their arguments are terms.
 *
 * @param object javascript expression for the object
 * @param args javascript expressions for the arguments, in the order of the constructor's parameters
 * @param ofClass calls the constructor stored in the prototype of this class instead of object.<runtime name>. Needed
 *        by standard constructors: a standard constructor is a copy of a base class constructor and keeps its runtime
 *        name (copies keep their declaration), so object.<runtime name> would call the standard constructor itself.
 * @param range source position of the call
 */
export function constructorCall(object: string, constructor: JavaMethod, args: string[], ofClass?: NonPrimitiveType,
    range?: IRange): Expr {
    const native = constructor.hasImplementationWithNativeCallingConvention;
    const name = constructor.getRuntimeName(native ? "native" : "java");
    // java calling convention: thread and callback come first
    const allArgs = native ? args : [StepParams.thread, "undefined", ...args];

    const call = ofClass
        ? `${classObject(ofClass)}.prototype.${name}.call(${[object, ...allArgs].join(", ")})`
        : `${object}.${name}(${allArgs.join(", ")})`;

    return native ? term(call, undefined, range) : javaCall(term(call, undefined, range), true);
}
