"""Geometry of graphics2d: affine matrices and polygon tests.

Matrix has the semantics of PIXI.Matrix, which the java graphics library of the Online-IDE uses:
x' = a*x + c*y + tx, y' = b*x + d*y + ty. translate, scale and rotate are applied after the transformation the
matrix describes already, append(m) applies m before it, prepend(m) after it.
"""
import math

EPSILON = 1e-9


class Matrix:
    __slots__ = ("a", "b", "c", "d", "tx", "ty")

    def __init__(self, a: float = 1.0, b: float = 0.0, c: float = 0.0, d: float = 1.0, tx: float = 0.0,
                 ty: float = 0.0):
        self.a = a
        self.b = b
        self.c = c
        self.d = d
        self.tx = tx
        self.ty = ty

    def copy(self) -> "Matrix":
        return Matrix(self.a, self.b, self.c, self.d, self.tx, self.ty)

    def set(self, m: "Matrix") -> "Matrix":
        self.a, self.b, self.c, self.d, self.tx, self.ty = m.a, m.b, m.c, m.d, m.tx, m.ty
        return self

    def identity(self) -> "Matrix":
        self.a, self.b, self.c, self.d, self.tx, self.ty = 1.0, 0.0, 0.0, 1.0, 0.0, 0.0
        return self

    def apply(self, x: float, y: float) -> tuple:
        return self.a * x + self.c * y + self.tx, self.b * x + self.d * y + self.ty

    def apply_inverse(self, x: float, y: float) -> tuple:
        a, b, c, d, tx, ty = self.a, self.b, self.c, self.d, self.tx, self.ty
        det = a * d - b * c
        if abs(det) < 1e-300:
            return 0.0, 0.0
        x -= tx
        y -= ty
        return (d * x - c * y) / det, (a * y - b * x) / det

    def points(self, points) -> list:
        a, b, c, d, tx, ty = self.a, self.b, self.c, self.d, self.tx, self.ty
        return [(a * x + c * y + tx, b * x + d * y + ty) for x, y in points]

    def translate(self, dx: float, dy: float) -> "Matrix":
        self.tx += dx
        self.ty += dy
        return self

    def scale(self, sx: float, sy: float) -> "Matrix":
        self.a *= sx
        self.c *= sx
        self.tx *= sx
        self.b *= sy
        self.d *= sy
        self.ty *= sy
        return self

    def rotate(self, angle: float) -> "Matrix":
        cos, sin = math.cos(angle), math.sin(angle)
        a, b, c, d, tx, ty = self.a, self.b, self.c, self.d, self.tx, self.ty
        self.a, self.b = a * cos - b * sin, a * sin + b * cos
        self.c, self.d = c * cos - d * sin, c * sin + d * cos
        self.tx, self.ty = tx * cos - ty * sin, tx * sin + ty * cos
        return self

    def append(self, m: "Matrix") -> "Matrix":
        """self = self * m: m is applied first."""
        a, b, c, d = self.a, self.b, self.c, self.d
        self.tx = m.tx * a + m.ty * c + self.tx
        self.ty = m.tx * b + m.ty * d + self.ty
        self.a, self.b = m.a * a + m.b * c, m.a * b + m.b * d
        self.c, self.d = m.c * a + m.d * c, m.c * b + m.d * d
        return self

    def prepend(self, m: "Matrix") -> "Matrix":
        """self = m * self: m is applied afterwards."""
        a, b, c, d, tx, ty = self.a, self.b, self.c, self.d, self.tx, self.ty
        self.a, self.b = a * m.a + b * m.c, a * m.b + b * m.d
        self.c, self.d = c * m.a + d * m.c, c * m.b + d * m.d
        self.tx, self.ty = tx * m.a + ty * m.c + m.tx, tx * m.b + ty * m.d + m.ty
        return self

    def invert(self) -> "Matrix":
        a, b, c, d, tx, ty = self.a, self.b, self.c, self.d, self.tx, self.ty
        n = a * d - b * c
        if abs(n) < 1e-300:
            return self.identity()
        self.a, self.b, self.c, self.d = d / n, -b / n, -c / n, a / n
        self.tx = (c * ty - d * tx) / n
        self.ty = -(a * ty - b * tx) / n
        return self

    def product(self, m: "Matrix") -> "Matrix":
        """New matrix self * m (m is applied first)."""
        return self.copy().append(m)

    def scale_x(self) -> float:
        return math.hypot(self.a, self.b)

    def scale_y(self) -> float:
        return math.hypot(self.c, self.d)

    def uniform_scale(self) -> float:
        """factor by which lengths change (average of both axes)"""
        return math.sqrt(abs(self.a * self.d - self.b * self.c))

    def is_similarity(self) -> bool:
        """rotation, uniform scaling, mirroring and translation only (circles stay circles)"""
        a, b, c, d = self.a, self.b, self.c, self.d
        tolerance = 1e-6 * (abs(a) + abs(b) + abs(c) + abs(d))
        return (abs(a - d) <= tolerance and abs(b + c) <= tolerance) or (abs(a + d) <= tolerance and abs(b - c) <= tolerance)

    def key(self) -> tuple:
        """the linear part, rounded (cache key for transformed images)"""
        return round(self.a, 5), round(self.b, 5), round(self.c, 5), round(self.d, 5)

    def __repr__(self) -> str:
        return f"Matrix({self.a:g}, {self.b:g}, {self.c:g}, {self.d:g}, {self.tx:g}, {self.ty:g})"


# --------------------------- polygons -------------------------------------------------------------------------

def bounds(points) -> tuple:
    """(left, top, right, bottom) of a non-empty list of points"""
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    return min(xs), min(ys), max(xs), max(ys)


def bounds_overlap(b1, b2) -> bool:
    return not (b1[0] > b2[2] or b2[0] > b1[2] or b1[1] > b2[3] or b2[1] > b1[3])


def point_in_polygon(points, x: float, y: float) -> bool:
    inside = False
    n = len(points)
    if n < 3:
        return False
    jx, jy = points[-1]
    for ix, iy in points:
        if (iy > y) != (jy > y) and x < (jx - ix) * (y - iy) / (jy - iy) + ix:
            inside = not inside
        jx, jy = ix, iy
    return inside


def segments_intersect(p0, p1, p2, p3) -> bool:
    a1 = p1[0] - p0[0]
    a2 = p1[1] - p0[1]
    b1 = p2[0] - p3[0]
    b2 = p2[1] - p3[1]
    det = a1 * b2 - a2 * b1
    if det * det < 1e-6:
        return False    # (nearly) parallel
    c1 = p2[0] - p0[0]
    c2 = p2[1] - p0[1]
    s = (c1 * b2 - c2 * b1) / det
    t = (a1 * c2 - a2 * c1) / det
    return 0 <= s <= 1 and 0 <= t <= 1


def distance_to_segment(a, b, x: float, y: float) -> float:
    dx = b[0] - a[0]
    dy = b[1] - a[1]
    q = dx * dx + dy * dy
    if q < 1e-300:
        return math.hypot(x - a[0], y - a[1])
    t = ((x - a[0]) * dx + (y - a[1]) * dy) / q
    if t < 0:
        return math.hypot(x - a[0], y - a[1])
    if t > 1:
        return math.hypot(x - b[0], y - b[1])
    return math.hypot(x - (a[0] + t * dx), y - (a[1] + t * dy))


def polyline_contains_point(points, x: float, y: float, tolerance: float, closed: bool = False) -> bool:
    n = len(points)
    if n == 1:
        return math.hypot(x - points[0][0], y - points[0][1]) <= tolerance
    end = n if closed else n - 1
    for i in range(end):
        if distance_to_segment(points[i], points[(i + 1) % n], x, y) <= tolerance:
            return True
    return False


def polygons_touch(points1, points2, closed1: bool = True, closed2: bool = True) -> bool:
    """Exact test: does polygon/polyline 1 touch or overlap polygon/polyline 2?"""
    n1, n2 = len(points1), len(points2)
    if n1 == 0 or n2 == 0:
        return False
    if closed1 and point_in_polygon(points1, points2[0][0], points2[0][1]):
        return True
    if closed2 and point_in_polygon(points2, points1[0][0], points1[0][1]):
        return True
    end1 = n1 if closed1 else n1 - 1
    end2 = n2 if closed2 else n2 - 1
    for i in range(end1):
        p1a = points1[i]
        p1b = points1[(i + 1) % n1]
        x0, x1 = (p1a[0], p1b[0]) if p1a[0] < p1b[0] else (p1b[0], p1a[0])
        y0, y1 = (p1a[1], p1b[1]) if p1a[1] < p1b[1] else (p1b[1], p1a[1])
        for j in range(end2):
            p2a = points2[j]
            p2b = points2[(j + 1) % n2]
            # quick rejection by bounding boxes of the segments
            if (p2a[0] < x0 and p2b[0] < x0) or (p2a[0] > x1 and p2b[0] > x1) or \
                    (p2a[1] < y0 and p2b[1] < y0) or (p2a[1] > y1 and p2b[1] > y1):
                continue
            if segments_intersect(p1a, p1b, p2a, p2b):
                return True
    return False


def convex_hull(points) -> list:
    """Andrew's monotone chain, counterclockwise (in y-up coordinates)"""
    pts = sorted(set((float(x), float(y)) for x, y in points))
    if len(pts) <= 2:
        return pts

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower = []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    upper = []
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    return lower[:-1] + upper[:-1]


def simplify_polygon(points: list, max_points: int) -> list:
    """Removes the vertices which contribute least to the area until at most max_points are left."""
    points = list(points)
    while len(points) > max_points:
        n = len(points)
        best, best_area = 0, None
        for i in range(n):
            ax, ay = points[i - 1]
            bx, by = points[i]
            cx, cy = points[(i + 1) % n]
            area = abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay))
            if best_area is None or area < best_area:
                best, best_area = i, area
        del points[best]
    return points


def clip_polygon(points: list, left: float, top: float, right: float, bottom: float) -> list:
    """Sutherland-Hodgman: the part of a polygon inside a rectangle"""

    def clip(pts, inside, intersect):
        result = []
        n = len(pts)
        for i in range(n):
            current = pts[i]
            previous = pts[i - 1]
            if inside(current):
                if not inside(previous):
                    result.append(intersect(previous, current))
                result.append(current)
            elif inside(previous):
                result.append(intersect(previous, current))
        return result

    def at_x(x):
        def intersect(p, q):
            t = (x - p[0]) / (q[0] - p[0])
            return x, p[1] + t * (q[1] - p[1])
        return intersect

    def at_y(y):
        def intersect(p, q):
            t = (y - p[1]) / (q[1] - p[1])
            return p[0] + t * (q[0] - p[0]), y
        return intersect

    pts = points
    for inside, intersect in ((lambda p: p[0] >= left, at_x(left)), (lambda p: p[0] <= right, at_x(right)),
                              (lambda p: p[1] >= top, at_y(top)), (lambda p: p[1] <= bottom, at_y(bottom))):
        if not pts:
            break
        pts = clip(pts, inside, intersect)
    return pts


def clip_segment(p, q, left: float, top: float, right: float, bottom: float):
    """Liang-Barsky: the part of segment p-q inside a rectangle or None"""
    x0, y0 = p
    dx, dy = q[0] - x0, q[1] - y0
    t0, t1 = 0.0, 1.0
    for pk, qk in ((-dx, x0 - left), (dx, right - x0), (-dy, y0 - top), (dy, bottom - y0)):
        if abs(pk) < 1e-300:
            if qk < 0:
                return None
            continue
        r = qk / pk
        if pk < 0:
            if r > t1:
                return None
            if r > t0:
                t0 = r
        else:
            if r < t0:
                return None
            if r < t1:
                t1 = r
    return (x0 + t0 * dx, y0 + t0 * dy), (x0 + t1 * dx, y0 + t1 * dy)


def arc_points(cx: float, cy: float, rx: float, ry: float, start: float, end: float, segments: int) -> list:
    """Points on an elliptic arc from angle start to end (radians, mathematical orientation: y axis upwards,
    i.e. positive angles turn counterclockwise on the screen)."""
    points = []
    step = (end - start) / segments
    for i in range(segments + 1):
        angle = start + step * i
        points.append((cx + rx * math.cos(angle), cy - ry * math.sin(angle)))
    return points
