"""Geometric shapes: Circle, Ellipse, Rectangle, RoundedRectangle, Polygon, Triangle, Line, Arc, Sector."""
import math

from ._geometry import (arc_points, bounds, distance_to_segment, point_in_polygon, polyline_contains_point)
from ._render import curve_segments, ellipse_points, rounded_rect_points, stroke_polygons
from ._shape import FilledShape, Shape, _to_pairs
from ._color import multiply

_HIT_SEGMENTS = 24


def _number(value, name: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise TypeError(f"{name} has to be a number, not {value!r}.")
    return float(value)


def _local_scale(shape) -> float:
    """scale of the local transformation (to convert world lengths into local lengths)"""
    return shape._local.scale_x() or 1.0


def _normalize_angle(angle: float) -> float:
    angle %= 2 * math.pi
    return angle + 2 * math.pi if angle < 0 else angle


def _angle_inside(angle: float, start: float, end: float) -> bool:
    """is angle (radians) inside the arc from start to end (counterclockwise)?"""
    if abs(end - start) >= 2 * math.pi - 1e-12:
        return True
    a = _normalize_angle(angle - start)
    return a <= _normalize_angle(end - start) or abs(end - start) < 1e-12


class Circle(FilledShape):
    """Circle with center (mx, my) and radius r."""

    __slots__ = ("_mx", "_my", "_radius")

    def __init__(self, mx: float = 50, my: float = 50, r: float = 50):
        super().__init__()
        self._mx = _number(mx, "mx")
        self._my = _number(my, "my")
        self._radius = _number(r, "r")
        self._center = (self._mx, self._my)
        self._update_hit()

    def _update_hit(self) -> None:
        self._hit = ellipse_points(self._mx, self._my, self._radius, self._radius, _HIT_SEGMENTS)
        self._geometry_changed()

    def set_radius(self, radius: float) -> None:
        self._radius = _number(radius, "radius") / _local_scale(self)
        self._update_hit()

    def get_radius(self) -> float:
        return self._radius * self._scale_factor

    def contains_point(self, x: float, y: float) -> bool:
        lx, ly = self._world_matrix().apply_inverse(x, y)
        dx, dy = lx - self._mx, ly - self._my
        return dx * dx + dy * dy <= self._radius * self._radius

    def collides_with(self, other_shape: Shape) -> bool:
        if isinstance(other_shape, Circle) and not self._destroyed and not other_shape._destroyed:
            m1, m2 = self._world_matrix(), other_shape._world_matrix()
            if m1.is_similarity() and m2.is_similarity():
                x1, y1 = m1.apply(self._mx, self._my)
                x2, y2 = m2.apply(other_shape._mx, other_shape._my)
                r = self._radius * m1.uniform_scale() + other_shape._radius * m2.uniform_scale()
                return (x1 - x2) ** 2 + (y1 - y2) ** 2 <= r * r
        return super().collides_with(other_shape)

    def _drawing_key(self, m) -> tuple:
        if m.is_similarity():
            # a circle looks the same in each rotation
            return ("circle", round(m.uniform_scale(), 6)), self._mx, self._my
        return super()._drawing_key(m)

    def _draw(self, canvas, m) -> None:
        n = curve_segments(self._radius * m.uniform_scale())
        cached = self._cache.get("outline")
        if cached is None or cached[0] != n:
            cached = (n, ellipse_points(self._mx, self._my, self._radius, self._radius, n))
            self._cache["outline"] = cached
        self._paint(canvas, m, cached[1])

    def _describe(self) -> str:
        return f"center=({self.get_center_x():g}, {self.get_center_y():g}), radius={self.get_radius():g}"


class Ellipse(FilledShape):
    """Ellipse with center (mx, my) and radii rx (horizontal) and ry (vertical)."""

    __slots__ = ("_mx", "_my", "_rx", "_ry")

    def __init__(self, mx: float = 200, my: float = 100, rx: float = 100, ry: float = 50):
        super().__init__()
        self._mx = _number(mx, "mx")
        self._my = _number(my, "my")
        self._rx = _number(rx, "rx")
        self._ry = _number(ry, "ry")
        self._center = (self._mx, self._my)
        self._update_hit()

    def _update_hit(self) -> None:
        self._hit = ellipse_points(self._mx, self._my, self._rx, self._ry, _HIT_SEGMENTS)
        self._geometry_changed()

    def set_radius_x(self, radius_x: float) -> None:
        self._rx = _number(radius_x, "radius_x") / _local_scale(self)
        self._update_hit()

    def set_radius_y(self, radius_y: float) -> None:
        self._ry = _number(radius_y, "radius_y") / (self._local.scale_y() or 1.0)
        self._update_hit()

    def get_radius_x(self) -> float:
        return self._rx * self._scale_factor

    def get_radius_y(self) -> float:
        return self._ry * self._scale_factor

    def contains_point(self, x: float, y: float) -> bool:
        if self._rx == 0 or self._ry == 0:
            return False
        lx, ly = self._world_matrix().apply_inverse(x, y)
        dx, dy = (lx - self._mx) / self._rx, (ly - self._my) / self._ry
        return dx * dx + dy * dy <= 1

    def _draw(self, canvas, m) -> None:
        n = curve_segments(max(self._rx, self._ry) * m.uniform_scale())
        cached = self._cache.get("outline")
        if cached is None or cached[0] != n:
            cached = (n, ellipse_points(self._mx, self._my, self._rx, self._ry, n))
            self._cache["outline"] = cached
        self._paint(canvas, m, cached[1])

    def _describe(self) -> str:
        return (f"center=({self.get_center_x():g}, {self.get_center_y():g}), radius_x={self.get_radius_x():g}, "
                f"radius_y={self.get_radius_y():g}")


class Rectangle(FilledShape):
    """Rectangle with top left corner (left, top), width and height."""

    __slots__ = ("_left", "_top", "_width", "_height")

    def __init__(self, left: float = 0, top: float = 0, width: float = 100, height: float = 100):
        super().__init__()
        self._left = _number(left, "left")
        self._top = _number(top, "top")
        self._width = _number(width, "width")
        self._height = _number(height, "height")
        self._update_hit()

    def _update_hit(self) -> None:
        l, t, w, h = self._left, self._top, self._width, self._height
        self._center = (l + w / 2, t + h / 2)
        self._hit = [(l, t), (l, t + h), (l + w, t + h), (l + w, t)]
        self._geometry_changed()

    def set_width(self, width: float) -> None:
        self._width = _number(width, "width") / _local_scale(self)
        self._update_hit()

    def set_height(self, height: float) -> None:
        self._height = _number(height, "height") / (self._local.scale_y() or 1.0)
        self._update_hit()

    def get_width(self) -> float:
        return self._width * self._scale_factor

    def get_height(self) -> float:
        return self._height * self._scale_factor

    def move_to(self, x: float, y: float) -> "Rectangle":
        """Moves the rectangle so that its (transformed) top left corner is at (x, y)."""
        cx, cy = self._local.apply(self._left, self._top)
        tx, ty = self._world_to_parent(x, y)
        return self.move(tx - cx, ty - cy)

    def _draw(self, canvas, m) -> None:
        self._paint(canvas, m, self._hit)

    def _describe(self) -> str:
        return (f"left={self.get_top_left_x():g}, top={self.get_top_left_y():g}, width={self.get_width():g}, "
                f"height={self.get_height():g}")


class RoundedRectangle(FilledShape):
    """Rectangle with rounded corners (radius)."""

    __slots__ = ("_left", "_top", "_width", "_height", "_radius")

    def __init__(self, left: float = 0, top: float = 0, width: float = 100, height: float = 100, radius: float = 10):
        super().__init__()
        self._left = _number(left, "left")
        self._top = _number(top, "top")
        self._width = _number(width, "width")
        self._height = _number(height, "height")
        self._radius = _number(radius, "radius")
        self._update_hit()

    def _update_hit(self) -> None:
        self._center = (self._left + self._width / 2, self._top + self._height / 2)
        self._hit = rounded_rect_points(self._left, self._top, self._width, self._height, self._radius, 4)
        self._geometry_changed()

    def set_width(self, width: float) -> None:
        self._width = _number(width, "width") / _local_scale(self)
        self._update_hit()

    def set_height(self, height: float) -> None:
        self._height = _number(height, "height") / (self._local.scale_y() or 1.0)
        self._update_hit()

    def get_width(self) -> float:
        return self._width * self._scale_factor

    def get_height(self) -> float:
        return self._height * self._scale_factor

    def get_radius(self) -> float:
        return self._radius * self._scale_factor

    def move_to(self, x: float, y: float) -> "RoundedRectangle":
        """Moves the rectangle so that its (transformed) top left corner is at (x, y)."""
        cx, cy = self._local.apply(self._left, self._top)
        tx, ty = self._world_to_parent(x, y)
        return self.move(tx - cx, ty - cy)

    def _draw(self, canvas, m) -> None:
        n = max(2, curve_segments(self._radius * m.uniform_scale(), math.pi / 2))
        cached = self._cache.get("outline")
        if cached is None or cached[0] != n:
            cached = (n, rounded_rect_points(self._left, self._top, self._width, self._height, self._radius, n))
            self._cache["outline"] = cached
        self._paint(canvas, m, cached[1])

    def _describe(self) -> str:
        return f"width={self.get_width():g}, height={self.get_height():g}, radius={self.get_radius():g}"


class Polygon(FilledShape):
    """Polygon (close_and_fill=True) or polyline (close_and_fill=False) through the given points:
    Polygon(True, x1, y1, x2, y2, ...), Polygon(True, [x1, y1, x2, y2, ...]), Polygon(True, [(x1, y1), (x2, y2), ...]).
    Polygon(shape): polygon around a shape (convex hull for groups)."""

    __slots__ = ("_close_and_fill", "_closed")

    def __init__(self, close_and_fill=None, *coordinates):
        super().__init__()
        if isinstance(close_and_fill, Shape):
            points, close_and_fill = _outline_of(close_and_fill), False
        else:
            if close_and_fill is None:
                close_and_fill = True
                if not coordinates:
                    coordinates = [(100 + 50 * math.cos(math.pi / 3 * i), 100 - 50 * math.sin(math.pi / 3 * i))
                                   for i in range(6)]
            points = _coordinates(coordinates)
        self._close_and_fill = bool(close_and_fill)
        self._closed = False
        if not self._close_and_fill:
            self._border = 0x0000ff
        self._hit = list(points)
        self._update_center()
        self._geometry_changed()

    def _update_center(self) -> None:
        if self._hit:
            self._center = (sum(p[0] for p in self._hit) / len(self._hit), sum(p[1] for p in self._hit) / len(self._hit))

    def _to_local(self, x: float, y: float) -> tuple:
        return self._world_matrix().apply_inverse(_number(x, "x"), _number(y, "y"))

    def _points_changed(self, was_empty: bool) -> None:
        if was_empty:
            self._update_center()
        self._geometry_changed()

    def add_point(self, x: float, y: float) -> None:
        """Adds a point (world coordinates) at the end."""
        was_empty = not self._hit
        self._hit.append(self._to_local(x, y))
        self._points_changed(was_empty)

    def add_points(self, points) -> None:
        """Adds points: [x1, y1, x2, y2, ...] or [(x1, y1), (x2, y2), ...]"""
        was_empty = not self._hit
        self._hit.extend(self._to_local(x, y) for x, y in _to_pairs(points))
        self._points_changed(was_empty)

    def set_points(self, points) -> None:
        """Replaces all points: [x1, y1, x2, y2, ...] or [(x1, y1), (x2, y2), ...]"""
        was_empty = not self._hit
        self._hit = [self._to_local(x, y) for x, y in _to_pairs(points)]
        self._points_changed(was_empty)

    def insert_point(self, x: float, y: float, index: int) -> None:
        """Inserts a point before the point with the given index."""
        was_empty = not self._hit
        index = max(0, min(int(index), len(self._hit)))
        self._hit.insert(index, self._to_local(x, y))
        self._points_changed(was_empty)

    def move_point_to(self, x: float, y: float, index: int) -> None:
        """Moves the point with the given index to (x, y)."""
        if not 0 <= index < len(self._hit):
            raise IndexError(f"There's no point with index {index}: the polygon has {len(self._hit)} points.")
        self._hit[index] = self._to_local(x, y)
        self._geometry_changed()

    def get_points(self) -> list:
        """The points in world coordinates: [(x1, y1), (x2, y2), ...]"""
        return list(self._hit_world_points())

    def open(self) -> None:
        """The outline isn't closed (no line from the last to the first point)."""
        self._closed = False
        self._geometry_changed()

    def close(self) -> None:
        """The outline is closed (line from the last to the first point)."""
        self._closed = True
        self._geometry_changed()

    def _hit_is_closed(self) -> bool:
        return self._close_and_fill or self._closed

    def contains_point(self, x: float, y: float) -> bool:
        points = self._hit_world_points()
        if not points:
            return False
        if self._close_and_fill:
            return super().contains_point(x, y)
        tolerance = max(self._border_width / 2 * self._world_matrix().uniform_scale(), 0.5)
        return polyline_contains_point(points, x, y, tolerance, self._closed)

    def _draw(self, canvas, m) -> None:
        closed = self._close_and_fill or self._closed
        points = m.points(self._hit)
        if len(points) < 2:
            return
        if self._close_and_fill and self._fill is not None:
            canvas.fill_polygon(points, multiply(self._fill, self._tint), self._fill_alpha)
        if self._border is not None and self._border_width > 0:
            canvas.stroke(points, closed, self._border_width * m.uniform_scale(), multiply(self._border, self._tint),
                          self._border_alpha)

    def _describe(self) -> str:
        return "points=[" + ", ".join(f"({x:g}, {y:g})" for x, y in self._hit_world_points()) + "]"


class Triangle(Polygon):
    """Triangle with the corners (x1, y1), (x2, y2), (x3, y3)."""

    __slots__ = ()

    def __init__(self, x1: float = 0, y1: float = 0, x2: float = 100, y2: float = 0, x3: float = 0, y3: float = 100):
        super().__init__(True, x1, y1, x2, y2, x3, y3)

    def set_points(self, *points) -> None:
        """set_points(x1, y1, x2, y2, x3, y3)"""
        if len(points) == 1:
            points = points[0]
        super().set_points(points)


class Line(FilledShape):
    """Line from (x1, y1) to (x2, y2). Its color is the border color (default: white, width 10)."""

    __slots__ = ()

    def __init__(self, x1: float = 0, y1: float = 0, x2: float = 100, y2: float = 100):
        super().__init__()
        self._hit = [(_number(x1, "x1"), _number(y1, "y1")), (_number(x2, "x2"), _number(y2, "y2"))]
        self._center = ((self._hit[0][0] + self._hit[1][0]) / 2, (self._hit[0][1] + self._hit[1][1]) / 2)
        self._border = 0xffffff
        self._border_alpha = 1.0
        self._border_width = 10.0
        self._geometry_changed()

    def set_points(self, x1: float, y1: float, x2: float, y2: float) -> None:
        """Moves the end points to (x1, y1) and (x2, y2) (world coordinates)."""
        m = self._world_matrix()
        self._hit = [m.apply_inverse(_number(x1, "x1"), _number(y1, "y1")),
                     m.apply_inverse(_number(x2, "x2"), _number(y2, "y2"))]
        self._geometry_changed()

    def _hit_is_closed(self) -> bool:
        return False

    def contains_point(self, x: float, y: float) -> bool:
        p, q = self._hit_world_points()
        tolerance = max(self._border_width / 2 * self._world_matrix().uniform_scale(), 0.5)
        return distance_to_segment(p, q, x, y) <= tolerance

    def _draw(self, canvas, m) -> None:
        if self._border is not None:
            canvas.stroke(m.points(self._hit), False, self._border_width * m.uniform_scale(),
                          multiply(self._border, self._tint), self._border_alpha)

    def _describe(self) -> str:
        (x1, y1), (x2, y2) = self._hit_world_points()
        return f"x1={x1:g}, y1={y1:g}, x2={x2:g}, y2={y2:g}"


class Arc(FilledShape):
    """Part of a ring around (mx, my) between inner_radius and outer_radius from start_angle to end_angle (degrees,
    counterclockwise, 0: to the right)."""

    __slots__ = ("_mx", "_my", "_inner", "_outer", "_start", "_end")

    def __init__(self, mx: float = 200, my: float = 200, inner_radius: float = 100, outer_radius: float = 200,
                 start_angle: float = 0, end_angle: float = 180):
        super().__init__()
        self._mx = _number(mx, "mx")
        self._my = _number(my, "my")
        self._inner = _number(inner_radius, "inner_radius")
        self._outer = _number(outer_radius, "outer_radius")
        self._start = math.radians(_number(start_angle, "start_angle"))
        self._end = math.radians(_number(end_angle, "end_angle"))
        self._center = (self._mx, self._my)
        self._update_hit()

    def _is_ring(self) -> bool:
        return abs(self._end - self._start) >= 2 * math.pi - 1e-9

    def _outline(self, segments: int) -> list:
        outer = arc_points(self._mx, self._my, self._outer, self._outer, self._start, self._end, segments)
        inner = arc_points(self._mx, self._my, self._inner, self._inner, self._end, self._start, segments)
        return outer + inner

    def _update_hit(self) -> None:
        self._hit = self._outline(_HIT_SEGMENTS // 2)
        self._geometry_changed()

    def set_inner_radius(self, inner_radius: float) -> None:
        self._inner = _number(inner_radius, "inner_radius") / _local_scale(self)
        self._update_hit()

    def set_outer_radius(self, outer_radius: float) -> None:
        self._outer = _number(outer_radius, "outer_radius") / _local_scale(self)
        self._update_hit()

    def set_start_angle(self, start_angle: float) -> None:
        self._start = math.radians(_number(start_angle, "start_angle"))
        self._update_hit()

    def set_end_angle(self, end_angle: float) -> None:
        self._end = math.radians(_number(end_angle, "end_angle"))
        self._update_hit()

    def get_inner_radius(self) -> float:
        return self._inner * self._scale_factor

    def get_outer_radius(self) -> float:
        return self._outer * self._scale_factor

    def get_start_angle(self) -> float:
        return math.degrees(self._start)

    def get_end_angle(self) -> float:
        return math.degrees(self._end)

    def contains_point(self, x: float, y: float) -> bool:
        lx, ly = self._world_matrix().apply_inverse(x, y)
        dx, dy = lx - self._mx, ly - self._my
        r2 = dx * dx + dy * dy
        if not self._inner * self._inner <= r2 <= self._outer * self._outer:
            return False
        return _angle_inside(math.atan2(-dy, dx), min(self._start, self._end), max(self._start, self._end))

    def _draw(self, canvas, m) -> None:
        scale = m.uniform_scale()
        angle = abs(self._end - self._start)
        n = curve_segments(self._outer * scale, min(angle, 2 * math.pi))
        fill = multiply(self._fill, self._tint) if self._fill is not None else None
        border = multiply(self._border, self._tint) if self._border is not None else None
        border_width = self._border_width * scale
        if self._is_ring():
            # full ring: drawn as thick line (a polygon can't have a hole)
            middle = (self._inner + self._outer) / 2
            ring = m.points(ellipse_points(self._mx, self._my, middle, middle, n))
            if fill is not None:
                canvas.fill_polygons(stroke_polygons(ring, True, (self._outer - self._inner) / 2 * scale), fill,
                                     self._fill_alpha)
            if border is not None and border_width > 0:
                for radius in (self._outer, self._inner):
                    circle = m.points(ellipse_points(self._mx, self._my, radius, radius, n))
                    canvas.stroke(circle, True, border_width, border, self._border_alpha)
            return
        cached = self._cache.get("outline")
        if cached is None or cached[0] != n:
            cached = (n, self._outline(n))
            self._cache["outline"] = cached
        self._paint(canvas, m, cached[1])

    def _describe(self) -> str:
        return (f"center=({self.get_center_x():g}, {self.get_center_y():g}), inner_radius={self.get_inner_radius():g}, "
                f"outer_radius={self.get_outer_radius():g}, start_angle={self.get_start_angle():g}, "
                f"end_angle={self.get_end_angle():g}")


class Sector(FilledShape):
    """Circular sector (piece of cake) around (mx, my) with radius from start_angle to end_angle (degrees,
    counterclockwise, 0: to the right)."""

    __slots__ = ("_mx", "_my", "_radius", "_start", "_end", "_draw_radii")

    def __init__(self, mx: float = 200, my: float = 200, radius: float = 200, start_angle: float = 0,
                 end_angle: float = 180):
        super().__init__()
        self._mx = _number(mx, "mx")
        self._my = _number(my, "my")
        self._radius = _number(radius, "radius")
        self._start = math.radians(_number(start_angle, "start_angle"))
        self._end = math.radians(_number(end_angle, "end_angle"))
        self._draw_radii = True
        self._center = (self._mx, self._my)
        self._update_hit()

    def _is_circle(self) -> bool:
        return abs(self._end - self._start) < 1e-8 or abs(self._end - self._start) >= 2 * math.pi - 1e-9

    def _arc(self, segments: int) -> list:
        if self._is_circle():
            return ellipse_points(self._mx, self._my, self._radius, self._radius, segments)
        return arc_points(self._mx, self._my, self._radius, self._radius, self._start, self._end, segments)

    def _update_hit(self) -> None:
        arc = self._arc(_HIT_SEGMENTS)
        self._hit = arc if self._is_circle() else [(self._mx, self._my)] + arc
        self._geometry_changed()

    def set_radius(self, radius: float) -> None:
        self._radius = _number(radius, "radius") / _local_scale(self)
        self._update_hit()

    def set_start_angle(self, start_angle: float) -> None:
        self._start = math.radians(_number(start_angle, "start_angle"))
        self._update_hit()

    def set_end_angle(self, end_angle: float) -> None:
        self._end = math.radians(_number(end_angle, "end_angle"))
        self._update_hit()

    def draw_radii(self, draw_radii: bool) -> None:
        """Draw the border along the two radii as well?"""
        self._draw_radii = bool(draw_radii)
        self._geometry_changed()

    def get_radius(self) -> float:
        return self._radius * self._scale_factor

    def get_start_angle(self) -> float:
        return math.degrees(self._start)

    def get_end_angle(self) -> float:
        return math.degrees(self._end)

    def contains_point(self, x: float, y: float) -> bool:
        lx, ly = self._world_matrix().apply_inverse(x, y)
        dx, dy = lx - self._mx, ly - self._my
        if dx * dx + dy * dy > self._radius * self._radius:
            return False
        if self._is_circle():
            return True
        return _angle_inside(math.atan2(-dy, dx), min(self._start, self._end), max(self._start, self._end))

    def _draw(self, canvas, m) -> None:
        angle = 2 * math.pi if self._is_circle() else min(abs(self._end - self._start), 2 * math.pi)
        n = curve_segments(self._radius * m.uniform_scale(), angle)
        cached = self._cache.get("outline")
        if cached is None or cached[0] != n:
            cached = (n, self._arc(n))
            self._cache["outline"] = cached
        arc = cached[1]
        if self._is_circle():
            self._paint(canvas, m, arc)
            return
        center = [(self._mx, self._my)]
        if self._fill is not None:
            outline = center + arc if self._draw_radii else arc
            canvas.fill_polygon(m.points(outline), multiply(self._fill, self._tint), self._fill_alpha)
        if self._border is not None and self._border_width > 0:
            width = self._border_width * m.uniform_scale()
            border = multiply(self._border, self._tint)
            if self._draw_radii:
                canvas.stroke(m.points(center + arc), True, width, border, self._border_alpha)
            else:
                canvas.stroke(m.points(arc), False, width, border, self._border_alpha)

    def _describe(self) -> str:
        return (f"center=({self.get_center_x():g}, {self.get_center_y():g}), radius={self.get_radius():g}, "
                f"start_angle={self.get_start_angle():g}, end_angle={self.get_end_angle():g}")


def _coordinates(values) -> list:
    """Polygon(True, x1, y1, x2, y2, ...), Polygon(True, [x1, y1, ...]), Polygon(True, [(x1, y1), ...]),
    Polygon(True, (x1, y1), (x2, y2), ...)"""
    values = list(values)
    if len(values) == 1 and not isinstance(values[0], (int, float)):
        values = list(values[0])
    if not values:
        return []
    return _to_pairs(values)


def _outline_of(shape: Shape) -> list:
    """Polygon(shape): the hit polygon of the shape (convex hull of the members of a group), closed"""
    from ._group import Group
    from ._geometry import convex_hull
    if isinstance(shape, Group):
        points = convex_hull(_all_points(shape))
    else:
        points = list(shape._hit_world_points() or [])
    if points:
        points.append(points[0])
    return points


def _all_points(shape) -> list:
    from ._group import Group
    if isinstance(shape, Group):
        return [p for child in shape._children for p in _all_points(child)]
    return list(shape._hit_world_points() or [])
