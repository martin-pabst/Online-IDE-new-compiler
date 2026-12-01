"""graphics2d: the 2D graphics library of the Online-IDE for python programs (the same classes as for java
programs: World, Circle, Rectangle, Sprite, Turtle, Group, Button, ...), based on pygame.

    from graphics2d import *

    class Ball(Circle):
        def __init__(self):
            super().__init__(400, 300, 30)
            self.set_fill_color("red")

        def act(self):              # called 30 times per second
            self.move(2, 0)

    Ball()

Shapes are shown immediately. act() and the keyboard, mouse and GUI methods are called while the main program waits
(time.sleep) and after it has ended: the program keeps running as long as there are actors.

graphics2d draws into pygame's display, so pygame can be used alongside: pygame.Surfaces can be shown as sprites,
and in a pygame game loop World.draw() draws the shapes (see World.draw).
"""
from . import _runtime
from ._color import Alignment, Color, Direction, RepeatType, ScaleMode
from ._group import CollisionPair, Group
from ._gui import Button, Checkbox, GuiChangeListener, GuiComponent, GuiTextComponent, RadioButton, TextField
from ._shape import Actor, FilledShape, Shape
from ._shapes import Arc, Circle, Ellipse, Line, Polygon, Rectangle, RoundedRectangle, Sector, Triangle
from ._sprite import Bitmap, Position, Sprite, TileImage
from ._text import Text
from ._turtle import Turtle
from ._world import MouseListener, World
from spritelibrary import SpriteLibrary

__all__ = ["World", "Actor", "Shape", "FilledShape", "Circle", "Ellipse", "Rectangle", "RoundedRectangle", "Polygon",
           "Triangle", "Line", "Arc", "Sector", "Text", "Turtle", "Group", "CollisionPair", "Sprite", "TileImage",
           "Bitmap", "Position", "Color", "Direction", "Alignment", "RepeatType", "ScaleMode", "SpriteLibrary",
           "MouseListener", "GuiChangeListener", "GuiComponent", "GuiTextComponent", "Button", "Checkbox",
           "RadioButton", "TextField"]

# the IDE calls begin_run, after_main and end_run of this module (see ide_runner.py)
begin_run = _runtime.begin_run
after_main = _runtime.after_main
end_run = _runtime.end_run
