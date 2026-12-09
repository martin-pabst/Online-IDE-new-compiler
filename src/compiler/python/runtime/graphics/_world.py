"""World: the graphics area (one per program run)."""
import math

import ide_pygame_ctl
import pygame

from . import _runtime as rt
from ._color import parse_color
from ._geometry import Matrix
from ._render import Canvas


class MouseListener:
    """Base class for objects which react to the mouse anywhere in the world (see World.add_mouse_listener).
    Override the methods you need; button: 0 left, 1 middle, 2 right."""

    __slots__ = ()

    def on_mouse_down(self, x: float, y: float, button: int) -> None:
        pass

    def on_mouse_up(self, x: float, y: float, button: int) -> None:
        pass

    def on_mouse_move(self, x: float, y: float) -> None:
        pass

    def on_mouse_enter(self, x: float, y: float) -> None:
        pass

    def on_mouse_leave(self, x: float, y: float) -> None:
        pass


class World:
    """The graphics area. There's only one world: World() returns the existing one (and changes its size).
    It's created automatically (800 x 600) when the first shape is created.

    Coordinates: (0, 0) is the top left corner, x grows to the right, y downwards (as long as the world isn't moved,
    rotated or scaled)."""

    def __new__(cls, width: int = 800, height: int = 600):
        existing = rt.R.world
        if existing is not None:
            if cls is not World and type(existing) is not cls:
                raise RuntimeError("A world has already been created.")
            return existing
        return super().__new__(cls)

    def __init__(self, width: int = 800, height: int = 600):
        width, height = int(width), int(height)
        if width <= 0 or height <= 0:
            raise ValueError(f"The size of the world has to be positive, not {width} x {height}.")
        if getattr(self, "_initialized", False):
            self._change_resolution(width, height)
            return
        self._initialized = True
        self._destroyed = False
        self._width = width
        self._height = height
        self._stage = Matrix()
        self._background = 0x000000
        self._children = []
        self._static = []
        self._default_group = None
        self._left = 0.0
        self._top = 0.0
        self._view_width = float(width)
        self._view_height = float(height)
        rt.R.world = self
        if not pygame.get_init():
            pygame.init()
        if not pygame.font.get_init():
            pygame.font.init()
        self._open_display()
        rt.R.dirty = True

    def _open_display(self) -> None:
        surface = pygame.display.get_surface()
        if surface is None or surface.get_size() != (self._width, self._height):
            pygame.display.set_mode((self._width, self._height))

    def _change_resolution(self, width: int, height: int) -> None:
        self._width = width
        self._height = height
        self._stage = Matrix()
        self._compute_view()
        self._open_display()
        rt.changed()

    @staticmethod
    def get_world() -> "World":
        """The world (error if none has been created)."""
        if rt.R.world is None:
            raise RuntimeError("There's no world yet: create one with World() or create a shape.")
        return rt.R.world

    # ---------------- appearance ---------------------------------------------------------------------------

    def set_background_color(self, color) -> None:
        value = parse_color(color, allow_none=False)[0]
        self._background = value
        rt.changed()

    def set_cursor(self, cursor: str) -> None:
        """Mouse cursor over the graphics area: a CSS cursor ("default", "pointer", "crosshair", "move", "none",
        ...)."""
        rt.R.cursor = str(cursor)
        rt.update_cursor()

    # ---------------- world transformation (camera) --------------------------------------------------------

    def _compute_view(self) -> None:
        x1, y1 = self._stage.apply_inverse(0, 0)
        x2, y2 = self._stage.apply_inverse(self._width, self._height)
        self._left = x1
        self._top = y1
        self._view_width = abs(x2 - x1)
        self._view_height = abs(y2 - y1)

    def _set_stage(self, stage: Matrix) -> None:
        self._stage = stage
        self._compute_view()
        rt.changed()

    def move(self, dx: float, dy: float) -> None:
        """Moves the content of the world by (dx, dy): like a camera moving by (-dx, -dy). Static shapes stay where
        they are."""
        dx, dy = float(dx), float(dy)
        self._set_stage(self._stage.product(Matrix(tx=dx, ty=dy)))
        for shape in list(self._static):
            shape.move(-dx, -dy)

    def rotate(self, angle_in_deg: float, center_x: float, center_y: float) -> None:
        """Rotates the content of the world around (center_x, center_y)."""
        m = Matrix().translate(-center_x, -center_y).rotate(-math.radians(angle_in_deg)).translate(center_x, center_y)
        self._set_stage(self._stage.product(m))
        for shape in list(self._static):
            shape.rotate(-angle_in_deg, center_x, center_y)

    def scale(self, factor: float, center_x: float, center_y: float) -> None:
        """Zooms the content of the world by factor (center: (center_x, center_y))."""
        factor = float(factor)
        if abs(factor) < 1e-14:
            return
        m = Matrix().translate(-center_x, -center_y).scale(factor, factor).translate(center_x, center_y)
        self._set_stage(self._stage.product(m))
        for shape in list(self._static):
            shape.scale(1 / factor, center_x, center_y)

    def flip_y(self) -> None:
        """Turns the y axis upside down (y grows upwards)."""
        center_y = self._top + self._view_height / 2
        stage = self._stage.copy().scale(1, -1).translate(0, center_y * 2)
        self._set_stage(stage)
        for shape in list(self._static):
            shape.mirror_y()
            shape.set_y(2 * center_y - shape.get_center_y())

    def set_coordinate_system(self, left: float, top: float, width: float, height: float) -> None:
        """The visible area shows the rectangle (left, top, width, height) of the world."""
        if width == 0 or height == 0:
            raise ValueError("width and height must not be 0.")
        self._set_stage(Matrix().translate(-left, -top).scale(self._width / width, self._height / height))
        factor = width / self._width
        for shape in list(self._static):
            shape.scale(factor, left, top)
            shape.move(left, top)

    def follow(self, shape, *margins_and_bounds) -> None:
        """Moves the world so that the shape stays visible:
        follow(shape, margin, x_min, x_max, y_min, y_max) or
        follow(shape, margin_top, margin_right, margin_bottom, margin_left, x_min, x_max, y_min, y_max).
        The world is only moved when the shape comes closer to the border of the visible area than margin, and
        only as far as the visible area stays inside x_min ... x_max, y_min ... y_max. Call it in act()."""
        if len(margins_and_bounds) == 5:
            margin, x_min, x_max, y_min, y_max = margins_and_bounds
            top = right = bottom = left = margin
        elif len(margins_and_bounds) == 8:
            top, right, bottom, left, x_min, x_max, y_min, y_max = margins_and_bounds
        else:
            raise TypeError("follow(shape, margin, x_min, x_max, y_min, y_max) or follow(shape, margin_top, "
                            "margin_right, margin_bottom, margin_left, x_min, x_max, y_min, y_max)")
        from ._shape import _check_shape
        _check_shape(shape)
        move_x = move_y = 0.0
        x, y = shape.get_center_x(), shape.get_center_y()
        outside_right = x - (self._left + self._view_width - right)
        if outside_right > 0 and self._left + self._view_width < x_max:
            move_x = -outside_right
        outside_left = (self._left + left) - x
        if outside_left > 0 and self._left > x_min:
            move_x = outside_left
        outside_bottom = y - (self._top + self._view_height - bottom)
        if outside_bottom > 0 and self._top + self._view_height <= y_max:
            move_y = -outside_bottom
        outside_top = (self._top + top) - y
        if outside_top > 0 and self._top >= y_min:
            move_y = outside_top
        if move_x != 0 or move_y != 0:
            self.move(move_x, move_y)

    def get_width(self) -> int:
        """width of the visible area (world coordinates)"""
        return round(self._view_width)

    def get_height(self) -> int:
        return round(self._view_height)

    def get_left(self) -> int:
        """x coordinate of the left border of the visible area"""
        return round(self._left)

    def get_top(self) -> int:
        """y coordinate of the top border of the visible area"""
        return round(self._top)

    # ---------------- shapes -------------------------------------------------------------------------------

    def get_all_shapes(self) -> list:
        """The shapes which don't belong to a group (groups are shapes as well)."""
        return list(self._children)

    @staticmethod
    def clear() -> None:
        """Destroys all shapes."""
        world = rt.R.world
        if world is None:
            return
        while world._children:
            world._children[-1].destroy()

    def get_default_group(self):
        return self._default_group

    def set_default_group(self, group) -> None:
        """Shapes created afterwards are added to this group (None: no default group)."""
        self._default_group = group

    # ---------------- mouse --------------------------------------------------------------------------------

    def add_mouse_listener(self, listener) -> None:
        """listener (e.g. a MouseListener) gets all mouse events of the graphics area: its methods on_mouse_down(x, y,
        button), on_mouse_up(x, y, button), on_mouse_move(x, y), on_mouse_enter(x, y), on_mouse_leave(x, y) are
        called (if it has them)."""
        if listener is not None and listener not in rt.R.mouse_listeners:
            rt.R.mouse_listeners.append(listener)

    def remove_mouse_listener(self, listener) -> None:
        if listener in rt.R.mouse_listeners:
            rt.R.mouse_listeners.remove(listener)

    def lock_pointer(self) -> None:
        """Hides the mouse pointer and reports movements (on_mouse_move gets dx, dy instead of x, y), e.g. for
        first-person games. The browser needs a click into the graphics area for it."""
        rt.R.pointer_locked = True
        ide_pygame_ctl.setPointerLock(True)

    def unlock_pointer(self) -> None:
        rt.R.pointer_locked = False
        ide_pygame_ctl.setPointerLock(False)

    # ---------------- pygame -------------------------------------------------------------------------------

    def get_surface(self) -> pygame.Surface:
        """pygame's display surface which shows the world."""
        return pygame.display.get_surface()

    def draw(self, surface: pygame.Surface = None, clear: bool = False) -> None:
        """Draws the shapes onto a pygame surface (default: the display).

        For pygame game loops: as soon as the program shows frames itself (pygame.display.flip()) or calls draw()
        for the display, graphics2d doesn't draw automatically anymore. clear: fill the surface with the
        background color first."""
        display = pygame.display.get_surface()
        if surface is None:
            surface = display
            if surface is None:
                raise RuntimeError("There's no display: pygame.quit() has been called.")
        if surface is display:
            rt.R.manual = True
        self._render(surface, clear)

    def _render(self, surface: pygame.Surface, clear: bool) -> None:
        if clear:
            surface.fill(((self._background >> 16) & 0xff, (self._background >> 8) & 0xff, self._background & 0xff))
        canvas = Canvas(surface)
        stage = self._stage
        for shape in list(self._children):
            shape._render(canvas, stage)

    def __repr__(self) -> str:
        return f"World({self._width}, {self._height})"
