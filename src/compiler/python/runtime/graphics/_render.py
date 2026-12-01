"""Drawing with pygame: the primitives graphics2d's shapes are made of.

All coordinates are pixels of the target surface. Shapes transform their geometry (in local coordinates) with
their matrix (world matrix and world/stage transformation) and draw the transformed points, so every affine
transformation (rotation, scaling, mirroring, shearing) is possible. Edges are antialiased (pygame.gfxdraw),
transparency is achieved by drawing on a separate layer which is blended onto the target.
"""
import math

import pygame
import pygame.gfxdraw as gfx

from ._geometry import bounds, clip_polygon

# coordinates are clipped to the surface extended by PAD pixels (gfxdraw only takes 16 bit coordinates)
PAD = 16
MITER_LIMIT = 4.0
JOINT_OVERLAP = 0.8


def curve_segments(radius: float, angle: float = 2 * math.pi) -> int:
    """number of segments for an arc of the given radius (pixels on the screen) and angle (radians)"""
    n = math.ceil(abs(angle) * max(radius, 1.0) / 4)
    minimum = max(2, math.ceil(12 * min(abs(angle), 2 * math.pi) / (2 * math.pi)))
    return max(minimum, min(360, n))


def ellipse_points(cx: float, cy: float, rx: float, ry: float, segments: int) -> list:
    step = 2 * math.pi / segments
    return [(cx + rx * math.cos(i * step), cy + ry * math.sin(i * step)) for i in range(segments)]


def rounded_rect_points(left: float, top: float, width: float, height: float, radius: float,
                        segments_per_corner: int = 8) -> list:
    radius = max(0.0, min(radius, abs(width) / 2, abs(height) / 2))
    if radius <= 0:
        return [(left, top), (left + width, top), (left + width, top + height), (left, top + height)]
    points = []
    corners = ((left + width - radius, top + radius, -math.pi / 2), (left + width - radius, top + height - radius, 0.0),
               (left + radius, top + height - radius, math.pi / 2), (left + radius, top + radius, math.pi))
    step = math.pi / 2 / segments_per_corner
    for cx, cy, start in corners:
        for i in range(segments_per_corner + 1):
            angle = start + i * step
            points.append((cx + radius * math.cos(angle), cy + radius * math.sin(angle)))
    return points


def _dedupe(points: list, closed: bool) -> list:
    result = []
    for p in points:
        if not result or abs(p[0] - result[-1][0]) > 1e-9 or abs(p[1] - result[-1][1]) > 1e-9:
            result.append(p)
    if closed and len(result) > 1 and abs(result[0][0] - result[-1][0]) < 1e-9 and abs(result[0][1] - result[-1][1]) < 1e-9:
        result.pop()
    return result


def stroke_polygons(points: list, closed: bool, half_width: float) -> list:
    """The outline of a stroke as convex polygons: one quad per segment (miter joins, bevel if a miter would be
    too long, butt caps)."""
    pts = _dedupe(points, closed)
    n = len(pts)
    if n < 2:
        return []
    segment_count = n if closed else n - 1
    normals = []
    for i in range(segment_count):
        x0, y0 = pts[i]
        x1, y1 = pts[(i + 1) % n]
        length = math.hypot(x1 - x0, y1 - y0)
        normals.append((-(y1 - y0) / length, (x1 - x0) / length))
    hw = half_width
    starts = [None] * segment_count       # (left, right) offset points at the start of each segment
    ends = [None] * segment_count
    extra = []                            # bevel triangles
    for v in range(n):
        incoming = v - 1 if v > 0 else (segment_count - 1 if closed else None)
        outgoing = v if v < segment_count else None
        x, y = pts[v]
        if incoming is None or outgoing is None:
            nx, ny = normals[outgoing if outgoing is not None else incoming]
            offsets = ((x + nx * hw, y + ny * hw), (x - nx * hw, y - ny * hw))
            if outgoing is not None:
                starts[outgoing] = offsets
            if incoming is not None:
                ends[incoming] = offsets
            continue
        n1x, n1y = normals[incoming]
        n2x, n2y = normals[outgoing]
        mx, my = n1x + n2x, n1y + n2y
        m_length = math.hypot(mx, my)
        cos_half = m_length / 2      # cos of half the angle between the normals
        if m_length > 1e-6 and 1 / cos_half <= MITER_LIMIT:
            scale = hw / (cos_half * m_length)
            offsets = ((x + mx * scale, y + my * scale), (x - mx * scale, y - my * scale))
            ends[incoming] = offsets
            starts[outgoing] = offsets
        else:
            ends[incoming] = ((x + n1x * hw, y + n1y * hw), (x - n1x * hw, y - n1y * hw))
            starts[outgoing] = ((x + n2x * hw, y + n2y * hw), (x - n2x * hw, y - n2y * hw))
            extra.append([(x, y), ends[incoming][0], starts[outgoing][0]])
            extra.append([(x, y), ends[incoming][1], starts[outgoing][1]])
    polygons = []
    for i in range(segment_count):
        (sl, sr), (el, er) = starts[i], ends[i]
        # at joints the quads overlap a little: adjacent polygons don't cover the pixels on their common edge
        # completely, the background would shine through
        nx, ny = normals[i]
        dx, dy = ny * JOINT_OVERLAP, -nx * JOINT_OVERLAP     # direction of the segment
        if closed or i > 0:
            sl, sr = (sl[0] - dx, sl[1] - dy), (sr[0] - dx, sr[1] - dy)
        if closed or i < segment_count - 1:
            el, er = (el[0] + dx, el[1] + dy), (er[0] + dx, er[1] + dy)
        polygons.append([sl, el, er, sr])
    return polygons + extra


def accelerate(surface: pygame.Surface) -> pygame.Surface:
    """For images which don't change anymore: SDL's run length encoding skips transparent pixels when blitting
    (up to 40 times faster in WebAssembly)."""
    surface.set_alpha(255, pygame.RLEACCEL)
    return surface


def _rgb(color: int) -> tuple:
    return (color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff


def supersampled(width: int, height: int, background: int, draw, factor: int = None) -> pygame.Surface:
    """An image (width x height, transparent) with antialiased content: draw(canvas, factor) draws onto a canvas
    with factor-fold resolution (coordinates multiplied by factor), which is scaled down smoothly.

    pygame.gfxdraw's antialiasing destroys the alpha channel of surfaces with transparency, so it's only used on
    the (opaque) display. background: color of the transparent pixels (antialiased edges are blended with it)."""
    if factor is None:
        # powers of two: pygame.transform.smoothscale keeps opaque pixels opaque only with them
        factor = 4 if width * height <= 20000 else 2
    big = pygame.Surface((max(1, width * factor), max(1, height * factor)), pygame.SRCALPHA)
    big.fill(_rgb(background) + (0,))
    draw(Canvas(big, factor), factor)
    return pygame.transform.smoothscale(big, (max(1, width), max(1, height)))


class Canvas:
    """Target of drawing: a pygame surface.

    supersampling > 1: the surface has supersampling-fold resolution and gets scaled down afterwards (see
    supersampled), so primitives are drawn without antialiasing."""

    def __init__(self, surface: pygame.Surface, supersampling: int = 1):
        self.surface = surface
        self.k = supersampling
        self.plain = supersampling > 1 or bool(surface.get_flags() & pygame.SRCALPHA)
        self.width, self.height = surface.get_size()
        pad = PAD * supersampling
        self.clip = (-pad, -pad, self.width + pad, self.height + pad)

    def visible(self, box) -> bool:
        return not (box[2] < 0 or box[0] > self.width or box[3] < 0 or box[1] > self.height)

    def _needs_clipping(self, box) -> bool:
        clip = self.clip
        return box[0] < clip[0] or box[1] < clip[1] or box[2] > clip[2] or box[3] > clip[3]

    # ---------------- transparency -----------------------------------------------------------------------

    def _draw(self, box, color: int, alpha: float, draw) -> None:
        """draw(surface, dx, dy, k, plain) draws opaque (coordinates: (x + dx) * k); with alpha < 1 it draws onto a
        layer which is blended onto the target."""
        if alpha >= 0.999:
            draw(self.surface, 0, 0, 1, self.plain)
            return
        margin = 2 * self.k
        x0 = max(int(math.floor(box[0])) - margin, 0)
        y0 = max(int(math.floor(box[1])) - margin, 0)
        x1 = min(int(math.ceil(box[2])) + margin + 1, self.width)
        y1 = min(int(math.ceil(box[3])) + margin + 1, self.height)
        if x1 <= x0 or y1 <= y0:
            return
        if self.plain:
            layer = pygame.Surface((x1 - x0, y1 - y0), pygame.SRCALPHA)
            layer.fill(_rgb(color) + (0,))
            draw(layer, -x0, -y0, 1, True)
        else:
            layer = supersampled(x1 - x0, y1 - y0, color,
                                 lambda canvas, k: draw(canvas.surface, -x0, -y0, k, True), 2)
        layer.set_alpha(round(alpha * 255))
        self.surface.blit(layer, (x0, y0))

    # ---------------- polygons ---------------------------------------------------------------------------

    @staticmethod
    def _polygon(surface, points, color, dx, dy, k, plain) -> None:
        if plain:
            pygame.draw.polygon(surface, color, [((x + dx) * k, (y + dy) * k) for x, y in points])
        else:
            pts = [(round(x + dx), round(y + dy)) for x, y in points]
            gfx.filled_polygon(surface, pts, color)
            gfx.aapolygon(surface, pts, color)

    def fill_polygon(self, points: list, color: int, alpha: float = 1.0) -> None:
        self.fill_polygons([points], color, alpha)

    def fill_polygons(self, polygons: list, color: int, alpha: float = 1.0) -> None:
        """several polygons with one color (drawn on one layer if transparent)"""
        polygons = [p for p in polygons if len(p) >= 3]
        if alpha <= 0 or not polygons:
            return
        box = bounds([p for polygon in polygons for p in polygon])
        if not self.visible(box):
            return
        if self._needs_clipping(box):
            polygons = [clipped for clipped in (clip_polygon(p, *self.clip) for p in polygons) if len(clipped) >= 3]
            if not polygons:
                return
            box = bounds([p for polygon in polygons for p in polygon])
        rgb = _rgb(color)

        def draw(surface, dx, dy, k, plain):
            for polygon in polygons:
                self._polygon(surface, polygon, rgb, dx, dy, k, plain)

        self._draw(box, color, alpha, draw)

    def stroke(self, points: list, closed: bool, width: float, color: int, alpha: float = 1.0) -> None:
        """a line along the points (width in pixels of the surface, centered on the line)"""
        if alpha <= 0 or width <= 0 or len(points) < 2:
            return
        pixel = self.k     # width of a pixel of the final image
        if width < 1.5 * pixel and not self.plain and alpha >= 0.999:
            # thin line on the display: antialiased lines
            self._thin_lines(points, closed, color, min(1.0, width))
            return
        if width < pixel:
            alpha *= width / pixel
            width = pixel
        self.fill_polygons(stroke_polygons(points, closed, width / 2), color, alpha)

    def _thin_lines(self, points: list, closed: bool, color: int, alpha: float) -> None:
        box = bounds(points)
        if not self.visible(box):
            return
        rgb = _rgb(color)
        if self._needs_clipping(box):
            # draw the visible parts of the segments
            from ._geometry import clip_segment
            segments = []
            n = len(points)
            for i in range(n if closed else n - 1):
                s = clip_segment(points[i], points[(i + 1) % n], *self.clip)
                if s is not None:
                    segments.append(s)
            for p, q in segments:
                pygame.draw.aaline(self.surface, rgb, p, q)
            return
        pygame.draw.aalines(self.surface, rgb, closed, points)
    # ---------------- images -----------------------------------------------------------------------------

    def image(self, image: pygame.Surface, m, smooth: bool, alpha: float = 1.0, cache: dict = None) -> None:
        """Draws image, transformed by matrix m (image pixel -> target pixel).
        cache: dict of the shape for the transformed image (it's reused while the transformation stays the
        same)."""
        if alpha <= 0:
            return
        w, h = image.get_size()
        if w == 0 or h == 0:
            return
        a, b, c, d, tx, ty = m.a, m.b, m.c, m.d, m.tx, m.ty
        corners = [(tx, ty), (a * w + tx, b * w + ty), (c * h + tx, d * h + ty), (a * w + c * h + tx, b * w + d * h + ty)]
        box = bounds(corners)
        if not self.visible(box):
            return
        if abs(b) < 1e-9 and abs(c) < 1e-9:
            self._axis_aligned_image(image, a, d, tx, ty, box, smooth, alpha, cache)
            return
        # general case: scaling (with mirroring), then rotation (shearing is ignored)
        key = (id(image), m.key(), smooth)
        transformed = cache.get("image") if cache is not None and cache.get("key") == key else None
        if transformed is None:
            sx = math.hypot(a, b)
            angle = math.degrees(math.atan2(b, a))
            sy = (a * d - b * c) / sx
            width = max(1, round(w * sx))
            height = max(1, round(h * abs(sy)))
            if width * height > 4 * (self.width + 2 * PAD) * (self.height + 2 * PAD) + 4000000:
                return  # absurdly large: not drawn
            scaled = (pygame.transform.smoothscale if smooth else pygame.transform.scale)(image, (width, height))
            if sy < 0:
                scaled = pygame.transform.flip(scaled, False, True)
            if smooth:
                transformed = pygame.transform.rotozoom(scaled, -angle, 1.0)
            else:
                transformed = pygame.transform.rotate(scaled, -angle)
            accelerate(transformed)
            if cache is not None:
                cache["key"] = key
                cache["image"] = transformed
        center = (a * w / 2 + c * h / 2 + tx, b * w / 2 + d * h / 2 + ty)
        rect = transformed.get_rect(center=(round(center[0]), round(center[1])))
        self._blit(transformed, rect.topleft, alpha)

    def _axis_aligned_image(self, image, sx, sy, tx, ty, box, smooth, alpha, cache) -> None:
        w, h = image.get_size()
        left, top = box[0], box[1]
        width, height = box[2] - box[0], box[3] - box[1]
        if abs(sx - 1) < 1e-9 and abs(sy - 1) < 1e-9:
            self._blit(image, (round(tx), round(ty)), alpha)
            return
        # only the visible part is scaled
        crop = None
        if width * height > 2 * self.width * self.height:
            vx0, vy0 = max(left, -PAD), max(top, -PAD)
            vx1, vy1 = min(box[2], self.width + PAD), min(box[3], self.height + PAD)
            if vx1 <= vx0 or vy1 <= vy0:
                return
            # image pixels which are visible (inverse mapping, also when mirrored)
            ix = sorted(((vx0 - tx) / sx, (vx1 - tx) / sx))
            iy = sorted(((vy0 - ty) / sy, (vy1 - ty) / sy))
            x0, x1 = max(0, int(math.floor(ix[0]))), min(w, int(math.ceil(ix[1])))
            y0, y1 = max(0, int(math.floor(iy[0]))), min(h, int(math.ceil(iy[1])))
            if x1 <= x0 or y1 <= y0:
                return
            crop = (x0, y0, x1 - x0, y1 - y0)
        key = (id(image), round(sx, 6), round(sy, 6), smooth, crop)
        scaled = cache.get("image") if cache is not None and cache.get("key") == key else None
        source = image if crop is None else image.subsurface(pygame.Rect(crop))
        sw, sh = source.get_size()
        if scaled is None:
            target_width = max(1, round(sw * abs(sx)))
            target_height = max(1, round(sh * abs(sy)))
            scaled = (pygame.transform.smoothscale if smooth else pygame.transform.scale)(source, (target_width, target_height))
            if sx < 0 or sy < 0:
                scaled = pygame.transform.flip(scaled, sx < 0, sy < 0)
            accelerate(scaled)
            if cache is not None:
                cache["key"] = key
                cache["image"] = scaled
        ox = (crop[0] if crop else 0)
        oy = (crop[1] if crop else 0)
        # position of the (cropped) image's corner which is leftmost/topmost on the screen
        x_a, x_b = tx + ox * sx, tx + (ox + sw) * sx
        y_a, y_b = ty + oy * sy, ty + (oy + sh) * sy
        self._blit(scaled, (round(min(x_a, x_b)), round(min(y_a, y_b))), alpha)

    def _blit(self, image, position, alpha: float) -> None:
        if alpha >= 0.999:
            self.surface.blit(image, position)
            return
        flags = image.get_flags() & pygame.RLEACCEL
        previous = image.get_alpha()
        image.set_alpha(round(alpha * 255), flags)
        self.surface.blit(image, position)
        image.set_alpha(previous, flags)
