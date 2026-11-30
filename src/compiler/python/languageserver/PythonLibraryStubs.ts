import { PythonLibraries } from "../libraries/PythonLibraries";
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
        "pygame/constants": pygameLocals
    };
}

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
