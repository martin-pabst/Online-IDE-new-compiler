"""Runtime of graphics2d: state of the current run, game loop, input and frames.

There's one world per run (like in java). The program's main code runs first; act() methods, keyboard, mouse and
GUI callbacks are called by the game loop (tick), which runs
- while the main program waits: time.sleep(), pygame's Clock.tick() (see ide_base.SLEEP_HOOK),
- after the main program has ended, as long as there are actors, listeners or sprite animations
  (after_main, called by ide_runner.py): like java programs, the program keeps running then until it's stopped.

Frames are drawn when something has changed, at most FRAMES_PER_SECOND times per second: at the end of each tick,
during the main program after changes (changed) and before the program waits (pause, input, paced mode).
If the program shows frames itself (pygame.display.flip() in a pygame game loop), graphics2d only draws when it's
asked to (World.draw).

Input comes from ide_pygame.py (INPUT_LISTENERS), which receives the IDE's keyboard and mouse events.
"""
import collections
import inspect
import time

import ide_base
import ide_pygame
import ide_pygame_ctl
import pygame

FRAMES_PER_SECOND = 60

# raw input events (see ide_pygame.py, PygameEventQueue.ts)
KEY_DOWN, KEY_UP, MOUSE_DOWN, MOUSE_UP, MOUSE_MOVE = ide_pygame.KEY_DOWN, ide_pygame.KEY_UP, ide_pygame.MOUSE_DOWN, \
    ide_pygame.MOUSE_UP, ide_pygame.MOUSE_MOVE
FOCUS_LOST, MOUSE_ENTER, MOUSE_LEAVE = ide_pygame.FOCUS_LOST, ide_pygame.MOUSE_ENTER, ide_pygame.MOUSE_LEAVE
MOUSE_MOVE_RELATIVE, GAMEPAD_BUTTON, GAMEPAD_AXIS, GAMEPAD_CONNECTED, PASTE = ide_pygame.MOUSE_MOVE_RELATIVE, \
    ide_pygame.GAMEPAD_BUTTON, ide_pygame.GAMEPAD_AXIS, ide_pygame.GAMEPAD_CONNECTED, ide_pygame.PASTE


class State:
    """Everything that belongs to the current run."""

    def __init__(self):
        self.world = None
        # actors with overridden methods (registered after their constructor has finished, see Actor)
        self.act = []                   # [actor, act method takes delta time]
        self.key_down = []
        self.key_up = []
        self.key_typed = []
        self.mouse_shapes = []          # shapes with overridden mouse methods
        self.mouse_listeners = []       # World.add_mouse_listener
        self.gui_mouse = []             # GUI components (they handle the mouse themselves)
        self.gui_keyboard = []          # text fields
        self.gui_with_listeners = set()  # GUI components with on_change or change listeners
        self.animations = []            # sprites with running animation

        self.events = collections.deque(maxlen=5000)  # input events for callbacks (see dispatch_events)
        self.pressed = {}               # lower case key -> True
        self.key_strings = {}           # key code -> key (string) of pressed keys
        self.held = set()               # key codes of pressed keys
        self.gamepad_buttons = {}       # (gamepad, button) -> True
        self.gamepad_axes = {}          # (gamepad, axis) -> value
        self.gamepads = set()           # connected gamepads
        self.pointer_locked = False
        self.paste_buffer = []

        self.act_period = 1 / 30
        self.next_tick = None
        self.last_tick = None
        self.ticking = False
        self.dirty = False
        self.next_frame = 0.0
        self.manual = False             # the program shows frames itself (pygame.display.flip)
        self.cursor = "default"         # World.set_cursor
        self.shown_cursor = "default"   # GUI components show other cursors while the mouse is over them

        # defaults for new shapes (Shape.set_default_visibility, FilledShape.set_default_...)
        self.default_visible = True
        self.default_fill = (0x8080ff, 1.0)
        self.default_border = (None, 1.0)
        self.default_border_width = 10.0

        self.image_cache = {}           # (sprite library, index) -> (surface, hit polygon)


R = State()


def world():
    """The world of this run; it's created (800 x 600) if there's none yet."""
    if R.world is None:
        from ._world import World
        World()
    return R.world


# --------------------------- changes and frames ---------------------------------------------------------------

def changed() -> None:
    """Something visible has changed: the next frame shows it."""
    R.dirty = True
    if R.ticking or R.manual or R.world is None:
        return
    if time.perf_counter() >= R.next_frame:
        present()


def present(wait_seconds: float = 0.0) -> bool:
    """Draws the world into pygame's display and shows it in the IDE (if it has changed and the IDE can show a
    frame). wait_seconds: how long to wait if the IDE still shows the previous frame."""
    if R.world is None or R.manual or not R.dirty:
        return False
    surface = pygame.display.get_surface()
    if surface is None:
        return False
    if not ide_pygame_ctl.readyForFrame():
        if wait_seconds <= 0 or not ide_pygame_ctl.canShowFrames():
            return False
        deadline = time.perf_counter() + wait_seconds
        while not ide_pygame_ctl.readyForFrame():
            if time.perf_counter() > deadline:
                return False
            ide_base.wait(0.005, hooks=False)
    R.dirty = False
    R.next_frame = time.perf_counter() + 1 / FRAMES_PER_SECOND
    R.world._render(surface, True)
    ide_pygame.present_display()
    return True


def _before_wait(long: bool) -> None:
    """The program is going to wait (pause, input, paced mode, ...): the IDE shows the current state."""
    if R.world is not None and R.dirty and not R.manual:
        present(0.1 if long else 0)


def _on_user_present() -> None:
    """The program shows frames itself (pygame.display.flip/update in a pygame game loop): graphics2d doesn't draw
    automatically anymore (World.draw draws the shapes), but actors still act."""
    if R.world is None:
        return
    R.manual = True
    if not R.ticking and R.next_tick is not None and time.perf_counter() >= R.next_tick:
        _run_due_tick(time.perf_counter())


# --------------------------- game loop ------------------------------------------------------------------------

def has_actors() -> bool:
    """Java semantics: the program keeps running after its main code while something can still happen."""
    return bool(R.act or R.key_down or R.key_up or R.key_typed or R.mouse_shapes or R.mouse_listeners
                or R.gui_with_listeners or R.animations)


def _run_due_tick(now: float) -> None:
    if R.last_tick is None:
        dt = R.act_period
    else:
        dt = min(now - R.last_tick, 0.25)
    R.last_tick = now
    R.next_tick = (R.next_tick or now) + R.act_period
    if R.next_tick < now:
        R.next_tick = now + R.act_period    # the program was busy: no burst of ticks
    tick(dt * 1000)


def run(deadline=None, until_idle: bool = False) -> None:
    """Runs the game loop until deadline (time.perf_counter()) or, if until_idle, until there aren't any actors
    left."""
    while True:
        if R.world is None:
            if deadline is not None:
                ide_base.wait(max(0.0, deadline - time.perf_counter()))
            return
        now = time.perf_counter()
        if R.next_tick is None:
            R.next_tick = now
        if now >= R.next_tick:
            _run_due_tick(now)
            continue
        if until_idle and not has_actors():
            return
        if deadline is not None and now >= deadline:
            return
        target = R.next_tick if deadline is None else min(R.next_tick, deadline)
        ide_base.wait(target - now)


def tick(dt_ms: float) -> None:
    """One step of the game loop: input events, act methods, sprite animations, frame."""
    R.ticking = True
    try:
        pump()
        dispatch_events()
        for entry in list(R.act):
            actor, with_time = entry
            if actor._acting and not actor._destroyed:
                if with_time:
                    actor.act(dt_ms)
                else:
                    actor.act()
        for sprite in list(R.animations):
            sprite._advance_animation(dt_ms)
        for component in list(R.gui_keyboard):
            component._blink(dt_ms)
    finally:
        R.ticking = False
    if not R.manual:
        present()


def _sleep(seconds: float) -> None:
    """Replaces waiting in time.sleep and pygame's Clock (ide_base.SLEEP_HOOK): the game loop runs meanwhile."""
    deadline = time.perf_counter() + max(0.0, seconds)
    if R.world is None:
        ide_base.wait(seconds)
    elif R.ticking:
        # time.sleep inside act() or an event method: no further callbacks, but the IDE shows the changes
        while True:
            present()
            left = deadline - time.perf_counter()
            if left <= 0:
                return
            ide_base.wait(min(left, 1 / FRAMES_PER_SECOND))
    else:
        run(deadline)


def after_main() -> None:
    """Called by ide_runner.py after the main program: like java programs, the program keeps running while there
    are actors (act, keyboard and mouse methods, listeners, animations)."""
    if R.world is None or R.manual:
        return
    R.dirty = True
    present(0.5)
    if has_actors():
        run(until_idle=True)
        R.dirty = True
        present(0.5)


# --------------------------- input ----------------------------------------------------------------------------

def _on_input(kind: int, a: int, b: int, c: int, d: int) -> None:
    """Listener of ide_pygame: raw input events of the IDE. The state (pressed keys, gamepads) changes at once,
    callbacks are called by the next tick (dispatch_events)."""
    if R.world is None:
        return
    events = R.events
    if kind == KEY_DOWN:
        key = key_string(a, c)
        repeated = d != 0
        if not repeated:
            R.held.add(a)
            R.key_strings[a] = key
            R.pressed[key.lower()] = True
        events.append(("keydown", key, repeated, modifiers()))
    elif kind == KEY_UP:
        _release(a)
    elif kind == FOCUS_LOST:
        for keycode in list(R.held):
            _release(keycode)
    elif kind in (MOUSE_DOWN, MOUSE_UP):
        if not R.pointer_locked:
            x, y = to_world(a, b)
            # pygame's buttons 1, 2, 3 (left, middle, right), 6, 7 -> 0, 1, 2, 3, 4 like in java (DOM)
            button = c - 1 if c <= 3 else c - 3
            events.append(("mouse", "mousedown" if kind == MOUSE_DOWN else "mouseup", x, y, button))
    elif kind == MOUSE_MOVE:
        if not R.pointer_locked:
            events.append(("mouse", "mousemove") + to_world(a, b) + (0,))
    elif kind == MOUSE_MOVE_RELATIVE:
        if R.pointer_locked:
            events.append(("mouse", "mousemove", float(a), float(b), 0))
    elif kind == MOUSE_ENTER:
        events.append(("mouse", "mouseenter") + to_world(a, b) + (0,))
    elif kind == MOUSE_LEAVE:
        events.append(("mouse", "mouseleave") + to_world(a, b) + (0,))
    elif kind == GAMEPAD_BUTTON:
        R.gamepads.add(a)
        if c:
            R.gamepad_buttons[(a, b)] = True
        else:
            R.gamepad_buttons.pop((a, b), None)
    elif kind == GAMEPAD_AXIS:
        R.gamepads.add(a)
        R.gamepad_axes[(a, b)] = c / 1000000
    elif kind == GAMEPAD_CONNECTED:
        if b:
            R.gamepads.add(a)
        else:
            R.gamepads.discard(a)
            for table in (R.gamepad_buttons, R.gamepad_axes):
                for k in [k for k in table if k[0] == a]:
                    del table[k]
    elif kind == PASTE:
        if a == 0:
            events.append(("paste", "".join(R.paste_buffer)))
            R.paste_buffer = []
        else:
            R.paste_buffer.append(chr(a))


def _release(keycode: int) -> None:
    R.held.discard(keycode)
    key = R.key_strings.pop(keycode, None)
    if key is None:
        key = key_string(keycode, 0)
    R.pressed.pop(key.lower(), None)
    R.events.append(("keyup", key))


def pump() -> None:
    """Fetches the IDE's input events."""
    ide_pygame.pump()


_NAMED_KEYS = {}
for _name, _key in (("K_LEFT", "ArrowLeft"), ("K_RIGHT", "ArrowRight"), ("K_UP", "ArrowUp"), ("K_DOWN", "ArrowDown"),
                    ("K_RETURN", "Enter"), ("K_KP_ENTER", "Enter"), ("K_ESCAPE", "Escape"),
                    ("K_BACKSPACE", "Backspace"), ("K_TAB", "Tab"), ("K_DELETE", "Delete"), ("K_INSERT", "Insert"),
                    ("K_HOME", "Home"), ("K_END", "End"), ("K_PAGEUP", "PageUp"), ("K_PAGEDOWN", "PageDown"),
                    ("K_LSHIFT", "Shift"), ("K_RSHIFT", "Shift"), ("K_LCTRL", "Control"), ("K_RCTRL", "Control"),
                    ("K_LALT", "Alt"), ("K_RALT", "Alt"), ("K_LGUI", "Meta"), ("K_RGUI", "Meta"),
                    ("K_CAPSLOCK", "CapsLock"), ("K_NUMLOCKCLEAR", "NumLock"), ("K_SCROLLLOCK", "ScrollLock"),
                    ("K_PAUSE", "Pause"), ("K_PRINTSCREEN", "PrintScreen"), ("K_MENU", "ContextMenu"),
                    ("K_APPLICATION", "ContextMenu")) + tuple((f"K_F{i}", f"F{i}") for i in range(1, 25)):
    if hasattr(pygame, _name):
        _NAMED_KEYS[getattr(pygame, _name)] = _key

_SHIFT = {getattr(pygame, n) for n in ("K_LSHIFT", "K_RSHIFT") if hasattr(pygame, n)}
_CTRL = {getattr(pygame, n) for n in ("K_LCTRL", "K_RCTRL", "K_LGUI", "K_RGUI") if hasattr(pygame, n)}
_ALT = {getattr(pygame, n) for n in ("K_LALT", "K_RALT") if hasattr(pygame, n)}


def key_string(keycode: int, unicode: int) -> str:
    """The key like in the browser (KeyboardEvent.key, as in java programs): "a", "A", " ", "ArrowLeft", ..."""
    if unicode >= 32 and unicode != 127:
        return chr(unicode)
    name = _NAMED_KEYS.get(keycode)
    if name is not None:
        return name
    if 32 < keycode < 0x110000 and keycode != 127:
        return chr(keycode)
    return pygame.key.name(keycode) or "Unidentified"


def modifiers() -> tuple:
    """(shift, ctrl, alt) pressed?"""
    held = R.held
    return bool(held & _SHIFT), bool(held & _CTRL), bool(held & _ALT)


def _typed_key(key: str, mods: tuple) -> str:
    """onKeyTyped of java: named keys get the modifiers as prefix ("[shift]+ArrowLeft")."""
    if len(key) > 1:
        shift, ctrl, alt = mods
        name = key
        if shift and name != "Shift":
            key = "[shift]+" + key
        if ctrl and name not in ("Control", "Meta"):
            key = "[ctrl]+" + key
        if alt and name != "Alt":
            key = "[alt]+" + key
    return key


def to_world(x: float, y: float) -> tuple:
    """pixel of pygame's display -> world coordinates"""
    return R.world._stage.apply_inverse(x, y)


def dispatch_events() -> None:
    """Calls the keyboard and mouse methods for the input events received since the last tick."""
    events = R.events
    while events and R.world is not None:
        event = events.popleft()
        kind = event[0]
        if kind == "mouse":
            _mouse(event[1], event[2], event[3], event[4])
        elif kind == "keydown":
            key, repeated, mods = event[1], event[2], event[3]
            if not repeated:
                for actor in list(R.key_down):
                    if not actor._destroyed:
                        actor.on_key_down(key)
            typed = _typed_key(key, mods)
            for actor in list(R.key_typed):
                if not actor._destroyed:
                    actor.on_key_typed(typed)
            for component in list(R.gui_keyboard):
                if not component._destroyed:
                    component._on_key_down(key, *mods)
        elif kind == "keyup":
            for actor in list(R.key_up):
                if not actor._destroyed:
                    actor.on_key_up(event[1])
        elif kind == "paste":
            for component in list(R.gui_keyboard):
                if not component._destroyed:
                    component._paste(event[1])


def is_key_down(key: str) -> bool:
    if key is None:
        return False
    pump()
    return R.pressed.get(str(key).lower(), False)


_MOUSE_METHODS = {"mousedown": "on_mouse_down", "mouseup": "on_mouse_up", "mousemove": "on_mouse_move",
                  "mouseenter": "on_mouse_enter", "mouseleave": "on_mouse_leave"}


def _mouse(kind: str, x: float, y: float, button: int = 0) -> None:
    for shape in list(R.mouse_shapes):
        if not shape._destroyed:
            shape._mouse_event(kind, x, y, button)
    for component in list(R.gui_mouse):
        if not component._destroyed:
            component._on_mouse_event(kind, x, y)
    method = _MOUSE_METHODS[kind]
    for listener in list(R.mouse_listeners):
        function = getattr(listener, method, None)
        if function is None:
            continue
        if kind in ("mousedown", "mouseup"):
            function(x, y, button)
        else:
            function(x, y)


def update_cursor() -> None:
    """The mouse cursor: the one of the GUI component under the mouse or the one of the world."""
    cursor = R.cursor
    for component in R.gui_mouse:
        if component._mouse_over and component._visible and not component._destroyed:
            cursor = component._hover_cursor()
            break
    if cursor != R.shown_cursor:
        R.shown_cursor = cursor
        ide_pygame_ctl.setCursor(cursor)


# --------------------------- registration ---------------------------------------------------------------------

def takes_argument(method) -> bool:
    """Does the (bound) method take a positional argument? act(self) vs. act(self, delta_time)"""
    try:
        parameters = inspect.signature(method).parameters.values()
    except (TypeError, ValueError):
        return False
    return any(p.kind in (p.POSITIONAL_ONLY, p.POSITIONAL_OR_KEYWORD, p.VAR_POSITIONAL) for p in parameters)


def remove(lst: list, item) -> None:
    for i, entry in enumerate(lst):
        if entry is item or (isinstance(entry, list) and entry[0] is item):
            del lst[i]
            return


def unregister(actor) -> None:
    for lst in (R.act, R.key_down, R.key_up, R.key_typed, R.mouse_shapes, R.mouse_listeners, R.gui_mouse,
                R.gui_keyboard, R.animations):
        while any(e is actor or (isinstance(e, list) and e[0] is actor) for e in lst):
            remove(lst, actor)
    R.gui_with_listeners.discard(actor)


def set_act_frequency(frequency: float) -> None:
    frequency = float(frequency)
    if frequency <= 0:
        raise ValueError("The frequency has to be greater than 0.")
    R.act_period = 1 / frequency


# --------------------------- ide adapter (see ide_runner.py) --------------------------------------------------

def begin_run() -> None:
    global R
    R = State()
    from . import _text
    _text.clear_cache()


def end_run() -> None:
    """pygame is shut down after each run (see ide_pygame.end_run): fonts and images have to be loaded again"""
    global R
    world_ = R.world
    R = State()
    if world_ is not None:
        world_._destroyed = True
    from . import _text
    _text.clear_cache()


ide_pygame.INPUT_LISTENERS.append(_on_input)
ide_pygame.USER_PRESENT_LISTENERS.append(_on_user_present)
ide_base.SLEEP_HOOK = _sleep
ide_base.BEFORE_WAIT_HOOKS.append(_before_wait)
