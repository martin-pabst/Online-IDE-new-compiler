import type { Program } from "../../common/interpreter/Program";
import type { Klass } from "../../common/interpreter/StepFunction";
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

type StubFactory = (program: Program) => (...args: any[]) => void;

/** index: number of parameters */
const stubFactories: { instance: StubFactory[], static: StubFactory[] } = { instance: [], static: [] };

/**
 * A stub pushes this and the arguments onto the stack and pushes the method's program. At full speed, small methods are
 * executed at once instead (see StepFuser.buildLeaf). This isn't done if there's a callback: library methods call many
 * methods one after the other (e.g. comparators while sorting), each in the callback of the previous one. So many
 * javascript functions inside each other would exceed the size of javascript's call stack.
 *
 * Stubs have a fixed number of parameters, because rest parameters would create an array for each call.
 */
function getStubFactory(parameterCount: number, isStatic: boolean): StubFactory {
    const factories = isStatic ? stubFactories.static : stubFactories.instance;
    return factories[parameterCount] ??= buildStubFactory(parameterCount, isStatic);
}

function buildStubFactory(parameterCount: number, isStatic: boolean): StubFactory {
    const parameters = Array.from({ length: parameterCount }, (_, i) => "p" + i);
    const signature = ["__t", ...(isStatic ? [] : ["__callback"]), ...parameters].join(", ");
    const values = ["this", ...parameters].join(", ");

    return <StubFactory>new Function("program", `return function stub(${signature}) {
        if (__t.runsFusedSteps${isStatic ? "" : " && !__callback"}) {
            const leaf = program.leaf === undefined ? program.countCall() : program.leaf;
            if (leaf) {
                const value = leaf(__t, ${values});
                if (value !== undefined) __t.s.push(value);
                return;
            }
        }
        __t.s.push(${values});
        __t.pushProgram(program${isStatic ? "" : ", __callback"});
    }`);
}

/**
 * Stores function stubs in the runtime class which call method (whose program has to be compiled already) with the java
 * calling convention. Static methods have no callback parameter.
 * Instance methods get the stub under their runtime name, their own internal name and their bridge names:
 * - the runtime name differs from the own internal name if the method took over the name of an overridden or
 *   implemented method with other return type, e.g. MyBox<T> self() implementing Box<T> self() of interface Box<T>.
 *   Calls of the method itself may use its own name, too;
 * - bridge names: e.g. a method with covariant return type which overrides a base class method and implements an
 *   interface method.
 * @param isEmpty is the method body empty? See ActorClass._registerListeners
 */
export function installJavaStubs(runtimeClass: Klass, method: JavaMethod, isEmpty: boolean) {
    const program = method.program!;
    const stub = getStubFactory(program.numberOfParameters, method.isStatic)(program);

    if (method.isStatic) {
        runtimeClass[method.getRuntimeName("java")] = stub;
        return;
    }

    stub["isEmpty"] = isEmpty;

    for (const name of [method.getRuntimeName("java"), method.getInternalName("java"), ...method.getBridgeInternalJavaNames()]) {
        runtimeClass.prototype[name] = stub;
    }
}
