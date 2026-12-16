import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread, type BlockToken } from "../../../../common/interpreter/Thread.ts";
import { ThreadState } from "../../../../common/interpreter/ThreadState.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ObjectClass } from "./ObjectClassStringClass.ts";



export class SemaphoreClass extends ObjectClass {

    private permitsAvailable = 1;

    private waitingThreads: { thread: Thread, token: BlockToken }[] = [];

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Semaphore extends Object" , comment: JRC.semaphoreClassComment},
        { type: "method", signature: "public Semaphore(int permits)", native: SemaphoreClass.prototype._constructor1 , comment: JRC.semaphoreConstructorComment},
        { type: "method", signature: "public final int availablePermits()", native: SemaphoreClass.prototype._nAvailablePermits , comment: JRC.semaphoreAvailablePermitsComment},
        { type: "method", signature: "public void acquire()", java: SemaphoreClass.prototype._mj$acquire$void , comment: JRC.semaphoreAcquireComment},
        { type: "method", signature: "public void release()", java: SemaphoreClass.prototype._mj$release$void , comment: JRC.semaphoreReleaseComment},
    ]


    static type: NonPrimitiveType;

    constructor() {
        super();
    }

    _constructor1(permits: number) {
        this.permitsAvailable = permits;
        return this;
    }

    _nAvailablePermits(): number {
        return this.permitsAvailable;
    }

    _mj$acquire$void(t: Thread, callback: CallbackFunction){
        if(this.permitsAvailable > 0){
            this.permitsAvailable--;
        } else {
            this.waitingThreads.push({ thread: t, token: t.block(ThreadState.waiting, true) });
        }

        if(callback) callback();
    }

    _mj$release$void(t: Thread, callback: CallbackFunction){
        this.permitsAvailable++;

        while (this.permitsAvailable > 0 && this.waitingThreads.length > 0) {
            // the first waiting thread gets the permit (not if it has been terminated in the meantime)
            const waiting = this.waitingThreads.shift()!;
            if (waiting.thread.unblock(waiting.token)) this.permitsAvailable--;
        }

        if(callback) callback();
    }

}
