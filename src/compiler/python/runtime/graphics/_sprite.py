"""Images: Sprite (images of the sprite libraries or pygame surfaces), TileImage, Bitmap (pixel graphics)."""
import io
import math

import ide_pygame_ctl
import pygame

from . import _runtime as rt
from ._color import Color, RepeatType, ScaleMode, parse_color
from ._geometry import Matrix, bounds, convex_hull, simplify_polygon
from ._render import accelerate, supersampled
from ._shape import Shape


class Position:
    """A position (x, y) with int coordinates (see Bitmap.screen_coordinates_to_bitmap_coordinates)."""

    __slots__ = ("x", "y")

    def __init__(self, x: int, y: int):
        self.x = x
        self.y = y

    def __iter__(self):
        return iter((self.x, self.y))

    def __eq__(self, other) -> bool:
        return isinstance(other, Position) and self.x == other.x and self.y == other.y

    def __hash__(self) -> int:
        return hash((self.x, self.y))

    def __str__(self) -> str:
        return f"({self.x}, {self.y})"

    def __repr__(self) -> str:
        return f"Position({self.x}, {self.y})"


def _hit_polygon(image: pygame.Surface) -> list:
    """convex hull of the visible pixels (at most 16 corners), local coordinates of the image"""
    w, h = image.get_size()
    rect = [(0.0, 0.0), (float(w), 0.0), (float(w), float(h)), (0.0, float(h))]
    if w == 0 or h == 0 or not image.get_flags() & pygame.SRCALPHA:
        return rect
    mask = pygame.mask.from_surface(image, 127)
    count = mask.count()
    if count == 0 or count == w * h:
        return rect
    sw, sh = min(w, 32), min(h, 32)
    small = mask.scale((sw, sh)) if (sw, sh) != (w, h) else mask
    fx, fy = w / sw, h / sh
    points = []
    for y in range(sh):
        xs = [x for x in range(sw) if small.get_at((x, y))]
        if xs:
            left, right = xs[0] * fx, (xs[-1] + 1) * fx
            points += [(left, y * fy), (left, (y + 1) * fy), (right, y * fy), (right, (y + 1) * fy)]
    hull = convex_hull(points)
    if len(hull) < 3:
        return rect
    return simplify_polygon(hull, 16)


def library_image(library, index: int) -> tuple:
    """(surface, hit polygon) of an image of the sprite libraries"""
    import spritelibrary
    key = (str(library), int(index))
    entry = rt.R.image_cache.get(key)
    if entry is None:
        image = spritelibrary.load(library, index)
        if pygame.display.get_surface() is not None:
            image = image.convert_alpha()
        entry = (accelerate(image), _hit_polygon(image))
        rt.R.image_cache[key] = entry
    return entry


class TileImage:
    """The repeated image of a tiled sprite (see Sprite.make_tiling): moving it scrolls the content."""

    __slots__ = ("_sprite",)

    def __init__(self, sprite: "Sprite"):
        self._sprite = sprite

    def move(self, dx: float, dy: float) -> None:
        tiling = self._sprite._tiling
        tiling["x"] += dx
        tiling["y"] += dy
        self._sprite._changed()

    def scale(self, factor: float) -> None:
        tiling = self._sprite._tiling
        tiling["sx"] *= factor
        tiling["sy"] *= factor
        self._sprite._changed()

    def mirror_x(self) -> None:
        self._sprite._tiling["sx"] *= -1
        self._sprite._changed()

    def mirror_y(self) -> None:
        self._sprite._tiling["sy"] *= -1
        self._sprite._changed()


class Sprite(Shape):
    """An image: Sprite(x, y, SpriteLibrary.Ship_1, 0) shows image 0 of the sprite library Ship_1 with its center at
    (x, y). Instead of a sprite library a pygame.Surface can be given: Sprite(x, y, surface).
    Sprite(shape) creates an image of a shape (or group)."""

    __slots__ = ("_library", "_index", "_image", "_scale_mode", "_alpha", "_animation", "_tiling")

    def __init__(self, x, y=None, library=None, index: int = 0, scale_mode: ScaleMode = None):
        super().__init__()
        self._alpha = 1.0
        self._animation = None
        self._tiling = None
        self._library = None
        self._index = 0
        self._image = None
        if isinstance(x, Shape):
            if isinstance(y, ScaleMode):
                scale_mode = y
            self._scale_mode = scale_mode or ScaleMode.nearest_neighbour
            self._snapshot(x)
            return
        if library is None:
            raise TypeError("Sprite(x, y, sprite_library, index) or Sprite(x, y, pygame_surface) or Sprite(shape)")
        if isinstance(index, ScaleMode):
            index, scale_mode = 0, index
        self._scale_mode = scale_mode or ScaleMode.nearest_neighbour
        self._set_image(library, index)
        w, h = self._image.get_size()
        self._set_local(Matrix(tx=float(x) - w / 2, ty=float(y) - h / 2))

    def _set_image(self, library, index: int) -> None:
        if isinstance(library, pygame.Surface):
            image = library
            hit = _hit_polygon(image)
            self._library = None
        else:
            library = getattr(library, "value", library)    # enums whose values are names
            image, hit = library_image(library, index)
            self._library = str(library)
        old = self._image
        self._image = image
        self._index = int(index)
        w, h = image.get_size()
        if self._tiling is None:
            new_center = (w / 2, h / 2)
            if old is not None and new_center != self._center:
                # the center stays where it is
                dx, dy = self._center[0] - new_center[0], self._center[1] - new_center[1]
                self._set_local(self._local.copy().append(Matrix(tx=dx, ty=dy)))
            self._center = new_center
            self._hit = hit
        self._geometry_changed()

    def _snapshot(self, shape: Shape) -> None:
        """the image of a shape (or group), drawn at its world position"""
        box = _render_bounds(shape)
        if box is None:
            box = (0.0, 0.0, 1.0, 1.0)
        left, top = math.floor(box[0]), math.floor(box[1])
        width, height = max(1, math.ceil(box[2]) - left), max(1, math.ceil(box[3]) - top)
        image = supersampled(width, height, 0, lambda c, k: shape._render(c, Matrix(k, 0, 0, k, -left * k, -top * k)))
        points = convex_hull([(x - left, y - top) for x, y in _hit_points(shape)])
        self._image = image
        self._hit = points if len(points) >= 3 else [(0, 0), (width, 0), (width, height), (0, height)]
        self._center = (width / 2, height / 2)
        self._set_local(Matrix(tx=left, ty=top))
        self._geometry_changed()

    def set_image(self, library, index: int = 0) -> None:
        """Shows image index of the sprite library (or the pygame.Surface library)."""
        self._set_image(library, index)

    def set_image_index(self, index: int) -> None:
        """Shows another image of the same sprite library."""
        if self._library is None:
            raise RuntimeError("This sprite doesn't show an image of a sprite library.")
        self._set_image(self._library, index)

    def get_image_index(self) -> int:
        return self._index

    def get_image(self) -> pygame.Surface:
        """a copy of the image as pygame.Surface"""
        return self._image.copy()

    def get_width(self) -> float:
        w = self._tiling["width"] if self._tiling else self._image.get_width()
        return w * abs(self._scale_factor)

    def get_height(self) -> float:
        h = self._tiling["height"] if self._tiling else self._image.get_height()
        return h * abs(self._scale_factor)

    def set_alpha(self, alpha: float) -> None:
        """Opacity from 0.0 (transparent) to 1.0 (opaque)."""
        self._alpha = max(0.0, min(1.0, float(alpha)))
        self._changed()

    def get_alpha(self) -> float:
        return self._alpha

    # ---------------- animation ----------------------------------------------------------------------------

    def play_animation(self, *args) -> None:
        """play_animation(image_indices, repeat_type, images_per_second) or
        play_animation(from_index, to_index, repeat_type, images_per_second): shows the images one after the
        other."""
        if len(args) == 3:
            indices, repeat_type, images_per_second = list(args[0]), args[1], args[2]
        elif len(args) == 4:
            first, last, repeat_type, images_per_second = args
            step = 1 if last >= first else -1
            indices = list(range(int(first), int(last) + step, step))
        else:
            raise TypeError("play_animation(image_indices, repeat_type, images_per_second) or "
                            "play_animation(from_index, to_index, repeat_type, images_per_second)")
        if not isinstance(repeat_type, RepeatType):
            raise TypeError(f"repeat_type has to be a RepeatType (e.g. RepeatType.loop), not {repeat_type!r}.")
        if not indices:
            raise ValueError("The animation needs at least one image.")
        if images_per_second <= 0:
            raise ValueError("images_per_second has to be greater than 0.")
        self.stop_animation()
        self._animation = {"indices": indices, "repeat": repeat_type, "per_ms": images_per_second / 1000,
                           "time": 0.0, "paused": False}
        rt.R.animations.append(self)
        self._advance_animation(0)

    def stop_animation(self) -> None:
        self._animation = None
        if self in rt.R.animations:
            rt.R.animations.remove(self)

    def pause_animation(self) -> None:
        if self._animation:
            self._animation["paused"] = True

    def resume_animation(self) -> None:
        if self._animation:
            self._animation["paused"] = False

    def _advance_animation(self, dt_ms: float) -> None:
        animation = self._animation
        if animation is None or animation["paused"] or self._destroyed:
            return
        indices, per_ms, t = animation["indices"], animation["per_ms"], animation["time"]
        n = len(indices)
        repeat = animation["repeat"]
        if repeat == RepeatType.back_and_forth:
            period = 2 * n / per_ms
            image = per_ms * (t % period)
            if image >= n:
                image = max(2 * n - 0.1 - image, 0)
        elif repeat == RepeatType.loop:
            image = per_ms * (t % (n / per_ms))
        else:
            image = per_ms * t
            if image >= n:
                self.stop_animation()
                self.set_visible(False)
                if repeat == RepeatType.once:
                    self.destroy()
                return
        animation["time"] = t + dt_ms
        index = indices[min(int(image), n - 1)]
        if index != self._index:
            self._set_image(self._library if self._library is not None else self._image, index)

    # ---------------- tiling -------------------------------------------------------------------------------

    def make_tiling(self, width: float, height: float, gap_x: float = 0, gap_y: float = 0) -> None:
        """The sprite becomes a rectangle (width x height) filled with copies of its image (gap: space between the
        copies). get_tile_image() gives access to the copies (moving them scrolls)."""
        width /= self._scale_factor
        height /= self._scale_factor
        w, h = self._image.get_size()
        self._center = (self._center[0] - w / 2 + width / 2, self._center[1] - h / 2 + height / 2)
        left, top = self._center[0] - width / 2, self._center[1] - height / 2
        self._tiling = {"width": width, "height": height, "gap_x": max(0.0, gap_x), "gap_y": max(0.0, gap_y),
                        "x": 0.0, "y": 0.0, "sx": 1.0, "sy": 1.0, "left": left, "top": top}
        self._hit = [(left, top), (left + width, top), (left + width, top + height), (left, top + height)]
        self._geometry_changed()

    def get_tile_image(self) -> TileImage:
        if self._tiling is None:
            raise RuntimeError("The sprite isn't tiled: call make_tiling first.")
        return TileImage(self)

    def _tiled_image(self, image: pygame.Surface) -> pygame.Surface:
        tiling = self._tiling
        key = (id(image), tiling["x"], tiling["y"], tiling["sx"], tiling["sy"], tiling["width"], tiling["height"])
        cached = self._cache.get("tiled")
        if cached is not None and cached[0] == key:
            return cached[1]
        width, height = max(1, round(tiling["width"])), max(1, round(tiling["height"]))
        w, h = image.get_size()
        tile = image
        if tiling["gap_x"] > 0 or tiling["gap_y"] > 0:
            tile = pygame.Surface((w + round(tiling["gap_x"]), h + round(tiling["gap_y"])), pygame.SRCALPHA)
            tile.blit(image, (0, 0))
        sx, sy = tiling["sx"], tiling["sy"]
        tw, th = max(1, round(tile.get_width() * abs(sx))), max(1, round(tile.get_height() * abs(sy)))
        if (tw, th) != tile.get_size():
            smooth = self._scale_mode == ScaleMode.linear
            tile = (pygame.transform.smoothscale if smooth else pygame.transform.scale)(tile, (tw, th))
        if sx < 0 or sy < 0:
            tile = pygame.transform.flip(tile, sx < 0, sy < 0)
        result = pygame.Surface((width, height), pygame.SRCALPHA)
        x0 = round(tiling["x"]) % tw - tw
        y0 = round(tiling["y"]) % th - th
        y = y0
        while y < height:
            x = x0
            while x < width:
                result.blit(tile, (x, y))
                x += tw
            y += th
        accelerate(result)
        self._cache["tiled"] = (key, result)
        return result

    # ---------------- other --------------------------------------------------------------------------------

    def set_as_background_image(self) -> None:
        """Scales the sprite so that it covers the visible area, moves it there and behind all other shapes."""
        world = self._world
        w, h = self._image.get_size() if self._tiling is None else (self._tiling["width"], self._tiling["height"])
        if w == 0 or h == 0:
            return
        if w / h > world._view_width / world._view_height:
            factor = world._view_height / h
        else:
            factor = world._view_width / w
        self.set_scale(factor)
        Shape.move_to(self, world._left + world._view_width / 2, world._top + world._view_height / 2)
        self.send_to_back()

    def _pixel(self, x: int, y: int):
        width, height = self.get_width(), self.get_height()
        if not (0 <= x < width and 0 <= y < height):
            raise IndexError(f"The pixel ({x}, {y}) is outside the sprite (width {width:g}, height {height:g}).")
        image = self._image
        factor = abs(self._scale_factor) or 1.0
        ix = min(int(x / factor), image.get_width() - 1)
        iy = min(int(y / factor), image.get_height() - 1)
        return image.get_at((ix, iy))

    def get_pixel_color(self, x: int, y: int) -> int:
        """color (0xRRGGBB) of the pixel (x, y) of the displayed image (0 <= x < get_width())"""
        color = self._pixel(x, y)
        return (color.r << 16) | (color.g << 8) | color.b

    def get_pixel_alpha(self, x: int, y: int) -> float:
        """opacity (0.0 to 1.0) of the pixel (x, y)"""
        return self._pixel(x, y).a / 255

    def destroy(self) -> None:
        self.stop_animation()
        super().destroy()

    def _after_copy(self, original: "Sprite") -> None:
        if original._tiling is not None:
            self._tiling = dict(original._tiling)
        if original._animation is not None:
            self._animation = dict(original._animation)
            rt.R.animations.append(self)

    def _local_bounds(self):
        if self._tiling is not None:
            t = self._tiling
            return t["left"], t["top"], t["left"] + t["width"], t["top"] + t["height"]
        w, h = self._image.get_size()
        return 0.0, 0.0, float(w), float(h)

    def _draw(self, canvas, m) -> None:
        image = self._image
        if self._tint is not None:
            cached = self._cache.get("tinted")
            if cached is None or cached[0] != (id(image), self._tint):
                tinted = image.copy()
                tinted.fill(((self._tint >> 16) & 0xff, (self._tint >> 8) & 0xff, self._tint & 0xff),
                            special_flags=pygame.BLEND_RGB_MULT)
                cached = ((id(image), self._tint), accelerate(tinted))
                self._cache["tinted"] = cached
            image = cached[1]
        if self._tiling is not None:
            image = self._tiled_image(image)
            m = m.product(Matrix(tx=self._tiling["left"], ty=self._tiling["top"]))
        canvas.image(image, m, self._scale_mode == ScaleMode.linear, self._alpha, self._cache.setdefault("image", {}))

    def _describe(self) -> str:
        library = f"{self._library}, {self._index}" if self._library else "image"
        return f"{library}, center=({self.get_center_x():g}, {self.get_center_y():g})"


def _render_bounds(shape: Shape):
    """world bounds of everything that's drawn (borders included)"""
    from ._group import Group
    if isinstance(shape, Group):
        box = None
        for child in shape._children:
            b = _render_bounds(child)
            if b is not None:
                box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
        return box
    local = shape._local_bounds()
    if local is None:
        return None
    return bounds(shape._world_matrix().points(
        [(local[0], local[1]), (local[2], local[1]), (local[2], local[3]), (local[0], local[3])]))


def _hit_points(shape: Shape) -> list:
    from ._group import Group
    if isinstance(shape, Group):
        return [p for child in shape._children for p in _hit_points(child)]
    points = shape._hit_world_points()
    if points is None:
        box = _render_bounds(shape)
        return [] if box is None else [(box[0], box[1]), (box[2], box[1]), (box[2], box[3]), (box[0], box[3])]
    return list(points)


class Bitmap(Shape):
    """Pixel graphics: resolution_x x resolution_y pixels, shown as rectangle (left, top, display_width,
    display_height)."""

    __slots__ = ("_surface", "_resolution", "_version")

    def __init__(self, resolution_x: int, resolution_y: int, left: float, top: float, display_width: float,
                 display_height: float):
        super().__init__()
        rx, ry = int(resolution_x), int(resolution_y)
        if rx <= 0 or ry <= 0:
            raise ValueError("The resolution has to be positive.")
        self._resolution = (rx, ry)
        self._surface = pygame.Surface((rx, ry), pygame.SRCALPHA)
        self._version = 0
        self._center = (rx / 2, ry / 2)
        self._hit = [(0.0, 0.0), (0.0, float(ry)), (float(rx), float(ry)), (float(rx), 0.0)]
        self._set_local(Matrix().scale(display_width / rx, display_height / ry).translate(left, top))
        self._geometry_changed()

    def get_resolution_x(self) -> int:
        return self._resolution[0]

    def get_resolution_y(self) -> int:
        return self._resolution[1]

    def _check(self, x: int, y: int) -> None:
        rx, ry = self._resolution
        if not (0 <= x < rx and 0 <= y < ry):
            raise IndexError(f"The pixel ({x}, {y}) is outside the bitmap (0 <= x < {rx}, 0 <= y < {ry}).")

    def _modified(self) -> None:
        self._version += 1
        self._changed()

    def set_color(self, x: int, y: int, color, alpha: float = None) -> None:
        """Sets the color of pixel (x, y) (alpha: opacity 0.0 to 1.0)."""
        self._check(x, y)
        value, color_alpha = parse_color(color, allow_none=False)
        a = alpha if alpha is not None else (color_alpha if color_alpha is not None else 1.0)
        self._surface.set_at((x, y), ((value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff, round(a * 255)))
        self._modified()

    def fill_all(self, color, alpha: float = None) -> None:
        """Sets the color of all pixels."""
        value, color_alpha = parse_color(color, allow_none=False)
        a = alpha if alpha is not None else (color_alpha if color_alpha is not None else 1.0)
        self._surface.fill(((value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff, round(a * 255)))
        self._modified()

    def get_color(self, x: int, y: int) -> Color:
        self._check(x, y)
        c = self._surface.get_at((x, y))
        return Color(c.r, c.g, c.b, c.a / 255)

    def get_color_as_int(self, x: int, y: int) -> int:
        self._check(x, y)
        c = self._surface.get_at((x, y))
        return (c.r << 16) | (c.g << 8) | c.b

    def get_alpha(self, x: int, y: int) -> float:
        self._check(x, y)
        return self._surface.get_at((x, y)).a / 255

    def is_color(self, x: int, y: int, color) -> bool:
        """Has pixel (x, y) the color? (red, green and blue are compared)"""
        return self.get_color_as_int(x, y) == parse_color(color, allow_none=False)[0]

    def screen_coordinates_to_bitmap_coordinates(self, x: float, y: float) -> Position:
        """the pixel at the point (x, y) of the world"""
        bx, by = self._world_matrix().apply_inverse(x, y)
        return Position(math.floor(bx), math.floor(by))

    def get_surface(self) -> pygame.Surface:
        """the pixels as pygame.Surface (after drawing on it with pygame, call update())"""
        return self._surface

    def update(self) -> None:
        """Shows changes of the surface made with pygame."""
        self._modified()

    def download_as_png_file(self, filename: str) -> None:
        """The browser downloads the bitmap as png file."""
        data = io.BytesIO()
        pygame.image.save(self._surface, data, "bitmap.png")
        ide_pygame_ctl.download(str(filename), data.getvalue())

    def _after_copy(self, original: "Bitmap") -> None:
        self._surface = original._surface.copy()

    def _local_bounds(self):
        rx, ry = self._resolution
        return 0.0, 0.0, float(rx), float(ry)

    def _draw(self, canvas, m) -> None:
        canvas.image(self._surface, m, False, 1.0, self._cache.setdefault(("image", self._version), {}))
        if len(self._cache) > 4:
            for key in [k for k in self._cache if isinstance(k, tuple) and k[1] != self._version]:
                del self._cache[key]

    def _describe(self) -> str:
        return f"resolution={self._resolution[0]} x {self._resolution[1]}, center=({self.get_center_x():g}, {self.get_center_y():g})"
