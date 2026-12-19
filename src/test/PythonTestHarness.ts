/**
 * Test harness for the python test files in src/test/python/*.py.
 *
 * vitest treats every .py file there as a test file of its own (see "include" in vitest.config.ts): the plugin
 * pythonTestFilePlugin in vitest.config.ts transforms each .py file into a small module that calls
 * runPythonTestFile(source, fileName).
 *
 * The file is split at the markers """:: (start of a docstring). Each block is one test: the first line after
 * the marker is the title, an optional JSON object in the docstring holds
 *  - expectedOutput: expected standard output (exact match),
 *  - expectedError: { "type": "ZeroDivisionError", "line": 4 } uncaught exception expected (line relative to
 *    the block: the """:: line is line 1),
 *  - input: lines returned by input().
 * Libraries the program imports are loaded from src/compiler/python/pyodide-packages before it runs (as in the
 * IDE). Libraries imported while the program runs can't be loaded in mode "basic" (see ide_imports.py).
 * Without expectedError the program has to end without uncaught exception, so failing assert statements fail
 * the test.
 *
 * Programs run through the whole IDE stack (PythonCompiler, Interpreter, PythonRuntime), with pyodide running
 * in process in blocking mode "basic" (PythonInProcessHost).
 */
import chalk from "chalk";
import { test } from "vitest";
import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { PythonCompiler } from "../compiler/python/PythonCompiler";
import { PythonInProcessHost } from "../compiler/python/runtime/PythonInProcessHost";
import { PythonHosts } from "../compiler/python/runtime/PythonHosts";
import { PythonLibraryManager } from "../compiler/python/libraries/PythonLibraryManager";
import { GRAPHICS2D_FONTS, type FromEngine, type ProgramError, type RunStatus } from "../compiler/python/runtime/PythonProtocol";
import { getLine, getLineNumber, threeDez } from "../tools/StringTools";
import { SoundTools } from "../tools/SoundTools";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";
import fs from "fs";
import path from "path";
import type { CompilerUserLibrary } from "../compiler/common/module/CompilerUserLibrary";

type TestInfo = {
    expectedOutput?: string,
    expectedError?: { type: string, line?: number },
    /** text which the traceback of the error has to contain */
    expectedTraceback?: string,
    input?: string[]
}

/**
 * vitest's default of 5 s is too short: the first test of each worker loads pyodide, and tests that import a
 * library load its wheels (pandas, sympy, pygame: ~1-3 s each when run alone, ~5 s in the full parallel run).
 */
const PYTHON_TEST_TIMEOUT_MS = 30_000;

let hostPromise: Promise<PythonInProcessHost> | undefined;

/**
 * pyodide is loaded once per vitest worker (test files share module state, see vitest.config.ts)
 */
export function getHost(): Promise<PythonInProcessHost> {
    if (!hostPromise) {
        hostPromise = (async () => {
            const { loadPyodide } = await import("pyodide");
            const indexURL = path.resolve(import.meta.dirname, "../../node_modules/pyodide") + path.sep;
            // packages of the workspace (without packageBaseUrl pyodide would download them from its CDN)
            const packageBaseUrl = path.resolve(import.meta.dirname, "../compiler/python/pyodide-packages") + path.sep;
            // the IDE's spritesheet for spritelibrary.py (in the browser the engine reads it with XMLHttpRequest)
            const resources = {
                systemSpritesheet: {
                    png: path.resolve(import.meta.dirname, "../../assets/graphics/spritesheet.png"),
                    json: path.resolve(import.meta.dirname, "../../assets/graphics/spritesheet.json.txt")
                },
                // fonts of graphics2d
                fonts: Object.fromEntries(Object.entries(GRAPHICS2D_FONTS).map(([name, file]) =>
                    [name, path.resolve(import.meta.dirname, "../../assets/fonts", file)])),
                // sounds of the library system
                sounds: SoundTools.sounds.map(sound => sound.name),
                readBinary: (file: string) => new Uint8Array(fs.readFileSync(file))
            };
            const host = new PythonInProcessHost(() => loadPyodide({ indexURL: indexURL, packageBaseUrl: packageBaseUrl }), resources);
            await host.ensureReady();
            PythonHosts.setFactory(() => host);
            return host;
        })();
    }
    return hostPromise;
}

export function runPythonTestFile(sourcecode: string, file: string) {
    sourcecode = sourcecode.replace(/\r\n/g, "\n");
    const marker = '"""::';
    let testBegin = sourcecode.indexOf(marker);
    while (testBegin >= 0) {
        const lineOffset = getLineNumber(sourcecode, testBegin);
        const titleBegin = sourcecode.indexOf("\n", testBegin) + 1;
        const titleEnd = sourcecode.indexOf("\n", titleBegin);
        const title = sourcecode.substring(titleBegin, titleEnd).trim();

        let testEnd = sourcecode.indexOf(marker, testBegin + 1);
        if (testEnd < 0) testEnd = sourcecode.length;
        const code = sourcecode.substring(testBegin, testEnd);

        const headerEnd = sourcecode.indexOf('"""', testBegin + marker.length);
        let testInfo: TestInfo = {};
        const leftCurlyBraceIndex = sourcecode.indexOf("{", testBegin);
        if (leftCurlyBraceIndex >= 0 && leftCurlyBraceIndex < headerEnd) {
            testInfo = JSON.parse(sourcecode.substring(leftCurlyBraceIndex, headerEnd));
        }

        runTest(title, code, lineOffset, testInfo);

        testBegin = sourcecode.indexOf(marker, testBegin + 1);
    }
}

/**
 * A line "#:: library mylib/graph.py" starts a file of user library mylib (package mylib, path graph.py in it). The
 * main file keeps all lines of the block, the lines of library files replaced by empty lines.
 */
function splitUserLibraries(program: string): { main: string, libraries: CompilerUserLibrary[] } {
    const lines = program.split("\n");
    const owner: (string | undefined)[] = [];
    let current: string | undefined = undefined;
    const paths: string[] = [];
    for (const line of lines) {
        const match = /^#::\s*library\s+(\S+)/.exec(line);
        if (match) {
            current = match[1];
            paths.push(current);
            owner.push("#");
        } else {
            owner.push(current);
        }
    }
    const main = lines.map((line, i) => owner[i] === undefined ? line : "").join("\n");
    const libraries: Map<string, CompilerUserLibrary> = new Map();
    for (const path of paths) {
        const slash = path.indexOf("/");
        const pkg = path.substring(0, slash);
        let library = libraries.get(pkg);
        if (!library) {
            library = { versionId: libraries.size + 1, name: pkg, version: 1, files: [], systemLibraries: [], pythonPackage: pkg };
            libraries.set(pkg, library);
        }
        const file = new CompilerFile(path.substring(slash + 1));
        file.setText(lines.filter((_, i) => owner[i] === path).join("\n"));
        library.files.push(file);
    }
    return { main, libraries: Array.from(libraries.values()) };
}

function runTest(name: string, program: string, lineOffset: number, testInfo: TestInfo) {

    test(name, async () => {
        const host = await getHost();
        const engine = host.engine!;

        const { main, libraries } = splitUserLibraries(program);
        const file = new CompilerFile("main.py");
        file.setText(main);

        const compiler = new PythonCompiler();
        compiler.setFiles([file]);
        compiler.setUserLibraries(libraries);
        // runSynchronously can't load libraries
        const libraryFiles = libraries.flatMap(l => l.files.map(f => ({ path: l.pythonPackage + "/" + f.name, text: f.getText() })));
        await engine.loadImportedPackages([{ path: "main.py", text: main }, ...libraryFiles], PythonLibraryManager.getLibraryModules());

        const executable = compiler.compileIfDirty();
        if (!executable) throw new Error("No executable");

        let stdout = "";
        let stderr = "";
        let done: { status: RunStatus, error: ProgramError | null } | undefined;
        const listener = (message: FromEngine) => {
            switch (message.type) {
                case "stdout": stdout += message.text; break;
                case "stderr": stderr += message.text; break;
                case "done": done = message; break;
            }
        };
        host.addListener(listener);
        engine.inputQueue = (testInfo.input ?? []).slice();

        const printManager = new StoreOutputPrintManager();
        const interpreter = new Interpreter({ printManager: printManager });
        try {
            interpreter.setExecutable(executable);
            interpreter.runMainProgramSynchronously();
        } finally {
            host.removeListener(listener);
        }

        const failures: string[] = [];
        if (!done) {
            failures.push("Program didn't finish.");
        } else if (testInfo.expectedError) {
            const error = done.error;
            if (done.status != "error" || !error) {
                failures.push(`Expected error ${testInfo.expectedError.type}, but program ended with status ${done.status}.`);
            } else if (error.type != testInfo.expectedError.type ||
                (testInfo.expectedError.line !== undefined && error.line != testInfo.expectedError.line)) {
                failures.push(`Expected error ${testInfo.expectedError.type}` +
                    (testInfo.expectedError.line !== undefined ? ` on line ${testInfo.expectedError.line}` : "") +
                    `, but got ${error.type} on line ${error.line}: ${error.message}`);
            }
        } else if (done.status == "error") {
            failures.push("Uncaught error:\n" + (done.error?.traceback ?? ""));
            if (done.error?.line) printCode(program, done.error.line, lineOffset);
        } else if (done.status == "stopped") {
            failures.push("Program has been stopped.");
        }

        if (testInfo.expectedTraceback !== undefined && !(done?.error?.traceback ?? "").includes(testInfo.expectedTraceback)) {
            failures.push("Traceback doesn't contain " + JSON.stringify(testInfo.expectedTraceback) + ":\n" + (done?.error?.traceback ?? ""));
        }

        if (testInfo.expectedOutput !== undefined && stdout != testInfo.expectedOutput) {
            failures.push("Output doesn't match expected output.\nExpected: " + JSON.stringify(testInfo.expectedOutput) +
                "\nActual:   " + JSON.stringify(stdout));
        }

        if (failures.length > 0) {
            console.log(chalk.gray("Position:    ") + chalk.white("Test beginning with Line ") + chalk.blue(lineOffset));
            if (stderr) console.log(chalk.gray("stderr:      ") + stderr);
            throw new Error(failures.join("\n"));
        }
    }, PYTHON_TEST_TIMEOUT_MS);

}

function printCode(code: string, errorLine: number, lineOffset: number) {
    for (let i = -4; i <= 2; i++) {
        const line = errorLine + i;
        if (line < 1) continue;
        if (i == 0) {
            console.log(chalk.blue(threeDez(line + lineOffset - 1) + ": ") + chalk.italic.white(getLine(code, line)))
        } else {
            console.log(chalk.blue(threeDez(line + lineOffset - 1) + ": ") + chalk.gray(getLine(code, line)))
        }
    }
}
