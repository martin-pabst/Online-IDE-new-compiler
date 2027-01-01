"""Breakpoints, pausing, single steps and paced execution (limited speed) for the Online-IDE.

Uses sys.monitoring (PEP 669): LINE events are only switched on while they are needed. At full speed without
breakpoints the program runs without any overhead; with breakpoints every line of code is reported once and
then disabled unless it carries a breakpoint.

The main thread changes the control state (breakpoints, pause request, paced mode) at any time:
- mode "sab": it writes the new state into shared memory and raises signal SIGATTENTION; its handler reads
  the state and switches events on/off.
- mode "jspi": line events are always on; every ~30 ms the program yields to the worker's event loop to
  receive messages (yieldToEventLoop returns the new state).
"""
import json
import signal
import sys
import time

import ide_base
import ide_ctl
from ide_base import MODE, before_wait, block, flush_output
from ide_inspect import CONSOLE, Inspector

M = sys.monitoring
TOOL = M.DEBUGGER_ID
LINE = M.events.LINE
DISABLE = M.DISABLE

CONTINUE, STEP_INTO, STEP_OVER, STEP_OUT = 1, 2, 3, 4
# not a command: the debugger view sent a request, the program stays paused (DebugCommand.Request)
REQUEST = 5
SIGATTENTION = 10


class _State:
    active = False
    file_index: dict = {}       # absolute filename -> index of file in run request
    hidden_files: set = set()   # absolute filenames (files of file_index the user mustn't see)
    breakpoints: set = set()    # (file index, line)
    once: set = set()           # one-time breakpoints (also contained in breakpoints)
    paced = False
    pause_requested = False
    step_mode = 0               # 0, STEP_INTO, STEP_OVER, STEP_OUT
    target_depth = 0
    events_on = False
    count = 0                   # lines of user code executed while line events were on
    counting_complete = True    # False as soon as code ran with line events off
    speed = -1                  # lines per second, -1: maximum speed (SystemTools.get_speed)
    next_yield = 0.0
    console_lines = 0           # lines of console statements and hidden files executed (mode "jspi", see _on_line_intern)


S = _State()

_tool_registered = False


def _depth(frame) -> int:
    depth = 0
    file_index = S.file_index
    while frame is not None:
        if frame.f_code.co_filename in file_index:
            depth += 1
        frame = frame.f_back
    return depth


def _user_frames(frame) -> list:
    """Frames of project files, innermost first."""
    frames = []
    while frame is not None:
        if frame.f_code.co_filename in S.file_index:
            frames.append(frame)
        frame = frame.f_back
    return frames


def _stack(frames: list) -> list:
    return [{"function": f.f_code.co_name, "file": S.file_index[f.f_code.co_filename], "line": f.f_lineno}
            for f in frames]


def _apply_control(control_json) -> None:
    """Takes over control state (json string from ide_ctl, None: unchanged)."""
    if control_json is None:
        return
    control = json.loads(str(control_json))
    S.paced = bool(control["paced"])
    S.speed = int(control.get("speed", -1))
    if control["pauseRequested"]:
        S.pause_requested = True
    breakpoints = set()
    once = set()
    for bp in control["breakpoints"]:
        key = (bp["file"], bp["line"])
        breakpoints.add(key)
        if bp["once"]:
            once.add(key)
    S.breakpoints = breakpoints
    S.once = once


def _configure() -> None:
    """Switches line events on/off depending on control state and re-enables disabled lines."""
    need = MODE == "jspi" or S.step_mode != 0 or S.paced or S.pause_requested or len(S.breakpoints) > 0
    if need != S.events_on:
        M.set_events(TOOL, LINE if need else 0)
        S.events_on = need
    if need:
        M.restart_events()
    else:
        S.counting_complete = False


def _attention(signum, frame) -> None:
    """Signal handler (mode "sab"): main thread changed control state or wants buffered output."""
    flush_output()
    if S.active:
        control = ide_ctl.readControl()
        if control is not None:
            _apply_control(control)
            _configure()


def _pause(frame, index: int, line: int) -> None:
    before_wait(True)
    frames = _user_frames(frame)
    snapshot = json.dumps({"file": index, "line": line, "stack": _stack(frames)})
    command = int(block(ide_ctl.waitForCommand(snapshot)))
    # the debugger view asks for variables, children of values and watch expressions (see ide_inspect.py)
    inspector = None
    while command == REQUEST:
        if inspector is None:
            inspector = Inspector(frames)
        # code executed for the request (e.g. a console statement calling a function of the program) doesn't pause:
        # sys.monitoring doesn't report events inside its callbacks
        response = inspector.handle(str(ide_ctl.takeRequest()))
        command = int(block(ide_ctl.answerRequest(response)))
    S.pause_requested = False
    S.step_mode = 0 if command == CONTINUE else command
    S.target_depth = _depth(frame)
    # breakpoints or speed may have changed while the program was paused:
    _apply_control(ide_ctl.readControl())
    S.pause_requested = False
    _configure()


def _on_line(code, line):
    try:
        return _on_line_intern(code, line)
    except (KeyboardInterrupt, SystemExit):
        raise
    except Exception as error:
        # error in the debugger itself: don't blame the user's program, continue without debugging
        S.active = False
        S.step_mode = 0
        S.paced = False
        S.breakpoints = set()
        S.pause_requested = False
        M.set_events(TOOL, 0)
        S.events_on = False
        print(f"Internal error of the debugger: {type(error).__name__}: {error}", file=sys.stderr)
        return DISABLE


def _yield_to_event_loop() -> None:
    """mode "jspi": every ~30 ms the program lets the worker receive messages (stop, pause, breakpoints, ...)"""
    if time.monotonic() > S.next_yield:
        S.next_yield = time.monotonic() + 0.03
        before_wait()
        _apply_control(block(ide_ctl.yieldToEventLoop()))


def _on_line_intern(code, line):
    index = S.file_index.get(code.co_filename)
    if index is None:
        if MODE == "jspi" and code.co_filename == CONSOLE:
            # console statement (see ide_runner.py): never stop there, but a loop in it must not block the stop button
            S.console_lines += 1
            if (S.console_lines & 127) == 0:
                _yield_to_event_loop()
            return None
        return DISABLE      # library code: never stop there

    if code.co_filename in S.hidden_files:
        # file hidden from the user: never stop there and run it at full speed
        S.counting_complete = False
        if MODE != "jspi":
            return DISABLE
        S.console_lines += 1
        if (S.console_lines & 127) == 0:
            _yield_to_event_loop()
        return None

    S.count += 1

    if MODE == "jspi" and (S.count & 127) == 0:
        _yield_to_event_loop()

    step_mode = S.step_mode
    stop = False
    if step_mode == STEP_INTO:
        stop = True
    elif step_mode == STEP_OVER:
        stop = _depth(sys._getframe(1)) <= S.target_depth
    elif step_mode == STEP_OUT:
        stop = _depth(sys._getframe(1)) < S.target_depth

    key = (index, line)
    if not stop and key in S.breakpoints:
        stop = True
        if key in S.once:
            S.once.discard(key)
            S.breakpoints.discard(key)

    if not stop and S.pause_requested:
        stop = True

    if stop:
        _pause(sys._getframe(1), index, line)
        return None

    if S.paced:
        # output (and graphics) of the previous line have to be visible while the program waits for the next permit
        before_wait(True)
        while S.paced:
            # True: permission granted, otherwise control state changed (json string or None)
            result = block(ide_ctl.waitForPermit(index, line))
            if result is True:
                break
            _apply_control(result)
            if S.pause_requested:
                _pause(sys._getframe(1), index, line)
                return None
            _configure()
        return None

    if MODE == "jspi" or step_mode != 0:
        return None

    # full speed: only lines with breakpoints need further events
    S.counting_complete = False
    return DISABLE


def start(file_paths: list, pause_at_start: bool) -> None:
    """Called by ide_runner before the program starts."""
    global _tool_registered
    if not _tool_registered:
        M.use_tool_id(TOOL, "online-ide")
        if MODE == "sab":
            signal.signal(SIGATTENTION, _attention)
        _tool_registered = True
    M.register_callback(TOOL, LINE, _on_line)

    S.file_index = {path: index for index, path in enumerate(file_paths)}
    S.hidden_files = {path for path in file_paths if ide_base.is_hidden_file(path)}
    S.breakpoints = set()
    S.once = set()
    S.paced = False
    S.pause_requested = False
    S.step_mode = STEP_INTO if pause_at_start else 0
    S.target_depth = 0
    S.events_on = False
    S.count = 0
    S.counting_complete = True
    S.speed = -1
    S.next_yield = time.monotonic() + 0.03
    S.console_lines = 0
    _apply_control(ide_ctl.readControl())
    if MODE == "basic":
        # programs can't be paused in mode basic (nothing can block)
        S.paced = False
        S.step_mode = 0
        S.breakpoints = set()
        S.once = set()
        S.pause_requested = False
    S.active = True
    _configure()


def stop() -> None:
    """Called by ide_runner after the program ended."""
    S.active = False
    M.set_events(TOOL, 0)
    S.events_on = False
    M.register_callback(TOOL, LINE, None)


def statement_count():
    """Number of executed lines if known (i.e. if line events were on during the whole run)."""
    return S.count if S.counting_complete else None


def speed() -> int:
    """SystemTools.get_speed: lines per second, -1: maximum speed"""
    return S.speed


def set_speed(lines_per_second: int) -> None:
    """SystemTools.set_speed (negative: maximum speed). The IDE gets the new speed by message (and sends it back
    with the next control state); the program runs at the new speed at once."""
    S.speed = lines_per_second if lines_per_second >= 0 else -1
    if MODE == "basic" or not S.active:
        # programs can't wait for permits in mode "basic"
        return
    S.paced = lines_per_second >= 0
    _configure()
