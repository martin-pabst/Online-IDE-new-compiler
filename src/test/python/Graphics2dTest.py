"""::
graphics2d: world, shapes, transformations
"""
from graphics2d import *

world = World(800, 600)
assert World.get_world() is world
assert World(400, 300) is world
assert world.get_width() == 400 and world.get_height() == 300
world = World(800, 600)

c = Circle(100, 100, 50)
assert c.get_center_x() == 100 and c.get_center_y() == 100
assert c.get_radius() == 50
c.move(10, 20)
assert (c.get_center_x(), c.get_center_y()) == (110, 120)
c.scale(2)
assert abs(c.get_radius() - 100) < 1e-9
assert c.contains_point(110, 210) and not c.contains_point(110, 225)
c.move_to(400, 300)
assert abs(c.get_center_x() - 400) < 1e-9 and abs(c.get_center_y() - 300) < 1e-9

r = Rectangle(10, 20, 100, 50)
assert (r.get_center_x(), r.get_center_y()) == (60, 45)
assert r.get_width() == 100 and r.get_height() == 50
r.rotate(90)
# counterclockwise around the center: the top left corner moves to the bottom left
assert abs(r.get_top_left_x() - 35) < 1e-9 and abs(r.get_top_left_y() - 95) < 1e-9
assert r.get_angle() == 90
r.move_to(0, 0)
assert abs(r.get_top_left_x()) < 1e-9 and abs(r.get_top_left_y()) < 1e-9

s = Shape.__subclasses__()
assert FilledShape in s

e = Ellipse(200, 100, 100, 50)
assert e.contains_point(290, 100) and not e.contains_point(200, 160)
assert repr(e).startswith("Ellipse(")
assert world.get_all_shapes() == [c, r, e]
e.destroy()
assert e.is_destroyed() and world.get_all_shapes() == [c, r]
World.clear()
assert world.get_all_shapes() == []

"""::
graphics2d: collisions
"""
from graphics2d import *

a = Circle(100, 100, 50)
b = Circle(180, 100, 31)
assert a.collides_with(b) and b.collides_with(a)
b.move(2, 0)
assert not a.collides_with(b)
r = Rectangle(140, 60, 100, 20)
assert a.collides_with(r) and r.collides_with(a)
line = Line(0, 0, 10, 10)
assert not line.collides_with(a)
line.set_points(0, 0, 300, 300)
assert line.collides_with(a)
assert a.get_colliding_shapes([b, r, line]) == [r, line]
assert a.collides_with_any_shape()
r.set_fill_color("red")
assert a.collides_with_fill_color("red") and a.collides_with_fill_color(0xff0000)
assert not a.collides_with_fill_color(Color.blue)
group = Group(b, r)
assert len(group) == 2 and group[0] is b and r in group
assert a.collides_with(group) and group.collides_with(a)
assert group.get_colliding_shapes(a) == [r]
pairs = Group(a).get_collision_pairs(group)
assert [(p.shape_a, p.shape_b) for p in pairs] == [(a, r)]
a.move(1000, 0)
assert not a.collides_with_any_shape()

"""::
graphics2d: groups keep the world position of their shapes
"""
from graphics2d import *

r1 = Rectangle(0, 0, 100, 100)
r2 = Rectangle(200, 0, 100, 100)
g = Group(r1, r2)
assert (g.get_center_x(), g.get_center_y()) == (150, 50)
g.rotate(180)
assert abs(r1.get_center_x() - 250) < 1e-9 and abs(r1.get_center_y() - 50) < 1e-9
g.remove(r1)
assert abs(r1.get_center_x() - 250) < 1e-9
assert r1 in World.get_world().get_all_shapes()
g.add(r1)
g.move(10, 0)
assert abs(r1.get_center_x() - 260) < 1e-9
copy = g.copy()
assert len(copy) == 2 and abs(copy[0].get_center_x() - g[0].get_center_x()) < 1e-9
g.destroy()
assert r1.is_destroyed() and r2.is_destroyed()

"""::
graphics2d: drawing (World.draw)
{"expectedOutput": "(255, 0, 0)\n(0, 0, 255)\n(0, 0, 0)\n"}
"""
import pygame
from graphics2d import *

world = World(200, 100)
world.set_background_color("black")
c = Circle(50, 50, 30)
c.set_fill_color("red")
r = Rectangle(120, 20, 50, 50)
r.set_fill_color(0x0000ff)
r.set_border_color("white")
r.set_border_width(4)
surface = pygame.Surface((200, 100))
world.draw(surface, clear=True)
print(tuple(surface.get_at((50, 50)))[:3])
print(tuple(surface.get_at((145, 45)))[:3])
print(tuple(surface.get_at((5, 5)))[:3])
assert tuple(surface.get_at((120, 45)))[:3] == (255, 255, 255)

"""::
graphics2d: act() is called while the program sleeps and after its main code
{"expectedOutput": "acting True\nended 20\n"}
"""
import time
from graphics2d import *


class Mover(Circle):
    def __init__(self):
        super().__init__(100, 100, 10)
        self.count = 0
        self.times = []

    def act(self, delta_time):
        self.count += 1
        self.times.append(delta_time)
        self.move(1, 0)
        if self.count == 20:
            self.destroy()
            print("ended", self.count)


class Counter(Actor):
    def __init__(self):
        super().__init__()
        self.count = 0

    def act(self):
        self.count += 1
        if self.count >= 3:
            self.stop_acting()


Actor.set_act_frequency(100)
mover = Mover()
counter = Counter()
time.sleep(0.1)
print("acting", 3 <= mover.count < 20 and counter.count == 3)
assert not counter.is_acting()
counter.destroy()
assert all(0 < t < 100 for t in mover.times), mover.times

"""::
graphics2d: keyboard
{"expectedOutput": "down a\ntyped a\ntyped [shift]+ArrowLeft\nup a\n"}
"""
import time
import pygame
import ide_pygame
from graphics2d import *


class Keys(Actor):
    def on_key_down(self, key):
        if key == "a":
            print("down", key)

    def on_key_up(self, key):
        if key == "a":
            print("up", key)
            self.destroy()

    def on_key_typed(self, key):
        if key != "Shift":
            print("typed", key)


actor = Keys()
K = ide_pygame
ide_pygame.handle_input([K.KEY_DOWN, pygame.K_a, 4, ord("a"), 0])
assert actor.is_key_down("A") and actor.is_key_down("a") and not actor.is_key_up("a")
ide_pygame.handle_input([K.KEY_DOWN, pygame.K_LSHIFT, 225, 0, 0, K.KEY_DOWN, pygame.K_LEFT, 80, 0, 0,
                         K.KEY_UP, pygame.K_LEFT, 80, 0, 0, K.KEY_UP, pygame.K_LSHIFT, 225, 0, 0])
time.sleep(0.05)
ide_pygame.handle_input([K.KEY_UP, pygame.K_a, 4, 0, 0])
assert actor.is_key_up("a")

"""::
graphics2d: mouse events of shapes and mouse listeners
{"expectedOutput": "enter\ndown 0 200 150\nlistener down 200 150 0\nup\nleave\n"}
"""
import time
import ide_pygame
from graphics2d import *


class Target(Rectangle):
    def on_mouse_enter(self, x, y):
        print("enter")

    def on_mouse_leave(self, x, y):
        print("leave")
        self.destroy()

    def on_mouse_down(self, x, y, button):
        print("down", button, round(x), round(y))

    def on_mouse_up(self, x, y, button):
        print("up")


class Listener(MouseListener):
    def on_mouse_down(self, x, y, button):
        print("listener down", round(x), round(y), button)


world = World(800, 600)
target = Target(100, 100, 200, 100)
listener = Listener()
world.add_mouse_listener(listener)
K = ide_pygame
ide_pygame.handle_input([K.MOUSE_MOVE, 200, 150, 0, 0, K.MOUSE_DOWN, 200, 150, 1, 0, K.MOUSE_UP, 200, 150, 1, 0,
                         K.MOUSE_MOVE, 500, 500, 0, 0])
time.sleep(0.1)
world.remove_mouse_listener(listener)

"""::
graphics2d: world transformation (camera) and static shapes
"""
from graphics2d import *

world = World(800, 600)
hud = Text(10, 10, 20, "Score")
hud.set_static(True)
world.move(-100, -50)
assert (world.get_left(), world.get_top()) == (100, 50)
assert (round(hud.get_center_x() - hud.get_width() / 2), round(hud.get_center_y() - hud.get_height() / 2)) == (110, 60)
world.scale(2, 100, 50)
assert world.get_width() == 400 and world.get_height() == 300
world.set_coordinate_system(0, 0, 1600, 1200)
assert world.get_width() == 1600
player = Circle(1500, 300, 10)
world.set_coordinate_system(0, 0, 800, 600)
world.follow(player, 100, 0, 3000, 0, 600)
assert world.get_left() == 800, world.get_left()

"""::
graphics2d: sprites and animations
"""
import time
import pygame
from graphics2d import *

ship = Sprite(400, 300, SpriteLibrary.Ship_1, 0)
assert (ship.get_center_x(), ship.get_center_y()) == (400, 300)
assert ship.get_width() > 0 and ship.get_image_index() == 0
width = ship.get_width()
ship.scale(2)
assert ship.get_width() == 2 * width
copy = ship.copy()
assert copy.get_center_x() == 400 and copy.get_width() == 2 * width
explosion = Sprite(100, 100, SpriteLibrary.Explosion_1, 0)
explosion.play_animation(0, 5, RepeatType.once, 100)
time.sleep(0.15)
assert explosion.is_destroyed()

surface = pygame.Surface((20, 10), pygame.SRCALPHA)
surface.fill((255, 0, 0, 255))
own = Sprite(50, 50, surface)
assert own.get_width() == 20 and own.get_pixel_color(5, 5) == 0xff0000
assert own.contains_point(45, 50) and not own.contains_point(45, 60)
tiled = Sprite(0, 0, SpriteLibrary.Ship_1, 0)
tiled.make_tiling(500, 400)
tiled.get_tile_image().move(10, 5)
assert tiled.get_width() == 500
snapshot = Sprite(Circle(300, 300, 20))
assert abs(snapshot.get_center_x() - 300) < 2 and 38 <= snapshot.get_width() <= 44, snapshot.get_width()
world = World.get_world()
surface = pygame.Surface((800, 600))
world.draw(surface, clear=True)

"""::
graphics2d: text, turtle, bitmap, polygon, arc, sector
"""
import pygame
from graphics2d import *

text = Text(10, 20, 30, "Hello")
assert text.get_width() > 40 and 30 <= text.get_height() <= 45, (text.get_width(), text.get_height())
text.set_alignment(Alignment.center)
text.set_text(42)
assert text.get_text() == "42"
text.set_style(True, False)

turtle = Turtle(100, 100)
for i in range(4):
    turtle.forward(100)
    turtle.turn(90)
assert abs(turtle.get_x() - 100) < 1e-9 and abs(turtle.get_y() - 100) < 1e-9
assert abs(turtle.get_last_segment_length() - 100) < 1e-9
turtle.forward(50)
assert abs(turtle.get_x() - 150) < 1e-9
turtle.turn(90)
turtle.forward(-20)
assert abs(turtle.get_y() - 120) < 1e-9, turtle.get_y()
assert turtle.back(30) is turtle
assert abs(turtle.get_y() - 150) < 1e-9, turtle.get_y()
turn_turtle = Turtle(0, 0, False)
assert turn_turtle.left(30) is turn_turtle
assert abs(turn_turtle.get_turtle_angle() - 30) < 1e-9
assert turn_turtle.right(10) is turn_turtle
assert abs(turn_turtle.get_turtle_angle() - 20) < 1e-9

move_turtle = Turtle(20, 450, False)
move_turtle.set_border_color("red")
move_turtle.set_border_width(4)
move_turtle.move_to(80, 450)
move_turtle.pen_up()
move_turtle.move_to(140, 450)
move_turtle.pen_down()
move_turtle.set_pos(200, 450)
World.get_world().draw(pygame.Surface((800, 600)))
surface = pygame.Surface((800, 600))
World.get_world().draw(surface, clear=True)
assert surface.get_at((50, 450))[:3] == (255, 0, 0)
assert surface.get_at((110, 450))[:3] != (255, 0, 0)
assert surface.get_at((170, 450))[:3] != (255, 0, 0)

path_turtle = Turtle(300, 400, False)
path_turtle.set_fill_color("green")
path_turtle.set_border_color("yellow")
path_turtle.start_path()
path_turtle.forward(80)
path_turtle.turn(120)
path_turtle.forward(80)
path_turtle.fill_path()
assert path_turtle.contains_point(340, 380)
surface = pygame.Surface((800, 600))
World.get_world().draw(surface, clear=True)
assert surface.get_at((340, 380))[:3] == (0, 128, 0)
path_turtle.set_fill_color("red")
path_turtle.close_and_fill(True)
path_turtle.close_and_fill(False)
assert path_turtle.contains_point(340, 380)
World.get_world().draw(surface, clear=True)
assert surface.get_at((340, 380))[:3] == (0, 128, 0)
path_turtle.set_border_color("blue")
path_turtle.dot(20)
assert path_turtle.contains_point(path_turtle.get_x(), path_turtle.get_y())
World.get_world().draw(surface, clear=True)
assert surface.get_at((round(path_turtle.get_x()), round(path_turtle.get_y())))[:3] == (0, 0, 255)
path_copy = path_turtle.copy()
assert path_copy.contains_point(340, 380)
assert path_copy.contains_point(path_copy.get_x(), path_copy.get_y())

bitmap = Bitmap(10, 10, 100, 100, 200, 200)
bitmap.fill_all("black")
bitmap.set_color(3, 4, 0xff0000)
assert bitmap.get_color_as_int(3, 4) == 0xff0000 and bitmap.is_color(3, 4, "red")
assert bitmap.get_color(0, 0) == Color(0, 0, 0)
p = bitmap.screen_coordinates_to_bitmap_coordinates(175, 195)
assert (p.x, p.y) == (3, 4)

polygon = Polygon(True, 0, 0, 100, 0, 50, 100)
assert polygon.contains_point(50, 50) and not polygon.contains_point(5, 90)
polygon.add_point(0, 100)
assert len(polygon.get_points()) == 4
path = Polygon(False, [(0, 0), (100, 0)])
assert path.contains_point(50, 1) and not path.contains_point(50, 20)
triangle = Triangle(0, 0, 10, 0, 0, 10)
triangle.set_points(0, 0, 20, 0, 0, 20)
assert triangle.contains_point(5, 5)

arc = Arc(200, 200, 50, 100, 0, 90)
assert arc.contains_point(270, 170) and not arc.contains_point(270, 230) and not arc.contains_point(210, 190)
sector = Sector(200, 200, 100, 0, 90)
assert sector.contains_point(210, 190) and not sector.contains_point(190, 190)
ring = Arc(500, 300, 50, 60, 0, 360)
world = World.get_world()
surface = pygame.Surface((800, 600))
world.draw(surface, clear=True)
assert tuple(surface.get_at((555, 300)))[:3] == (0x80, 0x80, 0xff)
assert tuple(surface.get_at((500, 300)))[:3] == (0, 0, 0)

"""::
graphics2d: GUI components
{"expectedOutput": "button clicked\nlistener clicked\ncheckbox true\nradio 2 2\ntext abc\n"}
"""
import time
import ide_pygame
from graphics2d import *


class MyButton(Button):
    def on_change(self, new_value):
        print("button", new_value)
        self.destroy()


def checked(source, value):
    print("checkbox", value)
    source.destroy()


def selected(source, value):
    print("radio", value, source.get_index_of_selected_radiobutton())
    radio1.destroy()
    radio2.destroy()


button = MyButton(100, 100, 20, "Click me")
button.add_change_listener(lambda source, value: print("listener", value))
checkbox = Checkbox(100, 200, 20, 16, "Check")
checkbox.add_change_listener(checked)
radio1 = RadioButton(100, 300, 20, 16, "One", 1)
radio2 = RadioButton(100, 330, 20, 16, "Two", 2)
radio1.connect_to(radio2)
radio1.select()
radio2.add_change_listener(selected)
field = TextField(300, 100, 200, 16, "")
field.add_change_listener(lambda source, value: print("text", value) if value == "abc" else None)

K = ide_pygame
ide_pygame.handle_input([K.MOUSE_DOWN, 110, 110, 1, 0, K.MOUSE_UP, 110, 110, 1, 0,
                         K.MOUSE_DOWN, 105, 210, 1, 0, K.MOUSE_UP, 105, 210, 1, 0,
                         K.MOUSE_DOWN, 105, 335, 1, 0, K.MOUSE_UP, 105, 335, 1, 0,
                         K.MOUSE_DOWN, 310, 110, 1, 0, K.MOUSE_UP, 310, 110, 1, 0])
time.sleep(0.05)
assert checkbox.is_destroyed() and radio2.is_destroyed()
for c in "abc":
    ide_pygame.handle_input([K.KEY_DOWN, ord(c), 4, ord(c), 0, K.KEY_UP, ord(c), 4, 0, 0])
time.sleep(0.05)
assert field.get_text() == "abc", field.get_text()
field.destroy()

"""::
graphics2d with a pygame game loop
"""
import pygame
from graphics2d import *

pygame.init()
screen = pygame.display.set_mode((300, 200))
world = World(300, 200)
assert world.get_surface() is screen


class Ball(Circle):
    def __init__(self):
        super().__init__(50, 100, 20)
        self.set_fill_color("yellow")
        self.acted = 0

    def act(self):
        self.acted += 1
        self.move(5, 0)


ball = Ball()
clock = pygame.time.Clock()
for frame in range(10):
    for event in pygame.event.get():
        pass
    screen.fill((0, 0, 60))
    world.draw()
    pygame.draw.rect(screen, (255, 0, 0), pygame.Rect(0, 0, 10, 10))
    pygame.display.flip()
    clock.tick(30)
assert ball.acted >= 5, ball.acted
assert tuple(screen.get_at((5, 5)))[:3] == (255, 0, 0)
x = round(ball.get_center_x())
assert tuple(screen.get_at((x, 100)))[:3] == (255, 255, 0)
ball.destroy()

"""::
graphics2d: Color
{"expectedOutput": "#ff8000\nColor(255, 128, 0)\nColor(255, 128, 0, 0.5)\n"}
"""
from graphics2d import *

orange = Color(255, 128, 0)
print(orange)
print(repr(orange))
print(repr(Color(255, 128, 0, 0.5)))
assert orange.to_int() == 0xff8000 and orange == Color(255, 128, 0, 0.3)
assert Color.red.to_int() == 0xff0000 and Color.red.get_red() == 255
assert tuple(orange) == (255, 128, 0, 255)
assert Color.from_rgb(255, 128, 0) == 0xff8000
assert Color.from_rgba(255, 0, 0, 1.0) == "#ff0000ff"
assert Color.from_hsl(0, 100, 50) == 0xff0000 and Color.from_hsl(120, 100, 50) == 0x00ff00
assert 0 <= Color.random_color() <= 0xffffff and 0 <= Color.random_color(100, 200) <= 0xffffff
for wrong in ((256, 0, 0), (0, -1, 0)):
    try:
        Color(*wrong)
        assert False
    except ValueError:
        pass
r = Rectangle()
for color in ("red", "#ff0000", "#f00", "rgb(255, 0, 0)", 0xff0000, Color.red, (255, 0, 0), [255, 0, 0, 255]):
    r.set_fill_color(color)
    assert r.get_fill_color_as_int() == 0xff0000, color
r.set_fill_color("rgba(0, 0, 255, 0.5)")
assert r.get_fill_color() == Color.blue and r.get_alpha() == 0.5
r.set_fill_color(None)
assert r.get_fill_color() is None
try:
    r.set_fill_color("no color")
    assert False
except ValueError:
    pass

"""::
graphics2d: visibility, order, tint, copies, defaults
"""
import pygame
from graphics2d import *

world = World(200, 100)
FilledShape.set_default_fill_color("green")
FilledShape.set_default_border(2, "white")
a = Rectangle(0, 0, 100, 100)
assert a.get_fill_color_as_int() == 0x008000 and a.get_border_color_as_int() == 0xffffff and a.get_border_width() == 2
FilledShape.set_default_fill_color("red")
FilledShape.set_default_border(0, None)
b = Rectangle(50, 0, 100, 100)
assert world.get_all_shapes() == [a, b]
a.bring_to_front()
assert world.get_all_shapes() == [b, a]
a.send_to_back()
surface = pygame.Surface((200, 100))
world.draw(surface, clear=True)
assert tuple(surface.get_at((75, 50)))[:3] == (255, 0, 0)
b.set_visible(False)
assert not b.is_visible()
world.draw(surface, clear=True)
assert tuple(surface.get_at((75, 50)))[:3] == (0, 128, 0)
a.tint(0xff0000)
world.draw(surface, clear=True)
assert tuple(surface.get_at((75, 50)))[:3] == (0, 0, 0)
a.tint(None)
Shape.set_default_visibility(False)
hidden = Circle(10, 10, 5)
assert not hidden.is_visible()
Shape.set_default_visibility(True)

text = Text(10, 10, 20, "copy me")
text_copy = text.copy()
assert text_copy.get_text() == "copy me" and text_copy is not text
turtle = Turtle(0, 0)
turtle.forward(50)
turtle_copy = turtle.copy()
turtle_copy.forward(50)
assert abs(turtle.get_x() - 50) < 1e-9 and abs(turtle_copy.get_x() - 100) < 1e-9


class Mover(Circle):
    def __init__(self):
        super().__init__(10, 10, 5)
        self.speed = 3

    def act(self):
        pass


m = Mover()
m2 = m.copy()
assert type(m2) is Mover and m2.speed == 3
World.clear()

"""::
graphics2d: center, rotation, mirroring, direction, move_back_from
"""
from graphics2d import *

r = Rectangle(0, 0, 100, 50)
r.define_center(0, 0)
r.rotate(90)
assert abs(r.get_top_left_x()) < 1e-9 and abs(r.get_top_left_y()) < 1e-9
assert abs(r.get_center_x()) < 1e-9
r.define_center_relative(0.5, 0.5)
assert abs(r.get_center_x() - 25) < 1e-9 and abs(r.get_center_y() + 50) < 1e-9

c = Circle(0, 0, 10)
c.define_direction(90)
c.forward(10)
assert abs(c.get_center_x()) < 1e-9 and abs(c.get_center_y() + 10) < 1e-9
c.set_angle(45)
assert c.get_angle() == 45

t = Triangle(0, 0, 10, 0, 0, 10)
t.mirror_x()
# mirrored at the vertical line through the center (10/3, 10/3)
assert sorted((round(x, 6), round(y, 6)) for x, y in t.get_points()) == sorted(
    [(round(20 / 3, 6), 0), (round(20 / 3 - 10, 6), 0), (round(20 / 3, 6), 10)])

wall = Rectangle(100, 0, 20, 200)
player = Circle(80, 100, 10)
player.move(15, 0)
assert player.collides_with(wall)
assert player.direction_relative_to(wall) == Direction.left
player.move_back_from(wall)
assert not player.collides_with(wall) and player.get_center_x() > 85
player.move(5, 0)
player.move_back_from(wall, True)
assert player.collides_with(wall)

"""::
graphics2d: collision queries over the world, sprites, border colors, static bitmap
"""
import pygame
from graphics2d import *

ship = Sprite(100, 100, SpriteLibrary.Ship_1, 0)
other = Sprite(130, 100, SpriteLibrary.Ship_1, 1)
probe = Circle(100, 100, 5)
assert probe.get_first_colliding_sprite() in (ship, other)
assert probe.get_first_colliding_sprite(1) is other or probe.get_first_colliding_sprite(1) is None
assert probe.get_first_colliding_shape() in (ship, other)
assert ship.collides_with(other)

turtle = Turtle(300, 300)
turtle.set_border_color("red")
turtle.forward(100)
turtle.turn(90)
turtle.set_border_color("yellow")
turtle.forward(50)
turtle.turn(90)
turtle.forward(50)
turtle.turn(90)
assert not turtle.collides_with_border_color("red")
turtle.forward(50)
assert turtle.collides_with_border_color("red"), (turtle.get_x(), turtle.get_y())
line = Line(500, 0, 500, 600)
line.set_border_color("blue")
t2 = Turtle(450, 300)
t2.forward(50)
assert t2.collides_with_border_color("blue")
assert t2.collides_with(line)

g = Group(Rectangle(600, 100, 20, 20), Circle(650, 110, 10))
x, y = g.get_center_x(), g.get_center_y()
g.render_as_static_bitmap()
assert len(g) == 1 and isinstance(g[0], Sprite)
assert abs(g.get_center_x() - x) < 1e-6 and abs(g.get_center_y() - y) < 1e-6
assert g.contains_point(610, 110) and not g.contains_point(630, 130)

tiled = Sprite(0, 0, SpriteLibrary.Ship_1, 0)
tiled.make_tiling(800, 600)
tiled.set_as_background_image()
assert tiled.get_world().get_all_shapes()[0] is tiled
image = tiled.get_tile_image()
image.move(-5, 0)
image.mirror_x()
World.get_world().draw(pygame.Surface((800, 600)), clear=True)
World.clear()

"""::
graphics2d: errors
{"expectedError": {"type": "TypeError", "line": 13}}
"""
from graphics2d import *


class Broken(Circle):
    def __init__(self):
        self.x = 1


Broken()
