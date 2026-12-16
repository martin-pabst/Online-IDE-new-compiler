import type { Main } from "../../../../client/main/Main";
import type { Thread } from "../../../../compiler/common/interpreter/Thread";
import type { Throwable } from "../../../../compiler/common/interpreter/ThrowableType";

const PROGRAM_POINTER = "DatabaseManager";

/**
 * Blocks a thread while it waits for the answer of the database server: the program pointer shows its position and the
 * busy icon is visible. When the answer has arrived, call one of the returned functions:
 * - return: thread continues, values are pushed onto its stack. Returns false if the program has been stopped meanwhile.
 * - throw: thread throws the exception
 */
export function waitForDatabase(t: Thread, main: Main): { return: (...values: any[]) => boolean, throw: (exception: Throwable) => void } {
    const interpreter = t.scheduler.interpreter;
    interpreter.showProgramPointer(undefined, PROGRAM_POINTER);
    main.getBottomDiv().showHideDBBusyIcon(true);
    const token = t.block();

    const onAnswer = () => {
        main.getBottomDiv().showHideDBBusyIcon(false);
        interpreter.hideProgrampointerPosition(PROGRAM_POINTER);
    };

    return {
        return: (...values) => {
            onAnswer();
            return t.unblock(token, ...values);
        },
        throw: (exception) => {
            onAnswer();
            t.throwWhenBlocked(token, exception);
        }
    };
}
