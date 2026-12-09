"""pygame in the Online-IDE.

Python programs run in a web worker, which has no window. SDL (compiled into pygame) draws into an invisible canvas
(see PygameEngineSupport.ts). This module sends the display surface to the IDE instead, which shows it in its
graphics area (PygameScreen.ts), and feeds keyboard and mouse input of the IDE into pygame's event queue.

It's imported right after a program has imported pygame for the first time (post import hook, see ide_runner.py)
and replaces some of pygame's functions:
- pygame.display.set_mode, flip, update: the IDE shows the display surface
- pygame.event.get, poll, wait, peek, pump, clear: input events of the IDE and due timers are posted first
- pygame.key.get_pressed, get_mods, set_repeat, ...; pygame.mouse.get_pos, get_pressed, ...: state of the IDE's input
- pygame.time.Clock, wait, delay: waiting doesn't block the stop button
- pygame.time.set_timer: isn't implemented for WebAssembly, timers fire when events are fetched

Other modules (graphics2d) get the IDE's input events as well (INPUT_LISTENERS) and are informed when the program
shows a frame (USER_PRESENT_LISTENERS).
"""
import functools
import importlib
import importlib.machinery
import time

import ide_pygame_ctl
import pygame
from ide_base import sleep

# input events (see PygameEventQueue.ts)
KEY_DOWN, KEY_UP, MOUSE_DOWN, MOUSE_UP, MOUSE_MOVE, MOUSE_WHEEL, FOCUS_LOST, MOUSE_ENTER, MOUSE_LEAVE = range(1, 10)
# events which don't become pygame events (for INPUT_LISTENERS, e.g. graphics2d)
MOUSE_MOVE_RELATIVE, GAMEPAD_BUTTON, GAMEPAD_AXIS, GAMEPAD_CONNECTED, PASTE = range(10, 15)
FIELDS = 5

# functions (kind, a, b, c, d) which get each input event of the IDE (after it has been turned into pygame events)
INPUT_LISTENERS = []
# functions () which are called when the program shows a frame (pygame.display.flip/update)
USER_PRESENT_LISTENERS = []

_MODIFIERS = [(getattr(pygame, key), getattr(pygame, mod)) for key, mod in (
    ("K_LSHIFT", "KMOD_LSHIFT"), ("K_RSHIFT", "KMOD_RSHIFT"), ("K_LCTRL", "KMOD_LCTRL"), ("K_RCTRL", "KMOD_RCTRL"),
    ("K_LALT", "KMOD_LALT"), ("K_RALT", "KMOD_RALT"), ("K_LGUI", "KMOD_LGUI"), ("K_RGUI", "KMOD_RGUI"),
) if hasattr(pygame, key) and hasattr(pygame, mod)]


class _Timer:
    def __init__(self, event, interval: float, loops: int):
        self.event = event
        self.interval = interval
        self.due = time.perf_counter() + interval
        self.loops = loops      # 0: forever


class _State:
    """Input state of the current run."""

    def __init__(self):
        self.keys: dict = {}            # key code -> scancode of pressed keys
        self.mouse_pos = (0, 0)
        self.mouse_rel = (0, 0)
        self.mouse_buttons = [False] * 5
        self.mouse_focused = False
        self.mouse_visible = True
        self.repeat = (0, 0)
        self.text_input = True
        self.timers: dict = {}          # event type -> _Timer
        self.events_used = False        # the program fetches pygame events (otherwise they are dropped)


S = _State()


def _mods() -> int:
    mods = 0
    for key, mod in _MODIFIERS:
        if key in S.keys:
            mods |= mod
    return mods


def _post(event_type: int, **attributes) -> None:
    pygame.event.post(pygame.event.Event(event_type, attributes))


def _move_mouse(x: int, y: int):
    rel = (x - S.mouse_pos[0], y - S.mouse_pos[1])
    S.mouse_pos = (x, y)
    S.mouse_rel = (S.mouse_rel[0] + rel[0], S.mouse_rel[1] + rel[1])
    return rel


def _button_index(button: int) -> int:
    """index in mouse_buttons (pygame.mouse.get_pressed(5)): left, middle, right, x1 (button 6), x2 (button 7)"""
    return button - 1 if button <= 3 else button - 3 if button in (6, 7) else -1


def _set_button(button: int, pressed: bool) -> None:
    index = _button_index(button)
    if index >= 0:
        S.mouse_buttons[index] = pressed


def _release_all() -> None:
    """The IDE lost the focus: keys and buttons released meanwhile wouldn't be reported."""
    for key, scancode in list(S.keys.items()):
        del S.keys[key]
        _post(pygame.KEYUP, key=key, scancode=scancode, mod=_mods(), unicode="", window=None)
    for index, pressed in enumerate(S.mouse_buttons):
        if pressed:
            S.mouse_buttons[index] = False
            button = index + 1 if index < 3 else index + 3
            _post(pygame.MOUSEBUTTONUP, pos=S.mouse_pos, button=button, touch=False, window=None)


def handle_input(raw: list) -> None:
    """Turns input events of the IDE (see PygameEventQueue.ts) into pygame events."""
    for i in range(0, len(raw) - FIELDS + 1, FIELDS):
        kind, a, b, c, d = raw[i:i + FIELDS]
        if kind == KEY_DOWN:
            # a: key code, b: scancode, c: unicode code point, d: 1 if repeated by holding the key down
            if not d or S.repeat[0] > 0:
                S.keys[a] = b
                _post(pygame.KEYDOWN, key=a, scancode=b, mod=_mods(), unicode=chr(c) if c else "", window=None)
            if c >= 32 and c != 127 and S.text_input:
                _post(pygame.TEXTINPUT, text=chr(c), window=None)
        elif kind == KEY_UP:
            S.keys.pop(a, None)
            _post(pygame.KEYUP, key=a, scancode=b, mod=_mods(), unicode="", window=None)
        elif kind in (MOUSE_DOWN, MOUSE_UP):
            _move_mouse(a, b)
            _set_button(c, kind == MOUSE_DOWN)
            event_type = pygame.MOUSEBUTTONDOWN if kind == MOUSE_DOWN else pygame.MOUSEBUTTONUP
            _post(event_type, pos=(a, b), button=c, touch=False, window=None)
        elif kind == MOUSE_MOVE:
            rel = _move_mouse(a, b)
            _post(pygame.MOUSEMOTION, pos=(a, b), rel=rel, buttons=tuple(S.mouse_buttons[:3]), touch=False, window=None)
        elif kind == MOUSE_WHEEL:
            _move_mouse(a, b)
            _post(pygame.MOUSEWHEEL, x=c, y=d, flipped=False, precise_x=float(c), precise_y=float(d), touch=False,
                  which=0, window=None)
            if d != 0:
                # like pygame 2: the wheel is reported as buttons 4 (up) and 5 (down) as well
                button = 4 if d > 0 else 5
                _post(pygame.MOUSEBUTTONDOWN, pos=(a, b), button=button, touch=False, window=None)
                _post(pygame.MOUSEBUTTONUP, pos=(a, b), button=button, touch=False, window=None)
        elif kind == FOCUS_LOST:
            _release_all()
        elif kind == MOUSE_ENTER:
            _move_mouse(a, b)
            S.mouse_focused = True
            _post(pygame.WINDOWENTER, window=None)
        elif kind == MOUSE_LEAVE:
            S.mouse_focused = False
            _post(pygame.WINDOWLEAVE, window=None)
        for listener in INPUT_LISTENERS:
            listener(kind, a, b, c, d)


def _fire_timers() -> None:
    now = time.perf_counter()
    for event_type, timer in list(S.timers.items()):
        if now < timer.due:
            continue
        event = timer.event
        pygame.event.post(event if isinstance(event, pygame.event.EventType) else pygame.event.Event(event))
        if timer.loops == 1:
            del S.timers[event_type]
            continue
        if timer.loops > 1:
            timer.loops -= 1
        timer.due += timer.interval
        if timer.due <= now:
            # the program didn't fetch events for a while: no burst of events
            timer.due = now + timer.interval


def _pump() -> None:
    """Posts the input events of the IDE and due timer events into pygame's event queue."""
    raw = ide_pygame_ctl.takeEvents()
    if not pygame.display.get_init():
        return  # no event queue yet (pygame.init() hasn't been called): input is dropped
    if raw.length > 0:
        handle_input(raw.to_py())
    if S.timers:
        _fire_timers()
    if not S.events_used:
        # nobody fetches the events (e.g. a graphics2d program): the queue mustn't overflow
        _original_clear()


def pump() -> None:
    """Fetches the IDE's input events (for other modules, e.g. graphics2d)."""
    _pump()


# --------------------------- pygame.display ---------------------------------------------------------------------

_original_set_mode = pygame.display.set_mode
_original_flip = pygame.display.flip


@functools.wraps(_original_set_mode)
def _set_mode(*args, **kwargs):
    surface = _original_set_mode(*args, **kwargs)
    width, height = surface.get_size()
    ide_pygame_ctl.displayOpened(width, height)
    return surface


def _channel_byte(mask: int) -> int:
    """position of a color channel inside a pixel (WebAssembly is little endian); -1: channel doesn't exist"""
    return ((mask & -mask).bit_length() - 1) // 8 if mask else -1


def present_display() -> None:
    """Sends the display surface to the IDE (for other modules, e.g. graphics2d)."""
    _present()


def _present() -> None:
    """pygame.display.flip()/update(): sends the display surface to the IDE."""
    surface = pygame.display.get_surface()
    if surface is None:
        _original_flip()    # raises the error pygame raises without display
        return
    _pump()
    if not ide_pygame_ctl.readyForFrame():
        return  # the IDE still shows the previous frame: this one is skipped
    width, height = surface.get_size()
    if surface.get_bytesize() == 4 and ide_pygame_ctl.rawFrames():
        # fast path: the raw pixels go to WebGL, the graphics card sorts the color channels
        r, g, b, a = (_channel_byte(mask) for mask in surface.get_masks())
        proxy = surface.get_buffer()    # locks the surface until proxy is released
        try:
            with memoryview(proxy) as pixels:
                ide_pygame_ctl.presentRaw(width, height, surface.get_pitch(), r, g, b, a, pixels)
        finally:
            del proxy
    else:
        ide_pygame_ctl.present(width, height, pygame.image.tobytes(surface, "RGBA"))


def _user_present() -> None:
    for listener in USER_PRESENT_LISTENERS:
        listener()
    _present()


def _flip() -> None:
    _user_present()


def _update(*args, **kwargs) -> None:
    # rectangles are ignored: the whole display is shown
    _user_present()


# --------------------------- pygame.event -----------------------------------------------------------------------

def _pumping(original):
    @functools.wraps(original)
    def wrapper(*args, **kwargs):
        S.events_used = True
        _pump()
        return original(*args, **kwargs)
    return wrapper


_original_poll = pygame.event.poll
_original_clear = pygame.event.clear


def _wait(timeout: int = 0):
    """pygame.event.wait(timeout=0): waits for the next event (timeout in milliseconds, 0: no timeout)"""
    deadline = time.perf_counter() + timeout / 1000 if timeout > 0 else None
    S.events_used = True
    while True:
        _pump()
        event = _original_poll()
        if event.type != pygame.NOEVENT:
            return event
        pause = 0.01
        if deadline is not None:
            left = deadline - time.perf_counter()
            if left <= 0:
                return event
            pause = min(pause, left)
        sleep(pause)


# --------------------------- pygame.key -------------------------------------------------------------------------

class _PressedKeys:
    """Result of pygame.key.get_pressed(): indexed with key codes (pygame.K_...)."""

    def __init__(self, keys: dict):
        self._keys = frozenset(keys)
        self._scancodes = frozenset(keys.values())

    def __getitem__(self, key):
        if isinstance(key, slice):
            return tuple(self)[key]
        return int(key) in self._keys

    def __len__(self) -> int:
        return 512

    def __iter__(self):
        # like pygame's ScancodeWrapper: one entry per scancode
        return (scancode in self._scancodes for scancode in range(512))

    def __repr__(self) -> str:
        names = ", ".join(pygame.key.name(key) for key in sorted(self._keys))
        return f"<pressed keys: {names}>"


def _get_pressed() -> _PressedKeys:
    _pump()
    return _PressedKeys(S.keys)


def _get_mods() -> int:
    _pump()
    return _mods()


def _set_repeat(delay: int = 0, interval: int = 0) -> None:
    # held keys repeat as fast as in the browser
    S.repeat = (int(delay), int(interval) if delay else 0)


def _start_text_input() -> None:
    S.text_input = True


def _stop_text_input() -> None:
    S.text_input = False


# --------------------------- pygame.mouse -----------------------------------------------------------------------

def _get_pos():
    _pump()
    return S.mouse_pos


def _get_mouse_pressed(num_buttons: int = 3):
    if num_buttons not in (3, 5):
        raise ValueError("Number of buttons needs to be 3 or 5.")
    _pump()
    return tuple(S.mouse_buttons[:num_buttons])


def _get_rel():
    _pump()
    rel, S.mouse_rel = S.mouse_rel, (0, 0)
    return rel


def _set_pos(*pos) -> None:
    x, y = pos[0] if len(pos) == 1 else pos
    S.mouse_pos = (int(x), int(y))


def _set_visible(visible) -> int:
    previous = S.mouse_visible
    S.mouse_visible = bool(visible)
    ide_pygame_ctl.setMouseVisible(S.mouse_visible)
    return int(previous)


def _get_focused() -> bool:
    _pump()
    return S.mouse_focused


# --------------------------- pygame.time ------------------------------------------------------------------------

class Clock:
    """Replaces pygame.time.Clock: tick() waits without blocking the stop button."""

    def __init__(self) -> None:
        self._last = time.perf_counter()
        self._frame = 0.0
        self._raw = 0.0
        self._recent: list = []

    def tick(self, framerate: float = 0) -> int:
        now = time.perf_counter()
        self._raw = now - self._last
        if framerate > 0:
            left = 1 / framerate - self._raw
            if left > 0:
                sleep(left)
                now = time.perf_counter()
        self._frame, self._last = now - self._last, now
        self._recent = (self._recent + [self._frame])[-10:]
        return int(self._frame * 1000)

    tick_busy_loop = tick

    def get_time(self) -> int:
        return int(self._frame * 1000)

    def get_rawtime(self) -> int:
        return int(self._raw * 1000)

    def get_fps(self) -> float:
        average = sum(self._recent) / len(self._recent) if self._recent else 0
        return 1 / average if average else 0.0

    def __repr__(self) -> str:
        return f"<Clock(fps={self.get_fps():.2f})>"


def _wait_ms(milliseconds) -> int:
    sleep(max(0, milliseconds) / 1000)
    return int(milliseconds)


def _set_timer(event, millis, loops: int = 0) -> None:
    """pygame.time.set_timer(event, millis, loops=0): event is an event type or an Event."""
    event_type = event.type if isinstance(event, pygame.event.EventType) else int(event)
    millis = int(millis)
    if millis <= 0:
        S.timers.pop(event_type, None)
        return
    S.timers[event_type] = _Timer(event, millis / 1000, max(0, int(loops)))


# --------------------------- installation -----------------------------------------------------------------------

pygame.display.set_mode = _set_mode
pygame.display.flip = _flip
pygame.display.update = _update

for _name in ("get", "poll", "peek", "pump", "clear"):
    setattr(pygame.event, _name, _pumping(getattr(pygame.event, _name)))
pygame.event.wait = _wait

pygame.key.get_pressed = _get_pressed
pygame.key.get_mods = _get_mods
pygame.key.get_focused = lambda: True
pygame.key.set_repeat = _set_repeat
pygame.key.get_repeat = lambda: S.repeat
pygame.key.start_text_input = _start_text_input
pygame.key.stop_text_input = _stop_text_input

pygame.mouse.get_pos = _get_pos
pygame.mouse.get_pressed = _get_mouse_pressed
pygame.mouse.get_rel = _get_rel
pygame.mouse.set_pos = _set_pos
pygame.mouse.set_visible = _set_visible
pygame.mouse.get_visible = lambda: S.mouse_visible
pygame.mouse.get_focused = _get_focused

pygame.time.Clock = Clock
pygame.time.wait = _wait_ms
pygame.time.delay = _wait_ms
pygame.time.set_timer = _set_timer


def _enable_numpy_modules() -> None:
    """pygame.surfarray needs numpy. pygame imports it only if it's there, but the IDE doesn't load numpy for that
    (see ide_runner.py). If a program imports numpy, the IDE loads it before the run, then surfarray works."""
    for name in ("surfarray",):
        if type(getattr(pygame, name, None)).__name__ != "MissingModule":
            continue
        if importlib.machinery.PathFinder.find_spec("numpy") is None:
            return
        try:
            setattr(pygame, name, importlib.import_module("pygame." + name))
        except Exception:
            pass


def begin_run() -> None:
    """Called before each run (see ide_runner.py)."""
    global S
    S = _State()
    ide_pygame_ctl.takeEvents()     # input of the previous run
    _enable_numpy_modules()


def end_run() -> None:
    """Called after each run: the next run starts with pygame.init() again."""
    global S
    S = _State()
    pygame.quit()


begin_run()
