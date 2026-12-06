# -- coding: utf-8 --
"""Graphics and Games (Klaus Reinold, informatikschulbuch.de) for the Online-IDE: the window and the internal
classes of the library (original: intern/zeichenfenster.py, version of May 2026).

Programs import the library like in the textbook:
    from graphics_and_games_klassen import Figur, Rechteck, ...
    from intern.zeichenfenster import Zeichenfenster
Both modules (graphics_and_games_klassen.py, intern/zeichenfenster.py) take their names from this module, so a
folder "intern" of the user's project can't replace it.

Differences to the original, which runs the window's main loop in a thread of its own:
- There are no threads in the IDE. The clock (Taktgeber: events, TasteGedrueckt, AktionAusfuehren, frame) runs
  * while the main program waits (time.sleep, see ide_base.SLEEP_HOOK),
  * after the main program has ended, as long as there are observers whose class overrides AktionAusfuehren,
    TasteGedrueckt or MausGeklickt (like the original, whose window stays open): until the program is stopped.
- The window is pygame's display in the IDE's graphics area (800 x 600, not resizable).
- Frames are shown at most FRAMES_PER_SECOND times per second: at the end of a clock tick, after changes during
  the main program and before the program waits (pause, input, single step). FensterNeuZeichnen draws at once.
- Changes of the objects (position, size, ...) are applied when the window is drawn, like in the original:
  collision tests inside a clock tick see the state at the end of the last tick (or of the last Figur.Gehen,
  FensterNeuZeichnen). Textbook programs rely on that (Florian picks the flower on his start cell). During the main
  program, where the original's thread keeps drawing, collision tests apply pending changes first. Before
  Turtle.BeruehrtFarbe (reads a pixel of the window) the window is drawn if something has changed.
- Starten/TaktdauerSetzen of Ereignisbehandlung don't wait a second (the original waited for its thread).
- Bugs fixed: sichtbar of the constructors, Text.TextVerkleinern, invisible texts, Turtle.EnthaeltFarbe, key
  released before the next tick, Figur.Darstellen; Zeichenfenster.Darstellen is FensterNeuZeichnen.

The IDE calls begin_run, after_main and end_run of this module (see ide_runner.py).
"""

from __future__ import annotations

import math
import time

import ide_base
import ide_pygame
import ide_pygame_ctl
import pygame

__all__ = ["Zeichenfenster", "SingletonMeta", "Intern", "RechteckIntern", "BildIntern", "KreisIntern",
           "DreieckIntern", "TextIntern", "FigurIntern", "TurtleIntern", "Schwanzspitze",
           "TRANS", "WEISS", "ROT", "GRUEN", "BLAU", "GELB", "MAGENTA", "CYAN", "HELLGELB", "HELLGRUEN", "ORANGE",
           "BRAUN", "GRAU", "SCHWARZ", "pygame", "math"]

TRANS = (1, 1, 1)
WEISS = (255, 255, 255)
ROT = (255, 0, 0)
GRUEN = (0, 255, 0)
BLAU = (0, 0, 255)
GELB = (255, 255, 0)
MAGENTA = (255, 0, 255)
CYAN = (0, 255, 255)
HELLGELB = (255, 255, 128)
HELLGRUEN = (128, 255, 128)
ORANGE = (255, 128, 0)
BRAUN = (96, 64, 0)
GRAU = (128, 128, 128)
SCHWARZ = (0, 0, 0)

FRAMES_PER_SECOND = 60

_FONTS = {}


def _schrift(groesse):
    """The original's font Arial isn't there (SysFont would warn and take the default font): pygame's default font
    (cached for the current run)"""
    groesse = max(1, int(groesse))
    font = _FONTS.get(groesse)
    if font is None:
        font = pygame.font.Font(None, groesse)
        _FONTS[groesse] = font
    return font


class SingletonMeta(type):
    """
    Hilfsklasse zur Realisierung des Singleton-Musters, damit zu jeder Zeit nur ein einziges Objekt der Klasse
    Zeichenfenster existiert.
    """
    _instanz = None

    def __call__(cls, *args, **kwargs):
        """
        Methode sorgt dafür, dass nur ein Objekt der Klasse ausgegeben wird.
        """
        if cls._instanz is None:
            instanz = super().__call__(*args, **kwargs)
            SingletonMeta._instanz = instanz
            instanz._Oeffnen()
        return cls._instanz

    def reset(cls, *args):
        """
        Vergisst das Zeichenfenster (nach jedem Programmlauf).
        """
        SingletonMeta._instanz = None


def _fenster():
    """the window of the current run or None (doesn't create it)"""
    return SingletonMeta._instanz


def _geaendert():
    """Something visible has changed: during the main program the IDE shows it (at most FRAMES_PER_SECOND times
    per second), inside a clock tick at its end."""
    zf = SingletonMeta._instanz
    if zf is None:
        return
    zf._dirty = True
    if not zf._im_takt and time.perf_counter() >= zf._naechstes_bild:
        zf._Zeigen()


class Zeichenfenster(metaclass=SingletonMeta):
    """
    Klasse zur Steuerung des Zeichenfensters
    """

    def __init__(self):
        """
        Der Konstruktor legt die notwendigen Strukturen zur Verwaltung der Objekte an.
        """
        self.FENSTERBREITE = 800
        self.FENSTERHOEHE = 600
        self.FPS = 4

        self.schaltflaeche = None
        self.schieberegler = None
        self.buttonaufschrift = "Start"

        # Liste aller Figuren und Liste der Beobachter
        self.figurenliste = pygame.sprite.RenderUpdates()
        self.beobachter = []
        # Liste aller Tasten, die aktuell gedrueckt gehalten werden
        self.gedrueckte_tasten = []
        # Tasten, die seit dem letzten Takt losgelassen wurden (sie werden noch einmal gemeldet)
        self._losgelassen = []

        self.loeschliste = []
        # Attribut zum Pausieren der Animation mittels Start/Stopp-Button
        self.nichtGestoppt = False
        self.fenster = None

        self._dirty = True
        self._im_takt = False
        self._naechster_takt = None
        self._naechstes_bild = 0.0

    def _Oeffnen(self):
        """Opens pygame's display (once per run)."""
        pygame.init()
        self.fenster = pygame.display.set_mode((self.FENSTERBREITE, self.FENSTERHOEHE))
        pygame.display.set_caption("Zeichenfenster")
        self.schaltflaeche = self.Button(
            lambda: (self.FENSTERBREITE - 50, self.FENSTERHOEHE - 70), self.fenster, self)
        self.schieberegler = self.Schieberegler(
            "Tempo", self.FPS, 1, 300, lambda: self.FENSTERBREITE - 100, lambda: self.FENSTERHOEHE - 50,
            self.fenster, self)

    def ObjektEinfuegen(self, figur):
        """
        Fügt eine Figur in die Liste der zu verwaltenden Objekte ein
        -- Parameter figur einzufügendes Objekt (interne Klasse)
        """
        self.figurenliste.add(figur)
        _geaendert()

    def BeobachterRegistrieren(self, beobachter):
        """
        Registriert ein Objekt (Turtle, Figur oder Ereignisbehandlung) als Beobachter ein.
        -- Parameter beobachter einzufügender Beobachter
        """
        self.beobachter.append(beobachter)

    def BeobachterEntfernen(self, beobachter):
        """
        Entfernt ein Objekt (Turtle, Figur oder Ereignisbehandlung) als Beobachter.
        -- Parameter beobachter zu entfernender Beobachter
        """
        if beobachter in self.beobachter:
            self.beobachter.remove(beobachter)

    def AktionAusfuehren(self):
        """
        Informiert die Beobachter (Turtles, Figuren und Ereignisbehandlungs-Objekte) über einem Taktschlag
        """
        for beobachter in self.beobachter.copy():
            beobachter.AktionAusfuehren()

    def MausGeklickt(self, button, pos):
        """ Informiert die Beobachter (Turtles, Figuren und Ereignisbehandlungs-Objekte) über einen Mausklick
        -- Parameter button Maustaste (1-links, 2-Mausrad, 3-rechts, 4-Mausrad nach oben, 5-Mausrad nach unten)
        -- Parameter pos Position des Mausklicks
        """
        x, y = pos
        if x < self.FENSTERBREITE - 100 or y < self.FENSTERHOEHE - 90:
            for beobachter in self.beobachter.copy():
                beobachter.MausGeklickt(x, y, button)

    def TasteGedrueckt(self, taste):
        """
        Informiert die Beobachter (Turtles, Figuren und Ereignisbehandlungs-Objekte) über einen Tastendruck
        -- Parameter taste gedrückte Taste
        """
        for beobachter in self.beobachter.copy():
            beobachter.TasteGedrueckt(taste)

    def Pausieren(self):
        """
        Taktgeber unterbricht Benachrichtigungen der Beobachter.
        """
        self.nichtGestoppt = False
        _geaendert()

    def Stoppen(self):
        """
        Taktgeber unterbricht Benachrichtigungen der Beobachter.
        """
        self.Pausieren()

    def Starten(self):
        """
        Taktgeber nimmt Benachrichtigungen der Beobachter wieder auf.
        """
        self.nichtGestoppt = True
        _geaendert()

    def ButtonGeben(self):
        """
        Gibt den Button zurück
        --- return Button
        """
        return self.schaltflaeche

    def SchieberGeben(self):
        """
        Gibt den Schieberegler zurück
        --- return Schieberegler
        """
        return self.schieberegler

    def TaktdauerSetzen(self, ms):
        """
        Methode zum Setzen der Taktdauer
        -- Parameter ms Taktdauer in Millisekunden (Wertebereich 1..1000)
        """
        if 1 <= ms <= 1000:
            self.GeschwindigkeitSetzen(int(round(1000 / ms)))
        else:
            print("kein gültiger Wert!")

    def GeschwindigkeitSetzen(self, fps):
        """
        Methode zum Setzen der Geschwindigkeit
        -- Parameter fps frames per second - Bilder pro Sekunde
        """
        self.FPS = fps
        if self.schieberegler is not None:
            self.schieberegler.WertSetzen(self.FPS)

    # ----------------------------------------- clock (the original's main loop) -----------------------------------

    def _Takt(self):
        """One pass of the original's main loop: events, slider, keys, observers, frame."""
        # changes made by the main program since the last tick: the original's thread has drawn them meanwhile
        self._Aktualisieren()
        self._im_takt = True
        try:
            for event in pygame.event.get():
                if event.type == pygame.MOUSEBUTTONUP:
                    self.schaltflaeche.mousebuttonup(event.pos)
                    self.schieberegler.hit = False
                    self.MausGeklickt(event.button, event.pos)
                elif event.type == pygame.MOUSEBUTTONDOWN:
                    if self.schieberegler.button_rect.collidepoint(event.pos):
                        self.schieberegler.hit = True
                elif event.type == pygame.KEYDOWN:
                    taste = pygame.key.name(event.key)
                    if taste not in self.gedrueckte_tasten:
                        self.gedrueckte_tasten.append(taste)
                    if taste in self._losgelassen:
                        self._losgelassen.remove(taste)
                elif event.type == pygame.KEYUP:
                    taste = pygame.key.name(event.key)
                    if taste in self.gedrueckte_tasten:
                        self.gedrueckte_tasten.remove(taste)
                        # pressed and released since the last tick: reported once nonetheless
                        self._losgelassen.append(taste)

            # Steuerung des Sliders im Menue rechts unten
            if self.schieberegler.hit:
                self.schieberegler.move()

            # Sende Signal fuer alle gedrueckten Tasten
            for taste in self.gedrueckte_tasten + self._losgelassen:
                self.TasteGedrueckt(taste)
            self._losgelassen = []

            # Information der Beobachter ueber den Taktschlag
            if self.nichtGestoppt:
                self.AktionAusfuehren()

            # Löschen von Figuren
            for figur in self.loeschliste:
                self.figurenliste.remove(figur)
            self.loeschliste = []
        finally:
            self._im_takt = False
        # the original draws after each tick, which applies the changes of the objects: collision tests of the next
        # tick see them (Figur.PositionSetzen in AktionAusfuehren takes effect for collisions one tick later)
        self._Aktualisieren()
        # the menu may have changed (mouse over the button, slider)
        self._dirty = True
        if time.perf_counter() >= self._naechstes_bild:
            self._Zeigen()

    def _Rendern(self):
        """Draws background, objects and menu into the display."""
        self.fenster.fill((230, 230, 230))
        for figur in self.figurenliste.copy():
            figur.Darstellen(self.fenster)
        # Darstellung des Menues
        pygame.draw.rect(self.fenster, GRAU, [self.FENSTERBREITE - 100, self.FENSTERHOEHE - 90, 100, 90])
        self.schaltflaeche.draw()
        self.schieberegler.draw()

    def _Zeigen(self, wartezeit=0.0):
        """Draws the window and shows it in the IDE if something has changed and the IDE can show a frame.
        wartezeit: how long to wait if the IDE still shows the previous frame."""
        if not self._dirty or self.fenster is None or pygame.display.get_surface() is not self.fenster:
            return False
        if not ide_pygame_ctl.readyForFrame():
            if wartezeit <= 0 or not ide_pygame_ctl.canShowFrames():
                return False
            ende = time.perf_counter() + wartezeit
            while not ide_pygame_ctl.readyForFrame():
                if time.perf_counter() > ende:
                    return False
                ide_base.wait(0.005, hooks=False)
        self._dirty = False
        self._naechstes_bild = time.perf_counter() + 1 / FRAMES_PER_SECOND
        self._Rendern()
        ide_pygame.present_display()
        return True

    def _Aktualisieren(self):
        """Applies the pending changes of all objects (positions for collision tests)."""
        for figur in self.figurenliste.sprites():
            figur._Aktualisieren()

    def _VorKollision(self):
        """Before a collision test. Inside a tick the objects have the state of the last frame, like in the original
        (changes are applied when the window is drawn: at the end of each tick, by FensterNeuZeichnen and
        Figur.Gehen). The original's thread draws while the main program runs, so there the changes are applied."""
        if not self._im_takt:
            self._Aktualisieren()

    def GanzNachVornBringen(self, figur):
        """
        Bringt eine Figur ganz nach vorne.
        -- Parameter figur Figur, die nach vorne kommt.
        """
        if self.figurenliste.has(figur):
            self.figurenliste.remove(figur)
            self.figurenliste.add(figur)
            _geaendert()

    def GanzNachHintenBringen(self, figur):
        """
        Bringt eine Figur ganz nach hinten.
        -- Parameter figur Figur, die nach hinten kommt.
        """
        if self.figurenliste.has(figur):
            self.figurenliste.remove(figur)
            kopie = self.figurenliste.sprites()
            self.figurenliste.empty()
            self.figurenliste.add(figur)
            self.figurenliste.add(kopie)
            _geaendert()

    def NachHintenBringen(self, figur):
        """
        Bringt eine Figur eine Ebene nach hinten.
        -- Parameter figur Figur, die nach hinten kommt.
        """
        if self.figurenliste.has(figur):
            liste = self.figurenliste.sprites()
            index_figur = liste.index(figur)
            if index_figur > 0:
                liste[index_figur - 1], liste[index_figur] = liste[index_figur], liste[index_figur - 1]
                self.figurenliste.empty()
                self.figurenliste.add(liste)
                _geaendert()

    def NachVorneBringen(self, figur):
        """
        Bringt eine Figur eine Ebene nach vorne.
        -- Parameter figur Figur, die nach vorne kommt.
        """
        if self.figurenliste.has(figur):
            liste = self.figurenliste.sprites()
            index_figur = liste.index(figur)
            if index_figur < len(liste) - 1:
                liste[index_figur + 1], liste[index_figur] = liste[index_figur], liste[index_figur + 1]
                self.figurenliste.empty()
                self.figurenliste.add(liste)
                _geaendert()

    def Entfernen(self, figur):
        """
        Entfernt eine Figur.
        -- Parameter figur Figur, die entfernt wird.
        """
        if self.figurenliste.has(figur):
            self.figurenliste.remove(figur)
            _geaendert()

    def FensterNeuZeichnen(self):
        """
        Neuzeichnen des Fensters.
        """
        if self.fenster is not None:
            self._Rendern()
            self._dirty = True
            self._Zeigen()

    def Darstellen(self):
        """
        Neuzeichnen des Fensters (wie FensterNeuZeichnen).
        """
        self.FensterNeuZeichnen()

    class Button():
        """
        Klasse zur Beschreibung eines Buttons (für Start/Stop)
        """

        def __init__(self, location, fenster, zeichenfenster):
            """
            Initialisierung des Button
            -- Parameter location Position
            -- Parameter fenster Fenster zur Darstellung
            -- Parameter zeichenfenster Zeichenfenster-Objekt
            """
            self.color = (255, 255, 255)  # normale Farbe
            self.bg = (255, 255, 255)  # aktuelle Hintergrundfarbe
            self.fg = (0, 0, 0)  # Textfarbe
            self.groesse = (90, 30)
            self.fenster = fenster
            self.zeichenfenster = zeichenfenster
            self.font = _schrift(16)
            self.surface = pygame.surface.Surface(self.groesse)
            self.location = location
            self.rect = self.surface.get_rect(center=location())

        @property
        def txt(self):
            # the caption shows the state of the clock (it may be started or stopped by the program)
            return "Stop" if self.zeichenfenster.nichtGestoppt else "Start"

        def draw(self):
            """
            Zeichnen des Buttons
            """
            self.mouseover()
            self.surface.fill(self.bg)
            self.rect = self.surface.get_rect(center=self.location())
            txt_surf = self.font.render(self.txt, True, self.fg)
            self.surface.blit(txt_surf, txt_surf.get_rect(center=[s // 2 for s in self.groesse]))
            self.fenster.blit(self.surface, self.rect)

        def mouseover(self):
            """
            Reaktion auf Mausberührung
            """
            self.bg = self.color
            if self.rect.collidepoint(pygame.mouse.get_pos()):
                self.bg = (200, 200, 200)  # Farbe bei Mouseover

        def wechseln(self):
            """
            Wechsel zwischen Start und Stopp
            """
            if self.txt == "Start":
                self.inBetriebsmodusWechseln()
            else:
                self.inStopmodusWechseln()

        def inStopmodusWechseln(self):
            """
            Button wechselt in Modus "gestoppt", Anzeige für den Benutzer wird "Start"
            """
            self.zeichenfenster.Stoppen()

        def inBetriebsmodusWechseln(self):
            """
            Button wechselt in Modus "in Betrieb", Anzeige für den Benutzer wird "Stop"
            """
            self.zeichenfenster.Starten()

        def mousebuttonup(self, pos=None):
            """
            Reaktion auf Drücken des Buttons
            """
            if pos is None:
                pos = pygame.mouse.get_pos()
            if self.rect.collidepoint(pos):
                self.wechseln()

    class Schieberegler():
        """
        Klasse zur Beschreibung eines Schiebereglers (für Tempo)
        """

        def __init__(self, name, val, mini, maxi, xpos, ypos, fenster, zeichenfenster):
            """
            Initialisierung des Schiebereglers
            -- Parameter name Beschriftung des Reglers
            -- Parameter val aktueller Wert
            -- Parameter mini minimaler Wert
            -- Parameter maxi maximaler Wert
            -- Parameter xpos x-Position
            -- Parameter ypos y-Position
            -- Parameter fenster Anzeige-Fenster
            -- Parameter zeichenfenster Zeichenfenster-Objekt
            """
            self.val = val  # startwert
            self.maxi = maxi  # maximalwert
            self.mini = mini  # minimumswert
            self.xpos = xpos
            self.ypos = ypos
            self.surf = pygame.surface.Surface((100, 50))
            self.fenster = fenster
            self.hit = False  # zeigt an, ob der Slider gedrückt wird.
            self.font = _schrift(12)
            self.txt_surf = self.font.render(name, True, (0, 0, 0))
            self.txt_rect = self.txt_surf.get_rect(center=(50, 15))
            self.zeichenfenster = zeichenfenster

            # Hintergrund des Sliders
            self.surf.fill((100, 100, 100))
            pygame.draw.rect(self.surf, GRAU, [0, 0, 100, 50], 3)
            pygame.draw.rect(self.surf, ORANGE, [10, 10, 80, 10], 0)
            pygame.draw.rect(self.surf, WEISS, [10, 30, 80, 5], 0)
            self.surf.blit(self.txt_surf, self.txt_rect)

            # Vordergrund des Sliders
            self.button_surf = pygame.surface.Surface((20, 20))
            self.button_surf.fill(TRANS)
            self.button_surf.set_colorkey(TRANS)
            pygame.draw.circle(self.button_surf, SCHWARZ, (10, 10), 8, 0)
            pygame.draw.circle(self.button_surf, ORANGE, (10, 10), 6, 0)
            self._knopf_positionieren()

        def _knopf_positionieren(self):
            wert = min(max(self.val, self.mini), self.maxi)
            pos = (10 + int((wert - self.mini) / (self.maxi - self.mini) * 80), 33)
            self.button_rect = self.button_surf.get_rect(center=pos)
            self.button_rect.move_ip((self.xpos(), self.ypos()))

        def draw(self):
            """
            Zeichnen des Schiebereglers
            """
            surf = self.surf.copy()
            self._knopf_positionieren()
            rect = self.button_rect.move(-self.xpos(), -self.ypos())
            surf.blit(self.button_surf, rect)
            self.fenster.blit(surf, (self.xpos(), self.ypos()))

        def move(self):
            """
            Bewegung des Knopfes
            """
            self.val = (pygame.mouse.get_pos()[0] - self.xpos() - 10) / 80 * (self.maxi - self.mini) + self.mini
            if self.val < self.mini:
                self.val = self.mini
            if self.val > self.maxi:
                self.val = self.maxi
            self.zeichenfenster.FPS = self.val

        def WertSetzen(self, fps):
            """
            Setzen des Werts des Schiebereglers
            -- Parameter fps Frames pro Sekunde
            """
            self.val = fps
            self.zeichenfenster.FPS = self.val
            _geaendert()


class Intern(pygame.sprite.Sprite):
    """
    Interne Oberklasse, erbt von pygame.sprite.Sprite
    """

    def __init__(self, farbe, x, y, breite, hoehe, winkel, sichtbar):
        """ Konstruktor der internen Oberklasse
        -- Parameter farbe Farbe des Objekts
        -- Parameter x x-Position
        -- Parameter y y-Position
        -- Parameter breite Breite des Objekts
        -- Parameter hoehe Höhe des Objekts
        -- Parameter winkel Winkel des Objekts
        -- Parameter sichtbar Sichtbarkeit des Objekts
        """
        super().__init__()
        Zeichenfenster()
        self.x = x
        self.y = y
        self.breite = breite
        self.hoehe = hoehe
        self.farbe = self.FarbeGeben(farbe)
        self.winkel = winkel
        self.sichtbar = sichtbar

        self.image = pygame.Surface([self.breite, self.hoehe])
        self.rect = self.image.get_rect()

        self.NeuZeichnen()
        self.NeuPositionieren()
        self.geaendert = False
        self.positionGeaendert = False
        self.winkelGeaendert = winkel != 0
        if self.winkelGeaendert:
            self.NeuGedrehtZeichnen()

        Zeichenfenster().ObjektEinfuegen(self)

    def FensterNeuZeichnen(self):
        """
        Das gesamte Fenster wird neu gezeichnet.
        Dies passiert nach einem Durchlauf der Hauptroutine des Programms automatisch.
        Will man innerhalb einer Methode ein Neuzeichnen veranlassen (z. B. um nach Bewegung eines Objekts auf
        Berührung zu testen), so kann diese Methode ein Neuzeichnen zu anderer Zeit bewirken.
        """
        Zeichenfenster().FensterNeuZeichnen()

    def NeuZeichnen(self):
        """
        Neuzeichnen des Objekts
        """
        self.image.fill(TRANS)
        self.image.set_colorkey(TRANS)  # Transparente Farbe
        self.geaendert = False

    def NeuPositionieren(self):
        """
        Neupositionieren des Objekts
        """
        self.rect = self.image.get_rect()
        self.rect.topleft = (self.x, self.y)
        self.positionGeaendert = False

    def NeuGedrehtZeichnen(self):
        """
        Neuzeichnen für Winkel != 0
        """
        old_center = self.rect.center
        self.image_gedreht = pygame.transform.rotate(self.image, self.winkel)
        self.rect_gedreht = self.image_gedreht.get_rect()
        self.rect_gedreht.center = old_center

    def _Aktualisieren(self):
        """applies pending changes (the first part of Darstellen)"""
        if self.geaendert:
            self.NeuZeichnen()
        if self.positionGeaendert:
            self.NeuPositionieren()
        if self.winkelGeaendert and self.winkel != 0:
            self.NeuGedrehtZeichnen()

    def Darstellen(self, fenster=None):
        """
        Darstellen
        -- Parameter fenster Fenster, in dem die Darstellung erfolgt
        """
        if fenster is None:
            Zeichenfenster().FensterNeuZeichnen()
            return
        if self.sichtbar:
            self._Aktualisieren()
            if self.winkel == 0:
                fenster.blit(self.image, self.rect)
            else:
                fenster.blit(self.image_gedreht, self.rect_gedreht)

    def PositionSetzen(self, x, y):
        """
        Festlegen der Position des Objekts
        -- Parameter x x-Position
        -- Parameter y y-Position
        """
        self.x = x
        self.y = y
        self.positionGeaendert = True
        _geaendert()

    def GroesseSetzen(self, breite, hoehe):
        """
        Festlegen der Größe des Objekts
        -- Parameter breite Breite des umgebenden Rechtecks
        -- Parameter hoehe Höhe des umgebenden Rechtecks
        """
        self.breite = breite
        self.hoehe = hoehe
        self.image = pygame.Surface([max(0, int(self.breite)), max(0, int(self.hoehe))])
        self.geaendert = True
        self.positionGeaendert = True
        if self.winkel != 0:
            self.winkelGeaendert = True
        _geaendert()

    def FarbeSetzen(self, farbe):
        """
        Festlegen der Farbe des Objekts
        -- Parameter farbe Farbe des Objekts
        """
        self.farbe = self.FarbeGeben(farbe)
        self.geaendert = True
        _geaendert()

    def WinkelSetzen(self, winkel):
        """
        Festlegen des Winkels des Objekts
        -- Parameter winkel Winkel des Objekts
        """
        self.winkel = winkel % 360
        self.winkelGeaendert = True
        _geaendert()

    def SichtbarkeitSetzen(self, sichtbar):
        """
        Festlegen der Sichtbarkeit des Objekts
        -- Parameter sichtbar Sichtbarkeit des Objekts
        """
        self.sichtbar = sichtbar
        _geaendert()

    def Entfernen(self):
        """
        Entfernen des Objekts
        """
        Zeichenfenster().Entfernen(self)

    def FarbeGeben(self, wert):
        """
        Ermittlung des RGB-Farbwertes
        -- Parameter wert Farbe als String (auch RGB wird akzeptiert)
        """
        if isinstance(wert, str):
            wert = wert.strip().lower()
        if wert in ("weiß", "weiss", "white"):
            return WEISS
        elif wert in ("red", "rot"):
            return ROT
        elif wert in ("gruen", "grün", "green"):
            return GRUEN
        elif wert in ("blue", "blau"):
            return BLAU
        elif wert in ("yellow", "gelb"):
            return GELB
        elif wert in ("magenta", "pink"):
            return MAGENTA
        elif wert == "cyan":
            return CYAN
        elif wert == "hellgelb":
            return HELLGELB
        elif wert in ("hellgruen", "hellgrün"):
            return HELLGRUEN
        elif wert == "orange":
            return ORANGE
        elif wert in ("braun", "brown"):
            return BRAUN
        elif wert in ("grau", "grey", "gray"):
            return GRAU
        elif wert in ("transparent", "trans"):
            return TRANS
        elif wert in ("black", "schwarz"):
            return SCHWARZ
        elif isinstance(wert, (tuple, list)) and len(wert) >= 3:
            return tuple(min(255, max(0, int(v))) for v in wert[:3])
        else:
            return SCHWARZ

    def GanzNachVornBringen(self):
        """
        Objekt in den Vordergrund bringen
        """
        Zeichenfenster().GanzNachVornBringen(self)

    def NachVorneBringen(self):
        """
        Objekt eine Ebene nach vorne bringen
        """
        Zeichenfenster().NachVorneBringen(self)

    def NachHintenBringen(self):
        """
        Objekt eine Ebene nach hinten bringen
        """
        Zeichenfenster().NachHintenBringen(self)

    def GanzNachHintenBringen(self):
        """
        Objekt in den Hintergrund bringen
        """
        Zeichenfenster().GanzNachHintenBringen(self)

    def EnthaeltFarbe(self, farbe):
        """
        Überprüft, ob die gegebene Farbe die Farbe des Objekts ist.
        -- Parameter farbe zu überprüfender Farbwert
        -- return Wert gibt an, ob Farben identisch sind
        """
        return self.farbe == self.FarbeGeben(farbe)


class RechteckIntern(Intern):
    """
    Klasse zur Beschreibung des Rechtecks (intern)
    """

    def NeuZeichnen(self):
        """
        Methode zum Zeichnen des internen Rechtecks
        """
        super().NeuZeichnen()
        pygame.draw.rect(self.image, self.farbe, (0, 0, self.breite, self.hoehe))
        if self.winkel != 0:
            super().NeuGedrehtZeichnen()


class BildIntern(Intern):
    """
    Klasse zur Beschreibung des Bildes (intern)
    """

    def __init__(self, farbe, x, y, winkel, sichtbar, dateiangabe):
        """
        Konstruktor der internen Bildklasse
        -- Parameter farbe Farbe des Objekts
        -- Parameter x x-Position
        -- Parameter y y-Position
        -- Parameter winkel Winkel des Objekts
        -- Parameter sichtbar Sichtbarkeit des Objekts
        -- Parameter dateiangabe Bilddatei
        """
        self.datei = dateiangabe
        self.original = pygame.image.load(dateiangabe)
        dim = self.original.get_rect()
        super().__init__(farbe, x, y, dim.width, dim.height, winkel, sichtbar)

    def NeuZeichnen(self):
        """
        Methode zum Zeichnen des Bildes
        """
        self.image = pygame.transform.scale(self.original, [int(self.breite), int(self.hoehe)])
        self.geaendert = False
        if self.winkel != 0:
            super().NeuGedrehtZeichnen()

    def BildSetzen(self, dateiangabe):
        """
        Methode zum Ändern des Bildes
        """
        self.original = pygame.image.load(dateiangabe)
        self.datei = dateiangabe
        dim = self.original.get_rect()
        self.breite = dim.width
        self.hoehe = dim.height
        self.NeuZeichnen()
        _geaendert()

    def GroesseSetzen(self, breite, hoehe):
        self.breite = breite
        self.hoehe = hoehe
        self.NeuZeichnen()
        self.positionGeaendert = True
        _geaendert()

    def beruehrtPunkt(self, posX, posY):
        return self.rect.collidepoint(posX, posY)


class KreisIntern(Intern):
    """
    Klasse zur Beschreibung des Kreises (intern)
    """

    def __init__(self, farbe, x, y, radius, winkel, sichtbar):
        """ Konstruktor der internen Kreisklasse
        -- Parameter farbe Farbe des Objekts
        -- Parameter x x-Position
        -- Parameter y y-Position
        -- Parameter radius Radius des Objekts
        -- Parameter winkel Winkel des Objekts
        -- Parameter sichtbar Sichtbarkeit des Objekts
        """
        super().__init__(farbe, x, y, radius * 2, radius * 2, winkel, sichtbar)

    def NeuZeichnen(self):
        """
        Methode zum Zeichnen des internen Kreises
        """
        super().NeuZeichnen()
        pygame.draw.ellipse(self.image, self.farbe, (0, 0, self.breite, self.hoehe))
        if self.winkel != 0:
            super().NeuGedrehtZeichnen()


class DreieckIntern(Intern):
    """
    Klasse zur Beschreibung des Dreiecks (intern)
    """

    def NeuZeichnen(self):
        """
        Methode zum Zeichnen des internen Dreiecks
        """
        super().NeuZeichnen()
        pygame.draw.polygon(self.image, self.farbe, [(self.breite / 2, 0), (self.breite, self.hoehe), (0, self.hoehe)])
        if self.winkel != 0:
            super().NeuGedrehtZeichnen()


class TextIntern(Intern):
    """
    Klasse zur Beschreibung des Textes (intern)
    """

    def __init__(self, farbe, x, y, textgroesse, winkel, sichtbar):
        """ Konstruktor der internen Textklasse
        -- Parameter farbe Farbe des Objekts
        -- Parameter x x-Position
        -- Parameter y y-Position
        -- Parameter textgroesse Größe des Texts
        -- Parameter winkel Winkel des Objekts
        -- Parameter sichtbar Sichtbarkeit des Objekts
        """
        self.groesse = textgroesse
        self.textinhalt = "Text"
        self.geaendert = True
        super().__init__(farbe, x, y, 0, 0, winkel, sichtbar)

    def TextSetzen(self, text):
        """
        Methode zum Festlegen des Textes
        -- Parameter text darzustellender Text
        """
        self.textinhalt = str(text)
        self.geaendert = True
        _geaendert()

    def TextGroesseSetzen(self, groesse):
        """
        Festlegung der Textgröße
        -- Parameter groesse Schriftgröße
        """
        self.groesse = groesse
        self.geaendert = True
        _geaendert()

    def TextVergroessern(self):
        """
        Vergrößerung der Schrift
        """
        if self.groesse <= 10:
            self.groesse += 1
        elif self.groesse <= 40:
            self.groesse += 2
        else:
            self.groesse += 4
        self.geaendert = True
        _geaendert()

    def TextVerkleinern(self):
        """
        Verkleinerung der Schrift
        """
        if self.groesse <= 10:
            self.groesse -= 1
        elif self.groesse <= 40:
            self.groesse -= 2
        else:
            self.groesse -= 4
        if self.groesse < 1:
            self.groesse = 1
        self.geaendert = True
        _geaendert()

    def NeuZeichnen(self):
        """
        Methode zum Zeichnen des internen Textes
        """
        self.text = _schrift(self.groesse).render(self.textinhalt, True, self.farbe)
        self.textRect = self.text.get_rect()
        self.textRect.topleft = (self.x, self.y)
        self.geaendert = False
        if self.winkel != 0:
            self.NeuGedrehtZeichnen()

    def NeuGedrehtZeichnen(self):
        """
        Methode zum Zeichnen des internen Textes bei Winkel != 0
        """
        old_center = self.textRect.center
        self.textGedreht = pygame.transform.rotate(self.text, self.winkel)
        self.textRectGedreht = self.textGedreht.get_rect()
        self.textRectGedreht.center = old_center

    def _Aktualisieren(self):
        if self.geaendert:
            self.NeuZeichnen()
        if self.positionGeaendert:
            self.NeuPositionieren()

    def Darstellen(self, fenster=None):
        """
        Darstellen des Textes im Fenster
        -- Parameter fenster
        """
        if fenster is None:
            Zeichenfenster().FensterNeuZeichnen()
            return
        self._Aktualisieren()
        if not self.sichtbar:
            return
        if self.winkel == 0:
            fenster.blit(self.text, (self.x, self.y))
        else:
            self.NeuGedrehtZeichnen()
            fenster.blit(self.textGedreht, self.textRectGedreht)

    def NeuPositionieren(self):
        """
        Neupositionieren des Textes
        """
        self.textRect = self.text.get_rect()
        self.textRect.topleft = (self.x, self.y)
        self.rect = self.textRect.copy()
        self.positionGeaendert = False


def _beruehren(a, b):
    """pygame.sprite.collide_mask, but bounding rectangles first: collide_mask builds the masks of sprites without
    mask attribute on each call, which is far too slow for scenes with many objects"""
    if not a.rect.colliderect(b.rect):
        return False
    return pygame.sprite.collide_mask(a, b) is not None


def _zeichne(image, teil):
    """draws an element of a Figur: ("rect"|"ellipse"|"polygon", color, geometry)"""
    art, farbe, geometrie = teil
    if art == "rect":
        pygame.draw.rect(image, farbe, geometrie)
    elif art == "ellipse":
        pygame.draw.ellipse(image, farbe, geometrie)
    else:
        pygame.draw.polygon(image, farbe, geometrie)


class FigurIntern(Intern):
    """
    Klasse zur Beschreibung der Figur (intern)
    """

    def __init__(self, x, y, groesse, winkel, sichtbar):
        """
        Konstruktor der internen Figurklasse
        -- Parameter x x-Position
        -- Parameter y y-Position
        -- Parameter groesse Größe der Figur
        -- Parameter winkel Winkel des Objekts
        -- Parameter sichtbar Sichtbarkeit des Objekts
        """
        self.xD = x
        self.yD = y
        self.homeX = x
        self.homeY = y
        self.homeWinkel = 0
        self.figurenliste = []
        self.IstStandardfigur = True
        super().__init__((255, 255, 255), x, y, groesse, groesse, winkel, sichtbar)
        self.farbliste = []
        self.bausteine = []
        self.StandardfigurErzeugen()
        self.groesse = groesse
        self.maxVal = 50

    def PositionSetzen(self, x, y):
        """
        Setzt die Position der Figur.
        -- Parameter x x-Position der Mitte der Figur
        -- Parameter y y-Position der Mitte der Figur
        """
        super().PositionSetzen(x, y)
        self.xD = x
        self.yD = y

    def Gehen(self, laenge):
        """
        Verschiebt die Figur in die Richtung ihres Winkels.
        -- Parameter laenge Anzahl der Längeneinheiten
        """
        neuX = self.xD + math.cos(self.winkel * math.pi / 180) * laenge
        neuY = self.yD - math.sin(self.winkel * math.pi / 180) * laenge
        self.xD = neuX
        self.yD = neuY
        self.x = round(neuX)
        self.y = round(neuY)
        self.positionGeaendert = True
        _geaendert()

    def GroesseSetzen(self, groesse):
        """
        Setzt die Größe der Figur.
        -- Parameter groesse Größe des umgebenden Quadrats
        """
        super().GroesseSetzen(int(groesse * self.maxVal / 50), int(groesse * self.maxVal / 50))
        self.groesse = groesse
        self.FigurNeuAufbauen()

    def FigurNeuAufbauen(self):
        self.figurenliste.clear()
        if self.IstStandardfigur:
            self.StandardfigurErzeugen()
        else:
            versatz = (self.maxVal * self.groesse / 50 - self.groesse) / 2 + self.groesse / 2

            def k(wert):
                return int(round(versatz + self.groesse * wert / 100))

            def l(wert):
                return int(round(self.groesse * wert / 100))

            for element in self.bausteine:
                if element[0] == "Rechteck":
                    self.figurenliste.append(("rect", element[5], (k(element[1]), k(element[2]), l(element[3]), l(element[4]))))
                elif element[0] == "Ellipse":
                    self.figurenliste.append(("ellipse", element[5], (k(element[1]), k(element[2]), l(element[3]), l(element[4]))))
                elif element[0] == "Dreieck":
                    # element: "Dreieck", x1, x2, x3, y1, y2, y3, farbe
                    self.figurenliste.append(("polygon", element[7], [(k(element[1]), k(element[4])),
                                                                      (k(element[2]), k(element[5])),
                                                                      (k(element[3]), k(element[6]))]))
        self.NeuZeichnen()
        self.PositionSetzen(self.xD, self.yD)

    def ZumStartpunktGehen(self):
        """
        Bringt die Figur zu ihrem Startpunkt.
        """
        self.x = self.homeX
        self.y = self.homeY
        self.xD = self.x
        self.yD = self.y
        self.winkel = self.homeWinkel
        self.positionGeaendert = True
        self.winkelGeaendert = True
        _geaendert()

    def NeuZeichnen(self):
        """
        Zeichnet die Figur neu im Fenster.
        """
        super().NeuZeichnen()
        for teil in self.figurenliste:
            if callable(teil):
                teil()
            else:
                _zeichne(self.image, teil)
        if self.winkel != 0:
            super().NeuGedrehtZeichnen()
        self.mask = pygame.mask.from_surface(self.image)

    def NeuPositionieren(self):
        """
        Positioniert die Figur neu.
        """
        self.rect = self.image.get_rect()
        self.rect.center = (self.x, self.y)
        self.positionGeaendert = False

    def Beruehrt(self):
        """
        Testet, ob die Figur eine andere Figur (Turtle, Rechteck,...) berührt.
        -- return True, wenn die Figur und eine Grafikfigur überlappen
        """
        zf = Zeichenfenster()
        zf._VorKollision()
        for figur in zf.figurenliste.sprites():
            if figur is not self and not isinstance(figur, TextIntern) and figur.sichtbar:
                if _beruehren(self, figur):
                    return True
        return False

    def BeruehrtFarbe(self, farbe):
        """
        Testet, ob die Figur eine Objekt berührt, das die gegebene Farbe enthält.
        (die Farbe muss nicht unbedingt sichtbar oder direkt berührt werden)
        -- Parameter farbe Farbe, auf die getestet werden soll.
        -- return True wenn ein Objekt mit der Farbe berührt wird.
        """
        zf = Zeichenfenster()
        zf._VorKollision()
        for figur in zf.figurenliste.sprites():
            if figur is not self and not isinstance(figur, TextIntern) and figur.sichtbar:
                if _beruehren(self, figur):
                    if figur.EnthaeltFarbe(self.FarbeGeben(farbe)):
                        return True
        return False

    def BeruehrtObjekt(self, objekt):
        """
        Testet, ob die Figur eine Objekt berührt.
        -- Parameter objekt Objekt, mit dem eine Überschneidung geprüft werden soll.
        -- return True wenn das übergebene Objekt die Figur berührt.
        """
        symbol = getattr(objekt, "symbol", objekt)
        if isinstance(symbol, TextIntern):
            return False
        Zeichenfenster()._VorKollision()
        return _beruehren(self, symbol)

    def StandardfigurErzeugen(self):
        """
        Erzeugt eine Standardfigur
        """
        if not self.IstStandardfigur:
            self.bausteine.clear()
            self.figurenliste.clear()
            self.image.fill(TRANS)
            self.IstStandardfigur = True
            self.maxVal = 50
            groesse = getattr(self, "groesse", self.breite)
            Intern.GroesseSetzen(self, groesse, groesse)
        self.figurenliste.append(lambda: pygame.draw.polygon(self.image, GELB, [(0, 0), (self.breite, self.hoehe / 2), (0, self.hoehe)]))
        self.figurenliste.append(lambda: pygame.draw.ellipse(self.image, BLAU, (self.breite / 2 - 4, self.hoehe / 2 - 4, 8, 8)))
        self.farbliste = [GELB, BLAU]
        self.geaendert = True
        self.maxVal = 50
        _geaendert()

    def _NeuerBaustein(self, baustein, farbe):
        if self.IstStandardfigur:
            self.figurenliste.clear()
            self.image.fill(TRANS)
            self.IstStandardfigur = False
            self.farbliste = []
        farbeCodiert = self.FarbeGeben(farbe)
        if farbeCodiert not in self.farbliste:
            self.farbliste.append(farbeCodiert)
        self.bausteine.append(baustein + [farbeCodiert])

    def FigurteilFestlegenRechteck(self, x, y, breite, hoehe, farbe):
        """ Erzeugt ein neues, rechteckiges Element.
        Alle Werte beziehen sich auf eine Figur der Größe 100x100 und den Koordinaten (0|0) in der Mitte des Quadrats
        -- Parameter x x-Wert der linken oberen Ecke des Rechtecks innerhalb der Figur (-50<=x<=50)
        -- Parameter y y-Wert der linken oberen Ecke des Rechtecks innerhalb der Figur (-50<=y<=50)
        -- Parameter breite Breite des Rechtecks innerhalb der Figur (0<=breite<=50-x)
        -- Parameter hoehe Höhe des Rechtecks innerhalb der Figur (0<=hoehe<=50-x)
        -- Parameter farbe Farbe des Figurelements
        """
        self._NeuerBaustein(["Rechteck", x, y, breite, hoehe], farbe)
        self._Ausdehnen(-x, -y, x + breite, y + hoehe)
        self.FigurNeuAufbauen()

    def FigurteilFestlegenEllipse(self, x, y, breite, hoehe, farbe):
        """ Erzeugt ein neues, elliptisches Element.
        Alle Werte beziehen sich auf eine Figur der Größe 100x100 und den Koordinaten (0|0) in der Mitte des Quadrats
        -- Parameter x x-Wert der linken oberen Ecke des Rechtecks, das die Ellipse umgibt, innerhalb der Figur (-50<=x<=50)
        -- Parameter y y-Wert der linken oberen Ecke des Rechtecks, das die Ellipse umgibt, innerhalb der Figur (-50<=y<=50)
        -- Parameter breite Breite des Rechtecks, das die Ellipse umgibt, innerhalb der Figur (0<=breite<=50-x)
        -- Parameter hoehe Höhe des Rechtecks, das die Ellipse umgibt, innerhalb der Figur (0<=hoehe<=50-x)
        -- Parameter farbe Farbe des Figurelements
        """
        self._NeuerBaustein(["Ellipse", x, y, breite, hoehe], farbe)
        self._Ausdehnen(-x, -y, x + breite, y + hoehe)
        self.FigurNeuAufbauen()

    def FigurteilFestlegenDreieck(self, x1, y1, x2, y2, x3, y3, farbe):
        """ Erzeugt ein neues, dreieckiges Element einer eigenen Darstellung der Figur.
        Alle Werte beziehen sich auf eine Figur der Größe 100x100 und den Koordinaten (0|0) in der Mitte des Quadrats
        -- Parameter x1 x-Wert des ersten Punktes innerhalb der Figur (-50<=x1<=50)
        -- Parameter y1 y-Wert des ersten Punktes innerhalb der Figur (-50<=y1<=50)
        -- Parameter x2 x-Wert des zweiten Punktes innerhalb der Figur (-50<=x2<=50)
        -- Parameter y2 y-Wert des zweiten Punktes innerhalb der Figur (-50<=y2<=50)
        -- Parameter x3 x-Wert des dritten Punktes innerhalb der Figur (-50<=x3<=50)
        -- Parameter y3 y-Wert des dritten Punktes innerhalb der Figur (-50<=y3<=50)
        -- Parameter farbe Farbe des Figurelements
        """
        self._NeuerBaustein(["Dreieck", x1, x2, x3, y1, y2, y3], farbe)
        werte = [x1, x2, x3, y1, y2, y3]
        self._Ausdehnen(*([-w for w in werte] + werte), immer=True)
        self.FigurNeuAufbauen()

    def _Ausdehnen(self, *werte, immer=False):
        """the figure's square grows if an element reaches beyond -50..50"""
        neu = max([self.maxVal] + list(werte))
        if neu > self.maxVal or immer:
            self.maxVal = neu
            Intern.GroesseSetzen(self, int(self.groesse * self.maxVal / 50) + 1, int(self.groesse * self.maxVal / 50) + 1)

    def EnthaeltFarbe(self, farbe):
        """
        Testet, ob die Figur die Farbe enthält.
        -- Parameter farbe zu überprüfende Farbe
        -- return wahr, wenn die Farbe vorhanden ist.
        """
        return self.FarbeGeben(farbe) in self.farbliste


class TurtleIntern(Intern):
    """
    Klasse zur Beschreibung der Turtle (intern)
    """

    def __init__(self, farbe, x, y, groesse, winkel, sichtbar):
        """
        Initialisierungsmethode verwaltet die Attribute für Position und Aussehen.
        """
        self.xD = x
        self.yD = y
        self.homeX = x
        self.homeY = y
        self.homeWinkel = 0
        self.stiftUnten = True
        self.farbliste = []
        zf = Zeichenfenster()
        self.zeichenflaeche = pygame.Surface([zf.FENSTERBREITE, zf.FENSTERHOEHE])
        self.zeichenflaeche.fill(TRANS)  # transparente Füllung
        self.zeichenflaeche.set_colorkey(TRANS)  # transparente Farbe
        self.sichtbarkeitZeichenflaeche = True
        self.schwanzspitze = Schwanzspitze()
        self.schwanzspitze.PositionSetzen(x, y)
        super().__init__(farbe, x, y, 60, 25, winkel, sichtbar)

    def PositionSetzen(self, x, y):
        """
        Setzt die Position der Turtle (Position der Schwanzspitze). Bei der Positionsänderung wird auch bei
        abgesenktem Stift keine Linie gezeichnet.
        -- Parameter x x-Position der Schwanzspitze
        -- Parameter y y-Position der Schwanzspitze
        """
        super().PositionSetzen(x, y)
        self.xD = x
        self.yD = y
        self.schwanzspitze.rect.topleft = (self.x, self.y)

    def Gehen(self, laenge):
        """
        Verschiebt die Turtle in die Richtung ihres Winkels.
        -- Parameter laenge Anzahl der Längeneinheiten
        """
        neuX = self.xD + math.cos(self.winkel * math.pi / 180) * laenge
        neuY = self.yD - math.sin(self.winkel * math.pi / 180) * laenge
        if self.stiftUnten:
            pygame.draw.line(self.zeichenflaeche, self.farbe, (self.x, self.y), (round(neuX), round(neuY)))
        self.xD = neuX
        self.yD = neuY
        self.x = round(neuX)
        self.y = round(neuY)
        self.schwanzspitze.PositionSetzen(self.x, self.y)
        self.positionGeaendert = True
        _geaendert()

    def StiftHeben(self):
        """
        Turtle bewegt sich danach, ohne zu zeichnen.
        """
        self.stiftUnten = False

    def StiftSenken(self):
        """
        Turtle wechselt in den Zeichenmodus.
        """
        self.stiftUnten = True

    def ZumStartpunktGehen(self):
        """
        Turtle geht zum Startpunkt
        """
        self.x = self.homeX
        self.y = self.homeY
        self.xD = self.x
        self.yD = self.y
        self.winkel = self.homeWinkel
        self.schwanzspitze.rect.topleft = (self.x, self.y)
        self.positionGeaendert = True
        self.winkelGeaendert = True
        _geaendert()

    def SichtbarkeitZeichenflaecheSetzen(self, wert):
        """
        Schaltet die Sichtbarkeit der Zeichnung ein oder aus.
        Erlaubte Parameterwerte: true, false
        -- Parameter wert (neue) Sichtbarkeit der Zeichenfläche
        """
        self.sichtbarkeitZeichenflaeche = wert
        _geaendert()

    def Beruehrt(self):
        """
        Testet, ob die Turtle ein Grafikelement berührt.
        -- return True, wenn die Turtle und eine Grafikfigur überlappen
        """
        zf = Zeichenfenster()
        zf._VorKollision()
        for figur in zf.figurenliste.sprites():
            if figur is not self and not isinstance(figur, TextIntern) and figur.sichtbar:
                if _beruehren(self.schwanzspitze, figur):
                    return True
        return False

    def BeruehrtFarbe(self, farbe):
        """
        Testet, ob die Turtle mit der Schwanzspitze eine gegebene Farbe berührt
        -- Parameter farbe Farbe, auf die getestet werden soll.
        - return True wenn ein Objekt mit der Farbe berührt wird.
        """
        if 22.5 <= self.winkel < 67.5:
            x, y = self.x - 2, self.y + 2
        elif 67.5 <= self.winkel < 112.5:
            x, y = self.x, self.y + 2
        elif 112.5 <= self.winkel < 157.5:
            x, y = self.x + 2, self.y + 2
        elif 157.5 <= self.winkel < 202.5:
            x, y = self.x + 2, self.y
        elif 202.5 <= self.winkel < 247.5:
            x, y = self.x + 2, self.y - 2
        elif 247.5 <= self.winkel < 292.5:
            x, y = self.x, self.y - 2
        elif 292.5 <= self.winkel < 337.5:
            x, y = self.x - 2, self.y - 2
        else:
            x, y = self.x - 2, self.y
        zf = Zeichenfenster()
        if zf.fenster is None:
            return False
        if x < 0 or y < 0 or x >= zf.FENSTERBREITE or y >= zf.FENSTERHOEHE:
            return False
        if zf._dirty:
            # the original reads the last frame of its thread; here the window shows the current state
            zf._Rendern()
        wert1 = zf.fenster.get_at((int(x), int(y)))
        wert2 = self.FarbeGeben(farbe)
        return tuple(wert1)[:3] == tuple(wert2)[:3]

    def BeruehrtObjekt(self, objekt):
        """
        Testet, ob die Turtle eine Objekt berührt.
        -- Parameter objekt Objekt, mit dem eine Überschneidung geprüft werden soll.
        -- return true wenn das übergebene Objekt mit der Farbe berührt.
        """
        symbol = getattr(objekt, "symbol", objekt)
        if isinstance(symbol, TextIntern):
            return True
        Zeichenfenster()._VorKollision()
        return _beruehren(self.schwanzspitze, symbol)

    def EnthaeltFarbe(self, farbe):
        """
        Testet, ob die Turtle eine Farbe enthält.
        -- Parameter farbe Farbe, die geprüft werden soll.
        -- return true wenn die Turtle die Farbe enthält.
        """
        farbe = self.FarbeGeben(farbe)
        return farbe in self.farbliste or farbe == self.farbe

    def NeuZeichnen(self):
        """
        Zeichnet die Turtle neu.
        """
        super().NeuZeichnen()
        # Kopf
        pygame.draw.ellipse(self.image, GRUEN, (50, 7, 10, 12))
        # Beine
        pygame.draw.ellipse(self.image, GRUEN, (36, 0, 8, 25))
        pygame.draw.ellipse(self.image, GRUEN, (44, 0, 8, 25))
        # Augen
        pygame.draw.ellipse(self.image, self.farbe, (55, 9, 3, 2))
        pygame.draw.ellipse(self.image, self.farbe, (55, 14, 3, 2))
        # Schwanz
        pygame.draw.ellipse(self.image, self.farbe, (30, 10, 10, 5))
        # Rumpf
        pygame.draw.ellipse(self.image, BRAUN, (32, 2, 24, 21))
        self.schwanzspitze.NeuZeichnen(self.x, self.y, self.farbe)
        self.farbliste = [GRUEN, BRAUN]
        if self.winkel != 0:
            super().NeuGedrehtZeichnen()

    def NeuPositionieren(self):
        """
        Positioniert die Turtle neu.
        """
        self.rect = self.image.get_rect()
        self.rect.center = (self.x, self.y)
        self.positionGeaendert = False

    def Darstellen(self, fenster=None):
        """
        Stellt die Turtle dar.
        -- Parameter fenster Fenster zur Darstellung
        """
        if fenster is None:
            Zeichenfenster().FensterNeuZeichnen()
            return
        if self.sichtbarkeitZeichenflaeche:
            fenster.blit(self.zeichenflaeche, self.zeichenflaeche.get_rect())
        super().Darstellen(fenster)

    def Loeschen(self):
        """
        Löscht die Zeichenfläche.
        """
        self.zeichenflaeche.fill(TRANS)
        _geaendert()


class Schwanzspitze(pygame.sprite.Sprite):
    """
    Klasse zur Beschreibung der Schwanzspitze der Turtle (intern)
    """

    def __init__(self):
        """
        Der Konstruktor erzeugt das Objekt und verwaltet die Attribute für Position und Aussehen.
        """
        pygame.sprite.Sprite.__init__(self)
        self.image = pygame.Surface([5, 5])
        self.image.fill(ROT)
        self.rect = self.image.get_rect()

    def PositionSetzen(self, x, y):
        """
        Setzt die Position der Schwanzspitze
        -- Parameter x x-Position der Schwanzspitze
        -- Parameter y y-Position der Schwanzspitze
        """
        self.rect.topleft = (x, y)

    def NeuZeichnen(self, x, y, farbe):
        """
        Zeichnet die Schwanzspitze neu.
        """
        self.image.fill((255, 255, 255))
        self.image.set_colorkey(TRANS)
        self.rect = self.image.get_rect()
        self.rect.center = (x, y)
        pygame.draw.rect(self.image, farbe, (0, 0, 1, 1))


# --------------------------------------------- clock and ide adapter ---------------------------------------------

_EREIGNIS_METHODEN = ("AktionAusfuehren", "TasteGedrueckt", "MausGeklickt")
# classes whose event methods do nothing (Figur, Turtle, Ereignisbehandlung; set by graphics_and_games_klassen.py)
BASISKLASSEN = ()


def _hat_akteure():
    """Is there an observer whose class overrides one of the event methods? Then the program keeps running after
    its main code (the original's window stays open until it's closed)."""
    zf = SingletonMeta._instanz
    if zf is None:
        return False
    basisklassen = BASISKLASSEN
    for beobachter in zf.beobachter:
        klasse = type(beobachter)
        for name in _EREIGNIS_METHODEN:
            methode = getattr(klasse, name, None)
            if methode is not None and all(getattr(b, name, None) is not methode for b in basisklassen):
                return True
    return False


def _laufen(ende=None, bis_untaetig=False):
    """Runs the clock until ende (time.perf_counter()) or, if bis_untaetig, while there are actors."""
    while True:
        zf = SingletonMeta._instanz
        if zf is None:
            if ende is not None:
                ide_base.wait(max(0.0, ende - time.perf_counter()))
            return
        jetzt = time.perf_counter()
        periode = 1 / max(float(zf.FPS), 0.1)
        if zf._naechster_takt is None:
            zf._naechster_takt = jetzt
        if jetzt >= zf._naechster_takt:
            zf._naechster_takt += periode
            if zf._naechster_takt < jetzt:
                zf._naechster_takt = jetzt + periode  # the program was busy: no burst of ticks
            zf._Takt()
            continue
        if bis_untaetig and not _hat_akteure():
            return
        if ende is not None and jetzt >= ende:
            return
        ziel = zf._naechster_takt if ende is None else min(zf._naechster_takt, ende)
        ide_base.wait(ziel - jetzt)


_vorheriger_sleep_hook = ide_base.SLEEP_HOOK


def _schlafen(sekunden):
    """Replaces waiting in time.sleep (ide_base.SLEEP_HOOK): the clock runs meanwhile."""
    zf = SingletonMeta._instanz
    if zf is None:
        if _vorheriger_sleep_hook is not None:
            _vorheriger_sleep_hook(sekunden)
        else:
            ide_base.wait(sekunden)
        return
    ende = time.perf_counter() + max(0.0, sekunden)
    if zf._im_takt:
        # time.sleep inside AktionAusfuehren or an event method: no further ticks, but the IDE shows the changes
        while True:
            zf._Zeigen()
            rest = ende - time.perf_counter()
            if rest <= 0:
                return
            ide_base.wait(min(rest, 1 / FRAMES_PER_SECOND))
    else:
        _laufen(ende)


def _vor_dem_warten(lang):
    """The program is going to wait (pause, input, single step, ...): the IDE shows the current state."""
    zf = SingletonMeta._instanz
    if zf is not None and zf._dirty:
        zf._Zeigen(0.1 if lang else 0)


def begin_run():
    SingletonMeta._instanz = None
    _FONTS.clear()


def after_main():
    """Called by ide_runner.py after the main program: the window shows the final state; the program keeps
    running while there are observers which react to the clock, keys or the mouse."""
    zf = SingletonMeta._instanz
    if zf is None:
        return
    zf._dirty = True
    zf._Zeigen(0.5)
    if _hat_akteure():
        _laufen(bis_untaetig=True)
        zf._dirty = True
        zf._Zeigen(0.5)


def end_run():
    """pygame is shut down after each run (see ide_pygame.end_run)."""
    SingletonMeta._instanz = None
    _FONTS.clear()


ide_base.SLEEP_HOOK = _schlafen
ide_base.BEFORE_WAIT_HOOKS.append(_vor_dem_warten)
