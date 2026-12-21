import { describe, expect, test } from "vitest";
import * as monaco from "monaco-editor";
import { AssemblyFormatter } from "../compiler/assembly/monacoproviders/AssemblyFormatter";

describe("AssemblyFormatter", () => {
    const formatter = Object.create(AssemblyFormatter.prototype) as AssemblyFormatter;

    test("uses one indent level for code and word directives", () => {
        const source = [
            "loop: load (address)",
            "result: word 0",
            "        hold",
        ].join("\n");

        expect(formatter.getCommonIndentLevelFromText(source, "none")).toBe(9);
    });

    test("caps the common indent level", () => {
        const source = [
            "longCodeLabel: load 1",
            "longerDataLabel: word 0",
        ].join("\n");

        expect(formatter.getCommonIndentLevelFromText(source, 8)).toBe(8);
        expect(formatter.getCommonIndentLevelFromText(source, 10)).toBe(10);
        expect(formatter.getCommonIndentLevelFromText(source, "none")).toBe(18);
    });

    test("formats code and word directives to one capped column without damaging long labels", () => {
        const model = monaco.editor.createModel([
            "  load 1",
            "loop:  hold",
            "longDataLabel:   word 0",
        ].join("\n"));

        model.applyEdits(formatter.getFormattingEdits(model, 8));

        expect(model.getValue()).toBe([
            "       load 1",
            "loop:  hold",
            "longDataLabel: word 0",
        ].join("\n"));
        model.dispose();
    });

    test("keeps line numbers after # comments", () => {
        const source = [
            "#Algorithmus",
            "Start:\t",
            "   LOAD \tf1",
            "\tJMPNP\tEnde",
            "\tJMP\tStart",
            "Ende:\tHOLD",
            "",
            "#Datenteil",
            "f1:\tWORD 5",
        ].join("\n");
        const model = monaco.editor.createModel(source);

        model.applyEdits(formatter.getFormattingEdits(model, 8));

        expect(model.getValue()).toBe([
            "#Algorithmus",
            "Start:\t",
            "       LOAD \tf1",
            "       JMPNP\tEnde",
            "       JMP\tStart",
            "Ende:  HOLD",
            "",
            "#Datenteil",
            "f1:    WORD 5",
        ].join("\n"));
        model.dispose();
    });
});
