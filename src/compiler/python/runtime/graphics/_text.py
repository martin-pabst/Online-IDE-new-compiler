"""Text and fonts.

Fonts: the IDE provides Roboto (sans serif) and Roboto Mono (font families containing "mono", "courier",
"consol" or "code"), each regular, bold, italic and bold italic (see PygameEngineSupport.ts). Other font
families can't be used: the browser's fonts aren't available in the python engine.
"""
import os

import ide_pygame_ctl
import pygame

from . import _runtime as rt
from ._color import Alignment, multiply
from ._geometry import Matrix
from ._render import accelerate
from ._shape import FilledShape

_fonts = {}
_files = {}


def clear_cache() -> None:
    """fonts can't be used anymore after pygame.quit()"""
    _fonts.clear()


def _font_file(family, bold: bool, italic: bool):
    family = (family or "").lower()
    kind = "mono" if any(word in family for word in ("mono", "courier", "consol", "code")) else "sans"
    name = kind + ("-bold" if bold else "") + ("-italic" if italic else "")
    if name not in _files:
        path = None
        try:
            path = ide_pygame_ctl.font(name)
        except Exception:
            pass
        _files[name] = str(path) if path is not None else None
    return _files[name]


def get_font(family, bold: bool, italic: bool, size: int) -> pygame.font.Font:
    size = max(1, min(2000, int(size)))
    key = (family, bold, italic, size)
    font = _fonts.get(key)
    if font is None:
        if not pygame.font.get_init():
            pygame.font.init()
        path = _font_file(family, bold, italic)
        if path is None:
            # pygame's font (Font(None, size) would be smaller)
            path = os.path.join(os.path.dirname(pygame.__file__), pygame.font.get_default_font())
            font = pygame.font.Font(path, size)
            font.set_bold(bold)
            font.set_italic(italic)
        else:
            font = pygame.font.Font(path, size)
        if len(_fonts) > 200:
            _fonts.clear()
        _fonts[key] = font
    return font


def measure(text: str, font: pygame.font.Font) -> tuple:
    """(width, height) of a (multi-line) text"""
    lines = text.split("\n")
    width = max(font.size(line)[0] for line in lines)
    height = font.get_linesize() * (len(lines) - 1) + font.get_height()
    return width, height


def render(text: str, font: pygame.font.Font, color: int, alignment: float = 0.0, border: int = None,
           border_width: float = 0) -> tuple:
    """-> (surface, offset of the text within the surface): text (multi-line, alignment 0: left, 0.5: center,
    1: right) with an outline of border_width pixels in the color border"""
    rgb = ((color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff)
    lines = text.split("\n")
    width, height = measure(text, font)
    outline = max(1, round(border_width)) if border is not None and border_width > 0 else 0
    surface = pygame.Surface((max(1, width + 2 * outline), max(1, height + 2 * outline)), pygame.SRCALPHA)
    line_surfaces = [(font.render(line, True, rgb) if line else None) for line in lines]
    if outline:
        border_rgb = ((border >> 16) & 0xff, (border >> 8) & 0xff, border & 0xff)
        offsets = [(dx, dy) for dx in range(-outline, outline + 1) for dy in range(-outline, outline + 1)
                   if dx * dx + dy * dy <= outline * outline + outline]
        for i, line in enumerate(lines):
            if not line:
                continue
            image = font.render(line, True, border_rgb)
            x = outline + (width - image.get_width()) * alignment
            y = outline + i * font.get_linesize()
            for dx, dy in offsets:
                surface.blit(image, (round(x + dx), y + dy))
    for i, image in enumerate(line_surfaces):
        if image is None:
            continue
        x = outline + (width - image.get_width()) * alignment
        surface.blit(image, (round(x), outline + i * font.get_linesize()))
    return surface, outline


def draw_text(canvas, m: Matrix, cache: dict, text: str, x: float, y: float, fontsize: float, family, bold: bool,
              italic: bool, color: int, alpha: float, alignment: float = 0.0, border: int = None,
              border_width: float = 0, clip_width: float = None) -> None:
    """Draws text with top left corner (x, y) (local coordinates, m: local -> pixels). The font is rendered in the
    size it has on the screen, so it stays sharp when the shape or the world is scaled. clip_width: only this
    width (local units) of the text is shown."""
    if not text:
        return
    scale = m.uniform_scale()
    size = max(1, round(fontsize * scale))
    key = (text, size, family, bold, italic, color, alignment, border, border_width, clip_width)
    cached = cache.get("text")
    if cached is None or cached[0] != key:
        k = size / fontsize if fontsize else 1.0
        surface, offset = render(text, get_font(family, bold, italic, size), color, alignment, border,
                                 border_width * k)
        if clip_width is not None:
            visible = max(1, min(surface.get_width(), round(clip_width * k) + offset))
            surface = surface.subsurface(pygame.Rect(0, 0, visible, surface.get_height())).copy()
        cached = (key, accelerate(surface), offset, k)
        cache["text"] = cached
        cache.pop("transformed", None)
    _, surface, offset, k = cached
    image_matrix = m.product(Matrix(1 / k, 0, 0, 1 / k, x - offset / k, y - offset / k))
    canvas.image(surface, image_matrix, True, alpha, cache.setdefault("transformed", {}))


def text_size(text: str, fontsize: float, family, bold: bool, italic: bool) -> tuple:
    """size of a text in local units"""
    if not text:
        font = get_font(family, bold, italic, max(1, round(fontsize)))
        return 0.0, float(font.get_height()) * fontsize / max(1, round(fontsize))
    size = max(1, round(fontsize))
    width, height = measure(text, get_font(family, bold, italic, size))
    factor = fontsize / size
    return width * factor, height * factor


_ANCHORS = {Alignment.left: 0.0, Alignment.center: 0.5, Alignment.right: 1.0}


def to_text(value) -> str:
    if isinstance(value, float) and value.is_integer():
        return str(value)
    return str(value)


class Text(FilledShape):
    """A text: Text(x, y, font_size, text, font_family=None) with top left corner (x, y) (see set_alignment).
    The fill color is the text color, the border is drawn around the letters."""

    __slots__ = ("_text", "_fontsize", "_family", "_bold", "_italic", "_alignment", "_box")

    _cached_drawing = False     # drawn as image anyway

    def __init__(self, x: float = 0, y: float = 0, font_size: float = 24, text="Text", font_family: str = None):
        super().__init__()
        self._text = to_text(text)
        self._fontsize = float(font_size) or 10.0
        self._family = font_family
        self._bold = False
        self._italic = False
        self._alignment = Alignment.left
        self._border = None
        self._set_local(Matrix(tx=float(x), ty=float(y)))
        self._update()

    def _update(self) -> None:
        width, height = text_size(self._text, self._fontsize, self._family, self._bold, self._italic)
        left = -_ANCHORS.get(self._alignment, 0.0) * width
        self._box = (left, 0.0, width, height)
        self._hit = [(left, 0.0), (left, height), (left + width, height), (left + width, 0.0)]
        self._center = (left + width / 2, height / 2)
        self._geometry_changed()

    def set_text(self, text) -> None:
        """Changes the text (numbers are converted to strings)."""
        text = to_text(text)
        if text != self._text:
            self._text = text
            self._update()

    def get_text(self) -> str:
        return self._text

    def set_fontsize(self, fontsize: float) -> None:
        self._fontsize = float(fontsize) or 10.0
        self._update()

    def get_fontsize(self) -> float:
        return self._fontsize

    def set_alignment(self, alignment: Alignment) -> None:
        """Alignment.left, center or right: position of the text relative to x."""
        if not isinstance(alignment, Alignment):
            raise TypeError(f"alignment has to be an Alignment (e.g. Alignment.center), not {alignment!r}.")
        self._alignment = alignment
        self._update()

    def set_style(self, bold: bool, italic: bool) -> None:
        self._bold = bool(bold)
        self._italic = bool(italic)
        self._update()

    def get_width(self) -> float:
        return self._box[2] * abs(self._scale_factor)

    def get_height(self) -> float:
        return self._box[3] * abs(self._scale_factor)

    def move_to(self, x: float, y: float) -> "Text":
        """Moves the text so that its anchor point (x, y of the constructor) is at (x, y)."""
        px, py = self._local.apply(0, 0)
        tx, ty = self._world_to_parent(x, y)
        return self.move(tx - px, ty - py)

    def _local_bounds(self):
        left, top, width, height = self._box
        extra = self._border_width if self._border is not None else 0
        return left - extra, top - extra, left + width + extra, top + height + extra

    def _draw(self, canvas, m) -> None:
        left, top, width, height = self._box
        color = multiply(self._fill if self._fill is not None else 0, self._tint)
        border = multiply(self._border, self._tint) if self._border is not None else None
        draw_text(canvas, m, self._cache, self._text, left, top, self._fontsize, self._family, self._bold,
                  self._italic, color, self._fill_alpha, _ANCHORS.get(self._alignment, 0.0), border,
                  self._border_width / 2 if border is not None else 0)

    def _describe(self) -> str:
        return f"{self._text!r}, center=({self.get_center_x():g}, {self.get_center_y():g})"
