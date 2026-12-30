"""::
spritelibrary: images of the IDE's sprite libraries (the same as java's SpriteLibrary)
{"expectedOutput": "(64, 64)\n(128, 101)\n"}
"""
import pygame
import spritelibrary
from spritelibrary import SpriteLibrary

image = spritelibrary.load(SpriteLibrary.Platforms, 10)
print(image.get_size())
ship = spritelibrary.load(SpriteLibrary.Ship_1, 0)
print(ship.get_size())
assert tuple(ship.get_at((64, 50))) == (52, 128, 181, 255)
assert ship.get_flags() & pygame.SRCALPHA

# each call returns a new surface
ship.fill((0, 0, 0))
assert tuple(spritelibrary.load("Ship_1", 0).get_at((64, 50))) == (52, 128, 181, 255)

"""::
spritelibrary: SpriteLibrary has the identifiers of the sprite libraries
"""
from spritelibrary import SpriteLibrary

assert SpriteLibrary.Platforms == "Platforms"
assert "Explosion_1" in list(SpriteLibrary)
assert "Platforms" in repr(SpriteLibrary)
try:
    SpriteLibrary.Plattformen
    assert False
except AttributeError as error:
    assert "Platforms" in str(error)

"""::
spritelibrary: the former name Plattforms still works, but isn't listed
"""
import spritelibrary
from spritelibrary import SpriteLibrary

assert SpriteLibrary.Plattforms == "Platforms"
assert "Plattforms" not in list(SpriteLibrary)
assert "Plattforms" not in dir(SpriteLibrary)
assert spritelibrary.load("Plattforms", 10).get_size() == (64, 64)

"""::
spritelibrary: unknown library
{"expectedError": {"type": "ValueError", "line": 7}}
"""
import spritelibrary

spritelibrary.load("Plattformen", 0)

"""::
spritelibrary: index out of range
{"expectedError": {"type": "IndexError", "line": 7}}
"""
import spritelibrary

spritelibrary.load("Platforms", 352)

"""::
spritelibrary: spritesheet from raw pixels (like the workspace's), trimmed frames
"""
import pygame
import spritelibrary

# 3 x 2 pixels: red, green, blue / white, black, transparent
pixels = bytes([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255,
                255, 255, 255, 255, 0, 0, 0, 255, 0, 0, 0, 0])
frames = {
    "Mine#0": {"frame": {"x": 1, "y": 0, "w": 2, "h": 2}},
    "Mine#1": {"frame": {"x": 0, "y": 1, "w": 1, "h": 1}, "trimmed": True,
               "sourceSize": {"w": 3, "h": 3}, "spriteSourceSize": {"x": 1, "y": 2, "w": 1, "h": 1}},
}
sheet = spritelibrary._Sheet(frames, lambda: pygame.image.frombytes(pixels, (3, 2), "RGBA"))
assert sheet.counts == {"Mine": 2}
image = sheet.image("Mine", 0)
assert image.get_size() == (2, 2)
assert tuple(image.get_at((0, 0))) == (0, 255, 0, 255)
assert tuple(image.get_at((1, 1))) == (0, 0, 0, 0)
trimmed = sheet.image("Mine", 1)
assert trimmed.get_size() == (3, 3)
assert tuple(trimmed.get_at((1, 2))) == (255, 255, 255, 255)
assert tuple(trimmed.get_at((0, 0)))[3] == 0
assert sheet.image("Mine", 2) is None
