import { parseConfiguration } from "../../../../common/debugger/visual/VisualDebuggerConfiguration";
import { VDM } from "../../../../common/debugger/visual/VisualDebuggerMessages";
import type { Thread } from "../../../../common/interpreter/Thread";
import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { ObjectClass } from "./ObjectClassStringClass";
import { RuntimeExceptionClass } from "./RuntimeException";

/**
 * Class VisualDebugger: static methods with which programs control the visual debugger.
 * VisualDebugger.configure(String definition) configures it with a JSON definition (see VisualDebuggerConfiguration).
 * An invalid definition throws an exception; where no visual debugger is shown (test runner, console without running
 * program), a valid one is ignored.
 */
export class VisualDebuggerClass extends ObjectClass {

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class VisualDebugger extends Object", comment: JRC.visualDebuggerClassComment },
        { type: "method", signature: "public static void configure(string definition)", java: VisualDebuggerClass._mj$configure$void$string, comment: JRC.visualDebuggerConfigureComment },
    ];

    static type: NonPrimitiveType;

    static _mj$configure$void$string(t: Thread, definition: string) {
        let result = parseConfiguration(definition ?? "");
        if (result.error) {
            throw new RuntimeExceptionClass(VDM.invalidConfiguration() + VDM.bilingual(result.error));
        }
        t.scheduler.interpreter.getMain()?.getDebugger()?.visualDebugger?.configureFromProgram(JSON.stringify(result.configuration));
    }

}
