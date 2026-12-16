import { HandlerKind, type ResourceHandler } from "../../../../common/interpreter/Handler.ts";
import type { BlockToken, Thread } from "../../../../common/interpreter/Thread.ts";
import { ThreadState } from "../../../../common/interpreter/ThreadState.ts";

type WaitingThread = {
    thread: Thread,
    token: BlockToken,
    /** number of synchronized blocks the thread is in as soon as it has the lock */
    lockCount: number
}

/**
 * Lock of an object with its wait set (synchronized, wait, notify). Most objects are never used as lock, so it is
 * created when it's needed for the first time.
 *
 * To understand wait and notify see this answer:
 * https://stackoverflow.com/questions/75679994/why-notify-method-is-needed-in-java-synchronization
 */
export class Monitor implements ResourceHandler {

    readonly kind = HandlerKind.resource;

    /** thread which holds the lock */
    #owner?: Thread;
    /** number of synchronized blocks #owner is in */
    #lockCount: number = 0;

    /** threads which want to have the lock */
    #entryQueue: WaitingThread[] = [];
    /** threads which have called wait and haven't been notified yet */
    #waitSet: WaitingThread[] = [];

    private constructor(private object: any) {
    }

    /**
     * @param object object, array or runtime class (static synchronized methods use the lock of the Class object)
     */
    static of(object: any): Monitor {
        if (typeof object == "function") object = object.type.getClassObject();
        return object.__monitor ??= new Monitor(object);
    }

    isOwnedBy(thread: Thread): boolean {
        return this.#owner == thread;
    }

    /**
     * If another thread holds the lock, thread is blocked until it gets it.
     */
    enter(thread: Thread) {
        if (!this.#owner) {
            this.#owner = thread;
            this.#lockCount = 1;
        } else if (this.#owner == thread) {
            this.#lockCount++;
        } else {
            this.#entryQueue.push({ thread: thread, token: thread.block(ThreadState.blocked, true), lockCount: 1 });
        }
    }

    /**
     * End of a synchronized block
     */
    release(thread: Thread) {
        if (this.#owner != thread) {
            // thread is abandoned while it's waiting for the lock
            this.#entryQueue = this.#entryQueue.filter(waiting => waiting.thread != thread);
            this.#waitSet = this.#waitSet.filter(waiting => waiting.thread != thread);
            return;
        }
        this.#lockCount--;
        if (this.#lockCount == 0) this.#handOver();
    }

    /**
     * thread (which holds the lock) releases the lock until it is notified and gets the lock back.
     * @param milliseconds 0: no timeout
     */
    wait(thread: Thread, milliseconds: number) {
        const waiting: WaitingThread = {
            thread: thread,
            token: milliseconds > 0 ? thread.block(ThreadState.timedWaiting) : thread.block(ThreadState.waiting, true),
            lockCount: this.#lockCount
        };
        this.#waitSet.push(waiting);
        if (milliseconds > 0) setTimeout(() => this.#wakeUp(waiting), milliseconds);
        this.#handOver();
    }

    notify() {
        if (this.#waitSet.length > 0) this.#wakeUp(this.#waitSet[0]);
    }

    notifyAll() {
        this.#waitSet.slice().forEach(waiting => this.#wakeUp(waiting));
    }

    /**
     * The thread doesn't wait for notify any more, but for the lock.
     */
    #wakeUp(waiting: WaitingThread) {
        const index = this.#waitSet.indexOf(waiting);
        if (index < 0) return;      // timeout, but the thread has already been notified
        this.#waitSet.splice(index, 1);

        waiting.thread.changeBlock(waiting.token, ThreadState.blocked, true);
        this.#entryQueue.push(waiting);
        if (!this.#owner) this.#handOver();
    }

    /**
     * The next thread gets the lock.
     */
    #handOver() {
        this.#owner = undefined;
        this.#lockCount = 0;

        while (this.#entryQueue.length > 0) {
            const next = this.#entryQueue.shift()!;
            // (not if the thread has been terminated in the meantime)
            if (next.thread.unblock(next.token)) {
                this.#owner = next.thread;
                this.#lockCount = next.lockCount;
                return;
            }
        }
    }

}
