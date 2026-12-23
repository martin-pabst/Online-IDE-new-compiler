import { Thread } from "../../../../../common/interpreter/Thread.ts";
import { asyncLoop, asyncSort } from "../../AsyncTools.ts";
import { NullPointerExceptionClass } from "../../javalang/NullPointerExceptionClass.ts";

/**
 * Lazy, pull-based pipeline of the streams (Stream, IntStream, LongStream, DoubleStream).
 *
 * A stream object holds the last stage of its pipeline. A terminal operation pulls elements from it one after
 * another (forEachElement); each stage pulls from the stage before it only as many elements as it needs. So every
 * element passes all stages before the next one is pulled, as in java: the output of peek and of lambda functions
 * with side effects comes in java's order, limit makes infinite sources (iterate, generate) usable, and
 * short-circuiting operations (findFirst, anyMatch, limit) stop pulling.
 *
 * Stages call java methods (lambda functions, compareTo, equals, ...): such a call pushes a frame and returns at once,
 * the callback runs after the method has returned (after some steps of the thread). Library implementations of
 * functional interfaces (e.g. Comparator.naturalOrder()) call their callback before they return instead. Loops
 * therefore use asyncLoop, which only continues in the callback in the first case, so the javascript stack doesn't
 * grow with each element.
 */

/** Value passed by Stage.next when there are no more elements */
export const END: unique symbol = Symbol("end of stream");

export type Receiver = (value: any) => void;

/** Calls a java function with one argument, passes its result to callback */
export type JavaFunction = (t: Thread, value: any, callback: (result: any) => void) => void;

/** Calls a java function with two arguments, passes its result to callback */
export type JavaBiFunction = (t: Thread, a: any, b: any, callback: (result: any) => void) => void;

/** Compares two elements (java calling convention inside), passes a number < 0, 0 or > 0 to callback */
export type JavaComparison = (t: Thread, a: any, b: any, callback: (result: number) => void) => void;

/**
 * Adapter for the method of a functional interface object (lambda function, method reference or object of a class
 * implementing it) which returns a value, e.g. javaFunction(mapper, "_mj$apply$F$E") for a Function.
 * As in java, the stream operation which gets the object throws a NullPointerException if it is null.
 */
export function javaFunction(f: any, runtimeName: string): JavaFunction {
    if (f == null) throw new NullPointerExceptionClass();
    return (t, value, callback) => f[runtimeName](t, () => callback(t.s.pop()), value);
}

/** Like javaFunction, for void methods (Consumer.accept, ...): callback gets undefined */
export function javaConsumer(f: any, runtimeName: string): JavaFunction {
    if (f == null) throw new NullPointerExceptionClass();
    return (t, value, callback) => f[runtimeName](t, () => callback(undefined), value);
}

/** Like javaFunction, for methods with two parameters (BinaryOperator.apply, ...) */
export function javaBiFunction(f: any, runtimeName: string): JavaBiFunction {
    if (f == null) throw new NullPointerExceptionClass();
    return (t, a, b, callback) => f[runtimeName](t, () => callback(t.s.pop()), a, b);
}

/** Like javaBiFunction, for void methods (BiConsumer.accept, ObjIntConsumer.accept, ...) */
export function javaBiConsumer(f: any, runtimeName: string): JavaBiFunction {
    if (f == null) throw new NullPointerExceptionClass();
    return (t, a, b, callback) => f[runtimeName](t, () => callback(undefined), a, b);
}

/** Like javaFunction, for methods without parameters (Supplier.get, ...) */
export function javaSupplier(f: any, runtimeName: string): (t: Thread, callback: (result: any) => void) => void {
    if (f == null) throw new NullPointerExceptionClass();
    return (t, callback) => f[runtimeName](t, () => callback(t.s.pop()));
}

/**
 * One stage of a pipeline: a source or an intermediate operation.
 */
export abstract class Stage {

    /**
     * Passes the next element (or END) to receive, maybe after some steps of the thread (if java methods are called).
     * After END, further calls pass END again.
     */
    abstract next(t: Thread, receive: Receiver): void;

    /**
     * Number of elements, if it is known without running the pipeline (java: flag SIZED). As in java, count() then
     * doesn't run the pipeline, so e.g. the lambda function of peek isn't called.
     */
    knownSize(): number | undefined {
        return undefined;
    }

}

// ------------------------------------------------ sources ------------------------------------------------

/**
 * Elements of an array. If a function is given, it is called at the first pull (late binding, as the streams of
 * java's ArrayList: elements added after stream() but before the terminal operation are part of the stream).
 */
export class ArraySource extends Stage {

    private elements: any[] | undefined;
    private index = 0;

    constructor(private source: any[] | (() => any[])) {
        super();
        if (Array.isArray(source)) this.elements = source;
    }

    private getElements(): any[] {
        return this.elements ??= (<() => any[]>this.source)();
    }

    next(t: Thread, receive: Receiver): void {
        let elements = this.getElements();
        receive(this.index < elements.length ? elements[this.index++] : END);
    }

    knownSize(): number {
        return this.getElements().length - this.index;
    }
}

/** from, from + 1, ..., to - 1 */
export class RangeSource extends Stage {

    constructor(private current: number, private end: number) {
        super();
    }

    next(t: Thread, receive: Receiver): void {
        receive(this.current < this.end ? this.current++ : END);
    }

    knownSize(): number {
        return Math.max(0, this.end - this.current);
    }
}

/**
 * seed, f(seed), f(f(seed)), ... while hasNext gives true (Stream.iterate). As in java, f is called only when the
 * next element is pulled.
 */
export class IterateSource extends Stage {

    private started = false;
    private finished = false;
    private previous: any;

    constructor(private seed: any, private f: JavaFunction, private hasNext?: JavaFunction) {
        super();
    }

    next(t: Thread, receive: Receiver): void {
        if (this.finished) { receive(END); return; }

        let test = (value: any) => {
            if (!this.hasNext) {
                this.previous = value;
                receive(value);
                return;
            }
            this.hasNext(t, value, (ok) => {
                if (ok) {
                    this.previous = value;
                    receive(value);
                } else {
                    this.finished = true;
                    receive(END);
                }
            });
        }

        if (!this.started) {
            this.started = true;
            test(this.seed);
        } else {
            this.f(t, this.previous, test);
        }
    }
}

/** Infinite stream of the values of a supplier (Stream.generate) */
export class GenerateSource extends Stage {

    constructor(private supplier: (t: Thread, callback: (result: any) => void) => void) {
        super();
    }

    next(t: Thread, receive: Receiver): void {
        this.supplier(t, receive);
    }
}

/**
 * Values of a javascript function without java calls (e.g. random numbers): infinite, or size values. In the latter
 * case the size is known (java: SIZED), so count() doesn't compute the values.
 */
export class ValueSource extends Stage {

    constructor(private nextValue: () => any, private remaining: number = Infinity) {
        super();
    }

    next(t: Thread, receive: Receiver): void {
        if (this.remaining <= 0) { receive(END); return; }
        this.remaining--;
        receive(this.nextValue());
    }

    knownSize(): number | undefined {
        return this.remaining == Infinity ? undefined : this.remaining;
    }
}

/** Elements of stage a, then those of stage b (Stream.concat) */
export class ConcatSource extends Stage {

    private firstFinished = false;

    constructor(private a: Stage, private b: Stage) {
        super();
    }

    next(t: Thread, receive: Receiver): void {
        if (this.firstFinished) { this.b.next(t, receive); return; }
        this.a.next(t, (value) => {
            if (value !== END) { receive(value); return; }
            this.firstFinished = true;
            this.b.next(t, receive);
        });
    }

    knownSize(): number | undefined {
        let a = this.a.knownSize();
        let b = this.b.knownSize();
        return a === undefined || b === undefined ? undefined : a + b;
    }
}

// --------------------------------------------- intermediate stages ---------------------------------------------

/**
 * Loop which runs step again and again until it doesn't ask for another iteration: step calls again() (maybe after
 * some steps of the thread, if it has called a java method). Iterations whose step calls again() before it returns
 * run in a javascript loop, so the javascript stack doesn't grow (see asyncLoop, which this replaces in the hot paths
 * of the pipeline because it allocates fewer objects).
 */
class PullLoop {
    private inLoop = false;
    private repeat = false;

    constructor(private step: () => void) { }

    again = () => {
        if (this.inLoop) this.repeat = true; else this.run();
    }

    run() {
        let wasInLoop = this.inLoop;
        this.inLoop = true;
        do {
            this.repeat = false;
            this.step();
        } while (this.repeat);
        this.inLoop = wasInLoop;
    }
}

/**
 * Stage which pulls elements of its upstream until one of them passes (filter, skip, dropWhile, distinct): decide
 * calls pass(value) or reject().
 */
abstract class SelectingStage extends Stage {

    private receive: Receiver = () => { };
    private t!: Thread;
    private loop = new PullLoop(() => this.upstream.next(this.t, this.onValue));

    constructor(protected upstream: Stage) {
        super();
    }

    protected abstract decide(t: Thread, value: any, pass: (value: any) => void, reject: () => void): void;

    private onValue = (value: any) => {
        if (value === END) this.receive(END); else this.decide(this.t, value, this.receive, this.loop.again);
    }

    next(t: Thread, receive: Receiver): void {
        this.t = t;
        this.receive = receive;
        this.loop.run();
    }
}

/** map, mapToInt, mapToObj, boxed, asDoubleStream, ...: function applied to each element */
export class MapStage extends Stage {

    constructor(private upstream: Stage, private f: JavaFunction) {
        super();
    }

    next(t: Thread, receive: Receiver): void {
        this.upstream.next(t, (value) => {
            if (value === END) receive(END); else this.f(t, value, receive);
        });
    }

    knownSize(): number | undefined {
        return this.upstream.knownSize();
    }
}

/** Synchronous conversion of each element (boxed, asLongStream, ...) */
export class ConvertStage extends Stage {

    constructor(private upstream: Stage, private convert: (value: any) => any) {
        super();
    }

    next(t: Thread, receive: Receiver): void {
        this.upstream.next(t, (value) => receive(value === END ? END : this.convert(value)));
    }

    knownSize(): number | undefined {
        return this.upstream.knownSize();
    }
}

export class FilterStage extends SelectingStage {

    constructor(upstream: Stage, private predicate: JavaFunction) {
        super(upstream);
    }

    protected decide(t: Thread, value: any, pass: (value: any) => void, reject: () => void): void {
        this.predicate(t, value, (ok) => ok ? pass(value) : reject());
    }
}

export class PeekStage extends Stage {

    constructor(private upstream: Stage, private action: JavaFunction) {
        super();
    }

    next(t: Thread, receive: Receiver): void {
        this.upstream.next(t, (value) => {
            if (value === END) receive(END); else this.action(t, value, () => receive(value));
        });
    }

    knownSize(): number | undefined {
        return this.upstream.knownSize();
    }
}

export class LimitStage extends Stage {

    private count = 0;

    constructor(private upstream: Stage, private maxSize: number) {
        super();
    }

    next(t: Thread, receive: Receiver): void {
        // no further element is pulled once the limit is reached (infinite sources!)
        if (this.count >= this.maxSize) { receive(END); return; }
        this.upstream.next(t, (value) => {
            if (value !== END) this.count++;
            receive(value);
        });
    }

    knownSize(): number | undefined {
        let size = this.upstream.knownSize();
        return size === undefined ? undefined : Math.min(size, this.maxSize - this.count);
    }
}

export class SkipStage extends SelectingStage {

    constructor(upstream: Stage, private toSkip: number) {
        super(upstream);
    }

    protected decide(t: Thread, value: any, pass: (value: any) => void, reject: () => void): void {
        if (this.toSkip > 0) {
            this.toSkip--;
            reject();
        } else {
            pass(value);
        }
    }

    knownSize(): number | undefined {
        let size = this.upstream.knownSize();
        return size === undefined ? undefined : Math.max(0, size - this.toSkip);
    }
}

export class TakeWhileStage extends Stage {

    private finished = false;

    constructor(private upstream: Stage, private predicate: JavaFunction) {
        super();
    }

    next(t: Thread, receive: Receiver): void {
        if (this.finished) { receive(END); return; }
        this.upstream.next(t, (value) => {
            if (value === END) { receive(END); return; }
            this.predicate(t, value, (ok) => {
                if (ok) {
                    receive(value);
                } else {
                    this.finished = true;
                    receive(END);
                }
            });
        });
    }
}

export class DropWhileStage extends SelectingStage {

    private dropping = true;

    constructor(upstream: Stage, private predicate: JavaFunction) {
        super(upstream);
    }

    protected decide(t: Thread, value: any, pass: (value: any) => void, reject: () => void): void {
        if (!this.dropping) { pass(value); return; }
        this.predicate(t, value, (ok) => {
            if (ok) {
                reject();
            } else {
                this.dropping = false;
                pass(value);
            }
        });
    }
}

/**
 * flatMap: f gives a stage for each element (or undefined for a null stream), whose elements are passed on
 */
export class FlatMapStage extends Stage {

    private inner: Stage | undefined;

    constructor(private upstream: Stage, private f: (t: Thread, value: any, callback: (stage: Stage | undefined) => void) => void) {
        super();
    }

    next(t: Thread, receive: Receiver): void {
        let result: any = END;
        asyncLoop(Infinity, (_i, next) => {
            if (this.inner) {
                this.inner.next(t, (value) => {
                    if (value === END) {
                        this.inner = undefined;
                        next();
                    } else {
                        result = value;
                        next(true);
                    }
                });
                return;
            }
            this.upstream.next(t, (value) => {
                if (value === END) {
                    result = END;
                    next(true);
                    return;
                }
                this.f(t, value, (stage) => {
                    this.inner = stage;
                    next();
                });
            });
        }, () => receive(result));
    }
}

/**
 * Stages which need all elements of their upstream before they pass on the first one (sorted, mapMulti's buffers):
 * the elements are collected at the first pull.
 */
export class BufferStage extends Stage {

    private buffer: any[] | undefined;
    private index = 0;

    /**
     * @param fill gets the elements of upstream, passes the elements of this stage to callback
     */
    constructor(private upstream: Stage, private fill: (t: Thread, elements: any[], callback: (elements: any[]) => void) => void,
        private keepsSize: boolean) {
        super();
    }

    next(t: Thread, receive: Receiver): void {
        if (this.buffer) {
            receive(this.index < this.buffer.length ? this.buffer[this.index++] : END);
            return;
        }
        drainToArray(t, this.upstream, (elements) => {
            this.fill(t, elements, (buffer) => {
                this.buffer = buffer;
                this.next(t, receive);
            });
        });
    }

    knownSize(): number | undefined {
        if (this.buffer) return this.buffer.length - this.index;
        return this.keepsSize ? this.upstream.knownSize() : undefined;
    }
}

export function sortedStage(upstream: Stage, compare: JavaComparison): Stage {
    return new BufferStage(upstream, (t, elements, callback) => {
        asyncSort(t, elements, (a, b, cb) => compare(t, a, b, cb), () => callback(elements));
    }, true);
}

/**
 * Passes each element of upstream only the first time: isNew tells (maybe after calling equals/hashCode) whether an
 * element hasn't occured before. As in java the stage is lazy: the first occurence passes at once.
 */
export class DistinctStage extends SelectingStage {

    constructor(upstream: Stage, private isNew: JavaFunction) {
        super(upstream);
    }

    protected decide(t: Thread, value: any, pass: (value: any) => void, reject: () => void): void {
        this.isNew(t, value, (isNew) => isNew ? pass(value) : reject());
    }
}

/**
 * mapMulti: for each element of upstream, expand passes the elements it produces for it to emit (all of them before
 * it calls done)
 */
export class MapMultiStage extends Stage {

    private buffer: any[] = [];
    private index = 0;

    constructor(private upstream: Stage, private expand: (t: Thread, value: any, emit: (v: any) => void, done: () => void) => void) {
        super();
    }

    next(t: Thread, receive: Receiver): void {
        let result: any = END;
        asyncLoop(Infinity, (_i, next) => {
            if (this.index < this.buffer.length) {
                result = this.buffer[this.index++];
                next(true);
                return;
            }
            this.buffer = [];
            this.index = 0;
            this.upstream.next(t, (value) => {
                if (value === END) {
                    result = END;
                    next(true);
                    return;
                }
                this.expand(t, value, (v) => this.buffer.push(v), () => next());
            });
        }, () => receive(result));
    }
}

// ------------------------------------------------ driving a pipeline ------------------------------------------------

/**
 * Pulls all elements of stage (until body calls next(true)): body gets each element and calls next once it is done
 * with it. done is called at the end.
 */
export function forEachElement(t: Thread, stage: Stage, body: (value: any, next: (stop?: boolean) => void) => void, done: () => void) {
    let finished = false;
    let loop = new PullLoop(() => stage.next(t, onValue));
    let next = (stop?: boolean) => {
        if (finished) return;
        if (stop) {
            finished = true;
            done();
        } else {
            loop.again();
        }
    }
    let onValue = (value: any) => {
        if (value === END) next(true); else body(value, next);
    }
    loop.run();
}

/** All elements of stage as array, passed to callback */
export function drainToArray(t: Thread, stage: Stage, callback: (elements: any[]) => void) {
    let elements: any[] = [];
    forEachElement(t, stage, (value, next) => {
        elements.push(value);
        next();
    }, () => callback(elements));
}
