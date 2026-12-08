/**
 * Class diagram of python programs (PythonClassScanner, PythonClassDiagramProvider): which classes, members and
 * relations the diagram shows, without running python.
 */
import { describe, expect, test } from "vitest";
import "../compiler/common/interpreter/Interpreter";
import type { ClassDiagramClass } from "../compiler/common/classdiagram/ClassDiagramProvider";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import type { CompilerWorkspace } from "../compiler/common/module/CompilerWorkspace";
import { PythonClassDiagramProvider } from "../compiler/python/classdiagram/PythonClassDiagramProvider";
import { scanPythonClasses } from "../compiler/python/classdiagram/PythonClassScanner";
import { PythonCompiler } from "../compiler/python/PythonCompiler";

async function getClasses(files: Record<string, string>, withSystemClasses: boolean = false): Promise<ClassDiagramClass[]> {
    const compilerFiles = Object.entries(files).map(([name, text]) => {
        const file = new CompilerFile(name);
        file.setText(text);
        return file;
    });
    const compiler = new PythonCompiler();
    compiler.setFiles(compilerFiles);
    const workspace = <CompilerWorkspace><unknown>{ getFiles: () => compilerFiles };
    return (await new PythonClassDiagramProvider(compiler).getClasses(workspace, { withSystemClasses }))!;
}

/**
 * The boxes as text lines: heading, fields, methods (pascal convention), relations
 */
async function diagram(files: Record<string, string>, withSystemClasses: boolean = false): Promise<string[]> {
    const symbols = { public: "+", protected: "#", private: "-", package: "~" };
    const lines: string[] = [];
    for (const c of await getClasses(files, withSystemClasses)) {
        lines.push((c.stereotype ? `<<${c.stereotype}>> ` : "") + c.identifier + (c.isAbstract ? " {abstract}" : "") +
            (c.isSystemClass ? " {system}" : "") + ` (${c.fileName})`);
        for (const f of c.fields ?? []) {
            lines.push("  " + (f.visibility ? symbols[f.visibility] : "") + f.identifier + (f.type ? ": " + f.type : ""));
        }
        for (const m of c.methods) {
            lines.push("  " + (m.visibility ? symbols[m.visibility] : "") + m.identifier + "(" +
                m.parameters.map(p => p.identifier + (p.type ? ": " + p.type : "")).join(", ") + ")" +
                (m.returnType ? " : " + m.returnType : "") + (m.isConstructor ? " {constructor}" : "") + (m.isAbstract ? " {abstract}" : ""));
        }
        for (const r of c.relations) {
            lines.push(`  ${r.type} -> ${r.target.identifier}`);
        }
    }
    return lines;
}

describe("python class diagram", () => {

    test("attributes, methods, types and visibility", async () => {
        expect(await diagram({
            "main.py": `class Ball:
    """Ein Ball."""
    count = 0
    color: str = "red"

    def __init__(self, x: float, y, name: str, radius=10):
        self.x = x
        self.y = y
        self._name = name
        self.__radius: int = radius
        self.speed, self.direction = 0.5, -1
        self.points = []
        self.data = {}
        self.tags = {"a", "b"}
        self.alive = True
        self.label = f"Ball {name}"
        self.text = input("Name? ")
        self.target = None
        if x > 0: self.positive = 1

    def move(self, dx: float, dy: float = 0) -> None:
        self.x += dx
        self.target = Ball(1, 2, "b")

    def get_name(self) -> str:
        return self._name

    @staticmethod
    def create(*args, **kwargs) -> "Ball":
        return Ball(1, 2, "b")

    @classmethod
    def from_text(cls, text: str) -> "Ball": ...

    def _hidden(self): pass
    def __private(self): pass
    def __str__(self) -> str: return ""

def helper():
    class Local:
        pass
    x = Local()
`}
        )).toEqual([
            "Ball (main.py)",
            "  +count: int",
            "  +color: str",
            "  +x: float",
            "  +y",
            "  #_name: str",
            "  -__radius: int",
            "  +speed: float",
            "  +direction: int",
            "  +points: list",
            "  +data: dict",
            "  +tags: set",
            "  +alive: bool",
            "  +label: str",
            "  +text: str",
            "  +target: Ball",
            "  +positive: int",
            "  +__init__(x: float, y, name: str, radius) {constructor}",
            "  +move(dx: float, dy: float) : None",
            "  +get_name() : str",
            "  +create(*args, **kwargs) : Ball",
            "  +from_text(text: str) : Ball",
            "  #_hidden()",
            "  -__private()",
            "  +__str__() : str",
            "  composition -> Ball"
        ]);
    });

    test("tooltips, positions and returnsNothing", async () => {
        const classes = await getClasses({
            "main.py": `# comment
class Ball:
    '''
    Ein Ball.

    Er rollt.
    '''
    def move(self, dx: float,  # Abstand
             dy: float) -> None:
        """Bewegt den Ball."""
        self.x: float = dx
`});
        const ball = classes[0];
        expect(ball.tooltip).toBe("class Ball\n\nEin Ball.\n\nEr rollt.");
        expect(ball.position!.range).toEqual({ startLineNumber: 2, startColumn: 7, endLineNumber: 2, endColumn: 11 });
        expect(ball.methods[0].tooltip).toBe("def move(self, dx: float, dy: float) -> None\n\nBewegt den Ball.");
        expect(ball.methods[0].returnsNothing).toBe(true);
        expect(ball.fields![0].tooltip).toBe("self.x: float = dx");
        expect(ball.fields![0].position!.range.startLineNumber).toBe(11);
    });

    test("inheritance and composition across files", async () => {
        expect(await diagram({
            "main.py": `from figuren import Figur as F
import spiel
from spiel import *

class Kreis(F):
    def __init__(self):
        self.spiel: "spiel.Spiel | None" = None
        self.punkte: list[Punkt] = []

class Quadrat(spiel.Figur2):
    pass

if __name__ == "__main__":
    class Test(Kreis): pass
`,
            "figuren.py": `class Figur:
    def __init__(self):
        self.farben = []
        self.farben.append(Farbe(1))
        self.ecke = Punkt()

class Farbe: pass
class Punkt: pass
`,
            "spiel.py": `from figuren import Figur as Figur2
class Spiel:
    def __init__(self):
        self.figuren = set()
        self.figuren.add(Kreis())
`
        })).toEqual([
            "Kreis (main.py)",
            "  +spiel: spiel.Spiel | None",
            "  +punkte: list[Punkt]",
            "  +__init__() {constructor}",
            "  inheritance -> Figur",
            "  composition -> Spiel",
            "  composition -> Punkt",
            "Quadrat (main.py)",
            "  inheritance -> Figur",
            "Test (main.py)",
            "  inheritance -> Kreis",
            "Figur (figuren.py)",
            "  +farben: list[Farbe]",
            "  +ecke: Punkt",
            "  +__init__() {constructor}",
            "  composition -> Farbe",
            "  composition -> Punkt",
            "Farbe (figuren.py)",
            "Punkt (figuren.py)",
            "Spiel (spiel.py)",
            "  +figuren: set[Kreis]",
            "  +__init__() {constructor}",
            "  composition -> Kreis"
        ]);
    });

    test("protocols, abstract classes, enums, dataclasses, properties, overloads, nested classes", async () => {
        expect(await diagram({
            "main.py": `from typing import Protocol, overload
from abc import ABC, abstractmethod
import abc
from enum import Enum
from dataclasses import dataclass

class Zeichenbar(Protocol):
    def zeichne(self) -> None: ...

class Form(ABC):
    @abstractmethod
    def flaeche(self) -> float: ...

class Form2(metaclass=abc.ABCMeta):
    pass

class Kreis(Form, Zeichenbar):
    def __init__(self, r: float):
        self._r = r

    @property
    def radius(self) -> float:
        return self._r

    @radius.setter
    def radius(self, r: float) -> None:
        self._r = r

    @overload
    def skaliere(self, f: int) -> None: ...
    @overload
    def skaliere(self, f: float) -> None: ...
    def skaliere(self, f):
        pass

    def flaeche(self) -> float:
        return 3.14 * self._r ** 2

    def zeichne(self) -> None:
        pass

    class Mittelpunkt:
        def __init__(self):
            self.kreis = Kreis(1)

class Farbe(Enum):
    ROT = 1
    GRUEN = "g"

@dataclass(frozen=True)
class Punkt:
    x: int
    y: int = 0
    farbe: Farbe = Farbe.ROT
`
        })).toEqual([
            "<<interface>> Zeichenbar {abstract} (main.py)",
            "  +zeichne() : None {abstract}",
            "<<abstract>> Form {abstract} (main.py)",
            "  +flaeche() : float {abstract}",
            "<<abstract>> Form2 {abstract} (main.py)",
            "Kreis (main.py)",
            "  #_r: float",
            "  +radius: float",
            "  +__init__(r: float) {constructor}",
            "  +skaliere(f: int) : None",
            "  +skaliere(f: float) : None",
            "  +flaeche() : float",
            "  +zeichne() : None",
            "  inheritance -> Form",
            "  realization -> Zeichenbar",
            "Kreis.Mittelpunkt (main.py)",
            "  +kreis: Kreis",
            "  +__init__() {constructor}",
            "  composition -> Kreis",
            "<<enumeration>> Farbe (main.py)",
            "  +ROT",
            "  +GRUEN",
            "Punkt (main.py)",
            "  +x: int",
            "  +y: int",
            "  +farbe: Farbe",
            "  composition -> Farbe"
        ]);
    });

    test("system classes: library classes and other bases", async () => {
        const lines = await diagram({
            "main.py": `from graphics2d import *
import pygame

class Ball(Circle):
    pass

class Fehler(Exception):
    pass

class Figur(pygame.sprite.Sprite):
    pass
`}, true);
        const headings = lines.filter(line => !line.startsWith(" "));
        expect(headings.slice(0, 3)).toEqual(["Ball (main.py)", "Fehler (main.py)", "Figur (main.py)"]);
        expect(headings).toContain("Circle {system} (graphics2d)");
        expect(headings).toContain("Exception {system} (builtins)");
        expect(headings).toContain("Sprite {system} (pygame.sprite)");
        expect(lines.slice(0, 2)).toEqual(["Ball (main.py)", "  inheritance -> Circle"]);
        // members of library classes come from the stub
        const circle = lines.indexOf("Circle {system} (graphics2d)");
        expect(lines.slice(circle).some(line => line.startsWith("  +__init__("))).toBe(true);

        // without system classes there are no boxes and no arrows to library classes
        expect(await diagram({ "main.py": "from graphics2d import *\nclass Ball(Circle): pass\nclass F(Exception): pass\n" }))
            .toEqual(["Ball (main.py)", "F (main.py)"]);
    });

    test("files without suffix", async () => {
        expect(await diagram({
            "main": "from figur import Figur\nclass Kreis(Figur): pass\n",
            "figur": "class Figur: pass\n"
        })).toEqual(["Kreis (main)", "  inheritance -> Figur", "Figur (figur)"]);
    });

    test("scanner: incomplete code doesn't break it", () => {
        const scan = scanPythonClasses(`class A(:
    def f(self, x
    def g(self) -> :
        self.a =
        self.b: = 1
class B(A): x: int = 1
`);
        expect(scan.classes.map(c => c.name)).toEqual(["A", "B"]);
        expect(scan.classes[1].bases).toEqual(["A"]);
    });

});
