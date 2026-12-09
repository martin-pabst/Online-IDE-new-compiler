# Build testrunner for python
  * Goal: Build a testrunner for python that uses the existing GUI
  * Tests need not be run in parallel. Sequential execution is fine.
  * User pytest to discover both pytest and unittest tests and to run them. The testrunner should search for tests in all user written sourcecode files.
  * What's the best way to discover tests for setting the "run test" icons alongside the source code? If we use pytest, it has to import the files and let pyodide compile them...
  Is it worth writing a parser to discover tests without importing the files? Or is it better to just import the files and let pyodide compile them?
  * Should we make pytest a default import? What do you think?

## Result

Implemented as `src/compiler/python/testrunner/PytestTestFramework.ts` (details: `documentation/python/documentation.md`, 6.10).

### Discovering tests: a small static scanner, pytest only runs them

Importing the files with pytest (`--collect-only`) isn't an option for the buttons in the editor's margin:

- Importing executes the top level code of every file. School programs typically have top level code: `input()`
  waits for the user, `while True` game loops never end, pygame/graphics2d open the graphics area, files are
  written. Only a program written with `if __name__ == "__main__":` would be safe.
- The buttons have to be updated after each edit (300 ms after typing). Collection needs the python engine, which
  runs one program at a time and is shared by all IDE instances of the page: while a program (of this or another
  IDE instance) runs, collection would have to wait, possibly forever. And the first collection would have to wait
  for Pyodide and pytest to load (~2-3 s), each further one costs ~100-300 ms of engine time.
- The language server (pyright) knows the definitions, but not reliably whether a class derives from
  `unittest.TestCase` (only via further requests), and it's asynchronous and not available in tests.

So the IDE finds tests statically: `PythonTestScanner` is a tokenizer of ~500 lines including comments (strings
incl. f-strings, comments, brackets, indentation; no full parser needed), `PythonTestFinder` applies pytest's
default naming rules (test functions, `Test*` classes without `__init__`, `unittest.TestCase` subclasses incl.
aliases and indirect base classes across files). It needs no engine, scans ~1000 lines in ~0.5 ms and is cached
per text.
pytest stays the authority: the IDE asks pytest for the tests it found (by node id), and pytest reports tests it
doesn't find (rare: e.g. a test function defined inside an `if`).

### pytest as default import: no, but loaded automatically

- No implicit `import pytest` in the program's namespace: tests with plain `assert` and unittest tests don't need
  pytest at all, only `pytest.raises`, `pytest.approx`, `pytest.mark.parametrize` and fixtures do. An implicit
  name would make the code wrong outside the IDE, and pyright would have to be told about it.
- Not loaded together with Pyodide: pytest and its dependencies are ~2 MB of wheels and `import pytest` takes ~0.8 s.
  Every program start would pay for it, also in workspaces without tests.
- Instead pytest is a library like numpy (loaded when a program imports it), and the engine loads it for every test
  run. So unittest-only workspaces need no import either. The first test run of a page takes ~1-2 s longer, after
  that one pytest session for all tests started together costs ~100-300 ms.
- The language server gets a real stub for pytest (`PytestStub.ts`: `raises`, `approx`, `fixture`, `mark`, `skip`,
  `fail`, ... with German/English docs), so completion and hover work after `import pytest`.

Possible later optimization: load pytest in the background as soon as the test runner shows tests and the engine
is idle.