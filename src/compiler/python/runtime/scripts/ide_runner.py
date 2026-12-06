"""Runs a python program of the Online-IDE and prepares errors.

PythonEngine.ts writes the files of the workspace into PROJECT. Tracebacks are reduced to lines of project
files: lines inside pyodide only confuse students.
"""
import ast
import builtins
import importlib
import json
import os
import shutil
import sys
import time
import traceback

import ide_base
import ide_ctl
import ide_debugger
import ide_imports
from ide_base import PROJECT, before_wait, block, is_user_file, relative, sleep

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
    """Modules of the project are imported anew in each run (they may have changed)."""
    for name, module in list(sys.modules.items()):
        if is_user_file(getattr(module, "__file__", None) or ""):
            del sys.modules[name]


def describe_error(error: BaseException, file_index: dict, aliases: dict) -> dict:
    """aliases: path in PROJECT -> path of the file in the IDE (python files without suffix are written as
    <name>.py, see PythonCompiler.#collectRunFiles); the traceback text shows the IDE's file names."""
    details = traceback.TracebackException.from_exception(error)
    user_frames = [f for f in details.stack if is_user_file(f.filename)]
    details.stack = traceback.StackSummary.from_list(user_frames)
    text = "".join(details.format())
    for path, alias in aliases.items():
        text = text.replace(f'File "{path}"', f'File "{alias}"')
    text = text.replace(PROJECT + "/", "")
    file = line = column = None
    if user_frames:
        file, line = file_index.get(user_frames[-1].filename), user_frames[-1].lineno
        column = getattr(user_frames[-1], "colno", None)
        if column is not None:
            column += 1
    message = str(error)
    if isinstance(error, SyntaxError):
        message = error.msg
        if error.filename and is_user_file(error.filename):
            file, line = file_index.get(error.filename), error.lineno
            column = error.offset
    frames = [{"file": file_index.get(f.filename), "line": f.lineno, "function": f.name} for f in user_frames]
    return {"type": type(error).__name__, "message": message, "file": file, "line": line, "column": column,
            "traceback": text, "frames": frames}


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


def run(request_json: str):
    """Runs the program. Returns [status, error as json or None, number of executed statements or None]."""
    request = json.loads(request_json)
    file_paths = [f"{PROJECT}/{path}" for path in request["files"]]
    file_index = {path: index for index, path in enumerate(file_paths)}
    aliases = {f"{PROJECT}/{path}": f"{PROJECT}/{alias}" for path, alias in request.get("aliases", {}).items()}
    path = file_paths[request["entry"]]
    ide_base.RUN_FILES = [(request.get("aliases", {}).get(p, p), p) for p in request["files"]]

    _forget_user_modules()
    ide_imports.prepare(request["libraryModules"])
    os.chdir(PROJECT)
    if PROJECT not in sys.path:
        sys.path.insert(0, PROJECT)

    _libraries("begin_run")
    try:
        return _run(path, file_paths, file_index, aliases, bool(request["pauseAtStart"]))
    finally:
        _libraries("end_run")


def _run(path: str, file_paths: list, file_index: dict, aliases: dict, pause_at_start: bool):
    namespace = {"__name__": "__main__", "__file__": path, "__builtins__": builtins}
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
            status = "exited"
            if exit_exception.code not in (None, 0):
                if isinstance(exit_exception.code, int):
                    print(f"Exit code: {exit_exception.code}", file=sys.stderr)
                else:
                    print(exit_exception.code, file=sys.stderr)
        return [status, None, ide_debugger.statement_count()]
    except KeyboardInterrupt:
        return ["stopped", None, None]
    except BaseException as error:  # everything else is an error in the user's program
        return ["error", json.dumps(describe_error(error, file_index, aliases)), None]
