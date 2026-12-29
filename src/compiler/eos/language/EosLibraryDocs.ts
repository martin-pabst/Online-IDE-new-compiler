import { lm } from "../../../tools/language/LanguageManager";

const doc = (de: string, en: string) => () => lm({ de, en });

/**
 * Documentation of classes, attributes, methods, functions and types (shown by code completion, hover and signature help).
 * Keys: names without umlauts in lower case; "class.member" is preferred to "member".
 */
export const EosLibraryDocs: Record<string, () => string> = {

    // ----------------- simple types -------------------------------------------------------

    "integer": doc("Ganze Zahl, z.B. 12 oder -3", "Whole number, e.g. 12 or -3"),
    "real": doc("Kommazahl, z.B. 1.5", "Decimal number, e.g. 1.5"),
    "boolean": doc("Wahrheitswert: wahr oder falsch", "Truth value: wahr (true) or falsch (false)"),
    "char": doc("Einzelnes Zeichen, z.B. 'a'", "Single character, e.g. 'a'"),
    "string": doc("Text, z.B. 'Hallo'", "Text, e.g. 'Hallo'"),

    // ----------------- classes ------------------------------------------------------------

    "figur": doc("Oberklasse aller Figuren. Als Typ von var-Parametern steht sie für jede Figur.",
        "Base class of all figures. As type of a var parameter it stands for any figure."),
    "rechteck": doc("Rechteck; man kann es auch drehen.", "Rectangle; it can be turned, too."),
    "quadrat": doc("Quadrat, festgelegt durch linke obere Ecke und Seitenlänge", "Square, given by its upper left corner and the length of its sides"),
    "kreis": doc("Kreis, festgelegt durch Mittelpunkt und Radius", "Circle, given by center and radius"),
    "ellipse": doc("Ellipse mit zwei Radien; man kann sie auch drehen.", "Ellipse with two radii; it can be turned, too."),
    "dreieck": doc("Dreieck, festgelegt durch seine drei Ecken", "Triangle, given by its three corners"),
    "linie": doc("Strecke zwischen zwei Punkten", "Line between two points"),
    "textfeld": doc("Rechteck mit einer oder mehreren Zeilen Text", "Rectangle with one or several lines of text"),
    "gruppe": doc("Fasst mehrere Figuren zusammen, so dass sie gemeinsam bewegt, gedreht, gestreckt und gefärbt werden können.",
        "Combines several figures, so that they can be moved, turned, stretched and colored together."),
    "turtle": doc("Schildkröte, die beim Laufen eine Spur zeichnet. Sie startet im Ursprung mit Blick nach rechts und abgesenktem Stift.",
        "Turtle which draws a trail while it walks. It starts at the origin, looks to the right and its pen is down."),
    "farbe": doc("Farbe aus Rot-, Grün- und Blauanteil (jeweils 0 bis 255)", "Color with red, green and blue component (0 to 255 each)"),
    "fenster": doc("Zeichenfenster mit Koordinatensystem. Der Ursprung liegt in der Mitte, die y-Achse zeigt nach oben. Ein Programm ohne Fenster-Objekt zeigt alle Figuren automatisch an.",
        "Drawing window with coordinate system. The origin is in the center, the y axis points upwards. A program without window object shows all figures automatically."),

    // ----------------- attributes ---------------------------------------------------------

    "sichtbar": doc("wahr: Die Figur wird gezeichnet.", "wahr: the figure is drawn."),
    "links": doc("x-Koordinate des linken Rands", "x coordinate of the left edge"),
    "rechts": doc("x-Koordinate des rechten Rands", "x coordinate of the right edge"),
    "oben": doc("y-Koordinate des oberen Rands", "y coordinate of the upper edge"),
    "unten": doc("y-Koordinate des unteren Rands", "y coordinate of the lower edge"),
    "breite": doc("Breite", "Width"),
    "hoehe": doc("Höhe", "Height"),
    "gruppe.breite": doc("Breite der ganzen Gruppe. Eine neue Breite streckt die Gruppe, ohne sie zu verzerren.",
        "Width of the whole group. A new width stretches the group without distorting it."),
    "gruppe.hoehe": doc("Höhe der ganzen Gruppe. Eine neue Höhe streckt die Gruppe, ohne sie zu verzerren.",
        "Height of the whole group. A new height stretches the group without distorting it."),
    "randstaerke": doc("Dicke der Randlinie", "Width of the border"),
    "randart": doc("Art der Randlinie: durchgezogen, gestrichelt, gepunktelt, gestrichpunktelt oder unsichtbar",
        "Style of the border: durchgezogen (solid), gestrichelt (dashed), gepunktelt (dotted), gestrichpunktelt (dash-dotted) or unsichtbar (invisible)"),
    "randfarbe": doc("Farbe der Randlinie", "Color of the border"),
    "fuellfarbe": doc("Farbe der Fläche", "Color of the interior"),
    "fuellart": doc("Füllmuster: ausgemalt, schraffiert, kariert oder durchsichtig",
        "Fill pattern: ausgemalt (solid), schraffiert (hatched), kariert (checked) or durchsichtig (transparent)"),
    "seitenlaenge": doc("Länge der vier Seiten", "Length of the four sides"),
    "radius": doc("Radius", "Radius"),
    "radiusx": doc("Radius in Richtung der x-Achse (vor dem Drehen)", "Radius in direction of the x axis (before turning)"),
    "radiusy": doc("Radius in Richtung der y-Achse (vor dem Drehen)", "Radius in direction of the y axis (before turning)"),
    "mittex": doc("x-Koordinate des Mittelpunkts", "x coordinate of the center"),
    "mittey": doc("y-Koordinate des Mittelpunkts", "y coordinate of the center"),
    "x1": doc("x-Koordinate des ersten Endpunkts", "x coordinate of the first end point"),
    "y1": doc("y-Koordinate des ersten Endpunkts", "y coordinate of the first end point"),
    "x2": doc("x-Koordinate des zweiten Endpunkts", "x coordinate of the second end point"),
    "y2": doc("y-Koordinate des zweiten Endpunkts", "y coordinate of the second end point"),
    "farbe.rot": doc("Rotanteil (0 bis 255)", "Red component (0 to 255)"),
    "farbe.gruen": doc("Grünanteil (0 bis 255)", "Green component (0 to 255)"),
    "farbe.blau": doc("Blauanteil (0 bis 255)", "Blue component (0 to 255)"),
    "linie.farbe": doc("Farbe der Linie", "Color of the line"),
    "linienstaerke": doc("Dicke der Linie", "Width of the line"),
    "linienart": doc("Art der Linie: durchgezogen, gestrichelt, gepunktelt, gestrichpunktelt oder unsichtbar",
        "Style of the line: durchgezogen (solid), gestrichelt (dashed), gepunktelt (dotted), gestrichpunktelt (dash-dotted) or unsichtbar (invisible)"),
    "groesseautomatischanpassen": doc("wahr: Die Größe des Textfelds passt sich dem Text an.", "wahr: the size of the text field follows its text."),
    "ausrichtunghorizontal": doc("linksbündig, zentriert oder rechtsbündig", "linksbündig (left), zentriert (centered) or rechtsbündig (right)"),
    "ausrichtungvertikal": doc("obenbündig, zentriert oder untenbündig", "obenbündig (top), zentriert (centered) or untenbündig (bottom)"),
    "schriftart": doc("Name der Schriftart, z.B. 'Arial'", "Name of the font, e.g. 'Arial'"),
    "schriftgroesse": doc("Schriftgröße in Punkt", "Font size in points"),
    "schriftfarbe": doc("Farbe des Textes", "Color of the text"),
    "textfeld.durchsichtig": doc("wahr: Man sieht nur den Text, aber kein Rechteck.", "wahr: only the text is visible, but no rectangle."),
    "turtle.farbe": doc("Farbe, mit der die Turtle ab jetzt zeichnet", "Color the turtle draws with from now on"),
    "turtle.linienstaerke": doc("Dicke der Linien, die die Turtle ab jetzt zeichnet", "Width of the lines the turtle draws from now on"),
    "turtle.randart": doc("Art der Linien, die die Turtle ab jetzt zeichnet", "Style of the lines the turtle draws from now on"),
    "turtlesichtbar": doc("falsch: Man sieht nur die Spur, aber nicht die Turtle selbst.", "falsch: only the trail is visible, but not the turtle itself."),
    "x": doc("x-Koordinate der Turtle", "x coordinate of the turtle"),
    "y": doc("y-Koordinate der Turtle", "y coordinate of the turtle"),
    "kurs": doc("Blickrichtung in Grad: 0 nach rechts, 90 nach oben", "Direction in degrees: 0 to the right, 90 upwards"),
    "strichabstand": doc("Abstand der Gitterlinien", "Distance of the grid lines"),
    "fenster.name": doc("Text über dem Zeichenfenster", "Text above the drawing window"),
    "fenster.breite": doc("Breite der Zeichenfläche", "Width of the drawing area"),
    "fenster.hoehe": doc("Höhe der Zeichenfläche", "Height of the drawing area"),
    "fenster.links": doc("Hat keine Wirkung mehr (nur für alte Programme).", "Has no effect any more (only for old programs)."),
    "fenster.oben": doc("Hat keine Wirkung mehr (nur für alte Programme).", "Has no effect any more (only for old programs)."),
    "hintergrundfarbe": doc("Farbe des Hintergrunds", "Color of the background"),
    "gitterfarbe": doc("Farbe der Gitterlinien", "Color of the grid lines"),

    // ----------------- methods ------------------------------------------------------------

    "verschieben": doc("Verschiebt die Figur um dx nach rechts und dy nach oben.", "Moves the figure by dx to the right and by dy upwards."),
    "verschiebennach": doc("Verschiebt die Figur so, dass ihr linker und ihr oberer Rand an den angegebenen Koordinaten liegen.",
        "Moves the figure so that its left and its upper edge are at the given coordinates."),
    "linksobensetzen": doc("Verschiebt die Figur so, dass ihr linker und ihr oberer Rand an den angegebenen Koordinaten liegen.",
        "Moves the figure so that its left and its upper edge are at the given coordinates."),
    "rechtsuntensetzen": doc("Setzt den rechten und den unteren Rand.", "Sets the right and the lower edge."),
    "eckensetzen": doc("Setzt alle vier Ränder.", "Sets all four edges."),
    "dreieck.eckensetzen": doc("Setzt die Koordinaten der drei Ecken.", "Sets the coordinates of the three corners."),
    "drehen": doc("Dreht die Figur um ihren Mittelpunkt: positive Winkel gegen, negative im Uhrzeigersinn.",
        "Turns the figure around its center: positive angles counterclockwise, negative angles clockwise."),
    "drehenum": doc("Dreht die Figur um den Punkt (x, y): positive Winkel gegen, negative im Uhrzeigersinn.",
        "Turns the figure around the point (x, y): positive angles counterclockwise, negative angles clockwise."),
    "strecken": doc("Vergrößert (Faktor über 1) oder verkleinert (Faktor zwischen 0 und 1) die Figur. Ihr Mittelpunkt bleibt, wo er ist.",
        "Enlarges (factor above 1) or shrinks (factor between 0 and 1) the figure. Its center stays where it is."),
    "streckenan": doc("Zentrische Streckung der Figur mit dem Zentrum (x, y)", "Stretches the figure away from the point (x, y)."),
    "mittelpunktsetzen": doc("Verschiebt den Mittelpunkt an die Stelle (x, y).", "Moves the center to (x, y)."),
    "spieglex": doc("Spiegelt die Figur an ihrer senkrechten Mittelachse (vertauscht links und rechts).",
        "Mirrors the figure at its vertical center line (swaps left and right)."),
    "spiegley": doc("Spiegelt die Figur an ihrer waagrechten Mittelachse (vertauscht oben und unten).",
        "Mirrors the figure at its horizontal center line (swaps top and bottom)."),
    "punkt1setzen": doc("Setzt den ersten Endpunkt.", "Sets the first end point."),
    "punkt2setzen": doc("Setzt den zweiten Endpunkt.", "Sets the second end point."),
    "endpunktesetzen": doc("Setzt beide Endpunkte.", "Sets both end points."),
    "kopiere": doc("Fügt eine Kopie der Figur zur Gruppe hinzu.", "Adds a copy of the figure to the group."),
    "schlucke": doc("Fügt die Figur selbst (keine Kopie) zur Gruppe hinzu.", "Adds the figure itself (no copy) to the group."),
    "zeilehinzufuegen": doc("Hängt eine Zeile an den Text an.", "Appends a line to the text."),
    "zeilenloeschen": doc("Löscht den ganzen Text.", "Deletes the whole text."),
    "vor": doc("Geht vorwärts.", "Walks forward."),
    "zurueck": doc("Geht rückwärts.", "Walks backwards."),
    "linksdrehen": doc("Dreht sich auf der Stelle nach links.", "Turns left on the spot."),
    "rechtsdrehen": doc("Dreht sich auf der Stelle nach rechts.", "Turns right on the spot."),
    "setzexy": doc("Geht geradlinig zum Punkt (x, y).", "Walks straight to the point (x, y)."),
    "stiftauf": doc("Hebt den Stift: Die Turtle zeichnet nicht mehr.", "Lifts the pen: the turtle doesn't draw any more."),
    "stiftab": doc("Senkt den Stift: Die Turtle zeichnet wieder.", "Lowers the pen: the turtle draws again."),
    "allesloeschen": doc("Löscht die Spur der Turtle.", "Deletes the trail of the turtle."),
    "aufpunkt": doc("wahr, wenn die Turtle auf einer Figur steht (Spuren zählen nicht)", "wahr if the turtle stands on a figure (trails don't count)"),
    "vorpunkt": doc("wahr, wenn 1 Einheit vor der Turtle eine Figur ist (Spuren zählen nicht)", "wahr if there is a figure 1 unit ahead of the turtle (trails don't count)"),
    "setzergb": doc("Setzt Rot-, Grün- und Blauanteil (jeweils 0 bis 255).", "Sets red, green and blue component (0 to 255 each)."),
    "zeichne": doc("Zeigt die Figur im Fenster an. Alle späteren Änderungen der Figur sind sofort zu sehen.",
        "Shows the figure in the window. All later changes of the figure are visible at once."),
    "gitterein": doc("Schaltet das Gitter ein.", "Shows the grid."),
    "gitteraus": doc("Schaltet das Gitter aus.", "Hides the grid."),
    "fenster.verschiebe": doc("Hat keine Wirkung mehr (nur für alte Programme).", "Has no effect any more (only for old programs)."),

    // ----------------- functions ----------------------------------------------------------

    "sin": doc("Sinus (Winkel in Grad)", "Sine (angle in degrees)"),
    "cos": doc("Kosinus (Winkel in Grad)", "Cosine (angle in degrees)"),
    "tan": doc("Tangens (Winkel in Grad)", "Tangent (angle in degrees)"),
    "arctan": doc("Winkel in Grad, dessen Tangens den angegebenen Wert hat", "Angle in degrees whose tangent is the given value"),
    "round": doc("Rundet auf eine ganze Zahl.", "Rounds to a whole number."),
    "trunc": doc("Schneidet die Nachkommastellen ab.", "Cuts off the decimal places."),
    "zufall": doc("Zufällige ganze Zahl von der ersten bis zur zweiten Zahl", "Random whole number from the first to the second number"),
    "ausgabe": doc("Schreibt einen Wert in eine eigene Zeile der Ausgabe.", "Prints a value on a line of its own."),
    "eingabe": doc("Wartet auf eine Eingabe. Der Datentyp richtet sich danach, wo der Wert gebraucht wird, z.B. nach der Variablen, der er zugewiesen wird.",
        "Waits for input. The type depends on where the value is needed, e.g. on the variable it is assigned to.")
};

export function setterDocumentation(attribute: string, attributeDocumentation: () => string): () => string {
    return () => lm({
        "de": `Setzt das Attribut ${attribute}: ${attributeDocumentation()}`,
        "en": `Sets attribute ${attribute}: ${attributeDocumentation()}`
    });
}
