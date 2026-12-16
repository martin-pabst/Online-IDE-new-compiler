import type { Thread } from "./Thread";
import type { Throwable } from "./ThrowableType";

/**
 * Each frame has a stack of handlers for the try statements, synchronized blocks, ... which it is in. They decide
 * what happens when control leaves them: by an exception, by return, break or continue or by reaching their end
 * (see Thread, section "try, catch, finally, synchronized").
 */
export type Handler = TryHandler | ResourceHandler | NativeHandler;

export enum HandlerKind { try, resource, native }

/**
 * Describes a try statement, see Program.tryInfos
 */
export type TryInfo = {
    catches: {
        /** identifiers (with path) of the exception types the catch block catches */
        exceptionTypes: string[],
        stepIndex: number
    }[],
    /** beginning of the finally block; undefined: there's none */
    finallyStepIndex?: number
}

export enum TryPhase { tryBlock, catchBlock, finallyBlock }

/**
 * What happens after a finally block:
 * - undefined: the try statement is done, execution continues behind it;
 * - throw: exception which nobody has caught so far (or which a catch block has thrown);
 * - return, jump: a return, break or continue statement leaves the try statement.
 */
export type Completion = undefined
    | { kind: "throw", exception: Throwable }
    | { kind: "return", value: any }
    | {
        kind: "jump",
        stepIndex: number,
        /** number of handlers of the frame which are left after the jump */
        handlerCount: number
    };

export class TryHandler {
    readonly kind = HandlerKind.try;
    phase: TryPhase = TryPhase.tryBlock;
    caughtException: Throwable | undefined = undefined;
    completion: Completion = undefined;

    /**
     * @param stackSize size of the thread's stack at the beginning of the try statement
     */
    constructor(readonly info: TryInfo, readonly stackSize: number) {
    }
}

/**
 * Something that has to be released no matter how control leaves it, e.g. the lock of a synchronized block
 */
export interface ResourceHandler {
    readonly kind: HandlerKind.resource;
    release(thread: Thread): void;
}

/**
 * Catches exceptions in typescript code: execution continues after the step which was being executed in the frame the
 * handler belongs to.
 */
export class NativeHandler {
    readonly kind = HandlerKind.native;

    /**
     * @param stackSize size of the thread's stack when the handler was set up
     */
    constructor(readonly stackSize: number,
        readonly catches: (exception: Throwable) => boolean,
        readonly onException: (exception: Throwable) => void) {
    }
}
