"""Turtle: draws lines while it moves."""
import math

import pygame

from ._color import multiply, parse_color
from ._geometry import (bounds, bounds_overlap, distance_to_segment, point_in_polygon,
                        polygons_touch, polyline_contains_point)
from ._render import curve_segments, ellipse_points, supersampled
from ._shape import FilledShape

_X, _Y, _COLOR, _ALPHA, _WIDTH = range(5)


class Turtle(FilledShape):
    """A turtle at (x, y) which draws a line when it moves forward (pen color: border color, width: border width).
    Its heading is 0 (to the right) at the beginning; turn(angle) turns it counterclockwise."""

    __slots__ = ("_elements", "_heading", "_pen_down", "_filled", "_show_turtle", "_turtle_size", "_new_run",
                 "_last_sign", "_sum", "_epoch", "_version", "_layer", "_active_path", "_filled_paths", "_dots")

    _cached_drawing = False     # has a layer of its own (see _draw_path)

    def __init__(self, x: float = 100, y: float = 200, show_turtle: bool = True):
        super().__init__()
        x, y = float(x), float(y)
        self._elements = [[x, y, 0, 1.0, 1.0]]     # x, y, color of the line to this point (None: no line), alpha, width
        self._border = 0xffffff
        self._border_alpha = 1.0
        self._border_width = 2.0
        self._heading = 0.0                         # degrees, clockwise on the screen (y axis downwards)
        self._pen_down = True
        self._filled = False
        self._show_turtle = bool(show_turtle)
        self._turtle_size = 40.0
        self._new_run = True
        self._last_sign = -2
        self._sum = [x, y]
        self._epoch = 0
        self._version = 0
        self._layer = None
        self._active_path = None
        self._filled_paths = []
        self._dots = []
        self._center = (x, y)
        self._hit = [(x, y)]
        self._geometry_changed()

    def _point_added(self, x: float, y: float, color, replace_last: bool) -> None:
        elements = self._elements
        if replace_last:
            last = elements[-1]
            self._sum[0] += x - last[_X]
            self._sum[1] += y - last[_Y]
            last[_X], last[_Y] = x, y
            self._hit[-1] = (x, y)
        else:
            elements.append([x, y, color, self._border_alpha, self._border_width])
            self._sum[0] += x
            self._sum[1] += y
            self._hit.append((x, y))
        n = len(elements)
        self._center = (self._sum[0] / n, self._sum[1] / n)
        if self._active_path is not None:
            self._active_path.append((x, y))
        self._version += 1
        self._geometry_changed()

    def forward(self, length: float) -> "Turtle":
        """Moves length forward (drawing a line if the pen is down)."""
        length = float(length)
        sign = (length > 0) - (length < 0)
        if sign != self._last_sign:
            self._new_run = True
        self._last_sign = sign
        last = self._elements[-1]
        color = self._border if self._pen_down else None
        radians = math.radians(self._heading)
        x, y = last[_X] + length * math.cos(radians), last[_Y] + length * math.sin(radians)
        # collinear movements with the same pen are merged
        merge = (not self._new_run and len(self._elements) > 1 and last[_COLOR] == color
                 and last[_ALPHA] == self._border_alpha and last[_WIDTH] == self._border_width)
        self._point_added(x, y, color, merge)
        self._new_run = False
        return self

    def back(self, length: float) -> "Turtle":
        """Moves length backward without turning, like forward(-length)."""
        return self.forward(-float(length))

    def turn(self, angle_in_deg: float) -> "Turtle":
        """Turns the turtle counterclockwise."""
        self._heading = (self._heading - float(angle_in_deg)) % 360
        self._new_run = True
        self._changed()
        return self

    def left(self, angle_in_deg: float) -> "Turtle":
        """Turns the turtle counterclockwise."""
        return self.turn(angle_in_deg)

    def right(self, angle_in_deg: float) -> "Turtle":
        """Turns the turtle clockwise."""
        return self.turn(-float(angle_in_deg))

    def set_angle(self, angle: float) -> "Turtle":
        """Sets the heading of the turtle (degrees, 0: right, 90: up)."""
        self._heading = -float(angle) % 360
        self._new_run = True
        self._changed()
        return self

    def get_turtle_angle(self) -> float:
        """heading of the turtle (degrees, counterclockwise, 0: right)"""
        return (-self._heading) % 360 + self._angle

    def pen_up(self) -> None:
        """forward doesn't draw anymore."""
        self._pen_down = False

    def pen_down(self) -> None:
        """forward draws again."""
        self._pen_down = True

    def close_and_fill(self, close_and_fill: bool) -> None:
        """Closes the path and fills it with the fill color."""
        self._filled = bool(close_and_fill)
        self._epoch += 1
        self._geometry_changed()

    def show_turtle(self, show: bool) -> None:
        self._show_turtle = bool(show)
        self._changed()

    def clear(self) -> None:
        """Clears the drawing; the turtle stays where it is."""
        last = self._elements[-1]
        x, y = last[_X], last[_Y]
        self._elements = [[x, y, 0, 1.0, 1.0]]
        self._sum = [x, y]
        self._hit = [(x, y)]
        self._center = (x, y)
        self._active_path = None
        self._filled_paths = []
        self._dots = []
        self._new_run = True
        self._epoch += 1
        self._geometry_changed()

    def move_to(self, x: float, y: float) -> "Turtle":
        """Moves the turtle to (x, y), drawing according to the pen state."""
        lx, ly = self._world_matrix().apply_inverse(float(x), float(y))
        self._point_added(lx, ly, self._border if self._pen_down else None, False)
        self._new_run = True
        return self

    def set_pos(self, x: float, y: float) -> "Turtle":
        """Moves the turtle to (x, y) without drawing."""
        lx, ly = self._world_matrix().apply_inverse(float(x), float(y))
        self._point_added(lx, ly, None, False)
        self._new_run = True
        return self

    def dot(self, diameter: float) -> "Turtle":
        """Draws a filled circle in the pen color at the turtle's position."""
        diameter = float(diameter)
        if diameter > 0 and self._border is not None:
            last = self._elements[-1]
            self._dots.append((last[_X], last[_Y], diameter, self._border, self._border_alpha))
            self._version += 1
            self._geometry_changed()
        return self

    def start_path(self) -> "Turtle":
        """Starts recording a path which can be filled with fill_path()."""
        last = self._elements[-1]
        self._active_path = [(last[_X], last[_Y])]
        return self

    def fill_path(self) -> "Turtle":
        """Closes and fills the path started with start_path()."""
        if self._active_path is not None:
            if len(self._active_path) >= 2:
                self._filled_paths.append({
                    "points": self._active_path,
                    "fill": self._fill,
                    "fill_alpha": self._fill_alpha,
                    "border": self._border,
                    "border_alpha": self._border_alpha,
                    "border_width": self._border_width,
                })
                self._version += 1
                self._geometry_changed()
            self._active_path = None
        return self

    def get_x(self) -> float:
        """x coordinate of the turtle"""
        last = self._elements[-1]
        return self._world_matrix().apply(last[_X], last[_Y])[0]

    def get_y(self) -> float:
        last = self._elements[-1]
        return self._world_matrix().apply(last[_X], last[_Y])[1]

    def get_last_segment_length(self) -> float:
        if len(self._elements) < 2:
            return 0.0
        a, b = self._elements[-2], self._elements[-1]
        return math.hypot(b[_X] - a[_X], b[_Y] - a[_Y]) * self._world_matrix().uniform_scale()

    # ---------------- collisions ---------------------------------------------------------------------------

    def _hit_is_closed(self) -> bool:
        return self._filled

    def _delegates_collision(self) -> bool:
        return True

    def contains_point(self, x: float, y: float) -> bool:
        points = self._hit_world_points()
        if self._filled and point_in_polygon(points, x, y):
            return True
        lx, ly = self._world_matrix().apply_inverse(x, y)
        scale = self._world_matrix().uniform_scale()
        for part in self._filled_paths:
            if part["fill"] is not None and point_in_polygon(part["points"], lx, ly):
                return True
            if part["border"] is not None and distance_to_segment(
                    part["points"][-1], part["points"][0], lx, ly) <= part["border_width"] / 2:
                return True
        for dx, dy, diameter, color, _ in self._dots:
            radius = diameter / 2
            if color is not None and (lx - dx) ** 2 + (ly - dy) ** 2 <= radius * radius:
                return True
        if self._filled:
            return point_in_polygon(points, x, y)
        tolerance = max(self._border_width / 2 * scale, 0.5)
        return polyline_contains_point(points, x, y, tolerance)

    def collides_with(self, other_shape) -> bool:
        """Does the turtle's path touch the other shape?"""
        if other_shape is None or other_shape is self or self._destroyed or other_shape._destroyed:
            return False
        from ._group import Group
        if isinstance(other_shape, Group):
            return other_shape.collides_with(self)
        box1, box2 = self._world_bounds(), other_shape._world_bounds()
        if box1 is None or box2 is None or not bounds_overlap(box1, box2):
            return False
        if isinstance(other_shape, Turtle):
            other_geometries = other_shape._collision_geometries()
        else:
            points2 = other_shape._hit_world_points()
            if points2 is None:
                return True
            other_geometries = [(points2, other_shape._hit_is_closed())]
        return any(polygons_touch(points1, points2, closed1, closed2)
                   for points1, closed1 in self._collision_geometries()
                   for points2, closed2 in other_geometries)

    def _collision_geometries(self) -> list:
        m = self._world_matrix()
        geometries = [(self._hit_world_points(), self._filled)]
        for part in self._filled_paths:
            points = m.points(part["points"])
            if part["fill"] is not None:
                geometries.append((points, True))
            if part["border"] is not None:
                geometries.append(([points[-1], points[0]], False))
        for x, y, diameter, color, _ in self._dots:
            if color is not None and diameter > 0:
                radius = diameter / 2
                geometries.append((m.points(ellipse_points(x, y, radius, radius, 24)), True))
        return geometries

    def collides_with_border_color(self, color) -> bool:
        """Does the turtle's position touch a border (or turtle line) of the given color?"""
        value = parse_color(color, allow_none=False)[0]
        x, y = self.get_x(), self.get_y()
        return _border_at(self._world._children, self, x, y, value)

    def _border_contains_point(self, x: float, y: float, color, exclude_last: bool = False) -> bool:
        elements = self._elements[:-1] if exclude_last else self._elements
        if len(elements) < 2:
            return False
        m = self._world_matrix()
        scale = m.uniform_scale()
        previous = m.apply(elements[0][_X], elements[0][_Y])
        for element in elements[1:]:
            point = m.apply(element[_X], element[_Y])
            if element[_COLOR] is not None and (color is None or element[_COLOR] == color):
                if distance_to_segment(previous, point, x, y) <= element[_WIDTH] / 2 * scale:
                    return True
            previous = point
        return False

    # ---------------- drawing ------------------------------------------------------------------------------

    def _local_bounds(self):
        points = list(self._hit)
        widths = [self._border_width]
        for part in self._filled_paths:
            points.extend(part["points"])
            widths.append(part["border_width"])
        for x, y, diameter, _, _ in self._dots:
            radius = diameter / 2
            points.extend(((x - radius, y - radius), (x + radius, y + radius)))
        box = bounds(points)
        extra = max(widths + [e[_WIDTH] for e in self._elements]) / 2 + 1
        if self._show_turtle:
            extra = max(extra, self._turtle_size / 2 + 3)
        return box[0] - extra, box[1] - extra, box[2] + extra, box[3] + extra

    def _after_copy(self, original: "Turtle") -> None:
        self._elements = [list(element) for element in original._elements]
        self._sum = list(original._sum)
        self._hit = [tuple(p) for p in original._hit]
        self._active_path = None if original._active_path is None else list(original._active_path)
        self._filled_paths = [
            {
                **part,
                "points": list(part["points"]),
            }
            for part in original._filled_paths
        ]
        self._dots = list(original._dots)
        self._layer = None

    def _runs(self, start: int = 1) -> list:
        """parts of the path drawn with the same pen: [(color, alpha, width, [indices])]"""
        runs = []
        elements = self._elements
        current = None
        for i in range(max(1, start), len(elements)):
            element = elements[i]
            if element[_COLOR] is None:
                current = None
                continue
            style = (element[_COLOR], element[_ALPHA], element[_WIDTH])
            if current is None or current[0] != style:
                current = (style, [i - 1, i])
                runs.append(current)
            else:
                current[1].append(i)
        return runs

    def _draw(self, canvas, m) -> None:
        scale = m.uniform_scale()
        self._draw_filled_paths(canvas, m)
        if self._filled:
            points = m.points(self._hit)
            if self._fill is not None and len(points) >= 3:
                canvas.fill_polygon(points, multiply(self._fill, self._tint), self._fill_alpha)
            if self._border is not None:
                canvas.stroke(points, True, self._border_width * scale, multiply(self._border, self._tint),
                              self._border_alpha)
        else:
            self._draw_path(canvas, m, scale)
        self._draw_path_details(canvas, m, scale)
        if self._show_turtle:
            self._draw_turtle(canvas, m, scale)

    def _draw_filled_paths(self, canvas, m) -> None:
        tint = self._tint
        for part in self._filled_paths:
            points = m.points(part["points"])
            if part["fill"] is not None and len(points) >= 3:
                canvas.fill_polygon(points, multiply(part["fill"], tint), part["fill_alpha"])

    def _draw_path_details(self, canvas, m, scale: float) -> None:
        tint = self._tint
        for part in self._filled_paths:
            points = m.points(part["points"])
            if part["border"] is not None and len(points) >= 2:
                canvas.stroke((points[-1], points[0]), False, part["border_width"] * scale,
                              multiply(part["border"], tint), part["border_alpha"])
        for x, y, diameter, color, alpha in self._dots:
            if color is None or diameter <= 0:
                continue
            radius = diameter / 2
            segments = curve_segments(radius * scale)
            points = m.points(ellipse_points(x, y, radius, radius, segments))
            canvas.fill_polygon(points, multiply(color, tint), alpha)

    def _draw_path(self, canvas, m, scale: float) -> None:
        """The path is drawn incrementally on a layer as long as the transformation stays the same (turtle
        graphics often consist of thousands of lines)."""
        n = len(self._elements)
        if n < 2:
            return
        key = (m.a, m.b, m.c, m.d, m.tx, m.ty, canvas.surface.get_size(), self._tint, self._epoch)
        layer = self._layer
        transparent = any(element[_ALPHA] < 1 for element in self._elements)
        if layer is None or layer["key"] != key or layer["drawn"] > n or (transparent and layer["version"] != self._version):
            surface = pygame.Surface((canvas.width, canvas.height), pygame.SRCALPHA)
            color = self._border if self._border is not None else 0xffffff
            surface.fill(((color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff, 0))
            layer = {"key": key, "surface": surface, "drawn": 1, "version": -1, "box": None}
            self._layer = layer
        if layer["version"] != self._version:
            # the last segment may have been extended (merged movements): it's drawn again, starting one segment
            # earlier so that the corner is drawn as well
            start = max(1, layer["drawn"] - 2)
            points = [None] * (start - 1) + m.points(self._hit[start - 1:])
            runs = [(style, [points[i] for i in indices]) for style, indices in self._runs(start)]
            if runs:
                b = bounds([p for _, run in runs for p in run])
                extra = max(width for (_, _, width), _ in runs) * scale / 2 + 2
                x0, y0 = max(0, math.floor(b[0] - extra)), max(0, math.floor(b[1] - extra))
                x1, y1 = min(canvas.width, math.ceil(b[2] + extra)), min(canvas.height, math.ceil(b[3] + extra))
                if x1 > x0 and y1 > y0:
                    def draw(c, k):
                        for (color, alpha, width), run in runs:
                            c.stroke([((x - x0) * k, (y - y0) * k) for x, y in run], False, width * scale * k,
                                     multiply(color, self._tint), alpha)

                    # new lines are drawn antialiased (supersampling) and blended onto the layer
                    first = runs[0][0][0]
                    layer["surface"].blit(supersampled(x1 - x0, y1 - y0, multiply(first, self._tint), draw), (x0, y0))
                    box = layer["box"]
                    b = (x0, y0, x1, y1)
                    layer["box"] = b if box is None else (min(box[0], x0), min(box[1], y0), max(box[2], x1),
                                                          max(box[3], y1))
            layer["drawn"] = n
            layer["version"] = self._version
        box = layer["box"]
        if box is not None:
            # only the part with lines is blended onto the target
            left, top = max(0, math.floor(box[0])), max(0, math.floor(box[1]))
            right, bottom = min(canvas.width, math.ceil(box[2])), min(canvas.height, math.ceil(box[3]))
            if right > left and bottom > top:
                area = pygame.Rect(left, top, right - left, bottom - top)
                canvas.surface.blit(layer["surface"], area.topleft, area)

    def _draw_turtle(self, canvas, m, scale: float) -> None:
        last = self._elements[-1]
        x, y = last[_X], last[_Y]
        radians = math.radians(self._heading)
        vx, vy = math.cos(radians), math.sin(radians)
        px, py = -vy, vx
        forward, backward, side = self._turtle_size / 2, self._turtle_size / 4, self._turtle_size / 4
        triangle = [(x + vx * forward, y + vy * forward),
                    (x - vx * backward + px * side, y - vy * backward + py * side),
                    (x - vx * backward - px * side, y - vy * backward - py * side)]
        canvas.stroke(m.points(triangle), True, 3 * scale, 0xff0000, 1.0)

    def _describe(self) -> str:
        return f"x={self.get_x():g}, y={self.get_y():g}, angle={self.get_turtle_angle():g}"


def _border_at(shapes, turtle, x: float, y: float, color: int) -> bool:
    from ._group import Group
    for shape in list(shapes):
        if shape._destroyed:
            continue
        if isinstance(shape, Group):
            if _border_at(shape._children, turtle, x, y, color):
                return True
        elif shape is turtle:
            if turtle._border_contains_point(x, y, color, True):
                return True
        elif isinstance(shape, Turtle):
            if shape._border_contains_point(x, y, color):
                return True
        elif isinstance(shape, FilledShape):
            if shape._border_contains_point(x, y, color):
                return True
    return False
