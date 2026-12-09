import { lm } from "../../../tools/language/LanguageManager";

/**
 * A python library programs can import. It's loaded when a program imports one of its importNames (see
 * runtime/scripts/ide_imports.py), there's no need to activate it.
 *
 * kind "pyodide": package of the pyodide distribution. The wheels lie in ../pyodide-packages: after changing the
 * packages below run node src/development/DownloadPyodidePackages.js.
 * kind "ide": python module of the IDE (in ../runtime/scripts, installed by PythonEngine), packages: the pyodide
 * packages it needs.
 * Planned: libraries written in typescript (registered as javascript modules in the python engine).
 */
export type PythonLibrary = {
    id: string,
    kind: "pyodide" | "ide",
    /** name shown to the user */
    identifier: string,
    description: () => string,
    /** pyodide packages to load (their dependencies are loaded automatically) */
    packages: string[],
    /** top level module names: importing one of them loads the library (and the language server gets stubs) */
    importNames: string[]
}

export const PythonLibraries: PythonLibrary[] = [
    {
        id: "numpy", kind: "pyodide", identifier: "numpy", packages: ["numpy"], importNames: ["numpy"],
        description: () => lm({ "de": "Rechnen mit Vektoren, Matrizen und großen Datenmengen", "en": "Computing with vectors, matrices and large data sets" })
    },
    {
        id: "matplotlib", kind: "pyodide", identifier: "matplotlib", packages: ["matplotlib"], importNames: ["matplotlib", "mpl_toolkits", "pylab"],
        description: () => lm({ "de": "Diagramme zeichnen (werden mit plt.show() in der Ausgabe angezeigt)", "en": "Drawing diagrams (plt.show() shows them in the output area)" })
    },
    {
        id: "pandas", kind: "pyodide", identifier: "pandas", packages: ["pandas"], importNames: ["pandas"],
        description: () => lm({ "de": "Tabellen (DataFrames) und Datenanalyse", "en": "Tables (data frames) and data analysis" })
    },
    {
        id: "scipy", kind: "pyodide", identifier: "scipy", packages: ["scipy"], importNames: ["scipy"],
        description: () => lm({ "de": "Wissenschaftliches Rechnen (Statistik, Optimierung, ...)", "en": "Scientific computing (statistics, optimization, ...)" })
    },
    {
        id: "sympy", kind: "pyodide", identifier: "sympy", packages: ["sympy"], importNames: ["sympy"],
        description: () => lm({ "de": "Symbolisches Rechnen (Computeralgebra)", "en": "Symbolic mathematics (computer algebra)" })
    },
    {
        id: "networkx", kind: "pyodide", identifier: "networkx", packages: ["networkx"], importNames: ["networkx"],
        description: () => lm({ "de": "Graphen und Netzwerke", "en": "Graphs and networks" })
    },
    {
        id: "pillow", kind: "pyodide", identifier: "Pillow", packages: ["pillow"], importNames: ["PIL"],
        description: () => lm({ "de": "Bildverarbeitung", "en": "Image processing" })
    },
    {
        id: "scikit-learn", kind: "pyodide", identifier: "scikit-learn", packages: ["scikit-learn"], importNames: ["sklearn"],
        description: () => lm({ "de": "Maschinelles Lernen", "en": "Machine learning" })
    },
    {
        // also loaded for every test run (see PytestTestFramework), so unittest tests need no import
        id: "pytest", kind: "pyodide", identifier: "pytest", packages: ["pytest"], importNames: ["pytest"],
        description: () => lm({ "de": "Tests schreiben (pytest und unittest), ausführen im Reiter \"Testrunner\"", "en": "Writing tests (pytest and unittest), run them in tab \"Test runner\"" })
    },
    {
        // pygame-ce ("community edition") is the pygame fork pyodide provides; it's imported as pygame
        id: "pygame", kind: "pyodide", identifier: "pygame", packages: ["pygame-ce"], importNames: ["pygame"],
        description: () => lm({ "de": "2D-Spiele und Grafik (Ausgabe im Grafikbereich)", "en": "2D games and graphics (shown in the graphics area)" })
    },
    {
        id: "spritelibrary", kind: "ide", identifier: "spritelibrary", packages: ["pygame-ce"], importNames: ["spritelibrary"],
        description: () => lm({
            "de": "Bilder der Sprite-Bibliotheken für pygame: spritelibrary.load(SpriteLibrary.Plattforms, 10)",
            "en": "Images of the sprite libraries for pygame: spritelibrary.load(SpriteLibrary.Plattforms, 10)"
        })
    },
    {
        // python package in ../runtime/graphics, based on pygame (see documentation/claude-tasks/python/graphics2d-doc.md)
        id: "graphics2d", kind: "ide", identifier: "graphics2d", packages: ["pygame-ce"], importNames: ["graphics2d"],
        description: () => lm({
            "de": "Die 2D-Grafikbibliothek der Online-IDE (World, Circle, Rectangle, Sprite, Turtle, Group, Button, ...): from graphics2d import *",
            "en": "The Online-IDE's 2D graphics library (World, Circle, Rectangle, Sprite, Turtle, Group, Button, ...): from graphics2d import *"
        })
    },
    {
        // Graphics and Games of informatikschulbuch.de (Klaus Reinold), python modules in ../runtime/gng; the
        // implementation is the IDE's module ide_gng, the textbook's programs import Zeichenfenster from
        // intern.zeichenfenster
        id: "graphics_and_games", kind: "ide", identifier: "Graphics and Games", packages: ["pygame-ce"],
        importNames: ["graphics_and_games_klassen", "intern"],
        description: () => lm({
            "de": "Graphics and Games (informatikschulbuch.de): Rechteck, Kreis, Dreieck, Text, Figur, Turtle, Ereignisbehandlung; from graphics_and_games_klassen import *, from intern.zeichenfenster import Zeichenfenster",
            "en": "Graphics and Games (informatikschulbuch.de, german): Rechteck, Kreis, Dreieck, Text, Figur, Turtle, Ereignisbehandlung; from graphics_and_games_klassen import *, from intern.zeichenfenster import Zeichenfenster"
        })
    },
    {
        // python module ../runtime/scripts/system.py (see SystemEngineSupport, SystemLibrarySupport)
        id: "system", kind: "ide", identifier: "system", packages: [], importNames: ["system"],
        description: () => lm({
            "de": "Die Klassen SystemTools (Ausgabe löschen, Geschwindigkeit, Pause, ...), Files (Dateien des Workspace lesen und schreiben), Gamepad und Sound wie in Java: from system import *",
            "en": "The classes SystemTools (clear output, speed, pause, ...), Files (read and write files of the workspace), Gamepad and Sound as in java: from system import *"
        })
    },
];
