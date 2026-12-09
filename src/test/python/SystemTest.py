"""::
system: star import gives the classes of the library
"""
import system
from system import *

assert sorted(system.__all__) == ["Files", "Gamepad", "Sound", "SystemTools"]
assert SystemTools.get_number_of_processor_cores() >= 1

"""::
system: SystemTools.set_speed/get_speed
"""
from system import SystemTools

# tests run at maximum speed
assert SystemTools.get_speed() == -1
SystemTools.set_speed(100)
assert SystemTools.get_speed() == 100
SystemTools.set_speed(-5)
assert SystemTools.get_speed() == -1
try:
    SystemTools.set_speed("fast")
    assert False
except TypeError:
    pass

"""::
system: SystemTools.pause
"""
import time
from system import SystemTools

start = time.perf_counter()
SystemTools.pause(30)
assert time.perf_counter() - start >= 0.025
SystemTools.pause(0)

"""::
system: SystemTools.pause with negative time
{"expectedError": {"type": "ValueError", "line": 7}}
"""
from system import SystemTools

SystemTools.pause(-1)

"""::
system: SystemTools logs the output
{"expectedOutput": "before\na\nbafter\n"}
"""
from system import SystemTools

print("before")
SystemTools.start_logging_print_output()
print("a")
print("b", end="")
SystemTools.stop_logging_print_output()
print("after")
assert SystemTools.get_print_log() == "a\nb", repr(SystemTools.get_print_log())
SystemTools.start_logging_print_output()
assert SystemTools.get_print_log() == ""

"""::
system: SystemTools.clear_screen
"""
from system import SystemTools

print("text")
SystemTools.clear_screen()

"""::
system: Files reads and writes files of the workspace
"""
from system import Files

text = Files.read("main.py")
assert "Files.read" in text
Files.append("main.py", "\n# appended")
assert Files.read("main.py").endswith("\n# appended")
Files.write("./main.py", "x = 1\r\n")
assert Files.read("main.py") == "x = 1\r\n"
with open("main.py", encoding="utf-8") as file:
    assert file.read() == "x = 1\n"

"""::
system: Files with unknown file
{"expectedError": {"type": "FileNotFoundError", "line": 7}}
"""
from system import Files

Files.read("data.txt")

"""::
system: Files.write needs text
{"expectedError": {"type": "TypeError", "line": 7}}
"""
from system import Files

Files.write("main.py", 42)

"""::
system: Gamepad without gamepads
"""
from system import Gamepad

assert Gamepad.is_connected(0) is False
assert Gamepad.is_button_down(0, 1) is False
assert Gamepad.get_axis_value(0, 1) == 0.0
assert Gamepad.is_connected(17) is False
assert Gamepad.is_button_down(0, 99) is False
try:
    Gamepad.is_connected(0.5)
    assert False
except TypeError:
    pass

"""::
system: Sound constants, play_sound and get_volume
"""
from system import Sound

assert Sound.short_bell == "short_bell"
assert Sound.pong_d == "pong_d"
Sound.play_sound(Sound.nearby_explosion)
# no microphone in tests
assert Sound.get_volume() == -1.0

"""::
system: Sound.play_sound with unknown sound
{"expectedError": {"type": "ValueError", "line": 7}}
"""
from system import Sound

Sound.play_sound("bell")
