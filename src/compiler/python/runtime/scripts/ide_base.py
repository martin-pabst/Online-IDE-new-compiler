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


def sleep(seconds: float) -> None:
    """Waits without blocking the stop button (replaces time.sleep, used by pygame's clock in ide_pygame.py)."""
    flush_output()
    block(ide_ctl.sleep(max(0.0, float(seconds)) * 1000))


def is_user_file(filename: str) -> bool:
    return filename.startswith(PROJECT + "/")


def relative(filename: str) -> str:
    return filename[len(PROJECT) + 1:] if is_user_file(filename) else filename
