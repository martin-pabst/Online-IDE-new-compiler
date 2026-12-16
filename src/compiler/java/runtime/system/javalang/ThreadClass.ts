import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread, type BlockToken } from "../../../../common/interpreter/Thread.ts";
import { ThreadState } from "../../../../common/interpreter/ThreadState.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { EnumClass } from "./EnumClass.ts";
import { ObjectClass } from "./ObjectClassStringClass.ts";
import { RunnableInterface } from "./RunnableInterface.ts";
import { RuntimeExceptionClass } from "./RuntimeException.ts";


/**
 * see https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Thread.State.html
 */
export class ThreadStateClass extends EnumClass {

    /** in the order of the constants of ThreadState */
    static values: ThreadStateClass[] = ["NEW", "RUNNABLE", "BLOCKED", "WAITING", "TIMED_WAITING", "TERMINATED"]
        .map((name, index) => new ThreadStateClass(name, index));

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "enum Thread.State" }
    ]

    static type: NonPrimitiveType;

    static _values(): ThreadStateClass[] {
        return ThreadStateClass.values;
    }

    static of(state: ThreadState): ThreadStateClass {
        return ThreadStateClass.values[Math.min(state, ThreadState.terminated)];
    }

}



export class ThreadClass extends ObjectClass implements RunnableInterface {

    /** undefined: not started yet */
    thread?: Thread;
    runnable?: RunnableInterface;
    name: string = "user generated thread";

    maxStepsPerSecond?: number;

    /** threads which have called join */
    joiningThreads: { thread: Thread, token: BlockToken }[] = [];

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Thread extends Object implements Runnable" , comment: JRC.threadClassComment},
        { type: "method", signature: "public Thread()", native: ThreadClass.prototype._constructorWithRunnable , comment: JRC.threadConstructorComment},
        { type: "method", signature: "public Thread(Runnable runnable)", native: ThreadClass.prototype._constructorWithRunnable , comment: JRC.threadConstructorRunnableComment},
        { type: "method", signature: "public Thread(Runnable runnable, string name)", native: ThreadClass.prototype._constructorWithRunnable , comment: JRC.threadConstructorRunnableComment},
        { type: "method", signature: "public Thread(string name)", native: ThreadClass.prototype._constructorWithName , comment: JRC.threadConstructorComment},
        { type: "method", signature: "public Thread.State getState()", native: ThreadClass.prototype._getState , comment: JRC.threadGetStateComment },
        { type: "method", signature: "public void run()", java: ThreadClass.prototype._mj$run$void$ , comment: JRC.threadRunComment},
        { type: "method", signature: "public void start()", java: ThreadClass.prototype._mj$start$void$ , comment: JRC.threadStartComment},
        { type: "method", signature: "public void join()", java: ThreadClass.prototype._mj$join , comment: JRC.threadJoinComment},
        { type: "method", signature: "public void join(int milliseconds)", java: ThreadClass.prototype._mj$join , comment: JRC.threadJoinComment2},
        { type: "method", signature: "public string getName()", template: `§1.name` , comment: JRC.threadGetNameComment},
        { type: "method", signature: "public void setName(string name)", native: ThreadClass.prototype._setName , comment: JRC.threadSetNameComment},
        { type: "method", signature: "public void setSpeed(int maxStepsPerSecond)", java: ThreadClass.prototype._mj$setSpeed$void$int , comment: JRC.threadSetSpeedComment},
        { type: "method", signature: "public static void sleep(int milliseconds)", java: ThreadClass._sleep , comment: JRC.threadSleepComment},
        { type: "method", signature: "public static Thread currentThread()", java: ThreadClass._currentThread , comment: JRC.threadCurrentThreadComment},
    ]


    static type: NonPrimitiveType;

    constructor() {
        super();
    }

    _constructorWithRunnable(runnable?: RunnableInterface, name?: string) {
        this.runnable = runnable;
        if (name) this.name = name;
        return this;
    }

    _constructorWithName(name?: string) {
        if (name) this.name = name;
        return this;
    }

    _getState(): ThreadStateClass {
        return ThreadStateClass.of(this.thread?.state ?? ThreadState.new);
    }

    _mj$run$void$(t: Thread, callback: CallbackFunction): void {
        if(callback) callback();   // do nothing!
    }

    _mj$start$void$(t: Thread, callback: CallbackFunction): void {

        if(!this.thread){
            const thread = t.scheduler.createThread(this.name);
            this.thread = thread;
            thread.threadObject = this;
            if (this.maxStepsPerSecond) thread.maxStepsPerSecond = this.maxStepsPerSecond;
            thread.callbackAfterTerminated = () => this.#onTerminated();

            (this.runnable ?? this)._mj$run$void$(thread, undefined);
            thread.start(true);
        }

        if(callback) callback();
    }

    #onTerminated() {
        this.joiningThreads.forEach(joining => joining.thread.unblock(joining.token));
        this.joiningThreads = [];
    }

    _mj$join(t: Thread, callback: CallbackFunction, milliseconds: number = 0){

        // only other thread can join this thread
        if (this.thread && this.thread != t && !this.thread.isTerminated()) {
            const token = milliseconds > 0 ? t.block(ThreadState.timedWaiting) : t.block(ThreadState.waiting, true);
            this.joiningThreads.push({ thread: t, token: token });
            if (milliseconds > 0) setTimeout(() => t.unblock(token), milliseconds);
        }

        if(callback) callback();
    }

    _setName(name: string){
        this.name = name;
        if(this.thread) this.thread.name = name;
    }

    /**
     * @param maxStepsPerSecond <= 0: no limit
     */
    _mj$setSpeed$void$int(t: Thread, callback: CallbackFunction, maxStepsPerSecond: number){
        this.maxStepsPerSecond = maxStepsPerSecond > 0 ? maxStepsPerSecond : undefined;
        if (this.thread) {
            this.thread.maxStepsPerSecond = this.maxStepsPerSecond;
            this.thread.onSpeedChanged();
        }
        if(callback) callback();
    }

    static _sleep(t: Thread, milliseconds: number){
        if(milliseconds < 0){
            throw new RuntimeExceptionClass(JRC.millisecondsNotPositiveError());
        }
        t.sleep(milliseconds);
    }

    static _currentThread(t: Thread){
        if (!t.threadObject) {
            const threadObject = new ThreadClass();
            threadObject.thread = t;
            threadObject.name = t.name;
            t.threadObject = threadObject;
        }
        t.s.push(t.threadObject);
    }


}
