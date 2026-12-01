"""Common helpers of the Online-IDE's python runtime.

ide_ctl is a javascript module registered by PythonEngine.ts. Its blocking functions (sleep, readLine,
waitForCommand, waitForPermit) block the python thread in mode "sab" (Atomics.wait) and return a promise in
mode "jspi" which is awaited by block() (stack switching). In mode "basic" they don't block.
"""
import sys

import ide_ctl

PROJECT = "/home/pyodide/project"

MODE = str(ide_ctl.mode)

# value of a promise in mode "jspi" if the program has been stopped meanwhile
STOP = "__ide_stop__"

# files of the current run: (path in the IDE, path relative to PROJECT), in the order of the run request (the paths
# differ for python files without suffix, see PythonCompiler.#collectRunFiles)
RUN_FILES = []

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


def relative(filename: str) -> str:
    return filename[len(PROJECT) + 1:] if is_user_file(filename) else filename
