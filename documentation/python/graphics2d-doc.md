# graphics2d: the Online-IDE graphics API for Python

`graphics2d` brings the 2D graphics library of the Online-IDE's Java programs (`World`, `Circle`, `Rectangle`,
`Sprite`, `Turtle`, `Group`, `Button`, ...; see [online-ide-graphics.md](online-ide-graphics.md)) to Python
programs. It is written in Python and draws with pygame (pygame-ce, which Pyodide provides), so it can be combined
with pygame.

```python
from graphics2d import *

class Ball(Circle):
    def __init__(self):
        super().__init__(400, 300, 30)
        self.set_fill_color("red")
        self.vx = 3

    def act(self):                      # called 30 times per second
        self.move(self.vx, 0)
        if self.get_center_x() > 770 or self.get_center_x() < 30:
            self.vx = -self.vx

    def on_mouse_down(self, x, y, button):
        self.set_fill_color(Color.random_color(100))

Ball()
Text(10, 10, 24, "Click the ball").set_fill_color("white")
```

The library is loaded automatically when a program imports it (it needs the Pyodide package `pygame-ce`, which is
then loaded as well). The graphics are shown in the IDE's graphics area, like the `World` of Java programs.

Contents:

1. [Execution model](#1-execution-model)
2. [From Java to Python](#2-from-java-to-python)
3. [API reference](#3-api-reference)
4. [Using graphics2d together with pygame](#4-using-graphics2d-together-with-pygame)
5. [Differences to the Java library and functionality that can't be built with pygame](#5-differences-to-the-java-library-and-functionality-that-cant-be-built-with-pygame)
6. [Implementation](#6-implementation)

## 1. Execution model

Java programs in the Online-IDE run in the IDE's own interpreter, which executes the main program, the `act()`
methods and the event methods as concurrent threads. A Python program is executed by Pyodide in a web worker, in a
single thread. graphics2d therefore has a game loop that does the work of the Java runtime's threads:

* **Shapes are shown immediately.** Every change (`move`, `set_fill_color`, new shape, ...) is shown with the next
  frame, at most 60 frames per second, also while the main program computes (like in Java, where the graphics are
  drawn while the program runs). Before the program waits (breakpoint, single step, slow execution speed, `input()`)
  the current state is shown.
* **The game loop** calls `act()` of all actors 30 times per second (`Actor.set_act_frequency`), dispatches keyboard,
  mouse and GUI events to `on_key_down`, `on_mouse_down`, `on_change`, ..., advances sprite animations and draws
  frames. It runs
  * while the main program waits: during `time.sleep()` and pygame's `Clock.tick()`,
  * **after the main program has ended, as long as there are actors**: objects with an `act` method or with
    keyboard or mouse methods, world mouse listeners, GUI components with change listeners, running sprite
    animations. Like a Java program, the program keeps running until it is stopped or until the last actor has
    been destroyed. `sys.exit()` ends it as well.
* Callbacks never interrupt the main program: while it computes without sleeping (busy loop) or waits for
  `input()`, actors don't act and events are queued. A program that needs both a main loop and actors calls
  `time.sleep()` in its loop.
* `time.sleep()` inside `act()` or an event method waits without calling further callbacks (the graphics are still
  updated), like a Java thread that sleeps in `act()`.
* Errors in `act()` or event methods end the program with a traceback, like other errors. Breakpoints, single steps
  and the debugger view work in `act()` and event methods as well.
* Pressed keys (`is_key_down`) and gamepads are updated immediately, also during a busy main loop.

## 2. From Java to Python

| Java | Python |
|---|---|
| `new Circle(100, 100, 50)` | `Circle(100, 100, 50)` |
| methods in camelCase: `setFillColor`, `getCenterX`, `moveTo` | snake_case: `set_fill_color`, `get_center_x`, `move_to` |
| enum constants `RepeatType.onceWithoutDestroying`, `ScaleMode.nearest_neighbour` | `RepeatType.once_without_destroying`, `ScaleMode.nearest_neighbour` (Python enums) |
| `Color.red`, `Color.blue` (named colors) | `Color.red`, `Color.blue` |
| overloaded methods (`rotate(angle)`, `rotate(angle, cx, cy)`) | one method with optional parameters (`rotate(angle, center_x=None, center_y=None)`) |
| `double[]`, `ArrayList<T>`, `T[]` | `list` (parameters accept any iterable; points as `[x1, y1, x2, y2, ...]` or `[(x1, y1), (x2, y2), ...]`) |
| `null` | `None` |
| `String`, `int`, `double`, `boolean` | `str`, `int`, `float`, `bool` |
| `RuntimeException` | `ValueError`, `TypeError`, `IndexError`, `RuntimeError` |
| overriding `act()` / `act(double deltaTime)` | `def act(self)` or `def act(self, delta_time)` (milliseconds) |
| `implements MouseListener` | subclass of `MouseListener` (or any object with `on_mouse_...` methods) |
| `implements GuiChangeListener` | subclass of `GuiChangeListener`, any object with `on_change(source, new_value)`, or a function `f(source, new_value)` |
| `CollisionPair` fields `shapeA`, `shapeB` | `shape_a`, `shape_b`; a pair can be unpacked: `for a, b in pairs:` |
| `Group<T>` | `Group`; behaves like a list: `len(group)`, `group[0]`, `for shape in group`, `shape in group` |

Methods which return `This` in Java (transformations, setters of `FilledShape`) return the shape, so calls can be
chained: `Circle(100, 100, 20).set_fill_color("red").move(10, 0)`.

Subclasses have to call `super().__init__(...)` in their constructor (otherwise a `TypeError` explains it). Like in
Java, the overridden methods (`act`, `on_key_down`, `on_mouse_down`, ...) are registered after the constructor of
the subclass has finished.

Colors can be given wherever a color is expected as
* `int` `0xRRGGBB`,
* string: a color name of the IDE (`"red"`, `"darkgreen"`, ...), `"#rrggbb"`, `"#rrggbbaa"`, `"#rgb"`,
  `"rgb(r, g, b)"`, `"rgba(r, g, b, a)"` (a from 0.0 to 1.0),
* `Color`,
* tuple/list `(r, g, b)` or `(r, g, b, a)` with values from 0 to 255, or a `pygame.Color` (like in pygame),
* `None` where it makes sense (no fill, no border).

Unknown color names raise a `ValueError` (Java silently uses red).

## 3. API reference

Coordinates are world coordinates: (0, 0) top left, x to the right, y downwards (as long as the world isn't
transformed). Angles are in degrees, positive angles turn counterclockwise on the screen.

### World

There's one world per run. It's created automatically (800 x 600) when the first shape or actor is created;
`World(width, height)` creates it or changes the size of the existing one.

| Method | |
|---|---|
| `World(width=800, height=600)` | create the world / resize the existing one |
| `World.get_world()` (static) | the world (error if there's none) |
| `set_background_color(color)` | |
| `set_cursor(css_cursor)` | `"default"`, `"pointer"`, `"crosshair"`, `"move"`, `"none"`, ... |
| `move(dx, dy)`, `rotate(angle, center_x, center_y)`, `scale(factor, center_x, center_y)`, `flip_y()` | transform the world (camera); static shapes (`Shape.set_static`) stay where they are |
| `set_coordinate_system(left, top, width, height)` | show this part of the world |
| `follow(shape, margin, x_min, x_max, y_min, y_max)`, `follow(shape, margin_top, margin_right, margin_bottom, margin_left, x_min, x_max, y_min, y_max)` | move the world so that the shape stays visible (call it in `act`) |
| `get_left()`, `get_top()`, `get_width()`, `get_height()` | visible area (rounded) |
| `get_all_shapes()` | list of the shapes that don't belong to a group |
| `World.clear()` (static) | destroy all shapes |
| `get_default_group()`, `set_default_group(group)` | shapes created afterwards are added to this group |
| `add_mouse_listener(listener)`, `remove_mouse_listener(listener)` | listener gets all mouse events of the graphics area |
| `lock_pointer()`, `unlock_pointer()` | pointer lock: `on_mouse_move` of mouse listeners and shapes gets movements (dx, dy) |
| `get_surface()` | pygame's display surface (Python only) |
| `draw(surface=None, clear=False)` | draw the shapes onto a pygame surface (Python only, see section 4) |

### Actor

Base class of objects which act and react to the keyboard (all shapes are actors).

| Method | |
|---|---|
| `act(self)` / `act(self, delta_time)` | override: called 30 times per second; `delta_time`: milliseconds since the last call |
| `on_key_down(self, key)`, `on_key_up(self, key)` | override: key pressed/released; `key` like the browser's `KeyboardEvent.key`: `"a"`, `"A"`, `" "`, `"ArrowLeft"`, `"Enter"`, `"Escape"`, `"F1"`, ... |
| `on_key_typed(self, key)` | override: key typed (repeats while the key is held down); named keys get modifier prefixes: `"[shift]+ArrowLeft"` |
| `is_key_down(key)`, `is_key_up(key)` | key state (case doesn't matter) |
| `is_acting()`, `stop_acting()`, `restart_acting()` | |
| `destroy()`, `is_destroyed()` | |
| `is_gamepad_connected(index)`, `is_gamepad_button_down(index, button)`, `get_gamepad_axis_value(index, axis)` | |
| `Actor.set_act_frequency(hz)` (static) | |

### Shape

| Method | |
|---|---|
| `move(dx, dy)`, `move_to(x, y)`, `set_x(x)`, `set_y(y)` | `move_to` moves the center (`Rectangle`, `RoundedRectangle`: the top left corner; `Text`: the anchor point; `Turtle`: the turtle) |
| `rotate(angle, center_x=None, center_y=None)`, `set_angle(angle)`, `get_angle()` | rotation around the center or a given point |
| `scale(factor, center_x=None, center_y=None)`, `set_scale(scale)`, `get_scale_factor()` | |
| `mirror_x()`, `mirror_y()` | |
| `define_direction(angle)`, `forward(distance)` | move in a direction (0: right, 90: up) |
| `get_center_x()`, `get_center_y()`, `define_center(x, y)`, `define_center_relative(x, y)` | the center used by `rotate`, `scale`, `move_to` |
| `get_top_left_x()`, `get_top_left_y()` | where the top left corner of the untransformed shape is now |
| `contains_point(x, y)` | |
| `is_outside_view()` | |
| `set_visible(b)`, `is_visible()`, `Shape.set_default_visibility(b)` (static) | |
| `set_static(b)` | not affected by world transformations (score display, ...) |
| `bring_to_front()`, `send_to_back()` | drawing order (within the group) |
| `tint(color)` | multiply the colors (`None`/`0xffffff`: no tint) |
| `collides_with(shape)`, `collides_with_any_shape()`, `collides_with_fill_color(color)` | |
| `get_colliding_shapes(group_or_list)` | shapes of a group or any iterable that collide with this shape |
| `get_first_colliding_shape()`, `get_first_colliding_sprite(image_index=-1)` | search all shapes of the world (`-1`: any image) |
| `direction_relative_to(shape)` | `Direction.top/right/bottom/left`, takes the last movement into account |
| `move_back_from(shape, keep_colliding=False)` | undo the last movement until the shapes don't collide (or just touch) |
| `set_hit_polygon(points)` | polygon for collisions and mouse events (world coordinates) |
| `on_mouse_down(self, x, y, button)`, `on_mouse_up(...)`, `on_mouse_move(self, x, y)`, `on_mouse_enter(...)`, `on_mouse_leave(...)` | override; button 0 left, 1 middle, 2 right |
| `start_tracking_every_mouse_movement()`, `stop_tracking_every_mouse_movement()` | mouse methods are called for all movements (drag and drop) |
| `react_to_mouse_events_when_invisible(b)` | |
| `copy()` | copy at the same position (a copy of a subclass object is an object of the subclass with copied attributes) |
| `get_world()` | |

### FilledShape

`set_fill_color(color, alpha=None)`, `get_fill_color()` (`Color` or `None`), `get_fill_color_as_int()`,
`set_border_color(color, alpha=None)`, `get_border_color()`, `get_border_color_as_int()`,
`set_border_width(width)`, `get_border_width()`, `set_alpha(alpha)`, `get_alpha()`,
`FilledShape.set_default_fill_color(color, alpha=None)`, `FilledShape.set_default_border(width, color, alpha=None)`
(static: for shapes created afterwards; initially fill `0x8080ff`, no border).

### Geometric shapes

| Class | Constructor | Further methods |
|---|---|---|
| `Circle` | `Circle(mx=50, my=50, r=50)` | `set_radius`, `get_radius` |
| `Ellipse` | `Ellipse(mx=200, my=100, rx=100, ry=50)` | `set_radius_x/y`, `get_radius_x/y` |
| `Rectangle` | `Rectangle(left=0, top=0, width=100, height=100)` | `set_width/height`, `get_width/height`, `move_to` (top left corner) |
| `RoundedRectangle` | `RoundedRectangle(left=0, top=0, width=100, height=100, radius=10)` | as `Rectangle`, `get_radius` |
| `Polygon` | `Polygon(close_and_fill=True, *coordinates)`: `Polygon(True, 0, 0, 100, 0, 50, 80)`, `Polygon(False, [(0, 0), (100, 0)])`; `Polygon()`: hexagon; `Polygon(shape)`: outline of a shape (convex hull of a group) | `add_point(x, y)`, `add_points(points)`, `set_points(points)`, `insert_point(x, y, index)`, `move_point_to(x, y, index)`, `get_points()`, `open()`, `close()` |
| `Triangle` | `Triangle(x1, y1, x2, y2, x3, y3)` | `set_points(x1, y1, x2, y2, x3, y3)` |
| `Line` | `Line(x1=0, y1=0, x2=100, y2=100)` (white, width 10: border color and width) | `set_points(x1, y1, x2, y2)` |
| `Arc` | `Arc(mx, my, inner_radius, outer_radius, start_angle, end_angle)` | `set_/get_inner_radius`, `set_/get_outer_radius`, `set_/get_start_angle`, `set_/get_end_angle` |
| `Sector` | `Sector(mx, my, radius, start_angle, end_angle)` | `set_/get_radius`, `set_/get_start_angle`, `set_/get_end_angle`, `draw_radii(b)` |

`Polygon(False, ...)` is a polyline: it isn't filled (blue border); `close()` adds the closing line.

### Text

`Text(x=0, y=0, font_size=24, text="Text", font_family=None)`: `(x, y)` is the top left corner (see
`set_alignment`). The fill color is the text color, the border is drawn around the letters.
`set_text(text)` (numbers are converted), `get_text()`, `set_fontsize(size)`, `get_fontsize()`,
`set_alignment(Alignment.left/center/right)`, `set_style(bold, italic)`, `get_width()`, `get_height()`,
`move_to(x, y)` (anchor point). Texts may contain line breaks (`"\n"`).

Fonts: Roboto; font families containing `mono`, `courier`, `consol` or `code` use Roboto Mono (each regular, bold,
italic, bold italic).

### Turtle

`Turtle(x=100, y=200, show_turtle=True)`: `forward(length)`, `back(length)`, `turn(angle)`, `pen_up()`, `pen_down()`,
`set_angle(angle)` (heading), `get_turtle_angle()`, `move_to(x, y)` (without drawing), `get_x()`, `get_y()`,
`get_last_segment_length()`, `close_and_fill(b)`, `show_turtle(b)`, `clear()`,
`collides_with_border_color(color)`, `collides_with(shape)`. The pen color and width are the border color and width
(default white, 2) at the time a line is drawn.

### Group

`Group(*shapes)`: `add(*shapes)`, `remove(shape_or_index)`, `get(index)`, `index_of(shape)`, `size()`, `empty()`
(members stay in the world), `destroy_all_children()`, `destroy()` (with members), `copy()` (with copies of the
members), `render_as_static_bitmap()`, `get_colliding_shapes(shape)`,
`get_collision_pairs(other_group, max_one_collision_per_shape=False)` (list of `CollisionPair`), `collides_with`,
`contains_point`, plus `len()`, `[]`, iteration and `in`.

### Sprite and TileImage

* `Sprite(x, y, SpriteLibrary.Ship_1, index=0, scale_mode=ScaleMode.nearest_neighbour)`: image of the IDE's
  sprite libraries (or of the workspace's sprite libraries, sprite manager), centered at (x, y).
* `Sprite(x, y, surface)`: any `pygame.Surface` (Python only).
* `Sprite(shape, scale_mode=None)`: image of a shape or group.

`set_image(library_or_surface, index=0)`, `set_image_index(index)`, `get_image_index()`, `get_image()` (a copy as
`pygame.Surface`), `get_width()`, `get_height()`, `set_alpha(alpha)`, `get_alpha()`,
`play_animation(indices, repeat_type, images_per_second)` or
`play_animation(from_index, to_index, repeat_type, images_per_second)` (`RepeatType.once`,
`once_without_destroying`, `loop`, `back_and_forth`), `pause_animation()`, `resume_animation()`,
`stop_animation()`, `set_as_background_image()`, `make_tiling(width, height, gap_x=0, gap_y=0)`,
`get_tile_image()` → `TileImage` with `move(dx, dy)`, `scale(factor)`, `mirror_x()`, `mirror_y()` (scrolling
backgrounds), `get_pixel_color(x, y)`, `get_pixel_alpha(x, y)`.

The hit polygon of a library image is the convex hull of its visible pixels (at most 16 corners).

### Bitmap

`Bitmap(resolution_x, resolution_y, left, top, display_width, display_height)`:
`set_color(x, y, color, alpha=None)`, `fill_all(color, alpha=None)`, `get_color(x, y)` (`Color`),
`get_color_as_int(x, y)`, `get_alpha(x, y)`, `is_color(x, y, color)`, `get_resolution_x()`, `get_resolution_y()`,
`screen_coordinates_to_bitmap_coordinates(x, y)` (`Position`), `download_as_png_file(filename)`,
`get_surface()` and `update()` (draw on the pixels with pygame, Python only).

### GUI components

All are `FilledShape`s (transformations, colors, collisions work as for other shapes). Override
`on_change(self, new_value)` or register listeners with `add_change_listener(listener)`; `get_width()`,
`get_height()`. Text components: `set_text`, `get_text`, `set_fontsize`, `get_fontsize`, `set_style(bold, italic)`,
`set_text_color(color)`.

| Class | Constructor | `on_change` gets | Further methods |
|---|---|---|---|
| `Button` | `Button(x, y, fontsize, text, font_family=None)` | `"clicked"` | `is_down()` |
| `Checkbox` | `Checkbox(x, y, width, fontsize, text, checked=False, font_family=None)` | `"true"`/`"false"` | `set_checked(b)`, `is_checked()`, `set_cross_color(color)` |
| `RadioButton` | `RadioButton(x, y, width, fontsize, text, index=0, font_family=None)` | index of the selected button | `connect_to(*buttons)`, `select()`, `is_selected()`, `get_index()`, `set_index(i)`, `get_index_of_selected_radiobutton()`, `get_text_of_selected_radiobutton()`, `set_dot_color(color)` |
| `TextField` | `TextField(x, y, width, fontsize, caption="", font_family=None)` | the text | `set_padding(p)`; editing: click, arrow keys (with shift: selection), Home, End, Backspace, Delete, Ctrl+A, Ctrl+C, Ctrl+X, Ctrl+V |

### Color, Position, enumerations

* `Color(red, green, blue, alpha=1.0)`: `get_red()`, `get_green()`, `get_blue()`, `get_alpha()` (also attributes
  `r`, `g`, `b`, `alpha`), `to_int()`, `str(color)` → `"#rrggbb"`, `==` compares red, green and blue; static
  `random_color(min_brightness=None, max_brightness=None)`, `from_rgb`, `from_rgba`, `from_hsl`, `from_hsla`;
  named colors `Color.red`, ... Colors can't be changed. A `Color` is the sequence `(r, g, b, a)` (a from 0 to
  255), so pygame accepts it as color.
* `Position(x, y)`: attributes `x`, `y`, unpackable.
* `Direction`, `Alignment`, `RepeatType`, `ScaleMode`; `SpriteLibrary` (the sprite libraries, see `spritelibrary`).
* `MouseListener`, `GuiChangeListener`: base classes with empty methods.

## 4. Using graphics2d together with pygame

graphics2d draws into pygame's display surface (`pygame.display.set_mode` is called by `World`), so both can be
mixed:

* **pygame images as shapes**: `Sprite(x, y, surface)` shows a `pygame.Surface` with all shape features
  (transformations, collisions with a hit polygon from the visible pixels, mouse events); `Bitmap.get_surface()`
  can be drawn on with pygame (call `update()` afterwards).
* **Colors**: graphics2d accepts pygame colors (tuples, `pygame.Color`), and pygame accepts `Color` objects.
* **pygame game loop with graphics2d shapes**: as soon as the program shows frames itself
  (`pygame.display.flip()`/`update()`) or calls `world.draw()` for the display, graphics2d doesn't draw automatically
  anymore. `world.draw()` draws the shapes at the point the program wants (e.g. on a background drawn with
  pygame, below a HUD drawn with pygame). Actors still act: the game loop runs during `clock.tick()` (and when a
  frame is shown and an act step is due).

```python
import pygame
from graphics2d import *

pygame.init()
screen = pygame.display.set_mode((800, 600))
world = World(800, 600)                    # uses the display
ship = Sprite(400, 500, SpriteLibrary.Ship_1, 0)
clock = pygame.time.Clock()
while True:
    for event in pygame.event.get():
        pass
    keys = pygame.key.get_pressed()
    if keys[pygame.K_LEFT]:
        ship.move(-5, 0)
    screen.fill((0, 0, 40))
    world.draw()                           # graphics2d's shapes
    pygame.draw.circle(screen, Color.yellow, (50, 50), 20)   # pygame on top
    pygame.display.flip()
    clock.tick(60)
```

* **Input**: graphics2d and pygame get the same keyboard and mouse input; graphics2d doesn't take events from
  pygame's event queue. If a program never fetches pygame events, the queue is emptied regularly.
* `world.draw(surface, clear=True)` draws into any surface (e.g. an offscreen image); `world.get_surface()` returns
  the display.

## 5. Differences to the Java library and functionality that can't be built with pygame

### Not possible (or only approximated) with pygame / in the Python engine

1. **No concurrency.** Java runs `act()`, event methods and the main program as interleaved threads. Python runs
   in one thread; graphics2d calls `act()` and event methods only while the main program sleeps (`time.sleep`,
   pygame's `Clock.tick`) or after it has ended (section 1). A busy main loop or a pending `input()` stops the
   actors and delays events. Preemptive scheduling would need threads, which Pyodide doesn't have in a way that
   could call into the program (and `sys.settrace`-based interleaving would make every program much slower).
2. **Fonts.** The python engine runs in a web worker without access to the browser's fonts, and pygame can only
   use font files. graphics2d ships Roboto and Roboto Mono (regular, bold, italic, bold italic); other font
   families (`"Arial"`, `"Times New Roman"`, ...) are replaced by Roboto.
3. **Rendering speed.** PixiJS draws on the graphics card (WebGL); pygame draws with the CPU in WebAssembly.
   graphics2d caches the image of every shape and redraws it only when its look, size or rotation changes
   (circles even keep it when rotated), and uses SDL's run length encoding for transparent images. A scene with
   200 shapes and 50 sprites takes about 6 ms per frame, but shapes that rotate or change every frame cost about
   0.3 ms each, large ones more. Very large scenes (thousands of changing shapes) are slower than in Java.
4. **Antialiasing.** pygame's antialiasing (gfxdraw) destroys the alpha channel of transparent surfaces, so shapes
   are drawn at 2-4 times the resolution and scaled down (supersampling). The result looks like PixiJS's
   antialiasing, but shapes snap to whole pixels (cached images are blitted at integer positions), so very slow
   movements are less smooth than in Java.
5. **Images under shearing transformations.** pygame can scale, mirror and rotate images, but not shear them.
   A shear occurs when an image (sprite, text, bitmap) is rotated inside a world (or group) that is scaled
   non-uniformly (`set_coordinate_system` with different x and y factors). The shear is ignored for images;
   geometric shapes are transformed exactly.
6. **Joins of thick lines** are mitered up to a miter limit of 4 and beveled beyond (PixiJS: limit 10), line ends
   are butt caps.
7. **Mouse positions** are whole pixels of the display (the IDE sends pixel positions to the engine), Java gets
   fractional positions. The coordinate display below the graphics area shows display pixels, not world
   coordinates, when the world has been moved or scaled.
8. **Pointer lock** needs a click into the graphics area (browsers only lock the pointer after a user gesture; the
   request comes from the worker, so it is repeated with the next click).
9. **Gamepads**: SDL's joystick support doesn't work in a web worker; the IDE polls the browser's gamepads and
   sends their state to the engine (`is_gamepad_...` work as in Java, pygame's joystick module doesn't).
10. **Clipboard**: the engine can't access the clipboard. Text fields copy via a message to the IDE; Ctrl+V asks
    the browser for the clipboard's text (the browser may ask the user for permission).
11. **Key names**: Java gets the browser's `KeyboardEvent.key`. The engine gets SDL key codes and the typed
    character and reconstructs the name: letters, digits, symbols, `"ArrowLeft"`, `"Enter"`, `"Escape"`, `"Shift"`,
    `"Control"`, `"Alt"`, `"F1"`, ... are identical; AltGr is reported as `"Alt"`, Ctrl+letter as lower case letter.
12. **Group effects**: PixiJS containers could pass tint and alpha on to their children; graphics2d's groups don't
    have own colors (as in the Java API).

### Deliberate deviations from the Java implementation

* Snake_case names and Python idioms (section 2).
* `on_key_down` is called once per key press; `on_key_typed` is called when a key is pressed and repeated while it
  is held down (Java calls it when the key is released).
* The program keeps running while sprite animations play (Java: an animation freezes when the main program ends
  without actors).
* Fixed inconsistencies of the Java implementation: `get_first_colliding_sprite` also finds sprites with image
  index 0 (`-1` means any image); the hit polygons of `Arc` and `Sector` match what is drawn; `get_top_left_x/y`
  don't depend on `define_center`; `move_to` of shapes in rotated groups moves to the given world position;
  `contains_point`, `is_outside_view` and collisions use world coordinates also when the world has been moved;
  the hit polygon of `Bitmap` covers the bitmap; `Text.set_alignment(center/right)` also moves the text's center;
  `Turtle(x, y, show_turtle)` respects `show_turtle`; `Turtle.move_to`, `get_x`, `get_y` use world coordinates.
* `Polygon(False, ...)` isn't filled (in Java the fill color filled the open polygon as well).
* `Line`, open polygons and unfilled turtles: `contains_point` tests the distance to the line (half the line
  width), so mouse events work for lines.
* `Bitmap.copy()` copies the pixels (Java: copies share them); `Bitmap.get_color` returns the pixel's alpha.
* `Sprite.get_pixel_color/alpha` read the pixel of the (unrotated) image at the scaled position.
* `World(width, height)` for an existing world resets the world's transformation.
* `copy()` of an object of a subclass returns an object of the subclass (Java: of the library class).
* Illegal arguments (unknown color names, wrong indices) raise exceptions.

## 6. Implementation

### Files

| File | Content |
|---|---|
| `src/compiler/python/runtime/graphics/*.py` | the package `graphics2d` (installed into Pyodide's file system as `/home/pyodide/.ide/graphics2d/` by `PythonEngine.#installHelperModules`, `import.meta.glob`) |
| `__init__.py` | public API, adapter functions for `ide_runner.py` |
| `_runtime.py` | state of the run (`R`), game loop (`run`, `tick`), frames (`changed`, `present`), input (`_on_input`, `dispatch_events`), registration of actors and listeners, IDE adapter (`begin_run`, `after_main`, `end_run`) |
| `_geometry.py` | `Matrix` (semantics of `PIXI.Matrix`), polygon tests, convex hull, clipping |
| `_render.py` | `Canvas`: drawing primitives (polygons, strokes with miter joins, transformed images), supersampling, RLE acceleration |
| `_color.py` | `Color`, color parsing, enumerations |
| `_shape.py` | `Actor`, `Shape`, `FilledShape`, metaclass for the registration after construction, cached drawing |
| `_shapes.py` | geometric shapes |
| `_group.py`, `_sprite.py`, `_text.py`, `_turtle.py`, `_gui.py`, `_world.py` | the other classes |
| `src/compiler/python/languageserver/Graphics2dStub.ts` | stub for the language server (completion, hover, type checks), documentation from the Java library (`JRC`) |
| `src/test/python/Graphics2dTest.py` | tests |

### Design

* **Transformations** work like in the Java library: every shape has a local matrix relative to its group (or the
  world), the world matrix of a shape is the product of the matrices of its groups and its own; the world's stage
  matrix (camera) maps world coordinates to display pixels. Geometry and hit polygons are given in local
  coordinates; world matrices, transformed hit polygons and bounds are cached and invalidated on changes (for
  groups recursively).
* **Drawing**: `World._render` draws all shapes in order (groups recursively). A geometric shape (and a GUI
  component) is drawn into a cached transparent image (supersampled), which is only redrawn when its key changes
  (the linear part of the matrix; for circles only the scale) or when geometry or style change (`_cache` is
  cleared); otherwise it's blitted. Sprites, texts and bitmaps cache their transformed images; text is rendered in
  the size it has on the screen. A turtle draws new lines incrementally on a layer of its own.
* **Frames**: `rt.changed()` marks the world as changed and presents a frame if the last one is older than 1/60 s
  and the IDE can show a new one (`ide_pygame_ctl.readyForFrame`); `ide_pygame.present_display()` sends the display
  to the IDE (`PygameScreen`).
* **Integration with the python runtime**:
  * `ide_base.SLEEP_HOOK`: `time.sleep` (and pygame's clock) run graphics2d's game loop while they wait;
    `ide_base.wait()` is the plain waiting.
  * `ide_base.BEFORE_WAIT_HOOKS` (called by `ide_base.before_wait`: pause, paced mode, input, sleep, periodic
    yield in mode "jspi"): the current state is shown.
  * `ide_runner.py`: adapters `graphics2d` and `ide_pygame` (`begin_run`, `end_run`; graphics2d first, because
    pygame is shut down afterwards), `after_main` keeps the program running while there are actors.
  * `ide_pygame.INPUT_LISTENERS` receive the IDE's raw input events, `ide_pygame.USER_PRESENT_LISTENERS` are
    informed when the program calls `pygame.display.flip/update` (switch to manual drawing). pygame events which
    nobody fetches are dropped (`S.events_used`).
* **Engine services** (`PygameEngineSupport`, JavaScript module `ide_pygame_ctl`): `canShowFrames`, `namedColors`
  (the IDE's `ColorHelper`), `font(name)` (font files from `assets/fonts`, read synchronously like the
  spritesheet, see `GRAPHICS2D_FONTS` in `PythonProtocol.ts`), `setCursor`, `setPointerLock`, `copyToClipboard`,
  `download`. Messages to the main thread: `pygameCursor`, `pygamePointerLock`, `clipboard`, `download`
  (`PythonRuntime`, `PygameScreen`).
* **Additional input events** (`PygameEventQueue.ts`, not turned into pygame events): `MouseMoveRelative` (pointer
  lock), `GamepadButton`, `GamepadAxis`, `GamepadConnected` (`PygameScreen` polls `navigator.getGamepads()`),
  `Paste`.
* Objects keep their internal state in `__slots__`, so the debugger view shows only the attributes a program
  defines in its subclasses; `__repr__` describes shapes (`Circle(center=(100, 100), radius=50)`).
