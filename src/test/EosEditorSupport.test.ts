/**
 * Code completion, signature help, outline, formatting and import of EOS programs (without browser)
 */
import { describe, expect, test } from "vitest";
import { decodeEosFile, importEosFiles } from "../client/workspace/EosFileImporter";
import { EosCompiler } from "../compiler/eos/EosCompiler";
import { EosCompletionService, findCallAtPosition } from "../compiler/eos/monacoproviders/EosCompletionService";
import { formatEosProgram } from "../compiler/eos/monacoproviders/EosIndentation";
import { buildEosOutline } from "../tools/outline/EosOutlineBuilder";

/** @param code § marks the cursor's position */
function complete(code: string): string[] {
    const offset = code.indexOf("§");
    const items = EosCompletionService.complete(code.replace("§", ""), offset);
    return items.sort((a, b) => a.sortText < b.sortText ? -1 : 1).map(item => item.label);
}

describe("code completion", () => {

    const DECLARATIONS = "k: Kreis\nt: Turtle\nn: Integer\n";

    test("members after a dot", () => {
        for (const code of [DECLARATIONS + "k.§", DECLARATIONS + "k.f§\nn := 5", DECLARATIONS + "k.§\nk.radius := 5"]) {
            const labels = complete(code);
            expect(labels).toEqual(expect.arrayContaining(["füllfarbe", "radius", "mittelpunktSetzen", "drehen", "füllfarbeSetzen"]));
            expect(labels).not.toContain("vor");
            expect(labels).not.toContain("n");
            expect(labels.indexOf("radius")).toBeLessThan(labels.indexOf("drehen"));
            expect(labels.indexOf("drehen")).toBeLessThan(labels.indexOf("radiusSetzen"));
        }
        expect(complete(DECLARATIONS + "n := k.§")).toContain("radius");
        expect(complete(DECLARATIONS + "k.füllfarbe.§")).toEqual(expect.arrayContaining(["rot", "setzeRGB"]));
    });

    test("types in declarations", () => {
        const labels = complete("k: §");
        expect(labels).toEqual(expect.arrayContaining(["Kreis", "Turtle", "Integer", "Fenster"]));
        expect(labels).not.toContain("GefüllteFigur");
        expect(labels).not.toContain("wiederhole ... mal");
    });

    test("names and statements at the beginning of a statement", () => {
        const labels = complete(DECLARATIONS + "§\nmethode haus(x: Integer)\nende");
        expect(labels).toEqual(expect.arrayContaining(["k", "t", "n", "haus", "ausgabe", "wiederhole ... mal", "wenn ... dann", "methode"]));
        expect(labels).not.toContain("eingabe");
        expect(labels).not.toContain("return");
    });

    test("variables of a method", () => {
        const labels = complete("a: Integer\nmethode m(b: Integer)\n   c: Integer\n   §\nende\nmethode m2(d: Integer)\nende");
        expect(labels).toEqual(expect.arrayContaining(["a", "b", "c", "return"]));
        expect(labels).not.toContain("d");
        expect(labels).not.toContain("methode");
    });

    test("members inside of für", () => {
        expect(complete(DECLARATIONS + "für k\n   §\n*für")).toEqual(expect.arrayContaining(["radius", "drehen", "n"]));
        expect(complete(DECLARATIONS + "für k\n   drehen(5)\n*für\n§")).not.toContain("radius");
    });

    test("constants which fit come first", () => {
        const expectConstantBeforeVariable = (code: string, constant: string) => {
            const labels = complete(DECLARATIONS + code);
            expect(labels).toEqual(expect.arrayContaining([constant, "k"]));
            expect(labels.indexOf(constant)).toBeLessThan(labels.indexOf("k"));
        };
        expectConstantBeforeVariable("k.füllfarbe := §", "rot");
        expectConstantBeforeVariable("k.randart := §", "gestrichelt");
        expectConstantBeforeVariable("k.füllfarbeSetzen(§)", "rot");
    });

    test("nothing in comments, texts, numbers and for new names", () => {
        for (const code of ["// ha§", "ausgabe('ha§')", "{ ha§ }", "methode ha§", "methode m(ha§)", "n: Integer\nn := 12§"]) {
            expect(complete(code), code).toEqual([]);
        }
    });
});

test("signature help: innermost call and parameter", () => {
    const module = EosCompiler.analyze("r: Rechteck\nr.eckenSetzen(1, quadrat(2, 3), 4\nmethode quadrat(a, b: Real): Real\n   return a\nende");
    const callAt = (column: number) => {
        const found = findCallAtPosition(module, { lineNumber: 2, column });
        return found && [found.call.target?.identifier, found.parameterIndex];
    };
    expect(callAt(5)).toBeUndefined();
    expect(callAt(16)).toEqual(["eckenSetzen", 0]);
    expect(callAt(26)).toEqual(["quadrat", 0]);
    expect(callAt(29)).toEqual(["quadrat", 1]);
    expect(callAt(33)).toEqual(["eckenSetzen", 2]);
});

test("outline", () => {
    const nodes = buildEosOutline("a, b: Integer\nm(1)\nmethode m(x: Integer; var y: Real): Real\n   h: Kreis\n   return 1.5\nende\nk: Kreis");
    expect(nodes.map(n => n.name + n.detail)).toEqual(["a: Integer", "b: Integer", "m(x: Integer; var y: Real): Real", "k: Kreis"]);
    expect(nodes[2].children.map(n => n.name)).toEqual(["h"]);
});

test("indentation", () => {
    const program = `wiederhole 3 mal
wenn a > 5 dann
      ausgabe(1)
sonst
ausgabe(2)   // bleibt
*wenn

*wiederhole
wiederhole
a := a + 1
*wiederhole solange a < 5
solange a > 0 tue
a := a - 1
*solange
{ Kommentar
     bleibt }
wenn wahr dann ausgabe(1) *wenn
methode m()
für k
drehen(5)
*für
ende
*wenn
a := 1`;
    expect(formatEosProgram(program.split("\n"), 3).join("\n")).toBe(`wiederhole 3 mal
   wenn a > 5 dann
      ausgabe(1)
   sonst
      ausgabe(2)   // bleibt
   *wenn

*wiederhole
wiederhole
   a := a + 1
*wiederhole solange a < 5
solange a > 0 tue
   a := a - 1
*solange
{ Kommentar
     bleibt }
wenn wahr dann ausgabe(1) *wenn
methode m()
   für k
      drehen(5)
   *für
ende
*wenn
a := 1`);
});

describe("import of .eos files", () => {

    const PROGRAM = "k: Kreis\nk.füllfarbe := weiß\n";
    const windows1252 = (text: string) => Uint8Array.from(text, c => c.charCodeAt(0));

    test("encoding", () => {
        expect(decodeEosFile(new TextEncoder().encode(PROGRAM))).toBe(PROGRAM);
        expect(decodeEosFile(windows1252(PROGRAM.replaceAll("\n", "\r\n")))).toBe(PROGRAM);
        expect(decodeEosFile(new Uint8Array(0))).toBe("");
    });

    test("header line of the original IDE", () => {
        expect(decodeEosFile(windows1252("// EOS 1.5 - Programm\r\n" + PROGRAM))).toBe(PROGRAM);
        expect(decodeEosFile(windows1252("// Mein Programm\n" + PROGRAM))).toBe("// Mein Programm\n" + PROGRAM);
    });

    test("workspace", async () => {
        const file = (name: string) => <File><any>{ name, arrayBuffer: async () => new TextEncoder().encode(PROGRAM).buffer };
        const one = await importEosFiles([file("Haus.eos")]);
        expect(one).toMatchObject({ name: "Haus", modules: [{ name: "Haus.eos", text: PROGRAM }], settings: { language: "EOS" } });
        expect((await importEosFiles([file("A.eos"), file("B.EOS")])).modules.map(m => m.name)).toEqual(["A.eos", "B.EOS"]);
    });
});

/** The other tests pass files to the compiler; in the IDE it takes them from the workspace. */
test("compiler finds the EOS files of a workspace", async () => {
    const { CompilerFile } = await import("../compiler/common/module/CompilerFile");
    const files = ["a.eos", "b", "c.txt", "d.java"].map(name => Object.assign(new CompilerFile(name), { isFolder: false }));
    files.forEach(file => file.setText("ausgabe(1)"));
    const compiler = new EosCompiler(<any>{
        getInterpreter: () => ({ isRunningOrPaused: () => false }),
        getCurrentWorkspace: () => ({ getFiles: () => files }),
        getCurrentProgrammingLanguage: () => ({ fileEndingWithOutDot: "eos" }),
        getSettings: () => ({ getValue: () => "allow" })
    });
    expect(compiler.compileIfDirty()).toBeDefined();
    expect(compiler.getAllModules().map(m => [m.file.name, m.isStartable()])).toEqual([["a.eos", true], ["b", true]]);
});

test("the implementations of the classes have all attributes and methods of the class table", async () => {
    const { getAllTypes } = await import("../compiler/eos/types/EosClassTable");
    const { EosClassType } = await import("../compiler/eos/types/EosTypes");
    const missing: string[] = [];
    for (const type of getAllTypes()) {
        if (!(type instanceof EosClassType) || !type.runtimeClass) continue;
        const members = [...type.getAllAttributes(), ...type.getAllMethods().filter(m => !m.attribute)];
        for (const member of members) {
            const name = "propertyName" in member ? member.propertyName : member.functionName;
            if (!(name in type.runtimeClass.prototype)) missing.push(type.identifier + "." + name);
            expect(member.getDocumentation(), member.identifier).toBeTruthy();
        }
    }
    expect(missing).toEqual([]);
});
