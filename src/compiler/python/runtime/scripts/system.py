"""The library system of the Online-IDE: the classes SystemTools, Files, Gamepad and Sound of the IDE's java library
with python names (SystemTools.clear_screen() instead of SystemTools.clearScreen()).

    from system import *

    SystemTools.clear_screen()
    text = Files.read("data.txt")
    if Gamepad.is_button_down(0, 1):
        Sound.play_sound(Sound.short_bell)

A web worker can't clear the IDE's output, change its speed, play sounds, change files of the workspace or read
gamepads and microphone: the javascript module ide_system_ctl (SystemEngineSupport.ts) passes this on to
the main thread (SystemLibrarySupport.ts).
"""
import json
import numbers
import operator
import os

import ide_base
import ide_debugger
import ide_system_ctl
from ide_base import PROJECT, flush_output

__all__ = ["SystemTools", "Files", "Gamepad", "Sound"]


def _number(value, name: str):
    if isinstance(value, bool) or not isinstance(value, numbers.Real):
        raise TypeError(f"{name} has to be a number, not {type(value).__name__}.")
    return value


def _text(value, name: str) -> str:
    if not isinstance(value, str):
        raise TypeError(f"{name} has to be a str, not {type(value).__name__}.")
    return value


# ---------------------------------------------------------------------------------------------------------------------
# SystemTools


class SystemTools:
    """System functions: clear the output, speed of the program, pause, number of processor cores, log of the
    output."""

    @staticmethod
    def clear_screen() -> None:
        """Clears the output."""
        flush_output()
        ide_system_ctl.clearScreen()

    @staticmethod
    def set_speed(steps_per_second: int) -> None:
        """Sets the speed of the program in lines per second (like the speed slider). A negative value means maximum
        speed."""
        speed = int(_number(steps_per_second, "steps_per_second"))
        ide_debugger.set_speed(speed)
        ide_system_ctl.setSpeed(speed)

    @staticmethod
    def get_speed() -> int:
        """Returns the speed of the program in lines per second, -1 at maximum speed."""
        return ide_debugger.speed()

    @staticmethod
    def pause(milliseconds: float) -> None:
        """Pauses the program for the given number of milliseconds (like time.sleep)."""
        if _number(milliseconds, "milliseconds") < 0:
            raise ValueError(f"milliseconds has to be >= 0, not {milliseconds}.")
        ide_base.sleep(milliseconds / 1000)

    @staticmethod
    def get_number_of_processor_cores() -> int:
        """Returns the number of logical processors of the computer."""
        return int(ide_system_ctl.processorCores())

    @staticmethod
    def start_logging_print_output() -> None:
        """From now on all output of the program is recorded (see get_print_log). A log recorded before is
        deleted."""
        flush_output()
        ide_system_ctl.startLogging()

    @staticmethod
    def stop_logging_print_output() -> None:
        """Stops recording the output."""
        flush_output()
        ide_system_ctl.stopLogging()

    @staticmethod
    def get_print_log() -> str:
        """Returns the output recorded since start_logging_print_output()."""
        flush_output()
        return str(ide_system_ctl.printLog())


# ---------------------------------------------------------------------------------------------------------------------
# Files


def _workspace_file(filename) -> tuple:
    """(index of the file in the run request, path relative to PROJECT) of a file of the workspace. filename is its
    path in the workspace ("data/values.txt") or, as in java, only its name ("values.txt")."""
    name = _text(filename, "filename").replace("\\", "/")
    while name.startswith("./"):
        name = name[2:]
    files = [(index, ide_path, path) for index, (ide_path, path) in enumerate(ide_base.RUN_FILES)
             if path not in ide_base.HIDDEN_FILES]
    for index, ide_path, path in files:
        if name in (ide_path, path):
            return index, path
    for index, ide_path, path in files:
        if name == ide_path.rsplit("/", 1)[-1]:
            return index, path
    names = ", ".join(repr(ide_path) for _, ide_path, _ in files[:20]) + (", ..." if len(files) > 20 else "")
    raise FileNotFoundError(f"The workspace has no file {filename!r}. Files of the workspace: {names}")


def _write(filename, text, append: bool) -> None:
    _text(text, "text")
    index, path = _workspace_file(filename)
    if path in ide_base.WRITE_PROTECTED_FILES:
        raise PermissionError(f"File {filename!r} is write-protected.")
    # the program reads the new content (Files.read, open) at once, the IDE changes the file of the workspace
    with open(os.path.join(PROJECT, path), "a" if append else "w", encoding="utf-8", newline="") as file:
        file.write(text)
    ide_system_ctl.writeFile(index, text, append)


class Files:
    """Reads and writes files of the workspace. Changes are made in the workspace (as with the editor), so they
    remain after the program has ended."""

    @staticmethod
    def read(filename: str) -> str:
        """Returns the content of a file of the workspace."""
        _, path = _workspace_file(filename)
        with open(os.path.join(PROJECT, path), encoding="utf-8", newline="") as file:
            return file.read()

    @staticmethod
    def write(filename: str, text: str) -> None:
        """Replaces the content of a file of the workspace by text."""
        _write(filename, text, False)

    @staticmethod
    def append(filename: str, text: str) -> None:
        """Appends text to a file of the workspace."""
        _write(filename, text, True)


# ---------------------------------------------------------------------------------------------------------------------
# Gamepad


class Gamepad:
    """State of the gamepads. The first gamepad has index 0. The browser shows a gamepad to the page only after one
    of its buttons has been pressed."""

    @staticmethod
    def is_button_down(gamepad_index: int, button_index: int) -> bool:
        """True if button button_index of gamepad gamepad_index is pressed."""
        return bool(ide_system_ctl.gamepadButton(operator.index(gamepad_index), operator.index(button_index)))

    @staticmethod
    def is_connected(gamepad_index: int) -> bool:
        """True if the gamepad with the given index is connected."""
        return bool(ide_system_ctl.gamepadConnected(operator.index(gamepad_index)))

    @staticmethod
    def get_axis_value(gamepad_index: int, axis_index: int) -> float:
        """Position of the stick axis_index of gamepad gamepad_index (-1.0 to 1.0)."""
        return float(ide_system_ctl.gamepadAxis(operator.index(gamepad_index), operator.index(axis_index)))


# ---------------------------------------------------------------------------------------------------------------------
# Sound

def _sound_names() -> list:
    """Built-in sounds and own ones of the workspace. They may be different in each run, while this module stays loaded."""
    return json.loads(str(ide_system_ctl.soundNames()))


class _SoundConstants(type):
    """The sounds are attributes of class Sound: Sound.short_bell == "short_bell"."""

    def __getattr__(cls, name: str) -> str:
        if name in _sound_names():
            return name
        raise AttributeError(f"type object 'Sound' has no attribute {name!r}")

    def __dir__(cls):
        return sorted({*super().__dir__(), *_sound_names()})


class Sound(metaclass=_SoundConstants):
    """Plays sounds (Sound.play_sound(Sound.short_bell)) and measures the volume of the microphone."""

    @staticmethod
    def play_sound(sound: str) -> None:
        """Plays a sound: one of the constants of class Sound, e.g. Sound.short_bell."""
        _text(sound, "sound")
        names = _sound_names()
        if names and sound not in names:
            raise ValueError(f"Unknown sound {sound!r}. Sounds: {', '.join(names)}")
        ide_system_ctl.playSound(sound)

    @staticmethod
    def stop_all_sounds() -> None:
        """Stops all sounds which are playing."""
        ide_system_ctl.stopAllSounds()

    @staticmethod
    def get_volume() -> float:
        """Returns the current volume of the microphone. The first call asks the user for permission to use the
        microphone, until then the volume is -1.0."""
        return float(ide_system_ctl.volume())
