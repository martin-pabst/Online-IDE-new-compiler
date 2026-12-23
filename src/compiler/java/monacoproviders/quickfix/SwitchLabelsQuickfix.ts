import * as monaco from 'monaco-editor';
import { Error } from "../../../common/Error.ts";
import { IRange } from "../../../common/range/Range.ts";
import { Quickfix } from "./Quickfix.ts";

/**
 * Quickfix of a switch which isn't exhaustive: inserts case labels for the missing enum constants or a default label
 * in front of the switch's closing }. The new labels have the switch's kind of labels (-> or :) and a body which
 * compiles: an empty block or break; in switch statements, throwing an exception in switch expressions.
 */
export class SwitchLabelsQuickfix extends Quickfix {

    /**
     * @param switchRange range of the switch statement or expression; it ends with its closing }
     * @param labels e.g. ["case BLUE", "case GREEN"] or ["default"]
     */
    constructor(private switchRange: IRange, private labels: string[], private isArrow: boolean, private isExpression: boolean,
        private title: string, error: Error) {
        super(error.range, error);
    }

    /**
     * Lines with the labels and their bodies
     * @param indentation indentation of the labels
     * @param unit one level of indentation
     */
    static labelsText(labels: string[], isArrow: boolean, isExpression: boolean, indentation: string, unit: string): string {
        let body = isExpression ? 'throw new UnsupportedOperationException("TODO");' : isArrow ? "{ }" : "break;";
        return labels.map(label => isArrow ? `${indentation}${label} -> ${body}\n`
            : `${indentation}${label}:\n${indentation}${unit}${body}\n`).join("");
    }

    provideCodeAction(model: monaco.editor.ITextModel): monaco.languages.CodeAction | undefined {
        let lineNumber = this.switchRange.endLineNumber;
        let line = model.getLineContent(lineNumber);
        let closingColumn = this.switchRange.endColumn - 1;      // column of }
        let indentation = line.match(/^\s*/)![0];
        let unit = "   ";
        let text = SwitchLabelsQuickfix.labelsText(this.labels, this.isArrow, this.isExpression, indentation + unit, unit);

        let range: monaco.IRange;
        if (line.substring(0, closingColumn - 1).trim() == "") {
            // } is the first token in its line: the labels are inserted in front of this line
            range = { startLineNumber: lineNumber, startColumn: 1, endLineNumber: lineNumber, endColumn: 1 };
        } else {
            // e.g. switch (c) { case RED -> 1; }: the labels get lines of their own in front of }
            range = { startLineNumber: lineNumber, startColumn: closingColumn, endLineNumber: lineNumber, endColumn: closingColumn };
            text = "\n" + text + indentation;
        }

        return {
            title: this.title,
            diagnostics: [],
            kind: 'quickfix',
            edit: {
                edits: [{ resource: model.uri, textEdit: { range, text }, versionId: model.getVersionId() }]
            }
        };
    }

}
