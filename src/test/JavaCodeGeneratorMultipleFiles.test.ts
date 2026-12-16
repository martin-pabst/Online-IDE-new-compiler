/**
 * Programs whose classes are spread over several files. The code generator compiles one module after the other, so
 * a module must not depend on members which the code generator of another module creates.
 */
import "../compiler/common/interpreter/Interpreter";   // has to be imported before JavaCompiler (import cycle)
import { describe, expect, test } from "vitest";
import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

function file(name: string, text: string): CompilerFile {
    const f = new CompilerFile(name);
    f.setText(text);
    return f;
}

/**
 * Compiles the files in the given order and runs the main program if there are no errors.
 * @param start file with the main program, if there are several of them
 * @returns output of the last run
 */
async function compileAndRun(files: CompilerFile[], start?: CompilerFile, numberOfRuns: number = 1): Promise<{ errors: string[], output: string }> {
    const compiler = new JavaCompiler();
    compiler.setFiles(files);
    const executable = (await compiler.compileIfDirty())!;
    const errors = executable.getAllErrors().filter(e => e.level == "error").map(e => e.message);
    if (errors.length > 0) return { errors, output: "" };

    const printManager = new StoreOutputPrintManager();
    const interpreter = new Interpreter({ printManager: printManager });
    interpreter.setExecutable(executable);
    if (start) executable.findStartableModule = () => executable.getModuleManager().getModules().find(m => m.file == start)!;
    for (let i = 0; i < numberOfRuns; i++) interpreter.runMainProgramSynchronously();
    return { errors, output: printManager.output };
}

describe("code generation of several files", () => {

    test("main program calls a method which is declared outside of classes in another file", async () => {
        const main = file("Main.java", "int x = 1;\ncount();\ncount();\nprintln(x);\nprintln(getX());");
        const other = file("Other.java", "int x;\nvoid count() { x += 10; printX(); }\nvoid printX() { println(x); }\nint getX() { return x; }");

        // both files contain a main program, so the one to start has to be chosen
        for (const files of [[main, other], [other, main]]) {
            const result = await compileAndRun(files, main);
            expect(result.errors).toEqual([]);
            expect(result.output).toBe("10\n20\n1\n20\n");
        }
    });

    test("each program run starts with new variables of the main program", async () => {
        const main = file("Main.java", "int x;\nx++;\ncount();\nprintln(x);");
        const other = file("Other.java", "int y;\nvoid count() { y++; println(y); }");
        const result = await compileAndRun([main, other], main, 3);
        expect(result.errors).toEqual([]);
        expect(result.output).toBe("1\n1\n");
    });

    for (const mainProgramFirst of [true, false]) {
        test(`toJson/fromJson of a class declared in another file (main program compiled ${mainProgramFirst ? "first" : "last"})`, async () => {
            const main = file("Main.java", "Q a = new Q();\na.x = 3;\nQ b = Q.fromJson(a.toJson());\nprintln(b.x);");
            const q = file("Q.java", "class Q {\n    int x;\n}");

            const result = await compileAndRun(mainProgramFirst ? [main, q] : [q, main]);

            expect(result.errors).toEqual([]);
            expect(result.output).toBe("3\n");
        });
    }

});
