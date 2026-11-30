"""::
pygame: drawing on the display, flip, update, font
{"expectedOutput": "(255, 0, 0, 255)\n(0, 0, 255, 255)\nTrue\n"}
"""
import pygame
import ide_imports

# pygame imports numpy only if it's there (pygame.surfarray): the IDE mustn't load it for that (first pygame import
# in this vitest worker)
assert "numpy" not in ide_imports._finder.attempted

pygame.init()
screen = pygame.display.set_mode((200, 100))
pygame.display.set_caption("Test")
screen.fill((255, 0, 0))
pygame.draw.rect(screen, (0, 0, 255), pygame.Rect(150, 50, 20, 20))
pygame.display.flip()
pygame.display.update()
pygame.display.update(pygame.Rect(0, 0, 10, 10))
print(tuple(screen.get_at((10, 10))))
print(tuple(screen.get_at((160, 60))))
text = pygame.font.Font(None, 24).render("Hallo", True, (255, 255, 255))
print(text.get_width() > 0)
pygame.quit()

"""::
pygame: game loop with event.get, key.get_pressed and Clock
"""
import pygame

pygame.init()
screen = pygame.display.set_mode((100, 100))
clock = pygame.time.Clock()
for frame in range(3):
    for event in pygame.event.get():
        assert event.type != pygame.QUIT
    keys = pygame.key.get_pressed()
    assert not keys[pygame.K_LEFT]
    assert not any(keys)
    assert len(keys) == 512
    assert pygame.mouse.get_pos() == (0, 0)
    assert pygame.mouse.get_pressed() == (False, False, False)
    pygame.display.flip()
    assert clock.tick(100) >= 9
assert 0 < clock.get_fps() < 120
pygame.quit()

"""::
pygame: input events of the IDE become pygame events
"""
import pygame
import ide_pygame

pygame.init()
pygame.display.set_mode((100, 100))
pygame.event.get()
K = ide_pygame
ide_pygame.handle_input([
    K.KEY_DOWN, pygame.K_LSHIFT, 225, 0, 0,
    K.KEY_DOWN, pygame.K_a, 4, ord("A"), 0,
    K.KEY_DOWN, pygame.K_a, 4, ord("A"), 1,     # repeated (key held down): only text input
    K.MOUSE_MOVE, 30, 40, 0, 0,
    K.MOUSE_DOWN, 30, 40, 1, 0,
])
events = [e for e in pygame.event.get() if e.type in (pygame.KEYDOWN, pygame.TEXTINPUT, pygame.MOUSEMOTION, pygame.MOUSEBUTTONDOWN)]
assert [e.type for e in events] == [pygame.KEYDOWN, pygame.KEYDOWN, pygame.TEXTINPUT, pygame.TEXTINPUT,
                                    pygame.MOUSEMOTION, pygame.MOUSEBUTTONDOWN], events
assert events[1].key == pygame.K_a and events[1].unicode == "A" and events[1].mod & pygame.KMOD_SHIFT
assert events[2].text == "A"
assert events[4].pos == (30, 40) and events[4].rel == (30, 40)
assert events[5].button == 1

keys = pygame.key.get_pressed()
assert keys[pygame.K_a] and keys[pygame.K_LSHIFT] and not keys[pygame.K_b]
assert pygame.key.get_mods() & pygame.KMOD_LSHIFT
assert pygame.mouse.get_pos() == (30, 40)
assert pygame.mouse.get_pressed() == (True, False, False)
assert pygame.mouse.get_rel() == (30, 40)
assert pygame.mouse.get_rel() == (0, 0)

# the IDE lost the focus: keys and buttons are released
ide_pygame.handle_input([K.FOCUS_LOST, 0, 0, 0, 0])
released = [e for e in pygame.event.get() if e.type in (pygame.KEYUP, pygame.MOUSEBUTTONUP)]
assert len(released) == 3, released
assert not any(pygame.key.get_pressed())
assert pygame.mouse.get_pressed() == (False, False, False)

# with key repeat, keys held down repeat
pygame.key.set_repeat(200, 50)
ide_pygame.handle_input([K.KEY_DOWN, pygame.K_SPACE, 44, 32, 0, K.KEY_DOWN, pygame.K_SPACE, 44, 32, 1])
assert len(pygame.event.get(pygame.KEYDOWN)) == 2
assert pygame.key.get_repeat() == (200, 50)

# mouse wheel: MOUSEWHEEL and buttons 4/5 like in pygame 2
ide_pygame.handle_input([K.MOUSE_WHEEL, 5, 6, 0, 1])
wheel = [e for e in pygame.event.get() if e.type in (pygame.MOUSEWHEEL, pygame.MOUSEBUTTONDOWN)]
assert [(e.type, getattr(e, "y", None), getattr(e, "button", None)) for e in wheel] == [
    (pygame.MOUSEWHEEL, 1, None), (pygame.MOUSEBUTTONDOWN, None, 4)], wheel
pygame.quit()

"""::
pygame: input state starts fresh in each run
"""
import pygame

pygame.init()
pygame.display.set_mode((100, 100))
assert not any(pygame.key.get_pressed())
assert pygame.key.get_repeat() == (0, 0)
assert pygame.mouse.get_pressed() == (False, False, False)
pygame.quit()

"""::
pygame: set_timer (isn't implemented for WebAssembly by pygame)
{"expectedOutput": "3 1\n"}
"""
import pygame

pygame.init()
pygame.display.set_mode((100, 100))
TICK = pygame.USEREVENT + 1
ONCE = pygame.USEREVENT + 2
pygame.time.set_timer(TICK, 20)
pygame.time.set_timer(pygame.event.Event(ONCE, {"name": "once"}), 10, 1)
ticks = once = 0
clock = pygame.time.Clock()
start = pygame.time.get_ticks()
while ticks < 3:
    for event in pygame.event.get():
        if event.type == TICK:
            ticks += 1
        elif event.type == ONCE:
            assert event.name == "once"
            once += 1
    clock.tick(200)
    assert pygame.time.get_ticks() - start < 2000
pygame.time.set_timer(TICK, 0)
pygame.time.wait(50)
assert not pygame.event.get(TICK)
print(ticks, once)
pygame.quit()

"""::
pygame: event.wait with timeout
"""
import pygame

pygame.init()
pygame.display.set_mode((100, 100))
pygame.event.get()
start = pygame.time.get_ticks()
event = pygame.event.wait(30)
assert event.type == pygame.NOEVENT
assert pygame.time.get_ticks() - start >= 25
pygame.event.post(pygame.event.Event(pygame.USEREVENT))
assert pygame.event.wait().type == pygame.USEREVENT
pygame.quit()

"""::
pygame: errors without display are reported as in pygame
{"expectedError": {"type": "error", "line": 7}}
"""
import pygame

pygame.display.flip()

"""::
pygame: from pygame.locals import *
"""
import pygame
from pygame.locals import *

pygame.init()
pygame.display.set_mode((50, 50))
assert QUIT == pygame.QUIT and K_UP == pygame.K_UP
pygame.quit()
