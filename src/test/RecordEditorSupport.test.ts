/**
 * Editor support for records which works without browser: symbols of record components for rename and references
 * (RecordComponentSymbols), declarations shown by hover.
 */
import { describe, expect, test } from "vitest";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { Position } from "../compiler/common/range/Position";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import type { JavaCompiledModule } from "../compiler/java/module/JavaCompiledModule";
import { RecordComponentSymbols } from "../compiler/java/monacoproviders/RecordComponentSymbols";
import { JavaClass } from "../compiler/java/types/JavaClass";

async function compile(code: string) {
    const compiler = new JavaCompiler();
    const file = new CompilerFile("Main.java");
    file.setText(code);
    compiler.setFiles([file]);
    const executable: any = await compiler.compileIfDirty();
    expect(executable.getAllErrors().filter((e: any) => e.level == "error").map((e: any) => e.message)).toEqual([]);
    const module = <JavaCompiledModule>compiler.findModuleByFile(file);
    return { compiler, module, lines: code.split("\n") };
}

/** position of the n-th occurrence (0-based) of text in the code */
function positionOf(lines: string[], text: string, occurrence: number = 0): Position {
    let found = 0;
    for (let i = 0; i < lines.length; i++) {
        let column = lines[i].indexOf(text);
        while (column >= 0) {
            if (found++ == occurrence) return new Position(i + 1, column + 1);
            column = lines[i].indexOf(text, column + 1);
        }
    }
    throw new Error("not found: " + text);
}

describe("quickfixes of switches which aren't exhaustive", () => {

    /** applies the edit of the quickfix with the given title to code */
    async function applyQuickfix(code: string, title: string): Promise<string> {
        const compiler = new JavaCompiler();
        const file = new CompilerFile("Main.java");
        file.setText(code);
        compiler.setFiles([file]);
        await compiler.compileIfDirty();
        const module = <JavaCompiledModule>compiler.findModuleByFile(file);
        const lines = code.split("\n");
        const model: any = { uri: "test", getVersionId: () => 1, getLineContent: (n: number) => lines[n - 1] };
        const action = module.quickfixes.map(qf => qf.provideCodeAction(model)).find(a => a?.title == title);
        expect(action, title).toBeDefined();
        const edit: any = (<any>action!.edit!.edits[0]).textEdit;
        const range = edit.range;
        const offset = (line: number, column: number) => lines.slice(0, line - 1).reduce((sum, l) => sum + l.length + 1, 0) + column - 1;
        return code.substring(0, offset(range.startLineNumber, range.startColumn)) + edit.text + code.substring(offset(range.endLineNumber, range.endColumn));
    }

    const code = [
        "enum Color { RED, GREEN, BLUE }",
        "String f(Color c) {",
        "   return switch (c) {",
        "      case RED -> \"r\";",
        "   };",
        "}"
    ].join("\n");

    test("missing enum constants", async () => {
        expect(await applyQuickfix(code, "Fehlende case-Zweige ergänzen")).toBe([
            "enum Color { RED, GREEN, BLUE }",
            "String f(Color c) {",
            "   return switch (c) {",
            "      case RED -> \"r\";",
            "      case GREEN -> throw new UnsupportedOperationException(\"TODO\");",
            "      case BLUE -> throw new UnsupportedOperationException(\"TODO\");",
            "   };",
            "}"
        ].join("\n"));
    });

    test("default label in a switch statement with labels and closing brace in one line", async () => {
        let statement = "Object o = 1;\nswitch (o) { case Integer i -> println(i); }";
        expect(await applyQuickfix(statement, "default-Zweig ergänzen")).toBe(
            "Object o = 1;\nswitch (o) { case Integer i -> println(i); \n   default -> { }\n}");
    });

});

describe("record components in rename and references", () => {

    const code = [
        "record Point(int x, int y) {",             // 1
        "   Point {",                               // 2
        "      if (x < 0) x = 0;",                  // 3
        "   }",                                     // 4
        "   int sum() { return x + this.x; }",      // 5
        "}",                                        // 6
        "Point p = new Point(1, 2);",               // 7
        "println(p.x() + p.y());",                  // 8
        "if (p instanceof Point(var a, var b)) println(a);"     // 9
    ].join("\n");

    test("field, accessor and compact constructor parameter are one symbol", async () => {
        const { module, compiler, lines } = await compile(code);
        const modules = <JavaCompiledModule[]>compiler.getAllModules();

        for (let [text, occurrence] of [["x", 0], ["x()", 0]] as [string, number][]) {
            let position = positionOf(lines, text, occurrence);
            let usage = module.compiledSymbolsUsageTracker.findSymbolAtPosition(position);
            expect(usage, text).toBeDefined();
            let usages = RecordComponentSymbols.usagePositions(usage!.symbol, modules)!;
            let lineNumbers = usages.map(up => up.range.startLineNumber).sort((a, b) => a - b);
            // component (1), parameter in compact constructor (3, twice), field (5, twice), accessor call (8)
            expect(lineNumbers, text).toEqual([1, 3, 3, 5, 5, 8]);
        }
    });

    test("y is another component", async () => {
        const { module, compiler, lines } = await compile(code);
        const modules = <JavaCompiledModule[]>compiler.getAllModules();
        let usage = module.compiledSymbolsUsageTracker.findSymbolAtPosition(positionOf(lines, "y()"));
        let usages = RecordComponentSymbols.usagePositions(usage!.symbol, modules)!;
        expect(usages.map(up => up.range.startLineNumber).sort()).toEqual([1, 8]);
    });

    test("declaration of a record (hover)", async () => {
        const { module } = await compile("public record Pair<A, B>(A first, String... rest) implements Comparable<Pair<A, B>> {\n   public int compareTo(Pair<A, B> o) { return 0; }\n}");
        const record = <JavaClass>module.types.find(t => t.identifier == "Pair");
        expect(record.getDeclaration()).toBe("public record Pair<A, B>(A first, String... rest) implements Comparable<Pair<A, B>>");
    });

});
