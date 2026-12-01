"""GUI components drawn in the world: Button, Checkbox, RadioButton, TextField."""
import ide_pygame_ctl

from . import _runtime as rt
from ._color import multiply, parse_color
from ._geometry import Matrix
from ._render import ellipse_points, rounded_rect_points, curve_segments
from ._shape import FilledShape
from ._text import draw_text, get_font, text_size


class GuiChangeListener:
    """Base class for objects which are informed about changes of GUI components (see
    GuiComponent.add_change_listener): override on_change(self, source, new_value)."""

    __slots__ = ()

    def on_change(self, source, new_value: str) -> None:
        pass


def _lighten(color: int, factor: float) -> int:
    r, g, b = (color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff
    r, g, b = (round(c + (255 - c) * factor) for c in (r, g, b))
    return (r << 16) | (g << 8) | b


class GuiComponent(FilledShape):
    """Base class of the GUI components. Override on_change(self, new_value) or register listeners with
    add_change_listener."""

    __slots__ = ("_listeners", "_width", "_height", "_mouse_over", "_pressed", "_wants_keyboard")

    def __init__(self):
        super().__init__()
        self._listeners = []
        self._width = 0.0
        self._height = 0.0
        self._mouse_over = False
        self._pressed = False
        self._wants_keyboard = False

    def _finish_construction(self) -> None:
        registered = getattr(self, "_registered", True)
        super()._finish_construction()
        if registered:
            return
        if type(self).on_change is not GuiComponent.on_change:
            rt.R.gui_with_listeners.add(self)
        self._register_input()

    def _register_input(self) -> None:
        R = rt.R
        if self not in R.gui_mouse:
            R.gui_mouse.append(self)
        if self._wants_keyboard and self not in R.gui_keyboard:
            R.gui_keyboard.append(self)

    def _unregister_input(self) -> None:
        R = rt.R
        if self in R.gui_mouse:
            R.gui_mouse.remove(self)
        if self in R.gui_keyboard:
            R.gui_keyboard.remove(self)

    def set_visible(self, is_visible: bool) -> "GuiComponent":
        """Invisible components don't react to the mouse and keyboard."""
        super().set_visible(is_visible)
        if is_visible:
            self._register_input()
        else:
            self._unregister_input()
            self._mouse_over = False
            rt.update_cursor()
        return self

    def on_change(self, new_value: str) -> None:
        """Is called when the user has changed the component (button: "clicked", checkbox: "true"/"false",
        radio button: index of the selected button, text field: new text)."""

    def add_change_listener(self, listener) -> None:
        """listener.on_change(source, new_value) (e.g. a GuiChangeListener) or listener(source, new_value) (a
        function) is called when the user has changed the component."""
        if listener is None:
            return
        if not hasattr(listener, "on_change") and not callable(listener):
            raise TypeError("The listener needs a method on_change(source, new_value) or has to be a function.")
        self._listeners.append(listener)
        rt.R.gui_with_listeners.add(self)

    def _call_on_change(self, value: str) -> None:
        if type(self).on_change is not GuiComponent.on_change:
            self.on_change(value)
        for listener in list(self._listeners):
            if hasattr(listener, "on_change"):
                listener.on_change(self, value)
            else:
                listener(self, value)

    def get_width(self) -> float:
        return self._width * abs(self._scale_factor)

    def get_height(self) -> float:
        return self._height * abs(self._scale_factor)

    def _set_box(self, width: float, height: float, hit: list = None) -> None:
        self._width, self._height = width, height
        self._hit = hit or [(0.0, 0.0), (width, 0.0), (width, height), (0.0, height)]
        self._center = (width / 2, height / 2)
        self._geometry_changed()

    def _hover(self, inside: bool) -> None:
        if inside != self._mouse_over:
            self._mouse_over = inside
            rt.update_cursor()

    def _hover_cursor(self) -> str:
        return "pointer"

    def _on_mouse_event(self, kind: str, x: float, y: float) -> None:
        """Buttons, checkboxes and radio buttons: a click (press and release inside) changes them."""
        if not self._visible:
            return
        inside = self.contains_point(x, y)
        if kind == "mousedown":
            if inside:
                self._pressed = True
                self._redraw()
        elif kind == "mouseup":
            if inside and self._pressed:
                self._pressed = False
                self._redraw()
                self._clicked()
            elif self._pressed:
                self._pressed = False
                self._redraw()
        elif kind == "mouseleave":
            self._hover(False)
        elif kind == "mousemove":
            self._hover(inside)

    def _clicked(self) -> None:
        pass

    def destroy(self) -> None:
        self._mouse_over = False
        super().destroy()
        rt.update_cursor()

    def _after_copy(self, original: "GuiComponent") -> None:
        self._listeners = list(original._listeners)
        self._mouse_over = False
        self._pressed = False
        if self._listeners:
            rt.R.gui_with_listeners.add(self)

    def _draw_box(self, canvas, m, outline: list, fill, border, border_width: float) -> None:
        """background with the border inside (like the IDE's java GUI components)"""
        scale = m.uniform_scale()
        if fill is not None:
            canvas.fill_polygon(m.points(outline), multiply(fill, self._tint), self._fill_alpha)
        if border is not None and border_width > 0:
            canvas.stroke(m.points(outline), True, border_width * scale, multiply(border, self._tint),
                          self._border_alpha)


class GuiTextComponent(GuiComponent):
    """GUI component with text."""

    __slots__ = ("_text", "_fontsize", "_family", "_bold", "_italic", "_text_color")

    def __init__(self, fontsize: float, text: str, font_family: str = None):
        super().__init__()
        self._fontsize = float(fontsize) or 10.0
        self._text = str(text)
        self._family = font_family
        self._bold = False
        self._italic = False
        self._text_color = 0xffffff

    def set_text(self, text: str) -> None:
        self._text = str(text)
        self._layout()

    def get_text(self) -> str:
        return self._text

    def set_fontsize(self, fontsize: float) -> None:
        self._fontsize = float(fontsize) or 10.0
        self._layout()

    def get_fontsize(self) -> float:
        return self._fontsize

    def set_style(self, bold: bool, italic: bool) -> None:
        self._bold = bool(bold)
        self._italic = bool(italic)
        self._layout()

    def set_text_color(self, color) -> None:
        value = parse_color(color)[0]
        self._text_color = 0 if value is None else value
        self._style_changed()

    def _text_size(self, text: str = None) -> tuple:
        return text_size(self._text if text is None else text, self._fontsize, self._family, self._bold, self._italic)

    def _layout(self) -> None:
        """computes size and hit polygon"""

    def _draw_label(self, canvas, m, x: float, y: float, cache_name: str = "label", text: str = None,
                    color: int = None, clip_width: float = None) -> None:
        draw_text(canvas, m, self._cache.setdefault(cache_name, {}), self._text if text is None else text, x, y,
                  self._fontsize, self._family, self._bold, self._italic,
                  multiply(self._text_color if color is None else color, self._tint), self._fill_alpha,
                  clip_width=clip_width)


class Button(GuiTextComponent):
    """Button with top left corner (x, y). on_change gets "clicked"."""

    __slots__ = ()

    def __init__(self, x: float, y: float, fontsize: float, text: str, font_family: str = None):
        super().__init__(fontsize, text, font_family)
        self._border = 0x808080
        self._border_width = self._fontsize / 8
        self._fill = 0x0000ff
        self._set_local(Matrix(tx=float(x), ty=float(y)))
        self._layout()

    def _layout(self) -> None:
        padding = self._fontsize / 3
        w, h = self._text_size()
        self._set_box(w + 2 * padding, h + 2 * padding)

    def is_down(self) -> bool:
        """Is the mouse button pressed over the button?"""
        return self._pressed

    def _clicked(self) -> None:
        self._call_on_change("clicked")

    def _local_bounds(self):
        extra = self._height / 10 + self._border_width + 1
        return -extra, -extra, self._width + extra, self._height + extra

    def _draw(self, canvas, m) -> None:
        w, h = self._width, self._height
        n = max(2, curve_segments(h / 4 * m.uniform_scale(), 1.6))
        if self._pressed and self._fill is not None:
            extra = h / 10 + self._border_width
            highlight = rounded_rect_points(-extra, -extra, w + 2 * extra, h + 2 * extra, h / 4, n)
            canvas.fill_polygon(m.points(highlight), multiply(_lighten(self._fill, 0.4), self._tint), self._fill_alpha)
        bw = self._border_width if self._border is not None else 0
        outline = rounded_rect_points(bw / 2, bw / 2, w - bw, h - bw, h / 8, n)
        self._draw_box(canvas, m, outline, self._fill, self._border, bw)
        padding = self._fontsize / 3
        self._draw_label(canvas, m, padding, padding)

    def _describe(self) -> str:
        return f"{self._text!r}"


class _Toggle(GuiTextComponent):
    """Checkbox and RadioButton: box (width x width) with text to its right"""

    __slots__ = ("_box_width", "_distance", "_text_top", "_mark_color")

    def __init__(self, x: float, y: float, width: float, fontsize: float, text: str, font_family: str = None):
        super().__init__(fontsize, text, font_family)
        self._box_width = float(width)
        self._border = 0x808080
        self._border_width = self._box_width / 10
        self._fill = 0xffffff
        self._mark_color = 0x000000
        self._set_local(Matrix(tx=float(x), ty=float(y)))
        self._layout()

    def _layout(self) -> None:
        w = self._box_width
        text_width, text_height = self._text_size()
        font = get_font(self._family, self._bold, self._italic, max(1, round(self._fontsize)))
        self._distance = abs(font.get_descent()) * 3 * self._fontsize / max(1, round(self._fontsize)) or self._fontsize / 3
        self._text_top = (w - text_height) / 2
        overall = w + self._distance + text_width
        text_bottom = self._text_top + text_height
        hit = [(0, 0), (w, 0), (w + self._distance, self._text_top), (overall, self._text_top),
               (overall, text_bottom), (w + self._distance, text_bottom), (w, w), (0, w)]
        self._set_box(overall, max(w, text_height), [(float(px), float(py)) for px, py in hit])
        self._center = (overall / 2, w / 2)

    def _local_bounds(self):
        top = min(0.0, self._text_top) - self._border_width
        return -self._border_width, top, self._width + 1, max(self._box_width, self._text_top + self._height) + 1

    def _draw_label_part(self, canvas, m) -> None:
        self._draw_label(canvas, m, self._box_width + self._distance, self._text_top)


class Checkbox(_Toggle):
    """Checkbox with top left corner (x, y), box size width and text. on_change gets "true" or "false".
    Checkbox(x, y, width, fontsize, text, checked=False, font_family=None)"""

    __slots__ = ("_checked",)

    def __init__(self, x: float, y: float, width: float, fontsize: float, text: str, checked=False,
                 font_family: str = None):
        if isinstance(checked, str):
            checked, font_family = False, checked
        self._checked = bool(checked)
        super().__init__(x, y, width, fontsize, text, font_family)

    def set_cross_color(self, color) -> None:
        self._mark_color = parse_color(color, allow_none=False)[0]
        self._style_changed()

    def set_checked(self, checked: bool) -> None:
        self._checked = bool(checked)
        self._redraw()

    def is_checked(self) -> bool:
        return self._checked

    def _clicked(self) -> None:
        self._checked = not self._checked
        self._redraw()
        self._call_on_change("true" if self._checked else "false")

    def _draw(self, canvas, m) -> None:
        w = self._box_width
        bw = self._border_width if self._border is not None else 0
        n = max(2, curve_segments(w / 8 * m.uniform_scale(), 1.6))
        self._draw_box(canvas, m, rounded_rect_points(bw / 2, bw / 2, w - bw, w - bw, w / 8, n), self._fill,
                       self._border, bw)
        if self._checked:
            d = self._border_width * 3
            for line in (((d, d), (w - d, w - d)), ((w - d, d), (d, w - d))):
                canvas.stroke(m.points(line), False, self._border_width * 2 * m.uniform_scale(),
                              multiply(self._mark_color, self._tint), self._fill_alpha)
        self._draw_label_part(canvas, m)

    def _describe(self) -> str:
        return f"{self._text!r}, checked={self._checked}"


class RadioButton(_Toggle):
    """Radio button with top left corner (x, y), size width, text and index. Connected radio buttons (connect_to)
    can't be selected at the same time; on_change gets the index of the selected button.
    RadioButton(x, y, width, fontsize, text, index=0, font_family=None)"""

    __slots__ = ("_index", "_selected", "_others")

    def __init__(self, x: float, y: float, width: float, fontsize: float, text: str, index=0,
                 font_family: str = None):
        if isinstance(index, str):
            index, font_family = (font_family if isinstance(font_family, int) else 0), index
        self._index = int(index)
        self._selected = False
        self._others = []
        super().__init__(x, y, width, fontsize, text, font_family)

    def get_index(self) -> int:
        return self._index

    def set_index(self, index: int) -> None:
        self._index = int(index)

    def set_dot_color(self, color) -> None:
        self._mark_color = parse_color(color, allow_none=False)[0]
        self._style_changed()

    def connect_to(self, *other_buttons) -> None:
        """Connects the radio buttons: only one of them can be selected."""
        others = []
        for button in other_buttons:
            if isinstance(button, (list, tuple, set)):
                others.extend(button)
            else:
                others.append(button)
        for button in others:
            if button is not self and button not in self._others:
                self._others.append(button)
        group = [self] + self._others
        for button in group:
            button._others = [other for other in group if other is not button]

    def select(self) -> None:
        """Selects this radio button (the connected ones are deselected)."""
        self._selected = True
        self._redraw()
        for other in self._others:
            other._selected = False
            other._changed()

    def is_selected(self) -> bool:
        return self._selected

    def get_index_of_selected_radiobutton(self) -> int:
        """index of the selected button of the connected buttons, -1 if none is selected"""
        for button in [self] + self._others:
            if button._selected:
                return button._index
        return -1

    def get_text_of_selected_radiobutton(self) -> str:
        for button in [self] + self._others:
            if button._selected:
                return button._text
        return ""

    def _clicked(self) -> None:
        self.select()
        value = str(self._index)
        self._call_on_change(value)
        for other in list(self._others):
            other._call_on_change(value)

    def _after_copy(self, original: "RadioButton") -> None:
        super()._after_copy(original)
        self._others = []
        self._selected = False

    def _draw(self, canvas, m) -> None:
        w = self._box_width
        bw = self._border_width if self._border is not None else 0
        n = curve_segments(w / 2 * m.uniform_scale())
        self._draw_box(canvas, m, ellipse_points(w / 2, w / 2, (w - bw) / 2, (w - bw) / 2, n), self._fill,
                       self._border, bw)
        if self._selected:
            canvas.fill_polygon(m.points(ellipse_points(w / 2, w / 2, w / 6, w / 6, n)),
                                multiply(self._mark_color, self._tint), 1.0)
        self._draw_label_part(canvas, m)

    def _describe(self) -> str:
        return f"{self._text!r}, index={self._index}, selected={self._selected}"


class TextField(GuiTextComponent):
    """Input field with top left corner (x, y) and the given width. on_change gets the new text.
    Click into it to type; Ctrl+C/Ctrl+V copy and paste."""

    __slots__ = ("_padding", "_focus", "_selection_start", "_selection_end", "_scroll", "_selecting", "_stops",
                 "_cursor_visible", "_blink_time")

    def __init__(self, x: float, y: float, width: float, fontsize: float, caption: str = "", font_family: str = None):
        super().__init__(fontsize, caption, font_family)
        self._wants_keyboard = True
        self._padding = 8.0
        self._focus = False
        self._selection_start = self._selection_end = 0
        self._scroll = 0
        self._selecting = False
        self._cursor_visible = True
        self._blink_time = 0.0
        self._border = 0x808080
        self._border_width = self._fontsize / 10
        self._fill = 0xffffff
        self._text_color = 0x000000
        self._width = float(width)
        self._set_local(Matrix(tx=float(x), ty=float(y)))
        self._layout()

    def set_padding(self, padding: float) -> None:
        self._padding = float(padding)
        self._layout()

    def set_text(self, text: str) -> None:
        self._text = str(text)
        self._selection_start = self._selection_end = min(self._selection_end, len(self._text))
        self._layout()

    def _layout(self) -> None:
        text_height = self._text_size("Xg")[1]
        font_size = max(1, round(self._fontsize))
        font = get_font(self._family, self._bold, self._italic, font_size)
        factor = self._fontsize / font_size
        self._stops = [0.0] + [font.size(self._text[:i])[0] * factor for i in range(1, len(self._text) + 1)]
        self._set_box(self._width, text_height + 2 * self._padding)
        self._scroll_if_necessary()

    def _text_width(self) -> float:
        return max(1.0, self._width - 2 * self._padding)

    def _scroll_if_necessary(self) -> None:
        stops = self._stops
        position = self._selection_end
        while stops[position] - stops[self._scroll] < 0 and self._scroll > 0:
            self._scroll -= 1
        while stops[position] - stops[self._scroll] > self._text_width() and self._scroll < len(self._text):
            self._scroll += 1

    def _character_position(self, x: float) -> int:
        stops = self._stops
        offset = stops[self._scroll] - self._padding
        for i in range(len(stops) - 1):
            if x + offset <= (stops[i] + stops[i + 1]) / 2:
                return i
        return len(stops) - 1

    def _hover_cursor(self) -> str:
        return "text"

    def _on_mouse_event(self, kind: str, x: float, y: float) -> None:
        if not self._visible:
            return
        inside = self.contains_point(x, y)
        local_x = self._world_matrix().apply_inverse(x, y)[0]
        if kind == "mousedown":
            if inside:
                self._gain_focus()
                self._selecting = True
                self._selection_start = self._selection_end = self._character_position(local_x)
                self._show_cursor()
            elif self._focus:
                self._lose_focus()
        elif kind == "mouseup":
            self._selecting = False
        elif kind == "mouseleave":
            self._selecting = False
            self._hover(False)
        elif kind == "mousemove":
            if self._selecting:
                self._selection_end = self._character_position(local_x)
                self._scroll_if_necessary()
                self._redraw()
            self._hover(inside)

    def _gain_focus(self) -> None:
        for component in rt.R.gui_keyboard:
            if component is not self and getattr(component, "_focus", False):
                component._lose_focus()
        self._focus = True
        self._redraw()

    def _lose_focus(self) -> None:
        self._focus = False
        self._selecting = False
        self._redraw()

    def _show_cursor(self) -> None:
        self._cursor_visible = True
        self._blink_time = 0.0
        self._scroll_if_necessary()
        self._redraw()

    def _blink(self, dt_ms: float) -> None:
        if not self._focus:
            return
        self._blink_time += dt_ms
        if self._blink_time >= 500:
            self._blink_time = 0.0
            self._cursor_visible = not self._cursor_visible
            self._redraw()

    def _ordered_selection(self) -> tuple:
        return min(self._selection_start, self._selection_end), max(self._selection_start, self._selection_end)

    def _delete_selection(self) -> bool:
        start, end = self._ordered_selection()
        if start == end:
            return False
        self._text = self._text[:start] + self._text[end:]
        self._selection_start = self._selection_end = start
        return True

    def _edited(self) -> None:
        self._layout()
        self._show_cursor()
        self._call_on_change(self._text)

    def _insert(self, text: str) -> None:
        self._delete_selection()
        position = self._selection_end
        self._text = self._text[:position] + text + self._text[position:]
        self._selection_start = self._selection_end = position + len(text)
        self._edited()

    def _paste(self, text: str) -> None:
        if self._focus and text:
            self._insert(text.replace("\r", "").replace("\n", " "))

    def _on_key_down(self, key: str, shift: bool, ctrl: bool, alt: bool) -> None:
        if not self._focus or not self._visible:
            return
        self._selecting = False
        if ctrl and not alt and key.lower() == "c":
            start, end = self._ordered_selection()
            if start < end:
                ide_pygame_ctl.copyToClipboard(self._text[start:end])
        elif ctrl and not alt and key.lower() == "x":
            start, end = self._ordered_selection()
            if start < end:
                ide_pygame_ctl.copyToClipboard(self._text[start:end])
                self._delete_selection()
                self._edited()
        elif ctrl and not alt and key.lower() == "a":
            self._selection_start, self._selection_end = 0, len(self._text)
            self._show_cursor()
        elif ctrl and not alt and key.lower() == "v":
            pass    # the IDE sends the clipboard's content (see _paste)
        elif len(key) == 1:
            self._insert(key)
        elif key == "ArrowRight":
            self._selection_end = min(self._selection_end + 1, len(self._text))
            if not shift:
                self._selection_start = self._selection_end
            self._show_cursor()
        elif key == "ArrowLeft":
            self._selection_end = max(self._selection_end - 1, 0)
            if not shift:
                self._selection_start = self._selection_end
            self._show_cursor()
        elif key == "Home":
            self._selection_end = 0
            if not shift:
                self._selection_start = 0
            self._show_cursor()
        elif key == "End":
            self._selection_end = len(self._text)
            if not shift:
                self._selection_start = self._selection_end
            self._show_cursor()
        elif key == "Delete":
            if not self._delete_selection() and self._selection_end < len(self._text):
                position = self._selection_end
                self._text = self._text[:position] + self._text[position + 1:]
            self._edited()
        elif key == "Backspace":
            if not self._delete_selection() and self._selection_end > 0:
                position = self._selection_end
                self._text = self._text[:position - 1] + self._text[position:]
                self._selection_start = self._selection_end = position - 1
            self._edited()

    def _after_copy(self, original: "TextField") -> None:
        super()._after_copy(original)
        self._focus = False
        self._stops = list(original._stops)

    def _local_bounds(self):
        extra = self._border_width + 1
        return -extra, -extra, self._width + extra, self._height + extra

    def _draw(self, canvas, m) -> None:
        w, h, p = self._width, self._height, self._padding
        bw = self._border_width if self._border is not None else 0
        n = max(2, curve_segments(self._fontsize / 8 * m.uniform_scale(), 1.6))
        self._draw_box(canvas, m, rounded_rect_points(bw / 2, bw / 2, w - bw, h - bw, self._fontsize / 8, n),
                       self._fill, self._border, bw)
        stops = self._stops
        origin = stops[self._scroll]
        text_width = self._text_width()
        text_height = h - 2 * p
        start, end = self._ordered_selection()
        if start != end and self._focus:
            x0 = max(0.0, stops[start] - origin)
            x1 = min(text_width, stops[end] - origin)
            if x1 > x0:
                rect = [(p + x0, p), (p + x1, p), (p + x1, p + text_height), (p + x0, p + text_height)]
                canvas.fill_polygon(m.points(rect), multiply(0x8080ff, self._tint), 1.0)
        visible = self._text[self._scroll:]
        if visible:
            self._draw_label(canvas, m, p, p, text=visible, clip_width=text_width)
        if self._focus:
            focus = [(0, 0), (w, 0), (w, h), (0, h)]
            canvas.stroke(m.points(focus), True, max(bw, 1.0) * m.uniform_scale(), multiply(0x800000, self._tint), 1.0)
            if self._cursor_visible:
                x = p + stops[self._selection_end] - origin
                if 0 <= x - p <= text_width:
                    canvas.stroke(m.points([(x, p), (x, p + text_height)]),
                                  False, max(1.0, min(2.0, self._fontsize / 10)) * m.uniform_scale(), 0x000000, 1.0)

    def _describe(self) -> str:
        return f"{self._text!r}"
