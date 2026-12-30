import { lm } from "../../../tools/language/LanguageManager";
import { SpriteLibrary } from "../../java/runtime/graphics/SpriteLibrary.js";
import { PythonLibraries } from "../libraries/PythonLibraries";
import { getGraphics2dStub } from "./Graphics2dStub";
import { getGraphicsAndGamesStubs } from "./GraphicsAndGamesStub";
import { getPytestStub } from "./PytestStub";
import { getSystemStub } from "./SystemStub";
import { PYGAME_LOCALS_CLASSES, PYGAME_LOCALS_INTS, PYGAME_LOCALS_STRINGS, PYGAME_NAMES, PYGAME_SUBMODULES } from "./PygameStubNames";

/**
 * The language server has no python environment, so it doesn't know libraries like numpy which are loaded at
 * runtime. Without stubs it would mark each import of them as error. These minimal stubs make every attribute
 * of the libraries' modules known (type Any).
 *
 * The stubs are added to the server's virtual file system as typeshed third-party stubs (see
 * initializationOptions.files in PythonLanguageServer).
 */

/** submodules that are commonly imported directly (import matplotlib.pyplot as plt) */
const SUBMODULES: Record<string, string[]> = {
    "numpy": ["random", "linalg", "fft", "polynomial", "typing"],
    "matplotlib": ["pyplot", "animation", "patches", "colors", "cm", "ticker", "lines", "widgets", "gridspec", "figure", "axes"],
    "mpl_toolkits": ["mplot3d"],
    "pandas": ["api", "plotting"],
    "scipy": ["stats", "optimize", "integrate", "interpolate", "linalg", "signal", "spatial", "special", "constants", "fft", "ndimage", "sparse", "cluster"],
    "sympy": ["abc", "plotting", "solvers", "geometry", "matrices"],
    "PIL": ["Image", "ImageDraw", "ImageFilter", "ImageFont", "ImageOps", "ImageEnhance", "ImageColor"],
    "sklearn": ["linear_model", "model_selection", "datasets", "tree", "neighbors", "cluster", "metrics", "preprocessing",
        "ensemble", "svm", "naive_bayes", "neural_network", "decomposition", "pipeline"],
    "pygame": ["locals", ...PYGAME_SUBMODULES],
    // Graphics and Games: from intern.zeichenfenster import Zeichenfenster
    "intern": ["zeichenfenster"],
};

/** libraries that have real stubs in typeshed */
const HAS_TYPESHED_STUBS = ["networkx"];

const STUB_SOURCE = `from typing import Any

def __getattr__(name: str) -> Any: ...
`;

/**
 * Stubs which declare names explicitly, so that star imports define them (module -> stub source)
 */
function getSpecialStubs(): Record<string, string> {
    const declare = (names: string, type: string) => names.split(" ").filter(n => n).map(n => `${n}: ${type}\n`).join("");
    const pygameLocals = "from typing import Any\n\n" + declare(PYGAME_LOCALS_INTS, "int") +
        declare(PYGAME_LOCALS_STRINGS, "str") + declare(PYGAME_LOCALS_CLASSES, "Any") +
        "\ndef __getattr__(name: str) -> Any: ...\n";
    return {
        // from pygame import *: constants, classes and functions of pygame
        "pygame": "from typing import Any\nfrom pygame.locals import *\n\n" + declare(PYGAME_NAMES, "Any") +
            "\ndef __getattr__(name: str) -> Any: ...\n",
        // from pygame.locals import *
        "pygame/locals": pygameLocals,
        "pygame/constants": pygameLocals,
        "spritelibrary": getSpritelibraryStub(),
        "graphics2d": getGraphics2dStub(),
        "system": getSystemStub(),
        "pytest": getPytestStub(),
        ...getGraphicsAndGamesStubs()
    };
}

/**
 * Stub source of a module that declares its names explicitly (e.g. the IDE's libraries "graphics2d", "system",
 * "intern.zeichenfenster"); undefined for other modules. The class diagram shows classes of these modules as system
 * classes (PythonClassDiagramProvider).
 */
export function getExplicitPythonModuleStub(moduleName: string): string | undefined {
    return getSpecialStubs()[moduleName.replace(/\./g, "/")];
}

/**
 * Stub of the IDE's module spritelibrary (runtime/scripts/spritelibrary.py). The names of the IDE's sprite
 * libraries are the ones of java's enum SpriteLibrary; the ones of the workspace are found by __getattr__.
 */
function getSpritelibraryStub(): string {
    const names = Array.from(new Set(SpriteLibrary.filter(entry => entry.index == null || entry.index == 0).map(entry => entry.name)));
    const libraryDoc = lm({
        "de": 'Bezeichner der Sprite-Bibliotheken: SpriteLibrary.Platforms == "Platforms". Die Sprite-Bibliotheken des Workspace (Sprite-Manager) gibt es hier auch.',
        "en": 'Identifiers of the sprite libraries: SpriteLibrary.Platforms == "Platforms". The sprite libraries of the workspace (sprite manager) are here as well.'
    });
    const loadDoc = lm({
        "de": "Liefert das Bild mit der Nummer index aus einer Sprite-Bibliothek als pygame.Surface (mit Transparenz), z. B. " +
            "spritelibrary.load(SpriteLibrary.Platforms, 10). Es ist dasselbe Bild wie bei new Sprite(x, y, SpriteLibrary.Platforms, 10) " +
            "in Java. Jeder Aufruf liefert eine neue Surface.",
        "en": "Returns image number index of a sprite library as pygame.Surface (with transparency), e.g. " +
            "spritelibrary.load(SpriteLibrary.Platforms, 10). It's the same image as new Sprite(x, y, SpriteLibrary.Platforms, 10) " +
            "in java. Each call returns a new surface."
    });
    return `from typing import Iterator
from pygame import Surface

class _SpriteLibraries:
    """${libraryDoc}"""
${names.map(name => `    ${name}: str\n`).join("")}
    def __getattr__(self, name: str) -> str: ...
    def __iter__(self) -> Iterator[str]: ...

SpriteLibrary: _SpriteLibraries
"""${libraryDoc}"""

def load(library: str, index: int) -> Surface:
    """${loadDoc}"""
    ...
`;
}

/** the stub of module system changes while the language server runs (own sounds of the workspace) */
export const SYSTEM_STUB_PATH = "/typeshed-fallback/stubs/online-ide-system/system/__init__.pyi";

export function getPythonLibraryStubFiles(): Record<string, string> {
    const files: Record<string, string> = {};
    const specialStubs = getSpecialStubs();
    for (const library of PythonLibraries) {
        for (const moduleName of library.importNames) {
            if (HAS_TYPESHED_STUBS.includes(moduleName)) continue;
            const base = `/typeshed-fallback/stubs/online-ide-${library.id}`;
            for (const module of [moduleName, ...(SUBMODULES[moduleName] ?? []).map(s => `${moduleName}/${s}`)]) {
                files[`${base}/${module}/__init__.pyi`] = specialStubs[module] ?? STUB_SOURCE;
            }
        }
    }
    return files;
}
