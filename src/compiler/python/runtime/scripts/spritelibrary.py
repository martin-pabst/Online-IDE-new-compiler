"""Images of the Online-IDE's sprite libraries for pygame programs.

They are the same images java programs get with new Sprite(x, y, SpriteLibrary.Platforms, 10): the sprite
libraries of the IDE and the ones of the workspace (sprite manager). A program in the browser can't load image
files from the computer's disk, this is the way to get images:

    import pygame
    import spritelibrary
    from spritelibrary import SpriteLibrary

    image = spritelibrary.load(SpriteLibrary.Platforms, 10)    # pygame.Surface with transparency

The IDE's spritesheet is read when a program needs it for the first time (see PygameEngineSupport.ts), the one of
the workspace is sent with each run in which it has changed.
"""
import json
import operator

import ide_pygame_ctl
import pygame

__all__ = ["SpriteLibrary", "load"]


class _Sheet:
    """A spritesheet: image and frames ("library#index" -> frame in pixi's spritesheet format)."""

    def __init__(self, frames: dict, load_surface):
        self._frames = frames
        self._load_surface = load_surface
        self._surface = None
        self.counts: dict = {}      # library -> number of images
        for key in frames:
            library, _, index = key.rpartition("#")
            if library and index.isdigit():
                self.counts[library] = max(self.counts.get(library, 0), int(index) + 1)

    def image(self, library: str, index: int):
        """A copy of the image (None if the spritesheet doesn't contain it)."""
        frame = self._frames.get(f"{library}#{index}")
        if frame is None:
            return None
        if self._surface is None:
            self._surface = self._load_surface()
        f = frame["frame"]
        image = self._surface.subsurface(pygame.Rect(f["x"], f["y"], f["w"], f["h"])).copy()
        if frame.get("trimmed"):
            # transparent margins have been cut off: restore them
            size, offset = frame["sourceSize"], frame["spriteSourceSize"]
            full = pygame.Surface((size["w"], size["h"]), pygame.SRCALPHA)
            full.blit(image, (offset["x"], offset["y"]))
            image = full
        return image


# former names of sprite libraries: programs may still use them (copy of formerSpriteLibraryNames, SpriteLibrary.js)
_FORMER_NAMES = {"Plattforms": "Platforms"}

_system = None                  # _Sheet of the IDE
_user = (None, None)            # (version, _Sheet) of the workspace


def _system_sheet():
    global _system
    if _system is None:
        folder = ide_pygame_ctl.systemSpritesheet()
        if folder is None:
            _system = _Sheet({}, lambda: None)
        else:
            with open(f"{folder}/system.json", encoding="utf-8") as file:
                frames = json.load(file)["frames"]
            _system = _Sheet(frames, lambda: pygame.image.load(f"{folder}/system.png"))
    return _system


def _user_sheet():
    global _user
    data = ide_pygame_ctl.userSpritesheet()
    if data is None:
        _user = (None, None)
        return None
    version, width, height, pixels, frames = data[0], data[1], data[2], data[3], data[4]
    if version != _user[0]:
        _user = (version, _Sheet(json.loads(frames),
                                 lambda: pygame.image.frombytes(pixels.to_bytes(), (width, height), "RGBA")))
    return _user[1]


def _sheets() -> list:
    # like java: the IDE's sprite libraries first
    return [sheet for sheet in (_system_sheet(), _user_sheet()) if sheet is not None]


def _counts() -> dict:
    counts: dict = {}
    for sheet in reversed(_sheets()):
        counts.update(sheet.counts)
    return counts


def _unknown_library(name: str) -> str:
    return f"There's no sprite library {name!r}. Sprite libraries: {', '.join(sorted(_counts()))}"


class _SpriteLibraries:
    """Identifiers of the sprite libraries: SpriteLibrary.Platforms == "Platforms", ... The sprite libraries of
    the workspace are there as well."""

    def __getattr__(self, name: str) -> str:
        if name.startswith("__"):
            raise AttributeError(name)
        name = _FORMER_NAMES.get(name, name)
        if name in _counts():
            return name
        raise AttributeError(_unknown_library(name))

    def __dir__(self):
        return sorted(_counts())

    def __iter__(self):
        return iter(sorted(_counts()))

    def __repr__(self) -> str:
        return f"SpriteLibrary({', '.join(sorted(_counts()))})"


SpriteLibrary = _SpriteLibraries()


def load(library: str, index: int) -> pygame.Surface:
    """Image number index of a sprite library as pygame.Surface (with transparency), e.g.
    load(SpriteLibrary.Platforms, 10). Each call returns a new surface."""
    library = str(library)
    library = _FORMER_NAMES.get(library, library)
    index = operator.index(index)
    for sheet in _sheets():
        image = sheet.image(library, index)
        if image is not None:
            return image
    counts = _counts()
    if library not in counts:
        raise ValueError(_unknown_library(library))
    raise IndexError(f"SpriteLibrary.{library} has images with index 0 to {counts[library] - 1}, not {index}.")
