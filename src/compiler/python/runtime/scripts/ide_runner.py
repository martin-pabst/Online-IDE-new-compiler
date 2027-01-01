"""Runs a python program or a console statement of the Online-IDE and prepares errors.

PythonEngine.ts writes the files of the workspace into PROJECT. Tracebacks are reduced to lines of project
files: lines inside pyodide only confuse students (see ide_base.describe_error).

Console statements (see PythonRepl.ts) typed while no program runs are executed in the console's namespace. After a
program has run, this is the namespace of its main module (as in IDLE), so its variables can be inspected; the IDE can
start an empty one. Console statements typed while a program is paused are executed by ide_inspect.py.
"""
import ast
import builtins
import importlib
import json
import os
import shutil
import sys
import time

import ide_base
import ide_ctl
import ide_debugger
import ide_imports
import ide_visual
from ide_base import PROJECT, USERLIBS, before_wait, block, describe_error, flush_output, is_library_file, is_user_file, relative, sleep
from ide_inspect import Inspector, execute_statement

# pygame shouldn't print an advertisement when it's imported.
os.environ["PYGAME_HIDE_SUPPORT_PROMPT"] = "1"
# There's no window in a web worker. matplotlib draws into memory, ide_plot.py shows the diagrams. This setting
# matters if matplotlib is loaded while a program runs (see ide_imports.py), i.e. before ide_plot is imported.
os.environ["MPLBACKEND"] = "Agg"
# no .pyc files: they could contain outdated code after quick changes
sys.dont_write_bytecode = True

_original_sleep = time.sleep


def clear_project() -> None:
    """Empties the project folder before the next run (the folder itself is kept: it's the working directory)."""
    os.makedirs(PROJECT, exist_ok=True)
    for name in os.listdir(PROJECT):
        path = os.path.join(PROJECT, name)
        if os.path.isdir(path) and not os.path.islink(path):
            shutil.rmtree(path)
        else:
            os.remove(path)


def _input(prompt="") -> str:
    """Replaces input(): the IDE shows an input field in its output area."""
    prompt = str(prompt)
    if prompt:
        sys.stdout.write(prompt)
    before_wait(True)
    line = block(ide_ctl.readLine(prompt))
    if line is None:
        raise EOFError("EOF when reading a line")
    return str(line)


time.sleep = sleep
builtins.input = _input
# configures the visual debugger, e.g. VisualDebugger.set_type(VisualDebugger.ARRAY_TYPE) (like print, no import needed)
builtins.VisualDebugger = ide_visual.VisualDebugger

# pygame is adapted to the IDE right after it has been imported for the first time (ide_pygame replaces some of its
# functions). It stays imported for later runs. numpy is only needed for pygame.surfarray (see
# ide_pygame._enable_numpy_modules).
ide_imports.add_post_import_hook("pygame", lambda module: importlib.import_module("ide_pygame"), ("numpy",))


# library adapters (modules with functions begin_run, end_run and optionally after_main); graphics2d and Graphics and
# Games (ide_gng) draw with pygame, so they have to finish before pygame is shut down
_ADAPTERS = ("graphics2d", "ide_gng", "ide_pygame")


def _libraries(function_name: str) -> None:
    """Lets library adapters prepare (begin_run) and clean up (end_run) each run. They are only called if the
    library has been imported (in this or an earlier run)."""
    for name in _ADAPTERS:
        adapter = sys.modules.get(name)
        if adapter is None:
            continue
        try:
            getattr(adapter, function_name)()
        except Exception as error:  # an adapter must not spoil the run's result
            print(f"{name}.{function_name}: {error!r}", file=sys.stderr)


def _after_main() -> None:
    """The main program has ended: a library may keep the program running (graphics2d: while there are actors,
    like java programs). Errors of the program (e.g. in act methods) are errors of the run."""
    for name in _ADAPTERS:
        hook = getattr(sys.modules.get(name), "after_main", None)
        if hook is not None:
            hook()


def _forget_user_modules() -> None:
    """Modules of the project and of user libraries are imported anew in each run (they may have changed, and module
    level state of a library mustn't survive the run)."""
    for name, module in list(sys.modules.items()):
        filename = getattr(module, "__file__", None) or ""
        if is_user_file(filename) or is_library_file(filename):
            del sys.modules[name]


def clear_user_libraries() -> None:
    """Removes the files of the user libraries before the engine writes those of the next run (see
    PythonEngine.#writeUserLibraries) and forgets their modules."""
    if os.path.isdir(USERLIBS):
        shutil.rmtree(USERLIBS)
    os.makedirs(USERLIBS, exist_ok=True)
    for name, module in list(sys.modules.items()):
        if is_library_file(getattr(module, "__file__", None) or ""):
            del sys.modules[name]


def _compile(path: str):
    """Compiles the program. Returns [code, code of last expression or None].

    If the program ends with an expression statement, its value is printed after the program has run (like in
    python's interactive mode or in Jupyter notebooks), so this expression is compiled separately. Constants
    aren't printed: a string at the end of a program is usually commented out code.
    """
    with open(path, encoding="utf-8") as source:
        tree = ast.parse(source.read(), path)
    last_expression = None
    body = tree.body
    if body and isinstance(body[-1], ast.Expr) and not isinstance(body[-1].value, ast.Constant):
        last_expression = compile(ast.Expression(body.pop().value), path, "eval")
    return compile(tree, path, "exec"), last_expression


# the console's namespace and the Inspector which describes its values (see PythonRepl.ts)
_console = None


def _new_console(namespace: dict = None) -> Inspector:
    global _console
    if namespace is None:
        namespace = {"__name__": "__main__", "__builtins__": builtins}
    _console = Inspector([], namespace)
    return _console


def run(request_json: str):
    """Runs the program, a console statement (request["statement"]) or tests (request["tests"]). Returns [status,
    error as json or None, number of executed statements or None, value of the console statement as json or None]."""
    request = json.loads(request_json)
    file_paths = [f"{PROJECT}/{path}" for path in request["files"]]
    ide_base.RUN_FILES = [(request.get("aliases", {}).get(p, p), p) for p in request["files"]]
    ide_base.set_protected_files(request.get("hidden", []), request.get("writeProtected", []))
    statement = request.get("statement")
    tests = request.get("tests")
    # console statements continue in the console's namespace: modules imported there stay
    new_console = statement is None or bool(request.get("newSession")) or _console is None

    if new_console:
        _forget_user_modules()
        # borders, fill colors and ribbons set by the last program
        ide_visual.clear_marks()
    ide_imports.prepare(request["libraryModules"])
    os.chdir(PROJECT)
    if PROJECT not in sys.path:
        sys.path.insert(0, PROJECT)
    # user libraries: after the project's own modules
    if USERLIBS not in sys.path:
        sys.path.insert(sys.path.index(PROJECT) + 1, USERLIBS)
    ide_base.LANGUAGE[0] = str(request.get("languageId") or "de")

    if statement is not None:
        return _execute(str(statement), _new_console() if new_console else _console, file_paths)

    _libraries("begin_run")
    try:
        if tests is not None:
            return _run_tests([str(test) for test in tests], file_paths)
        return _run(file_paths[request["entry"]], file_paths, bool(request["pauseAtStart"]))
    finally:
        _libraries("end_run")
        # values kept by the visual debugger (stale references)
        ide_visual.release()


def _exit_status(exit_exception: SystemExit) -> str:
    if exit_exception.code not in (None, 0):
        if isinstance(exit_exception.code, int):
            print(f"Exit code: {exit_exception.code}", file=sys.stderr)
        else:
            print(exit_exception.code, file=sys.stderr)
    return "exited"


def _run(path: str, file_paths: list, pause_at_start: bool):
    namespace = {"__name__": "__main__", "__file__": path, "__builtins__": builtins}
    # the console continues with the program's variables (even if the program fails or is stopped)
    _new_console(namespace)
    try:
        try:
            code, last_expression = _compile(path)
            ide_debugger.start(file_paths, pause_at_start)
            try:
                exec(code, namespace)
                if last_expression is not None:
                    value = eval(last_expression, namespace)
                    if value is not None:
                        print(repr(value))
                _after_main()
            finally:
                ide_debugger.stop()
                sys.stdout.flush()
                sys.stderr.flush()
            status = "finished"
        except SystemExit as exit_exception:
            status = _exit_status(exit_exception)
        return [status, None, ide_debugger.statement_count(), None]
    except KeyboardInterrupt:
        return ["stopped", None, None, None]
    except BaseException as error:  # everything else is an error in the user's program
        return ["error", json.dumps(describe_error(error)), None, None]


def _run_tests(tests: list, file_paths: list):
    """Runs tests with pytest (see ide_pytest.py), which reports them while they run. Breakpoints work as in programs.
    The console gets an empty namespace."""
    _new_console()
    try:
        # pytest is imported here (and not while the debugger is active: line events would slow its import down)
        import ide_pytest
        ide_debugger.start(file_paths, False)
        try:
            completed = ide_pytest.run_tests(tests)
        finally:
            ide_debugger.stop()
            flush_output()
        return ["finished" if completed else "stopped", None, None, None]
    except KeyboardInterrupt:
        return ["stopped", None, None, None]
    except BaseException as error:  # e.g. pytest couldn't be loaded
        return ["error", json.dumps(describe_error(error)), None, None]


def _execute(statement: str, console: Inspector, file_paths: list):
    """Console statement while no program runs. Functions of the project it calls stop at breakpoints."""
    try:
        try:
            ide_debugger.start(file_paths, False)
            try:
                value = execute_statement(statement, console.namespace, console.namespace)
            finally:
                ide_debugger.stop()
                flush_output()
            description = console.describe_result(value)
            status = "finished"
        except SystemExit as exit_exception:
            description = None
            status = _exit_status(exit_exception)
        return [status, None, None, json.dumps(description) if description is not None else None]
    except KeyboardInterrupt:
        return ["stopped", None, None, None]
    except BaseException as error:
        return ["error", json.dumps(describe_error(error)), None, None]


def handle_session_request(request_json: str) -> str:
    """Request (DebugRequest in PythonProtocol.ts) for the console's namespace while no program runs: children of
    values shown in the console, variables, watch expressions and changed values of the debugger view."""
    console = _console if _console is not None else _new_console()
    try:
        return console.handle(request_json)
    except BaseException as error:  # KeyboardInterrupt: the IDE interrupted a request which took too long
        return json.dumps({"id": json.loads(request_json).get("id"), "error": f"{type(error).__name__}: {error}"})
