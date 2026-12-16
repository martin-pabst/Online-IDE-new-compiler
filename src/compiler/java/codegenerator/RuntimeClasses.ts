import type { CallbackFunction, Klass } from "../../common/interpreter/StepFunction";
import type { Thread } from "../../common/interpreter/Thread";
import type { JavaClass } from "../types/JavaClass";
import type { JavaMethod } from "../types/JavaMethod";
import { Helpers } from "./Helpers";

/**
 * Helpers which build or change runtime classes (the javascript classes of the java types) and need no state of the
 * code generator.
 */

/**
 * Builds the runtime class of a lambda function or an anonymous class. Its constructor stores the enclosing object
 * (lambda functions only: for anonymous classes the java constructor does this) and the values of the local variables
 * of the enclosing method which the methods read. Which variables these are is only known after the methods have
 * been compiled: the caller fills the returned array of field names then.
 * @returns names of the fields for the values of the captured variables, in the order of the constructor's arguments
 */
export function buildCapturingRuntimeClass(klass: JavaClass, withOuterObject: boolean): string[] {
    const capturedFields: string[] = [];

    klass.runtimeClass = class extends klass.getExtends()!.runtimeClass! {
        static type = klass;

        constructor(...args: any[]) {
            super();
            if (withOuterObject) this[Helpers.outerClassAttributeIdentifier] = args.shift();
            capturedFields.forEach((name, i) => this[name] = args[i]);
        }
    };

    return capturedFields;
}

/**
 * Stores function stubs in the runtime class which call method with the java calling convention: they push this and
 * the arguments onto the stack and push the method's program. Static methods have no callback parameter.
 * Instance methods get the stub under their runtime name, their own internal name and their bridge names:
 * - the runtime name differs from the own internal name if the method took over the name of an overridden or
 *   implemented method with other return type, e.g. MyBox<T> self() implementing Box<T> self() of interface Box<T>.
 *   Calls of the method itself may use its own name, too;
 * - bridge names: e.g. a method with covariant return type which overrides a base class method and implements an
 *   interface method.
 * @param isEmpty is the method body empty? See ActorClass._registerListeners
 */
export function installJavaStubs(runtimeClass: Klass, method: JavaMethod, isEmpty: boolean) {
    if (method.isStatic) {
        runtimeClass[method.getRuntimeName("java")] = function (this: any, __t: Thread, ...parameters: any) {
            __t.s.push(this, ...parameters);
            __t.pushProgram(method.program!);
        };
        return;
    }

    const stub = function (this: any, __t: Thread, __callback: CallbackFunction, ...parameters: any) {
        __t.s.push(this, ...parameters);
        __t.pushProgram(method.program!, __callback);
    };
    stub["isEmpty"] = isEmpty;

    for (const name of [method.getRuntimeName("java"), method.getInternalName("java"), ...method.getBridgeInternalJavaNames()]) {
        runtimeClass.prototype[name] = stub;
    }
}
