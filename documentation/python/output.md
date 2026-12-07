Python is now a third language in both the online IDE and the embedded IDE. I tested it in the browser through the embedded version. I couldn't test the full IDE (`index.html`) because the backend on localhost:5500 wasn't running (`/servlet/login` returned 502). Type check, the full test suite (41 files, 345 tests, including the new Python tests) and both production builds pass. Nothing is committed.

**How it works**
- **Running programs:** Pyodide runs in a web worker, as in your template. A Python program is one interpreter step that drives the worker, so the existing start/pause/stop/step buttons, the speed slider, breakpoints, "goto cursor" and the program pointer below 20 steps/s all work. To make this possible, `Interpreter`, `Scheduler` and `Thread` got a small `ExternalRuntime` hook.
- **How pausing works depends on the page:**
  - **Cross-origin isolated** (server sends COOP/COEP headers): uses SharedArrayBuffer and runs at full native speed.
  - **Not isolated:** uses JSPI, which Chromium supports. Everything works, but programs run about 4× slower (measured: ~9 million vs ~1 million loop iterations/s).
  - **Neither available:** programs only run and stop. No pausing and no `input()`; a hint is printed.
  - **Unresponsive programs:** if a program doesn't react to Stop (for example it catches `KeyboardInterrupt`), the worker is killed after 2 s and reloaded on the next run.
- **Editor:** browser-basedpyright runs in its own worker. Errors appear in the editor and error list, and completion, hover, signature help, go to definition, references and rename work, including across files.
- **Libraries:** numpy, matplotlib, pandas, scipy, sympy, networkx, Pillow and scikit-learn can be selected in the workspace settings (or `libraries` in the embedded config). They are downloaded from Pyodide's CDN only when a program starts; `plt.show()` shows the plot in the output.
- **Other requirements:** the setting `programmingLanguages.Python.enabled` defaults to "no", like assembler. There are new `file-python` icons (the workspace icons already existed), an empty `PythonDebugger`, `embedded_python.html`, and tests in `src/test/python/*.py`. Python-specific code is under `src/compiler/python/`, and CLAUDE.md now documents the architecture.

**Tested in the browser (Chromium)**
- Both modes (isolated and JSPI): `input()`, imports between files, errors with clickable lines, step into/over, pausing an endless loop, breakpoints (including one added while the program runs at full speed), stop, slow speed with program pointer, and matplotlib/numpy.
- The built embedded bundle also works.

**Bugs I fixed along the way, outside Python**
- `PrintManager.printHtmlElement`: text printed after an HTML element (image, exception block) ended up above it.
- The embedded file explorer named new files `.java` regardless of the language. This also affected assembler.

**Deployment**
- **Full speed for debugging:** the server should send `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`. In development, start with `CROSS_ORIGIN_ISOLATION=1 npm run dev`.
- **Embedded on other sites:** the server hosting `online-ide-embedded.js` must allow CORS, because the workers and Pyodide files are loaded from there.
- **Download size:** a Python workspace loads about 13 MB of Pyodide plus an 18 MB language server. This happens only for Python workspaces, never for Java.

**For you to check**
- Please test the full-IDE parts once the backend is up: the language menu for new workspaces, the workspace settings dialog, and switching between workspaces.
- Leftover dev servers are still running: PIDs 20656 (port 3000), 17864 (3010) and 15816 (4180). Stopping them was blocked for me, so please end them yourself.
- Unrelated to this task: the existing setting `programmingLanguages.ByAssembly.enabled` in `SettingsMetadata.ts` has a copy-pasted `action` that sets the workspace tree's sort order to "yes"/"no". I left it as is.
