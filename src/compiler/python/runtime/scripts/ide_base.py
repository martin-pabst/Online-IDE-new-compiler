"""Common helpers of the Online-IDE's python runtime.

ide_ctl is a javascript module registered by PythonEngine.ts. Its blocking functions (sleep, readLine,
waitForCommand, waitForPermit) block the python thread in mode "sab" (Atomics.wait) and return a promise in
mode "jspi" which is awaited by block() (stack switching). In mode "basic" they don't block.
"""
import linecache
import re
import sys
import traceback

import ide_ctl

PROJECT = "/home/pyodide/project"

# files of user libraries, one folder per package (written by PythonEngine.#writeUserLibraries). Outside of the project
# folder: the debugger never stops there and runs them at full speed, pytest doesn't collect them.
USERLIBS = "/home/pyodide/.userlibs"

MODE = str(ide_ctl.mode)

# value of a promise in mode "jspi" if the program has been stopped meanwhile
STOP = "__ide_stop__"

# files of the current run: (path in the IDE, path relative to PROJECT), in the order of the run request (the paths
# differ for python files without suffix, see PythonCompiler.#collectRunFiles)
RUN_FILES = []

# files of RUN_FILES (paths relative to PROJECT) which a teacher has protected: HIDDEN_FILES mustn't be seen by the user,
# WRITE_PROTECTED_FILES (including the hidden ones) mustn't be changed
HIDDEN_FILES = set()
WRITE_PROTECTED_FILES = set()

# language of the IDE ("de", "en"), set by ide_runner for each run
LANGUAGE = ["de"]

# function(seconds) which replaces waiting in sleep() (graphics2d runs its game loop meanwhile)
SLEEP_HOOK = None
# functions called before the program waits (pause, input, paced mode, sleep): graphics2d shows the current state
BEFORE_WAIT_HOOKS = []

if MODE == "jspi":
    from pyodide.ffi import run_sync

    def block(value):
        """Waits for a promise returned by an ide_ctl function (which may also return a value directly)."""
        if value is None or isinstance(value, (bool, int, float, str)):
            return value
        result = run_sync(value)
        if isinstance(result, str) and result == STOP:
            raise KeyboardInterrupt
        return result
else:
    def block(value):
        return value


def flush_output() -> None:
    """Shows all output written so far, e.g. before the program waits (pause, single step, input, sleep, paced mode).

    sys.stdout is line buffered: print(x, end=",") stays in python's buffer until the next newline. So python's
    buffers are flushed first, then the engine's buffer.
    """
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.flush()
        except Exception:
            # e.g. "reentrant call" if a signal handler interrupted a write
            pass
    ide_ctl.flush()


def before_wait(long: bool = False) -> None:
    """The program is going to wait: output and graphics show the current state. long: the program pauses, waits
    for input or for the next step (graphics2d then waits a little if the IDE can't show a frame yet)."""
    flush_output()
    for hook in BEFORE_WAIT_HOOKS:
        try:
            hook(long)
        except (KeyboardInterrupt, SystemExit):
            raise
        except Exception as error:  # mustn't spoil the program
            print(f"{getattr(hook, '__module__', '')}: {error!r}", file=sys.stderr)


def wait(seconds: float, hooks: bool = True) -> None:
    """Waits without blocking the stop button. hooks: call BEFORE_WAIT_HOOKS before."""
    if hooks:
        before_wait()
    else:
        flush_output()
    block(ide_ctl.sleep(max(0.0, float(seconds)) * 1000))


def sleep(seconds: float) -> None:
    """Replaces time.sleep (also used by pygame's clock in ide_pygame.py): waits without blocking the stop button.
    A library may do something meanwhile (SLEEP_HOOK, e.g. graphics2d runs its game loop)."""
    if SLEEP_HOOK is not None:
        SLEEP_HOOK(max(0.0, float(seconds)))
    else:
        wait(seconds)


def is_user_file(filename: str) -> bool:
    return filename.startswith(PROJECT + "/")


def is_library_file(filename: str) -> bool:
    """File of a user library"""
    return filename.startswith(USERLIBS + "/")


def set_protected_files(hidden: list, write_protected: list) -> None:
    """Called by ide_runner before each run."""
    global HIDDEN_FILES, WRITE_PROTECTED_FILES
    for path in HIDDEN_FILES:
        linecache.cache.pop(f"{PROJECT}/{path}", None)
    HIDDEN_FILES = set(hidden)
    WRITE_PROTECTED_FILES = set(write_protected)
    for path in HIDDEN_FILES:
        # tracebacks (and inspect.getsource) find no source lines; modification time None: the entry is always valid
        linecache.cache[f"{PROJECT}/{path}"] = (0, None, [], f"{PROJECT}/{path}")


def is_hidden_file(filename: str) -> bool:
    return bool(HIDDEN_FILES) and relative(filename) in HIDDEN_FILES


def relative(filename: str) -> str:
    return filename[len(PROJECT) + 1:] if is_user_file(filename) else filename


def describe_error(error: BaseException) -> dict:
    """Error of the program or of a console statement as ProgramError (see PythonProtocol.ts).

    The traceback is reduced to lines of project files: lines inside pyodide only confuse students. Files are given as
    index into RUN_FILES, the traceback text shows their names in the IDE (python files without suffix are written as
    <name>.py, see PythonCompiler.#collectRunFiles).
    """
    file_index = {f"{PROJECT}/{path}": index for index, (_, path) in enumerate(RUN_FILES)}
    details = traceback.TracebackException.from_exception(error)
    user_frames = [f for f in details.stack if is_user_file(f.filename)]
    # frames of user libraries are shown in the traceback, too (e.g. "mylib/graph.py (library)")
    details.stack = traceback.StackSummary.from_list([f for f in details.stack if is_user_file(f.filename) or is_library_file(f.filename)])
    if isinstance(error, SyntaxError) and is_hidden_file(error.filename or ""):
        details.text = None
    text = "".join(details.format())
    for shown, path in RUN_FILES:
        if shown != path:
            text = text.replace(f'File "{PROJECT}/{path}"', f'File "{PROJECT}/{shown}"')
    text = text.replace(PROJECT + "/", "")
    library_caption = " (Bibliothek)" if LANGUAGE[0] != "en" else " (library)"
    text = re.sub(r'File "' + re.escape(USERLIBS) + r'/([^"]*)"', lambda m: 'File "' + m.group(1) + '"' + library_caption, text)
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
