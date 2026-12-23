import { JRC } from "../../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations } from "../../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../../types/NonPrimitiveType.ts";
import { InterfaceClass } from "../../javalang/InterfaceClass.ts";
import { NullPointerExceptionClass } from "../../javalang/NullPointerExceptionClass.ts";
import { ObjectClassOrNull } from "../../javalang/ObjectClassStringClass.ts";
import { AbstractStreamClass } from "./AbstractStreamClass.ts";
import { ConcatSource, GenerateSource, IterateSource, javaFunction, javaSupplier } from "./StreamPipeline.ts";
import { FN, streamMethodDeclarations, SystemStreamBuilderClass, SystemStreamClass } from "./SystemStreamClass.ts";

/**
 * java.util.stream.Stream<T>. Its instance methods are declared together with their implementations in
 * SystemStreamClass (streamMethodDeclarations); the static methods are native methods of the interface, as all static
 * methods of library interfaces.
 */
export class StreamInterface extends InterfaceClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "interface Stream<T>", comment: JRC.streamInterfaceComment },
        { type: "method", signature: "static <T> Stream<T> of(T t)", native: StreamInterface._ofSingle, comment: JRC.streamOfComment },
        { type: "method", signature: "static <T> Stream<T> of(T... values)", native: StreamInterface._of, comment: JRC.streamOfComment },
        { type: "method", signature: "static <T> Stream<T> empty()", native: StreamInterface._empty, comment: JRC.streamEmptyComment },
        { type: "method", signature: "static <T> Stream<T> ofNullable(T t)", native: StreamInterface._ofNullable, comment: JRC.streamOfNullableComment },
        { type: "method", signature: "static <T> Stream<T> iterate(T seed, UnaryOperator<T> f)", native: StreamInterface._iterate, comment: JRC.streamIterateComment },
        { type: "method", signature: "static <T> Stream<T> iterate(T seed, Predicate<? super T> hasNext, UnaryOperator<T> next)", native: StreamInterface._iterateWithCondition, comment: JRC.streamIterateWithConditionComment },
        { type: "method", signature: "static <T> Stream<T> generate(Supplier<? extends T> s)", native: StreamInterface._generate, comment: JRC.streamGenerateComment },
        { type: "method", signature: "static <T> Stream<T> concat(Stream<? extends T> a, Stream<? extends T> b)", native: StreamInterface._concat, comment: JRC.streamConcatComment },
        { type: "method", signature: "static <T> Stream.Builder<T> builder()", native: StreamInterface._builder, comment: JRC.streamBuilderComment },
        ...streamMethodDeclarations(),
    ]

    static type: NonPrimitiveType;

    static _ofSingle(t: ObjectClassOrNull): SystemStreamClass {
        return new SystemStreamClass([t]);
    }

    static _of(values: ObjectClassOrNull[]): SystemStreamClass {
        if (values == null) throw new NullPointerExceptionClass();
        return new SystemStreamClass(Array.from(values));
    }

    static _empty(): SystemStreamClass {
        return new SystemStreamClass([]);
    }

    static _ofNullable(t: ObjectClassOrNull): SystemStreamClass {
        return new SystemStreamClass(t == null ? [] : [t]);
    }

    static _iterate(seed: ObjectClassOrNull, f: any): SystemStreamClass {
        return new SystemStreamClass(new IterateSource(seed, javaFunction(f, FN.function)));
    }

    static _iterateWithCondition(seed: ObjectClassOrNull, hasNext: any, next: any): SystemStreamClass {
        return new SystemStreamClass(new IterateSource(seed, javaFunction(next, FN.function), javaFunction(hasNext, FN.predicate)));
    }

    static _generate(supplier: any): SystemStreamClass {
        return new SystemStreamClass(new GenerateSource(javaSupplier(supplier, FN.supplier)));
    }

    static _concat(a: any, b: any): SystemStreamClass {
        if (a == null || b == null) throw new NullPointerExceptionClass();
        return new SystemStreamClass(new ConcatSource(AbstractStreamClass.stageOf(a)!, AbstractStreamClass.stageOf(b)!));
    }

    static _builder(): SystemStreamBuilderClass {
        return new SystemStreamBuilderClass();
    }
}
