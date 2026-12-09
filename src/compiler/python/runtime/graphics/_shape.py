"""Actor, Shape and FilledShape: the base classes of graphics2d.

Coordinates: every shape has a local transformation (_local) relative to its group (or to the world if it isn't in
a group). Its world matrix maps its local coordinates (in which its geometry and its hit polygon are given) to world
coordinates. The world's transformation (stage: camera, World.move/scale/rotate) maps world coordinates to pixels
of the display.
"""
import math

import pygame

from . import _runtime as rt
from ._color import Color, Direction, parse_color, multiply
from ._geometry import Matrix, bounds, bounds_overlap, point_in_polygon, polygons_touch
from ._render import accelerate, supersampled


def _all_slots(cls) -> list:
    names = []
    for klass in cls.__mro__:
        for name in klass.__dict__.get("__slots__", ()):
            if name not in ("__dict__", "__weakref__") and name not in names:
                names.append(name)
    return names


def _copy_value(value):
    if isinstance(value, Matrix):
        return value.copy()
    if isinstance(value, (list, dict, set)):
        return value.copy()
    return value


class _ActorType(type):
    """Calls _finish_construction after the constructor of the actual class has finished (like the java
    compiler): then it's known which methods (act, on_key_down, on_mouse_down, ...) the class overrides."""

    def __call__(cls, *args, **kwargs):
        instance = super().__call__(*args, **kwargs)
        instance._finish_construction()
        return instance


class Actor(metaclass=_ActorType):
    """An object which can act (act() is called 30 times per second) and react to keys.

    Override act(self) or act(self, delta_time) (delta_time: milliseconds since the last call), on_key_down(self,
    key), on_key_up(self, key) and on_key_typed(self, key). They are called while the main program waits
    (time.sleep) and after it has ended: the program keeps running as long as there are actors."""

    __slots__ = ("_acting", "_destroyed", "_registered", "__weakref__")

    def __init__(self):
        self._acting = True
        self._destroyed = False
        self._registered = False
        # keyboard input comes from the graphics area, so it's opened
        rt.world()

    def _finish_construction(self) -> None:
        try:
            self._registered
        except AttributeError:
            raise TypeError(f"The constructor of {type(self).__name__} has to call super().__init__(...).") from None
        if self._registered:
            return
        self._registered = True
        cls = type(self)
        R = rt.R
        if cls.act is not Actor.act:
            R.act.append([self, rt.takes_argument(self.act)])
        if cls.on_key_down is not Actor.on_key_down:
            R.key_down.append(self)
        if cls.on_key_up is not Actor.on_key_up:
            R.key_up.append(self)
        if cls.on_key_typed is not Actor.on_key_typed:
            R.key_typed.append(self)

    # methods to override
    def act(self, *delta_time) -> None:
        """Is called 30 times per second (see Actor.set_act_frequency). Override act(self) or act(self, delta_time):
        delta_time is the time since the last call in milliseconds."""

    def on_key_down(self, key: str) -> None:
        """Is called when a key is pressed ("a", "A", " ", "ArrowLeft", "Enter", ...)."""

    def on_key_up(self, key: str) -> None:
        """Is called when a key is released."""

    def on_key_typed(self, key: str) -> None:
        """Is called when a key is typed (also repeatedly while it's held down)."""

    def is_key_down(self, key: str) -> bool:
        """Is the key currently pressed? (case doesn't matter: "a" and "A" are the same)"""
        return rt.is_key_down(key)

    def is_key_up(self, key: str) -> bool:
        return not rt.is_key_down(key)

    def is_acting(self) -> bool:
        return self._acting and not self._destroyed

    def stop_acting(self) -> None:
        """act() isn't called anymore (until restart_acting())."""
        self._acting = False

    def restart_acting(self) -> None:
        self._acting = True

    def is_destroyed(self) -> bool:
        return self._destroyed

    def destroy(self) -> None:
        """The actor doesn't act and react anymore; a shape disappears."""
        if self._destroyed:
            return
        rt.unregister(self)
        self._destroyed = True

    def is_gamepad_connected(self, gamepad_index: int) -> bool:
        rt.pump()
        return gamepad_index in rt.R.gamepads

    def is_gamepad_button_down(self, gamepad_index: int, button_index: int) -> bool:
        rt.pump()
        return rt.R.gamepad_buttons.get((gamepad_index, button_index), False)

    def get_gamepad_axis_value(self, gamepad_index: int, axis_index: int) -> float:
        rt.pump()
        return rt.R.gamepad_axes.get((gamepad_index, axis_index), 0.0)

    @staticmethod
    def set_act_frequency(frequency_in_hz: float) -> None:
        """How often act() is called (default: 30 times per second)."""
        rt.set_act_frequency(frequency_in_hz)


class Shape(Actor):
    """Base class of all graphic objects."""

    __slots__ = ("_world", "_parent", "_local", "_wm", "_center", "_hit", "_hit_world", "_bounds_world", "_angle",
                 "_scale_factor", "_direction", "_last_move", "_visible", "_tint", "_track_mouse", "_mouse_inside",
                 "_mouse_when_invisible", "_mouse_methods", "_constructed", "_initial_size", "_cache")

    def __init__(self):
        super().__init__()
        self._world = rt.world()
        self._parent = None
        self._local = Matrix()
        self._wm = None
        self._center = (0.0, 0.0)
        self._hit = []
        self._hit_world = None
        self._bounds_world = None
        self._angle = 0.0
        self._scale_factor = 1.0
        self._direction = 0.0
        self._last_move = (0.0, 0.0)
        self._visible = rt.R.default_visible
        self._tint = None
        self._track_mouse = False
        self._mouse_inside = False
        self._mouse_when_invisible = False
        self._mouse_methods = frozenset()
        self._constructed = False
        self._initial_size = None
        self._cache = {}
        self._world._children.append(self)

    def _finish_construction(self) -> None:
        registered = getattr(self, "_registered", True)
        super()._finish_construction()
        if registered:
            return
        cls = type(self)
        methods = set()
        for kind, name in (("mousedown", "on_mouse_down"), ("mouseup", "on_mouse_up"), ("mousemove", "on_mouse_move"),
                           ("mouseenter", "on_mouse_enter"), ("mouseleave", "on_mouse_leave")):
            if getattr(cls, name) is not getattr(Shape, name):
                methods.add(kind)
        self._mouse_methods = frozenset(methods)
        if methods:
            rt.R.mouse_shapes.append(self)
        self._constructed = True
        group = self._world._default_group
        if group is not None and group is not self and self._parent is None and not group._destroyed \
                and not (isinstance(self, _group_class()) and self._contains_recursively(group)):
            group.add(self)
        self._changed()

    # ---------------- transformation ---------------------------------------------------------------------

    def _invalidate(self) -> None:
        """the world matrix has changed"""
        self._wm = None
        self._hit_world = None
        self._bounds_world = None

    def _changed(self) -> None:
        rt.changed()

    def _redraw(self) -> None:
        """the appearance has changed (not the geometry)"""
        self._cache.pop("drawing", None)
        self._changed()

    def _geometry_changed(self) -> None:
        """the local geometry (hit polygon) has changed"""
        self._hit_world = None
        self._bounds_world = None
        self._initial_size = None
        self._cache.clear()
        self._changed()

    def _world_matrix(self) -> Matrix:
        m = self._wm
        if m is None:
            if self._parent is None:
                m = self._local
            else:
                m = self._parent._world_matrix().product(self._local)
            self._wm = m
        return m

    def _set_local(self, m: Matrix) -> None:
        self._local = m
        self._invalidate()

    def _transform(self, operation) -> None:
        """operation(local matrix) changes the local transformation"""
        local = self._local.copy()
        operation(local)
        self._set_local(local)

    def _center_in_parent(self) -> tuple:
        return self._local.apply(*self._center)

    def _world_to_parent(self, x: float, y: float) -> tuple:
        if self._parent is None:
            return x, y
        return self._parent._world_matrix().apply_inverse(x, y)

    def _translate(self, dx: float, dy: float, record: bool = True) -> None:
        """moves by (dx, dy) in the coordinates of the parent (like java)"""
        if record and (dx != 0 or dy != 0):
            self._last_move = (dx, dy)
        self._transform(lambda m: m.translate(dx, dy))

    def move(self, dx: float, dy: float) -> "Shape":
        """Moves the shape dx to the right and dy downwards."""
        self._translate(float(dx), float(dy))
        self._changed()
        return self

    def rotate(self, angle_in_deg: float, center_x: float = None, center_y: float = None) -> "Shape":
        """Rotates the shape counterclockwise by angle_in_deg degrees around its center or around (center_x,
        center_y)."""
        if center_x is None or center_y is None:
            cx, cy = self._center_in_parent()
        else:
            cx, cy = self._world_to_parent(center_x, center_y)
        radians = math.radians(angle_in_deg)
        self._transform(lambda m: m.translate(-cx, -cy).rotate(-radians).translate(cx, cy))
        self._angle += angle_in_deg
        self._direction += radians
        self._changed()
        return self

    def scale(self, factor: float, center_x: float = None, center_y: float = None) -> "Shape":
        """Enlarges the shape by factor (around its center or around (center_x, center_y))."""
        factor = float(factor)
        if abs(factor) < 1e-14:
            raise ValueError("The factor must not be 0.")
        if center_x is None or center_y is None:
            cx, cy = self._center_in_parent()
        else:
            cx, cy = self._world_to_parent(center_x, center_y)
        self._transform(lambda m: m.translate(-cx, -cy).scale(factor, factor).translate(cx, cy))
        self._scale_factor *= factor
        self._changed()
        return self

    def set_scale(self, new_scale: float) -> "Shape":
        """Sets the size relative to the original size (1.0: original size)."""
        return self.scale(float(new_scale) / self._scale_factor)

    def _mirror(self, sx: float, sy: float) -> None:
        cx, cy = self._center_in_parent()
        self._transform(lambda m: m.translate(-cx, -cy).scale(sx, sy).translate(cx, cy))
        self._changed()

    def mirror_x(self) -> "Shape":
        """Mirrors the shape horizontally (at the vertical line through its center)."""
        self._mirror(-1.0, 1.0)
        return self

    def mirror_y(self) -> "Shape":
        """Mirrors the shape vertically (at the horizontal line through its center)."""
        self._mirror(1.0, -1.0)
        return self

    def define_direction(self, angle_in_deg: float) -> "Shape":
        """Sets the direction in which forward moves (0: right, 90: up)."""
        self._direction = math.radians(angle_in_deg)
        return self

    def forward(self, distance: float) -> "Shape":
        """Moves distance into the direction set by define_direction (and turned by rotate)."""
        return self.move(distance * math.cos(self._direction), -distance * math.sin(self._direction))

    def get_center_x(self) -> float:
        return self._world_matrix().apply(*self._center)[0]

    def get_center_y(self) -> float:
        return self._world_matrix().apply(*self._center)[1]

    def get_angle(self) -> float:
        """the angle (degrees) by which the shape has been rotated"""
        return self._angle

    def set_angle(self, angle: float) -> "Shape":
        """Rotates the shape to the given angle (degrees)."""
        return self.rotate(angle - self._angle)

    def get_scale_factor(self) -> float:
        return self._scale_factor

    def move_to(self, x: float, y: float) -> "Shape":
        """Moves the shape so that its center is at (x, y)."""
        cx, cy = self._center_in_parent()
        tx, ty = self._world_to_parent(x, y)
        return self.move(tx - cx, ty - cy)

    def set_x(self, x: float) -> "Shape":
        """Moves the shape horizontally so that its center is at x."""
        return Shape.move_to(self, x, self.get_center_y())

    def set_y(self, y: float) -> "Shape":
        """Moves the shape vertically so that its center is at y."""
        return Shape.move_to(self, self.get_center_x(), y)

    def define_center(self, x: float, y: float) -> "Shape":
        """Defines the center (for rotate, scale, move_to, ...) in world coordinates."""
        self._center = self._world_matrix().apply_inverse(x, y)
        return self

    def define_center_relative(self, x: float, y: float) -> "Shape":
        """Defines the center relative to the bounding box: (0, 0) top left, (1, 1) bottom right corner."""
        box = self._world_bounds()
        if box is None:
            return self
        return self.define_center(box[0] + (box[2] - box[0]) * x, box[1] + (box[3] - box[1]) * y)

    def _initial_bounds(self):
        """top left corner of the untransformed shape (local coordinates)"""
        if self._initial_size is None:
            box = self._local_bounds() if not self._hit else bounds(self._hit)
            self._initial_size = (box[0], box[1]) if box is not None else self._center
        return self._initial_size

    def get_top_left_x(self) -> float:
        """x coordinate of the point which was the top left corner before the shape was transformed"""
        return self._world_matrix().apply(*self._initial_bounds())[0]

    def get_top_left_y(self) -> float:
        """y coordinate of the point which was the top left corner before the shape was transformed"""
        return self._world_matrix().apply(*self._initial_bounds())[1]

    def get_world(self):
        return self._world

    # ---------------- hit polygon, bounds ------------------------------------------------------------------

    def _hit_world_points(self):
        """hit polygon in world coordinates; None: there's none (the bounding box is used)"""
        if self._hit is None:
            return None
        points = self._hit_world
        if points is None:
            points = self._world_matrix().points(self._hit)
            self._hit_world = points
        return points

    def _hit_is_closed(self) -> bool:
        return True

    def _local_bounds(self):
        """bounds of what's drawn (local coordinates), None: nothing"""
        if not self._hit:
            return None
        return bounds(self._hit)

    def _world_bounds(self):
        box = self._bounds_world
        if box is None:
            points = self._hit_world_points()
            if points:
                box = bounds(points)
            else:
                local = self._local_bounds()
                if local is None:
                    return None
                box = bounds(self._world_matrix().points(
                    [(local[0], local[1]), (local[2], local[1]), (local[2], local[3]), (local[0], local[3])]))
            self._bounds_world = box
        return box

    def set_hit_polygon(self, points) -> "Shape":
        """Replaces the polygon used for collisions and mouse events: list of points [(x1, y1), (x2, y2), ...] (or
        [x1, y1, x2, y2, ...]) in world coordinates."""
        pairs = _to_pairs(points)
        self._hit = [self._world_matrix().apply_inverse(x, y) for x, y in pairs]
        self._hit_world = None
        self._bounds_world = None
        self._initial_size = None
        return self

    def contains_point(self, x: float, y: float) -> bool:
        """Does the shape contain the point (x, y) (world coordinates)?"""
        box = self._world_bounds()
        if box is None or x < box[0] or x > box[2] or y < box[1] or y > box[3]:
            return False
        points = self._hit_world_points()
        if points is None:
            return True
        return point_in_polygon(points, x, y)

    def is_outside_view(self) -> bool:
        """Is the shape completely outside the visible part of the world?"""
        box = self._world_bounds()
        if box is None:
            return True
        w = self._world
        return box[2] < w._left or box[0] > w._left + w._view_width or box[3] < w._top or box[1] > w._top + w._view_height

    # ---------------- visibility, order, tint --------------------------------------------------------------

    @staticmethod
    def set_default_visibility(is_visible: bool) -> None:
        """Visibility of shapes created afterwards."""
        rt.R.default_visible = bool(is_visible)

    def set_visible(self, is_visible: bool) -> "Shape":
        self._visible = bool(is_visible)
        self._changed()
        return self

    def is_visible(self) -> bool:
        return self._visible

    def set_static(self, is_static: bool) -> "Shape":
        """Static shapes don't move when the world is moved, rotated or scaled (e.g. score display)."""
        static = self._world._static
        if is_static:
            if self not in static:
                static.append(self)
        elif self in static:
            static.remove(self)
        return self

    def _siblings(self) -> list:
        return self._parent._children if self._parent is not None else self._world._children

    def bring_to_front(self) -> "Shape":
        """The shape is drawn in front of all other shapes (of its group)."""
        siblings = self._siblings()
        if self in siblings:
            siblings.remove(self)
            siblings.append(self)
            self._changed()
        return self

    def send_to_back(self) -> "Shape":
        """The shape is drawn behind all other shapes (of its group)."""
        siblings = self._siblings()
        if self in siblings:
            siblings.remove(self)
            siblings.insert(0, self)
            self._changed()
        return self

    def tint(self, color) -> "Shape":
        """Colors the shape: its colors are multiplied with the given color (None or 0xffffff: no tint)."""
        value = parse_color(color)[0]
        self._tint = None if value == 0xffffff else value
        self._cache.clear()
        self._changed()
        return self

    # ---------------- collisions ---------------------------------------------------------------------------

    def collides_with(self, other_shape: "Shape") -> bool:
        """Does this shape touch or overlap the other shape?"""
        if other_shape is None or other_shape is self or self._destroyed or other_shape._destroyed:
            return False
        if other_shape._delegates_collision() and not self._delegates_collision():
            return other_shape.collides_with(self)
        box1 = self._world_bounds()
        box2 = other_shape._world_bounds()
        if box1 is None or box2 is None or not bounds_overlap(box1, box2):
            return False
        points1 = self._hit_world_points()
        points2 = other_shape._hit_world_points()
        if points1 is None or points2 is None:
            return True
        return polygons_touch(points1, points2, self._hit_is_closed(), other_shape._hit_is_closed())

    def _delegates_collision(self) -> bool:
        """groups and turtles test collisions themselves"""
        return False

    def get_colliding_shapes(self, shapes) -> list:
        """The shapes of a group or list (any iterable) which collide with this shape."""
        if shapes is None:
            return []
        if isinstance(shapes, _group_class()):
            box = self._world_bounds()
            group_box = shapes._world_bounds()
            if box is None or group_box is None or not bounds_overlap(box, group_box):
                return []
            shapes = shapes._children
        return [shape for shape in list(shapes) if self.collides_with(shape)]

    def _is_inside(self, group) -> bool:
        parent = self._parent
        while parent is not None:
            if parent is group:
                return True
            parent = parent._parent
        return False

    def _first_colliding(self, shapes, accept):
        group_class = _group_class()
        for other in list(shapes):
            if other is self or other._destroyed:
                continue
            if isinstance(other, group_class):
                if self._is_descendant(other):
                    continue
                found = self._first_colliding(other._children, accept)
                if found is not None:
                    return found
                continue
            if other._is_descendant(self):
                continue
            if accept(other) and self.collides_with(other):
                return other
        return None

    def _is_descendant(self, group) -> bool:
        """is group self or an ancestor of self?"""
        return group is self or self._is_inside(group)

    def collides_with_any_shape(self) -> bool:
        """Does this shape collide with any other shape of the world?"""
        if self._destroyed:
            return False
        return self._first_colliding(self._world._children, lambda other: True) is not None

    def collides_with_fill_color(self, color) -> bool:
        """Does this shape collide with a shape of the given fill color?"""
        if self._destroyed:
            return False
        value = parse_color(color)[0]
        return self._first_colliding(self._world._children,
                                     lambda other: getattr(other, "_fill", None) == value) is not None

    def get_first_colliding_shape(self):
        """A shape of the world colliding with this shape, None if there's none."""
        if self._destroyed:
            return None
        return self._first_colliding(self._world._children, lambda other: True)

    def get_first_colliding_sprite(self, image_index: int = -1):
        """A sprite (with the given image index, -1: any) colliding with this shape, None if there's none."""
        if self._destroyed:
            return None
        from ._sprite import Sprite
        return self._first_colliding(self._world._children, lambda other: isinstance(other, Sprite) and (
            image_index == -1 or other._index == image_index))

    def direction_relative_to(self, other_shape: "Shape") -> Direction:
        """On which side of the other shape is this shape? Takes the last movement into account."""
        _check_shape(other_shape)
        b1 = self._world_bounds() or (0, 0, 0, 0)
        b2 = other_shape._world_bounds() or (0, 0, 0, 0)
        dx1 = b2[0] - b1[2]     # positive if left
        dx2 = b1[0] - b2[2]     # positive if right
        dy1 = b2[1] - b1[3]     # positive if top
        dy2 = b1[1] - b2[3]     # positive if bottom
        pairs = []
        mx, my = self._last_move
        if mx > 0:
            pairs.append((dx1, Direction.left))
        elif mx < 0:
            pairs.append((dx2, Direction.right))
        if my > 0:
            pairs.append((dy1, Direction.top))
        elif my < 0:
            pairs.append((dy2, Direction.bottom))
        if not pairs:
            pairs = [(dx1, Direction.left), (dx2, Direction.right), (dy1, Direction.top), (dy2, Direction.bottom)]
        best = pairs[0]
        for pair in pairs[1:]:
            if pair[0] > best[0]:
                best = pair
        return best[1]

    def move_back_from(self, other_shape: "Shape", keep_colliding: bool = False) -> "Shape":
        """Moves the shape back along its last movement until it doesn't collide with the other shape anymore
        (keep_colliding: until it just touches it)."""
        _check_shape(other_shape)
        dx, dy = self._last_move
        length = math.hypot(dx, dy)
        if length < 0.001 or not self.collides_with(other_shape):
            return self
        parameter_max = 0.0
        self._translate(-dx, -dy, False)
        current = -1.0
        while self.collides_with(other_shape):
            parameter_max = current
            new = current * 2
            self._translate(dx * (new - current), dy * (new - current), False)
            current = new
            if (current + 1) * length < -100:
                self._translate(dx * (-1 - current), dy * (-1 - current), False)
                self._changed()
                return self
        parameter_min = current
        colliding = False
        while (parameter_max - parameter_min) * length > 1:
            middle = (parameter_max + parameter_min) / 2
            self._translate(dx * (middle - current), dy * (middle - current), False)
            current = middle
            colliding = self.collides_with(other_shape)
            if colliding:
                parameter_max = middle
            else:
                parameter_min = middle
        if keep_colliding and not colliding:
            self._translate(dx * (parameter_max - current), dy * (parameter_max - current), False)
        elif colliding and not keep_colliding:
            self._translate(dx * (parameter_min - current), dy * (parameter_min - current), False)
        self._last_move = (dx, dy)
        self._changed()
        return self

    # ---------------- mouse --------------------------------------------------------------------------------

    def on_mouse_down(self, x: float, y: float, button: int) -> None:
        """Is called when a mouse button is pressed over the shape (button 0: left, 1: middle, 2: right)."""

    def on_mouse_up(self, x: float, y: float, button: int) -> None:
        """Is called when a mouse button is released over the shape."""

    def on_mouse_enter(self, x: float, y: float) -> None:
        """Is called when the mouse enters the shape."""

    def on_mouse_leave(self, x: float, y: float) -> None:
        """Is called when the mouse leaves the shape."""

    def on_mouse_move(self, x: float, y: float) -> None:
        """Is called when the mouse moves over the shape."""

    def react_to_mouse_events_when_invisible(self, react: bool) -> None:
        self._mouse_when_invisible = bool(react)

    def start_tracking_every_mouse_movement(self) -> None:
        """on_mouse_move (and on_mouse_down/up) are called for every movement, also outside the shape."""
        self._track_mouse = True

    def stop_tracking_every_mouse_movement(self) -> None:
        self._track_mouse = False

    def _mouse_event(self, kind: str, x: float, y: float, button: int) -> None:
        if not self._mouse_when_invisible and not self._visible:
            return
        methods = self._mouse_methods
        if kind == "mousedown" or kind == "mouseup":
            if kind in methods and (self._track_mouse or self.contains_point(x, y)):
                (self.on_mouse_down if kind == "mousedown" else self.on_mouse_up)(x, y, button)
        elif kind == "mouseenter":
            if kind in methods and not self._mouse_inside and self.contains_point(x, y):
                self._mouse_inside = True
                self.on_mouse_enter(x, y)
        elif kind == "mouseleave":
            if kind in methods and self._mouse_inside:
                self._mouse_inside = False
                self.on_mouse_leave(x, y)
        elif kind == "mousemove":
            move = "mousemove" in methods
            enter = "mouseenter" in methods
            leave = "mouseleave" in methods
            if move or (enter and not self._mouse_inside) or (leave and self._mouse_inside):
                inside = self.contains_point(x, y)
                if move and (self._track_mouse or inside):
                    self.on_mouse_move(x, y)
                if inside and enter and not self._mouse_inside:
                    self._mouse_inside = True
                    self.on_mouse_enter(x, y)
                if not inside and leave and self._mouse_inside:
                    self._mouse_inside = False
                    self.on_mouse_leave(x, y)

    # ---------------- life cycle ---------------------------------------------------------------------------

    def destroy(self) -> None:
        """Removes the shape from the world (and from its group)."""
        if self._destroyed:
            return
        siblings = self._siblings()
        if self in siblings:
            siblings.remove(self)
        if self in self._world._static:
            self._world._static.remove(self)
        self._parent = None
        super().destroy()
        self._changed()

    def copy(self) -> "Shape":
        """A copy of the shape (at the same position, not in a group)."""
        if self._destroyed:
            raise RuntimeError("A destroyed shape can't be copied.")
        cls = type(self)
        new = cls.__new__(cls)
        for name in _all_slots(cls):
            try:
                value = getattr(self, name)
            except AttributeError:
                continue
            setattr(new, name, _copy_value(value))
        if hasattr(self, "__dict__"):
            new.__dict__.update(self.__dict__)
        new._parent = None
        new._local = self._world_matrix().copy()
        new._invalidate()
        new._registered = False
        new._mouse_inside = False
        new._cache = {}
        new._world._children.append(new)
        if self in self._world._static:
            self._world._static.append(new)
        new._after_copy(self)
        new._finish_construction()
        return new

    def _after_copy(self, original: "Shape") -> None:
        """subclasses copy what can't be copied by assignment"""

    # ---------------- drawing ------------------------------------------------------------------------------

    def _render(self, canvas, stage: Matrix) -> None:
        if not self._visible or not self._constructed or self._destroyed:
            return
        m = stage.product(self._world_matrix())
        local = self._local_bounds()
        if local is None:
            return
        box = bounds(m.points([(local[0], local[1]), (local[2], local[1]), (local[2], local[3]), (local[0], local[3])]))
        if not canvas.visible(box):
            return
        if not self._cached_drawing or (box[2] - box[0]) * (box[3] - box[1]) > canvas.width * canvas.height:
            self._draw(canvas, m)
            return
        # vector shapes are drawn into an image, which is reused as long as only the position changes
        key, anchor_x, anchor_y = self._drawing_key(m)
        ax, ay = m.apply(anchor_x, anchor_y)
        entry = self._cache.get("drawing")
        if entry is None or entry[0] != key:
            left, top = math.floor(box[0]) - 2, math.floor(box[1]) - 2
            width, height = math.ceil(box[2]) + 3 - left, math.ceil(box[3]) + 3 - top
            # antialiased edges are blended with the edge color (and become transparent)
            image = accelerate(supersampled(width, height, self._edge_color(),
                                            lambda c, k: self._draw(c, m.copy().translate(-left, -top).scale(k, k))))
            entry = (key, image, left - ax, top - ay)
            self._cache["drawing"] = entry
        canvas.surface.blit(entry[1], (round(ax + entry[2]), round(ay + entry[3])))

    # shapes whose drawing is cached (see _render)
    _cached_drawing = False

    def _drawing_key(self, m: Matrix) -> tuple:
        """-> (key, anchor x, anchor y): the cached drawing is valid as long as the key stays the same; it's drawn
        relative to the anchor (local coordinates)"""
        return (round(m.a, 6), round(m.b, 6), round(m.c, 6), round(m.d, 6)), 0.0, 0.0

    def _edge_color(self) -> int:
        return 0

    def _draw(self, canvas, m: Matrix) -> None:
        """draws the shape (m: local coordinates -> pixels)"""

    def _describe(self) -> str:
        return f"center=({self.get_center_x():g}, {self.get_center_y():g})"

    def __repr__(self) -> str:
        name = type(self).__name__
        if self._destroyed:
            return f"<destroyed {name}>"
        try:
            return f"{name}({self._describe()})"
        except Exception:
            return f"<{name}>"


class FilledShape(Shape):
    """A shape with fill color and border."""

    __slots__ = ("_fill", "_fill_alpha", "_border", "_border_alpha", "_border_width")

    def __init__(self):
        super().__init__()
        R = rt.R
        self._fill, self._fill_alpha = R.default_fill
        self._border, self._border_alpha = R.default_border
        self._border_width = R.default_border_width

    def get_fill_color(self):
        """the fill color as Color (None: not filled)"""
        return None if self._fill is None else Color._from_int(self._fill, self._fill_alpha)

    def get_fill_color_as_int(self) -> int:
        return self._fill or 0

    def set_fill_color(self, color, alpha: float = None) -> "FilledShape":
        """Sets the fill color (None: not filled), e.g. "red", 0xff0000, "#ff0000", Color(255, 0, 0), (255, 0, 0);
        alpha: opacity from 0.0 (transparent) to 1.0 (opaque)."""
        value, color_alpha = parse_color(color)
        self._fill = value
        if alpha is not None:
            self._fill_alpha = _alpha(alpha)
        elif color_alpha is not None:
            self._fill_alpha = color_alpha
        self._style_changed()
        return self

    def get_border_color(self):
        return None if self._border is None else Color._from_int(self._border, self._border_alpha)

    def get_border_color_as_int(self) -> int:
        return self._border or 0

    def set_border_color(self, color, alpha: float = None) -> "FilledShape":
        """Sets the border color (None: no border)."""
        value, color_alpha = parse_color(color)
        self._border = value
        if alpha is not None:
            self._border_alpha = _alpha(alpha)
        elif color_alpha is not None:
            self._border_alpha = color_alpha
        self._style_changed()
        return self

    def set_border_width(self, width: float) -> "FilledShape":
        self._border_width = float(width)
        self._style_changed()
        return self

    def get_border_width(self) -> float:
        return self._border_width

    def set_alpha(self, alpha: float) -> "FilledShape":
        """Opacity of fill and border: 0.0 (transparent) to 1.0 (opaque)."""
        self._fill_alpha = self._border_alpha = _alpha(alpha)
        self._style_changed()
        return self

    def get_alpha(self) -> float:
        return self._fill_alpha

    def _style_changed(self) -> None:
        self._cache.clear()
        self._bounds_world = None
        self._changed()

    _cached_drawing = True

    def _edge_color(self) -> int:
        color = self._border if self._border is not None else self._fill
        return multiply(color if color is not None else 0, self._tint)

    @staticmethod
    def set_default_fill_color(color, alpha: float = None) -> None:
        """Fill color of shapes created afterwards."""
        value, color_alpha = parse_color(color)
        rt.R.default_fill = (value, _alpha(alpha) if alpha is not None else (color_alpha if color_alpha is not None else 1.0))

    @staticmethod
    def set_default_border(width: float, color, alpha: float = None) -> None:
        """Border of shapes created afterwards."""
        value, color_alpha = parse_color(color)
        rt.R.default_border_width = float(width)
        rt.R.default_border = (value, _alpha(alpha) if alpha is not None else (color_alpha if color_alpha is not None else 1.0))

    def _local_bounds(self):
        box = super()._local_bounds()
        if box is None or self._border is None:
            return box
        # the border may be thicker than the scaled shape: half of it in local units
        extra = self._border_width / 2 + 1
        return box[0] - extra, box[1] - extra, box[2] + extra, box[3] + extra

    def _paint(self, canvas, m: Matrix, outline: list, closed: bool = True, filled: bool = True) -> None:
        """fills and strokes the outline (local coordinates)"""
        if len(outline) < 2:
            return
        points = m.points(outline)
        if filled and closed and self._fill is not None:
            canvas.fill_polygon(points, multiply(self._fill, self._tint), self._fill_alpha)
        if self._border is not None and self._border_width > 0:
            canvas.stroke(points, closed, self._border_width * m.uniform_scale(), multiply(self._border, self._tint),
                          self._border_alpha)

    def _border_contains_point(self, x: float, y: float, color: int) -> bool:
        """for Turtle.collides_with_border_color"""
        if self._border is None or (color is not None and self._border != color):
            return False
        points = self._hit_world_points()
        if not points:
            return False
        from ._geometry import polyline_contains_point
        return polyline_contains_point(points, x, y, self._border_width / 2 * self._world_matrix().uniform_scale(),
                                       self._hit_is_closed())


def _alpha(alpha) -> float:
    alpha = float(alpha)
    if not 0.0 <= alpha <= 1.0:
        raise ValueError(f"alpha has to be between 0.0 and 1.0, not {alpha}.")
    return alpha


def _check_shape(shape) -> None:
    if shape is None:
        raise ValueError("The shape is None.")
    if not isinstance(shape, Shape):
        raise TypeError(f"{shape!r} isn't a shape.")
    if shape._destroyed:
        raise RuntimeError("The shape has already been destroyed.")


def _to_pairs(points) -> list:
    """[(x1, y1), (x2, y2), ...] or [x1, y1, x2, y2, ...] -> list of (x, y)"""
    values = list(points)
    if values and isinstance(values[0], (int, float)) and not isinstance(values[0], bool):
        if len(values) % 2 != 0:
            raise ValueError("An even number of coordinates is needed: x1, y1, x2, y2, ...")
        return [(float(values[i]), float(values[i + 1])) for i in range(0, len(values), 2)]
    pairs = []
    for point in values:
        x, y = point
        pairs.append((float(x), float(y)))
    return pairs


_group = None


def _group_class():
    global _group
    if _group is None:
        from ._group import Group
        _group = Group
    return _group


