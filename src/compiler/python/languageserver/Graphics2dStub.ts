import { lm } from "../../../tools/language/LanguageManager";
import { JRC } from "../../java/language/JavaRuntimeLibraryComments";
import { ColorHelper } from "../../java/lexer/ColorHelper";

/**
 * Stub of the package graphics2d (python modules in ../runtime/graphics) for the language server: classes,
 * methods and their documentation (completion, hover, signature help, type checks).
 *
 * The documentation is the one of the java graphics library (JRC) where the methods do the same; java names in it
 * (setFillColor, centerX) are converted to python names (set_fill_color, center_x).
 */

export function escape(text: string): string {
    text = text.replace(/\\/g, "\\\\").replace(/"""/g, '\\"\\"\\"').trim();
    // a docstring mustn't end with a quote
    return text.endsWith('"') ? text + " " : text;
}

/** java identifiers in the documentation -> python identifiers */
function pythonNames(text: string): string {
    return text.replace(/\b([a-z]+)([A-Z][A-Za-z0-9]*)\b/g, (match) =>
        match.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase());
}

/** docstring from the java documentation */
export function j(comment: () => string, extra?: { de: string, en: string }): string {
    let text = pythonNames(comment());
    if (extra) text += " " + lm(extra);
    return `"""${escape(text)}"""`;
}

/** docstring for python */
export function t(de: string, en: string): string {
    return `"""${escape(lm({ "de": de, "en": en }))}"""`;
}

function colorNames(): string {
    return Object.keys(ColorHelper.predefinedColors).filter(name => /^[A-Za-z_][A-Za-z0-9_]*$/.test(name))
        .map(name => `    ${name}: ClassVar[Color]\n`).join("");
}

export function getGraphics2dStub(): string {
    const colorDoc = t('Farbe: int 0xRRGGBB, String ("red", "#ff8000", "rgb(255, 128, 0)", "rgba(255, 128, 0, 0.5)"), Color, Tupel (r, g, b) oder (r, g, b, a) mit Werten von 0 bis 255 wie bei pygame.',
        'Color: int 0xRRGGBB, string ("red", "#ff8000", "rgb(255, 128, 0)", "rgba(255, 128, 0, 0.5)"), Color, tuple (r, g, b) or (r, g, b, a) with values from 0 to 255 like in pygame.');
    return `"""${escape(lm({
        "de": "Die 2D-Grafikbibliothek der Online-IDE (dieselben Klassen wie für Java), basierend auf pygame. act() und die Tastatur-, Maus- und GUI-Methoden werden aufgerufen, während das Hauptprogramm wartet (time.sleep) und nachdem es zu Ende ist: Das Programm läuft weiter, solange es Akteure gibt.",
        "en": "The Online-IDE's 2D graphics library (the same classes as for java), based on pygame. act() and the keyboard, mouse and GUI methods are called while the main program waits (time.sleep) and after it has ended: the program keeps running as long as there are actors."
    }))}"""
import enum
from typing import Any, Callable, ClassVar, Generic, Iterable, Iterator, Self, Sequence, TypeVar, Union, overload

import pygame
from spritelibrary import SpriteLibrary as SpriteLibrary

T = TypeVar("T", bound="Shape")
V = TypeVar("V", bound="Shape")
A = TypeVar("A", bound="Shape")
B = TypeVar("B", bound="Shape")

ColorLike = Union[int, str, "Color", tuple[int, int, int], tuple[int, int, int, int], pygame.Color, None]
${colorDoc}

__all__ = ["World", "Actor", "Shape", "FilledShape", "Circle", "Ellipse", "Rectangle", "RoundedRectangle", "Polygon",
           "Triangle", "Line", "Arc", "Sector", "Text", "Turtle", "Group", "CollisionPair", "Sprite", "TileImage",
           "Bitmap", "Position", "Color", "Direction", "Alignment", "RepeatType", "ScaleMode", "SpriteLibrary",
           "MouseListener", "GuiChangeListener", "GuiComponent", "GuiTextComponent", "Button", "Checkbox",
           "RadioButton", "TextField"]


class Direction(enum.Enum):
    ${j(JRC.DirectionEnumComment)}
    top = 0
    right = 1
    bottom = 2
    left = 3


class Alignment(enum.Enum):
    ${j(JRC.AlignmentEnumComment)}
    left = 0
    center = 1
    right = 2
    top = 3
    bottom = 4


class RepeatType(enum.Enum):
    ${j(JRC.repeatTypeEnumComment)}
    once = 0
    once_without_destroying = 1
    loop = 2
    back_and_forth = 3


class ScaleMode(enum.Enum):
    ${j(JRC.scaleModeEnumComment)}
    linear = 0
    nearest_neighbour = 1


class Color:
    ${t("Eine Farbe: Rot-, Grün- und Blauanteil (0 bis 255) und alpha (Deckkraft, 0.0: durchsichtig bis 1.0: deckend). Benannte Farben: Color.red, Color.darkgreen, ... Ein Color-Objekt kann überall verwendet werden, wo pygame eine Farbe erwartet.",
        "A color: red, green and blue (0 to 255) and alpha (opacity, 0.0: transparent to 1.0: opaque). Named colors: Color.red, Color.darkgreen, ... A Color can be used wherever pygame expects a color.")}
    r: int
    g: int
    b: int
    alpha: float
${colorNames()}
    def __init__(self, red: int, green: int, blue: int, alpha: float = 1.0) -> None:
        ${j(JRC.ColorConstructorFromRGBA)}
    def get_red(self) -> int:
        ${j(JRC.ColorGetRed)}
    def get_green(self) -> int:
        ${j(JRC.ColorGetGreen)}
    def get_blue(self) -> int:
        ${j(JRC.ColorGetBlue)}
    def get_alpha(self) -> float: ...
    def to_int(self) -> int:
        ${j(JRC.ColorToInt)}
    def to_string(self) -> str:
        ${j(JRC.ColorToString)}
    def equals(self, other: object) -> bool: ...
    def __iter__(self) -> Iterator[int]: ...
    def __len__(self) -> int: ...
    def __getitem__(self, index: int) -> int: ...
    @staticmethod
    def random_color(minimum_brightness: int | None = None, maximum_brightness: int | None = None) -> int:
        ${j(JRC.ColorRandomColor2)}
    @staticmethod
    def from_rgb(red: int, green: int, blue: int) -> int:
        ${j(JRC.ColorFromRGB)}
    @staticmethod
    def from_rgba(red: int, green: int, blue: int, alpha: float) -> str:
        ${j(JRC.ColorFromRGBA)}
    @staticmethod
    def from_hsl(hue: float, saturation: float, luminance: float) -> int:
        ${j(JRC.ColorFromHSL)}
    @staticmethod
    def from_hsla(hue: float, saturation: float, luminance: float, alpha: float) -> str:
        ${j(JRC.ColorFromHSLA)}


class Position:
    ${j(JRC.PositionClassComment)}
    x: int
    y: int
    def __init__(self, x: int, y: int) -> None: ...
    def __iter__(self) -> Iterator[int]: ...


class MouseListener:
    ${j(JRC.mouseListenerInterfaceComment, { "de": "Überschreibe die benötigten Methoden. button: 0 links, 1 Mitte, 2 rechts.", "en": "Override the methods you need. button: 0 left, 1 middle, 2 right." })}
    def on_mouse_down(self, x: float, y: float, button: int, /) -> None:
        ${j(JRC.mouseListenerOnMouseDownComment)}
    def on_mouse_up(self, x: float, y: float, button: int, /) -> None:
        ${j(JRC.mouseListenerOnMouseUpComment)}
    def on_mouse_move(self, x: float, y: float, /) -> None:
        ${j(JRC.mouseListenerOnMouseMoveComment)}
    def on_mouse_enter(self, x: float, y: float, /) -> None:
        ${j(JRC.mouseListenerOnMouseEnterComment)}
    def on_mouse_leave(self, x: float, y: float, /) -> None:
        ${j(JRC.mouseListenerOnMouseLeaveComment)}


class World:
    ${t("Der Grafikbereich. Es gibt nur eine Welt: World() liefert die bestehende (und ändert ihre Größe). Sie wird automatisch erzeugt (800 x 600), wenn die erste Figur erzeugt wird.",
        "The graphics area. There's only one world: World() returns the existing one (and changes its size). It's created automatically (800 x 600) when the first shape is created.")}
    def __init__(self, width: int = 800, height: int = 600) -> None: ...
    @staticmethod
    def get_world() -> World:
        ${j(JRC.getWorldComment)}
    def set_background_color(self, color: ColorLike) -> None:
        ${j(JRC.world3dSetBackgroundColorStringComment)}
    def set_cursor(self, cursor: str) -> None:
        ${j(JRC.world3dSetCursorComment)}
    def move(self, dx: float, dy: float) -> None:
        ${j(JRC.worldMoveComment)}
    def rotate(self, angle_in_deg: float, center_x: float, center_y: float) -> None:
        ${j(JRC.worldRotateComment)}
    def scale(self, factor: float, center_x: float, center_y: float) -> None:
        ${j(JRC.worldScaleComment)}
    def flip_y(self) -> None:
        ${j(JRC.worldFlipYComment)}
    def set_coordinate_system(self, left: float, top: float, width: float, height: float) -> None:
        ${j(JRC.worldSetCoordinateSystemComment)}
    @overload
    def follow(self, shape: Shape, margin: float, x_min: float, x_max: float, y_min: float, y_max: float) -> None:
        ${j(JRC.worldFollowComment)}
    @overload
    def follow(self, shape: Shape, margin_top: float, margin_right: float, margin_bottom: float, margin_left: float, x_min: float, x_max: float, y_min: float, y_max: float) -> None:
        ${j(JRC.worldFollowComment)}
    def get_width(self) -> int:
        ${j(JRC.worldGetWidthComment)}
    def get_height(self) -> int:
        ${j(JRC.worldGetHeightComment)}
    def get_left(self) -> int:
        ${j(JRC.worldGetLeftComment)}
    def get_top(self) -> int:
        ${j(JRC.worldGetTopComment)}
    def get_all_shapes(self) -> list[Shape]:
        ${j(JRC.getAllShapesComment)}
    @staticmethod
    def clear() -> None:
        ${j(JRC.world3dClearComment)}
    def get_default_group(self) -> Group | None:
        ${j(JRC.worldGetDefaultGroupComment)}
    def set_default_group(self, group: Group | None) -> None:
        ${j(JRC.worldSetDefaultGroupComment)}
    def add_mouse_listener(self, listener: MouseListener | Any) -> None:
        ${j(JRC.baseWorldAddMouseListenerComment)}
    def remove_mouse_listener(self, listener: MouseListener | Any) -> None: ...
    def lock_pointer(self) -> None:
        ${j(JRC.baseWorldLockPointerComment)}
    def unlock_pointer(self) -> None:
        ${j(JRC.baseWorldUnlockPointerComment)}
    def get_surface(self) -> pygame.Surface:
        ${t("Die Display-Surface von pygame, die die Welt zeigt.", "pygame's display surface which shows the world.")}
    def draw(self, surface: pygame.Surface | None = None, clear: bool = False) -> None:
        ${t("Zeichnet die Figuren auf eine pygame-Surface (Standard: das Display). Für pygame-Spielschleifen: Sobald das Programm selbst Bilder anzeigt (pygame.display.flip()) oder draw() für das Display aufruft, zeichnet graphics2d nicht mehr automatisch. clear: vorher mit der Hintergrundfarbe füllen.",
        "Draws the shapes onto a pygame surface (default: the display). For pygame game loops: as soon as the program shows frames itself (pygame.display.flip()) or calls draw() for the display, graphics2d doesn't draw automatically anymore. clear: fill the surface with the background color first.")}


class Actor:
    ${t("Ein Objekt, das handeln (act() wird 30-mal pro Sekunde aufgerufen) und auf Tasten reagieren kann. act(), on_key_down usw. werden aufgerufen, während das Hauptprogramm wartet (time.sleep) und nachdem es zu Ende ist.",
        "An object which can act (act() is called 30 times per second) and react to keys. act(), on_key_down, ... are called while the main program waits (time.sleep) and after it has ended.")}
    def __init__(self) -> None: ...
    act: Callable[..., None]
    ${j(JRC.actorActMethodComment2, { "de": "Überschreibe act(self) oder act(self, delta_time).", "en": "Override act(self) or act(self, delta_time)." })}
    def on_key_down(self, key: str, /) -> None:
        ${j(JRC.actorOnKeyDownComment)}
    def on_key_up(self, key: str, /) -> None:
        ${j(JRC.actorOnKeyUpComment)}
    def on_key_typed(self, key: str, /) -> None:
        ${j(JRC.actorOnKeyTypedComment)}
    def is_key_down(self, key: str) -> bool:
        ${j(JRC.actorIsKeyDownComment)}
    def is_key_up(self, key: str) -> bool:
        ${j(JRC.actorIsKeyUpComment)}
    def is_acting(self) -> bool:
        ${j(JRC.actorIsActingComment)}
    def stop_acting(self) -> None:
        ${j(JRC.actorStopActingComment)}
    def restart_acting(self) -> None:
        ${j(JRC.actorRestartActingComment)}
    def is_destroyed(self) -> bool:
        ${j(JRC.actorIsDestroyedComment)}
    def destroy(self) -> None: ...
    def is_gamepad_connected(self, gamepad_index: int) -> bool:
        ${j(JRC.actorIsGamepadConnectedComment)}
    def is_gamepad_button_down(self, gamepad_index: int, button_index: int) -> bool:
        ${j(JRC.actorIsGamepadButtonDownComment)}
    def get_gamepad_axis_value(self, gamepad_index: int, axis_index: int) -> float:
        ${j(JRC.actorGetGamepadAxisValueComment)}
    @staticmethod
    def set_act_frequency(frequency_in_hz: float) -> None:
        ${j(JRC.SystemToolsSetCallActMethodFrequency)}


class Shape(Actor):
    ${j(JRC.shapeClassComment)}
    def move(self, dx: float, dy: float) -> Self:
        ${j(JRC.shapeMoveComment)}
    def rotate(self, angle_in_deg: float, center_x: float | None = None, center_y: float | None = None) -> Self:
        ${j(JRC.shapeRotateComment1)}
    def scale(self, factor: float, center_x: float | None = None, center_y: float | None = None) -> Self:
        ${j(JRC.shapeScaleComment1)}
    def set_scale(self, new_scale: float) -> Self:
        ${j(JRC.shapeSetScaleComment)}
    def get_scale_factor(self) -> float:
        ${j(JRC.shapeScaleFactorComment)}
    def mirror_x(self) -> Self:
        ${j(JRC.shapeMirrorXComment)}
    def mirror_y(self) -> Self:
        ${j(JRC.shapeMirrorYComment)}
    def define_direction(self, angle_in_deg: float) -> Self:
        ${j(JRC.shapeDefineDirectionComment)}
    def forward(self, distance: float) -> Self:
        ${j(JRC.shapeForwardComment)}
    def is_outside_view(self) -> bool:
        ${j(JRC.shapeOutsideViewComment)}
    def get_center_x(self) -> float:
        ${j(JRC.shapeCenterXComment)}
    def get_center_y(self) -> float:
        ${j(JRC.shapeCenterYComment)}
    def get_angle(self) -> float:
        ${j(JRC.shapeAngleComment)}
    def set_angle(self, angle: float) -> Self:
        ${j(JRC.shapeSetAngleComment)}
    def contains_point(self, x: float, y: float) -> bool:
        ${j(JRC.shapeContainsPointComment)}
    def move_to(self, x: float, y: float) -> Self:
        ${j(JRC.shapeMoveToComment)}
    def set_x(self, x: float) -> Self:
        ${j(JRC.shapeSetXComment)}
    def set_y(self, y: float) -> Self:
        ${j(JRC.shapeSetYComment)}
    def define_center(self, x: float, y: float) -> Self:
        ${j(JRC.shapeDefineCenterComment)}
    def define_center_relative(self, x: float, y: float) -> Self:
        ${j(JRC.shapeDefineCenterRelativeComment)}
    def get_top_left_x(self) -> float:
        ${j(JRC.shapeGetTopLeftXComment)}
    def get_top_left_y(self) -> float:
        ${j(JRC.shapeGetTopLeftYComment)}
    def tint(self, color: ColorLike) -> Self:
        ${j(JRC.shapeTintComment)}
    def direction_relative_to(self, other_shape: Shape) -> Direction:
        ${j(JRC.shapeDirectionRelativeToComment)}
    def move_back_from(self, other_shape: Shape, keep_colliding: bool = False) -> Self:
        ${j(JRC.shapeMoveBackFromComment)}
    @staticmethod
    def set_default_visibility(is_visible: bool) -> None:
        ${j(JRC.shapeSetDefaultVisibilityComment)}
    def set_visible(self, is_visible: bool) -> Self:
        ${j(JRC.shapeSetVisibleComment)}
    def is_visible(self) -> bool: ...
    def set_static(self, is_static: bool) -> Self:
        ${j(JRC.shapeSetStaticComment)}
    def bring_to_front(self) -> Self:
        ${j(JRC.shapeBringToFrontComment)}
    def send_to_back(self) -> Self:
        ${j(JRC.shapeSendToBackComment)}
    def collides_with(self, other_shape: Shape) -> bool:
        ${j(JRC.shapeCollidesWithComment)}
    def collides_with_any_shape(self) -> bool:
        ${j(JRC.shapeCollidesWithAnyShapeComment)}
    def collides_with_fill_color(self, color: ColorLike) -> bool:
        ${j(JRC.shapeCollidesWithFillColorComment)}
    def get_first_colliding_sprite(self, image_index: int = -1) -> Sprite | None:
        ${j(JRC.shapeGetFirstCollidingSpriteComment, { "de": "image_index -1: beliebiges Bild.", "en": "image_index -1: any image." })}
    def get_first_colliding_shape(self) -> Shape | None:
        ${j(JRC.shapeGetFirstCollidingShapeComment)}
    def get_colliding_shapes(self, shapes: Group[T] | Iterable[T]) -> list[T]:
        ${j(JRC.shapeGetCollidingShapesGroupComment)}
    def react_to_mouse_events_when_invisible(self, react: bool) -> None:
        ${j(JRC.shapeReactToMouseEventsWhenInvisibleComment)}
    def on_mouse_down(self, x: float, y: float, button: int, /) -> None:
        ${j(JRC.shapeOnMouseDownComment)}
    def on_mouse_up(self, x: float, y: float, button: int, /) -> None:
        ${j(JRC.shapeOnMouseUpComment)}
    def on_mouse_enter(self, x: float, y: float, /) -> None:
        ${j(JRC.shapeOnMouseEnterComment)}
    def on_mouse_leave(self, x: float, y: float, /) -> None:
        ${j(JRC.shapeOnMouseLeaveComment)}
    def on_mouse_move(self, x: float, y: float, /) -> None:
        ${j(JRC.shapeOnMouseMoveComment)}
    def start_tracking_every_mouse_movement(self) -> None:
        ${j(JRC.shapeStartTrackingEveryMouseMovementComment)}
    def stop_tracking_every_mouse_movement(self) -> None: ...
    def set_hit_polygon(self, points: Sequence[tuple[float, float]] | Sequence[float]) -> Self:
        ${j(JRC.shapeSetHitPolygonComment)}
    def copy(self) -> Self:
        ${j(JRC.shapeCopyComment)}
    def get_world(self) -> World:
        ${j(JRC.getWorldComment)}


class FilledShape(Shape):
    def get_fill_color(self) -> Color | None:
        ${j(JRC.fsGetFillColorComment)}
    def get_fill_color_as_int(self) -> int:
        ${j(JRC.fsGetFillColorAsIntComment)}
    def set_fill_color(self, color: ColorLike, alpha: float | None = None) -> Self:
        ${j(JRC.fsSetFillColorCommentString)}
    def get_border_color(self) -> Color | None:
        ${j(JRC.fsGetBorderColorComment)}
    def get_border_color_as_int(self) -> int: ...
    def set_border_color(self, color: ColorLike, alpha: float | None = None) -> Self:
        ${j(JRC.fsSetBorderColorCommentString)}
    def set_border_width(self, width: float) -> Self:
        ${j(JRC.fsSetBorderWidthComment)}
    def get_border_width(self) -> float:
        ${j(JRC.fsGetBorderWidthComment)}
    def set_alpha(self, alpha: float) -> Self:
        ${j(JRC.fsSetAlphaComment)}
    def get_alpha(self) -> float:
        ${j(JRC.fsGetAlphaComment)}
    @staticmethod
    def set_default_fill_color(color: ColorLike, alpha: float | None = None) -> None:
        ${j(JRC.fsSetDefaultFillColor)}
    @staticmethod
    def set_default_border(width: float, color: ColorLike, alpha: float | None = None) -> None:
        ${j(JRC.fsSetDefaultBorderComment2)}


class Circle(FilledShape):
    ${j(JRC.circleClassComment)}
    def __init__(self, mx: float = 50, my: float = 50, r: float = 50) -> None:
        ${j(JRC.circleConstructorComment)}
    def set_radius(self, radius: float) -> None:
        ${j(JRC.circleSetRadiusComment)}
    def get_radius(self) -> float:
        ${j(JRC.circleGetRadiusComment)}


class Ellipse(FilledShape):
    ${j(JRC.EllipseClassComment)}
    def __init__(self, mx: float = 200, my: float = 100, rx: float = 100, ry: float = 50) -> None:
        ${j(JRC.EllipseConstructorComment)}
    def set_radius_x(self, radius_x: float) -> None:
        ${j(JRC.EllipseSetRadiusXComment)}
    def set_radius_y(self, radius_y: float) -> None:
        ${j(JRC.EllipseSetRadiusYComment)}
    def get_radius_x(self) -> float:
        ${j(JRC.EllipseGetRadiusXComment)}
    def get_radius_y(self) -> float:
        ${j(JRC.EllipseGetRadiusYComment)}


class Rectangle(FilledShape):
    ${j(JRC.rectangleClassComment)}
    def __init__(self, left: float = 0, top: float = 0, width: float = 100, height: float = 100) -> None:
        ${j(JRC.rectangleConstructorComment)}
    def set_width(self, width: float) -> None:
        ${j(JRC.rectangleSetWidthComment)}
    def set_height(self, height: float) -> None:
        ${j(JRC.rectangleSetHeightComment)}
    def get_width(self) -> float:
        ${j(JRC.rectangleGetWidthComment)}
    def get_height(self) -> float:
        ${j(JRC.rectangleGetHeightComment)}
    def move_to(self, x: float, y: float) -> Self:
        ${j(JRC.rectangleMoveToComment)}


class RoundedRectangle(FilledShape):
    ${j(JRC.RoundedRectangleClassComment)}
    def __init__(self, left: float = 0, top: float = 0, width: float = 100, height: float = 100, radius: float = 10) -> None:
        ${j(JRC.RoundedRectangleConstructorComment)}
    def set_width(self, width: float) -> None:
        ${j(JRC.RoundedRectangleSetWidthComment)}
    def set_height(self, height: float) -> None:
        ${j(JRC.RoundedRectangleSetHeightComment)}
    def get_width(self) -> float:
        ${j(JRC.RoundedRectangleGetWidthComment)}
    def get_height(self) -> float:
        ${j(JRC.RoundedRectangleGetHeightComment)}
    def get_radius(self) -> float: ...
    def move_to(self, x: float, y: float) -> Self:
        ${j(JRC.RoundedRectangleMoveToComment)}


class Polygon(FilledShape):
    ${j(JRC.PolygonClassComment, {
        "de": "Polygon(True, x1, y1, x2, y2, ...), Polygon(True, [x1, y1, x2, y2, ...]) oder Polygon(True, [(x1, y1), (x2, y2), ...]); Polygon(figur): Umriss einer Figur.",
        "en": "Polygon(True, x1, y1, x2, y2, ...), Polygon(True, [x1, y1, x2, y2, ...]) or Polygon(True, [(x1, y1), (x2, y2), ...]); Polygon(shape): outline of a shape."
    })}
    @overload
    def __init__(self, close_and_fill: bool | None = None, *coordinates: float) -> None:
        ${j(JRC.PolygonConstructor2Comment)}
    @overload
    def __init__(self, close_and_fill: bool, coordinates: Sequence[float] | Sequence[tuple[float, float]], /) -> None:
        ${j(JRC.PolygonConstructor1Comment)}
    @overload
    def __init__(self, shape: Shape, /) -> None:
        ${j(JRC.PolygonConstructorShapeComment)}
    def add_point(self, x: float, y: float) -> None:
        ${j(JRC.PolygonAddPointComment)}
    def add_points(self, points: Sequence[float] | Sequence[tuple[float, float]]) -> None:
        ${j(JRC.PolygonAddPointsComment)}
    def set_points(self, points: Sequence[float] | Sequence[tuple[float, float]]) -> None:
        ${j(JRC.PolygonSetPointsComment)}
    def insert_point(self, x: float, y: float, index: int) -> None:
        ${j(JRC.PolygonInsertPointComment)}
    def move_point_to(self, x: float, y: float, index: int) -> None:
        ${j(JRC.PolygonMovePointToComment)}
    def get_points(self) -> list[tuple[float, float]]:
        ${t("Die Eckpunkte in Weltkoordinaten.", "The points in world coordinates.")}
    def open(self) -> None:
        ${j(JRC.PolygonOpenComment)}
    def close(self) -> None:
        ${j(JRC.PolygonCloseComment)}


class Triangle(Polygon):
    ${j(JRC.TriangleClassComment)}
    def __init__(self, x1: float = 0, y1: float = 0, x2: float = 100, y2: float = 0, x3: float = 0, y3: float = 100) -> None:
        ${j(JRC.TriangleConstructorComment1)}
    def set_points(self, x1: float, y1: float, x2: float, y2: float, x3: float, y3: float) -> None:  # type: ignore[override]
        ${j(JRC.TriangleSetPointsComment)}


class Line(FilledShape):
    ${j(JRC.LineClassComment)}
    def __init__(self, x1: float = 0, y1: float = 0, x2: float = 100, y2: float = 100) -> None:
        ${j(JRC.LineConstructorComment1)}
    def set_points(self, x1: float, y1: float, x2: float, y2: float) -> None:
        ${j(JRC.LineSetPointsComment)}


class Arc(FilledShape):
    ${j(JRC.ArcClassComment)}
    def __init__(self, mx: float = 200, my: float = 200, inner_radius: float = 100, outer_radius: float = 200, start_angle: float = 0, end_angle: float = 180) -> None:
        ${j(JRC.ArcConstructorComment)}
    def set_inner_radius(self, inner_radius: float) -> None:
        ${j(JRC.ArcSetInnerRadiusComment)}
    def set_outer_radius(self, outer_radius: float) -> None:
        ${j(JRC.ArcSetOuterRadiusComment)}
    def set_start_angle(self, start_angle: float) -> None:
        ${j(JRC.ArcSetStartAngleComment)}
    def set_end_angle(self, end_angle: float) -> None:
        ${j(JRC.ArcSetEndAngleComment)}
    def get_inner_radius(self) -> float:
        ${j(JRC.ArcGetInnerRadiusComment)}
    def get_outer_radius(self) -> float:
        ${j(JRC.ArcGetOuterRadiusComment)}
    def get_start_angle(self) -> float:
        ${j(JRC.ArcGetStartAngleComment)}
    def get_end_angle(self) -> float:
        ${j(JRC.ArcGetEndAngleComment)}


class Sector(FilledShape):
    ${j(JRC.SectorClassComment)}
    def __init__(self, mx: float = 200, my: float = 200, radius: float = 200, start_angle: float = 0, end_angle: float = 180) -> None:
        ${j(JRC.SectorConstructorComment)}
    def set_radius(self, radius: float) -> None:
        ${j(JRC.SectorSetRadiusComment)}
    def set_start_angle(self, start_angle: float) -> None:
        ${j(JRC.SectorSetStartAngleComment)}
    def set_end_angle(self, end_angle: float) -> None:
        ${j(JRC.SectorSetEndAngleComment)}
    def draw_radii(self, draw_radii: bool) -> None:
        ${j(JRC.SectorDrawRadiiComment)}
    def get_radius(self) -> float:
        ${j(JRC.SectorGetRadiusComment)}
    def get_start_angle(self) -> float:
        ${j(JRC.SectorGetStartAngleComment)}
    def get_end_angle(self) -> float:
        ${j(JRC.SectorGetEndAngleComment)}


class Text(FilledShape):
    ${j(JRC.TextClassComment, {
        "de": "Schriftarten: Roboto, bei Schriftfamilien mit 'mono', 'courier' oder 'consol' Roboto Mono.",
        "en": "Fonts: Roboto, Roboto Mono for font families containing 'mono', 'courier' or 'consol'."
    })}
    def __init__(self, x: float = 0, y: float = 0, font_size: float = 24, text: str | float = "Text", font_family: str | None = None) -> None:
        ${j(JRC.TextConstructorComment1)}
    def set_text(self, text: str | float) -> None:
        ${j(JRC.TextSetTextComment)}
    def get_text(self) -> str:
        ${j(JRC.TextGetTextComment)}
    def set_fontsize(self, fontsize: float) -> None:
        ${j(JRC.TextSetFontsizeComment)}
    def get_fontsize(self) -> float:
        ${j(JRC.TextGetFontsizeComment)}
    def set_alignment(self, alignment: Alignment) -> None:
        ${j(JRC.TextSetAlignmentComment)}
    def set_style(self, bold: bool, italic: bool) -> None:
        ${j(JRC.TextSetStyleComment)}
    def get_width(self) -> float:
        ${j(JRC.TextGetWidthComment)}
    def get_height(self) -> float:
        ${j(JRC.TextGetHeightComment)}
    def move_to(self, x: float, y: float) -> Self:
        ${j(JRC.TextMoveToComment)}


class Turtle(FilledShape):
    ${j(JRC.TurtleClassComment)}
    def __init__(self, x: float = 100, y: float = 200, show_turtle: bool = True) -> None:
        ${j(JRC.TurtleConstructorComment2)}
    def forward(self, length: float) -> Self:
        ${j(JRC.TurtleForwardComment)}
    def back(self, length: float) -> Self:
        ${j(JRC.TurtleBackComment)}
    def turn(self, angle_in_deg: float) -> Self:
        ${j(JRC.TurtleTurnComment)}
    def left(self, angle_in_deg: float) -> Self:
        ${j(JRC.TurtleLeftComment)}
    def right(self, angle_in_deg: float) -> Self:
        ${j(JRC.TurtleRightComment)}
    def set_angle(self, angle: float) -> Self:
        ${t("Setzt die Blickrichtung der Turtle (in Grad, 0: rechts, 90: oben).", "Sets the heading of the turtle (degrees, 0: right, 90: up).")}
    def get_turtle_angle(self) -> float:
        ${j(JRC.TurtleGetTurtleAngleComment)}
    def pen_up(self) -> None:
        ${j(JRC.TurtlePenUpComment)}
    def pen_down(self) -> None:
        ${j(JRC.TurtlePenDownComment)}
    def close_and_fill(self, close_and_fill: bool) -> None:
        ${j(JRC.TurtleCloseAndFillComment)}
    def show_turtle(self, show: bool) -> None:
        ${j(JRC.TurtleShowTurtleComment)}
    def clear(self) -> None:
        ${j(JRC.TurtleClearComment)}
    def move_to(self, x: float, y: float) -> Self:
        ${t("Bewegt die Turtle zu (x, y). Dabei wird entsprechend dem Stiftstatus gezeichnet oder nicht.", "Moves the turtle to (x, y), drawing according to the pen state.")}
    def set_pos(self, x: float, y: float) -> Self:
        ${j(JRC.TurtleSetPosComment)}
    def dot(self, diameter: float) -> Self:
        ${j(JRC.TurtleDotComment)}
    def start_path(self) -> Self:
        ${j(JRC.TurtleStartPathComment)}
    def fill_path(self) -> Self:
        ${j(JRC.TurtleFillPathComment)}
    def get_x(self) -> float:
        ${j(JRC.TurtleGetXComment)}
    def get_y(self) -> float:
        ${j(JRC.TurtleGetYComment)}
    def get_last_segment_length(self) -> float:
        ${j(JRC.TurtleGetLastSegmentLengthComment)}
    def collides_with_border_color(self, color: ColorLike) -> bool:
        ${j(JRC.TurtleCollidesWithBorderColorComment)}


class CollisionPair(Generic[A, B]):
    ${j(JRC.collisionPairClassComment)}
    shape_a: A
    ${j(JRC.collisionPairShapeAComment)}
    shape_b: B
    ${j(JRC.collisionPairShapeBComment)}
    def __init__(self, shape_a: A, shape_b: B) -> None: ...
    def __iter__(self) -> Iterator[Shape]: ...


class Group(Shape, Generic[T]):
    ${j(JRC.groupClassComment, { "de": "Eine Gruppe verhält sich wie eine Liste: len(gruppe), gruppe[0], for figur in gruppe: ...", "en": "A group behaves like a list: len(group), group[0], for shape in group: ..." })}
    def __init__(self, *shapes: T) -> None:
        ${j(JRC.groupConstructorComment)}
    def add(self, *shapes: T) -> None:
        ${j(JRC.groupAddComment)}
    def remove(self, shape_or_index: T | int) -> None:
        ${j(JRC.groupRemoveComment)}
    def get(self, index: int) -> T:
        ${j(JRC.groupGetComment)}
    def index_of(self, shape: T) -> int:
        ${j(JRC.groupIndexOfComment)}
    def size(self) -> int:
        ${j(JRC.groupSizeComment)}
    def empty(self) -> None:
        ${j(JRC.groupEmptyComment)}
    def destroy_all_children(self) -> None:
        ${j(JRC.groupDestroyAllChildrenComment)}
    def render_as_static_bitmap(self) -> None:
        ${j(JRC.groupRenderAsStaticBitmapComment)}
    @overload
    def get_colliding_shapes(self, shapes: Group[V] | Iterable[V]) -> list[V]:
        ${j(JRC.shapeGetCollidingShapesGroupComment)}
    @overload
    def get_colliding_shapes(self, shapes: Shape) -> list[T]:
        ${j(JRC.groupGetCollidingShapesComment)}
    def get_collision_pairs(self, other_group: Group[V], max_one_collision_per_shape: bool = False) -> list[CollisionPair[T, V]]:
        ${j(JRC.groupGetCollisionPairsComment)}
    def __len__(self) -> int: ...
    def __iter__(self) -> Iterator[T]: ...
    def __getitem__(self, index: int) -> T: ...
    def __contains__(self, shape: object) -> bool: ...


class TileImage:
    ${j(JRC.tileClassComment)}
    def move(self, dx: float, dy: float) -> None:
        ${j(JRC.tileMoveComment)}
    def scale(self, factor: float) -> None:
        ${j(JRC.tileScaleComment)}
    def mirror_x(self) -> None:
        ${j(JRC.tileMirrorXComment)}
    def mirror_y(self) -> None:
        ${j(JRC.tileMirrorYComment)}


class Sprite(Shape):
    ${j(JRC.spriteClassComment, { "de": "Statt einer Sprite-Bibliothek kann auch eine pygame.Surface angegeben werden: Sprite(x, y, surface).", "en": "Instead of a sprite library a pygame.Surface can be given: Sprite(x, y, surface)." })}
    @overload
    def __init__(self, x: float, y: float, library: str | pygame.Surface, index: int = 0, scale_mode: ScaleMode | None = None) -> None:
        ${j(JRC.spriteConstructorComment1)}
    @overload
    def __init__(self, shape: Shape, scale_mode: ScaleMode | None = None, /) -> None:
        ${j(JRC.spriteConstructorComment2)}
    def set_image(self, library: str | pygame.Surface, index: int = 0) -> None:
        ${j(JRC.spriteSetImageComment)}
    def set_image_index(self, index: int) -> None:
        ${j(JRC.spriteSetImageIndexComment)}
    def get_image_index(self) -> int:
        ${j(JRC.spriteGetImageIndexComment)}
    def get_image(self) -> pygame.Surface:
        ${t("Das Bild als pygame.Surface.", "The image as pygame.Surface.")}
    @overload
    def play_animation(self, image_indices: Sequence[int], repeat_type: RepeatType, images_per_second: float) -> None:
        ${j(JRC.spritePlayAnimationComment)}
    @overload
    def play_animation(self, from_index: int, to_index: int, repeat_type: RepeatType, images_per_second: float) -> None:
        ${j(JRC.spritePlayAnimationComment)}
    def stop_animation(self) -> None:
        ${j(JRC.spriteStopAnimationComment)}
    def pause_animation(self) -> None:
        ${j(JRC.spritePauseAnimationComment)}
    def resume_animation(self) -> None:
        ${j(JRC.spriteResumeAnimationComment)}
    def set_as_background_image(self) -> None:
        ${j(JRC.spriteSetAsBackgroundImageComment)}
    def set_alpha(self, alpha: float) -> None:
        ${j(JRC.spriteSetAlphaComment)}
    def get_alpha(self) -> float: ...
    def get_width(self) -> float:
        ${j(JRC.spriteGetWidthComment)}
    def get_height(self) -> float:
        ${j(JRC.spriteGetHeightComment)}
    def make_tiling(self, width: float, height: float, gap_x: float = 0, gap_y: float = 0) -> None:
        ${j(JRC.spriteMakeTilingComment2)}
    def get_tile_image(self) -> TileImage:
        ${j(JRC.spriteGetTileImageComment)}
    def get_pixel_color(self, x: int, y: int) -> int:
        ${j(JRC.spriteGetPixelColorComment)}
    def get_pixel_alpha(self, x: int, y: int) -> float:
        ${j(JRC.spriteGetPixelAlphaComment)}


class Bitmap(Shape):
    ${j(JRC.BitmapClassComment)}
    def __init__(self, resolution_x: int, resolution_y: int, left: float, top: float, display_width: float, display_height: float) -> None:
        ${j(JRC.BitmapConstructorComment)}
    def get_resolution_x(self) -> int:
        ${j(JRC.BitmapGetResolutionXComment)}
    def get_resolution_y(self) -> int:
        ${j(JRC.BitmapGetResolutionYComment)}
    def set_color(self, x: int, y: int, color: ColorLike, alpha: float | None = None) -> None:
        ${j(JRC.BitmapSetColorComment)}
    def fill_all(self, color: ColorLike, alpha: float | None = None) -> None:
        ${j(JRC.BitmapFillAllComment)}
    def get_color(self, x: int, y: int) -> Color:
        ${j(JRC.BitmapGetColorComment)}
    def get_color_as_int(self, x: int, y: int) -> int:
        ${j(JRC.BitmapGetColorComment)}
    def get_alpha(self, x: int, y: int) -> float:
        ${j(JRC.BitmapGetPixelAlphaComment)}
    def is_color(self, x: int, y: int, color: ColorLike) -> bool:
        ${j(JRC.BitmapIsColorComment)}
    def screen_coordinates_to_bitmap_coordinates(self, x: float, y: float) -> Position:
        ${j(JRC.BitmapWorldCoordinatesToBitmapCoordinatesComment)}
    def get_surface(self) -> pygame.Surface:
        ${t("Die Pixel als pygame.Surface (nach dem Zeichnen mit pygame update() aufrufen).", "The pixels as pygame.Surface (after drawing on it with pygame, call update()).")}
    def update(self) -> None:
        ${t("Zeigt Änderungen an, die mit pygame an der Surface gemacht wurden.", "Shows changes of the surface made with pygame.")}
    def download_as_png_file(self, filename: str) -> None:
        ${j(JRC.BitmapDownloadAsPngFileComment)}


class GuiChangeListener:
    ${j(JRC.ChangeListenerInterfaceComment)}
    def on_change(self, source: Any, new_value: str, /) -> None:
        ${j(JRC.ChangeListenerOnChangeComment)}


class GuiComponent(FilledShape):
    ${j(JRC.GUIComponentClassComment)}
    def on_change(self, new_value: str, /) -> None:
        ${j(JRC.GUIComponentOnChangeComment)}
    def add_change_listener(self, listener: GuiChangeListener | Callable[[Any, str], Any]) -> None:
        ${j(JRC.GUIComponentAddChangeListenerComment, { "de": "Statt eines GuiChangeListener kann auch eine Funktion (source, new_value) übergeben werden.", "en": "Instead of a GuiChangeListener a function (source, new_value) can be given." })}
    def get_width(self) -> float:
        ${j(JRC.GUIComponentGetWidthComment)}
    def get_height(self) -> float:
        ${j(JRC.GUIComponentGetHeightComment)}


class GuiTextComponent(GuiComponent):
    ${j(JRC.GuiTextComponentClassComment)}
    def set_text(self, text: str) -> None:
        ${j(JRC.GuiTextComponentSetTextComment)}
    def get_text(self) -> str:
        ${j(JRC.GuiTextComponentGetTextComment)}
    def set_fontsize(self, fontsize: float) -> None:
        ${j(JRC.GuiTextComponentSetFontsizeComment)}
    def get_fontsize(self) -> float:
        ${j(JRC.GuiTextComponentGetFontsizeComment)}
    def set_style(self, bold: bool, italic: bool) -> None:
        ${j(JRC.GuiTextComponentSetStyleComment)}
    def set_text_color(self, color: ColorLike) -> None:
        ${j(JRC.GuiTextComponentSetTextColor)}


class Button(GuiTextComponent):
    ${j(JRC.ButtonClassComment)}
    def __init__(self, x: float, y: float, fontsize: float, text: str, font_family: str | None = None) -> None:
        ${j(JRC.ButtonConstructorComment)}
    def is_down(self) -> bool:
        ${j(JRC.ButtonIsDownComment)}


class Checkbox(GuiTextComponent):
    ${j(JRC.CheckBoxClassComment)}
    def __init__(self, x: float, y: float, width: float, fontsize: float, text: str, checked: bool = False, font_family: str | None = None) -> None:
        ${j(JRC.CheckBoxConstructorComment)}
    def set_cross_color(self, color: ColorLike) -> None:
        ${j(JRC.CheckBoxSetCrossColorComment)}
    def set_checked(self, checked: bool) -> None:
        ${j(JRC.CheckBoxSetCheckedComment)}
    def is_checked(self) -> bool:
        ${j(JRC.CheckBoxIsCheckedComment)}


class RadioButton(GuiTextComponent):
    ${j(JRC.RadiobuttonClassComment)}
    def __init__(self, x: float, y: float, width: float, fontsize: float, text: str, index: int = 0, font_family: str | None = None) -> None:
        ${j(JRC.RadiobuttonConstructorComment)}
    def get_index(self) -> int:
        ${j(JRC.RadiobuttonGetIndexComment)}
    def set_index(self, index: int) -> None:
        ${j(JRC.RadiobuttonSetIndexComment)}
    def set_dot_color(self, color: ColorLike) -> None:
        ${j(JRC.RadiobuttonSetDotColorComment)}
    def connect_to(self, *other_buttons: RadioButton) -> None:
        ${j(JRC.RadiobuttonConnectToComment)}
    def select(self) -> None:
        ${j(JRC.RadiobuttonSelectComment)}
    def is_selected(self) -> bool:
        ${j(JRC.RadiobuttonIsSelectedComment)}
    def get_index_of_selected_radiobutton(self) -> int:
        ${j(JRC.RadiobuttonGetIndexOfSelectedRadiobuttonComment)}
    def get_text_of_selected_radiobutton(self) -> str:
        ${j(JRC.RadiobuttonGetTextOfSelectedRadiobuttonComment)}


class TextField(GuiTextComponent):
    ${j(JRC.TextfieldClassComment)}
    def __init__(self, x: float, y: float, width: float, fontsize: float, caption: str = "", font_family: str | None = None) -> None:
        ${j(JRC.TextfieldConstructorComment)}
    def set_padding(self, padding: float) -> None:
        ${j(JRC.TextfieldSetPaddingComment)}
`;
}
