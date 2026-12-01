# Adding a Python library of your own

This document describes how to add a Python library that ships with the IDE, so that programs can `import` it.
The IDE calls such libraries kind `"ide"`: Python source that is part of the IDE's repository and is written into
Pyodide's file system when the engine starts. Two existing libraries can serve as templates:

- `spritelibrary`: a single module
  ([runtime/scripts/spritelibrary.py](../../src/compiler/python/runtime/scripts/spritelibrary.py))
- `graphics2d`: a package with several modules ([runtime/graphics/](../../src/compiler/python/runtime/graphics/))

Users don't activate libraries per workspace. Before a program runs, `ide_imports.find_imports` collects the
imports of all project files. Every imported top-level name that belongs to a registered library makes the
engine load the library's Pyodide packages. Libraries imported only while the program runs (computed module
names) are loaded by a finder at the end of `sys.meta_path`.

---

## 1. Put the Python source into the repository

- **Single module:** `src/compiler/python/runtime/scripts/mylib.py`
- **Package:** a folder of its own, e.g. `src/compiler/python/runtime/mylib/__init__.py`, `.../mylib/_helpers.py`, ...

## 2. Install it into the engine

`PythonEngine.#installHelperModules()`
([PythonEngine.ts](../../src/compiler/python/runtime/PythonEngine.ts)) writes the IDE's modules to
`/home/pyodide/.ide`, which is on `sys.path`.

**Single module:** import the source as a string and add it to the list of modules:

```ts
import mylibPy from "./scripts/mylib.py?raw";
...
for (const [module, source] of [["ide_base", ideBasePy], ...,
    // modules for the programs (see PythonLibraries.ts, kind "ide")
    ["spritelibrary", spritelibraryPy], ["mylib", mylibPy]]) {
    FS.writeFile(`${IDE_MODULES}/${module}.py`, source);
}
```

**Package:** do the same as for `graphics2d`: collect all files with `import.meta.glob` and write them into a
folder of their own:

```ts
const mylibModules: Record<string, string> = import.meta.glob<string>("./mylib/*.py",
    { query: "?raw", import: "default", eager: true });
...
FS.mkdirTree(`${IDE_MODULES}/mylib`);
for (const [path, source] of Object.entries(mylibModules)) {
    FS.writeFile(`${IDE_MODULES}/mylib/${path.substring(path.lastIndexOf("/") + 1)}`, source);
}
```

## 3. Register it in PythonLibraries.ts

Add an entry to `PythonLibraries` in
[libraries/PythonLibraries.ts](../../src/compiler/python/libraries/PythonLibraries.ts):

```ts
{
    id: "mylib", kind: "ide", identifier: "mylib", packages: [], importNames: ["mylib"],
    description: () => lm({ "de": "...", "en": "..." })
},
```

- `packages`: the Pyodide packages the library needs, e.g. `["pygame-ce"]` or `["numpy"]`. Use `[]` for pure
  Python. They are loaded automatically (with their dependencies) when a program imports one of the `importNames`.
- `importNames`: the top-level module names that belong to the library.
- `identifier` and `description` are shown to the user in the list of libraries. Always provide both `de` and `en`.

The entry is needed even though Python would find the module without it (it lies on `sys.path`). Without the
entry:

- the library's Pyodide packages are not loaded,
- the library is missing from the list shown to the user,
- the language server gets no stub, so pyright marks `import mylib` as unresolved.

## 4. Optional: a stub for completion and hover

The language server (basedpyright) has no Python environment, so it only knows a library through a stub. By
default every registered library gets a generic stub:

```python
from typing import Any

def __getattr__(name: str) -> Any: ...
```

With it, imports resolve and every attribute has type `Any`, but there is no completion, no hover documentation,
and `from mylib import *` defines no names.

For a real stub, add an entry to `getSpecialStubs()` in
[languageserver/PythonLibraryStubs.ts](../../src/compiler/python/languageserver/PythonLibraryStubs.ts). The key is
the module name, the value is the `.pyi` source. Examples:

- `getSpritelibraryStub()` in the same file
- [languageserver/Graphics2dStub.ts](../../src/compiler/python/languageserver/Graphics2dStub.ts), which takes its
  docstrings from `JRC` (bilingual)

For a package whose submodules users import directly (`import mylib.sub`), list the submodules in `SUBMODULES` in
the same file. Each submodule gets the generic stub, or a special stub under the key `"mylib/sub"`.

## 5. Tests

Add a test file `src/test/python/MylibTest.py` (format: see "Tests" in `CLAUDE.md`). The test harness runs
programs through `PythonEngine`, so the library is installed there as well.

---

## Checklist

1. Python source in `runtime/scripts/` (module) or a folder of its own under `runtime/` (package)
2. Installed in `PythonEngine.#installHelperModules()`
3. Entry with `kind: "ide"` in `PythonLibraries.ts`
4. Optional: stub in `PythonLibraryStubs.ts` (`getSpecialStubs()`, `SUBMODULES`)
5. Tests in `src/test/python/`

## Other kinds of libraries

- **Packages of the Pyodide distribution** (numpy, pandas, ...): add an entry with `kind: "pyodide"` to
  `PythonLibraries.ts`, then run `node src/development/DownloadPyodidePackages.js`. It downloads the wheels (plus
  dependencies) into `src/compiler/python/pyodide-packages/`; the IDE never loads them from the CDN.
- **Pure-Python packages from PyPI that Pyodide doesn't ship:** the download script can't fetch them. Copy their
  source into the repository and add them as a library of kind `"ide"` as described above.
- **Libraries written in TypeScript** (registered as JavaScript modules in the engine) are planned (see the
  comment on `PythonLibrary`), but not implemented yet.
- **Libraries that need the main thread** (the IDE's output, workspace, keyboard, audio, ...): the Python part is a
  library of kind `"ide"`, a JavaScript module registered in the engine talks to the main thread. Example: the
  library `system` (see section 7.1 of [documentation.md](documentation.md)).
