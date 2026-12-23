import { CallbackFunction } from "../../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../../common/interpreter/Thread.ts";
import { asyncLoop, implementInterface } from "../../AsyncTools.ts";
import { IllegalArgumentExceptionClass } from "../../javalang/IllegalArgumentException.ts";
import { IllegalStateExceptionClass } from "../../javalang/IllegalStateException.ts";
import { NoSuchElementExceptionClass } from "../../javalang/NoSuchElementException.ts";
import { NullPointerExceptionClass } from "../../javalang/NullPointerExceptionClass.ts";
import { ObjectClass, StringClass } from "../../javalang/ObjectClassStringClass.ts";
import { IteratorInterface } from "../IteratorInterface.ts";
import { END, forEachElement, JavaBiFunction, JavaFunction, Stage } from "./StreamPipeline.ts";

/**
 * State shared by all streams of one pipeline (java: the source stage)
 */
type PipelineState = {
    parallel: boolean,
    closeHandlers: any[],
    closed: boolean
}

/**
 * Base class of Stream (SystemStreamClass) and the primitive streams IntStream, LongStream, DoubleStream: a stream
 * object holds the last stage of its pipeline (see StreamPipeline.ts).
 *
 * As in java a stream may be used only once: each intermediate or terminal operation takes the stage
 * (takeStage), a second operation on the same stream throws an IllegalStateException.
 *
 * parallel(), unordered() and onClose() are accepted, but the pipeline is always executed sequentially.
 */
export abstract class AbstractStreamClass extends ObjectClass {

    private linked = false;

    protected state: PipelineState;

    constructor(protected stage: Stage, state?: PipelineState) {
        super();
        this.state = state ?? { parallel: false, closeHandlers: [], closed: false };
    }

    /** The stage of this stream for the next operation (once only). */
    takeStage(): Stage {
        if (this.linked || this.state.closed) throw new IllegalStateExceptionClass("stream has already been operated upon or closed");
        this.linked = true;
        return this.stage;
    }

    /** stream of the same kind (and pipeline) with stage as last stage */
    protected derive<S extends AbstractStreamClass>(klass: new (stage: Stage, state?: PipelineState) => S, stage: Stage): S {
        return new klass(stage, this.state);
    }

    /**
     * Stage which delivers the elements of a stream object: a stream of this library or an object of a user class
     * implementing Stream (via its iterator), undefined for null (flatMap treats a null stream as empty stream)
     */
    static stageOf(stream: any): Stage | undefined {
        if (stream == null) return undefined;
        if (stream instanceof AbstractStreamClass) return stream.takeStage();
        return new IteratorSource(stream);
    }

    static checkNotNegative(n: number) {
        if (n < 0) throw new IllegalArgumentExceptionClass("" + n);
    }

    // ------------------------------- operations without lambda functions (native) -------------------------------

    _parallel(): this {
        this.state.parallel = true;
        return this;
    }

    _sequential(): this {
        this.state.parallel = false;
        return this;
    }

    _unordered(): this {
        return this;
    }

    _isParallel(): boolean {
        return this.state.parallel;
    }

    _onClose(closeHandler: any): this {
        if (this.linked || this.state.closed) throw new IllegalStateExceptionClass("stream has already been operated upon or closed");
        if (closeHandler == null) throw new NullPointerExceptionClass();
        this.state.closeHandlers.push(closeHandler);
        return this;
    }

    /** runs the close handlers (once for the whole pipeline) */
    _close(t: Thread, callback: CallbackFunction) {
        this.linked = true;
        if (this.state.closed) {
            if (callback) callback();
            return;
        }
        this.state.closed = true;
        let handlers = this.state.closeHandlers;
        asyncLoop(handlers.length, (i, next) => {
            handlers[i]._mj$run$void$(t, () => next());
        }, () => {
            if (callback) callback();
        });
    }

    _toString(): StringClass {
        return new StringClass(this.getClassName() + " pipeline");
    }

    // ---------------------- building blocks for the terminal operations (java calling convention) ----------------------

    protected forEachImpl(t: Thread, callback: CallbackFunction, action: JavaFunction) {
        forEachElement(t, this.takeStage(), (value, next) => action(t, value, () => next()), () => {
            if (callback) callback();
        });
    }

    /**
     * anyMatch, allMatch, noneMatch: pushes whether some element gives stopValue (any, none: true; all: false).
     * As in java, no further elements are pulled once the result is known.
     */
    protected matchImpl(t: Thread, callback: CallbackFunction, predicate: JavaFunction, kind: "any" | "all" | "none") {
        let stopValue = kind != "all";
        let found = false;
        forEachElement(t, this.takeStage(), (value, next) => {
            predicate(t, value, (result) => {
                if (!!result == stopValue) {
                    found = true;
                    next(true);
                } else {
                    next();
                }
            });
        }, () => {
            t.s.push(kind == "any" ? found : !found);
            if (callback) callback();
        });
    }

    /** As in java, the pipeline isn't run if the number of elements is known without it. */
    protected countImpl(t: Thread, callback: CallbackFunction) {
        let stage = this.takeStage();
        let size = stage.knownSize();
        if (size !== undefined) {
            t.s.push(size);
            if (callback) callback();
            return;
        }
        let count = 0;
        forEachElement(t, stage, (_value, next) => { count++; next(); }, () => {
            t.s.push(count);
            if (callback) callback();
        });
    }

    /** pushes wrap(first element) or wrap(END) for an empty stream */
    protected findFirstImpl(t: Thread, callback: CallbackFunction, wrap: (value: any) => any) {
        this.takeStage().next(t, (value) => {
            t.s.push(wrap(value));
            if (callback) callback();
        });
    }

    /** reduce(identity, op) */
    protected reduceImpl(t: Thread, callback: CallbackFunction, identity: any, op: JavaBiFunction) {
        let result = identity;
        forEachElement(t, this.takeStage(), (value, next) => {
            op(t, result, value, (r) => { result = r; next(); });
        }, () => {
            t.s.push(result);
            if (callback) callback();
        });
    }

    /** reduce(op): passes the result or END for an empty stream to wrap, pushes its result */
    protected reduceWithoutIdentityImpl(t: Thread, callback: CallbackFunction, op: JavaBiFunction, wrap: (value: any) => any) {
        let result: any = END;
        forEachElement(t, this.takeStage(), (value, next) => {
            if (result === END) {
                result = value;
                next();
                return;
            }
            op(t, result, value, (r) => { result = r; next(); });
        }, () => {
            t.s.push(wrap(result));
            if (callback) callback();
        });
    }

    /** collect(supplier, accumulator, combiner): the combiner isn't needed (sequential execution) */
    protected collectWithSupplierImpl(t: Thread, callback: CallbackFunction, supplier: any, accumulator: JavaBiFunction) {
        if (supplier == null) throw new NullPointerExceptionClass();
        let stage = this.takeStage();
        supplier._mj$get$T$(t, () => {
            let container = t.s.pop();
            forEachElement(t, stage, (value, next) => accumulator(t, container, value, () => next()), () => {
                t.s.push(container);
                if (callback) callback();
            });
        });
    }

    /** Iterator over the elements; box converts them (boxing for primitive streams) */
    protected iteratorImpl(box: (value: any) => any): IteratorInterface {
        let stage = this.takeStage();
        let buffered: any = END;
        let finished = false;

        // passes whether there is a next element (pulls it into buffered)
        let fetch = (t: Thread, callback: (hasNext: boolean) => void) => {
            if (buffered !== END) { callback(true); return; }
            if (finished) { callback(false); return; }
            stage.next(t, (value) => {
                if (value === END) finished = true; else buffered = value;
                callback(value !== END);
            });
        }

        return implementInterface(IteratorInterface, {
            _mj$hasNext$boolean$: (t: Thread, callback: CallbackFunction) => {
                fetch(t, (hasNext) => {
                    t.s.push(hasNext);
                    if (callback) callback();
                });
            },
            _mj$next$E$: (t: Thread, callback: CallbackFunction) => {
                fetch(t, (hasNext) => {
                    if (!hasNext) throw new NoSuchElementExceptionClass();
                    let value = buffered;
                    buffered = END;
                    t.s.push(box(value));
                    if (callback) callback();
                });
            }
        });
    }

}

/**
 * Elements of an object of a user class implementing Stream: they are taken from its iterator().
 */
class IteratorSource extends Stage {

    private iterator: any;
    private finished = false;

    constructor(private stream: any) {
        super();
    }

    next(t: Thread, receive: (value: any) => void): void {
        if (this.finished) { receive(END); return; }
        let withIterator = () => {
            this.iterator._mj$hasNext$boolean$(t, () => {
                if (!t.s.pop()) {
                    this.finished = true;
                    receive(END);
                    return;
                }
                this.iterator._mj$next$E$(t, () => receive(t.s.pop()));
            });
        }
        if (this.iterator) {
            withIterator();
        } else {
            this.stream._mj$iterator$Iterator$(t, () => {
                this.iterator = t.s.pop();
                if (this.iterator == null) throw new NullPointerExceptionClass();
                withIterator();
            });
        }
    }
}
