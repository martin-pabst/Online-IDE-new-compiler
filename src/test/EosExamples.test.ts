/**
 * The example programs of the original EOS (src/test/eos/examples; links/rechts replaced by linksdrehen/rechtsdrehen)
 */
import fs from "fs";
import path from "path";
import { describe, expect, test } from "vitest";
import { EosCompiler } from "../compiler/eos/EosCompiler";
import { EosCompletionService } from "../compiler/eos/monacoproviders/EosCompletionService";
import { formatEosProgram } from "../compiler/eos/monacoproviders/EosIndentation";
import { describePicture } from "./EosPictureTools";
import { compileEos, runEos } from "./EosTestHarness";

const directory = path.resolve(import.meta.dirname, "eos/examples");
const examples = fs.readdirSync(directory).map(name => ({ name, source: fs.readFileSync(path.join(directory, name), "utf-8") }));

const programsWithoutFigures = ["StringTest.eos", "methodetest.eos", "methodetest2.eos"];

describe.each(examples)("$name", ({ name, source }) => {

    test("runs and draws something", () => {
        const compiled = compileEos(source);
        expect(compiled.module.errors.map(e => `${e.range.startLineNumber}: ${e.message}`)).toEqual([]);

        const [fine, fused] = [false, true].map(withFusedSteps => runEos(compiled, withFusedSteps, [], 20000));
        for (const run of [fine, fused]) {
            expect(run.errorsOfCode).toEqual([]);
            expect(run.errorMessage).toBeUndefined();
            if (!programsWithoutFigures.includes(name)) expect(describePicture(run.scene).length).toBeGreaterThan(0);
        }
        // (endless programs aren't stopped after exactly the same number of steps)
        if (fine.steps < 20000) expect(describePicture(fused.scene)).toEqual(describePicture(fine.scene));
    });

    test("formatting changes only the indentation", () => {
        const lines = source.split("\n");
        const formatted = formatEosProgram(lines, 3);
        expect(formatted.map(l => l.trim())).toEqual(lines.map(l => l.trim()));
        expect(formatEosProgram(formatted, 3)).toEqual(formatted);
    });

    test("unfinished programs", () => {
        const step = Math.max(1, Math.floor(source.length / 150));
        for (let end = 0; end < source.length; end += step) {
            EosCompiler.analyze(source.substring(0, end));
            EosCompiler.analyze(source.substring(end));
            if (end % (5 * step) == 0) EosCompletionService.complete(source, end);
        }
    });
});
