/**
 * Java formatter with code which isn't correct (yet): formatting is triggered by typing enter, too.
 */
import "../compiler/common/interpreter/Interpreter";   // has to be imported first (import cycle)
import * as monaco from "monaco-editor";
import { describe, expect, test } from "vitest";
import type { JavaLanguage } from "../compiler/java/JavaLanguage";
import { JavaFormatter } from "../compiler/java/monacoproviders/JavaFormatter";

class TestableJavaFormatter extends JavaFormatter {
    protected findMainForModel(_model: monaco.editor.ITextModel) {
        return undefined;
    }
}

const formatter = new TestableJavaFormatter(<JavaLanguage><unknown>{
    monacoLanguageSelector: "formatter-test", mains: [], getSettings: () => ({ getValue: () => undefined })
});

function format(code: string): string {
    const model = monaco.editor.createModel(code);
    model.setEOL(monaco.editor.EndOfLineSequence.LF);
    try {
        model.applyEdits(formatter.format(model));
        return model.getValue();
    } finally {
        model.dispose();
    }
}

describe("java formatter", () => {

    test("indents blocks", () => {
        expect(format("class A {\nint x;\nvoid f() {\nx = 1;\n}\n}\n")).toBe("class A {\n   int x;\n   void f() {\n      x = 1;\n   }\n}\n");
    });

    test("indents switch statements", () => {
        const indentations = (code: string) => code.split("\n").map(line => line.match(/^ */)![0].length);
        const formatted = "switch(x) {\n   case 1:\n      f();\n      break;\n   default:\n      g();\n}\nh();\n";
        const expected = [0, 3, 6, 6, 3, 6, 0, 0, 0];
        expect(indentations(format(formatted))).toEqual(expected);
        expect(indentations(format(formatted.replace(/^ +/gm, "")))).toEqual(expected);
        expect(indentations(format(formatted.replace(/^ */gm, "            "))).slice(1, 8)).toEqual(expected.slice(1, 8));
    });

    test("doesn't delete code in front of case, default and }", () => {
        for (const code of ["int x = switch(1) { case 1 -> 2; default -> 0; };\n", "f(); switch(x) { case 1 : g(); }\n",
            "interface I {\n   default void f() { }\n}\n"]) {
            expect(format(code)).toBe(code);
        }
    });

    test("unterminated string: the following lines aren't changed", () => {
        const code = "String s = \"abc;\nint x = 1;\nchar c = '\nint y = 2;\n";
        expect(format(code)).toBe(code);
    });

    test("operators next to each other: no overlapping edits", () => {
        expect(format("Box b :  =\n").replace(/\s/g, "")).toBe("Boxb:=");
    });

    test("too many closing brackets", () => {
        expect(() => format("}\n}\n}\nvoid f() {\n f(); }\n")).not.toThrow();
        // the code after them is indented as usual
        expect(format("}\n}\nclass A {\nint x;\n}\n")).toBe("}\n}\nclass A {\n   int x;\n}\n");
    });

});
