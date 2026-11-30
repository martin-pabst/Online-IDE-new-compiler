# Sprites

```python
import pygame
import spritelibrary
from spritelibrary import SpriteLibrary

class Fire(pygame.sprite.Sprite):

    def __init__(self, x, y):
        super().__init__()
        self.image = spritelibrary.load(SpriteLibrary.Campfire, 1)
        # rectangle with the image's size (64 x 64) at position (x, y)
        self.rect = self.image.get_rect(topleft=(x, y))

pygame.init()
screen = pygame.display.set_mode((800, 600))

sprites = pygame.sprite.Group()
sprites.add(Fire(100, 100))

screen.fill((40, 40, 80))
sprites.draw(screen)      # draws each sprite's image at its rect
pygame.display.flip()
```


Another one:
```python
import pygame
import spritelibrary
from spritelibrary import SpriteLibrary

pygame.init()
screen = pygame.display.set_mode((6 * 74 + 10, 100))
screen.fill((40, 40, 80))
images = [spritelibrary.load(SpriteLibrary.Campfire, i) for i in range(5)] + [spritelibrary.load(SpriteLibrary.Flare, 0)]
for i, image in enumerate(images):
    pygame.draw.rect(screen, (90, 90, 130), (10 + i * 74 - 1, 19, 66, 66), 1)
    screen.blit(image, (10 + i * 74, 20))
pygame.display.flip()
```


