import { parseConfiguration } from "../../../../common/debugger/visual/VisualDebuggerConfiguration";
import { VDM } from "../../../../common/debugger/visual/VisualDebuggerMessages";
import type { Thread } from "../../../../common/interpreter/Thread";
import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { ObjectClass } from "./ObjectClassStringClass";
import { RuntimeExceptionClass } from "./RuntimeException";

/**
 * Global function visualDebugger(String definition) (called without object like assertEquals, see
 * TermCodeGenerator.searchMethodOutsideReceiver): configures the visual debugger with a JSON definition (see
 * VisualDebuggerConfiguration). An invalid definition throws an exception; where no visual debugger is shown (test
 * runner, console without running program), a valid one is ignored.
 */
export class VisualDebuggerClass extends ObjectClass {

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class VisualDebugger extends Object", comment: JRC.visualDebuggerClassComment },
        { type: "method", signature: "public static void visualDebugger(string definition)", java: VisualDebuggerClass._mj$visualDebugger$void$string, comment: JRC.visualDebuggerComment },
    ];

    static type: NonPrimitiveType;

    static _mj$visualDebugger$void$string(t: Thread, definition: string) {
        let result = parseConfiguration(definition ?? "");
        if (result.error) {
            throw new RuntimeExceptionClass(VDM.invalidConfiguration() + VDM.bilingual(result.error));
        }
        t.scheduler.interpreter.getMain()?.getDebugger()?.visualDebugger?.configureFromProgram(JSON.stringify(result.configuration));
    }

}
