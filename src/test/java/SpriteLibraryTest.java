/**::
 * SpriteLibrary: the former name Plattforms is the same constant as Platforms
 */
assertTrue(SpriteLibrary.Plattforms == SpriteLibrary.Platforms, "same constant");
SpriteLibrary library = SpriteLibrary.Plattforms;
assertEquals("Platforms", library.name(), "name");
assertTrue(SpriteLibrary.valueOf("Plattforms") == SpriteLibrary.Platforms, "valueOf");

int count = 0;
for (SpriteLibrary s : SpriteLibrary.values()) {
   if (s.name().equals("Plattforms")) count++;
}
assertEquals(0, count, "not listed");

/**::
 * SpriteLibrary: the former name in case labels
 */
int result = 0;
switch (SpriteLibrary.Platforms) {
   case Plattforms -> result = 1;
   default -> result = 2;
}
assertEquals(1, result, "case label");
