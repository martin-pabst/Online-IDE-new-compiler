import { CallbackParameter } from "../../../common/interpreter/CallbackParameter";
import { NativeHandler } from "../../../common/interpreter/Handler";
import { Interpreter } from "../../../common/interpreter/Interpreter";
import { Marker } from "../../../common/interpreter/StepCode";
import { CallbackFunction, StepParams } from "../../../common/interpreter/StepFunction";
import { Thread } from "../../../common/interpreter/Thread";
import { Helpers } from "../../codegenerator/Helpers";
import { JRC } from "../../language/JavaRuntimeLibraryComments";
import { LibraryDeclarations } from "../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../types/NonPrimitiveType";
import type { ClassClass } from "../system/ClassClass";
import type { ExecutableInterface } from "../system/javalang/ExecutableInterface";
import { ObjectClass } from "../system/javalang/ObjectClassStringClass";
import type { ThrowableClass } from "../system/javalang/ThrowableClass";
import { DummyAssertionObserver } from "../../../common/interpreter/IAssertionObserver";

/**
 * Java wrapper class to call methods from {@link AssertionHandler}-object inside {@link Interpreter.assertionObserverList}
 */
export class AssertionsClass extends ObjectClass {

    /**
     * BEWARE: §1, §2 and §3 can be 'pop()', therefore they must NOT be inside for-loops in templates below!
     */

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Assertions extends Object" },

        // {type: "method", signature: "private Assertions()", native: AssertionsClass.prototype._emptyConstructor},
        {
            type: "method", signature: "public static void assertCodeReached(string message)",
            comment: JRC.assertCodeReachedComment(),
            template: `${Helpers.registerCodeReached}(§1)`  // §1 gets inserted by compiler magic            
        },
        {
            type: "method", signature: "public static void assertTrue(boolean condition, string message)",
            comment: JRC.assertTrueComment(),
            template: `let _y_ = §2; let _x_ = §1; for(__ao of ${Helpers.assertionObservers}){__ao.${DummyAssertionObserver.prototype.notifyOnAssertTrue.name}(${StepParams.thread}, ${Marker.step}, _x_, _y_);}`
        },
        {
            type: "method", signature: "public static void assertFalse(boolean condition, string message)",
            comment: JRC.assertFalseComment(),
            template: `let _y_ = §2; let _x_ = §1; for(__ao of ${Helpers.assertionObservers}){__ao.${DummyAssertionObserver.prototype.notifyOnAssertFalse.name}(${StepParams.thread}, ${Marker.step}, _x_, _y_);}`
        },
        {
            type: "method", signature: "public static void assertEquals(boolean expected, boolean actual, string message)",
            comment: JRC.assertEqualsComment(),
            template: `let _z_ = §3; let _y_ = §2; let _x_ = §1; for(__ao of ${Helpers.assertionObservers}){__ao.${DummyAssertionObserver.prototype.notifyOnAssertEqualsBoolean.name}(${StepParams.thread}, ${Marker.step}, _x_, _y_, _z_);}`
        },
        {
            type: "method", signature: "public static void assertEquals(byte expected, byte actual, string message)",
            comment: JRC.assertEqualsComment(),
            template: `let _z_ = §3; let _y_ = §2; let _x_ = §1; for(__ao of ${Helpers.assertionObservers}){__ao.${DummyAssertionObserver.prototype.notifyOnAssertEqualsNumber.name}(${StepParams.thread}, ${Marker.step}, _x_, _y_, _z_);}`
        },
        {
            type: "method", signature: "public static void assertEquals(int expected, int actual, string message)",
            comment: JRC.assertEqualsComment(),
            template: `let _z_ = §3; let _y_ = §2; let _x_ = §1; for(__ao of ${Helpers.assertionObservers}){__ao.${DummyAssertionObserver.prototype.notifyOnAssertEqualsNumber.name}(${StepParams.thread}, ${Marker.step}, _x_, _y_, _z_);}`
        },
        {
            type: "method", signature: "public static void assertEquals(long expected, long actual, string message)",
            comment: JRC.assertEqualsComment(),
            template: `let _z_ = §3; let _y_ = §2; let _x_ = §1; for(__ao of ${Helpers.assertionObservers}){__ao.${DummyAssertionObserver.prototype.notifyOnAssertEqualsNumber.name}(${StepParams.thread}, ${Marker.step}, _x_, _y_, _z_);}`
        },
        {
            type: "method", signature: "public static void assertEquals(double expected, double actual, string message)",
            comment: JRC.assertEqualsComment(),
            template: `let _z_ = §3; let _y_ = §2; let _x_ = §1; for(__ao of ${Helpers.assertionObservers}){__ao.${DummyAssertionObserver.prototype.notifyOnAssertEqualsNumber.name}(${StepParams.thread}, ${Marker.step}, _x_, _y_, _z_);}`
        },
        {
            type: "method", signature: "public static void assertEquals(float expected, float actual, string message)",
            comment: JRC.assertEqualsComment(),
            template: `let _z_ = §3; let _y_ = §2; let _x_ = §1; for(__ao of ${Helpers.assertionObservers}){__ao.${DummyAssertionObserver.prototype.notifyOnAssertEqualsNumber.name}(${StepParams.thread}, ${Marker.step}, _x_, _y_, _z_);}`
        },
        {
            type: "method", signature: "public static void assertEquals(char expected, char actual, string message)",
            comment: JRC.assertEqualsComment(),
            template: `let _z_ = §3; let _y_ = §2; let _x_ = §1; for(__ao of ${Helpers.assertionObservers}){__ao.${DummyAssertionObserver.prototype.notifyOnAssertEqualsString.name}(${StepParams.thread}, ${Marker.step}, _x_, _y_, _z_);}`
        },
        {
            type: "method", signature: "public static void assertEquals(string expected, string actual, string message)",
            comment: JRC.assertEqualsComment(),
            template: `let _z_ = §3; let _y_ = §2; let _x_ = §1; for(__ao of ${Helpers.assertionObservers}){__ao.${DummyAssertionObserver.prototype.notifyOnAssertEqualsString.name}(${StepParams.thread}, ${Marker.step}, _x_, _y_, _z_);}`
        },
        {
            type: "method", signature: "public static void assertEquals(Object expected, Object actual, string message)",
            comment: JRC.assertEqualsComment(),
            java: AssertionsClass._mn$assertEquals$void$Object$Object$string
        },
        ...AssertionsClass.mixedAssertEqualsDeclarations(),
        {
            type: "method", signature: "public static void fail(string message)",
            comment: JRC.failComment(),
            template: `let _x_ = §1; for(__ao of ${Helpers.assertionObservers}){__ao.${DummyAssertionObserver.prototype.notifyOnFail.name}(${StepParams.thread}, ${Marker.step}, _x_);}`
        },
        {
            type: "method", signature: "public static Throwable assertThrows(Class expectedType, Executable executable, string message)",
            comment: JRC.assertThrowsComment(),
            java: AssertionsClass._mn$assertThrows$void$Class$Executable$string,
        }
    ]

    /**
     * assertEquals(int expected, Integer actual, ...) and assertEquals(Integer expected, int actual, ...) for every
     * primitive type, as in JUnit 5: otherwise assertEquals(5, list.get(0), "...") would be ambiguous between
     * assertEquals(int, int, ...) and assertEquals(Object, Object, ...) (see TermCodeGenerator.searchMethod).
     */
    private static mixedAssertEqualsDeclarations(): LibraryDeclarations {
        let types: [string, string, string][] = [
            ["boolean", "Boolean", DummyAssertionObserver.prototype.notifyOnAssertEqualsBoolean.name],
            ["byte", "Byte", DummyAssertionObserver.prototype.notifyOnAssertEqualsNumber.name],
            ["int", "Integer", DummyAssertionObserver.prototype.notifyOnAssertEqualsNumber.name],
            ["long", "Long", DummyAssertionObserver.prototype.notifyOnAssertEqualsNumber.name],
            ["double", "Double", DummyAssertionObserver.prototype.notifyOnAssertEqualsNumber.name],
            ["float", "Float", DummyAssertionObserver.prototype.notifyOnAssertEqualsNumber.name],
            ["char", "Character", DummyAssertionObserver.prototype.notifyOnAssertEqualsString.name],
        ];
        let unboxed = (variable: string) => `(${variable} == null ? null : ${variable}.value)`;
        let declarations: LibraryDeclarations = [];
        for (let [primitive, boxed, notify] of types) {
            for (let primitiveFirst of [true, false]) {
                let parameters = primitiveFirst ? `${primitive} expected, ${boxed} actual` : `${boxed} expected, ${primitive} actual`;
                let expected = primitiveFirst ? "_x_" : unboxed("_x_");
                let actual = primitiveFirst ? unboxed("_y_") : "_y_";
                declarations.push({
                    type: "method", signature: `public static void assertEquals(${parameters}, string message)`,
                    comment: JRC.assertEqualsComment(),
                    template: `let _z_ = §3; let _y_ = §2; let _x_ = §1; for(__ao of ${Helpers.assertionObservers}){__ao.${notify}(${StepParams.thread}, ${Marker.step}, ${expected}, ${actual}, _z_);}`
                });
            }
        }
        return declarations;
    }

    static type: NonPrimitiveType;

    constructor() {
        super();
    }

    // _emptyConstructor(){
    //     return this;
    // }


// @Test
// void test1() {
//    Throwable x = Assertions.assertThrows(IllegalArgumentException.class, () -> {
   
//          new Test().doIt();
   
//       }, "Message!");

//    println("Exception: " + x);
// }

// test1();

// class Test {
//    void doIt() {
//       println("Hier!");
//       //throw new IllegalArgumentException("Test");
//    }
// }

    static _mn$assertThrows$void$Class$Executable$string(t: Thread, expectedType: ClassClass, executable: ExecutableInterface, message: string) {

        let expectedException = <NonPrimitiveType>expectedType.type;

        // position of the call of assertThrows
        const frame = t.currentFrame!;
        const step = frame.lastExecutedStep!;

        // the return value is the exception or null
        frame.pushHandler(new NativeHandler(t.s.length,
            exception => exception.isInstanceOf(expectedException.pathAndIdentifierAsDotSeparatedString),
            exception => t.s.push(exception)));

        executable._mj$execute$void$(t, () => {
            frame.handlers!.pop();
            for (let ao of t.assertionObservers) {
                ao.notifyOnAssertThrows(t, step, message, expectedException.identifier);
            }
            t.s.push(null);
        });

    }

    static _mn$assertEquals$void$Object$Object$string(t: Thread, actual: ObjectClass, expected: ObjectClass, message: string) {
        const step = t.currentFrame!.lastExecutedStep!;
        let actualString = "null";
        let expectedString = "null";

        let callObservers = () => {
            for (let ao of t.assertionObservers) {
                ao.notifyOnAssertEqualsObject(t, step, actualString, expectedString, message)
            }
        }

        let convertActual = (callback: CallbackParameter) => {
            if (actual != null) {
                actual._mj$toString$String$(t, () => {
                    actualString = (t.s.pop() || { value: "null" }).value;
                    callback!();
                })
            } else {
                callback!();
            }
        }

        let convertExpected = (callback: CallbackParameter) => {
            if (expected != null) {
                expected._mj$toString$String$(t, () => {
                    expectedString = (t.s.pop() || { value: "null" }).value;
                    callback!();
                })
            } else {
                callback!();
            }
        }

        let f = (equals: boolean) => {
            if (!equals) {
                convertActual(() => {
                    convertExpected(() => {
                        callObservers();
                    })
                })
            }
        }

        if (actual == null || expected == null) {
            f(actual == expected);
        } else {
            actual._mj$equals$boolean$Object(t, () => {
                f(t.s.pop());
            }, expected);
        }
    }

}