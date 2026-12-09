/**
 * Stubs of Graphics and Games (python modules in ../runtime/gng) for the language server: classes, methods and
 * their documentation (completion, hover, signature help, type checks). The library is german (Klaus Reinold,
 * informatikschulbuch.de), so the documentation is the german one of the original source.
 *
 * Modules: graphics_and_games_klassen (classes for the programs, re-exports Zeichenfenster and the colors like the
 * original's star import), intern.zeichenfenster (Zeichenfenster).
 */

const FARBE_DOC = `Erlaubte Farben sind: "weiß", "weiss", "rot", "grün", "gruen", "blau", "gelb", "magenta", "cyan", "hellgelb", "hellgrün", "hellgruen", "orange", "braun", "grau", "schwarz", "transparent". Außerdem sind rgb-Farbwerte erlaubt in der Form (r, g, b), die Zahlen jeweils aus dem Bereich 0..255.`;

const ZEICHENFENSTER_STUB = `"""Graphics and Games: das Zeichenfenster und die internen Klassen der Bibliothek."""
from typing import Any, Callable

Farbe = str | tuple[int, int, int]

TRANS: tuple[int, int, int]
WEISS: tuple[int, int, int]
ROT: tuple[int, int, int]
GRUEN: tuple[int, int, int]
BLAU: tuple[int, int, int]
GELB: tuple[int, int, int]
MAGENTA: tuple[int, int, int]
CYAN: tuple[int, int, int]
HELLGELB: tuple[int, int, int]
HELLGRUEN: tuple[int, int, int]
ORANGE: tuple[int, int, int]
BRAUN: tuple[int, int, int]
GRAU: tuple[int, int, int]
SCHWARZ: tuple[int, int, int]

class Zeichenfenster:
    """Klasse zur Steuerung des Zeichenfensters (800 x 600 Pixel, rechts unten Start/Stop-Button und Tempo-Regler). Es gibt nur ein Objekt dieser Klasse: Zeichenfenster() liefert immer dasselbe Fenster.
    Der Taktgeber ruft AktionAusfuehren der Beobachter auf, während das Hauptprogramm wartet (time.sleep) und nachdem es zu Ende ist: Das Programm läuft dann weiter, solange es Figuren, Turtles oder Ereignisbehandlungen gibt, die AktionAusfuehren, TasteGedrueckt oder MausGeklickt überschreiben."""
    FENSTERBREITE: int
    FENSTERHOEHE: int
    FPS: float
    """Takte pro Sekunde"""
    nichtGestoppt: bool
    """True, wenn der Taktgeber läuft"""
    figurenliste: Any
    beobachter: list[Any]
    gedrueckte_tasten: list[str]
    fenster: Any
    """die pygame-Surface des Fensters"""
    def __init__(self) -> None: ...
    def ObjektEinfuegen(self, figur: Any) -> None:
        """Fügt eine Figur in die Liste der zu verwaltenden Objekte ein
        -- Parameter figur einzufügendes Objekt (interne Klasse)"""
        ...
    def BeobachterRegistrieren(self, beobachter: Any) -> None:
        """Registriert ein Objekt (Turtle, Figur oder Ereignisbehandlung) als Beobachter.
        -- Parameter beobachter einzufügender Beobachter"""
        ...
    def BeobachterEntfernen(self, beobachter: Any) -> None:
        """Entfernt ein Objekt (Turtle, Figur oder Ereignisbehandlung) als Beobachter.
        -- Parameter beobachter zu entfernender Beobachter"""
        ...
    def AktionAusfuehren(self) -> None:
        """Informiert die Beobachter (Turtles, Figuren und Ereignisbehandlungs-Objekte) über einen Taktschlag"""
        ...
    def MausGeklickt(self, button: int, pos: tuple[int, int]) -> None:
        """Informiert die Beobachter über einen Mausklick
        -- Parameter button Maustaste (1-links, 2-Mausrad, 3-rechts, 4-Mausrad nach oben, 5-Mausrad nach unten)
        -- Parameter pos Position des Mausklicks"""
        ...
    def TasteGedrueckt(self, taste: str) -> None:
        """Informiert die Beobachter über einen Tastendruck
        -- Parameter taste gedrückte Taste"""
        ...
    def Pausieren(self) -> None:
        """Taktgeber unterbricht Benachrichtigungen der Beobachter."""
        ...
    def Stoppen(self) -> None:
        """Taktgeber unterbricht Benachrichtigungen der Beobachter."""
        ...
    def Starten(self) -> None:
        """Taktgeber nimmt Benachrichtigungen der Beobachter wieder auf."""
        ...
    def ButtonGeben(self) -> Any:
        """Gibt den Button zurück"""
        ...
    def SchieberGeben(self) -> Any:
        """Gibt den Schieberegler zurück"""
        ...
    def TaktdauerSetzen(self, ms: float) -> None:
        """Methode zum Setzen der Taktdauer
        -- Parameter ms Taktdauer in Millisekunden (Wertebereich 1..1000)"""
        ...
    def GeschwindigkeitSetzen(self, fps: float) -> None:
        """Methode zum Setzen der Geschwindigkeit
        -- Parameter fps frames per second - Takte pro Sekunde"""
        ...
    def GanzNachVornBringen(self, figur: Any) -> None:
        """Bringt eine Figur ganz nach vorne."""
        ...
    def GanzNachHintenBringen(self, figur: Any) -> None:
        """Bringt eine Figur ganz nach hinten."""
        ...
    def NachHintenBringen(self, figur: Any) -> None:
        """Bringt eine Figur eine Ebene nach hinten."""
        ...
    def NachVorneBringen(self, figur: Any) -> None:
        """Bringt eine Figur eine Ebene nach vorne."""
        ...
    def Entfernen(self, figur: Any) -> None:
        """Entfernt eine Figur."""
        ...
    def FensterNeuZeichnen(self) -> None:
        """Neuzeichnen des Fensters."""
        ...
    def Darstellen(self) -> None:
        """Neuzeichnen des Fensters (wie FensterNeuZeichnen)."""
        ...

def __getattr__(name: str) -> Any: ...
`;

/** methods shared by Dreieck, Kreis, Rechteck and Text */
function shapeMethods(name: string, article: string): string {
    return `
    def Drehen(self, grad: float) -> None:
        """Dreht ${article} ${name}.
        -- Parameter grad Drehwinkel (mathematisch positiver Drehsinn) im Gradmaß"""
        ...
    def WinkelSetzen(self, winkel: float) -> None:
        """Setzt den Drehwinkel. Die Winkelangabe ist in Grad, positive Werte drehen gegen den Uhrzeigersinn, negative Werte drehen im Uhrzeigersinn (mathematisch positiver Drehsinn).
        -- Parameter winkel der (neue) Drehwinkel"""
        ...
    def FarbeSetzen(self, farbe: Farbe) -> None:
        """Setzt die Farbe. ${FARBE_DOC}
        -- Parameter farbe (neue) Farbe"""
        ...
    def SichtbarkeitSetzen(self, sichtbar: bool) -> None:
        """Schaltet die Sichtbarkeit ein oder aus.
        -- Parameter sichtbar (neue) Sichtbarkeit"""
        ...
    def Entfernen(self) -> None:
        """Entfernt ${article} ${name} aus dem Zeichenfenster."""
        ...
${layerMethods(name, article)}`;
}

function layerMethods(name: string, article: string): string {
    return `    def NachVorneBringen(self) -> None:
        """Bringt ${article} ${name} eine Ebene nach vorn."""
        ...
    def GanzNachVornBringen(self) -> None:
        """Bringt ${article} ${name} in die vorderste Ebene."""
        ...
    def NachHintenBringen(self) -> None:
        """Bringt ${article} ${name} eine Ebene nach hinten."""
        ...
    def GanzNachHintenBringen(self) -> None:
        """Bringt ${article} ${name} in die hinterste Ebene."""
        ...
`;
}

/** methods of Figur and Turtle which the clock, the keyboard and the mouse call */
function eventMethods(): string {
    return `    def AktionAusfuehren(self) -> None:
        """Aktionsmethode, die bei jedem Taktschlag ausgeführt wird. Muss bei Bedarf in einer Unterklasse überschrieben werden."""
        ...
    def TasteGedrueckt(self, taste: str, /) -> None:
        """Aktionsmethode, die bei jedem Takt für jede gedrückte Taste ausgelöst wird ("left", "right", "up", "down", "space", "a", ...). Muss bei Bedarf in einer Unterklasse überschrieben werden.
        -- Parameter taste gedrückte Taste"""
        ...
    def MausGeklickt(self, posX: int, posY: int, button: int, /) -> None:
        """Aktionsmethode, die bei jedem Mausklick ausgelöst wird. Muss bei Bedarf von einer Unterklasse überschrieben werden.
        -- Parameter posX Position des Mausklicks
        -- Parameter posY Position des Mausklicks
        -- Parameter button Maustaste (1-links, 2-Mausrad, 3-rechts, 4-Mausrad nach oben, 5-Mausrad nach unten)"""
        ...
`;
}

function moverMethods(name: string, article: string): string {
    return `    def Gehen(self, laenge: float) -> None:
        """Verschiebt ${article} ${name} in die Richtung ${article == "die" ? "ihres" : "seines"} Winkels.
        -- Parameter laenge Anzahl der Längeneinheiten"""
        ...
    def PositionSetzen(self, x: float, y: float) -> None:
        """Setzt die Position ${name == "Turtle" ? "der Turtle (Position der Schwanzspitze). Bei der Positionsänderung wird auch bei abgesenktem Stift keine Linie gezeichnet." : "der Figur (Mitte)."}"""
        ...
    def Drehen(self, grad: float) -> None:
        """Dreht ${article} ${name}.
        -- Parameter grad Drehwinkel (mathematisch positiver Drehsinn) im Gradmaß"""
        ...
    def WinkelSetzen(self, winkel: float) -> None:
        """Setzt den Drehwinkel. Die Winkelangabe ist in Grad, positive Werte drehen gegen den Uhrzeigersinn (mathematisch positiver Drehsinn). 0°: rechts; 90°: oben; 180°: links; 270° unten
        -- Parameter winkel der (neue) Drehwinkel"""
        ...
    def WinkelGeben(self) -> float:
        """Liefert den Winkel."""
        ...
    def XPositionGeben(self) -> float:
        """Liefert die x-Position."""
        ...
    def YPositionGeben(self) -> float:
        """Liefert die y-Position."""
        ...
    def ZumStartpunktGehen(self) -> None:
        """Bringt ${article} ${name} zu ${article == "die" ? "ihrem" : "seinem"} Startpunkt."""
        ...
    def SichtbarkeitSetzen(self, sichtbar: bool) -> None:
        """Schaltet die Sichtbarkeit ein oder aus."""
        ...
    def Entfernen(self) -> None:
        """Entfernt ${article} ${name} aus dem Zeichenfenster."""
        ...
    def Beruehrt(self) -> bool:
        """Testet, ob ${article} ${name} ein Grafikelement berührt.
        -- return True, wenn ${article} ${name} und eine Grafikfigur überlappen"""
        ...
    def BeruehrtFarbe(self, farbe: Farbe) -> bool:
        """${name == "Turtle" ? "Testet, ob die Turtle mit der Schwanzspitze eine gegebene Farbe berührt." : "Testet, ob die Figur ein Objekt berührt, das die gegebene Farbe enthält (die Farbe muss nicht unbedingt sichtbar oder direkt berührt werden)."}
        -- Parameter farbe Farbe, auf die getestet werden soll.
        -- return True, wenn ein Objekt mit der Farbe berührt wird."""
        ...
    def BeruehrtObjekt(self, objekt: Any) -> bool:
        """Testet, ob ${article} ${name} ein Objekt berührt.
        -- Parameter objekt Objekt, mit dem eine Überschneidung geprüft werden soll."""
        ...
    def FensterNeuZeichnen(self) -> None:
        """Das gesamte Fenster wird neu gezeichnet. Dies passiert nach jedem Takt automatisch. Will man innerhalb einer Methode ein Neuzeichnen veranlassen (z. B. um nach Bewegung eines Objekts auf Berührung zu testen), so kann diese Methode ein Neuzeichnen zu anderer Zeit bewirken."""
        ...
${layerMethods(name, article)}`;
}

const KLASSEN_STUB = `"""Graphics and Games (Klaus Reinold, informatikschulbuch.de): Rechteck, Kreis, Dreieck, Text, Figur, Turtle und Ereignisbehandlung. Die Objekte werden im Zeichenfenster (800 x 600) dargestellt.
Figur, Turtle und Ereignisbehandlung reagieren auf den Taktgeber (Start/Stop-Button oder Starten()), Tasten und Mausklicks, wenn eine Unterklasse AktionAusfuehren, TasteGedrueckt bzw. MausGeklickt überschreibt."""
from typing import Any
from intern.zeichenfenster import Zeichenfenster as Zeichenfenster, Farbe as Farbe, TRANS as TRANS, WEISS as WEISS, ROT as ROT, GRUEN as GRUEN, BLAU as BLAU, GELB as GELB, MAGENTA as MAGENTA, CYAN as CYAN, HELLGELB as HELLGELB, HELLGRUEN as HELLGRUEN, ORANGE as ORANGE, BRAUN as BRAUN, GRAU as GRAU, SCHWARZ as SCHWARZ

class Dreieck:
    """Dreieck, beschrieben durch die Position seiner Spitze, Breite und Höhe."""
    x: float
    y: float
    winkel: float
    breite: float
    hoehe: float
    farbe: Farbe
    sichtbar: bool
    symbol: Any
    def __init__(self, x: float = 60, y: float = 10, winkel: float = 0, breite: float = 100, hoehe: float = 100, farbe: Farbe = "rot", sichtbar: bool = True) -> None:
        """Die Initalisierungsmethode sorgt für die Anfangsbelegung der Attribute für Position und Aussehen.
        -- Parameter x anfängliche x-Position der Spitze (Standardwert: 60)
        -- Parameter y anfängliche y-Position der Spitze (Standardwert: 10)
        -- Parameter winkel anfänglicher Winkel (Standardwert: 0)
        -- Parameter breite anfängliche Breite (Standardwert: 100)
        -- Parameter hoehe anfängliche Höhe (Standardwert: 100)
        -- Parameter farbe anfängliche Farbe (Standardwert: "rot")
        -- Parameter sichtbar anfängliche Sichtbarkeit (Standardwert: True)"""
        ...
    def PositionSetzen(self, x: float, y: float) -> None:
        """Setzt die Position (der Spitze) des Dreiecks."""
        ...
    def Verschieben(self, deltaX: float, deltaY: float) -> None:
        """Verschiebt das Dreieck um die angegebenen Werte."""
        ...
    def GroesseSetzen(self, breite: float, hoehe: float) -> None:
        """Setzt die Größe des Dreiecks."""
        ...
${shapeMethods("Dreieck", "das")}
class Kreis:
    """Kreis, beschrieben durch Mittelpunkt und Radius."""
    x: float
    y: float
    radius: float
    winkel: float
    farbe: Farbe
    sichtbar: bool
    symbol: Any
    def __init__(self, x: float = 60, y: float = 60, radius: float = 50, winkel: float = 0, farbe: Farbe = "rot", sichtbar: bool = True) -> None:
        """Die Initalisierungsmethode sorgt für die Anfangsbelegung der Attribute für Position und Aussehen.
        -- Parameter x anfängliche x-Position des Mittelpunkts (Standardwert: 60)
        -- Parameter y anfängliche y-Position des Mittelpunkts (Standardwert: 60)
        -- Parameter radius anfänglicher Radius (Standardwert: 50)
        -- Parameter winkel anfänglicher Winkel (Standardwert: 0)
        -- Parameter farbe anfängliche Farbe (Standardwert: "rot")
        -- Parameter sichtbar anfängliche Sichtbarkeit (Standardwert: True)"""
        ...
    def PositionSetzen(self, x: float, y: float) -> None:
        """Setzt die Position des Mittelpunktes."""
        ...
    def Verschieben(self, deltaX: float, deltaY: float) -> None:
        """Verschiebt den Kreis um die angegebenen Werte."""
        ...
    def RadiusSetzen(self, radius: float) -> None:
        """Setzt den Radius des Kreises."""
        ...
${shapeMethods("Kreis", "den")}
class Rechteck:
    """Rechteck, beschrieben durch die linke obere Ecke, Breite und Höhe."""
    x: float
    y: float
    winkel: float
    breite: float
    hoehe: float
    farbe: Farbe
    sichtbar: bool
    symbol: Any
    def __init__(self, x: float = 10, y: float = 10, winkel: float = 0, breite: float = 100, hoehe: float = 200, farbe: Farbe = "rot", sichtbar: bool = True) -> None:
        """Die Initalisierungsmethode sorgt für die Anfangsbelegung der Attribute für Position und Aussehen.
        -- Parameter x anfängliche x-Position der linken oberen Ecke (Standardwert: 10)
        -- Parameter y anfängliche y-Position der linken oberen Ecke (Standardwert: 10)
        -- Parameter winkel anfänglicher Winkel (Standardwert: 0)
        -- Parameter breite anfängliche Breite (Standardwert: 100)
        -- Parameter hoehe anfängliche Höhe (Standardwert: 200)
        -- Parameter farbe anfängliche Farbe (Standardwert: "rot")
        -- Parameter sichtbar anfängliche Sichtbarkeit (Standardwert: True)"""
        ...
    def PositionSetzen(self, x: float, y: float) -> None:
        """Setzt die Position der linken oberen Ecke des Rechtecks."""
        ...
    def Verschieben(self, deltaX: float, deltaY: float) -> None:
        """Verschiebt das Rechteck um die angegebenen Werte."""
        ...
    def GroesseSetzen(self, breite: float, hoehe: float) -> None:
        """Setzt die Größe des Rechtecks."""
        ...
${shapeMethods("Rechteck", "das")}
class Text:
    """Text im Zeichenfenster (Standardtext: "Text")."""
    x: float
    y: float
    winkel: float
    textgroesse: int
    farbe: Farbe
    sichtbar: bool
    symbol: Any
    def __init__(self, x: float = 10, y: float = 10, winkel: float = 0, textgroesse: int = 12, farbe: Farbe = "schwarz", sichtbar: bool = True) -> None:
        """Die Initalisierungsmethode sorgt für die Anfangsbelegung der Attribute für Position und Aussehen.
        -- Parameter x anfängliche x-Position der linken oberen Ecke des Textfeldes (Standardwert: 10)
        -- Parameter y anfängliche y-Position der linken oberen Ecke des Textfeldes (Standardwert: 10)
        -- Parameter winkel anfänglicher Winkel (Standardwert: 0)
        -- Parameter textgroesse anfängliche Textgröße (Standardwert: 12)
        -- Parameter farbe anfängliche Schriftfarbe (Standardwert: "schwarz")
        -- Parameter sichtbar anfängliche Sichtbarkeit (Standardwert: True)"""
        ...
    def PositionSetzen(self, x: float, y: float) -> None:
        """Setzt die Position der linken oberen Ecke des Textes."""
        ...
    def TextSetzen(self, text: Any) -> None:
        """Legt den dargestellten Text fest."""
        ...
    def TextGroesseSetzen(self, groesse: int) -> None:
        """Legt die Schriftgröße fest."""
        ...
    def TextVergroessern(self) -> None:
        """Erhöht die Schriftgröße."""
        ...
    def TextVerkleinern(self) -> None:
        """Verkleinert die Schriftgröße."""
        ...
    def Verschieben(self, deltaX: float, deltaY: float) -> None:
        """Verschiebt den Text um die angegebenen Werte."""
        ...
    def GroesseSetzen(self, breite: float, hoehe: float) -> None:
        """Legt die Größe des Textfeldes fest."""
        ...
${shapeMethods("Text", "den")}
class Ereignisbehandlung:
    """Ereignisbehandlung (Taktimpulse, Mausklicks, Tastaturereignisse, die vom Zeichenfenster registriert wurden). Eine Unterklasse überschreibt AktionAusfuehren, TasteGedrueckt bzw. MausGeklickt."""
    zeichenfenster: Zeichenfenster
    def __init__(self) -> None:
        """Der Konstruktor meldet das Objekt als Beobachter beim Zeichenfenster an."""
        ...
${eventMethods()}    def Starten(self) -> None:
        """Methode zum Starten des Taktgebers"""
        ...
    def Anhalten(self) -> None:
        """Methode zum Stoppen des Taktgebers"""
        ...
    def TaktdauerSetzen(self, ms: float) -> None:
        """Methode zum Setzen der Taktdauer
        -- Parameter ms Taktdauer in Millisekunden (Wertebereich 4 (schnell)..1000 (langsam))"""
        ...
    def FensterNeuZeichnen(self) -> None:
        """Das gesamte Fenster wird neu gezeichnet."""
        ...

class Figur:
    """Figur (Standarddarstellung: gelbes Dreieck), die mit FigurteilFestlegen... eine eigene Darstellung bekommen kann. Eine Unterklasse kann AktionAusfuehren, TasteGedrueckt und MausGeklickt überschreiben."""
    x: float
    y: float
    winkel: float
    groesse: float
    sichtbar: bool
    symbol: Any
    def __init__(self, x: float = 100, y: float = 200, winkel: float = 0, groesse: float = 40, sichtbar: bool = True) -> None:
        """Die Initalisierungsmethode sorgt für die Anfangsbelegung der Attribute für Position und Aussehen.
        -- Parameter x anfängliche x-Position der Mitte der Figur (Standardwert: 100)
        -- Parameter y anfängliche y-Position der Mitte der Figur (Standardwert: 200)
        -- Parameter winkel anfänglicher Winkel (Standardwert: 0)
        -- Parameter groesse anfängliche Größe (Standardwert: 40)
        -- Parameter sichtbar anfängliche Sichtbarkeit (Standardwert: True)"""
        ...
${eventMethods()}${moverMethods("Figur", "die")}    def GroesseSetzen(self, groesse: float) -> None:
        """Setzt die Größe der Figur (Seitenlänge des umgebenden Quadrats)."""
        ...
    def FigurteilFestlegenRechteck(self, x: float, y: float, breite: float, hoehe: float, farbe: Farbe) -> None:
        """Erzeugt ein neues, rechteckiges Element einer eigenen Darstellung der Figur. Alle Werte beziehen sich auf eine Figur der Größe 100x100 und den Koordinaten (0|0) in der Mitte des Quadrats.
        -- Parameter x x-Wert der linken oberen Ecke des Rechtecks innerhalb der Figur (-50<=x<=50)
        -- Parameter y y-Wert der linken oberen Ecke des Rechtecks innerhalb der Figur (-50<=y<=50)
        -- Parameter breite Breite des Rechtecks innerhalb der Figur (0<=breite<=50-x)
        -- Parameter hoehe Höhe des Rechtecks innerhalb der Figur (0<=hoehe<=50-y)
        -- Parameter farbe Farbe des Figurelements"""
        ...
    def FigurteilFestlegenEllipse(self, x: float, y: float, breite: float, hoehe: float, farbe: Farbe) -> None:
        """Erzeugt ein neues, elliptisches Element einer eigenen Darstellung der Figur. Alle Werte beziehen sich auf eine Figur der Größe 100x100 und den Koordinaten (0|0) in der Mitte des Quadrats.
        -- Parameter x x-Wert der linken oberen Ecke des umgebenden Rechtecks (-50<=x<=50)
        -- Parameter y y-Wert der linken oberen Ecke des umgebenden Rechtecks (-50<=y<=50)
        -- Parameter breite Breite des umgebenden Rechtecks
        -- Parameter hoehe Höhe des umgebenden Rechtecks
        -- Parameter farbe Farbe des Figurelements"""
        ...
    def FigurteilFestlegenDreieck(self, x1: float, y1: float, x2: float, y2: float, x3: float, y3: float, farbe: Farbe) -> None:
        """Erzeugt ein neues, dreieckiges Element einer eigenen Darstellung der Figur. Alle Werte beziehen sich auf eine Figur der Größe 100x100 und den Koordinaten (0|0) in der Mitte des Quadrats (-50..50).
        -- Parameter farbe Farbe des Figurelements"""
        ...
    def EigeneFigurLoeschen(self) -> None:
        """Setzt die Figur wieder auf die Standarddarstellung zurück"""
        ...
    def Darstellen(self) -> None:
        """Stellt das Fenster neu dar."""
        ...

class Turtle:
    """Turtle (Schildkröte), die beim Gehen mit ihrer Schwanzspitze zeichnet. Eine Unterklasse kann AktionAusfuehren, TasteGedrueckt und MausGeklickt überschreiben."""
    x: float
    y: float
    winkel: float
    farbe: Farbe
    groesse: float
    sichtbar: bool
    stiftUnten: bool
    symbol: Any
    def __init__(self, x: float = 100, y: float = 200, winkel: float = 0, farbe: Farbe = "schwarz", sichtbar: bool = True, stiftUnten: bool = True) -> None:
        """Die Initalisierungsmethode sorgt für die Anfangsbelegung der Attribute für Position und Aussehen.
        -- Parameter x anfängliche x-Position der Schwanzspitze (Standardwert: 100)
        -- Parameter y anfängliche y-Position der Schwanzspitze (Standardwert: 200)
        -- Parameter winkel anfänglicher Winkel (Standardwert: 0)
        -- Parameter farbe anfängliche Stiftfarbe (Standardwert: "schwarz")
        -- Parameter sichtbar anfängliche Sichtbarkeit (Standardwert: True)
        -- Parameter stiftUnten gibt an, ob der Stift unten ist (Zeichenmodus) (Standardwert: True)"""
        ...
${eventMethods()}${moverMethods("Turtle", "die")}    def FarbeSetzen(self, farbe: Farbe) -> None:
        """Setzt die Stiftfarbe der Turtle. ${FARBE_DOC}"""
        ...
    def StiftHeben(self) -> None:
        """Turtle bewegt sich danach, ohne zu zeichnen."""
        ...
    def StiftSenken(self) -> None:
        """Turtle wechselt in den Zeichenmodus."""
        ...
    def SichtbarkeitZeichenflaecheSetzen(self, sichtbar: bool) -> None:
        """Schaltet die Sichtbarkeit der Zeichenfläche (der gezeichneten Linien) ein oder aus."""
        ...
    def Loeschen(self) -> None:
        """Leert die Zeichenfläche der Turtle."""
        ...
`;

/** module -> stub source (see getSpecialStubs in PythonLibraryStubs.ts) */
export function getGraphicsAndGamesStubs(): Record<string, string> {
    return {
        "graphics_and_games_klassen": KLASSEN_STUB,
        "intern": `"""Graphics and Games: interne Module (from intern.zeichenfenster import Zeichenfenster)"""\n`,
        "intern/zeichenfenster": ZEICHENFENSTER_STUB
    };
}
