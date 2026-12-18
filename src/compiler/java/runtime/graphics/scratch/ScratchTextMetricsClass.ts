import { CallbackParameter } from "../../../../common/interpreter/CallbackParameter";
import { Thread } from "../../../../common/interpreter/Thread";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { ArrayListClass } from "../../system/collections/ArrayListClass";
import { ObjectClass, StringClass } from "../../system/javalang/ObjectClassStringClass";
import { SRC } from "./ScratchLibraryComments";

/**
 * How big a text is when it is drawn, mirroring the record org.openpatch.scratch.TextMetrics:
 * its lines as they wrap, the size of the words and of the box around them, in stage pixels.
 * Made by Text.measure(); the accessors are the record's.
 */
export class ScratchTextMetricsClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch", signature: "class TextMetrics extends Object", comment: SRC.textMetricsClassComment },
        { type: "method", signature: "java.util.List<String> lines()", java: ScratchTextMetricsClass.prototype._mj$lines$List$, comment: SRC.textMetricsLinesComment },
        { type: "method", signature: "double width()", template: "§1.mWidth", comment: SRC.textMetricsWidthComment },
        { type: "method", signature: "double height()", template: "§1.mHeight", comment: SRC.textMetricsHeightComment },
        { type: "method", signature: "double lineHeight()", template: "§1.mLineHeight", comment: SRC.textMetricsLineHeightComment },
        { type: "method", signature: "double baseline()", template: "§1.mBaseline", comment: SRC.textMetricsBaselineComment },
        { type: "method", signature: "double boxWidth()", template: "§1.mBoxWidth", comment: SRC.textMetricsBoxWidthComment },
        { type: "method", signature: "double boxHeight()", template: "§1.mBoxHeight", comment: SRC.textMetricsBoxHeightComment },
        { type: "method", signature: "double padding()", template: "§1.mPadding", comment: SRC.textMetricsPaddingComment },
        { type: "method", signature: "int lineCount()", native: ScratchTextMetricsClass.prototype._lineCount, comment: SRC.textMetricsLineCountComment },
        { type: "method", signature: "boolean fitsIn(double width, double height)", native: ScratchTextMetricsClass.prototype._fitsIn, comment: SRC.textMetricsFitsInComment },
    ];

    static type: NonPrimitiveType;

    constructor(readonly mLines: string[] = [], readonly mWidth: number = 0, readonly mHeight: number = 0,
        readonly mLineHeight: number = 0, readonly mBaseline: number = 0, readonly mBoxWidth: number = 0,
        readonly mBoxHeight: number = 0, readonly mPadding: number = 0) {
        super();
    }

    _mj$lines$List$(t: Thread, callback: CallbackParameter) {
        t.s.push(new ArrayListClass(this.mLines.map(line => new StringClass(line))));
        if (callback) callback();
    }

    _lineCount(): number { return this.mLines.length; }

    _fitsIn(width: number, height: number): boolean {
        return this.mBoxWidth <= width && this.mBoxHeight <= height;
    }
}
