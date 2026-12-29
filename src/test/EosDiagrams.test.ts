/**
 * Tabs "Klassen" and "Objekte" of EOS workspaces, EOS API reference
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { EosApiDoc } from "../client/help/EosApiDoc";
import type { IMain } from "../compiler/common/IMain";
import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { classDiagramOf, getVisibleClasses } from "../compiler/eos/diagrams/EosDiagrams";
import { EosClassesTab } from "../compiler/eos/diagrams/EosClassesTab";
import { EosObjectsTab } from "../compiler/eos/diagrams/EosObjectsTab";
import { EosCompiler } from "../compiler/eos/EosCompiler";
import { EosRepl } from "../compiler/eos/repl/EosRepl";
import { TabManager } from "../tools/TabManager";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

let container: HTMLElement;

beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
});

afterEach(() => container.remove());

describe("class diagram", () => {

    test("all classes, but not the internal ones", () => {
        expect(getVisibleClasses().map(c => c.identifier)).toEqual(["Dreieck", "Ellipse", "Farbe", "Fenster", "Figur", "Gruppe",
            "Kreis", "Linie", "Quadrat", "Rechteck", "Textfeld", "Turtle"]);
    });

    test("own and inherited attributes and methods", () => {
        const { heading, sections: [attributes, methods] } = classDiagramOf(getVisibleClasses().find(c => c.identifier == "Kreis")!);
        expect(heading).toMatchObject({ text: "Kreis", italic: false });
        expect(attributes.map(a => a.text)).toEqual(["radius: Real", "mitteX: Real", "mitteY: Real", "füllfarbe: Farbe",
            "füllart: Integer", "randfarbe: Farbe", "randstärke: Integer", "randart: Integer", "sichtbar: Boolean"]);
        expect(methods.map(m => m.text)).toEqual(expect.arrayContaining(
            ["mittelpunktSetzen(x: Real; y: Real)", "radiusSetzen(radius: Real)", "verschieben(dx: Real; dy: Real)"]));
    });

    test("tab shows the chosen class", () => {
        const manager = new TabManager(container);
        const tab = new EosClassesTab(<IMain><unknown>{ getCompiler: () => undefined });
        manager.addTab(tab);
        tab.show();
        const heading = () => tab.bodyDiv.querySelector(".jo_eosDiagram_heading")!.textContent;
        expect(heading()).toBe("Dreieck");

        const select = tab.bodyDiv.querySelector("select")!;
        select.value = "Turtle";
        select.dispatchEvent(new Event("change"));
        expect(heading()).toBe("Turtle");
        expect(tab.bodyDiv.querySelectorAll(".jo_eosDiagram_section").length).toBe(2);

        // identifiers are shown in color
        select.value = "Kreis";
        select.dispatchEvent(new Event("change"));
        const attribute = tab.bodyDiv.querySelector(".jo_eosDiagram_attribute")!;
        expect([attribute.textContent, attribute.parentElement!.textContent]).toEqual(["radius", "radius: Real"]);
        const methods = [...tab.bodyDiv.querySelectorAll(".jo_eosDiagram_method")];
        expect(methods.find(m => m.textContent == "radiusSetzen")!.parentElement!.textContent).toBe("radiusSetzen(radius: Real)");
    });
});

const PROGRAM = `k: Kreis
n: Integer
n := 7
k.radius := 5
vergrößere(k)
k.füllfarbe := rot
ausgabe('x')

methode vergrößere(var f: Kreis)
   n: Real
   n := 2.5
   f.radius := 30
ende`;

class ObjectsTabTest {

    interpreter = new Interpreter({ printManager: new StoreOutputPrintManager() });
    compiler = new EosCompiler();
    file = new CompilerFile("Test.eos");
    repl: EosRepl;
    tab: EosObjectsTab;

    constructor(program: string = PROGRAM) {
        const main = <IMain><unknown>{
            getInterpreter: () => this.interpreter,
            getRepl: () => this.repl,
            getCurrentWorkspace: () => ({ getCurrentlyEditedModule: () => this.compiler.findModuleByFile(this.file) }),
            getRightDiv: () => undefined,
            getBottomDiv: () => undefined,
            getMainEditor: () => undefined,
            getSettings: () => undefined,
            getDebugger: () => undefined,
            isEmbedded: () => false,
            hideDebugger: () => { },
            showDebugger: () => { }
        };
        this.compiler.eventManager.on("compilationFinishedWithNewExecutable", executable => this.interpreter.setExecutable(executable));
        this.repl = new EosRepl(main, this.compiler);

        const manager = new TabManager(container);
        this.tab = new EosObjectsTab(main);
        manager.addTab(this.tab);
        this.tab.show();

        this.file.setText(program);
        this.compiler.setFiles([this.file]);
        this.compiler.setFileDirty(this.file);
        this.compiler.compileIfDirty();
        expect(this.compiler.findModuleByFile(this.file)!.errors.map(e => e.message)).toEqual([]);
    }

    async pauseAt(line: number) {
        this.compiler.findModuleByFile(this.file)!.findStep(line)!.setBreakpoint(line, true);
        this.interpreter.start();
        this.interpreter.runSynchronously();
        expect(this.interpreter.state).toBe(SchedulerState.paused);
        await this.update();
    }

    /** The tab reacts to changes of the interpreter's state a moment later. */
    update() {
        return new Promise(resolve => setTimeout(resolve, 5));
    }

    get #select() { return this.tab.bodyDiv.querySelector("select")!; }

    get options() { return [...this.#select.options].map(o => o.textContent); }

    choose(name: string) {
        this.#select.value = name;
        this.#select.dispatchEvent(new Event("change"));
    }

    get lines() { return [...this.tab.bodyDiv.querySelectorAll(".jo_eosDiagram_line")].map(l => l.textContent); }

    get hint() { return this.tab.bodyDiv.querySelector(".jo_eosDiagramTab_hint")!.textContent; }
}

describe("object diagram", () => {

    test("follows single steps", async () => {
        const t = new ObjectsTabTest();
        await t.update();
        expect(t.options.length).toBe(1);
        expect(t.hint).not.toBe("");

        await t.pauseAt(4);
        expect(t.options.slice(1)).toEqual(["k"]);      // n is an Integer
        expect(t.hint).toBe("");
        expect(t.lines).toEqual([]);

        t.choose("k");
        expect(t.lines[0]).toBe("k: Kreis");
        expect(t.lines).toEqual(expect.arrayContaining(["radius = 10", "füllfarbe = weiß", "sichtbar = wahr"]));

        t.interpreter.executeOneStep(false);
        await t.update();
        expect(t.lines).toContain("radius = 5");
    });

    test("variables of methods hide global ones, chosen variables which aren't visible stay chosen", async () => {
        const t = new ObjectsTabTest();
        await t.pauseAt(12);
        expect(t.options.slice(1)).toEqual(["f", "k"]);
        t.choose("f");
        expect(t.lines[0]).toBe("f: Kreis");
        t.interpreter.executeOneStep(false);
        await t.update();
        expect(t.lines).toContain("radius = 30");

        for (let i = 0; i < 2; i++) t.interpreter.executeOneStep(false);
        await t.update();
        expect(t.options.slice(1)).toEqual(["k"]);
        expect(t.options[0]).toContain("f");
        expect(t.lines).toEqual([]);
    });

    test("a local variable of a simple type hides the global object with the same name", async () => {
        const t = new ObjectsTabTest("k: Kreis\nr: Rechteck\nzeige()\n\nmethode zeige()\n   k: Integer\n   k := 3\n   k := 4\nende");
        await t.pauseAt(8);
        expect(t.options.slice(1)).toEqual(["r"]);
    });

    test("variables of simple types only", async () => {
        const t = new ObjectsTabTest("n: Integer\ns: String\nn := 7\ns := 'a'");
        await t.pauseAt(4);
        expect(t.options.length).toBe(1);
        expect(t.hint).not.toBe("");
    });

    test("after the end of the program: its global variables and those of the console", async () => {
        const t = new ObjectsTabTest();
        t.choose("k");
        t.interpreter.runMainProgramSynchronously();
        await t.update();
        t.choose("k");
        expect(t.lines).toEqual(expect.arrayContaining(["k: Kreis", "radius = 30", "füllfarbe = rot"]));

        await t.repl.executeAsync("k.radius := 12", true);
        await t.repl.executeAsync("r: Rechteck", true);
        await t.update();
        expect(t.lines).toContain("radius = 12");
        expect(t.options).toContain("r");
    });

    test("shows each step only if there are at most 20 steps/s", async () => {
        for (const [speed, isShown] of <[number, boolean][]>[[20, true], [21, false]]) {
            const t = new ObjectsTabTest();
            await t.pauseAt(4);
            t.choose("k");
            t.interpreter.setStepsPerSecond(speed, false);
            t.interpreter.start();
            await t.update();
            expect(t.hint == "").toBe(isShown);
            expect(t.lines).toContain("radius = 10");

            const thread = t.interpreter.scheduler.getCurrentThread()!;
            thread.lastTimeThreadWasRun = performance.now() - 1000 / speed;
            t.interpreter.scheduler.run(1);
            expect(t.lines.includes("radius = 5")).toBe(isShown);
            t.interpreter.terminateProgram();
            container.replaceChildren();
        }
    });
});

test("API reference", () => {
    container.innerHTML = `<input id="api-search">` + ["classes", "functions", "constants", "simpleTypes"].map(id =>
        `<section class="api-typeGroup" id="${id}Group"><span class="api-count"></span><div id="${id}"></div></section>`).join("")
        + `<div id="api-emptySearch"></div><div id="main-heading"></div><div id="main-body"></div>`;

    // jsdom lacks what monaco needs to colorize code
    const colorize = vi.spyOn(<any>EosApiDoc.prototype, "colorizeInto").mockImplementation(<any>(($element: JQuery, text: string) => { $element.text(text) }));
    const doc = new EosApiDoc();
    doc.initMenu();
    const counts = () => [...container.querySelectorAll(".api-count")].map(e => e.textContent);
    expect(counts()).toEqual(["12", "9", "5", "5"]);

    // each item can be shown
    for (const item of doc.typeItems.keys()) doc.selectType(item);

    doc.selectType([...doc.typeItems.keys()].find(item => item.identifier == "Quadrat")!);
    expect(container.querySelector("#main-heading")!.textContent).toContain("Oberklasse: Rechteck");
    expect(container.querySelectorAll("#main-body .api_memberCard").length)
        .toBe(classDiagramOf(getVisibleClasses().find(c => c.identifier == "Quadrat")!).sections.flat().length);

    container.querySelector<HTMLInputElement>("#api-search")!.value = "ZUF";
    doc.filterTypes();
    expect(counts()).toEqual(["0", "1", "0", "0"]);
    expect(doc.getDocumentationForAI()).toContain("zufall(von: Integer; bis: Integer): Integer");
    colorize.mockRestore();
});
