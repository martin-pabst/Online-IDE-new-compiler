/**
 * Setting programmingLanguages.EOS.attributeType: positions and lengths of figures are Integer or Real
 */
import { afterEach, describe, expect, test } from "vitest";
import type { IMain } from "../compiler/common/IMain";
import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { EosClassesTab } from "../compiler/eos/diagrams/EosClassesTab";
import { EosCompiler } from "../compiler/eos/EosCompiler";
import { EosRepl } from "../compiler/eos/repl/EosRepl";
import { setMeasureType, type MeasureTypeName } from "../compiler/eos/types/EosTypes";
import { TabManager } from "../tools/TabManager";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

// test files share the class table
afterEach(() => setMeasureType("Real"));

class IdeInstance {

    printManager = new StoreOutputPrintManager();
    interpreter = new Interpreter({ printManager: this.printManager });
    file = new CompilerFile("Test.eos");
    files = [this.file];
    compiler: EosCompiler;
    repl: EosRepl;
    main: IMain;

    constructor(public attributeType: MeasureTypeName | undefined, program: string) {
        this.main = <IMain><unknown>{
            getInterpreter: () => this.interpreter,
            getCompiler: () => this.compiler,
            getRepl: () => this.repl,
            getCurrentWorkspace: () => ({
                getFiles: () => this.files, getCurrentlyEditedModule: () => this.compiler.findModuleByFile(this.file)
            }),
            getCurrentProgrammingLanguage: () => ({ fileEndingWithOutDot: "eos" }),
            getSettings: () => ({ getValue: (key: string) => key.endsWith("attributeType") ? this.attributeType : undefined }),
            getBottomDiv: () => undefined,
            getDebugger: () => undefined,
            hideDebugger: () => { },
            showDebugger: () => { }
        };
        this.compiler = new EosCompiler(this.main);
        this.compiler.eventManager.on("compilationFinishedWithNewExecutable", executable => this.interpreter.setExecutable(executable));
        this.repl = new EosRepl(this.main, this.compiler);
        this.file.setText(program);
        this.compiler.compileIfDirty();
    }

    get errors() { return this.compiler.findModuleByFile(this.file)!.errors.map(e => `${e.range.startLineNumber}: ${e.id}`); }

    run(): string[] {
        expect(this.errors).toEqual([]);
        this.printManager.clear();
        this.interpreter.runMainProgramSynchronously();
        expect(this.interpreter.exception).toBeUndefined();
        return this.printManager.output.trim().split("\n");
    }

    async enter(statement: string): Promise<string | undefined> {
        const result = await this.repl.executeAsync(statement, true);
        const error = result?.errors?.find(e => e.level == "error");
        return error ? "error " + error.id : this.repl.returnValueToConsoleText(result);
    }
}

const PROGRAM = `q: Quadrat
r: Rechteck
k: Kreis
l: Linie
d: Dreieck
g: Gruppe
q.seitenlänge := 5
q.strecken(0.5)
ausgabe(q.seitenlänge)
r.eckenSetzen(0, 10, 10, 0)
r.drehen(45)
ausgabe('' + r.links + ' ' + r.breite + ' ' + r.breite / 4)
k.radiusSetzen(3)
k.strecken(0.5)
k.mittelpunktSetzen(0.75, -0.25)
ausgabe(k)
l.endpunkteSetzen(0, 0, 5, 1)
l.strecken(0.5)
ausgabe(l)
d.eckenSetzen(0, 0, 1.25, 0, 0, 2.75)
ausgabe(d)
g.kopiere(k)
ausgabe('' + g.breite + ' ' + g.links)
wiederhole 4 mal q.strecken(0.5) *wiederhole
wiederhole 5 mal q.strecken(2) *wiederhole
ausgabe(q.seitenlänge)`;

const OUTPUT: Record<MeasureTypeName, string[]> = {
    Real: ["2.5", "-2.0710678119 10 2.5", "Kreis (mitteX: 0.75, mitteY: -0.25, radius: 1.5)", "Linie (1.25, 0.25) - (3.75, 0.75)",
        "Dreieck (0, 0) (1.25, 0) (0, 2.75)", "3 -0.75", "5"],
    Integer: ["2", "-2 10 2", "Kreis (mitteX: 1, mitteY: 0, radius: 2)", "Linie (1, 0) - (4, 1)",
        "Dreieck (0, 0) (1, 0) (0, 3)", "3 -1", "5"]
};

describe("setting attributeType", () => {

    test("values", () => {
        expect(new IdeInstance("Real", PROGRAM).run()).toEqual(OUTPUT.Real);
        expect(new IdeInstance(undefined, PROGRAM).run()).toEqual(OUTPUT.Real);
        expect(new IdeInstance("Integer", PROGRAM).run()).toEqual(OUTPUT.Integer);
    });

    test("conversions", () => {
        const program = "r: Rechteck\nn: Integer\nn := r.breite\nr.breite := 2.5\nr.breiteSetzen(2.5)\nr.links := 3\nr.verschieben(0.5, 0)";
        expect(new IdeInstance("Real", program).errors).toEqual(["3: realToInteger"]);
        expect(new IdeInstance("Integer", program).errors).toEqual(["4: realToInteger", "5: realToInteger"]);
    });

    test("other attributes don't depend on it", () => {
        const program = "t: Turtle\nf: Fenster\nr: Rechteck\nn: Integer\nt.x := 1.5\nn := f.breite\nn := r.randstärke";
        expect(new IdeInstance("Real", program).errors).toEqual([]);
        expect(new IdeInstance("Integer", program).errors).toEqual([]);
    });

    test("a changed setting takes effect at the next compilation", () => {
        const ide = new IdeInstance("Real", PROGRAM);
        expect(ide.run()).toEqual(OUTPUT.Real);
        ide.attributeType = "Integer";
        ide.compiler.compileIfDirty();
        expect(ide.run()).toEqual(OUTPUT.Integer);
    });

    test("a paused program and its console keep the type", async () => {
        const ide = new IdeInstance("Real", "k: Kreis\nk.radius := 2.5\nausgabe(k.radius)\nausgabe(k.radius)");
        ide.compiler.findModuleByFile(ide.file)!.findStep(3)!.setBreakpoint(3, true);
        ide.interpreter.start();
        ide.interpreter.runSynchronously();
        expect(ide.interpreter.state).toBe(SchedulerState.paused);

        ide.attributeType = "Integer";
        ide.compiler.compileIfDirty();
        expect(await ide.enter("k.radius")).toBe("2.5");
        expect(await ide.enter("k.radius := 3.5")).toBeUndefined();
        ide.interpreter.start();
        ide.interpreter.runSynchronously();
        expect(ide.printManager.output.trim().split("\n")).toEqual(["3.5", "3.5"]);

        // the next start compiles the program anew
        await ide.compiler.finishPendingCompilation();
        expect(ide.errors).toEqual(["2: realToInteger"]);
    });

    test("console without program", async () => {
        const ide = new IdeInstance("Integer", "ausgabe(1)");
        await ide.enter("k: Kreis");
        expect(await ide.enter("k.radius := 2.5")).toBe("error realToInteger");
        await ide.enter("k.strecken(0.25)");
        expect(await ide.enter("k.radius")).toBe("2");
    });

    test("IDE instances of a page with different settings", () => {
        const [real, integer] = [new IdeInstance("Real", PROGRAM), new IdeInstance("Integer", PROGRAM)];
        expect(real.run()).toEqual(OUTPUT.Real);
        expect(integer.run()).toEqual(OUTPUT.Integer);
        expect(real.run()).toEqual(OUTPUT.Real);
    });

    test("class diagram", () => {
        const container = document.createElement("div");
        document.body.appendChild(container);
        const ide = new IdeInstance("Integer", "ausgabe(1)");
        const manager = new TabManager(container);
        const tab = new EosClassesTab(ide.main);
        manager.addTab(tab);
        tab.show();
        const select = tab.bodyDiv.querySelector("select")!;
        select.value = "Kreis";
        select.dispatchEvent(new Event("change"));
        const lines = () => [...tab.bodyDiv.querySelectorAll(".jo_eosDiagram_line")].map(l => l.textContent);
        expect(lines()).toEqual(expect.arrayContaining(["radius: Integer", "radiusSetzen(radius: Integer)"]));

        ide.attributeType = "Real";
        ide.compiler.compileIfDirty();
        expect(lines()).toEqual(expect.arrayContaining(["radius: Real", "radiusSetzen(radius: Real)"]));

        // empty workspace
        ide.files = [];
        ide.attributeType = "Integer";
        ide.compiler.compileIfDirty();
        expect(lines()).toContain("radius: Integer");
        container.remove();
    });
});
