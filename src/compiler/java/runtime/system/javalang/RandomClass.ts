import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { ObjectClass } from "./ObjectClassStringClass";
import { IllegalArgumentExceptionClass } from "./IllegalArgumentException.ts";
import { DoubleStreamClass, IntStreamClass, LongStreamClass } from "../collections/stream/PrimitiveStreamClass.ts";
import { ValueSource } from "../collections/stream/StreamPipeline.ts";

export class RandomClass extends ObjectClass {

    static __javaDeclarations: LibraryDeclarations = [
        {type: "declaration", signature: "class Random extends Object" , comment: JRC.RandomClassComment},
        {type: "method", signature: "Random()", native: RandomClass.prototype._emptyConstructor},

        {type: "method", signature: "public static int randint(int from, int to)", template: 'Math.floor(Math.random()*(§2-(§1)+1)+§1)' , comment: JRC.randomRandIntComment},
        {type: "method", signature: "public final int nextInt(int to)", template: 'Math.floor(Math.random()*§2)', comment: JRC.randomNextIntComment},
        {type: "method", signature: "public static double randdouble(double from, double to)", template: '(Math.random()*(§2-(§1))+§1)' , comment: JRC.randomRandDoubleComment},

        // streams of random numbers
        {type: "method", signature: "public IntStream ints()", native: RandomClass.prototype._ints, comment: JRC.randomIntsComment},
        {type: "method", signature: "public IntStream ints(long streamSize)", native: RandomClass.prototype._intsSized, comment: JRC.randomIntsComment},
        {type: "method", signature: "public IntStream ints(int randomNumberOrigin, int randomNumberBound)", native: RandomClass.prototype._intsInRange, comment: JRC.randomIntsRangeComment},
        {type: "method", signature: "public IntStream ints(long streamSize, int randomNumberOrigin, int randomNumberBound)", native: RandomClass.prototype._intsSizedInRange, comment: JRC.randomIntsRangeComment},
        {type: "method", signature: "public LongStream longs()", native: RandomClass.prototype._longs, comment: JRC.randomLongsComment},
        {type: "method", signature: "public LongStream longs(long streamSize)", native: RandomClass.prototype._longsSized, comment: JRC.randomLongsComment},
        {type: "method", signature: "public LongStream longs(long randomNumberOrigin, long randomNumberBound)", native: RandomClass.prototype._longsInRange, comment: JRC.randomLongsRangeComment},
        {type: "method", signature: "public LongStream longs(long streamSize, long randomNumberOrigin, long randomNumberBound)", native: RandomClass.prototype._longsSizedInRange, comment: JRC.randomLongsRangeComment},
        {type: "method", signature: "public DoubleStream doubles()", native: RandomClass.prototype._doubles, comment: JRC.randomDoublesComment},
        {type: "method", signature: "public DoubleStream doubles(long streamSize)", native: RandomClass.prototype._doublesSized, comment: JRC.randomDoublesComment},
        {type: "method", signature: "public DoubleStream doubles(double randomNumberOrigin, double randomNumberBound)", native: RandomClass.prototype._doublesInRange, comment: JRC.randomDoublesRangeComment},
        {type: "method", signature: "public DoubleStream doubles(long streamSize, double randomNumberOrigin, double randomNumberBound)", native: RandomClass.prototype._doublesSizedInRange, comment: JRC.randomDoublesRangeComment},
    ]

    static type: NonPrimitiveType;

    constructor(){
        super();
    }

    _emptyConstructor(){
        return this;
    }

    // ------------------------------- streams of random numbers -------------------------------
    // As in java: the arguments are checked when the stream is created, sized streams know their size.

    static checkSize(streamSize: number) {
        if (streamSize < 0) throw new IllegalArgumentExceptionClass("size must be non-negative");
    }

    static checkRange(origin: number, bound: number) {
        if (!(origin < bound) || !Number.isFinite(bound - origin)) throw new IllegalArgumentExceptionClass("bound must be greater than origin");
    }

    /** integer in [origin, bound) */
    static integerBetween(origin: number, bound: number): number {
        return Math.min(bound - 1, origin + Math.floor(Math.random() * (bound - origin)));
    }

    /** any int value */
    static anyInt(): number {
        return RandomClass.integerBetween(-2147483648, 2147483648);
    }

    /** any long value (long values of this IDE are javascript numbers: between Long.MIN_VALUE and Long.MAX_VALUE) */
    static anyLong(): number {
        return RandomClass.integerBetween(Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1);
    }

    /** double in [origin, bound) */
    static doubleBetween(origin: number, bound: number): number {
        let r = origin + Math.random() * (bound - origin);
        return r < bound ? r : origin;
    }

    _ints(): IntStreamClass {
        return new IntStreamClass(new ValueSource(RandomClass.anyInt));
    }

    _intsSized(streamSize: number): IntStreamClass {
        RandomClass.checkSize(streamSize);
        return new IntStreamClass(new ValueSource(RandomClass.anyInt, streamSize));
    }

    _intsInRange(origin: number, bound: number): IntStreamClass {
        RandomClass.checkRange(origin, bound);
        return new IntStreamClass(new ValueSource(() => RandomClass.integerBetween(origin, bound)));
    }

    _intsSizedInRange(streamSize: number, origin: number, bound: number): IntStreamClass {
        RandomClass.checkSize(streamSize);
        RandomClass.checkRange(origin, bound);
        return new IntStreamClass(new ValueSource(() => RandomClass.integerBetween(origin, bound), streamSize));
    }

    _longs(): LongStreamClass {
        return new LongStreamClass(new ValueSource(RandomClass.anyLong));
    }

    _longsSized(streamSize: number): LongStreamClass {
        RandomClass.checkSize(streamSize);
        return new LongStreamClass(new ValueSource(RandomClass.anyLong, streamSize));
    }

    _longsInRange(origin: number, bound: number): LongStreamClass {
        RandomClass.checkRange(origin, bound);
        return new LongStreamClass(new ValueSource(() => RandomClass.integerBetween(origin, bound)));
    }

    _longsSizedInRange(streamSize: number, origin: number, bound: number): LongStreamClass {
        RandomClass.checkSize(streamSize);
        RandomClass.checkRange(origin, bound);
        return new LongStreamClass(new ValueSource(() => RandomClass.integerBetween(origin, bound), streamSize));
    }

    /** as in java: values from 0.0 (inclusive) to 1.0 (exclusive) */
    _doubles(): DoubleStreamClass {
        return new DoubleStreamClass(new ValueSource(Math.random));
    }

    _doublesSized(streamSize: number): DoubleStreamClass {
        RandomClass.checkSize(streamSize);
        return new DoubleStreamClass(new ValueSource(Math.random, streamSize));
    }

    _doublesInRange(origin: number, bound: number): DoubleStreamClass {
        RandomClass.checkRange(origin, bound);
        return new DoubleStreamClass(new ValueSource(() => RandomClass.doubleBetween(origin, bound)));
    }

    _doublesSizedInRange(streamSize: number, origin: number, bound: number): DoubleStreamClass {
        RandomClass.checkSize(streamSize);
        RandomClass.checkRange(origin, bound);
        return new DoubleStreamClass(new ValueSource(() => RandomClass.doubleBetween(origin, bound), streamSize));
    }

}