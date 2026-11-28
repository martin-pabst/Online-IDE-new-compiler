import { PythonLibraries } from "../libraries/PythonLibraries";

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
};

/** libraries that have real stubs in typeshed */
const HAS_TYPESHED_STUBS = ["networkx"];

const STUB_SOURCE = `from typing import Any

def __getattr__(name: str) -> Any: ...
`;

export function getPythonLibraryStubFiles(): Record<string, string> {
    const files: Record<string, string> = {};
    for (const library of PythonLibraries) {
        for (const moduleName of library.importNames) {
            if (HAS_TYPESHED_STUBS.includes(moduleName)) continue;
            const base = `/typeshed-fallback/stubs/online-ide-${library.id}/${moduleName}`;
            files[`${base}/__init__.pyi`] = STUB_SOURCE;
            for (const submodule of SUBMODULES[moduleName] ?? []) {
                files[`${base}/${submodule}/__init__.pyi`] = STUB_SOURCE;
            }
        }
    }
    return files;
}
