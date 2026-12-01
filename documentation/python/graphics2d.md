```python
import time
from graphics2d import *
import ide_ctl
print("mode", ide_ctl.mode)

class Ball(Circle):
    def __init__(self):
        super().__init__(100, 300, 30)
        self.steps = 0
    def act(self):
        self.steps += 1
        self.move(3, 0)
        if self.steps == 60:
            print("60 ticks")
            self.destroy()

class Keys(Actor):
    def on_key_down(self, key):
        print("key", key)
        self.destroy()

Ball()
Keys()
t = Text(10, 10, 30, "jspi")
time.sleep(0.5)
print("slept", t.get_text())
```