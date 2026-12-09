"""Colors and enumerations of graphics2d.

Wherever graphics2d expects a color, it accepts
- an int 0xRRGGBB,
- a string: a color name ("red", "darkgreen", ...), "#rrggbb", "#rrggbbaa", "#rgb", "rgb(r, g, b)" or
  "rgba(r, g, b, a)" (a between 0 and 1),
- a Color,
- a tuple or list (r, g, b) or (r, g, b, a) with values from 0 to 255 like in pygame, or a pygame.Color,
- None (where it's allowed: no fill, no border).
"""
import enum
import json
import math
import random
import re

import ide_pygame_ctl


class Direction(enum.Enum):
    """Side of a shape (see Shape.direction_relative_to)"""
    top = 0
    right = 1
    bottom = 2
    left = 3


class Alignment(enum.Enum):
    """Alignment of a Text"""
    left = 0
    center = 1
    right = 2
    top = 3
    bottom = 4


class RepeatType(enum.Enum):
    """What happens at the end of a sprite animation (see Sprite.play_animation)"""
    once = 0
    once_without_destroying = 1
    loop = 2
    back_and_forth = 3


class ScaleMode(enum.Enum):
    """How a sprite is scaled: smoothly (linear) or with sharp pixels (nearest_neighbour)"""
    linear = 0
    nearest_neighbour = 1


def _named_colors() -> dict:
    try:
        return {name: int(value) for name, value in json.loads(str(ide_pygame_ctl.namedColors())).items()}
    except Exception:
        return {}


NAMED_COLORS = _named_colors()
_NAMED_LOWER = {name.lower(): value for name, value in NAMED_COLORS.items()}

_HEX = re.compile(r"^#([0-9a-fA-F]+)$")
_RGB = re.compile(r"^rgba?\s*\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)\s*(?:,\s*([0-9.]+)\s*)?\)$", re.IGNORECASE)


def parse_color(value, allow_none: bool = True) -> tuple:
    """-> (0xRRGGBB or None, alpha or None if the value doesn't define one)"""
    if value is None:
        if not allow_none:
            raise ValueError("The color must not be None.")
        return None, None
    if isinstance(value, bool):
        raise TypeError(f"{value!r} isn't a color.")
    if isinstance(value, int):
        return value % 0x1000000, None
    if isinstance(value, float):
        return int(value) % 0x1000000, None
    if isinstance(value, Color):
        return value.to_int(), value.alpha
    if isinstance(value, str):
        text = value.strip()
        named = _NAMED_LOWER.get(text.lower())
        if named is not None:
            return named, 1.0
        match = _HEX.match(text)
        if match:
            digits = match.group(1)
            if len(digits) == 3:
                return int("".join(c * 2 for c in digits), 16), 1.0
            if len(digits) == 6:
                return int(digits, 16), 1.0
            if len(digits) == 8:
                return int(digits[:6], 16), int(digits[6:], 16) / 255
        match = _RGB.match(text)
        if match:
            r, g, b = (max(0, min(255, int(float(match.group(i))))) for i in (1, 2, 3))
            alpha = float(match.group(4)) if match.group(4) else 1.0
            return (r << 16) | (g << 8) | b, max(0.0, min(1.0, alpha))
        raise ValueError(f"Unknown color {value!r}. Examples of colors: \"red\", \"#ff8000\", \"rgb(255, 128, 0)\", "
                         f"0xff8000, Color(255, 128, 0), (255, 128, 0).")
    try:
        components = [int(c) for c in value]
    except TypeError:
        raise TypeError(f"{value!r} isn't a color.") from None
    if len(components) in (3, 4):
        r, g, b = (max(0, min(255, c)) for c in components[:3])
        alpha = max(0, min(255, components[3])) / 255 if len(components) == 4 else 1.0
        return (r << 16) | (g << 8) | b, alpha
    raise ValueError(f"{value!r} isn't a color: (r, g, b) or (r, g, b, a) expected.")


def to_int(value) -> int:
    """the color as int 0xRRGGBB (None -> None)"""
    return parse_color(value)[0]


def rgba(color: int, alpha: float) -> tuple:
    """pygame color tuple"""
    return (color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff, max(0, min(255, round(alpha * 255)))


def multiply(color: int, tint: int) -> int:
    """tint (like PIXI): the color channels are multiplied"""
    if tint is None or tint == 0xffffff:
        return color
    r = ((color >> 16) & 0xff) * ((tint >> 16) & 0xff) // 255
    g = ((color >> 8) & 0xff) * ((tint >> 8) & 0xff) // 255
    b = (color & 0xff) * (tint & 0xff) // 255
    return (r << 16) | (g << 8) | b


def _check(name: str, value) -> int:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value != int(value):
        raise TypeError(f"{name} has to be an int (0 to 255), not {value!r}.")
    value = int(value)
    if not 0 <= value <= 255:
        raise ValueError(f"{name} has to be between 0 and 255, not {value}.")
    return value


def _hsl_to_rgb(h: float, s: float, l: float) -> tuple:
    s /= 100
    l /= 100
    c = (1 - abs(2 * l - 1)) * s
    x = c * (1 - abs((h / 60) % 2 - 1))
    m = l - c / 2
    if h < 60:
        r, g, b = c, x, 0
    elif h < 120:
        r, g, b = x, c, 0
    elif h < 180:
        r, g, b = 0, c, x
    elif h < 240:
        r, g, b = 0, x, c
    elif h < 300:
        r, g, b = x, 0, c
    else:
        r, g, b = c, 0, x
    return round((r + m) * 255), round((g + m) * 255), round((b + m) * 255)


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


class Color:
    """A color: red, green and blue (0 to 255) and alpha (opacity, 0.0: transparent to 1.0: opaque).

    Colors are values (they can't be changed). The named colors of the IDE are class attributes: Color.red,
    Color.darkgreen, ... A Color can be used wherever pygame expects a color: it's the sequence (r, g, b, a)."""

    __slots__ = ("r", "g", "b", "alpha")

    def __init__(self, red: int, green: int, blue: int, alpha: float = 1.0):
        object.__setattr__(self, "r", _check("red", red))
        object.__setattr__(self, "g", _check("green", green))
        object.__setattr__(self, "b", _check("blue", blue))
        alpha = float(alpha)
        if not 0.0 <= alpha <= 1.0:
            raise ValueError(f"alpha has to be between 0.0 and 1.0, not {alpha}.")
        object.__setattr__(self, "alpha", alpha)

    def __setattr__(self, name, value):
        raise AttributeError("Colors can't be changed: create a new Color.")

    @staticmethod
    def _from_int(color: int, alpha: float = 1.0) -> "Color":
        return Color((color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff, _clamp(alpha, 0.0, 1.0))

    def get_red(self) -> int:
        return self.r

    def get_green(self) -> int:
        return self.g

    def get_blue(self) -> int:
        return self.b

    def get_alpha(self) -> float:
        return self.alpha

    def to_int(self) -> int:
        return (self.r << 16) | (self.g << 8) | self.b

    def to_string(self) -> str:
        return str(self)

    def equals(self, other) -> bool:
        return self == other

    def __str__(self) -> str:
        return f"#{self.to_int():06x}"

    def __repr__(self) -> str:
        if self.alpha == 1.0:
            return f"Color({self.r}, {self.g}, {self.b})"
        return f"Color({self.r}, {self.g}, {self.b}, {self.alpha:g})"

    def __eq__(self, other) -> bool:
        """like in java: only red, green and blue are compared"""
        if not isinstance(other, Color):
            return NotImplemented
        return self.r == other.r and self.g == other.g and self.b == other.b

    def __hash__(self) -> int:
        return hash((self.r, self.g, self.b))

    # pygame accepts colors as sequences (r, g, b, a)
    def __iter__(self):
        return iter((self.r, self.g, self.b, round(self.alpha * 255)))

    def __len__(self) -> int:
        return 4

    def __getitem__(self, index):
        return (self.r, self.g, self.b, round(self.alpha * 255))[index]

    @staticmethod
    def random_color(minimum_brightness: int = None, maximum_brightness: int = None) -> int:
        """A random color as int 0xRRGGBB, optionally with a brightness between minimum and maximum (0 to 255)."""
        if minimum_brightness is None and maximum_brightness is None:
            return random.randrange(0, 0x1000000)
        low = max(0, minimum_brightness or 0)
        high = max(0, 255 if maximum_brightness is None else maximum_brightness)
        brightness = (random.random() * (high - low) + low) * math.sqrt(3)
        r, g, b = random.random(), random.random(), random.random()
        d = max(math.sqrt(r * r + g * g + b * b), 1e-10)
        r, g, b = (min(255, int(c / d * brightness)) for c in (r, g, b))
        return (r << 16) | (g << 8) | b

    @staticmethod
    def from_rgb(red: int, green: int, blue: int) -> int:
        """int 0xRRGGBB"""
        r, g, b = (int(_clamp(c, 0, 255)) for c in (red, green, blue))
        return (r << 16) | (g << 8) | b

    @staticmethod
    def from_rgba(red: int, green: int, blue: int, alpha: float) -> str:
        """string "#rrggbbaa" (alpha between 0.0 and 1.0)"""
        r, g, b = (int(_clamp(c, 0, 255)) for c in (red, green, blue))
        a = int(_clamp(alpha, 0.0, 1.0) * 255)
        return f"#{r:02x}{g:02x}{b:02x}{a:02x}"

    @staticmethod
    def from_hsl(hue: float, saturation: float, luminance: float) -> int:
        """int 0xRRGGBB; hue 0 to 360, saturation and luminance 0 to 100"""
        r, g, b = _hsl_to_rgb(_clamp(hue, 0, 360) % 360, _clamp(saturation, 0, 100), _clamp(luminance, 0, 100))
        return (r << 16) | (g << 8) | b

    @staticmethod
    def from_hsla(hue: float, saturation: float, luminance: float, alpha: float) -> str:
        """string "#rrggbbaa"; hue 0 to 360, saturation and luminance 0 to 100, alpha 0.0 to 1.0"""
        r, g, b = _hsl_to_rgb(_clamp(hue, 0, 360) % 360, _clamp(saturation, 0, 100), _clamp(luminance, 0, 100))
        return Color.from_rgba(r, g, b, alpha)


for _name, _value in NAMED_COLORS.items():
    if _name.isidentifier() and not hasattr(Color, _name):
        type.__setattr__(Color, _name, Color._from_int(_value))
