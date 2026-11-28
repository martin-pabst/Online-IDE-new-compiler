"""Libraries (pyodide packages) a program needs are loaded automatically.

- Before a program starts, PythonEngine.ts loads the libraries imported by the files of the project (see
  find_imports).
- Imports that can't be found that way are handled by LibraryFinder while the program runs: computed module
  names (importlib.import_module(name)) and imports inside libraries (e.g. pandas imports matplotlib only when
  a diagram is drawn). The program waits while the library is loaded, which needs JavaScript Promise
  Integration (run_sync). Without it the library is loaded after the program has ended: the program fails with
  ModuleNotFoundError and the next run finds the library.

The libraries the IDE provides are given by the main thread (top level module name -> pyodide packages, see
PythonLibraries.ts).
"""
import ast
import importlib
import importlib.machinery
import json
import sys

import ide_ctl
from ide_base import STOP, flush_output
from pyodide.ffi import can_run_sync, run_sync

_IMPORT_FUNCTIONS = ("import_module", "__import__")


def find_imports(sources_json: str) -> str:
    """Top level names of the modules imported by the given sources (json list of strings) as json list.

    Besides import statements, calls of importlib.import_module and __import__ with a string literal count.
    """
    names = set()
    for source in json.loads(sources_json):
        try:
            tree = ast.parse(source)
        except Exception:
            # syntax error: reported when the program runs
            continue
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                names.update(alias.name.partition(".")[0] for alias in node.names)
            elif isinstance(node, ast.ImportFrom):
                if node.level == 0 and node.module:
                    names.add(node.module.partition(".")[0])
            elif isinstance(node, ast.Call) and node.args:
                function = node.func
                name = function.id if isinstance(function, ast.Name) else getattr(function, "attr", None)
                argument = node.args[0]
                if (name in _IMPORT_FUNCTIONS and isinstance(argument, ast.Constant)
                        and isinstance(argument.value, str) and not argument.value.startswith(".")):
                    names.add(argument.value.partition(".")[0])
    return json.dumps(sorted(names))


class LibraryFinder:
    """Last entry of sys.meta_path, so python asks it only for modules no other finder has found."""

    def __init__(self):
        self.library_modules: dict = {}     # top level module name -> pyodide packages
        self.attempted: set = set()         # modules this finder tried to load in the current run

    def find_spec(self, fullname, path=None, target=None):
        if path is not None or fullname in self.attempted:
            # submodule (its package is already there) or loading failed before
            return None
        packages = self.library_modules.get(fullname)
        if not packages:
            return None
        self.attempted.add(fullname)
        packages_json = json.dumps(packages)

        if not can_run_sync():
            # the program can't wait for the library: it's loaded after the program has ended
            ide_ctl.deferPackages(packages_json)
            return None

        flush_output()
        if run_sync(ide_ctl.loadPackages(packages_json)) == STOP:
            raise KeyboardInterrupt
        importlib.invalidate_caches()
        return importlib.machinery.PathFinder.find_spec(fullname)


_finder = LibraryFinder()
sys.meta_path.append(_finder)


def prepare(library_modules: dict) -> None:
    """Called by ide_runner before the program starts."""
    _finder.library_modules = library_modules
    _finder.attempted = set()
