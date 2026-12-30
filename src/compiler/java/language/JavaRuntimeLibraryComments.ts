import { lm } from "../../../tools/language/LanguageManager"


/**
 * Java compiler's messages
 */
export class JRC {

    /**
     * Class Object
     */
    static objectConstructorComment = () => lm({
        "de": "Erstellt ein neues Objekt.",
        "en": "Creates a new object instance.",
    })

    static objectToStringComment = () => lm({
        "de": "Wandelt das Objekt in eine Zeichenkette um und liefert diese zurück.",
        "en": "Returns a String representation of this object.",
    })

    static objectEqualsComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn das Objekt und das übergebene Objekt 'gleich' sind.",
        "en": 'Indicates whether some other object is "equal to" this one.',
    })

    static objectWaitComment = () => lm({
        "de": "Bewirkt, dass der aktuelle Thread wartet bis in einem anderen Thread die Methode notify() oder notifyAll() dieses Objekts aufgerufen wird.",
        "en": "Causes the current thread to wait until another thread invokes the notify() method or the notifyAll() method for this object.",
    })

    static objectWaitWithTimeoutComment = () => lm({
        "de": "Bewirkt, dass der aktuelle Thread wartet bis in einem anderen Thread die Methode notify() oder notifyAll() dieses Objekts aufgerufen wird oder das übergebene Timeout (in ms) abläuft.",
        "en": "Causes the current thread to wait until another thread invokes the notify() method or the notifyAll() method for this object or given timeout elapsed.",
    })

    static objectNotifyComment = () => lm({
        "de": "Weckt einen der Threads auf, der auf den Monitor dieses Objektes wartet.",
        "en": "Wakes up a single thread that is waiting on this object's monitor.",
    })

    static objectNotifyAllComment = () => lm({
        "de": "Weckt alle Threads auf, die auf den Monitor dieses Objektes warten.",
        "en": "Wakes up all threads that are waiting on this object's monitor."
    })

    static objectGetClassComment = () => lm({
        "de": "Gibt das Class-Objekt zurück, das der Klasse dieses Objekts zugeordnet ist.",
        "en": "Returns the runtime class of this Object."
    })

    static classFieldComment = () => lm({
        "de": "Gibt das Class-Objekt zurück, das der Klasse dieses Objekts zugeordnet ist.",
        "en": "Returns the runtime class of this Object."
    })



    /**
     * class Class
     */
    static classClassComment = () => lm({
        "de": "Jeder Klasse/jedem enum ist ein Objekt der Klasse Class zugeordnet.",
        "en": "To each class/enum belongs an object of class Class.",
    })

    static classGetNameComment = () => lm({
        "de": "Gibt den Namen der Klasse mit Package zurück, z.B. java.util.ArrayList.",
        "en": "Returns the name of the class/enum including its package, e.g. java.util.ArrayList.",
    })

    static classGetSimpleNameComment = () => lm({
        "de": "Gibt den Bezeichner der Klasse ohne Package zurück, z.B. ArrayList.",
        "en": "Returns the name of the class/enum without package, e.g. ArrayList.",
    })


    /**
     * Class String
     */
    static stringClassComment = () => lm({
        "de": "Ein String ist eine Zeichenkette.",
        "en": "A String is a character sequence.",
    })

    static stringCompareToNullpointerException = () => lm({
        "de": "Der Vergleich mit null ist nicht zulässig.",
        "en": "Comparison with null is not possible.",
    })

    static stringConstructorComment = () => lm({
        "de": "Erzeugt ein neues, leeres String-Objekt.",
        "en": "Creates a new empty string object.",
    })

    static stringConstructorComment2 = () => lm({
        "de": "Erzeugt ein String-Objekt auf Grundlage des übergebenen.",
        "en": "Initializes a newly created String object so that it represents the same sequence of characters as the argument; in other words, the newly created string is a copy of the argument string.",
    })

    static stringConstructorComment3 = () => lm({
        "de": "Erzeugt ein String-Objekt auf Grundlage des übergebenen char[].",
        "en": "Initializes a newly created String object so that it represents the same sequence of characters as the argument; in other words, the newly created string is a copy of the argument string.",
    })

    static stringLengthComment = () => lm({
        "de": "Gibt die Länge des Strings (== Anzahl an Zeichen) zurück.",
        "en": "Returns the length of this string (number of characters).",
    })

    static stringIndexOfComment1 = () => lm({
        "de": "Gib den Index innerhalb dieses Strings zurück, ab dem der übergebene String zum ersten Mal auftritt. Gibt -1 zurück, falls dieser nicht im String enthalten ist.",
        "en": "Returns the index within this string of the first occurrence of the specified substring. Returns -1 if String does not contain given String.",
    })

    static stringIndexOfComment2 = () => lm({
        "de": "Gib den Index innerhalb dieses Strings zurück, ab dem der übergebene String NACH fromIndex zum ersten Mal auftritt. Gibt -1 zurück, falls dieser NACH fromIndex nicht im String enthalten ist.",
        "en": "Returns the index within this string of the first occurrence of the specified substring, starting at the specified index. Returns -1 if String does not contain given String after given Index.",
    })

    static stringIndexOfComment3 = () => lm({
        "de": "Gib den Index innerhalb dieses Strings zurück, ab dem das übergebene Zeichen zum ersten Mal auftritt. Gibt -1 zurück, falls dieses nicht im String enthalten ist.",
        "en": "Returns the index within this string of the first occurrence of the specified character. Returns -1 if String does not contain given character.",
    })

    static stringIndexOfComment4 = () => lm({
        "de": "Gib den Index innerhalb dieses Strings zurück, ab dem das übergebene Zeichen NACH fromIndex zum ersten Mal auftritt. Gibt -1 zurück, falls dieses NACH fromIndex nicht im String enthalten ist.",
        "en": "Returns the index within this string of the first occurrence of the specified character, starting at the specified index. Returns -1 if String does not contain given character after given Index.",
    })

    static stringCharAtComment = () => lm({
        "de": "Gibt das Zeichen an der angegebenen Position zurück. Das erste Zeichen im String hat Position 0.",
        "en": "Returns the char value at the specified index. An index ranges from 0 to length() - 1. The first char value of the sequence is at index 0, the next at index 1, and so on, as for array indexing.",
    })

    static compareToIgnoreCaseComment = () => lm({
        "de": "Vergleicht die beiden Zeichenketten lexikalisch ohne Berücksichtigung von Klein- und Großschreibung und gibt entsprechend -1, 0 oder 1 zurück.",
        "en": "Compares two strings lexicographically, ignoring case differences. This method returns an integer whose sign is that of calling compareTo with normalized versions of the strings where case differences have been eliminated by calling Character.toLowerCase(Character.toUpperCase(character)) on each character.",
    })

    static stringConcatComment = () => lm({
        "de": "Gibt einen String zurück, der entsteht, indem man den übergebenen String hinter diesen hängt. Verändert den String dabei aber nicht.",
        "en": "Concatenates the specified string to the end of this string",
    })

    static stringContainsComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn der String den übergebenen String enthält.",
        "en": "Returns true if this String contains given String.",
    })

    static stringEndsWithComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn der String mit dem übergebenen String endet.",
        "en": "Tests if this string ends with the specified suffix.",
    })

    static stringStartsWithComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn der String mit dem übergebenen String beginnt.",
        "en": "Tests if this string starts with the specified prefix.",
    })

    static stringEqualsIgnoreCaseComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn der übergebene String diesem String bis auf Klein- und Großschreibung gleicht.",
        "en": "Compares this String to another String, ignoring case considerations. Two strings are considered equal ignoring case if they are of the same length and corresponding characters in the two strings are equal ignoring case.",
    })

    static stringIsEmptyComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn der String leer ist, sich also keine Zeichen darin befinden. Das ist wiederum genau dann der Fall, wenn die Länge des Strings 0 beträgt.",
        "en": "Returns true if, and only if, length() is 0.",
    })

    static stringLastIndexOfComment1 = () => lm({
        "de": "Gib den Index innerhalb dieses Strings zurück, ab dem der übergebene String zum letzten Mal auftritt. Gibt -1 zurück, falls dieser nicht im String enthalten ist.",
        "en": "Returns the index within this string of the last occurrence of the specified substring. Returns -1 if String does not contain given String.",
    })

    static stringLastIndexOfComment2 = () => lm({
        "de": "Gib den Index innerhalb dieses Strings zurück, ab dem der übergebene String VOR fromIndex zum letzten Mal auftritt. Gibt -1 zurück, falls dieser VOR fromIndex nicht im String enthalten ist.",
        "en": "Returns the index within this string of the last occurrence of the specified substring, starting at the specified index backwards. Returns -1 if String does not contain given String before given Index.",
    })

    static stringLastIndexOfComment3 = () => lm({
        "de": "Gib den Index innerhalb dieses Strings zurück, ab dem das übergebene Zeichen zum letzten Mal auftritt. Gibt -1 zurück, falls dieses nicht im String enthalten ist.",
        "en": "Returns the index within this string of the last occurrence of the specified character. Returns -1 if String does not contain given character.",
    })

    static stringLastIndexOfComment4 = () => lm({
        "de": "Gib den Index innerhalb dieses Strings zurück, ab dem das übergebene Zeichen VOR fromIndex zum letzten Mal auftritt. Gibt -1 zurück, falls dieses VOR fromIndex nicht im String enthalten ist.",
        "en": "Returns the index within this string of the last occurrence of the specified character, starting at the specified index backwards. Returns -1 if String does not contain given character before given Index.",
    })

    static stringToLowerCaseComment = () => lm({
        "de": "Gibt einen String zurück, der den String in Kleinschreibung enthält.",
        "en": "Converts all of the characters in this String to lower case using the rules of the default locale.",
    })

    static stringToUpperCaseComment = () => lm({
        "de": "Gibt einen String zurück, der den String in Großschreibung enthält.",
        "en": "Converts all of the characters in this String to upper case using the rules of the default locale.",
    })

    static stringSubstringComment1 = () => lm({
        "de": "Gibt den Teilstring ab der übergebenen Position zurück. Position 0 ist der Beginn des Strings.",
        "en": "Returns a string that is a substring of this string from given position on. Position 0 is start of string.",
    })

    static stringSubstringComment2 = () => lm({
        "de": "Gibt den Teilstring zwischen den beiden übergebenen Positionen zurück. Position 0 ist der Beginn des Strings.",
        "en": "Returns a string that is a substring of this string between given positions. Position 0 is start of string.",
    })

    static stringTrimComment = () => lm({
        "de": "Gibt den String zurück, der entsteht, wenn man an Beginn und Ende alle unsichtbaren Zeichen (d.h. Leerzeichen, tabs und Zeilenumbrüche) entfernt.",
        "en": "Returns a string whose value is this string, with any leading and trailing whitespace removed.",
    })

    static stringReplaceComment = () => lm({
        "de": "Ersetzt alle Vorkommen von **target** durch **replacement** und gibt die entstandene Zeichenkette zurück. Die Zeichenkette selbst wird nicht verändert.",
        "en": "Replaces each substring of this string that matches the literal target sequence with the specified literal replacement sequence.",
    })

    static stringReplaceAllComment = () => lm({
        "de": "Durchsucht den String mit dem regulären Ausdruck (regex) und ersetzt **alle** Fundstellen durch **replacement**.",
        "en": "Replaces each substring of this string that matches the given regular expression with the given replacement.",
    })

    static stringMatchesComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn der Wert der Zeichenkette dem regulären Ausdruck (regex) entspricht.",
        "en": "Tells whether or not this string matches the given regular expression.",
    })

    static stringReplaceFirstComment = () => lm({
        "de": "Durchsucht den String mit dem regulären Ausdruck (regex) und ersetzt **die erste** Fundstelle durch **replacement**.",
        "en": "Replaces the first substring of this string that matches the given regular expression with the given replacement.",
    })

    static stringSplitComment = () => lm({
        "de": "Teilt die Zeichenkette an den Stellen, die durch den regulären Ausdruck (regex) definiert sind, in Teile auf. Die Fundstellen des regex werden dabei weggelassen. Gibt die Teile als String-Array zurück.",
        "en": "Splits this string around matches of the given regular expression.",
    })

    static hashCodeComment = () => lm({
        "de": "Gibt den Hashcode des String zurück. Er wird wie folgt berechnet: s[0]*31^(n-1) + s[1]*31^(n-2) + ... + s[n-1]. Dabei ist s[i] das i-te Zeichen des Strings.",
        "en": "Returns a hash code for this string. The hash code for a String object is computed as s[0]*31^(n-1) + s[1]*31^(n-2) + ... + s[n-1]",
    })

    static stringToCharArrayComment = () => lm({
        "de": "Wandelt den String in ein char[] um.",
        "en": "Converts given String to char[].",
    })

    static stringValueOfComment = () => lm({
        "de": "Wandelt den Parameterwert in eine Zeichenkette um.",
        "en": "Returns the string representation of given value.",
    })

    static stringFormatComment = () => lm({
        "de": "Gibt eine formatierte Zeichenkette zurück. Der Formatstring enthält Formatangaben der Form %[argument_index$][flags][width][.precision]conversion, z.B. %d (ganze Zahl), %.2f (Kommazahl mit 2 Nachkommastellen), %s (Zeichenkette), %10s (Zeichenkette, rechtsbündig in 10 Zeichen), %-10s (linksbündig), %n (Zeilenumbruch), %% (Prozentzeichen). Beispiel: String.format(\"%s ist %d Jahre alt.\", \"Max\", 12)",
        "en": "Returns a formatted string. The format string contains format specifiers of the form %[argument_index$][flags][width][.precision]conversion, e.g. %d (integer), %.2f (floating point number with 2 fraction digits), %s (string), %10s (string, right-aligned in 10 characters), %-10s (left-aligned), %n (line break), %% (percent sign). Example: String.format(\"%s is %d years old.\", \"Max\", 12)",
    })

    static stringFormattedComment = () => lm({
        "de": "Verwendet diese Zeichenkette als Formatstring und gibt die mit den gegebenen Argumenten formatierte Zeichenkette zurück. Entspricht String.format(this, args).",
        "en": "Uses this string as format string and returns the string formatted with the given arguments. Equivalent to String.format(this, args).",
    })

    /**
     * Interface Cloneable
     */
    static CloneableInterfaceComment = () => lm({
        "de": "Die Schnittstelle Cloneable kennzeichnet Klassen, deren Objekte geklont werden können. Die Methode clone() der Klasse Object wirft eine CloneNotSupportedException, wenn das Objekt nicht die Schnittstelle Cloneable implementiert.",
        "en": "The Cloneable interface indicates that a class allows its objects to be cloned. The clone() method of class Object throws a CloneNotSupportedException if the object does not implement the Cloneable interface.",
    })

    /**
     * Class World
     */

    static world3dSetBackgroundColorIntComment = () => lm({
        "de": "Setzt die Hintergrundfarbe. Die Farbe wird als integer-Zahl erwartet. Am besten schreibt man sie als Hexadezimalzahl, also z.B. setBackgroundColor(0xff8080).",
        "en": "Sets world's background color. Color is coded as integer number, e.g. in hexadecimal writing (setBackgroundColor(0xff8080)).",
    })

    static worldSetBackgroundColorColorComment = () => lm({
        "de": "Setzt die Hintergrundfarbe. Die Farbe wird als Color-Objekt erwartet.",
        "en": "Sets world's background color. Color is coded as color object.",
    })

    static world3dSetBackgroundColorStringComment = () => lm({
        "de": 'Setzt die Hintergrundfarbe. Die Farbe ist entweder eine vordefinierte Farbe ("schwarz", "rot", ...) oder eine css-Farbe der Art "#ffa7b3" (ohne alpha), "#ffa7b380" (mit alpha), "rgb(172, 22, 18)" oder "rgba(123, 22,18, 0.3)',
        "en": 'Sets world\'s background color. Color is coded as predefined color ("black", "red", ...) or css color like "#ffa7b3" (ohne alpha), "#ffa7b380" (mit alpha), "rgb(172, 22, 18)" oder "rgba(123, 22,18, 0.3).',
    })

    static baseWorldAddMouseListenerComment = () => lm({
        "de": "Fügt einen neuen MouseListener hinzu, dessen Methoden bei Mausereignissen aufgerufen werden.",
        "en": "Adds a MouseLister object. It's methods are called every time a mouse event occurs.",
    })

    static baseWorldLockPointerComment = () => lm({
        "de": "Versteckt den Mauscursor und fängt ihn ein, so dass er sich nicht mehr aus dem Grafikbereich bewegen kann. Diese Methode ist z.B. für Spiele nützlich. Um den Cursor wieder sichtbar zu machen und die Einschränkung aufzuheben, rufen Sie unlockPointer() auf.",
        "en": "Hides the mouse cursor and captures it, preventing it from moving outside the graphics area. This method is useful for games. To make the cursor visible again and remove the restriction, call unlockPointer().",
    })

    static baseWorldUnlockPointerComment = () => lm({
        "de": "Macht den Mauscursor wieder sichtbar und hebt die Einschränkung auf, so dass er sich wieder frei bewegen kann.",
        "en": "Makes the mouse cursor visible again and removes the restriction, allowing it to move freely.",
    })

    static worldGetLightsComment = () => lm({
        "de": `Gibt ein Array mit allen Light3d-Objekten zurück.`,
        "en": `Returns an array containing all Light3d objects`,
    })

    static worldRemoveAllLightsComment = () => lm({
        "de": `Entfernt alle Light3d-Objekte.`,
        "en": `Removes all Light3d objects.`,
    })

    static worldRemoveLightComment = () => lm({
        "de": `Entfernt das Light3d-Objekt. Die Lichtquelle ist dann nicht mehr aktiv.`,
        "en": `Removes given Light3d object.`,
    })

    static worldAddLightComment = () => lm({
        "de": `Fügt der Szene die gegebene Lichtquelle hinzu.`,
        "en": `Adds given Light3d object.`,
    })

    static worldMoveComment = () => lm({
        "de": "Verschiebt alle Objekte der Welt um dx nach rechts und dy nach unten.\nTipp: Falls Objekte NICHT mitverschoben werden sollen, rufe die Methode setStatic(true) auf.",
        "en": "Moves all objects in this word by dx to the right and by dy down.\n Hint: If objects should NOT move with world, invoke method setStatic(true) for them.",
    })

    static worldRotateComment = () => lm({
        "de": "Rotiert die Welt um den angegebenen Winkel (in Grad!) im Uhrzeigersinn. Drehpunkt ist der Punkt (centerX, centerY).\nTipp: Falls Objekte NICHT mitgedreht werden sollen, rufe die Methode setStatic(true) auf.",
        "en": "Rotates world by angleInDeg clockwise.\n Hint: If objects should NOT rotate with world, invoke method setStatic(true) for them.",
    })

    static worldScaleComment = () => lm({
        "de": "Streckt die Welt um den angegebenen Faktor. Zentrum der Streckung ist (CenterX, centerY). Drehpunkt ist der Punkt (centerX, centerY).\nTipp: Falls Objekte NICHT mitgedreht werden sollen, rufe die Methode setStatic(true) auf.",
        "en": "Scales world by given factor. Pivot of scaling is (centerX, centerY).\n Hint: If objects should NOT scale with world, invoke method setStatic(true) for them.",
    })

    static worldFlipYComment = () => lm({
        "de": "Spiegelt die Welt an der horizontalen Achse. Mit dieser Methode kann erreicht werden, dass der Ursprung (0,0) unten links ist und die Y-Koordinaten nach oben hin größer werden.",
        "en": "Flips the world along the horizontal axis. With this method it is possible to have the origin (0,0) at bottom-left and Y-coordinates increasing upwards.",
    })

    static worldSetCoordinateSystemComment = () => lm({
        "de": "Setzt das Koordinatensystem der Welt so, dass (left, top) die linke obere Ecke des sichtbaren Bereiches ist, width seine Breite und height seine Höhe.",
        "en": "Sets coordinate system of world in a way so that (left, top) is top-left corner of visible view, width is it's width and height it's height.",
    })

    static world3dSetCursorComment = () => lm({
        "de": "Ändert die Form des Mauscursors im gesamten Grafikbereich. Mögliche Werte: siehe https://developer.mozilla.org/en-US/docs/Web/CSS/cursor.",
        "en": "Sets mouse cursor image inside graphic window. For valid values see: https://developer.mozilla.org/en-US/docs/Web/CSS/cursor",
    })

    static world3dClearComment = () => lm({
        "de": "Löscht alle Grafikobjekte in der Welt, indem es ihre destroy()-Methode aufruft.",
        "en": "Clears all graphic objects inside this world by calling it's destroy() method.",
    })

    static worldGetWidthComment = () => lm({
        "de": "Gibt die Breite des sichtbaren Bereichs der Welt zurück.",
        "en": "Returns width of visible part of world.",
    })

    static worldGetHeightComment = () => lm({
        "de": "Gibt die Höhe des sichtbaren Bereichs der Welt zurück.",
        "en": "Returns height of visible part of world.",
    })

    static worldGetLeftComment = () => lm({
        "de": "Gibt die X-Koordinate der linken oberen Ecke des sichtbaren Bereichs der Welt zurück.",
        "en": "Returns x-coordinate of top-left corner of visible part of world.",
    })

    static worldGetTopComment = () => lm({
        "de": "Gibt die Y-Koordinate der linken oberen Ecke des sichtbaren Bereichs der Welt zurück.",
        "en": "Returns y-coordinate of top-left corner of visible part of world.",
    })

    static worldGetDefaultGroupComment = () => lm({
        "de": "Gibt die Gruppe zurück, zu der aktuell alle neuen Objekte automatisch hinzugefügt werden. Falls gerade keine defaultGroup festgelegt ist, wird null zurückgegeben.",
        "en": "Returns group to which all new graphic objects are added by default. If no default group is set, this method returns null.",
    })

    static worldFollowComment = () => lm({
        "de": `Verschiebt die Welt so, dass das übergebene graphische Objekt (shape) sichtbar wird. Verschoben wird nur, wenn das Objekt weniger als frameWidth vom Rand (margin) entfernt ist und die Welt nicht über die gegebenen Koordinaten xMin, xMax, yMin und yMax hinausragt.`,
        "en": `Moves world coordinate system to make given shape visible again. It is only moved if the shape is less than frameWidth from the edge and the world does not extend beyond the given coordinates xMin, xMax, yMin and yMax.`,
    })

    static worldSetDefaultGroupComment = () => lm({
        "de": "Legt die Gruppe fest, zu der aktuell alle neuen Objekte automatisch hinzugefügt werden. Falls keine defaultGroup gewünscht ist, rufen Sie setDefaultGroup(null) auf.",
        "en": "Sets group to which all new graphic objects are added by default. For 'no default group' call setDefaultGroup(null).",
    })

    /**
     * Class Actor
     */

    static actorWorld2dDoesntexistException = () => lm({
        "de": "Es ist derzeit kein World-Objekt vorhanden. Diese wird automatisch erstellt, sobald ein Grafikobjekt erstellt wird.",
        "en": "There is currently no World object. It will be automatically created once a graphics object is created.",
    })

    static actorWorld2dDoesntexistOn3dObjectException = () => lm({
        "de": "Es ist derzeit kein World-Objekt vorhanden. Diese wird automatisch erstellt, sobald ein Grafikobjekt erstellt wird. Um das World3d-Objekt zu erhalten, nutze stattdessen .get3dWorld().",
        "en": "There is currently no World object. It will be automatically created once a graphics object is created. To get the World3d object, use .getWorld3d() instead.",
    })

    static actorWorld3dDoesntexistException = () => lm({
        "de": "Es ist derzeit kein World3d-Objekt vorhanden. Dieses wird automatisch erstellt, sobald ein 3d-Grafikobjekt erstellt wird.",
        "en": "There is currently no World3d object. It will be automatically created once a 3d graphics object is created.",
    })

    static actorActMethodComment = () => lm({
        "de": "Die Methode act wird 30-mal pro Sekunde aufgerufen. Wenn Sie sie in einer Unterklasse überschreiben, so wird Ihre Methode 30-mal pro Sekunde aufgerufen.",
        "en": "Method act is called 30 times per second. Overwrite it to get your own method being called 30 times per second.",
    })

    static actorActMethodComment2 = () => lm({
        "de": "Die Methode act wird 30-mal pro Sekunde aufgerufen. Wenn Sie sie in einer Unterklasse überschreiben, so wird Ihre Methode 30-mal pro Sekunde aufgerufen. DeltaTime ist die seit dem letzten Aufruf verstrichene Zeit in ms.",
        "en": "Method act gets called 30 times per second. Overwrite it to get your own method being called 30 times per second. DeltaTime is time since last call in ms.",
    })

    static actorOnKeyTypedComment = () => lm({
        "de": "onKeyTyped wird jedes Mal dann aufgerufen, wenn eine Taste heruntergedrückt und anschließend losgelassen wird. Der Parameter key enthält die gedrückte Taste. Im Fall von Sondertasten (Enter, Pfeiltasten...) wird eine der Konstanten Key.Enter, Key.ArrowUp, ... übergeben.",
        "en": "onKeyTyped gets called after a key had been pressed and subsequently released. The key is stored in parameter key. For special keys (like enter, arrow keys, ...) use constants Key.Enter, Key.ArrowUp, ...",
    })

    static actorOnKeyUpComment = () => lm({
        "de": "onKeyUp wird jedes Mal dann aufgerufen, wenn eine Taste losgelassen wird. Der Parameter key enthält die gedrückte Taste. Im Fall von Sondertasten (Enter, Pfeiltasten...) wird eine der Konstanten Key.Enter, Key.ArrowUp, ... übergeben.",
        "en": "onKeyUP gets called after a key had been released. The key is stored in parameter key. For special keys (like enter, arrow keys, ...) use constants Key.Enter, Key.ArrowUp, ...",
    })

    static actorOnKeyDownComment = () => lm({
        "de": "onKeyDown wird jedes Mal dann aufgerufen, wenn eine Taste gedrückt wird. Der Parameter key enthält die gedrückte Taste. Im Fall von Sondertasten (Enter, Pfeiltasten...) wird eine der Konstanten Key.Enter, Key.ArrowUp, ... übergeben.",
        "en": "onKeyDown gets called after a key had been pressed down. The key is stored in parameter key. For special keys (like enter, arrow keys, ...) use constants Key.Enter, Key.ArrowUp, ...",
    })

    static actorIsKeyUpComment = () => lm({
        "de": `Gibt genau dann true zurück, wenn die Taste key gerade nicht gedrückt ist.`,
        "en": `Returns true if key is currently not pressed down.`,
    })

    static actorIsKeyDownComment = () => lm({
        "de": `Gibt genau dann true zurück, wenn die Taste key gerade gedrückt ist.`,
        "en": `Returns true if key is currently pressed down.`,
    })

    static getWorldComment = () => lm({
        "de": "Gibt das aktuelle World-Objekt zurück.",
        "en": "Returns current World object.",
    })

    static getAllShapesComment = () => lm({
        "de": "Gibt ein Array zurück, das alle graphischen Objekte der Welt enthält.",
        "en": "Returns an array containing all objects in this world.",
    })

    static getWorld3dComment = () => lm({
        "de": "Gibt das aktuelle World3d-Objekt zurück.",
        "en": "Returns current World3d object.",
    })

    static world3dGetVectorFromCameraThroughScreenPointComment = () => lm({
        "de": "Gibt einen Vektor zurück, der von der Kamera durch den Punkt (screenXRelative, screenYRelative) auf dem Bildschirm verläuft. Dieser kann z.B. dazu verwendet werden, herauszufinden, auf welches Objekt gerade mit der Maus gezeigt wird.",
        "en": "Returns a vector that goes from camera through point (screenXRelative, screenYRelative) on screen. This can be used for example to find out which object is currently pointed to by mouse.",
    })

    static actorIsActingComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn die act-Methode 30-mal pro Sekunden aufgerufen wird. Nutzen Sie die Methoden stopActing und restartActing um dies zu deaktivieren bzw. zu aktivieren.",
        "en": "Returns true if act method is called regularly 30 times per second. Use Methods stopActing and restartActing to disable/enable this behaviour.",
    })

    static actorIsDestroyedComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn das Objekt durch Aufruf der Methode destroy() zerstört worden ist.",
        "en": "Returns true if object had been destroyed by calling method destroy().",
    })

    static actorStopActingComment = () => lm({
        "de": "Sorgt dafür, dass die act-Methode dieses Objekts zukünftig nicht mehr 30-mal pro Sekunde aufgerufen wird.",
        "en": "Stops the act method of this object being called 30 times per second.",
    })

    static actorRestartActingComment = () => lm({
        "de": "Sorgt dafür, dass die act-Methode dieses Objekts zukünftig wieder 30-mal pro Sekunde aufgerufen wird.",
        "en": "Restarts the act method of this object being called 30 times per second.",
    })

    static actorIsGamepadConnectedComment = () => lm({
        "de": `Gibt true zurück, falls das Gamepad mit dem übergebenen Index angeschlossen ist. VORSICHT: Das erste Gamepad hat Index 0.`,
        "en": `If it returns true, the gamepad is connected to the passed index. CAUTION: The first gamepad has index 0.`,
    })

    static actorIsGamepadButtonDownComment = () => lm({
        "de": `Gibt genau dann true zurück, wenn der Button buttonIndex des Gamepads GamepadIndex gedrückt ist.`,
        "en": `Returns true if button with given index is held down. Caution: First Gamepad has index 0!`,
    })

    static actorGetGamepadAxisValueComment = () => lm({
        "de": `Gibt den Wert des Gamepad-Steuerknüppels mit Index axisIndex zurück.`,
        "en": `Returns value of Gamepad-stick with given index on given axis.`,
    })

    /**
     * class World3d
    */

    static world3dColorNull = () => lm({
        "de": `Null kann nicht als Farbe übergeben werden.`,
        "en": `Null cannot be used as a color.`,
    })

    /**
     * Class Shape
     */

    static shapeClassComment = () => lm({
        "de": "Die Klasse Shape ist Oberklasse aller graphischen Objekte.",
        "en": "Class Shape is base class of all graphical objects.",
    })

    static shapeOnMouseUpComment = () => lm({
        "de": "Wird aufgerufen, wenn sich der Mauspfeil über dem Objekt befindet und der Benutzer eine Maustaste loslässt.",
        "en": "Is called if mouse cursor is on object and user releases a mouse button.",
    })

    static shapeOnMouseDownComment = () => lm({
        "de": "Wird aufgerufen, wenn sich der Mauspfeil über dem Objekt befindet und der Benutzer eine Maustaste drückt.",
        "en": "Is called if mouse cursor is on object and user presses a mouse button.",
    })

    static shapeOnMouseMoveComment = () => lm({
        "de": "Wird aufgerufen, wenn sich der Mauspfeil über dem Objekt befindet und der Benutzer die Maus bewegt.",
        "en": "Is called if mouse cursor is on object and user moves mouse.",
    })

    static shapeStartTrackingEveryMouseMovementComment = () => lm({
        "de": `Sorgt dafür, dass ab jetzt JEDE Bewegung des Mauszeigers (auch wenn sich dieser außerhalb des Objekts befindet) ein MouseMove-Ereignis für dieses Objekt auslöst. -> Praktisch zur Umsetzung des "Ziehens" von Objekten mit der Maus!`,
        "en": `Makes the object react to mouse move events even if it doesn't contain the mouse pointer. Hint: use this method to create drag/drop-functionality.`,
    })

    static shapeSetHitPolygonComment = () => lm({
        "de": `Setzt das Hit-Polygon des Objekts auf das übergebene Polygon (in der Form [[x1, y1], [x2, y2], ...]). Die Koordinaten der Punkte beziehen sich auf das Welt-Koordinatensystem, sind also abhängig davon, wo sich das Objekt gerade befindet. Das Polygon muss nicht geschlossen sein.`,
        "en": `Sets the hit polygon of the object to the given polygon (in the form [[x1, y1], [x2, y2], ...]). The coordinates of the points are relative to the world's coordinate system, depending on the object's current position. The polygon does not need to be closed.`,
    })

    static shapeCopyComment = () => lm({
        "de": `Erstellt eine Kopie des Grafikobjekts und gibt sie zurück.`,
        "en": `Creates and returns a copy of this object.`,
    })

    static shapeStopTrackingEveryMouseMovementComment = () => lm({
        "de": `Sorgt dafür, dass ab jetzt nur noch dann Bewegungen des Mauszeigers ein MouseMove- Ereignis für dieses Objekt auslösen, wenn sich der Mauszeiger über dem Objekt befindet. -> Praktisch zur Umsetzung des "Ziehens" von Objekten mit der Maus!`,
        "en": `Makes the object react to mouse move events only if it contains the mouse pointer.Hint: use this method to create drag / drop - functionality.`,
    })

    static shapeOnMouseEnterComment = () => lm({
        "de": "Wird aufgerufen, wenn der Mauspfeil das Objekt betritt.",
        "en": "Is called if mouse cursor enters object.",
    })

    static shapeOnMouseLeaveComment = () => lm({
        "de": "Wird aufgerufen, wenn der Mauspfeil das Objekt verlässt.",
        "en": "Is called if mouse cursor leaves object.",
    })

    static shapeMoveComment = () => lm({
        "de": "Verschiebt das Grafikobjekt um dx Pixel nach rechts und um dy Pixel nach unten.",
        "en": "Moves object dx pixels to the right and dy pixels down ",
    })

    static shapeRotateComment1 = () => lm({
        "de": "Dreht das Grafikobjekt um den angegebenen Winkel (in Grad!). Drehpunkt ist (centerX, centerY).",
        "en": "Rotates object by given angle (in degrees!). Center of rotation is (centerX, centerY)",
    })

    static shapeRotateComment2 = () => lm({
        "de": "Dreht das Grafikobjekt um den angegebenen Winkel (in Grad!). Der Drehpunkt ist die 'Mitte' des Objekts (abhängig von seiner Form).",
        "en": "Rotates object by given angle (in degrees!). Pivot point is 'center' of object (depends on it's shape).",
    })

    static shapeScaleComment1 = () => lm({
        "de": "Streckt das Grafikobjekt um den angegebenen Faktor. Das Zentrum der Streckung ist der Punkt (centerX, centerY)",
        "en": "Scales object by given factor. Center of scaling is at (centerX, centerY).",
    })

    static shapeSetScaleComment = () => lm({
        "de": "Streckt das Grafikobjekt auf den angegebenen Faktor. Das Zentrum der Streckung ist die 'Mitte' des Objekts (abhängig von seiner Form).",
        "en": "Scales object to given factor. Center of scaling is 'center' of object (depends on it's shape).",
    })

    static shapeScaleComment2 = () => lm({
        "de": "Streckt das Grafikobjekt um den angegebenen Faktor. Das Zentrum der Streckung ist die 'Mitte' des Objekts (abhängig von seiner Form).",
        "en": "Scales object by given factor. Center of scaling is 'center' of object (depends on it's shape).",
    })

    static shapeMirrorXComment = () => lm({
        "de": "Spiegelt das Objekt in X-Richtung",
        "en": "Mirrors object in x-direction",
    })

    static shapeMirrorYComment = () => lm({
        "de": "Spiegelt das Objekt in Y-Richtung",
        "en": "Mirrors object in y-direction",
    })

    static shapeOutsideViewComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn sich die Bounding Box des Objekts außerhalb des sichtbaren Bereichs befindet.",
        "en": "Returns true if and only if bounding box of object is outside world boundaries.",
    })

    static shapeDefineDirectionComment = () => lm({
        "de": "Setzt die Blickrichtung des graphischen Objekts. Dies ist die Richtung, in die es durch Aufruf der Methode forward bewegt wird. \nBemerkung: die Methode rotate ändert auch die Blickrichtung!",
        "en": "Defines direction of object. Direction is used when calling method 'forward'.",
    })

    static shapeDirectionRelativeToComment = () => lm({
        "de": `Gibt die Richtung(top, right, bottom oder left) zurück, in der das graphische Objekt relativ zum übergebenen graphischen Objekt steht.`,
        "en": `Returns direction(top, right, bottom, left) of this shape's position relative to the other shape's position.`,
    })

    static shapeAlreadyDestroyedError = () => lm({
        "de": `Das im Parameter übergebene Shape wurde mit der Methode destroy() bereits zerstört.`,
        "en": `Shape given in parameter is already destroyed.`,
    })

    static shapeNullError = () => lm({
        "de": `Das im Parameter übergebene Shape hat den Wert null.`,
        "en": `Shape given in parameter has value null.`,
    })

    static shapeMoveBackFromComment = () => lm({
        "de": `Rückt das Objekt entlang der letzten durch Aufruf der Methode move() vorgegebenen Richtung zurück, bis es das übergebene Objekt gerade noch(keepColliding == true) bzw.gerade nicht mehr(keepColliding == false) berührt.`,
        "en": `Moves the object back along the last direction specified by calls to method move() until it just(keepColliding == true) or no longer touches the passed object(keepColliding == false).`,
    })

    static shapeForwardComment = () => lm({
        "de": "Bewegt das Objekt um die angegebene Länge in Richtung seiner Blickrichtung.\nBemerkung: Die Blickrichtung kann mit defineDirection gesetzt werden.",
        "en": "Moves object forward by given distance.\n Hint: Set forward direction with method 'defineDirection'.",
    })

    static shapeAngleComment = () => lm({
        "de": "Richtung des Objekts (in Grad)",
        "en": "Angle of object (in degrees)",
    })

    static shapeSetAngleComment = () => lm({
        "de": "Dreht das Objekt hin zur angegebenen Richtung (in Grad)",
        "en": "Rotates object to given angle.",
    })

    static shapeCenterXComment = () => lm({
        "de": "X-Koordinate des Diagonalenschnittpunkts der BoundingBox des Objekts",
        "en": "X coordinate of the diagonal intersection of the object's BoundingBox",
    })

    static shapeCenterYComment = () => lm({
        "de": "Y-Koordinate des Diagonalenschnittpunkts der BoundingBox des Objekts",
        "en": "Y coordinate of the diagonal intersection of the object's BoundingBox",
    })

    static shapeGetTopLeftXComment = () => lm({
        "de": "Gibt die X-Koordinate der linken oberen Ecke des Objekts zurück. Wurde das Objekt gedreht, so wird die X-Koordinate der gedrehten Ecke zurückgegeben.",
        "en": "Returns x-coordinate of object. If the object is rotated, the x-coordinate of the rotated corner is returned.",
    })

    static shapeGetTopLeftYComment = () => lm({
        "de": "Gibt die Y-Koordinate der linken oberen Ecke des Objekts zurück. Wurde das Objekt gedreht, so wird die Y-Koordinate der gedrehten Ecke zurückgegeben.",
        "en": "Returns y-coordinate of object. If the object is rotated, the y-coordinate of the rotated corner is returned.",
    })

    static shapeScaleFactorComment = () => lm({
        "de": `Streckungsfaktor des Shapes`,
        "en": `Scale factor of this Shape object`,
    })

    static shapeContainsPointComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn die Figur den angegebenen Punkt enthält.",
        "en": "Returns true if and only if this shape contains given point.",
    })

    static shapeMoveToComment = () => lm({
        "de": "Verschiebt das Grafikobjekt so, dass sich sein 'Mittelpunkt' an den angegebenen Koordinaten befindet.",
        "en": "Moves object in a way so that it's 'center' is at (x,y).",
    })

    static shapeSetYComment = () => lm({
        "de": "Setzt die Y-Koordinate des Objekts.",
        "en": "Sets the Y coordinate of the object.",
    })

    static shapeSetXComment = () => lm({
        "de": "Setzt die X-Koordinate des Objekts.",
        "en": "Sets the X coordinate of the object.",
    })

    static shapeDefineCenterComment = () => lm({
        "de": "Setzt fest, wo der 'Mittelpunkt' des Objekts liegen soll. Dieser Punkt wird als Drehpunkt der Methode rotate, als Zentrum der Methode Scale und als Referenzpunkt der Methode moveTo benutzt.",
        "en": "Defines 'center' of object. This center is used in methods rotate, scale and moveTo.",
    })

    static shapeDefineCenterRelativeComment = () => lm({
        "de": "Setzt fest, wo der 'Mittelpunkt' des Objekts liegen soll. Dabei bedeutet (XRel/YRel) = (0/0) die linke obere Ecke der Bounding Box des Objekts, (XRel/YRel) = (1/1) die rechte untere Ecke. Defaultwert ist (XRel/YRel) = (0.5/0.5), also der Diagonalenschnittpunkt der Bounding Box. Dieser Punkt wird als Drehpunkt der Methode rotate, als Zentrum der Methode Scale und als Referenzpunkt der Methode moveTo benutzt.\n\nVORSICHT: Diese Methode arbeitet nicht mehr korrekt, wenn das Objekt schon gedreht wurde!",
        "en": "Define center of object relative to it's bounding box. (0,0) means: center at top left oft bounding box, (1/1) means: center at bottom right of bounding box. Beware: this method doesn't work as expected if object had been rotated.",
    })

    static shapeSetDefaultVisibilityComment = () => lm({
        "de": "Setzt den Standardwert für das Attribut 'visible'. Dieser wird nachfolgend immer dann verwendet, wenn ein neues grafisches Objekt instanziiert wird.",
        "en": "Sets default value for field 'visibility' for all subsequently instantiated graphic objects.",
    })

    static shapeSetVisibleComment = () => lm({
        "de": "Macht das Grafikobjekt sichtbar (visible == true) bzw. unsichtbar (visible == false).",
        "en": "Sets graphic object visible or invisible.",
    })

    static shapeSetStaticComment = () => lm({
        "de": "setStatic(true) hat zur Folge, dass die Ansicht des Objekts durch Transformationen des World-Objekts nicht verändert wird.",
        "en": "setStatic(true) makes the object not follow subsequent transformations of world object.",
    })

    static shapeCollidesWithComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn die Figur mit der anderen Figur überlappt.",
        "en": "Returns true if graphic objects collide.",
    })

    static shapeCollidesWithAnyShapeComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn die Figur mit irgendeiner anderen Figur überlappt.",
        "en": "Returns true if graphic object collides with any other graphic object.",
    })

    static shapeGetFirstCollidingShapeComment = () => lm({
        "de": "Falls die Figur mit mindestens einer anderen Figur überlappt, wird die erste gefundene zurückgegeben. Ansonsten wird null zurückgegeben.",
        "en": "If this graphic object collides with one/several other graphic objects then return the first one found. Otherwise return null.",
    })

    static shapeReactToMouseEventsWhenInvisibleComment = () => lm({
        'de': `Legt fest, ob das Objekt auf Mausevents(buttondown, mouse move, ...) reagiert, wenn es unsichtbar ist.`,
        'en': `Defines whether object reacts to mouse events(buttondown, mouse move, ...) when it is invisible.`,
    });


    static shapeCollidesWithFillColorComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn die Figur mit irgendeiner anderen Figur mit der angegebenen Füllfarbe überlappt.",
        "en": "Returns true if graphic object collides with any other graphic object with given fillColor.",
    })

    static shapeGetFirstCollidingSpriteComment = () => lm({
        "de": "Falls dieses Grafikobjekt gerade mindestens ein Sprite mit dem übergebenen Bildindex (-1 bedeutet: mit irgendeinem BildIndex) berührt, wird das erste dieser Sprites zurückgegeben.",
        "en": "If this graphic object collides with any sprite with given imageIndex then this method returns the first one. Use imageIndex == -1 to search for ANY colliding Sprite.",
    })

    static shapeGetCollidingShapesGroupComment = () => lm({
        "de": `Gibt alle Elemente der Group zurück, die mit diesem graphischen Objekt kollidieren.`,
        "en": `Returns each element of given Group whicht collide with this object.`,
    })

    static shapeGetCollidingShapesArrayListComment = () => lm({
        "de": `Gibt ein Array mit allen Grafikobjekten der Liste zurück, die mit diesem Grafikobjekt kollidieren.`,
        "en": `Returns an array containing all graphic objects of given list that collide with this object.`,
    })

    static shapeBringToFrontComment = () => lm({
        "de": `Setzt das Grafikobjekt vor alle anderen innerhalb der Gruppe.`,
        "en": `Displays this object in front of all others inside the same group.`,
    })

    static shapeSendToBackComment = () => lm({
        "de": `Setzt das Grafikobjekt hinter alle anderen innerhalb der Gruppe.`,
        "en": `Displays this object behind all others inside the same group.`,
    })

    static shapeTintComment = () => lm({
        "de": `Überzieht das Grafikobjekt mit der angegebenen Farbe.Diese Methode wirkt nur bei denjenigen Grafikobjekten, die die Methode tint unterstützen.`,
        "en": `Sets tint color of this object.`,
    })

    /**
     * Class FilledShape
     */

    static fsGetFillColorComment = () => lm({
        "de": "Gibt die Füllfarbe dieses Objekts als Color-Objekt zurück.",
        "en": "Returns fill color of this object as a Color object.",
    })

    static fsGetFillColorAsIntComment = () => lm({
        "de": "Gibt die Füllfarbe dieses Objekts als integer-Wert zurück.",
        "en": "Returns fill color of this object as int value.",
    })

    static fsSetFillColorCommentInt = () => lm({
        "de": "Setzt die Füllfarbe des Objekts. Die Farbe wird als integer-Wert angegeben.\n Tipp: Schreibe die Farbe in der Form 0xffffff, dann zeigt die IDE ein kleines Farbquadrat, mit dem Du einen Color Picker öffnen kannst.",
        "en": "Set fill color from int value.\n Hint: If you write fillcolor as hex value like 0xffffff then the IDE shows a little color patch. Hover over it to open a color picker.",
    })

    static fsSetFillColorCommentColor = () => lm({
        "de": "Setzt die Füllfarbe des Objekts. Die Farbe wird als Color-Objekt angegeben.",
        "en": "Set fill color from Color object value.",
    })

    static fsColorIsNullException = () => lm({   // used twice, both times OUTSIDE of FilledShape
        "de": `Die angegebene Farbe ist null.`,
        "en": `Color is null.`,
    })

    static fsSetFillColorCommentIntDouble = () => lm({
        "de": "Setzt die Füllfarbe des Objekts. Die Farbe wird als integer-Wert angegeben, der alpha-Wert (Durchsichtigkeit) als double-Wert. 0.0 bedeutet komplett durchsichtig, 1.0 bedeutet komplett undurchsichtig.\n Tipp: Schreibe die Farbe in der Form 0xffffff, dann zeigt die IDE ein kleines Farbquadrat, mit dem Du einen Color Picker öffnen kannst.",
        "en": "Set fill color from int value. Alpha-value is given as double value: 0.0 means completely transparent, 1.0 means completely opaque. \n Hint: If you write fillcolor as hex value like 0xffffff then the IDE shows a little color patch. Hover over it to open a color picker.",
    })

    static fsSetFillColorCommentString = () => lm({
        "de": 'Setzt die Füllfarbe des Objekts. Die Farbe wird als Zeichenkette angegeben. Möglich sind Farbkonstanten ("rot", "red", ...) oder css-Syntax wie "#ff034a", "rgb(100, 200, 10)" oder "rgba(100, 10, 10, 0.8)".',
        "en": 'Set fill color from string value. Possible values are color constants like "red", "green", "blue", ... and css syntax like  "#ff034a", "rgb(100, 200, 10)" oder "rgba(100, 10, 10, 0.8)"',
    })

    static fsSetFillColorCommentStringDouble = () => lm({
        "de": 'Setzt die Füllfarbe des Objekts. Die Farbe wird als Zeichenkette angegeben, der Alpha-Wert (Undurchsichtigkeit) als double-Wert zwischen 0.0 (komplett durchsichtig) und 1.0 (komplett undurchsichtig). Möglich sind Farbkonstanten ("rot", "red", ...) oder css-Syntax wie "#ff034a", "rgb(100, 200, 10)" oder "rgba(100, 10, 10, 0.8)".',
        "en": 'Set fill color from string value, alpha-Value (opacity between 0.0 and 1.0) as double value. Possible values are color constants like "red", "green", "blue", ... and css syntax like  "#ff034a", "rgb(100, 200, 10)" oder "rgba(100, 10, 10, 0.8)"',
    })

    static fsGetBorderColorComment = () => lm({
        "de": "Gibt die Randfarbe dieses Objekts als Color-Objekt zurück.",
        "en": "Returns border color of this object as ",
    })

    static fsSetBorderColorCommentInt = () => lm({
        "de": "Setzt die Randfarbe des Objekts. Die Farbe wird als integer-Wert angegeben.\n Tipp: Schreibe die Farbe in der Form 0xffffff, dann zeigt die IDE ein kleines Farbquadrat, mit dem Du einen Color Picker öffnen kannst.",
        "en": "Set border color as int value.\n Hint: If you write BorderColor as hex value like 0xffffff then the IDE shows a little color patch. Hover over it to open a color picker.",
    })

    static fsSetBorderColorCommentColor = () => lm({
        "de": "Setzt die Randfarbe des Objekts. Die Farbe wird als Color-Objekt angegeben.",
        "en": "Set border color from color object.",
    })

    static fsSetBorderColorCommentIntDouble = () => lm({
        "de": "Setzt die Randfarbe des Objekts. Die Farbe wird als integer-Wert angegeben, der alpha-Wert (Durchsichtigkeit) als double-Wert. 0.0 bedeutet komplett durchsichtig, 1.0 bedeutet komplett undurchsichtig.\n Tipp: Schreibe die Farbe in der Form 0xffffff, dann zeigt die IDE ein kleines Farbquadrat, mit dem Du einen Color Picker öffnen kannst.",
        "en": "Set border color as int value. Alpha-value is given as double value: 0.0 means completely transparent, 1.0 means completely opaque. \n Hint: If you write BorderColor as hex value like 0xffffff then the IDE shows a little color patch. Hover over it to open a color picker.",
    })

    static fsSetBorderColorCommentString = () => lm({
        "de": 'Setzt die Randfarbe des Objekts. Die Farbe wird als Zeichenkette angegeben. Möglich sind Farbkonstanten ("rot", "red", ...) oder css-Syntax wie "#ff034a", "rgb(100, 200, 10)" oder "rgba(100, 10, 10, 0.8)".',
        "en": 'Set border color as string value. Possible values are color constants like "red", "green", "blue", ... and css syntax like  "#ff034a", "rgb(100, 200, 10)" oder "rgba(100, 10, 10, 0.8)"',
    })

    static fsSetBorderColorCommentStringDouble = () => lm({
        "de": 'Setzt die Randfarbe des Objekts. Die Farbe wird als Zeichenkette angegeben, der Alpha-Wert (Undurchsichtigkeit) als double-Wert zwischen 0.0 (komplett durchsichtig) und 1.0 (komplett undurchsichtig). Möglich sind Farbkonstanten ("rot", "red", ...) oder css-Syntax wie "#ff034a", "rgb(100, 200, 10)" oder "rgba(100, 10, 10, 0.8)".',
        "en": 'Set border color as string value, alpha-Value (opacity between 0.0 and 1.0) as double value. Possible values are color constants like "red", "green", "blue", ... and css syntax like  "#ff034a", "rgb(100, 200, 10)" oder "rgba(100, 10, 10, 0.8)"',
    })

    static fsSetBorderWidthComment = () => lm({
        "de": "Setzt die Randbreite des Objekts in Pixeln.",
        "en": "Sets border width of this object in pixels.",
    })

    static fsGetBorderWidthComment = () => lm({
        "de": "Gibt die Randbreite dieses Objekts in Pixeln zurück.",
        "en": "Returns border width of this object in pixels.",
    })

    static fsSetAlphaComment = () => lm({
        "de": "Setzt den Alpha-Wert des Objekts. Dabei bedeutet 0.0 ganz durchsichtig, 1.0 ganz undurchsichtig.",
        "en": "Sets alpha value (opacity) of this object. 0.0 means completely transparent, 1.0 means completely opaque.",
    })

    static fsGetAlphaComment = () => lm({
        "de": "Gibt den Alpha-Wert des Objekts zurück. Dabei bedeutet 0.0 ganz durchsichtig, 1.0 ganz undurchsichtig.",
        "en": "Returns alpha value (opacity) of this object. 0.0 means completely transparent, 1.0 means completely opaque.",
    })

    static fsSetDefaultBorderComment1 = () => lm({
        "de": "Setzt die Default-Werte für Randbreite und Randfarbe. Allen danach neu erzeugten Objekten werden anfangs diese Eigenschaften zugewiesen.",
        "en": "Sets default border width and border color. All subsequently created objects get these border width and border color.",
    })

    static fsSetDefaultBorderComment2 = () => lm({
        "de": "Setzt die Default-Werte für Randbreite, Randfarbe und alpha-Wert (Durchsichtigkeit). Allen danach neu erzeugten Objekten werden anfangs diese Eigenschaften zugewiesen.",
        "en": "Sets default border width and border color and alpha value. All subsequently created objects get these border width and border color.",
    })

    static fsSetDefaultFillColor = () => lm({
        "de": "Setzt den Defaultwert für die Füllfarbe. Allen danach neu erzeugten Objekten wird anfangs diese Eigenschaft zugewiesen.",
        "en": "Sets default fill color. All subsequently created objects get this fill color.",
    })

    /**
     * class Group
     */
    static groupClassComment = () => lm({
        "de": "Eine Gruppe kann mehrere graphische Objekte (auch andere Gruppen) enthalten und miteinander verschieben, drehen, ...",
        "en": "A group can contain several graphic objects (also other groups) and move, rotate, ... them together.",
    })

    static groupConstructorComment = () => lm({
        "de": "Erstellt eine neue Gruppe",
        "en": "Creates a new Group",
    })

    static groupAddComment = () => lm({
        "de": "Fügt der Gruppe graphische Elemente hinzu. Tipp: Diese Methode kann beliebig viele Parameter haben.",
        "en": "Adds graphic elements to this group. Hint: This method can have multiple parameters. ",
    })

    static groupRemoveComment = () => lm({
        "de": "Entfernt das übergebene Objekt aus der Gruppe. Das Objekt wird dadurch nicht verändert.",
        "en": "Removes given object from this group.",
    })

    static groupRemoveWithIndexComment = () => lm({
        "de": "Entfernt das Element mit dem gegebenen Index aus der Gruppe. Das erste Element hat Index 0.",
        "en": "Removes element with given index from group. First element has index 0.",
    })

    static groupGetComment = () => lm({
        "de": "Gibt das Element mit dem angegebenen Index zurück. Das erste Element der Gruppe hat Index 0.",
        "en": "Returns element with given index. First element in group has index 0.",
    })

    static groupIndexOfComment = () => lm({
        "de": "Gibt den Index des elements innerhalb der Gruppe zurück. Falls das Element nicht in der Gruppe enthalten ist, wird -1 zurückgegeben.",
        "en": "Returns index of given element inside group. First element in group has index 0.",
    })

    static groupSizeComment = () => lm({
        "de": "Gibt die Anzahl der Elemente in dieser Gruppe zurück.",
        "en": "Returns the number of elements in this group.",
    })

    static groupEmptyComment = () => lm({
        "de": "Leert die Gruppe. Die in der Gruppe enthaltenen Elemente werden dadurch nicht verändert.",
        "en": "Removes all elements from this group. This operation doesn't affect the elements themselves.",
    })

    static groupDestroyAllChildrenComment = () => lm({
        "de": "Zerstört alle Elemente der Gruppe, nicht aber die Gruppe selbst.",
        "en": "Destroys all elements inside this group, but not this group itself.",
    })

    static groupRenderAsStaticBitmapComment = () => lm({
        "de": `Erstellt eine Bitmap(Textur) und zeichnet alle in der Gruppe enthaltenen Elemente darauf.Zeichnet ab diesem Zeitpunkt statt der enthaltenen Elemente nur noch die Bitmap(=> schneller!).Alle enthaltenen Elemente werden bei dieser Operation zerstört.`,
        "en": `Creates a bitmap(texture) and draws all elements onto it.Then it uses this bitmap to draw to screen instead of the elements(=> faster!).All elements are destroyed afterwards.`,
    })

    static groupCopyComment = () => lm({
        "de": `Erstellt eine Kopie dieser Gruppe inclusive Kopien aller ihrer Elemente.`,
        "en": `Creates a copy of this group containing copies of it's elements.`,
    })

    static groupGetCollidingShapesComment = () => lm({
        "de": `Gibt die Elemente der Gruppe zurück, die mit dem übergebenen Shape kollidieren.`,
        "en": `Returns all elements of this group which collide with given Shape.`,
    })

    static groupGetCollisionPairsComment = () => lm({
        "de": 'Überprüft, welche Objekte der Gruppe mit welchen der anderen kollidieren.' +
            ' Gibt für jede Kollision ein Collisionpair-Objekt zurück, das die beiden kollidierenden Objekte enthält.' +
            ' Falls maxOneCollisionPerShape == true ist jedes Objekt dabei aber nur in max. einem Collisionpair-Objekt enthalten.',
        "en": `Checks which elements of this group collide with elements of the other one. For each detected collision ` +
            `it returns a Collisionpair-object that contains both elements.` +
            ` If maxOneCollisionPerShape == true then no shape of this group is contained two or more of the returned collisionpair-objects.`,
    })

    /**
     * class CollisionPair
     */
    static collisionPairClassComment = () => lm({
        "de": `Speichert die Referenzen auf zwei Figuren, die gerade kollidiert sind. Diese Klasse von den Kollisionsmethden der Klasse Group benutzt.`,
        "en": `Saves pointers to two graphical objects which have collided. This class is used by Group.getCollisionPairs(Group otherGroup).`,
    })

    static collisionPairShapeAComment = () => lm({
        "de": `Die erste der beiden kollidierenden Figuren. Sie gehört zu group1 des Methodenaufrufs group1.getCollisionPairs(group2).`,
        "en": `First colliding Shape. It belongs to group1 of method call group1.getCollisionPairs(group2).`,
    })

    static collisionPairShapeBComment = () => lm({
        "de": `Die zweite der beiden kollidierenden Figuren. Sie gehört zu group2 des Methodenaufrufs group1.getCollisionPairs(group2).`,
        "en": `Second colliding Shape. It belongs to group2 of method call group1.getCollisionPairs(group2).`,
    })

    static collisionPairConstructorComment = () => lm({
        "de": `Erzeugt ein paar zweier Shape-objekte.`,
        "en": `Creates a tuple of two shapes.`,
    })


    /**
     * Class Circle
     */

    static circleClassComment = () => lm({
        "de": "Kreis",
        "en": "Circle",
    })

    static circleEmptyConstructorComment = () => lm({
        "de": "Instanziiert einen neuen Kreis mit Mittelpunkt (50, 50) und Radius 50.",
        "en": "Creates a new Circle object with center at (50, 50) and radius 50.",
    })

    static circleConstructorComment = () => lm({
        "de": "Instanziiert einen neuen Kreis. (mx, my) ist der Mittelpunkt, r sein Radius.",
        "en": "Creates a new Circle object with center at (mx, my) and given radius.",
    })

    static circleSetRadiusComment = () => lm({
        "de": "Setzt den Radius des Kreises.",
        "en": "Set radius.",
    })

    static circleGetRadiusComment = () => lm({
        "de": "Gibt den Radius des Kreises zurück.",
        "en": "Gets radius.",
    })

    static circleCopyComment = () => lm({
        "de": "Erstellt eine Kopie des Circle-Objekts und git sie zurück.",
        "en": "Creates a exact copy of this circle object and returns it.",
    })

    /**
     * Class Arc
     */

    static ArcClassComment = () => lm({
        "de": "Kreisbogenumriss (wahlweise gefüllt)",
        "en": "Arc (filled/not filled)",
    })

    static ArcConstructorComment1 = () => lm({
        "de": "Instanziiert einen neuen Kreisbogen.",
        "en": "Creates a new Arc.",
    })

    static ArcConstructorComment = () => lm({
        "de": "Instanziiert einen neuen Kreisbogen. (mx, my) ist der Mittelpunkt, ri sein Innenradius, ra sein Außenradius. Der Kreisbogen wird von startAngle bis endAngle (beides in Grad) gegen den Uhrzeigersinn gezogen.",
        "en": "Creates a new Arc. (mx, my) is it's center, ri it's inner radius, ra it's outer radius. The arc will be drawn from startAngle up to endAngle (both in degrees) counterclockwise.",
    })

    static ArcSetInnerRadiusComment = () => lm({
        "de": "Setzt den Innenradius des Kreisbogens.",
        "en": "Sets inner radius of arc.",
    })

    static ArcSetOuterRadiusComment = () => lm({
        "de": "Setzt den Außenradius des Kreisbogens.",
        "en": "Sets outer radius of arc.",
    })

    static ArcSetStartAngleComment = () => lm({
        "de": "Setzt den Startwinkel des Kreisbogens (in Grad).",
        "en": "Sets start angle of arc (in degrees).",
    })

    static ArcSetEndAngleComment = () => lm({
        "de": "Setzt den Endwinkel des Kreisbogens (in Grad).",
        "en": "Sets end angle of arc (in degrees).",
    })

    static ArcGetInnerRadiusComment = () => lm({
        "de": "Liefert den Innenradius des Kreisbogens.",
        "en": "Gets inner radius of arc.",
    })

    static ArcGetOuterRadiusComment = () => lm({
        "de": "Liefert den Außenradius des Kreisbogens.",
        "en": "Gets outer radius of arc.",
    })

    static ArcGetStartAngleComment = () => lm({
        "de": "Liefert den Startwinkel des Kreisbogens (in Grad).",
        "en": "Gets start angle of arc (in degrees).",
    })

    static ArcGetEndAngleComment = () => lm({
        "de": "Liefert den Endwinkel des Kreisbogens (in Grad).",
        "en": "Gets end angle of arc (in degrees).",
    })

    static ArcCopyComment = () => lm({
        "de": "Erstellt eine Kopie des arc-Objekts und git sie zurück.",
        "en": "Creates a exact copy of this arc object and returns it.",
    })

    /**
     * class Text
     */
    static TextClassComment = () => lm({
        "de": "Text, der innerhalb der Grafikausgabe dargestellt werden kann",
        "en": "Text inside graphic panel",
    })

    static TextEmptyConstructorComment = () => lm({
        "de": "Instanziiert ein neues Textobjekt. Der Textanker (default: links oben) liegt bei (0, 0).",
        "en": "Creates a new Text object. It's anchor (default: top left) is positioned at (0, 0).",
    })

    static TextConstructorComment1 = () => lm({
        "de": "Instanziiert ein neues Textobjekt. (x, y) sind die Koordinaten des Textankers (default: links oben), fontsize die Höhe des Textes in Pixeln.",
        "en": "Creates a new Text object. (x, y) is it's anchor's position, fontSize it's height in pixels.",
    })

    static TextCopyComment = () => lm({
        "de": "Erstellt eine Kopie dieses Text-Objekts",
        "en": "Creates a copy of this text object",
    })

    static TextSetFontsizeComment = () => lm({
        "de": "Setzt die Schriftgröße des Textes (Einheit: Pixel).",
        "en": "Sets fontsize of text (unit: pixels).",
    })

    static TextSetAlignmentComment = () => lm({
        "de": "Setzt die Ausrichtung des Textes, z.B. Alignment.center, Alignment.right.",
        "en": "Sets Alignment of text, e.g. Alignment.center, Alignment.right.",
    })

    static TextSetTextComment = () => lm({
        "de": "Setzt den Text dieses graphischen Text-Objektes.",
        "en": "Sets text of this graphical Text object.",
    })

    static TextGetWidthComment = () => lm({
        "de": "Gibt die Breite des Textes zurück.",
        "en": "Returns width of this text.",
    })

    static TextGetHeightComment = () => lm({
        "de": "Gibt die Höhe des Textes zurück.",
        "en": "Returns height of this text.",
    })

    static TextGetFontsizeComment = () => lm({
        "de": "Gibt die Schriftgröße zurück.",
        "en": "Returns fontsize.",
    })

    static TextGetTextComment = () => lm({
        "de": "Gibt den Textinhalt zurück.",
        "en": "Returns text content (as string).",
    })

    static TextSetStyleComment = () => lm({
        "de": "Setzt den Stil des Textes: isBold (Fettschrift) und isItalic (Schrägschrift).",
        "en": "Sets style of this text (bold, italic).",
    })

    static TextMoveToComment = () => lm({
        "de": "Verschiebt das Grafikobjekt so, dass sich sein 'Mittelpunkt' an den angegebenen Koordinaten befindet.",
        "en": "Moves this text object. After moving it's 'center' lies at given coordinates.",
    })

    /**
     * enum DayOfWeek
     */
    static DayOfWeekEnumComment = () => lm({
        "de": "Wochentag",
        "en": "day of week",
    })

    static DayOfWeekMondayConst = () => lm({
        "de": "Montag",
        "en": "Monday",
    })

    static DayOfWeekTuesdayConst = () => lm({
        "de": "Dienstag",
        "en": "Tuesday",
    })

    static DayOfWeekWednesdayConst = () => lm({
        "de": "Mittwoch",
        "en": "Wednesday",
    })

    static DayOfWeekThursdayConst = () => lm({
        "de": "Donnerstag",
        "en": "Thursday",
    })

    static DayOfWeekFridayConst = () => lm({
        "de": "Freitag",
        "en": "Friday",
    })

    static DayOfWeekSaturdayConst = () => lm({
        "de": "Samstag",
        "en": "Saturday",
    })

    static DayOfWeekSundayConst = () => lm({
        "de": "Sonntag",
        "en": "Sunday",
    })

    /**
     * class LocalDateTime
     */
    static LocalDateTimeClassComment = () => lm({
        "de": "Ein LocalDate-Objekt speichert einen Zeitpunkt (Datum und Uhrzeit) und kann auch die Systemzeit auslesen.",
        "en": "LocalDateTime is an immutable date-time object that represents a date-time, often viewed as year-month-day-hour-minute-second.",
    })

    static LocalDateTimeEmptyConstructorComment = () => lm({
        "de": "Holt den aktuellen Zeitpunkt von der Systemuhr des Rechners und gibt ihn als LocalDateTime-Objekt zurück.",
        "en": "Fetches current timestamp from system clock and returns it as LocalDateTime-Object",
    })

    static LocalDateTimeNowComment = () => lm({
        "de": "Holt den aktuellen Zeitpunkt von der Systemuhr des Rechners und gibt ihn als LocalDateTime-Objekt zurück.",
        "en": "Fetches current timestamp from system clock and returns it as LocalDateTime-Object",
    })

    static LocalDateTimeOfComment = () => lm({
        "de": "Gibt ein LocalDateTime-Objekt zurück, das den durch year, month (1 - 12), dayOfMonth, hour, minute, second beschriebenen Zeitpunkt repräsentiert.",
        "en": "Returns a new LocalDateTime-object given by year, month (1 - 12), dayOfMonth, hour, minute and second.",
    })

    static LocalDateTimePlusDaysComment = () => lm({
        "de": "Gibt ein neues LocalDateTime-Objekt zurück, das einen Zeitpunkt repräsentiert, der um die übergebene Anzahl von Tagen später liegt.",
        "en": "Returns a NEW LocalDateTime-object which timestamp is given days later than this one's.",
    })

    static LocalDateTimeMinusDaysComment = () => lm({
        "de": "Gibt ein neues LocalDateTime-Objekt zurück, das einen Zeitpunkt repräsentiert, der um die übergebene Anzahl von Tagen früher liegt.",
        "en": "Returns a NEW LocalDateTime-object which timestamp is given days prior to this one's.",
    })

    static LocalDateTimeUntilComment = () => lm({
        "de": "Gibt zurück, wie viele ganze Tage vom Zeitpunkt dieses Objekts bis zum übergebenen Zeitpunkt vergehen. Liegt der übergebene Zeitpunkt früher, ist das Ergebnis negativ. Beispiel: LocalDateTime.of(2024, 6, 20, 12, 0, 0).until(LocalDateTime.of(2024, 6, 22, 11, 0, 0)) ergibt 1.",
        "en": "Returns the number of complete days from this date-time until the given date-time (negative if the given date-time is earlier). Example: LocalDateTime.of(2024, 6, 20, 12, 0, 0).until(LocalDateTime.of(2024, 6, 22, 11, 0, 0)) returns 1.",
    })

    static LocalDateTimeGetYearComment = () => lm({
        "de": "Jahr",
        "en": "Year",
    })

    static LocalDateTimeGetMonthComment = () => lm({
        "de": "Gibt den Monat als Zahl zurück (Januar == 1, Februar == 2, ..., Dezember == 12).",
        "en": "Month (January == 1, February == 2, ...)",
    })

    static LocalDateTimeGetDayOfMonthComment = () => lm({
        "de": "Gibt den Tag innerhalb des Monats zurück (Zahl von 1 bis 31).",
        "en": "Day of month (1, ..., 31)",
    })

    static LocalDateTimeGetHourComment = () => lm({
        "de": "Stunde",
        "en": "Hour",
    })

    static LocalDateTimeGetMinuteComment = () => lm({
        "de": "Minute",
        "en": "Minute",
    })

    static LocalDateTimeGetSecondComment = () => lm({
        "de": "Sekunde",
        "en": "Second",
    })

    static LocalDateTimeFormatComment = () => lm({
        "de": `Gibt den Zeitpunkt als Zeichenkette im übergebenen Format zurück. Das Format wird wie bei der Java-Klasse SimpleDateFormat angegeben, z.B. ergibt "dd.MM.yyyy HH:mm:ss" die Zeichenkette "20.06.2024 12:15:25" und "EEEE, d. MMMM yyyy 'um' H:mm 'Uhr'" ergibt "Donnerstag, 20. Juni 2024 um 12:15 Uhr".  \n` +
            `Wichtige Buchstaben: y Jahr, M Monat (MMM, MMMM: Monatsname), d Tag, E Wochentag (EEEE: ausgeschrieben), H Stunde (0-23), h Stunde (1-12), a AM/PM, m Minute, s Sekunde, S Millisekunde, w Kalenderwoche. ` +
            `Text in einfachen Anführungszeichen wird unverändert ausgegeben.  \n` +
            `Siehe https://docs.oracle.com/javase/8/docs/api/java/text/SimpleDateFormat.html`,
        "en": `Returns this date-time as string in the given format. The format is given like in Java class SimpleDateFormat, e.g. "MM/dd/yyyy HH:mm:ss" gives "06/20/2024 12:15:25" and "EEEE, MMMM d, yyyy 'at' h:mm a" gives "Thursday, June 20, 2024 at 12:15 PM".  \n` +
            `Important letters: y year, M month (MMM, MMMM: month name), d day, E day of week (EEEE: full name), H hour (0-23), h hour (1-12), a AM/PM, m minute, s second, S millisecond, w week of year. ` +
            `Text in single quotes is output unchanged.  \n` +
            `See https://docs.oracle.com/javase/8/docs/api/java/text/SimpleDateFormat.html`,
    })

    static LocalDateTimeFormatWithFormatterComment = () => lm({
        "de": `Gibt den Zeitpunkt als Zeichenkette zurück, die vom übergebenen DateTimeFormatter erzeugt wird. Beispiel: ldt.format(DateTimeFormatter.ofPattern("dd.MM.yyyy"))`,
        "en": `Returns this date-time as string formatted by the given DateTimeFormatter. Example: ldt.format(DateTimeFormatter.ofPattern("MM/dd/yyyy"))`,
    })

    static localDateTimeNullPointerException = () => lm({
        "de": `Das übergebene LocalDateTime-Objekt ist null.`,
        "en": `The given LocalDateTime object is null.`,
    })

    static datePatternNullPointerException = () => lm({
        "de": `Das übergebene Datumsformat ist null.`,
        "en": `The given date pattern is null.`,
    })

    static dateTimeFormatterNullPointerException = () => lm({
        "de": `Der übergebene DateTimeFormatter ist null.`,
        "en": `The given DateTimeFormatter is null.`,
    })

    /**
     * class DateTimeFormatter
     */
    static DateTimeFormatterClassComment = () => lm({
        "de": `Ein DateTimeFormatter-Objekt wandelt LocalDateTime-Objekte in Zeichenketten um. Erzeuge es mit DateTimeFormatter.ofPattern(...).`,
        "en": `A DateTimeFormatter object converts LocalDateTime objects to strings. Create it with DateTimeFormatter.ofPattern(...).`,
    })

    static DateTimeFormatterOfPatternComment = () => lm({
        "de": `Erzeugt einen DateTimeFormatter mit dem übergebenen Format, z.B. ergibt "dd.MM.yyyy HH:mm:ss" die Zeichenkette "20.06.2024 12:15:25" und "EEEE, d. MMMM uuuu" ergibt "Donnerstag, 20. Juni 2024".  \n` +
            `Wichtige Buchstaben: y oder u Jahr, M Monat (MMM, MMMM: Monatsname), d Tag, E Wochentag (EEEE: ausgeschrieben), H Stunde (0-23), h Stunde (1-12), a AM/PM, m Minute, s Sekunde, SSS Millisekunden. ` +
            `Text in einfachen Anführungszeichen wird unverändert ausgegeben, Teile in eckigen Klammern [...] sind optional.  \n` +
            `Siehe https://docs.oracle.com/javase/8/docs/api/java/time/format/DateTimeFormatter.html`,
        "en": `Creates a DateTimeFormatter using the given pattern, e.g. "MM/dd/yyyy HH:mm:ss" gives "06/20/2024 12:15:25" and "EEEE, MMMM d, uuuu" gives "Thursday, June 20, 2024".  \n` +
            `Important letters: y or u year, M month (MMM, MMMM: month name), d day, E day of week (EEEE: full name), H hour (0-23), h hour (1-12), a AM/PM, m minute, s second, SSS milliseconds. ` +
            `Text in single quotes is output unchanged, parts in square brackets [...] are optional.  \n` +
            `See https://docs.oracle.com/javase/8/docs/api/java/time/format/DateTimeFormatter.html`,
    })

    static DateTimeFormatterFormatComment = () => lm({
        "de": `Wandelt das übergebene LocalDateTime-Objekt mit diesem Format in eine Zeichenkette um.`,
        "en": `Formats the given LocalDateTime object using this formatter.`,
    })


    /**
     * Enum Alignment
     */

    static AlignmentEnumComment = () => lm({
        "de": "Ausrichtung",
        "en": "Alignment",
    })

    /**
     * Class Sector
     */

    static SectorClassComment = () => lm({
        "de": "Kreisbogen/Kreissektor",
        "en": "Sector",
    })

    static SectorConstructorComment1 = () => lm({
        "de": "Instanziiert einen neuen Kreisbogen.",
        "en": "Creates a new Sector. (mx, my) is it's center, ri it's inner radius, ra it's outer radius. The sector will be drawn from startAngle up to endAngle (both in degrees) counterclockwise.",
    })

    static SectorConstructorComment = () => lm({
        "de": "Instanziiert einen neuen Kreisbogen. (mx, my) ist der Mittelpunkt, ri sein Innenradius, ra sein Außenradius. Der Kreisbogen wird von startAngle bis endAngle (beides in Grad) gegen den Uhrzeigersinn gezogen.",
        "en": "Creates a new Sector. (mx, my) is it's center, ri it's inner radius, ra it's outer radius. The sector will be drawn from startAngle up to endAngle (both in degrees) counterclockwise.",
    })

    static SectorSetRadiusComment = () => lm({
        "de": "Setzt den Innenradius des Kreisbogens.",
        "en": "Sets inner radius of sector.",
    })

    static SectorSetOuterRadiusComment = () => lm({
        "de": "Setzt den Außenradius des Kreisbogens.",
        "en": "Sets outer radius of sector.",
    })

    static SectorSetStartAngleComment = () => lm({
        "de": "Setzt den Startwinkel des Kreisbogens (in Grad).",
        "en": "Sets start angle of sector (in degrees).",
    })

    static SectorSetEndAngleComment = () => lm({
        "de": "Setzt den Endwinkel des Kreisbogens (in Grad).",
        "en": "Sets end angle of sector (in degrees).",
    })

    static SectorGetRadiusComment = () => lm({
        "de": "Liefert den Innenradius des Kreisbogens.",
        "en": "Gets inner radius of sector.",
    })

    static SectorGetOuterRadiusComment = () => lm({
        "de": "Liefert den Außenradius des Kreisbogens.",
        "en": "Gets outer radius of sector.",
    })

    static SectorGetStartAngleComment = () => lm({
        "de": "Liefert den Startwinkel des Kreisbogens (in Grad).",
        "en": "Gets start angle of sector (in degrees).",
    })

    static SectorGetEndAngleComment = () => lm({
        "de": "Liefert den Endwinkel des Kreisbogens (in Grad).",
        "en": "Gets end angle of sector (in degrees).",
    })

    static SectorDrawRadiiComment = () => lm({
        "de": "Legt fest, ob beim Zeichnen des Umrisses auch die beiden Radii ( = Strecken vom Mittelpunkt zur Kreislinie) mitgezeichnet werden sollen.",
        "en": "Set to true if drawn border should also contain the radii ( = lines from center to the arc perimeter )",
    })

    static SectorCopyComment = () => lm({
        "de": "Erstellt eine Kopie des sector-Objekts und git sie zurück.",
        "en": "Creates a exact copy of this sector object and returns it.",
    })

    /**
     * Class Polygon
     */

    static PolygonClassComment = () => lm({
        "de": "Polygon",
        "en": "polygon",
    })

    static PolygonEmptyConstructorComment = () => lm({
        "de": "Instanziiert ein neues Polygon. Der Standardkonstruktor ohne Parameter instanziiert ein regelmäßiges Sechseck. \nTipp: Es gibt auch Konstruktoren, denen man ein Array von Koordinaten bzw. einzelne Koordinaten übergeben kann!",
        "en": "Creates a polygon. The parameterless constructor creates a regular hexagon. \nHint: There are constructors that take (an array of) coordinates.",
    })

    static PolygonConstructor1Comment = () => lm({
        "de": "Instanziiert ein neues Polygon. Die Punkte werden als Array von double-Werten der Form {x1, y1, x2, y2, ...} übergeben.",
        "en": "Creates a polygon. Points are given as array of double-values in this order: {x1, y1, x2, y2, ...}",
    })

    static PolygonConstructor2Comment = () => lm({
        "de": "Instanziiert ein neues Polygon. Die Punkte werden als double-Werte der Form x1, y1, x2, y2, ... übergeben.",
        "en": "Creates a polygon. Points are given as double-values in this order: x1, y1, x2, y2, ...",
    })

    static PolygonConstructorShapeComment = () => lm({
        "de": "Instanziiert ein neues Polygon. Seine Punkte sind die Punkte des Hitpolygons der übergebenen Figur.",
        "en": "Creates a polygon based on given shape's hitpolygon.",
    })

    static PolygonCopyComment = () => lm({
        "de": "Erstellt eine Kopie des polygon-Objekts und git sie zurück.",
        "en": "Creates a exact copy of this polygon object and returns it.",
    })

    static PolygonAddPointComment = () => lm({
        "de": "Fügt dem Polygon einen Punkt hinzu.",
        "en": "Adds a point to the polygon.",
    })

    static PolygonSetPointsComment = () => lm({
        "de": "Löscht alle Punkte des Polygons und setzt komplett neue. Diese werden in einem double[] übergeben, das abwechselnd die x- und y-Koordinaten enthält.",
        "en": "Remove all points from polygon and replace them by given ones. Given double-array contains alternating x- and y-coordinates.",
    })


    static PolygonAddPointsComment = () => lm({
        "de": "Fügt dem Polygon mehrere Punkte hinzu. Diese werden in einem double[] übergeben, das abwechselnd die x- und y-Koordinaten enthält.",
        "en": "Add given points to polygon. Given double-array contains alternating x- and y-coordinates.",
    })

    static PolygonInsertPointComment = () => lm({
        "de": "Fügt dem Polygon einen Punkt als 'index-ter' Punkt hinzu. index == 0 => ganz am Anfang; index == Anzahl der bisherigen Punkte => ganz am Ende;",
        "en": "Insert point on given index into polygon. Index == 0 means 'at the beginning', index == number of points means 'at the end'.",
    })

    static PolygonMovePointToComment = () => lm({
        "de": 'Verschiebt Punkt mit dem angegebenen Index nach (x, y). Index == 0 => erster Punkt, index == 1 => zweiter Punkt usw.',
        "en": "Moves point with given index to position (x, y). Index == 0 means 'at the beginning', index == number of points means 'at the end'.",
    })

    static PolygonCloseComment = () => lm({
        "de": "Schließt das Polygon, indem es den ersten und letzten Punkt mit einer Strecke verbindet. Diese Methode hat bei gefüllten Polygonen keinen Effekt.",
        "en": "Closes polygon by joining first and last point with a straight line. This method does nothing when polygon is filled.",
    })

    static PolygonOpenComment = () => lm({
        "de": "Öffnet das Polygon, indem es die Strecke zwischen erstem und letztem Punkt entfernt. Diese Methode hat bei gefüllten Polygonen keinen Effekt.",
        "en": "Opens polygon by removing the line between first and last point. This method does nothing when polygon is filled.",
    })

    /**
     * Class ellipse
     */

    static EllipseClassComment = () => lm({
        "de": "Ellipse",
        "en": "ellipse",
    })

    static EllipseEmptyConstructorComment = () => lm({
        "de": "Instanziiert einen neuen Ellipse mit Mittelpunkt (200, 100) und den Radien 100 und 50.",
        "en": "Creates a new ellipse object with center at (200, 100) and radii 100, 50.",
    })

    static EllipseConstructorComment = () => lm({
        "de": "Instanziiert eine neuen Ellipse. (mx, my) ist der Mittelpunkt, rx ihr Radius in x-Richtung, ry ihr Radius in y-Richtung.",
        "en": "Creates a new ellipse object with center at (mx, my) and given radii in rx, ry.",
    })

    static EllipseSetRadiusXComment = () => lm({
        "de": "Setzt den Radius der Ellipse in X-Richtung.",
        "en": "Set radius of ellipse in x-direction.",
    })

    static EllipseSetRadiusYComment = () => lm({
        "de": "Setzt den Radius der Ellipse in Y-Richtung.",
        "en": "Set radius of ellipse in y-direction.",
    })

    static EllipseGetRadiusXComment = () => lm({
        "de": "Gibt den x-Radius der Ellipse zurück.",
        "en": "Gets x-radius.",
    })

    static EllipseGetRadiusYComment = () => lm({
        "de": "Gibt den y-Radius der Ellipse zurück.",
        "en": "Gets y-radius.",
    })

    static EllipseCopyComment = () => lm({
        "de": "Erstellt eine Kopie des ellipse-Objekts und git sie zurück.",
        "en": "Creates a exact copy of this ellipse object and returns it.",
    })

    /**
     * class Turtle
     */
    static TurtleClassComment = () => lm({
        "de": "Turtle-Klasse zum Zeichnen von Streckenzügen oder gefüllten Figuren. Wichtig sind vor allem die Methoden forward(double length) und turn(double angleDeg), die die Turtle nach vorne bewegen bzw. ihre Blickrichtung ändern.",
        "en": "Turtle class to draw straight lines or filled shapes. Most important methods are forward(double length) and turn(angleInDegrees).",
    })

    static TurtleEmptyConstructorComment = () => lm({
        "de": "Instanziiert ein neues Turtle-Objekt ohne Punkte. Die Turtle blickt anfangs nach rechts. Am Ende des Streckenzugs wird eine 'Schildkröte' (kleines Dreieck) gezeichnet.",
        "en": "Creates a new Turtle object without points/lines. Initially the turtle's viewing direction is to the right. A small red triangle shows the turtle's current position. ",
    })

    static TurtleConstructorComment1 = () => lm({
        "de": "Instanziiert ein neues Turtle-Objekt ohne Punkte. (x, y) is die Startposition der Turtle. Die Turtle blickt anfangs nach rechts. Am Ende des Streckenzugs wird eine 'Schildkröte' (kleines Dreieck) gezeichnet.",
        "en": "Creates a new Turtle object without points/lines at position (x, y). Initially the turtle's viewing direction is to the right. A small red triangle shows the turtle's current position. ",
    })

    static TurtleConstructorComment2 = () => lm({
        "de": "Instanziiert ein neues Turtle-Objekt ohne Punkte. (x, y) is die Startposition der Turtle. Die Turtle blickt anfangs nach rechts. Falls showTurtle == true wird am Ende des Streckenzugs eine 'Schildkröte' (kleines Dreieck) gezeichnet.",
        "en": "Creates a new Turtle object without points/lines at position (x, y). Initially the turtle's viewing direction is to the right. If showTurtle == true a small red triangle shows the turtle's current position. ",
    })

    static TurtleCopyComment = () => lm({
        "de": "Erstellt eine Kopie der Turtle.",
        "en": "Creates a copy of this turtle object.",
    })

    static TurtleForwardComment = () => lm({
        "de": "Weist die Turtle an, die angegebene Länge vorwärts zu gehen. Ihr zurückgelegter Weg wird als gerade Strecke mit der aktuellen BorderColor gezeichnet. Mit setBorderColor(null) bewirkst Du, dass ein Stück ihres Weges nicht gezeichnet wird.",
        "en": "Makes the turtle walk forward given length. While walking it draws a line with current BorderColor. Use setBorderColor(null) to get invisible lines.",
    })

    static TurtleBackComment = () => lm({
        "de": "Weist die Turtle an, die angegebene Länge rückwärts zu gehen, ohne ihre Blickrichtung zu ändern. Wirkt wie forward(-length).",
        "en": "Makes the turtle walk backward given length without changing its heading. Same as forward(-length).",
    })

    static TurtleTurnComment = () => lm({
        "de": "Bewirkt, dass sich die Turtle um den angegebenen Winkel (in Grad!) dreht, d.h. ihre Blickrichtung ändert. Ein positiver Winkel bewirkt eine Drehung gegen den Uhrzeigersinn. Diese Methode wirkt sich NICHT auf die bisher gezeichneten Strecken aus. Willst Du alles bisher Gezeichnete inklusive Turtle drehen, so nutze die Methode rotate.",
        "en": "Makes the turtle (NOT the lines drawn by it) turn counterclockwise by given angle in Degrees. If you want to rotate all lines drawn by the turtle, then use method rotate instead.",
    })

    static TurtleLeftComment = () => lm({
        "de": "Dreht die Turtle um den angegebenen Winkel gegen den Uhrzeigersinn. Entspricht turn(angle).",
        "en": "Turns the turtle counterclockwise by the given angle. Equivalent to turn(angle).",
    })

    static TurtleRightComment = () => lm({
        "de": "Dreht die Turtle um den angegebenen Winkel im Uhrzeigersinn. Entspricht turn(-angle).",
        "en": "Turns the turtle clockwise by the given angle. Equivalent to turn(-angle).",
    })

    static TurtlePenUpComment = () => lm({
        "de": "Bewirkt, dass die Turtle beim Gehen ab jetzt nicht mehr zeichnet.",
        "en": "After this method call the turtle will stop drawing when it walks.",
    })

    static TurtlePenDownComment = () => lm({
        "de": "Bewirkt, dass die Turtle beim Gehen ab jetzt wieder zeichnet.",
        "en": "After this method call the turtle will restart drawing when it walks.",
    })

    static TurtleCloseAndFillComment = () => lm({
        "de": "closeAndFill == true bewirkt, dass das von der Turtlezeichnung umschlossene Gebiet gefüllt wird.",
        "en": "If closeAndFill == true then the area surrounded by the turtle's drawing is filled.",
    })

    static TurtleShowTurtleComment = () => lm({
        "de": "showTurtle == true bewirkt, dass am Ort der Turtle ein rotes Dreieck gezeichnet wird.",
        "en": "If showTurtle == true then a small triangle indicates the turtle's position.",
    })

    static TurtleClearComment = () => lm({
        "de": "Löscht alle bis jetzt mit der Turtle gezeichneten Strecken.",
        "en": "Erases all lines drawn previously.",
    })

    static TurtleCollidesWithBorderColorComment = () => lm({
        "de": 'Gibt genau dann true zurück, wenn sich der "Mittelpunkt" des Turtle-Dreiecks auf dem Rand eines anderen graphischen Objekts mit der angegebenen Farbe befindet.',
        "en": "Returns true if and only if current position of turtle is on the border of another shape with given borderColor.",
    })

    static TurtleGetLastSegmentLengthComment = () => lm({
        "de": "Gibt die Länge des letzten gezeichneten Streckenzugs zurück.",
        "en": "Returns length of last drawn line segment.",
    })

    static TurtleGetXComment = () => lm({
        "de": "Gibt die x-Koordinate der aktuellen Turtleposition zurück.",
        "en": "Returns x-coordinate of current turtle position.",
    })

    static TurtleGetYComment = () => lm({
        "de": "Gibt die y-Koordinate der aktuellen Turtleposition zurück.",
        "en": "Returns y-coordinate of current turtle position.",
    })

    static TurtleMoveToComment = () => lm({
        "de": "Bewirkt, dass die Turtle zum Punkt (x, y) geht.",
        "en": "Makes Turtle walk to position (x, y).",
    })

    static TurtleSetPosComment = () => lm({
        "de": "Setzt die Turtle auf die Position (x, y), ohne eine Spur zu zeichnen.",
        "en": "Moves the turtle to position (x, y) without drawing a line.",
    })

    static TurtleDotComment = () => lm({
        "de": "Zeichnet an der aktuellen Position einen mit der Stiftfarbe gefüllten Kreis mit dem angegebenen Durchmesser.",
        "en": "Draws a circle filled with the pen color at the current position using the given diameter.",
    })

    static TurtleStartPathComment = () => lm({
        "de": "Startet an der aktuellen Turtleposition einen Pfad, der später mit fillPath() gefüllt werden kann.",
        "en": "Starts a path at the turtle's current position that can later be filled with fillPath().",
    })

    static TurtleFillPathComment = () => lm({
        "de": "Schließt den mit startPath() begonnenen Pfad und füllt die entstehende Figur mit der Füllfarbe.",
        "en": "Closes the path started with startPath() and fills the resulting shape with the fill color.",
    })

    static TurtleGetTurtleAngleComment = () => lm({
        "de": `Gibt den Blickwinkel der Turtle in Grad zurück.`,
        "en": `Returns turtle's viewing angle in degrees.`,
    })



    /**
     * Interface MouseListener
     */
    static mouseListenerInterfaceComment = () => lm({
        "de": "Interface mit Methoden, die aufgerufen werden, wenn Maus-Ereignisse eintreten. Ein Objekt, das dieses Interface implementiert muss zuvor aber mit world.addMouseListener() registriert werden, wobei world das aktuelle World-Objekt ist.",
        "en": "A MouseListener's methods are called whenever a mouse event occurs. Objects implementing this interface need registering at world by world.addMouseListener().",
    })

    static mouseListenerOnMouseUpComment = () => lm({
        "de": "Wird aufgerufen, wenn eine Maustaste über dem Grafikbereich losgelassen wird.",
        "en": "This method gets called if user releases a mouse button.",
    })

    static mouseListenerOnMouseDownComment = () => lm({
        "de": "Wird aufgerufen, wenn eine Maustaste über dem Grafikbereich gedrückt wird.",
        "en": "This method gets called if user presses a mouse button.",
    })

    static mouseListenerOnMouseMoveComment = () => lm({
        "de": "Wird aufgerufen, wenn der Mauszeiger über dem Grafikbereich bewegt wird. Wenn PointerLock aktiv ist, dann werden der Methode Delta-Koordinatenwerte übergeben, ansonsten die absolute Position innerhalb des Grafikbereichts.",
        "en": "This method gets called if user moves mouse. If pointer lock is active then method receives delta coordinates, otherwise absolute position within graphic view.",
    })

    static mouseListenerOnMouseEnterComment = () => lm({
        "de": "Wird aufgerufen, wenn der Mauszeiger in den Grafikbereich hineinbewegt wird.",
        "en": "This method gets called if mouse cursor enters graphic view.",
    })

    static mouseListenerOnMouseLeaveComment = () => lm({
        "de": "Wird aufgerufen, wenn der Mauszeiger den Grafikbereich verlässt.",
        "en": "This method gets called if mouse cursor leaves graphic view.",
    })

    /**
     * Class Rectangle
     */
    static rectangleClassComment = () => lm({
        "de": "Ein Objekt der Klasse Rectangle zeichnet ein Rechteck in den Grafikbereich.",
        "en": "Objects of class Rectangle draw rectangles."
    })

    static rectangleEmptyConstructorComment = () => lm({
        "de": "Instanziiert ein Rectangle-Objekt mit Standardmaßen. Seine linke obere Ecke liegt bei (0/0). Breite und Höhe betragen jeweils 100. Die Rechteckseiten sind zunächst parallel zu den Koordinatenachsen.",
        "en": "Instantiates a rectangle object with default geometry. It's left top edge is located at (0/0). Width and height are 100 each. Initial orientation is parallel to x- and y-axis."
    })

    static rectangleConstructorComment = () => lm({
        "de": "Instanziiert ein Rectangle-Objekt. Seine linke obere Ecke liegt bei (top/left). Width ist seine Breite, height seine Höhe. Das Rechteck ist zunächst achsenparallel.",
        "en": "Instantiates a rectangle object with given width and height. It's left top edge is located at (top/left). Initial orientation is parallel to x- and y-axis."
    })

    static rectangleSetWidthComment = () => lm({
        "de": "setzt die Breite des Rechtecks.",
        "en": "sets width of rectangle",
    })

    static rectangleSetHeightComment = () => lm({
        "de": "setzt die Höhe des Rechtecks.",
        "en": "sets height of rectangle",
    })

    static rectangleGetWidthComment = () => lm({
        "de": "gibt die Breite des Rechtecks zurück",
        "en": "gets rectangle width",
    })

    static rectangleGetHeightComment = () => lm({
        "de": "gibt die Höhe des Rechtecks zurück",
        "en": "gets rectangle height",
    })

    static rectangleCopyComment = () => lm({
        "de": "Erstellt eine Kopie des Rectangle-Objekts und git sie zurück.",
        "en": "returns a copy of this rectangle object",
    })

    static rectangleMoveToComment = () => lm({
        "de": "Verschiebt das Grafikobjekt so, dass sich seine linke obere Ecke an den angegebenen Koordinaten befindet.",
        "en": "Moves the graphic object so that its top-left edge is at the specified coordinates",
    })

    /**
     * Class RoundedRectangle
     */
    static RoundedRectangleClassComment = () => lm({
        "de": "Ein Objekt der Klasse RoundedRectangle zeichnet ein Rechteck in den Grafikbereich.",
        "en": "Objects of class RoundedRectangle draw RoundedRectangles."
    })

    static RoundedRectangleEmptyConstructorComment = () => lm({
        "de": "Instanziiert ein Rectangle-Objekt mit Standardmaßen. Seine linke obere Ecke liegt bei (0/0). Breite und Höhe betragen jeweils 100. Die Rechteckseiten sind zunächst parallel zu den Koordinatenachsen.",
        "en": "Instantiates a RoundedRectangle object with default geometry. It's left top edge is located at (0/0). Width and height are 100 each. Initial orientation is parallel to x- and y-axis."
    })

    static RoundedRectangleConstructorComment = () => lm({
        "de": "Instanziiert ein Rectangle-Objekt. Seine linke obere Ecke liegt bei (top/left). Width ist seine Breite, height seine Höhe. Das Rechteck ist zunächst achsenparallel.",
        "en": "Instantiates a RoundedRectangle object with given width and height. It's left top edge is located at (top/left). Initial orientation is parallel to x- and y-axis."
    })

    static RoundedRectangleSetWidthComment = () => lm({
        "de": "setzt die Breite des Rechtecks.",
        "en": "sets width of RoundedRectangle",
    })

    static RoundedRectangleSetHeightComment = () => lm({
        "de": "setzt die Höhe des Rechtecks.",
        "en": "sets height of RoundedRectangle",
    })

    static RoundedRectangleGetWidthComment = () => lm({
        "de": "gibt die Breite des Rechtecks zurück",
        "en": "gets RoundedRectangle width",
    })

    static RoundedRectangleGetHeightComment = () => lm({
        "de": "gibt die Höhe des Rechtecks zurück",
        "en": "gets RoundedRectangle height",
    })

    static RoundedRectangleCopyComment = () => lm({
        "de": "Erstellt eine Kopie des RoundedRectangle-Objekts und git sie zurück.",
        "en": "returns a copy of this RoundedRectangle object",
    })

    static RoundedRectangleMoveToComment = () => lm({
        "de": "Verschiebt das Grafikobjekt so, dass sich sein Diagonalenschnittpunkt an den angegebenen Koordinaten befindet.",
        "en": "Moves the graphic object so that its diagonal intersection is at the specified coordinates",
    })

    /**
     * class Triangle
     */
    static TriangleClassComment = () => lm({
        "de": "Dreieck",
        "en": "triangle",
    })

    static TriangleConstructorComment = () => lm({
        "de": "Erstellt ein Dreieck mit den gegebenen drei Eckpunkten.",
        "en": "Creates a triangle from given points.",
    })

    static TriangleSetPointsComment = () => lm({
        "de": "Setzt die Koordinaten der Eckpunkte des Dreiecks.",
        "en": "Set coordinates of triangle-edges.",
    })

    static TriangleConstructorComment1 = () => lm({
        "de": "Erstellt ein Dreieck mit den Eckpunkten (0,0), (100, 0) und (0, 100).",
        "en": "Creates a triangle from given points.",
    })

    static TriangleCopyComment = () => lm({
        "de": "Erstellt eine Kopie des Dreiecks.",
        "en": "Creates a copy of this triangle.",
    })

    /**
     * class Line
     */

    static LineClassComment = () => lm({
        "de": "Die Klasse Line repräsentiert eine Strecke",
        "en": "Line",
    })

    static LineEmptyConstructorComment = () => lm({
        "de": "Erstellt eine gerade Strecke vom Punkt (0, 0) zum Punkt (100, 100).",
        "en": "Creates a straight line from (0, 0) to (100, 100).",
    })

    static LineConstructorComment1 = () => lm({
        "de": "Erstellt eine gerade Strecke von (x1, y1) nach (x2, y2).",
        "en": "Creates a straight line from (x1, y1) to (x2, y2).",
    })

    static LineSetPointsComment = () => lm({
        "de": `Ändert Start- und Endpunkt der Linie.`,
        "en": `Sets start- and endpoint of this line.`,
    })

    static LineCopyComment = () => lm({
        "de": "Erstellt eine Kopie der Linie.",
        "en": "Creates a copy of this line.",
    })

    /**
     * class Bitmap
     */
    static BitmapClassComment = () => lm({
        "de": "Rechteckige Bitmap in der Grafikausgabe",
        "en": "Rectangular Bitmap",
    })

    static BitmapConstructorComment = () => lm({
        "de": "Instanziiert eine neue Bitmap. pointsX bzw. pointsY bezeichnet Anzahl der Bildpunkte in x bzw. y-Richtung, (left, top) sind die Koordinaten der linken oberen Ecke.",
        "en": "Creates a new Bitmap. pointsX and pointsY are it's resolution, (left, top) is it's top-left corner.",
    })

    static BitmapCopyComment = () => lm({
        "de": "Erzeugt eine Kopie dieser Bitmap.",
        "en": "Creates a copy of this bitmap.",
    })

    static BitmapCoordinatesOutOfBoundsException = (x: number, y: number, maxX: number, maxY: number) => lm({
        "de": `Die Koordinaten x: ${x}, y: ${y} liegen außerhalb der Bitmap mit der Auflösung ${maxX}, ${maxY}.`,
        "en": `Coordinates x: ${x}, y: ${y} are out of bounds ${maxX}, ${maxY}.`,

    })

    static BitmapSetColorComment = () => lm({
        "de": "Setzt die Farbe des angegebenen Bildpunkts auf der Bitmap.",
        "en": "Sets color of given point on Bitmap.",
    })

    static BitmapGetResolutionXComment = () => lm({
        "de": "Gibt die Auflösung ( = Anzahl an Punkten) der Bitmap in X-Richtung zurück.",
        "en": "Returns resolution ( = number of pixels) in x-direction.",
    })

    static BitmapGetResolutionYComment = () => lm({
        "de": "Gibt die Auflösung ( = Anzahl an Punkten) der Bitmap in y-Richtung zurück.",
        "en": "Returns resolution ( = number of pixels) in y-direction.",
    })

    static BitmapGetPixelAlphaComment = () => lm({
        "de": "Gibt die Transparenz des Pixels an der angegebenen Position innerhalb der Bitmap zurück.",
        "en": "Returns alpha value of pixel at given position inside bitmap.",
    })

    static BitmapGetColorComment = () => lm({
        "de": "Gibt die Farbe des angegebenen Punktes als Color-Objekt zurück.",
        "en": "Returns color of given point as Color-object.",
    })

    static BitmapIsColorComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn die Farbe am angegebenen Punkt (x,y) mit der übergebenen Farbe übereinstimmt.",
        "en": "Returns true if and only if color at point (x, y) matches given color.",
    })

    static BitmapWorldCoordinatesToBitmapCoordinatesComment = () => lm({
        "de": "Wandelt die Weltkoordinaten (x,y) in Koordinaten innerhalb der Bitmap um.",
        "en": "Converts world coordinates to coordinates inside this bitmap.",
    })



    static BitmapFillAllComment = () => lm({
        "de": "Füllt die ganze Bitmap mit der angegebenen Farbe.",
        "en": "Fills whole Bitmap with given color.",
    })

    static BitmapDownloadAsPngFileComment = () => lm({
        "de": "Lädt die Bitmap als PNG-Datei mit dem angegebenen Dateinamen herunter.",
        "en": "Downloads the bitmap as a PNG file with the given filename.",
    })

    /**
     * enum Direction
     */

    static DirectionEnumComment = () => lm({
        "de": "Richtung (top, right, bottom, left)",
        "en": "Direction (top, right, bottom, left)",
    })

    /**
     * class Sprite
     */

    static spriteGetPixelColorOutOfBoundsError = (x: number, y: number, width: number, height: number) => lm({
        "de": "Die Koordinaten (" + x + ", " + y + ") liegen außerhalb des Sprites mit der Breite " + width + " und der Höhe " + height,
        "en": "Coordinates (" + x + ", " + y + ") are out of bounds of sprite with width " + width + " and height " + height,
    })

    static spriteClassComment = () => lm({
        "de": "Ein Sprite ist eine kleine Pixelgrafik, die verschoben, gedreht und skaliert werden kann. Zudem besitzt es Methoden zum Erkennen von Kollisionen mit anderen grafischen Objekten.",
        "en": "A sprite is a small image which may be moved, rotated or scaled. It is able to detect collisions with other graphic objects.",
    })

    static spriteConstructorComment1 = () => lm({
        "de": "Instanziiert ein neues Sprite und stellt es an der Position (x, y) dar (== Diagonalenschnittpunkt der Boundingbox). SpriteLibrary ist ein Aufzählungstyp (enum). Gib einfach SpriteLibraryEntry gefolgt von einem Punkt ein, dann erhältst Du ein Auswahl von Bildern. Einen Überblick über die Bilder bekommst Du auch über den Menüpunkt Hilfe->Sprite-Bilderübersicht.",
        "en": "Instantiate a new sprite object and move it to position (x,y) (== diagonal intersection of bounding box). SpriteLibrary is a enum. Just enter SpriteLibraryEntry followed by a dot to get a list of library identifiers. To view all sprite libraries got to Help->Sprite Libraries.",
    })

    static spriteConstructorComment2 = () => lm({
        "de": "Zeichnet das graphische Objekt (shape) in eine Bitmap und macht daraus ein Sprite. Dieses wird an der Position (0, 0) dargestellt.",
        "en": "Renders given Shape object into a bitmap and creates a Sprite object from it. This Sprite object is shown at position (0, 0).",
    })

    static spriteErrorImageNotFound = (spriteLibrary: string, imageIndex: number) => lm({
        "de": "Das Spritesheet " + spriteLibrary + " hat kein Bild mit Index " + imageIndex,
        "en": "Spritesheet " + spriteLibrary + " has no image with index " + imageIndex,
    })

    static tileClassComment = () => lm({
        "de": "Eine Kachel in einem Sprite, das mithilfe der Methode makeTiling zu einer Kachelfläche gemacht wurde.",
        "en": "A tile inside a sprite which had been converted to a tiled sprite with method makeTiling.",
    })

    static tileMoveComment = () => lm({
        "de": "Verschiebt das Grafikobjekt um dx Pixel nach rechts und um dy Pixel nach unten.",
        "en": "Moves tile by dx pixels right and dy pixels down.",
    })

    static tileScaleComment = () => lm({
        "de": "Streckt das Grafikobjekt um den angegebenen Faktor. Das Zentrum der Streckung ist der 'Mittelpunkt' des Objekts.",
        "en": "Scales tile by given factor. Scale origin is the diagonal intersection of this tile.",
    })

    static tileMirrorXComment = () => lm({
        "de": "Spiegelt das Objekt in X-Richtung.",
        "en": "Mirrors tile in x-direction.",
    })

    static tileMirrorYComment = () => lm({
        "de": "Spiegelt das Objekt in Y-Richtung.",
        "en": "Mirrors tile in y-direction.",
    })

    static spriteSpritesheetNotLoadedError = () => lm({
        "de": "Die Bilder der SpriteLibrary konnten nicht geladen werden. Bitte lade die Seite neu.",
        "en": "The images of the SpriteLibrary couldn't be loaded. Please reload the page.",
    })

    static spriteShapeIsNullError = () => lm({
        "de": "Die übergebene Figur hat den Wert null.",
        "en": "Given shape is null.",
    })

    static spriteSetImageComment = () => lm({
        "de": "Ändert das Bild des Sprites. SpriteLibraryEntry ist ein Aufzählungstyp (enum). Gib einfach SpriteLibraryEntry gefolgt von einem Punkt ein, dann erhältst Du ein Auswahl von Bildern. Einen Überblick über die Bilder bekommst Du auch über den Menüpunkt Hilfe->Sprite-Bilderübersicht.",
        "en": "sets the image of this sprite. SpriteLibrary is a enum. Just enter SpriteLibraryEntry followed by a dot to get a list of library identifiers. To view all sprite libraries got to Help->Sprite Libraries.",
    })

    static spriteSetImageIndexComment = () => lm({
        "de": "Ändert den Bildindex des Sprites, so dass ein anderes Bild der SpriteLibrary dargestellt wird.",
        "en": "Changes image index of sprite. This makes the sprite show the corresponding image of current SpriteLibrary.",
    })

    static spritePlayAnimationComment = () => lm({
        "de": "Spielt eine Animation ab.",
        "en": "plays an animation",
    })

    static spriteStopAnimationComment = () => lm({
        "de": "Stoppt die gerade laufende Animation",
        "en": "stops currently playing animation",
    })

    static spritePauseAnimationComment = () => lm({
        "de": "Pausiert die gerade laufende Animation",
        "en": "pauses currently playing animation",
    })

    static spriteResumeAnimationComment = () => lm({
        "de": "Fährt mit einer pausierten Animation wieder fort.",
        "en": "resumes currently paused animation",
    })

    static spriteSetAsBackgroundImageComment = () => lm({
        "de": "Streckt und verschiebt das Sprite so, dass es die gesamte Zeichenfläche überdeckt.",
        "en": "Scale and move sprite to cover whole canvas.",
    })

    static spriteSetAlphaComment = () => lm({
        "de": "Setzt die Durchsichtigkeit. 0.0 bedeutet vollkommen durchsichtig, 1.0 bedeutet vollkommen undurchsichtig.",
        "en": "Sets alpha value of sprite. Alpha value of 0.0 makes sprite completely transparent, value of 1.0 makes it complete opaque.",
    })

    static spriteCopyComment = () => lm({
        "de": "Erstellt eine Kopie des Sprite-Objekts und git sie zurück.",
        "en": "Creates a copy of this Sprite object and returns it.",
    })

    static spriteGetWidthComment = () => lm({
        "de": "Gibt die Breite des Sprites in Pixeln zurück.",
        "en": "Returns width of sprite in pixels.",
    })

    static spriteGetHeightComment = () => lm({
        "de": "Gibt die Höhe des Sprites in Pixeln zurück.",
        "en": "Returns height of sprite in pixels.",
    })

    static spriteGetImageIndexComment = () => lm({
        "de": "Gibt den Index des Bildes innerhalb der Sprite-Library zurück.",
        "en": "Returns index of currently displayed image within sprite library.",
    })

    static spriteMakeTilingComment1 = () => lm({
        "de": "Fügt das identische Bild nach rechts und unten kachelartig ('tile'!) so oft hinzu, bis die angegebene Breite erreicht ist. \nTIPP: Mit der Methode getTileImage() erhält man ein Tile-Objekt, dessen Methoden move, scale, mirrorX und mirrorY sich gleichzeitig auf jede einzelne Kachel auswirken.",
        "en": "Adds the identical image (-> 'tiles') at right and bottom of image until given width and height is reached. \nHINT: Use method getTileImage() to obtain a tile object which can move, scale and mirror all the tiles at once.",
    })

    static spriteMakeTilingComment2 = () => lm({
        "de": "Fügt das identische Bild nach rechts und unten kachelartig ('tile'!) so oft hinzu, bis die angegebene Breite erreicht ist. GapX und GapY sind die Abstände, die zwischen den einzelnen Kacheln eingehalten werden. \nTIPP: Mit der Methode getTileImage() erhält man ein Tile-Objekt, dessen Methoden move, scale, mirrorX und mirrorY sich gleichzeitig auf jede einzelne Kachel auswirken.",
        "en": "Adds the identical image (-> 'tiles') at right and bottom of image until given width and height is reached. GapX and GapY are distances between the tiles. \nHINT: Use method getTileImage() to obtain a tile object which can move, scale and mirror all the tiles at once.",
    })

    static spriteGetTileImageComment = () => lm({
        "de": "Nachdem das Sprite mittels der Methode 'makeTiling' zum TileSprite gemacht wurde, kann wirken die Methoden move, scale und rotate immer auf den ganzen gekachelten Bereich. Will man das verfielfachte Bild ändern, so bekommt man über diese Methode das Sprite-Objekt, das diesem Bild entspricht. Ruft man für dieses Objekt die Methoden move, rotate oder scale auf, so wirken sie auf jede der einzelnen Kacheln.",
        "en": "After sprite is converted to tilesprite via method 'makeTiling' you can modify the tiles with the TileImage object returned by this method.",
    })

    static spriteSpriteIsNoTiledSpriteError = () => lm({
        "de": "Das Sprite hat kein TileImage. Sie müssen es zuerst mit der Methode makeTiling in ein Kachel-Sprite umwandeln.",
        "en": "This sprite has no tileImage as it had not been converted to a TileSprite via method 'makeTiling'.",
    })

    static spriteGetPixelColorComment = () => lm({
        "de": "Gibt die Farbe des Pixels an der angegebenen Position innerhalb des Sprites zurück.",
        "en": "Returns color of pixel at given position inside sprite.",
    })

    static spriteGetPixelAlphaComment = () => lm({
        "de": "Gibt die Transparenz des Pixels an der angegebenen Position innerhalb des Sprites zurück.",
        "en": "Returns alpha value of pixel at given position inside sprite.",
    })

    /**
     * Enum ScaleMode
     */
    static scaleModeEnumComment = () => lm({
        "de": "Art der Interpolation der Pixelfarben beim Skalieren von Sprites",
        "en": "interpolation type used for scaling Sprites",
    })

    /**
     * Enum RepeatType
     */
    static repeatTypeEnumComment = () => lm({
        "de": "Gibt an, auf welche Art eine Sprite-Animation wiederholt werden soll. Wichtig: RepeatType.once zerstört das Sprite-Objekt nach Ausführung der Animation!",
        "en": "Enumerates how a sprite animation may be repeated. RepeatType.once destroys Sprite after animation.",
    })

    /**
     * Enum SpriteLibrary
     */
    static spriteLibraryComment = () => lm({
        "de": "Aufzählung der Sprite-Grafikbibliotheken",
        "en": "enum of sprite libraries",
    })

    /**
     * Collection
     */
    static collectionToArrayComment = () => lm({
        "de": "Wandelt die Collection in ein Array um und gibt dieses zurück.",
        "en": "Returns an array containing all of the elements in this list in proper sequence (from first to last element).",
    })

    static collectionToArrayComment2 = () => lm({
        "de": "Wandelt die Collection in ein Array um und gibt dieses zurück. Als Parameter muss ein Muster-Array übergeben werden, das den Typ des zurückgegebenen Arrays bestimmt.",
        "en": "Returns an array containing all of the elements in this list in proper sequence (from first to last element); the runtime type of the returned array is that of the specified array.",
    })

    static collectionParallelStreamComment = () => lm({
        "de": "Gibt einen parallelen Stream zurück, der diese Collection als Quelle hat. Abweichung von Java: er wird sequentiell ausgeführt.",
        "en": "Returns a parallel stream with this collection as source. Deviation from java: it is executed sequentially.",
    })

    static collectionStreamComment = () => lm({
        "de": "Gibt einen Stream zurück, der diese Collection als Quelle hat.",
        "en": "Returns a stream with this collection as source.",
    })

    static collectionAddElementComment = () => lm({
        "de": "Fügt das übergebene Element ans Ende der Liste an.",
        "en": "Appends the specified element to the end of this list.",
    })

    static collectionAddAllComment = () => lm({
        "de": "Fügt alle Elemente der übergebenen Collection ans Ende der Liste an.",
        "en": "Appends all of the elements in the specified collection to the end of this list, in the order that they are returned by the specified collection's Iterator.",
    })

    static collectionClearComment = () => lm({
        "de": "Entleert die Liste. Die Liste ist nach Aufruf dieser Methode leer. Die Elemente der Liste werden dadurch nicht beeinträchtigt.",
        "en": "Removes all of the elements from this list. The list will be empty after this call returns.",
    })

    static collectionContainsComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn die Liste das angegebene Element enthält.",
        "en": "Returns true if this list contains the specified element.",
    })

    static collectionContainsAllComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn die Liste alle Elemente der übergebenen Collection enthält.",
        "en": "Returns true if this collection contains all of the elements in the specified collection.",
    })

    static collectionIsEmptyComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn die Liste leer ist, d.h. keine Elemente enthält.",
        "en": "Returns true if this list contains no elements.",
    })

    static collectionRemoveObjectComment = () => lm({
        "de": "Falls die Liste das übergebene Element enthält, entnimmt diese Methode der Liste das erste solche Element. Die Methode gibt genau dann true zurück, wenn die Liste das Element enthalten hat.",
        "en": "Removes the first occurrence of the specified element from this list, if it is present. Returns true if element is found.",
    })

    static collectionRemoveAllComment = () => lm({
        "de": "Entnimmt der Liste alle Vorkommen aller Elemente der übergebenen Collection.",
        "en": "Removes from this list all of its elements that are contained in the specified collection.",
    })

    static collectionSizeComment = () => lm({
        "de": "Gibt die Anzahl der in der Liste enthaltenen Elemente zurück. Ist ein Element mehrfach enthalten, so wird es dabei mehrfach gezählt.",
        "en": "Returns the number of elements in this list.",
    })

    static collectionAddAllNullPointerException = () => lm({
        "de": "addAll wurde mit null als Argument aufgerufen.",
        "en": "addAll had been called with null as argument.",
    })

    static arrayListConstructorNullPointerException = () => lm({
        "de": "Der Konstruktor wurde mit null als Argument aufgerufen.",
        "en": "The constructor had been called with null as argument.",
    })

    static collectionContainsAllNullPointerException = () => lm({
        "de": "containsAll wurde mit null als Argument aufgerufen.",
        "en": "containsAll had been called with null as argument.",
    })

    static collectionRemoveAllNullPointerException = () => lm({
        "de": "removeAll wurde mit null als Argument aufgerufen.",
        "en": "removeAll had been called with null as argument.",
    })

    /**
     * List
     */
    static listAddElementComment = () => lm({
        "de": "Fügt das angegebene Element an der angegebenen Position in die Liste ein. Alle nachfolgende Elemente werden um eine Position nach hinten verschoben.",
        "en": "Inserts the specified element at the specified position in this list. Shifts the element currently at that position (if any) and any subsequent elements to the right (adds one to their indices).",
    })

    static listAddAllElementsComment = () => lm({
        "de": "Fügt alle Elemente der übergebenen Collection an der angegebenen Position in die Liste ein. Alle nachfolgende Elemente werden entsprechend nach hinten verschoben.",
        "en": "Inserts all of the elements in the specified collection into this list, starting at the specified position. Shifts the element currently at that position (if any) and any subsequent elements to the right (increases their indices). The new elements will appear in the list in the order that they are returned by the specified collection's iterator.",
    })

    static listGetComment = () => lm({
        "de": "Gibt das Element an der angegebenen Position zurück.\n Das erste Element der Liste hat Position 0.",
        "en": "Returns the element at the specified position in this list. First element in list has position 0.",
    })

    static listIndexOfComment = () => lm({
        "de": "Gibt den Index des angegebenen Elements in der Liste zurück. Falls das Element nicht in der Liste enthalten ist, wird -1 zurückgegeben.\nTipp: Das erste Element der Liste hat Index 0.",
        "en": "Returns the index of the first occurrence of the specified element in this list, or -1 if this list does not contain the element.\nHint: First element in List has index 0.",
    })

    static listRemoveComment = () => lm({
        "de": "Entfernt das Element mit dem angegebenen Index aus der Liste.\nTipp: Das erste Element der Liste hat Index 0.",
        "en": "Removes the element at the specified position in this list.\nHint: First element in list has index 0.",
    })

    static listSetComment = () => lm({
        "de": "Setzt das übergebene Element an der angegebenen Position in die Liste anstatt des bisher dort vorhandenen.",
        "en": "Replaces the element at the specified position in this list with the specified element.",
    })

    static listSortComment = () => lm({
        "de": "Sortiert die Liste anhand des übergebenen Comparator-Objekts.",
        "en": "Sorts this list according to the order induced by the specified Comparator.",
    })

    /**
     * ArrayList
     */

    static arrayListClassComment = () => lm({
        "de": "Die Klasse ArrayList ist eine Liste, deren Elemente in einem Array gespeichert sind. Wird das Array zu klein, kopiert die ArrayList es automatisch in ein größeres Array.",
        "en": "An ArrayList is a List backed by an array. If the array gets too small it's automatically copied into a larger one.",
    })

    static arrayListConstructorComment = () => lm({
        "de": "Instanziiert (d.h. erzeugt) eine neue, leere Liste.",
        "en": "Constructs an empty list.",
    })

    static arrayListConstructorComment1 = () => lm({
        "de": "Instanziiert (d.h. erzeugt) eine neue Liste und fügt alle Elemente der übergebenen Collection hinzu.",
        "en": "Constructs a new list and adds all elements from the specified collection.",
    })

    static arrayListIteratorComment = () => lm({
        "de": "Gibt ein Iterator-Objekt zurück, mit dem über alle Elemente der Liste in der gespeicherten Reihenfolge iteriert werden kann.",
        "en": "Returns an iterator over the elements in this list in proper sequence.",
    })

    static arrayListCloneComment = () => lm({
        "de": "Erstellt eine flache Kopie der ArrayList.",
        "en": "Creates a shallow copy of the ArrayList.",
    })

    static arrayListForeachComment = () => lm({
        "de": "Führt die angegebene Methode (Aktion) für jedes Element der ArrayList aus.\nTipp: Die Aktion kann in Lambda-Schreibweise angegeben werden, z.B. foreach((element) -> {...})",
        "en": "Performs the given action for each element of the Iterable until all elements have been processed or the action throws an exception. Unless otherwise specified by the implementing class, actions are performed in the order of iteration (if an iteration order is specified).",
    })

    /**
     * Vector
     */
    static vectorConstructorComment = () => lm({
        "de": "Instanziiert (d.h. erzeugt) eine neue, leere Liste.",
        "en": "Constructs an empty list.",
    })

    static vectorFirstElementComment = () => lm({
        "de": "Gibt das erste Element der Liste zurück.",
        "en": "Returns the first element of this list.",
    })

    static vectorLastElementComment = () => lm({
        "de": "Gibt das letzte Element der Liste zurück.",
        "en": "Returns the last element of this list.",
    })

    static vectorRemoveElementAtComment = () => lm({
        "de": "Entfernt das Element an der angegebenen Position aus der Liste. index == 0 bedeutet das erste Element der Liste.",
        "en": "Removes the element at the specified position in this list. index == 0 means first element of the list.",
    })

    static vectorIteratorComment = () => lm({
        "de": "Gibt ein Iterator-Objekt zurück, mit dem über alle Elemente der Liste in der gespeicherten Reihenfolge iteriert werden kann.",
        "en": "Returns an iterator over the elements in this list in proper sequence.",
    })

    static vectorForeachComment = () => lm({
        "de": "Führt die angegebene Methode (Aktion) für jedes Element der ArrayList aus.\nTipp: Die Aktion kann in Lambda-Schreibweise angegeben werden, z.B. foreach((element) -> {...})",
        "en": "Performs the given action for each element of the Iterable until all elements have been processed or the action throws an exception. Unless otherwise specified by the implementing class, actions are performed in the order of iteration (if an iteration order is specified).",
    })

    static indexOutOfBoundsException = (index: number, maxIndex: number) => lm({
        "de": `Der Index ${index} liegt außerhalb des zulässigen Bereichs (0 bis ${maxIndex})`,
        "en": `Index ${index} is out of bounds (from 0 up to ${maxIndex})`,
    })


    /**
     * Comparable
     */
    static comparableInterfaceComment = () => lm({
        "en": "This interface imposes a total ordering on the objects of each class that implements it. This ordering is referred to as the class's natural ordering, and the class's compareTo method is referred to as its natural comparison method.\nLists (and arrays) of objects that implement this interface can be sorted automatically by Collections.sort (and Arrays.sort). Objects that implement this interface can be used as keys in a sorted map or as elements in a sorted set, without the need to specify a comparator.",
        "de": "Klassen, die dieses Interface implementieren, haben eine Methode compareTo, mit der sich zwei Objekte der Klasse vergleichen lassen.",
    })

    static comparableCompareToComment = () => lm({
        "de": "Vergleicht das Objekt mit dem übergebenen Objekt. Liefert eine negative Zahl zurück, wenn das Objekt 'kleiner' ist als das übergebene, eine positive, falls es größer ist und 0, wenn beide Objekte gleich sind.",
        "en": "Compares this object with the specified object for order. Returns a negative value if this object is 'smaller' than the specified object, a positive value if it is 'larger' and 0 if they are equal.",
    })

    /**
     * Comparator
     */
    static comparatorInterfaceComment = () => lm({
        "de": "A Comparator<T> is a object that can compare objects of class T.",
        "en": "A comparison function, which imposes a total ordering on some collection of objects.",
    })

    static compataratorCompareComment = () => lm({
        "de": "Vergleicht die zwei angegebenen Objekte. Gibt eine negative Zahl zurück, falls das erste 'kleiner' ist als das zweite, eine positive Zahl, falls es 'größer' ist und 0 falls die beiden Objekte 'gleich' sind.",
        "en": "Compares its two arguments for order. Returns a negative value if the first object is 'smaller' than the second, a positive value if it is 'larger' than the second one and 0 if they are 'equal'.",
    })

    /**
     * Iterable
     */
    static iterableInterfaceComment = () => lm({
        "de": "Objekte von Klassen, die dieses Interface implementieren, können in einer vereinfachten for-loop (for(object o: list){...}) verwendet werden.",
        "en": "Implementing this interface allows an object to be the target of the 'for-each loop' statement. See For-each Loop",
    })

    static iterableIteratorComment = () => lm({
        "de": "Gibt ein Iterator-Objekt für dieses Iterable-Objekt zurück.",
        "en": "Returns an iterator over elements of type T.",
    })

    static iterableForEachComment = () => lm({
        "de": "Führt die angegebene Aktion für jedes Element dieses Iterable-Objekts aus.",
        "en": "Performs the given action for each element of the Iterable until all elements have been processed.",
    })

    /**
     * Iterator
     */

    static iteratorInterfaceComment = () => lm({
        "de": "Ein Iterator ist ein Objekt, das die Elemente einer Liste der Reihe nach einzeln liefern kann.",
        "en": "An Iterator can return all objects of a list one at a time.",
    })

    static iteratorHasNextComment = () => lm({
        "de": "Liefert true zurück falls es noch weitere Elemente gibt, die mit der Methode next() abgerufen werden können.",
        "en": "Returns true if the iteration has more elements.",
    })

    static iteratorNextComment = () => lm({
        "de": "Liefert das nächste Element.",
        "en": "Returns the next element of the iteration.",
    })

    /**
     * Math
     */
    static mathPIComment = () => lm({
        "de": "Die Zahl Pi (3.14159...) in double-Genauigkeit (ca. 15 Nachkommastellen)",
        "en": "Number Pi (3.14159...) in double precision (around 15 digits)",
    })

    static mathEComment = () => lm({
        "de": "Die Zahl e (2.718281828459045...) in double-Genauigkeit (ca. 15 Nachkommastellen)",
        "en": "Number e (2.718281828459045...) in double precision (around 15 digits)",
    })

    static mathAbsComment = () => lm({
        "de": "Betrag der übergebenen Zahl",
        "en": "Absolute value of given number",
    })

    static mathSinComment = () => lm({
        "de": "Sinus des übergebenen Winkels (im Bogenmaß)",
        "en": "Sine of given angle (in radians)",
    })

    static mathCosinComment = () => lm({
        "de": "Cosinus des übergebenen Winkels (im Bogenmaß)",
        "en": "Cosine of given angle (in radians)",
    })

    static mathTanComment = () => lm({
        "de": "Tangens des übergebenen Winkels (im Bogenmaß)",
        "en": "Tangens of given angle (in radians)",
    })

    static mathArcsinComment = () => lm({
        "de": "Arcussinus der übergebenen Zahl",
        "en": "Arc sine of given number",
    })

    static mathArccosComment = () => lm({
        "de": "Arcuscosinus der übergebenen Zahl",
        "en": "Arc cosinus of given number",
    })

    static mathArctanComment = () => lm({
        "de": "Arcustangens der übergebenen Zahl",
        "en": "Arc tan of given number",
    })

    static mathAtan2Comment = () => lm({
        "de": "Gibt den Winkel (im Bogenmaß) von der positiven x-Achse aus zum Vektor (x/y) zurück.",
        "en": "Returns angle (in radians) from positive x-axis to vector (x/y).",
    })

    static mathRoundComment = () => lm({
        "de": "Rundet die übergebene Zahl auf eine ganze Zahl. Ab '...,5' wird aufgerundet.",
        "en": "Rounds given number.",
    })

    static mathFloorComment = () => lm({
        "de": "Rundet die übergebene Zahl auf eine ganze Zahl ab, d.h. aus 45.9 wird beispielsweise 45.",
        "en": "Rounds given number down.",
    })

    static mathCeilComment = () => lm({
        "de": "Rundet die übergebene Zahl auf eine ganze Zahl auf, d.h. aus 45.1 wird beispielsweise 46.",
        "en": "Rounds given number up.",
    })

    static mathSignComment = () => lm({
        "de": "Vorzeichen einer Zahl, d.h. -1 falls die Zahl negativ ist, +1 falls die Zahl positiv ist und 0, falls die Zahl 0 ist.",
        "en": "Sign of the given number: -1 if number is less then 0, +1 if number is > 0 and 0 if number is 0.",
    })

    static mathSqrtComment = () => lm({
        "de": "Quadratwurzel der Zahl",
        "en": "Square root of given number",
    })

    static mathRandomComment = () => lm({
        "de": "Zufallszahl aus dem Bereich [0; 1[",
        "en": "Random number out of [0; 1[",
    })

    static mathPowComment = () => lm({
        "de": "Potenz 'Basis hoch Exponent'",
        "en": "base to the power of exponent",
    })

    static mathToDegreesComment = () => lm({
        "de": "Wandelt den übergebenen Winkel vom Bogenmaß ins Gradmaß um, d.h. berechnet angle/pi * 180.",
        "en": "Transforms given angle from radians to degrees.",
    })

    static mathToRadiansComment = () => lm({
        "de": "Wandelt den übergebenen Winkel vom Gradmaß ins Bogenmaß um, d.h. berechnet angle/180 * pi.",
        "en": "Transforms given angle from degrees to radians.",
    })

    static mathExpComment = () => lm({
        "de": "Berechnet 'e hoch zahl'",
        "en": "Calculates 'e to the power of given number'",
    })

    static mathLogComment = () => lm({
        "de": "Berechnet den natürlichen Logarithmus der Zahl",
        "en": "Returns the natural logarithm (base e) of a double value.",
    })

    static mathLog10Comment = () => lm({
        "de": "Berechnet den Logarithmus der Zahl zur Basis 10.",
        "en": "Returns the base 10 logarithm of a double value.",
    })

    static mathMaxComment = () => lm({
        "de": "Gibt die größere der beiden Zahlen zurück.",
        "en": "Returns the greater of two values.",
    })

    static mathMinComment = () => lm({
        "de": "Gibt die kleinere der beiden Zahlen zurück.",
        "en": "Returns the smaller of two values.",
    })


    /**
     * Random
     */
    static RandomClassComment = () => lm({
        "de": "Die Klasse Random stellt Methoden zur Erzeugung von Zufallszahlen zur Verfügung.",
        "en": "Class Random provides methods to generate random numbers.",
    })

    static randomRandIntComment = () => lm({
        "de": "Gibt eine ganze Zufallszahl aus dem Bereich {from, from + 1, ... , to} zurück.",
        "en": "Returns a natural random value out of {from, from + 1, ... , to}.",
    })

    static randomRandDoubleComment = () => lm({
        "de": "Gibt eine ganze Zufallszahl aus dem Bereich [from, to[ zurück.",
        "en": "Returns a natural random value out of [from, to[.",
    })

    static randomNextIntComment = () => lm({
        "de": "Gibt eine ganzzahlige Zufallszahl aus der Menge {0, 1, ..., bound - 1} zurück.",
        "en": "Returns a natural number out of {0, 1, ..., bound - 1}.",
    })

    /**
     * DecimalFormat
     */
    static DecimalFormatClassComment = () => lm({
        "de": "Die Klasse DecimalFormat wird zum Formatieren von Zahlen genutzt.",
        "en": "Class DecimalFormat provides methods to format numbers.",
    })

    static decimalFormatConstructorComment = () => lm({
        "de": "Erzeugt ein neues DecimalFormat-Object. Zur Bedeutung von format siehe https://docs.oracle.com/javase/8/docs/api/java/text/DecimalFormat.html",
        "en": "Creates a new DecimalFormat object. For possible values for format see https://docs.oracle.com/javase/8/docs/api/java/text/DecimalFormat.html",
    })

    static decimalFormatFormatComment = () => lm({
        "de": "Die Methode Format gibt die Zahl formatiert als String zurück.",
        "en": "Formats a number to produce a string.",
    })

    /**
     * Pattern, Matcher
     */
    static PatternClassComment = () => lm({
        "de": "Ein kompilierter regulärer Ausdruck. Mit matcher(text) erhält man ein Matcher-Objekt, das den Text mit dem Ausdruck vergleicht.",
        "en": "A compiled regular expression. Use matcher(text) to get a Matcher object which matches the text against the expression.",
    })
    static PatternFlagComment = () => lm({
        "de": "Flag für Pattern.compile(regex, flags). Mehrere Flags können mit | kombiniert werden.",
        "en": "Flag for Pattern.compile(regex, flags). Several flags can be combined with |.",
    })
    static PatternCompileComment = () => lm({
        "de": "Kompiliert den regulären Ausdruck. Ist er fehlerhaft, wird eine PatternSyntaxException geworfen.",
        "en": "Compiles the regular expression. Throws a PatternSyntaxException if it is invalid.",
    })
    static PatternStaticMatchesComment = () => lm({
        "de": "Gibt true zurück, wenn der gesamte Text zum regulären Ausdruck passt.",
        "en": "Returns true if the whole input matches the regular expression.",
    })
    static PatternQuoteComment = () => lm({
        "de": "Gibt einen Ausdruck zurück, der genau den übergebenen Text findet (Sonderzeichen verlieren ihre Bedeutung).",
        "en": "Returns a regular expression which matches exactly the given text (special characters lose their meaning).",
    })
    static PatternMatcherComment = () => lm({
        "de": "Erzeugt einen Matcher, der den Text mit diesem Muster vergleicht.",
        "en": "Creates a matcher which matches the input against this pattern.",
    })
    static PatternPatternComment = () => lm({
        "de": "Gibt den regulären Ausdruck zurück, aus dem dieses Muster kompiliert wurde.",
        "en": "Returns the regular expression this pattern was compiled from.",
    })
    static PatternFlagsComment = () => lm({
        "de": "Gibt die Flags dieses Musters zurück.",
        "en": "Returns this pattern's flags.",
    })
    static PatternSplitComment = () => lm({
        "de": "Zerlegt den Text an den Stellen, an denen das Muster passt.",
        "en": "Splits the input around matches of this pattern.",
    })
    static PatternSplitLimitComment = () => lm({
        "de": "Zerlegt den Text an den Stellen, an denen das Muster passt. limit > 0: höchstens limit Teile; limit < 0: leere Teile am Ende bleiben erhalten.",
        "en": "Splits the input around matches of this pattern. limit > 0: at most limit parts; limit < 0: trailing empty parts are kept.",
    })
    static PatternSyntaxExceptionClassComment = () => lm({
        "de": "Wird geworfen, wenn ein regulärer Ausdruck fehlerhaft ist.",
        "en": "Thrown to indicate a syntax error in a regular expression.",
    })
    static MatcherClassComment = () => lm({
        "de": "Vergleicht einen Text mit einem Pattern: matches() prüft den ganzen Text, find() sucht die nächste passende Stelle, lookingAt() prüft den Textanfang.",
        "en": "Matches an input against a Pattern: matches() tests the whole input, find() searches the next matching part, lookingAt() tests the beginning.",
    })
    static MatcherMatchesComment = () => lm({
        "de": "Gibt true zurück, wenn der gesamte Text zum Muster passt.",
        "en": "Returns true if the whole input matches the pattern.",
    })
    static MatcherLookingAtComment = () => lm({
        "de": "Gibt true zurück, wenn der Anfang des Textes zum Muster passt.",
        "en": "Returns true if the beginning of the input matches the pattern.",
    })
    static MatcherFindComment = () => lm({
        "de": "Sucht die nächste Stelle im Text, die zum Muster passt, und gibt true zurück, falls es eine gibt.",
        "en": "Finds the next subsequence of the input which matches the pattern; returns true if there is one.",
    })
    static MatcherFindFromComment = () => lm({
        "de": "Setzt den Matcher zurück und sucht ab dem angegebenen Index die erste passende Stelle.",
        "en": "Resets the matcher and finds the first match starting at the given index.",
    })
    static MatcherGroupComment = () => lm({
        "de": "Gibt den Text des letzten Treffers zurück (Gruppe 0).",
        "en": "Returns the text matched by the previous match (group 0).",
    })
    static MatcherGroupIndexComment = () => lm({
        "de": "Gibt den Text der angegebenen Gruppe des letzten Treffers zurück, oder null, wenn die Gruppe nicht beteiligt war.",
        "en": "Returns the text of the given group of the previous match, or null if the group did not take part in the match.",
    })
    static MatcherGroupNameComment = () => lm({
        "de": "Gibt den Text der benannten Gruppe (?<name>...) des letzten Treffers zurück, oder null.",
        "en": "Returns the text of the named group (?<name>...) of the previous match, or null.",
    })
    static MatcherGroupCountComment = () => lm({
        "de": "Gibt die Anzahl der Gruppen des Musters zurück (ohne Gruppe 0).",
        "en": "Returns the number of capturing groups of the pattern (not counting group 0).",
    })
    static MatcherStartComment = () => lm({
        "de": "Gibt den Index des ersten Zeichens des letzten Treffers zurück.",
        "en": "Returns the start index of the previous match.",
    })
    static MatcherStartGroupComment = () => lm({
        "de": "Gibt den Index des ersten Zeichens der angegebenen Gruppe zurück, oder -1.",
        "en": "Returns the start index of the given group of the previous match, or -1.",
    })
    static MatcherEndComment = () => lm({
        "de": "Gibt den Index nach dem letzten Zeichen des letzten Treffers zurück.",
        "en": "Returns the index after the last character of the previous match.",
    })
    static MatcherEndGroupComment = () => lm({
        "de": "Gibt den Index nach dem letzten Zeichen der angegebenen Gruppe zurück, oder -1.",
        "en": "Returns the index after the last character of the given group, or -1.",
    })
    static MatcherResetComment = () => lm({
        "de": "Setzt den Matcher zurück: die Suche beginnt wieder am Textanfang.",
        "en": "Resets the matcher: the search starts at the beginning of the input again.",
    })
    static MatcherResetInputComment = () => lm({
        "de": "Setzt den Matcher zurück und gibt ihm einen neuen Text.",
        "en": "Resets the matcher and gives it a new input.",
    })
    static MatcherReplaceAllComment = () => lm({
        "de": "Ersetzt jede passende Stelle durch replacement (dort sind $1, ${name} und \\ als Escape erlaubt).",
        "en": "Replaces every match with replacement ($1, ${name} and \\ as escape are allowed there).",
    })
    static MatcherReplaceFirstComment = () => lm({
        "de": "Ersetzt die erste passende Stelle durch replacement (dort sind $1, ${name} und \\ als Escape erlaubt).",
        "en": "Replaces the first match with replacement ($1, ${name} and \\ as escape are allowed there).",
    })
    static MatcherHitEndComment = () => lm({
        "de": "Gibt true zurück, wenn die letzte Suche das Textende erreicht hat.",
        "en": "Returns true if the end of input was hit by the last search.",
    })
    static MatcherPatternComment = () => lm({
        "de": "Gibt das Muster dieses Matchers zurück.",
        "en": "Returns the pattern of this matcher.",
    })
    static MatcherNoMatchFoundException = () => lm({
        "de": "No match found",
        "en": "No match found",
    })

    /**
     * Optional
     */
    static optionalClassComment = () => lm({
        "de": "Ein Container-Objekt das einen Nicht-null-Wert enthalten kann oder auch nicht. Falls es eine Wert enthält liefert isPresent() true und get() den Wert.",
        "en": "A container object which may or may not contain a non-null value. If a value is present, isPresent() will return true and get() will return the value.",
    })

    static optionalEmptyComment = () => lm({
        "de": "Gibt ein leeres Optional-Objekt zurück.",
        "en": "Returns an empty Optional instance.",
    })

    static optionalEqualsComment = () => lm({
        "de": `Gibt genau dann true zurück, wenn beide Optional-Objekte leer sind oder wenn die enthaltenen Objekte gleich sind, ausgehend von deren equals-Funktion.`,
        "en": `Indicates whether some other object is "equal to" this Optional. The other object is considered equal if:
    it is also an Optional and;
    both instances have no value present or;
    the present values are "equal to" each other via equals().`,
    })

    static optionalIsEmptyComment = () => lm({
        "de": "Gibt genau dann zurück, wenn im Optional-Objekt kein Wert enthalten ist.",
        "en": "If a value is not present, returns true, otherwise false.",
    })

    static optionalMapComment = () => lm({
        "de": "Wenn das Optional-Objekt einen Wert enthält liefert diese Methode Optional.of(f(Wert)) zurück, ansonsten ein leeres Optional-Objekt.",
        "en": "If a value is present, returns an Optional describing (as if by ofNullable(T)) the result of applying the given mapping function to the value, otherwise returns an empty Optional.",
    })

    static optionalFlatMapComment = () => lm({
        "de": "Wenn das Optional-Objekt einen Wert enthält liefert diese Methode f(Wert) zurück, ansonsten ein leeres Optional-Objekt.",
        "en": "If a value is present, returns the result of applying the given Optional-bearing mapping function to the value, otherwise returns an empty Optional.",
    })

    static optionalOfComment = () => lm({
        "de": "Gibt ein Optional-Objekt zurück das den gegebenen (von null verschiedenen) Wert enthält.",
        "en": "Returns an Optional describing the given non-null value.",
    })

    static optionalOrElseComment = () => lm({
        "de": "Wenn das Optional-Objekt einen Wert enthält liefert die Methode diesen zurück, ansonsten den übergebenen Wert t.",
        "en": "If a value is present, returns the value, otherwise returns other.",
    })

    static optionalIfPresentComment = () => lm({
        "de": "Wenn das Optional-Objekt einen Wert enthält wird damit die übergebene Aktion ausgeführt, ansonsten wird nichts gemacht.",
        "en": "If a value is present, performs the given action with the value, otherwise does nothing.",
    })

    static optionalToStringComment = () => lm({
        "de": "Gibt eine nichtleere String-Darstellung des Optional-Objekts zurück, passend zum Debuggen.",
        "en": "Returns a non-empty string representation of this Optional suitable for debugging.",
    })


    /**
     * Runnable
     */
    static RunnableInterfaceComment = () => lm({
        "de": "Das Runnable-Interface wird von Klassen implementiert, die eine Methode run() besitzen, die in einem neuen Thread ausgeführt werden soll.",
        "en": "The Runnable interface should be implemented by any class whose instances are intended to be executed by a thread. The class must define a method of no arguments called run.",
    })

    static runnableRunComment = () => lm({
        "de": "WEnn ein Objekt, das das Interface Runnable implementiert, benutzt wird, um einen Thread zu erstellen, bewirkt das Starten des Threads die Ausführung der run()-Methode in diesem Thread.",
        "en": "When an object implementing interface Runnable is used to create a thread, starting the thread causes the object's run method to be called in that separately executing thread.",
    })

    /**
     * Semaphore
     */
    static semaphoreClassComment = () => lm({
        "de": "Ein zählender Semaphor",
        "en": "A counting semaphore. Conceptually, a semaphore maintains a set of permits. Each acquire() blocks if necessary until a permit is available, and then takes it. Each release() adds a permit, potentially releasing a blocking acquirer. ",
    })

    static semaphoreConstructorComment = () => lm({
        "de": "Erstellt einen Semaphor mit der angegebenen Zahl von Permits.",
        "en": "Creates a Semaphore with the given number of permits.",
    })

    static semaphoreAvailablePermitsComment = () => lm({
        "de": "Gibt die Anzahl an Permits zurück, die in diesem Semaphor aktuell vorhanden ist.",
        "en": "Returns the current number of permits available in this semaphore.",
    })

    static semaphoreAcquireComment = () => lm({
        "de": "Beschafft ein Permit. Falls keines vorhanden sind wird der Thread blockiert. Der Thread bleibt blockiert bis wieder ein Permit vorhanden ist oder der Thread unterbrochen (interrupted) wird.",
        "en": "Acquires a permit from this semaphore, blocking until one is available, or the thread is interrupted.",
    })

    static semaphoreReleaseComment = () => lm({
        "de": "Gibt ein Permit frei und führt es dem Semaphor wieder zu.",
        "en": "Releases a permit, returning it to the semaphore.",
    })


    /**
     * Thread
     */
    static threadClassComment = () => lm({
        "de": "Ein Thread ist ein 'Ausführungsstrang' in einem Programm. Die Online IDE ermöglicht die gleichzeitige Ausführung mehrerer Threads.",
        "en": "A thread is a thread of execution in a program. The Online IDE allows an application to have multiple threads of execution running concurrently.",
    })

    static threadConstructorComment = () => lm({
        "de": "Erstellt ein neues Thread-Objekt, startet den Thread aber noch nicht.",
        "en": "Creates a new Thread object.",
    })

    static threadConstructorRunnableComment = () => lm({
        "de": "Erstellt ein neues Thread-Objekt. Wird der Thread gestartet, so wird die run()-Methode des übergebenen Runnable-Objekts ausgeführt.",
        "en": "Creates a new Thread object. When starting this thread method run() of given Runnable-object ist called concurrently to the existing threads.",
    })

    static threadGetStateComment = () => lm({
        "de": "Gibt den state des threads zurück.",
        "en": "Returns the state of this thread.",
    })

    static threadRunComment = () => lm({
        "de": "Führt die run()-Methode des bei diesem Thread gespeicherten Runnable-Objekts im AKTUELLEN thread aus. Die Wirkung ist dieselbe, als würde man die run()-Methode des Runnable-Objekts einfach aufrufen.",
        "en": "Calls run()-Method of this thread's Runnable object in CURRENT thread.",
    })

    static threadStartComment = () => lm({
        "de": "Führt die run()-Methode des bei diesem Thread gespeicherten Runnable-Objekts nebenläufig (parallel) zum aktuellen Thread aus.",
        "en": "Runs the run()-Method of this thread's runnable object CONCURRENTLY to the current thread.",
    })

    static threadJoinComment = () => lm({
        "de": "Wartet bis der Thread beendet (terminated) ist.",
        "en": "Waits for this thread to die (state: terminated).",
    })

    static threadJoinComment2 = () => lm({
        "de": "Wartet bis der Thread beendet (terminated) ist, längstens aber die übergebene Zahl an Millisekunden.",
        "en": "Waits for this thread to die (state: terminated), at most given milliseconds.",
    })

    static threadGetNameComment = () => lm({
        "de": "Gibt den Namen des Threads zurück.",
        "en": "Returns the name of this thread.",
    })

    static threadSetNameComment = () => lm({
        "de": "Ändert den Namen dieses Threads.",
        "en": "Sets the name of this thread.",
    })

    static threadSetSpeedComment = () => lm({
        "de": "Setzt die gewünschte Ausführungsgeschwindigkeit des Threads in Schritten/Sekunde. Werte <= 0 bewirken die Ausführung mit maximaler Geschwindigkeit.",
        "en": "Sets speed of thread in steps/second. Values <= 0 mean 'maximum speed'.",
    })

    static threadSleepComment = () => lm({
        "de": "Bewirkt, dass der gerade ausgeführte Thread für die angegebene Zeit (in Millisekunden) pausiert (schläft). Die genaue Länge des 'Schlafes' hängt von der Genauigkeit des Laufzeitsystems und vom Scheduler ab.",
        "en": "Causes the currently executing thread to sleep (temporarily cease execution) for the specified number of milliseconds, subject to the precision and accuracy of system timers and schedulers.",
    })

    static threadCurrentThreadComment = () => lm({
        "de": `Gibt das Thread-Objekt für den gerade ausgeführten Thread zurück.`,
        "en": `Returns the Thread object for the current thread.`,
    })

    static millisecondsNotPositiveError = () => lm({
        "de": `Die angegebene Zeit in Millisekunden muss größer als 0 sein.`,
        "en": `Given time in milliseconds has to be positive.`,
    })

    /**
     * Klass PApplet
     */

    static PAppletClassComment = () => lm({
        "de": "Wenn Du Deine Klasse von PApplet ableitest (class Test extends PApplet{...}), kannst Du auf diese Weise ein Processing-Applet erstellen (siehe https://processing.org), indem Du ihre Methoden draw(), mousePressed(), usw. überschreibst und mit Inhalt füllst. Du startest das Applet, indem Du ein Objekt Deiner Klasse instanzierst und davon die main-Methode aufrufst: new Test().main();",
        "en": "You can create a processing-Applet by extending class PApplet (class Test extends PApplet{...}), see https://processing.org. Overwrite it's methods draw(), mousePressed(), ... to get graphic output and interaction.",
    })

    static PAppletConstructorComment = () => lm({
        "de": "Legt eine neues Processing-Applet an.",
        "en": "Creates a new processing Applet.",
    })

    static PAppletLoopComment = () => lm({
        "de": "Startet nach noLoop() die Renderer-Loop wieder neu, so dass draw() wieder periodisch aufgerufen wird.",
        "en": "",
    })

    static PAppletNoLoopComment = () => lm({
        "de": "Stoppt die Render-Loop, so dass draw() nicht mehr aufgerufen wird. Kann mit loop() wieder gestartet werden.",
        "en": "",
    })

    static PAppletSizeComment = () => lm({
        "de": "Definiert die Abmessungen des Processing-Ausgabebereichs in Pixeln.",
        "en": "",
    })

    static PAppletCreateCanvasComment = () => lm({
        "de": "Definiert die Abmessungen des Processing-Ausgabebereichs in Pixeln.",
        "en": "",
    })



    static PAppletSetupComment = () => lm({
        "de": "Diese Methode wird nach Aufruf von main() genau ein Mal aufgerufen.",
        "en": "This method is called once after main() had been called.",
    })

    static PAppletSettingsComment = () => lm({
        "de": "Diese Methode wird nach Aufruf von main() genau ein Mal aufgerufen.",
        "en": "This method is called once after main() had been called.",
    })

    static PAppletPreloadComment = () => lm({
        "de": "Diese Methode wird nach Aufruf von main() genau ein Mal aufgerufen.",
        "en": "This method is called once after main() had been called.",
    })

    static PAppletDrawComment = () => lm({
        "de": "Diese Methode wird 60-mal pro Sekunde aufgerufen. Ihr Zweck ist es, die Grafikausgabe zu zeichnen.",
        "en": "This method is called 60 times per second. It's purpose is to draw.",
    })

    static PAppletMousePressedComment = () => lm({
        "de": "Die mousePressed-Methode wird immer dann aufgerufen, wenn gerade eine Maustaste heruntergedrückt wurde. Die aktuellen Koordinaten des Mauszeigers liegen in den Attributen mouseX und mouseY vor, die gerade heruntergedrückte Maustaste kann dem Attribut mouseButton entnommen werden.",
        "en": "",
    })

    static PAppletMouseReleasedComment = () => lm({
        "de": "Die mouseReleased-Methode wird immer dann aufgerufen, wenn gerade eine Maustaste losgelassen wurde. Die aktuellen Koordinaten des Mauszeigers liegen in den Attributen mouseX und mouseY vor, die gerade heruntergedrückte Maustaste kann dem Attribut mouseButton entnommen werden.",
        "en": "",
    })

    static PAppletMouseClickedComment = () => lm({
        "de": "Die mouseClicked-Methode wird immer dann aufgerufen, wenn gerade eine Maustaste auf dem Zeichenbereich gedrückt und anschließend losgelassen wurde. Die aktuellen Koordinaten des Mauszeigers liegen in den Attributen mouseX und mouseY vor, die gerade heruntergedrückte Maustaste kann dem Attribut mouseButton entnommen werden.",
        "en": "",
    })

    static PAppletMouseDraggedComment = () => lm({
        "de": "Die mouseDragged-Methode wird immer dann aufgerufen, wenn eine Maustaste gerade heruntergedrückt ist und die Position des Mauszeigers sich verändert hat. Die aktuellen Koordinaten des Mauszeigers liegen in den Attributen mouseX und mouseY vor, die zuletzt gedrückte Maustaste kann dem Attribut mouseButton entnommen werden.",
        "en": "",
    })

    static PAppletMouseMovedComment = () => lm({
        "de": "Die mouseMoved-Methode wird immer dann aufgerufen, wenn die Position des Mauszeigers sich verändert hat. Die aktuellen Koordinaten des Mauszeigers liegen in den Attributen mouseX und mouseY vor, die zuletzt gedrückte Maustaste kann dem Attribut mouseButton entnommen werden.",
        "en": "",
    })

    static PAppletMouseEnteredComment = () => lm({
        "de": "Die mouseEntered-Methode wird immer dann aufgerufen, wenn der Mauszeiger von außen neu in den Zeichenbereich hineinfährt.",
        "en": "",
    })

    static PAppletMouseExitedComment = () => lm({
        "de": "Die mouseExited-Methode wird immer dann aufgerufen, wenn der Mauszeiger den Zeichenbereich gerade verlassen hat.",
        "en": "",
    })

    static PAppletKeyPressedComment = () => lm({
        "de": "Die keyPressed-Methode wird immer dann aufgerufen, wenn eine Taste gerade heruntergedrückt wurde. Informationen zur Taste können den Attributen key (String) und keyCode (int) entnommen werden.",
        "en": "",
    })

    static PAppletKeyReleasedComment = () => lm({
        "de": "Die keyReleased-Methode wird immer dann aufgerufen, wenn eine Taste gerade losgelassen wurde. Informationen zur Taste können den Attributen key (String) und keyCode (int) entnommen werden.",
        "en": "",
    })

    static PAppletMainComment = () => lm({
        "de": "Rufen Sie die Methode main() auf, um das Processing-Applet zu starten.",
        "en": "Call method main() to start this processing Applet.",
    })


    // Fields
    static PAppletMouseXComment = () => lm({
        "de": "aktuelle x-Koordinate des Mauszeigers",
        "en": "current x-coordinate of mouse pointer",
    })

    static PAppletMouseYComment = () => lm({
        "de": "aktuelle y-Koordinate des Mauszeigers",
        "en": "current y-coordinate of mouse pointer",
    })

    static PAppletPMouseXComment = () => lm({
        "de": "x-Koordinate des Mauszeigers im vorherigen Frame",
        "en": "x-coordinate of mouse pointer in previous frame",
    })

    static PAppletPMouseYComment = () => lm({
        "de": "y-Koordinate des Mauszeigers im vorherigen Frame",
        "en": "y-coordinate of mouse pointer in previous frame",
    })

    static PAppletLEFTComment = () => lm({
        "de": "links",
        "en": "left",
    })

    static PAppletCENTERComment = () => lm({
        "de": "Mitte",
        "en": "center",
    })

    static PAppletRIGHTComment = () => lm({
        "de": "rechts",
        "en": "right",
    })

    static PAppletTOPComment = () => lm({
        "de": "obenbündig",
        "en": "top",
    })

    static PAppletBASELINEComment = () => lm({
        "de": "bündig auf der Grundlinie",
        "en": "baseline",
    })

    static PAppletBOTTOMComment = () => lm({
        "de": "untenbündig",
        "en": "bottom",
    })

    static PAppletWidthComment = () => lm({
        "de": "Breite des Zeichenbereichs",
        "en": "width of canvas",
    })

    static PAppletHeightComment = () => lm({
        "de": "Höhe des Zeichenbereichs",
        "en": "height of canvas",
    })

    static PAppletKeyCodeComment = () => lm({
        "de": "Zahlencode der zuletzt gedrückten Taste",
        "en": "keycode of previously pressed key",
    })

    static PAppletMouseButtonComment = () => lm({
        "de": "Zuletzt gedrückte Maustaste, kann die Werte LEFT, RIGHT und CENTER annehmen.",
        "en": "Previously pressed mouse button. Possible values are LEFT, RIGHT or CENTER.",
    })

    static PAppletCORNERComment = () => lm({
        "de": "Modus zum Zeichnen von Rechtecken.",
        "en": "Mode to draw rectangles.",
    })

    static PAppletCORNERSComment = () => lm({
        "de": "Modus zum Zeichnen von Rechtecken.",
        "en": "Mode to draw rectangles.",
    })

    static PAppletRADIUSComment = () => lm({
        "de": "Modus zum Zeichnen von Rechtecken.",
        "en": "Mode to draw rectangles.",
    })

    static PAppletPOINTSComment = () => lm({
        "de": "zeichne nachfolgend Einzelpunkte",
        "en": "draw points only",
    })

    static PAppletLINESComment = () => lm({
        "de": "zeichne nachfolgend einzelne Linien",
        "en": "draw lines subsequently",
    })

    static PAppletTRIANGLESComment = () => lm({
        "de": "zeichne nachfolgend einzelne Dreiecke",
        "en": "draw triangles subsequently",
    })

    static PAppletTRIANGLE_STRIPComment = () => lm({
        "de": "zeichne nachfolgend einen Triangle-Strip",
        "en": "draw triangle-strip subsequently",
    })

    static PAppletTRIANGLE_FANComment = () => lm({
        "de": "zeichne nachfolgend einen Triangle-Fan",
        "en": "draw triangle-fan subsequently",
    })

    static PAppletQUADSComment = () => lm({
        "de": "zeichne nachfolgend Vierecke",
        "en": "draw quads subsequently",
    })

    static PAppletQUAD_STRIPComment = () => lm({
        "de": "zeichne nachfolgend einen Quad-Strip",
        "en": "draw quad-strip subsequently",
    })

    static PAppletTESSComment = () => lm({
        "de": "zeichne nachfolgend ein TESS - geht nur bei createCanvas(width, height, WEBGL)",
        "en": "draw TESS subsequently - only possible with createCanvas(width, height, WEBGL)",
    })

    static PAppletCLOSEComment = () => lm({
        "de": "endShape(CLOSE) schließt den Linienzug",
        "en": "endShape(CLOSE) closes line-strip",
    })

    static PAppletDEGREESComment = () => lm({
        "de": "angleMode(DEGREES) sorgt dafür, dass nachfolgende Winkelangaben in Grad interpretiert werden.",
        "en": "angleMode(DEGREES) makes processing interpret subsequent angle values as degrees",
    })

    static PAppletRADIANSComment = () => lm({
        "de": "angleMode(RADIANS) sorgt dafür, dass nachfolgende Winkelangaben im Bogenmaß interpretiert werden.",
        "en": "angleMode(RADIANS) makes processing interpret subsequent angle values as radians",
    })

    static PAppletWEBGLComment = () => lm({
        "de": "WebGL-Renderer zur 3D-Ausgabe",
        "en": "WebGL-Renderer for 3D-output",
    })

    static PAppletP2DComment = () => lm({
        "de": "Renderer zur zweidimensionalen Ausgabe",
        "en": "Renderer for 2D-Output",
    })

    static PAppletRGBComment = () => lm({
        "de": "Color-Mode RGB (rot, grün, blau)",
        "en": "color mode RGB (red, green, blue)",
    })

    static PAppletHSLComment = () => lm({
        "de": "Color-Mode HSL",
        "en": "color mode HSL",
    })

    static PAppletHSBComment = () => lm({
        "de": "Color-Mode HSB",
        "en": "color mode HSB",
    })

    static PAppletKeyComment = () => lm({
        "de": "Letzte gedrückte Taste",
        "en": "previously pressed key",
    })

    // methods:
    static PAppletClear0Comment = () => lm({
        "de": `Löscht die Zeichenfläche.`,
        "en": `Clears the pixels on the canvas. clear() makes every pixel 100% transparent.`,
    })

    static PAppletBackground1Comment = () => lm({
        "de": `Übermalt die komplette Zeichenfläche mit der übergebenen Farbe.`,
        "en": `Sets the color used for the background of the canvas.`,
    })

    static PAppletBackground2Comment = () => lm({
        "de": `Übermalt die komplette Zeichenfläche mit der übergebenen Farbe. Übergeben wird eine Zeichenkette der Form 'rgb(0,0,255)' oder 'rgb(0%, 0%, 100%)' oder 'rgba(0, 0, 255, 1)' oder 'rgba(0%, 0%, 100%, 1)' und all diese Kombinationen statt rgb auch mit hsl und hsb.`,
        "en": `Sets the color used for the background of the canvas. Write color as 'rgb(0,0,255)' or 'rgb(0%, 0%, 100%)' or 'rgba(0, 0, 255, 1)' or 'rgba(0%, 0%, 100%, 1)' or use hsl or hsb instead of rgb.`,
    })

    static PAppletBackground3Comment = () => lm({
        "de": `Übermalt die komplette Zeichenfläche mit der übergebenen Farbe. v1, v2 und v3 sind - abhängig vom aktuellen color mode - rot, grün und blauwert oder Farbe, Sättigung und Helligkeit`,
        "en": `Sets the color used for the background of the canvas. v1, v2 and v3 are red, green and blue or - dependent on current color mode - color, saturation and luminescence.`,
    })

    static PAppletFill1Comment = () => lm({
        "de": `Setzt die Füllfarbe.`,
        "en": `Sets the color used to fill shapes.`,
    })

    static PAppletFill1aComment = () => lm({
        "de": `Setzt die Füllfarbe.`,
        "en": `Sets the color used to fill shapes.`,
    })

    static PAppletFill2Comment = () => lm({
        "de": `Setzt die Füllfarbe.`,
        "en": `Sets the color used to fill shapes.`,
    })

    static PAppletFill3Comment = () => lm({
        "de": `Setzt die Füllfarbe.`,
        "en": `Sets the color used to fill shapes.`,
    })

    static PAppletFill4Comment = () => lm({
        "de": `Setzt die Füllfarbe. v1, v2 und v3 sind - abhängig vom aktuellen color mode - rot, grün und blauwert oder Farbe, Sättigung und Helligkeit`,
        "en": `Sets the color used to fill shapes. v1, v2 and v3 are red, green and blue or - dependent on current color mode - color, saturation and luminescence.`,
    })

    static PAppletFill5Comment = () => lm({
        "de": `Setzt die Füllfarbe. v1, v2 und v3 sind - abhängig vom aktuellen color mode - rot, grün und blauwert oder Farbe, Sättigung und Helligkeit`,
        "en": `Sets the color used to fill shapes. v1, v2 and v3 are red, green and blue or - dependent on current color mode - color, saturation and luminescence.`,
    })

    static PAppletNoFill0Comment = () => lm({
        "de": `Die nachfolgend gezeichneten Figuren werden nicht gefüllt.`,
        "en": `Subsequently drawn shapes will not get filled.`,
    })

    static PAppletStroke1Comment = () => lm({
        "de": `Setzt die Linienfarbe.`,
        "en": `Sets the color used to draw points, lines, and the outlines of shapes.`,
    })

    static PAppletStroke1aComment = () => lm({
        "de": `Setzt die Linienfarbe.`,
        "en": `Sets the color used to draw points, lines, and the outlines of shapes.`,
    })

    static PAppletStroke2Comment = () => lm({
        "de": `Setzt die Linienfarbe.`,
        "en": `Sets the color used to draw points, lines, and the outlines of shapes.`,
    })

    static PAppletStroke3Comment = () => lm({
        "de": `Setzt die Linienfarbe.`,
        "en": `Sets the color used to draw points, lines, and the outlines of shapes.`,
    })

    static PAppletStroke4Comment = () => lm({
        "de": `Setzt die Linienfarbe. v1, v2 und v3 sind - abhängig vom aktuellen color mode - rot, grün und blauwert oder Farbe, Sättigung und Helligkeit`,
        "en": `Sets the color used to draw points, lines, and the outlines of shapes. v1, v2 and v3 are red, green and blue or - dependent on current color mode - color, saturation and luminescence.`,
    })

    static PAppletStroke5Comment = () => lm({
        "de": `Setzt die Linienfarbe. v1, v2 und v3 sind - abhängig vom aktuellen color mode - rot, grün und blauwert oder Farbe, Sättigung und Helligkeit`,
        "en": `Sets the color used to draw points, lines, and the outlines of shapes. v1, v2 and v3 are red, green and blue or - dependent on current color mode - color, saturation and luminescence.`,
    })

    static PAppletStrokeWeight1Comment = () => lm({
        "de": `Setzt die Linienbreite.`,
        "en": `Sets the width of the stroke used for points, lines, and the outlines of shapes.`,
    })

    static PAppletNoStroke0Comment = () => lm({
        "de": `Die nachfolgend gezeichneten Figuren werden ohne Rand gezeichnet.`,
        "en": ``,
    })

    static PAppletColor1Comment = () => lm({
        "de": `Gibt den Grauton als String-kodierte Farbe zurück.`,
        "en": `Disables drawing points, lines, and the outlines of shapes.`,
    })

    static PAppletColor2Comment = () => lm({
        "de": `Gibt die Farbe zurück. Übergeben kann eine Zeichenkette der Form 'rgb(0,0,255)' oder 'rgb(0%, 0%, 100%)' oder 'rgba(0, 0, 255, 1)' oder 'rgba(0%, 0%, 100%, 1)' und all diese Kombinationen statt rgb auch mit hsl und hsb.`,
        "en": `Converts string like 'rgb(0,0,255)' or 'rgb(0%, 0%, 100%)' or 'rgba(0, 0, 255, 1)' or 'rgba(0%, 0%, 100%, 1)' to a color.`,
    })

    static PAppletColor3Comment = () => lm({
        "de": `Gibt den Grauton als String-kodierte Farbe zurück.`,
        "en": `Returns gray value of given color`,
    })

    static PAppletColor4Comment = () => lm({
        "de": `Gibt die aus v1, v2, v3 gebildete Farbe String-kodiert zurück.`,
        "en": `Returns color given by v1, v2 and v3. v1, v2 and v3 are red, green and blue or - dependent on current color mode - color, saturation and luminescence.`,
    })

    static PAppletColor5Comment = () => lm({
        "de": `Gibt die aus v1, v2, v3 und alpha gebildete Farbe String-kodiert zurück.`,
        "en": `Returns color given by v1, v2 and v3. v1, v2 and v3 are red, green and blue or - dependent on current color mode - color, saturation and luminescence.`,
    })

    static PAppletLerpColor3Comment = () => lm({
        "de": `Gibt eine Zwischenfarbe zwischen colorA und colorB zurück. t == 0 bedeutet: colorA, t == 1 bedeutet: colorB, t == 0.5 bedeutet: genau zwischen beiden, usw.`,
        "en": `Blends two colors to find a third color between them. The amt parameter specifies the amount to interpolate between the two values. 0 is equal to the first color, 0.1 is very near the first color, 0.5 is halfway between the two colors, and so on.`,
    })

    static PAppletColorMode1Comment = () => lm({
        "de": `Setzt den Modus, in dem nachfolgende Aufrufe von color(...) interpretiert werden. Möglich sind die Werte RGB, HSL und HSB.`,
        "en": `Changes the way color values are interpreted.
By default, the Number parameters for fill(), stroke(), background(), and color() are defined by values between 0 and 255 using the RGB color model. This is equivalent to calling colorMode(RGB, 255). Pure red is color(255, 0, 0) in this model.
Calling colorMode(RGB, 100) sets colors to use RGB color values between 0 and 100. Pure red is color(100, 0, 0) in this model.
Calling colorMode(HSB) or colorMode(HSL) changes to HSB or HSL system instead of RGB. Pure red is color(0, 100, 100) in HSB and color(0, 100, 50) in HSL.`,
    })

    static PAppletColorMode2Comment = () => lm({
        "de": `Setzt den Modus, in dem nachfolgende Aufrufe von color(...) interpretiert werden. Möglich sind die Werte RGB, HSL und HSB für Mode. Max ist der Maximalwert jeder Farbkomponente.`,
        "en": `Changes the way color values are interpreted.
By default, the Number parameters for fill(), stroke(), background(), and color() are defined by values between 0 and 255 using the RGB color model. This is equivalent to calling colorMode(RGB, 255). Pure red is color(255, 0, 0) in this model.
Calling colorMode(RGB, 100) sets colors to use RGB color values between 0 and 100. Pure red is color(100, 0, 0) in this model.
Calling colorMode(HSB) or colorMode(HSL) changes to HSB or HSL system instead of RGB. Pure red is color(0, 100, 100) in HSB and color(0, 100, 50) in HSL.`,
    })

    static PAppletColorMode4Comment = () => lm({
        "de": `Setzt den Modus, in dem nachfolgende Aufrufe von color(...) interpretiert werden. Möglich sind die Werte RGB, HSL und HSB für Mode. Max ist der Maximalwert jeder Farbkomponente.`,
        "en": `Changes the way color values are interpreted.
By default, the Number parameters for fill(), stroke(), background(), and color() are defined by values between 0 and 255 using the RGB color model. This is equivalent to calling colorMode(RGB, 255). Pure red is color(255, 0, 0) in this model.
Calling colorMode(RGB, 100) sets colors to use RGB color values between 0 and 100. Pure red is color(100, 0, 0) in this model.
Calling colorMode(HSB) or colorMode(HSL) changes to HSB or HSL system instead of RGB. Pure red is color(0, 100, 100) in HSB and color(0, 100, 50) in HSL.`,
    })

    static PAppletColorMode5Comment = () => lm({
        "de": `Setzt den Modus, in dem nachfolgende Aufrufe von color(...) interpretiert werden. Möglich sind die Werte RGB, HSL und HSB für Mode. Max ist der Maximalwert jeder Farbkomponente.`,
        "en": `Changes the way color values are interpreted.
By default, the Number parameters for fill(), stroke(), background(), and color() are defined by values between 0 and 255 using the RGB color model. This is equivalent to calling colorMode(RGB, 255). Pure red is color(255, 0, 0) in this model.
Calling colorMode(RGB, 100) sets colors to use RGB color values between 0 and 100. Pure red is color(100, 0, 0) in this model.
Calling colorMode(HSB) or colorMode(HSL) changes to HSB or HSL system instead of RGB. Pure red is color(0, 100, 100) in HSB and color(0, 100, 50) in HSL.`,
    })

    static PAppletRectMode1Comment = () => lm({
        "de": `Setzt den Modus, in dem nachfolgende Aufrufe von rect(...) interpretiert werden. Möglich sind die Werte CORNER, CORNERS, RADIUS und CENTER.`,
        "en": `Changes where rectangles and squares are drawn.
By default, the first two parameters of rect() and square(), are the x- and y-coordinates of the shape's upper left corner. The next parameters set the shape's width and height. This is the same as calling rectMode(CORNER).
rectMode(CORNERS) also uses the first two parameters as the location of one of the corners. The next parameters are the location of the opposite corner. This mode only works for rect().
rectMode(CENTER) uses the first two parameters as the x- and y-coordinates of the shape's center. The next parameters are its width and height.
rectMode(RADIUS) also uses the first two parameters as the x- and y-coordinates of the shape's center. The next parameters are half of the shape's width and height.`,
    })

    static PAppletRect1Comment = () => lm({
        "de": `Zeichnet ein Rechteck. (left, top) ist die linke obere Ecke, width die Breite und height die Höhe des Rechtecks.`,
        "en": `Draws a rectangle.`,
    })

    static PAppletRect1aComment = () => lm({
        "de": `Zeichnet ein Rechteck mit abgerundeten Ecken. (left, top) ist die linke obere Ecke, width die Breite und height die Höhe des Rechtecks.`,
        "en": `Draws a rectangle with rounded edges.`,
    })

    static PAppletRect1bComment = () => lm({
        "de": `Zeichnet ein Rechteck mit abgerundeten Ecken. (left, top) ist die linke obere Ecke, width die Breite und height die Höhe des Rechtecks.`,
        "en": `Draws a rectangle with rounded edges.`,
    })

    static PAppletSquare1Comment = () => lm({
        "de": `Zeichnet ein Quadrat. (left, top) ist die linke obere Ecke, width Seitenlänge des Quadrats.`,
        "en": `Draws a square.`,
    })

    static PAppletSquare1aComment = () => lm({
        "de": `Zeichnet ein Quadrat mit abgerundeten Ecken. (left, top) ist die linke obere Ecke, width Seitenlänge des Quadrats. Radius ist der Eckenradius.`,
        "en": `Draws a sqare with rounded eges.`,
    })

    static PAppletSquare1bComment = () => lm({
        "de": `Zeichnet ein Quadrat mit abgerundeten Ecken. (left, top) ist die linke obere Ecke, width Seitenlänge des Quadrats. Radius ist der Eckenradius.`,
        "en": `Draws a sqare with rounded eges.`,
    })

    static PAppletRect1cComment = () => lm({
        "de": `Zeichnet ein Rechteck. (left, top) ist die linke obere Ecke, width die Breite und height die Höhe des Rechtecks. Radius ist der Eckenradius`,
        "en": `Draws a rectangle with rounded edges.`,
    })

    static PAppletEllipse1Comment = () => lm({
        "de": `Zeichnet eine Ellipse. (left, top) ist die linke obere Ecke der Boundingbox der Ellipse, width ihre Breite und height ihre Höhe. Das lässt sich aber mit ellipseMode(...) ändern!`,
        "en": `Draws an ellipse.`,
    })

    static PAppletCircle1Comment = () => lm({
        "de": `Zeichnet einen Kreis. (x, y) ist der Mittelpunkt des Kreises, extent der doppelte Radius.`,
        "en": `Draws a circle with center at (x, y). Extent is it's double radius.`,
    })

    static PAppletEllipseMode1Comment = () => lm({
        "de": `Setzt den Modus, in dem nachfolgende Aufrufe von ellipse(...) interpretiert werden. Möglich sind die Werte CORNER, CORNERS, RADIUS und CENTER.`,
        "en": ``,
    })

    static PAppletLine1Comment = () => lm({
        "de": `Zeichnet eine Strecke von (x1, y1) nach (x2, y2).`,
        "en": ``,
    })

    static PAppletLine1aComment = () => lm({
        "de": `Zeichnet eine Strecke von (x1, y1, z1) nach (x2, y2, z2).`,
        "en": ``,
    })

    static PAppletTriangle1Comment = () => lm({
        "de": `Zeichnet eine Dreieck mit den Eckpunkten (x1, y1), (x2, y2) und (x3, y3).`,
        "en": ``,
    })

    static PAppletQuad1Comment = () => lm({
        "de": `Zeichnet eine Viereck mit den Eckpunkten (x1, y1), (x2, y2), (x3, y3) und (x4, y4).`,
        "en": ``,
    })

    static PAppletBezier1Comment = () => lm({
        "de": `Zeichnet eine kubische Bezierkurve mit den Ankerpunkten (x1, y1), (x4, y4) und den Kontrollpunkten (x2, y2), (x3, y3).`,
        "en": ``,
    })

    static PAppletCurve1Comment = () => lm({
        "de": `Zeichnet eine Catmull-Rom-Kurve vom Punkt (x2, y2) nach (x3, y3) so, als würde sie von (x1, x2) kommen und es am Ende zu (x4, y4) weitergehen.`,
        "en": ``,
    })

    static PAppletCurvePoint1Comment = () => lm({
        "de": `Will man die Zwischenpunkte einer Curve erhalten (Beginn b, Ende c, als würde sie von a kommen und nach d gehen), so verwendet man sowohl für die x- als auch für die y-Koordinate diese Funktion. t gibt an, welchen Punkt der Kurve man haben möchte. t hat Werte zwischen 0 (Startpunkt) und 1 (Endpunkt).`,
        "en": ``,
    })

    static PAppletCurveTangent1Comment = () => lm({
        "de": `Will man die Zwischentangenten einer Curve erhalten (Beginn b, Ende c, als würde sie von a kommen und nach d gehen), so verwendet man sowohl für die x- als auch für die y-Koordinate diese Funktion. t gibt an, welchen Punkt der Kurve man haben möchte. t hat Werte zwischen 0 (Startpunkt) und 1 (Endpunkt).`,
        "en": ``,
    })

    static PAppletBezierPoint1Comment = () => lm({
        "de": `Will man die Zwischenpunkte einer Bezierkurve erhalten (Ankerkoordinaten x1, x4 und Stützkoordinaten x2, x3), so nutzt man - einzeln sowohl für die x- also auch für die y-Koordinate - diese Funktion. t gibt an, welchen Punkt der Kurve man haben möchte. t hat Werte zwischen 0 (Startpunkt) und 1 (Endpunkt).`,
        "en": ``,
    })

    static PAppletBezierTangent1Comment = () => lm({
        "de": `Will man die Zwischentangenten einer Bezierkurve erhalten (Ankerkoordinaten x1, x4 und Stützkoordinaten x2, x3), so nutzt man - einzeln sowohl für die x- also auch für die y-Koordinate - diese Funktion. t gibt an, welchen Punkt der Kurve man haben möchte. t hat Werte zwischen 0 (Startpunkt) und 1 (Endpunkt).`,
        "en": ``,
    })

    static PAppletBeginShape0Comment = () => lm({
        "de": `Beginnt mit dem Zeichnen eines Polygons. Die einzelnen Punkte werden mit der Methode vertex(x, y) gesetzt.`,
        "en": ``,
    })

    static PAppletEndShape0Comment = () => lm({
        "de": `Endet das Zeichnen eines Polygons.`,
        "en": ``,
    })

    static PAppletBeginShape1Comment = () => lm({
        "de": `Beginnt mit dem Zeichnen eines Polygons. Die einzelnen Punkte werden mit der Methode vertex(x, y) gesetzt. Mögliche Werte für kind sind: POINTS, LINES, TRIANGLES, TRIANGLE_STRIP, TRIANGLE_FAN, QUADS, QUAD_STRIP`,
        "en": ``,
    })

    static PAppletEndShape1Comment = () => lm({
        "de": `endShape(CLOSE) schließt den Linienzug.`,
        "en": ``,
    })

    static PAppletVertex1Comment = () => lm({
        "de": `Setzt zwischen beginShape() und endShape() einen Punkt.`,
        "en": ``,
    })

    static PAppletPoint1Comment = () => lm({
        "de": `Zeichnet einen Punkt.`,
        "en": ``,
    })

    static PAppletSet3Comment = () => lm({
        "de": `Setzt die Farbe des Pixels bei (x, y).`,
        "en": ``,
    })

    static PAppletVertex1aComment = () => lm({
        "de": `Setzt zwischen beginShape() und endShape() einen Punkt.`,
        "en": ``,
    })

    static PAppletPoint1aComment = () => lm({
        "de": `Zeichnet einen Punkt.`,
        "en": ``,
    })

    static PAppletCurveVertex1Comment = () => lm({
        "de": `Setzt zwischen beginShape() und endShape() einen Punkt. Processing zeichnet damit eine Kurve nach dem Catmull-Rom-Algorithmus.`,
        "en": ``,
    })

    static PAppletCurvevertex1Comment = () => lm({
        "de": `Setzt zwischen beginShape() und endShape() einen Punkt. Processing zeichnet damit eine Kurve nach dem Catmull-Rom-Algorithmus.`,
        "en": ``,
    })

    static PAppletBox1Comment = () => lm({
        "de": `Zeichnet einen 3D-Würfel mit der Seitenlänge size.`,
        "en": ``,
    })

    static PAppletBox1aComment = () => lm({
        "de": `Zeichnet einen 3D-Würfel mit den angegebenen Seitenlängen.`,
        "en": ``,
    })

    static PAppletResetMatrix0Comment = () => lm({
        "de": `Setzt alle erfolgten Transformationen zurück.`,
        "en": ``,
    })

    static PAppletPush0Comment = () => lm({
        "de": `Sichert den aktuellen Zeichenzustand, d.h. die Farben und Transformationen, auf einen Stack.`,
        "en": ``,
    })

    static PAppletPop0Comment = () => lm({
        "de": `Holt den obersten Zeichenzustand, d.h. die Farben und Transformationen, vom Stack.`,
        "en": ``,
    })

    static PAppletScale1Comment = () => lm({
        "de": `Streckt die nachfolgend gezeichneten Figuren.`,
        "en": ``,
    })

    static PAppletScale1aComment = () => lm({
        "de": `Streckt die nachfolgend gezeichneten Figuren.`,
        "en": ``,
    })

    static PAppletScale1bComment = () => lm({
        "de": `Streckt die nachfolgend gezeichneten Figuren.`,
        "en": ``,
    })

    static PAppletTranslate1Comment = () => lm({
        "de": `Verschiebt die nachfolgend gezeichneten Figuren.`,
        "en": ``,
    })

    static PAppletTranslate1aComment = () => lm({
        "de": `Verschiebt die nachfolgend gezeichneten Figuren.`,
        "en": ``,
    })

    static PAppletRotate1Comment = () => lm({
        "de": `Rotiert die nachfolgend gezeichneten Figuren. Mit angleMode(RADIANS) bzw. angleMode(DEGREES) kann beeinflusst werden, wie angle interpretiert wird. Default ist RADIANS.`,
        "en": ``,
    })

    static PAppletRotateX1Comment = () => lm({
        "de": `Rotiert die nachfolgend gezeichneten Figuren um die X-Achse. Mit angleMode(RADIANS) bzw. angleMode(DEGREES) kann beeinflusst werden, wie angle interpretiert wird. Default ist RADIANS.`,
        "en": ``,
    })

    static PAppletRotateY1Comment = () => lm({
        "de": `Rotiert die nachfolgend gezeichneten Figuren um die Y-Achse. Mit angleMode(RADIANS) bzw. angleMode(DEGREES) kann beeinflusst werden, wie angle interpretiert wird. Default ist RADIANS.`,
        "en": ``,
    })

    static PAppletShearX1Comment = () => lm({
        "de": `Schert die nachfolgend gezeichneten Figuren in Richtung derX-Achse. Mit angleMode(RADIANS) bzw. angleMode(DEGREES) kann beeinflusst werden, wie angle interpretiert wird. Default ist RADIANS.`,
        "en": ``,
    })

    static PAppletShearY1Comment = () => lm({
        "de": `Schert die nachfolgend gezeichneten Figuren in Richtung der Y-Achse. Mit angleMode(RADIANS) bzw. angleMode(DEGREES) kann beeinflusst werden, wie angle interpretiert wird. Default ist RADIANS.`,
        "en": ``,
    })

    static PAppletRotateZ1Comment = () => lm({
        "de": `Rotiert die nachfolgend gezeichneten Figuren um die Z-Achse. Mit angleMode(RADIANS) bzw. angleMode(DEGREES) kann beeinflusst werden, wie angle interpretiert wird. Default ist RADIANS.`,
        "en": ``,
    })

    static PAppletAngleMode1Comment = () => lm({
        "de": `Mit angleMode(RADIANS) bzw. angleMode(DEGREES) kann beeinflusst werden, wie winkel bei Rotationen interpretiert werden. Default ist RADIANS.`,
        "en": ``,
    })

    static PAppletTextSize1Comment = () => lm({
        "de": `Setzt die Schriftgröße in Pixel.`,
        "en": ``,
    })

    static PAppletTextAlign1Comment = () => lm({
        "de": `Setzt die Ausrichtung des nächsten ausgegebenen Textes in x-Richtung. Mögliche Werte sind CENTER, LEFT, RIGHT`,
        "en": ``,
    })

    static PAppletTextAlign1aComment = () => lm({
        "de": `Setzt die Ausrichtung des nächsten ausgegebenen Textes. Mögliche Werte für alignX sind CENTER, LEFT, RIGHT, mögliche Werte für alignY sind TOP, CENTER, BASELINE, BOTTOM`,
        "en": ``,
    })

    static PAppletText3Comment = () => lm({
        "de": `Gibt Text aus.`,
        "en": ``,
    })

    static PAppletText5Comment = () => lm({
        "de": `Gibt Text aus. x2 und y2 sind die Breite und Höhe des Textausgabebereichs. Hat der Text horizontal nicht Platz, so wird er entsprechend umgebrochen.`,
        "en": ``,
    })

    static PAppletRandom1Comment = () => lm({
        "de": `Gibt eine Zufallszahl zwischen low und high zurück.`,
        "en": ``,
    })

    static PAppletRandom1aComment = () => lm({
        "de": `Gibt eine Zufallszahl zwischen 0 und high zurück.`,
        "en": ``,
    })

    static PAppletSqrt1Comment = () => lm({
        "de": `Gibt die Quadratwurzel von n zurück.`,
        "en": ``,
    })

    static PAppletPow1Comment = () => lm({
        "de": `Gibt die den Wert der Potenz ("basis hoch exponent") zurück.`,
        "en": ``,
    })

    static PAppletMax1Comment = () => lm({
        "de": `Gibt den größeren der beiden Werte zurück.`,
        "en": ``,
    })

    static PAppletMin1Comment = () => lm({
        "de": `Gibt den kleineren der beiden Werte zurück.`,
        "en": ``,
    })

    static PAppletAbs1Comment = () => lm({
        "de": `Gibt den Betrag des Wertes zurück.`,
        "en": ``,
    })

    static PAppletSin1Comment = () => lm({
        "de": `Gibt den Sinus des Wertes zurück.`,
        "en": ``,
    })

    static PAppletCos1Comment = () => lm({
        "de": `Gibt den Cosinus des Wertes zurück.`,
        "en": ``,
    })

    static PAppletTan1Comment = () => lm({
        "de": `Gibt den Tangens des Wertes zurück.`,
        "en": ``,
    })

    static PAppletAsin1Comment = () => lm({
        "de": `Gibt den Arcussinus des Wertes zurück.`,
        "en": ``,
    })

    static PAppletAcos1Comment = () => lm({
        "de": `Gibt den Arcussosinus des Wertes zurück.`,
        "en": ``,
    })

    static PAppletRadians1Comment = () => lm({
        "de": `Wandelt einen Winkel vom Gradmaß ins Bogenmaß um.`,
        "en": ``,
    })

    static PAppletDegrees1Comment = () => lm({
        "de": `Wandelt einen Winkel vom Bogenmaß ins Gradmaß um.`,
        "en": ``,
    })

    static PAppletAtan1Comment = () => lm({
        "de": `Gibt den Arcussangens des Wertes zurück.`,
        "en": ``,
    })

    static PAppletAtan21Comment = () => lm({
        "de": `Gibt den Arcussangens des Wertes zurück.`,
        "en": ``,
    })

    static PAppletSqrt1aComment = () => lm({
        "de": `Gibt die Quadratwurzel des Wertes zurück.`,
        "en": ``,
    })

    static PAppletSq1Comment = () => lm({
        "de": `Gibt das Quadrat des Wertes zurück.`,
        "en": ``,
    })

    static PAppletAbs1aComment = () => lm({
        "de": `Gibt den Betrag des Wertes zurück.`,
        "en": ``,
    })

    static PAppletRound1Comment = () => lm({
        "de": `Rundet den Wert auf eine ganze Zahl.`,
        "en": ``,
    })

    static PAppletCeil1Comment = () => lm({
        "de": `Rundet den Wert auf eine ganze Zahl (Aufrunden!).`,
        "en": ``,
    })

    static PAppletFloor1Comment = () => lm({
        "de": `Rundet den Wert auf eine ganze Zahl (Abfrunden!).`,
        "en": ``,
    })

    static PAppletDist1Comment = () => lm({
        "de": `Berechnet den Abstand der Punkte (x1, y1) und (x2, y2).`,
        "en": ``,
    })

    static PAppletLerp1Comment = () => lm({
        "de": `Berechnet den a + (b - a)*t. Wählt man t zwischen 0 und 1, so kann man damit die Zwischenwerte zwischen a und b errechnen.`,
        "en": ``,
    })

    static PAppletConstrain1Comment = () => lm({
        "de": `Beschränkt value auf den Bereich [min, max], genauer: Ist value < min, so wird min zurückgegeben. Ist value > max, so wird max zurückgegeben. Ansonsten wird value zurückgegeben.`,
        "en": ``,
    })

    static PAppletYear0Comment = () => lm({
        "de": `Aktuelle Jahreszahl`,
        "en": ``,
    })

    static PAppletMonth0Comment = () => lm({
        "de": `Monat: 1 == Januar, 12 == Dezember`,
        "en": ``,
    })

    static PAppletDay0Comment = () => lm({
        "de": `Tag (innerhalb des Monats) des aktuellen Datums`,
        "en": ``,
    })

    static PAppletHour0Comment = () => lm({
        "de": `Stundenzahl der aktuellen Uhrzeit`,
        "en": ``,
    })

    static PAppletMinute0Comment = () => lm({
        "de": `Minutenzahl der aktuellen Uhrzeit`,
        "en": ``,
    })

    static PAppletSecond0Comment = () => lm({
        "de": `Sekundenzahl der aktuellen Uhrzeit`,
        "en": ``,
    })

    static PAppletFrameRate1Comment = () => lm({
        "de": `Setzt die Framerate (Anzahl der Aufrufe von draw() pro Sekunde)`,
        "en": ``,
    })

    static PAppletTextWidth1Comment = () => lm({
        "de": `Gibt die Breite des Texts zurück.`,
        "en": ``,
    })

    static PAppletTextAscent1Comment = () => lm({
        "de": `Gibt den Ascent Textes zurück ( = Höhe des größten Zeichens über der Grundlinie).`,
        "en": ``,
    })

    static PAppletTextDescent1Comment = () => lm({
        "de": `Gibt den Descent Textes zurück ( = Tiefe des tiefsten Zeichens unter der Grundlinie).`,
        "en": ``,
    })

    static PAppletTextLeading1Comment = () => lm({
        "de": `Setzt den Abstand zweier aufeinanderfolgender Textzeilen.`,
        "en": ``,
    })

    static PAppletCursor1Comment = () => lm({
        "de": `Ändert das Aussehen des Mauscursors. Type ist einer der Werte "arrow", "cross", "text", "move", "hand", "wait", "progress".`,
        "en": ``,
    })

    static PAppletNoCursor1Comment = () => lm({
        "de": `Hat zur Folge, dass der Mauscursor über dem Zeichenbereich unsichtbar ist.`,
        "en": ``,
    })

    static PAppletCopy1Comment = () => lm({
        "de": `Kopiert den rechteckigen Bereich mit der linken oberen Ecke (sx, sy) sowie der Breite sw und der Höhe sh in den Bereich mit der linken oberen Ecke (dx, dy), der Breite dw und der Höhe dh.`,
        "en": ``,
    })

    static PAppletMillis0Comment = () => lm({
        "de": `Gibt die Millisekunden zurück, die vergangen sind, seit setup() aufgerufen wurde.`,
        "en": ``,
    })

    static PAppletRedraw0Comment = () => lm({
        "de": `Führt draw() genau ein Mal aus. Macht ggf. Sinn, wenn die Render-Loop zuvor mit noLoop() gestoppt wurde.`,
        "en": ``,
    })

    /**
     * JavaKara
     */
    static JavaKaraWorldClassComment = () => lm({
        "de": "JavaKara-Welt",
        "en": "JavaKara-World",
    })

    static JavaKaraWorldConstructorComment = () => lm({
        "de": "",
        "en": "",
    })

    static JavaKaraWorldGetSizeXComment = () => lm({
        "de": "Gibt zurück, wie viele Felder breit die Welt ist.",
        "en": "Returns number of tiles in x-direction.",
    })

    static JavaKaraWorldGetSizeYComment = () => lm({
        "de": "Gibt zurück, wie viele Felder hoch die Welt ist.",
        "en": "Returns number of tiles in y-direction.",
    })

    static JavaKaraWorldClearAllComment = () => lm({
        "de": "Löscht alles aus der Welt bis auf Kara.",
        "en": "Removes everything except Kara the beatle.",
    })

    static JavaKaraWorldSetLeafComment = () => lm({
        "de": "Setzt oder entfernt an der Position (x, y) ein Kleeblatt.",
        "en": "Adds or removes a leaf at position (x, y).",
    })

    static JavaKaraWorldSetTreeComment = () => lm({
        "de": "Setzt oder entfernt an der Position (x, y) einen Baumstumpf.",
        "en": "Adds or removes a tree stump at position (x, y).",
    })

    static JavaKaraWorldSetMushroomComment = () => lm({
        "de": "Setzt oder entfernt an der Position (x, y) einen Pilz.",
        "en": "Adds or removes a mushroom at position (x, y).",
    })

    static JavaKaraWorldIsEmptyComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn sich auf dem angegebenen Feld nichts befindet (auch nicht Kara).",
        "en": "Returns true if and only if there's nothing at position (x, y).",
    })

    static JavaKaraWorldInitComment = () => lm({
        "de": "Baut die Welt mithilfe eines mehrzeiligen Strings. Dabei bedeutet \\n einen Zeilenumbruch, l ein Kleeblatt, t einen Baumstumpf und m einen Pilz.",
        "en": "Creates world based on a multiline string. \\n is a line break, l a leaf, t a tree stump and m a Mushroom.",
    })








    static KaraClassComment = () => lm({
        "de": "JavaKara-Marienkäfer",
        "en": "Kara, the beatle",
    })

    static KaraConstructorComment = () => lm({
        "de": "Instanziiert ein neues Kara-Objekt.",
        "en": "Creates a new Kara beatle.",
    })

    static KaraGetPositionComment = () => lm({
        "de": "Gibt Karas Position zurück. Dabei ist (0/0) die Position der linken oberen Ecke.",
        "en": "Returns Kara's position. (0/0) is position at top left corner.",
    })

    static KaraMoveComment = () => lm({
        "de": "Bewegt Kara um ein Feld nach vorne.",
        "en": "Moves Kara one tile forward.",
    })

    static KaraGetWorldComment = () => lm({
        "de": "Gibt das JavaKaraWorld-Objekt zurück, in dem sich Kara befindet.",
        "en": "Returns world-object.",
    })

    static KaraGetDirectionComment = () => lm({
        "de": "Gibt die Blickrichtung von Kara zurück: 0 == Norden, 1 == Westen, 2 == Süden, 3 == Osten",
        "en": "Returns direction of beatle Kara. 0 == north, 1 == west, 2 == south, 3 == east.",
    })

    static KaraOnLeafComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn sich Kara auf einem Kleeblatt befindet.",
        "en": "Returns true if and only if Kara is located on a leaf.",
    })

    static KaraTreeFrontComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn sich vor Kara ein Baumstumpf befindet.",
        "en": "Returns true if and only if on the tile IN FRONT OF Kara there is a tree stump.",
    })

    static KaraTreeLeftComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn sich auf dem Feld unmittelbar links von Kara ein Baumstumpf befindet.",
        "en": "Returns true if and only if directly left of Kara there is a tree stump.",
    })

    static KaraTreeRightComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn sich auf dem Feld unmittelbar rechts von Kara ein Baumstumpf befindet.",
        "en": "Returns true if and only if directly right of Kara there is a tree stump.",
    })

    static KaraMushroomFrontComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn sich vor Kara ein Pilz befindet.",
        "en": "Returns true if and only if on the tile IN FRONT OF Kara there is a mushroom.",
    })

    static KaraTurnLeftComment = () => lm({
        "de": "Dreht Kara um 90° nach links (d.h. gegen den Uhrzeigersinn).",
        "en": "Turns Kara 90° leftwards (that is: counterclockwise).",
    })

    static KaraTurnRightComment = () => lm({
        "de": "Dreht Kara um 90° nach rechts (d.h. im Uhrzeigersinn).",
        "en": "Turns Kara 90° rightwards (that is: clockwise).",
    })

    static KaraPutLeafComment = () => lm({
        "de": "Legt ein Kleeblatt auf die Position, an der Kara gerade steht.",
        "en": "Deposits a leaf beneath Kara.",
    })

    static KaraRemoveLeafComment = () => lm({
        "de": "Kara nimmt das Kleeblatt, das sich auf seiner aktuellen Position befindet.",
        "en": "Removes a leaf beneath Kara.",
    })

    /**
     * Java Hamster
     */

    static HamsterWorldClassComment = () => lm({
        "de": "JavaHamster-Welt"
    })

    static HamsterWorldConstructorComment = () => lm({
        "de": "Instanziiert eine neue JavaHamster-Welt"
    })

    static HamsterWorldGetBreiteComment = () => lm({
        "de": "Gibt zurück, wie viele Felder breit die Welt ist.",
        "en": "",
    })

    static HamsterWorldGetHoeheComment = () => lm({
        "de": "Gibt zurück, wie viele Felder hoch die Welt ist.",
        "en": "",
    })

    static HamsterWorldLoescheAllesComment = () => lm({
        "de": "Löscht alles aus der Welt bis auf den Hamster.",
        "en": "",
    })

    static HamsterWorldSetzeMauerComment = () => lm({
        "de": "Setzt oder entfernt an der Position (x, y) eine Mauer.",
        "en": "",
    })

    static HamsterWorldSetzeGetreideComment = () => lm({
        "de": "Setzt an der Position (x, y) die Anzahl der Getreidekörner.",
        "en": "",
    })

    static HamsterWorldInitComment = () => lm({
        "de": "Baut die Welt mithilfe eines mehrzeiligen Strings. Dabei bedeutet \\n einen Zeilenumbruch, m eine Mauer und 1 ... 9, a ... f die entsprechende Anzahl an Getreidekörnern.",
        "en": "",
    })



    static HamsterClassComment = () => lm({
        "de": "JavaHamster-Hamster"
    })

    static HamsterConstructorComment = () => lm({
        "de": "Instanziiert ein neues Hamster-Objekt",
        "en": "",
    })

    static HamsterVorComment = () => lm({
        "de": "Bewegt den Hamster um ein Feld nach vorne.",
        "en": "",
    })

    static HamsterGetWorldComment = () => lm({
        "de": "Gibt das JavaHamsterWorld-Objekt zurück, in dem sich Hamster befindet.",
        "en": "",
    })

    static HamsterGetBlickrichtungComment = () => lm({
        "de": "Gibt die Blickrichtung von Hamster zurück: 0 == Norden, 1 == Osten, 2 == Süden, 3 == Westen",
        "en": "",
    })

    static HamsterGetReiheComment = () => lm({
        "de": "Gibt die Reihe zurück, in der sich der Hamster gerade befindet. Reihe 0 ist ganz oben.",
        "en": "",
    })

    static HamsterGetSpalteComment = () => lm({
        "de": "Gibt die Spalte zurück, in der sich der Hamster gerade befindet. Reihe 0 ist ganz links.",
        "en": "",
    })

    static HamsterGetKoernerComment = () => lm({
        "de": "Gibt die Anzahl der Körner zurück, die der Hamster gerade im Mund hat.",
        "en": "",
    })

    static HamsterLinksUmComment = () => lm({
        "de": "Dreht Hamster um 90° nach links",
        "en": "",
    })

    static HamsterRechtsUmComment = () => lm({
        "de": "Dreht Hamster um 90° nach rechts",
        "en": "",
    })

    static HamsterGibComment = () => lm({
        "de": "Der Hamster legt ein Korn in der Zelle ab, in der er sich gerade befindet.",
        "en": "",
    })

    static HamsterNimmComment = () => lm({
        "de": "Der Hamster nimmt ein Korn aus der Zelle, in der er sich gerade befindet.",
        "en": "",
    })

    static HamsterVornFreiComment = () => lm({
        "de": "Liefert genau dann true, wenn sich in Blickrichtung vor dem aufgerufenen Hamster keine Mauer befindet (wenn sich der Hamster in Blickrichtung am Rand des Territoriums befindet, wird false geliefert)",
        "en": "",
    })

    static HamsterMaulLeerComment = () => lm({
        "de": "Liefert genau dann true, wenn der Hamster keine Körner im Mund hat.",
        "en": "",
    })

    static HamsterKornDaComment = () => lm({
        "de": "Liefert genau dann true, wenn sich in der Zelle, auf der der Hamster sich befindet, mindestens ein Korn befindet.",
        "en": "",
    })

    static HamsterSchreibComment = () => lm({
        "de": "Gibt den Text auf dem Bildschirm aus.",
        "en": "",
    })

    /**
     * class Position
     */
    static PositionClassComment = () => lm({
        "de": "Repräsentiert einen Position auf einem Gitternetz (nur ganzzahlige Koordinaten)",
        "en": "Position inside a grid (only integer coordinates)",
    })

    static PositionXComment = () => lm({
        "de": "x-Komponente der Position",
        "en": "x-component of Position",
    })

    static PositionYComment = () => lm({
        "de": "y-Komponente der Position",
        "en": "y-component of Position",
    })

    static PositionConstructorComment = () => lm({
        "de": "Instanziiert eine neue Position den Komponenten x und y.",
        "en": "Creates a new Position object with components x and y",
    })

    /**
     * class BigInteger
     */

    static BigIntegerClassComment = () => lm({
        "de": "Repräsentiert eine ganze Zahl mit 'beliebig' vielen Stellen.",
        "en": "Integer number with arbitrary number of digits.",
    })

    static BigIntegerConstructorComment = () => lm({
        "de": "Instanziiert ein neues BigInteger-Objekt.",
        "en": "Creates a new BigInteger-object.",
    })

    static BigIntegerAddComment = () => lm({
        "de": "Addiert das übergebene BigInteger-Objekt zum aktuellen BigInteger-Objekt und gibt ein neues BigInteger-Objekt zurück, dessen Wert die errechnete Summe ist. Die Methode add ändert nicht das aktuelle BigInteger-Objekt!",
        "en": "Adds given BigInteger-object to this BigInteger-object and returns a NEW BigInteger-object whose value is the sum of the two.",
    })

    static BigIntegerSubtractComment = () => lm({
        "de": "Subtrahiert das übergebene BigInteger-Objekt vom aktuellen BigInteger-Objekt und gibt ein neues BigInteger-Objekt zurück, dessen Wert die errechnete Differenz ist. Die Methode add ändert nicht das aktuelle BigInteger-Objekt!",
        "en": "Subtracts given BigInteger-object from this BigInteger-object and returns a NEW BigInteger-object whose value is the difference of the two.",
    })

    static BigIntegerDivideComment = () => lm({
        "de": "Dividiert das BigInteger-Objekt durch das übergebene und gibt ein neues BigInteger-Objekt zurück, dessen Wert der errechnete Quotient ist. Die Methode add ändert nicht das aktuelle BigInteger-Objekt!",
        "en": "Divides this BigInteger-object by given one and returns a NEW BigInteger-object whose value is the quotient of the two.",
    })

    static BigIntegerRemainderComment = () => lm({
        "de": "Dividiert das BigInteger-Objekt durch das übergebene und gibt ein neues BigInteger-Objekt zurück, dessen Wert der Rest der Division ist. Die Methode add ändert nicht das aktuelle BigInteger-Objekt!",
        "en": "Divides this BigInteger-object by given one and returns a NEW BigInteger-object whose value is the remainder of this division.",
    })

    static BigIntegerMultiplyComment = () => lm({
        "de": "Multipliziert das aktuelle Objekt mit dem übergebenen BigInteger-Objekt und gibt ein neues BigInteger-Objekt zurück, dessen Wert das Produkt der beiden Zahlen ist. Die Methode multiply ändert nicht das aktuelle BigInteger-Objekt!",
        "en": "Multiplies this BigInteger-object by given one and returns a NEW BigInteger-object whose value is the product of the two.",
    })

    static BigIntegerToStringComment = () => lm({
        "de": "Gibt das BigInteger-Objekt als Zeichenkette (dezimal!) zurück.",
        "en": "Returns this BigInteger-object as string in decimal representation.",
    })

    static BigIntegerIntValueComment = () => lm({
        "de": "Gibt das BigInteger-Objekt mod (2^53) als int-Wert zurück.",
        "en": "Returns this BigInteger-object mod (2^53) as int-value.",
    })

    /**
     * class Console
     */
    static ConsoleClassComment = () => lm({
        "de": "Klasse zur Ausgabe von Objekten in der Konsole des Browsers.",
        "en": "Class to Output text in console.",
    })

    static ConsoleLogComment = () => lm({
        "de": "Gibt das  in die Konsole des Browsers.",
        "en": "Writes Object to Console.",
    })

    /**
     * Vector2
     */
    static Vector2ClassComment = () => lm({
        "de": "Ein zweidimensionaler Vektor mit double-Koordinaten.",
        "en": "2-dimensional vector with double-precision.",
    })

    static Vector2ConstructorComment = () => lm({
        "de": "Erstellt einen neuen Vektor mit den Koordinaten (x, y).",
        "en": "Creates a new vector with given coordinates.",
    })

    static Vector2ToStringComment = () => lm({
        "de": "Wandelt den Vektor in einen String der Form (x, y) um.",
        "en": "Transforms vector into String (x, y).",
    })

    static Vector2FromPolarCoordinatesComment = () => lm({
        "de": "Gibt einen neuen zweidimensionalen Vektor zurück, der mit den Polarkoordinaten (r/alphaDeg) gebildet wird. Datei ist r (Abstand zum Ursprung des Koordinatensystems) und alphaDeg (Winkel zur positiven x-Achse in Grad).",
        "en": "Creates a new Vector2-object from given polar coordinates r, alphaDeg. r is it's length, alphaDeg it's angle towards the positive x-axis.",
    })

    static Vector2GetAngleDegComment = () => lm({
        "de": "Gibt den Winkel zur positiven x-Achse in Grad zurück.",
        "en": "Returns angle towards positive x-axis in degrees.",
    })

    static Vector2GetAngleRadComment = () => lm({
        "de": "Gibt den Winkel zur positiven x-Achse im Bogenmaß (rad) zurück.",
        "en": "Returns angle towards positive x-axis in radians.",
    })

    static Vector2GetLengthComment = () => lm({
        "de": "Gibt die Länge des Vektors zurück.",
        "en": "Returns length of this vector.",
    })

    static Vector2GetUnitVectorComment = () => lm({
        "de": "Gibt einen NEUEN Vektor zurück, der parallel zu diesem ist aber die Länge 1 besitzt.",
        "en": "Returns a NEW Vector parallel to this one but with length 1.",
    })

    static Vector2CloneComment = () => lm({
        "de": "Gibt eine identische Kopie dieses Vektors zurück.",
        "en": "Returns an identical copy of this Vector2 object.",
    })

    static Vector2SetLengthComment = () => lm({
        "de": "Streckt/staucht das Vector2-Objekt auf die angegebene Länge und gibt es zurück (für Method-Chaining!). Das Vector2-Objekt wird dabei verändert!",
        "en": "Scales this Vector2-object to given length and returns it for method chaining.",
    })

    static Vector2ScaledByComment = () => lm({
        "de": "Gibt ein NEUES Vector2-Objekt zurück, das parallel zu diesem ist aber um den angegebenen Faktor gestreckt ist.",
        "en": "Returns a NEW Vector2-object parallel to this one but with given length.",
    })

    static Vector2ScaleComment = () => lm({
        "de": "Streckt das Vector2-Objekt um den angegebenen Faktor und gibt es zurück (für Method-Chaining!). Diese Methode VERÄNDERT dieses Objekt!",
        "en": "Scales Vector2-object by given factor and returns it (for method chaining). This method ALTERS this object!",
    })

    static Vector2RotateComment = () => lm({
        "de": "Rotiert das Vector2-Objekt um den angegebenen Winkel (in Grad) und gibt es zurück (für Method-Chaining!). Positive Winkel bedeuten eine Drehung ENTGEGEN dem Uhrzeigersinn.",
        "en": "Rotates this Vector2-object by given angle (in degrees) and returns it for method chaining. Positive angles lead to COUNTERCLOCKWISE rotation.",
    })

    static Vector2RotatedByComment = () => lm({
        "de": "Gibt ein NEUES Vector2-Objekt zurück, das um den angegebenen Winkel (in Grad) gedreht ist. Positive Winkel bedeuten eine Drehung ENTGEGEN dem Uhrzeigersinn.",
        "en": "Returns a NEW Vector2-object rotated by given angle (in degrees). Positive angles lead to COUNTERCLOCKWISE rotation.",
    })

    static Vector2PlusComment = () => lm({
        "de": "Gibt ein NEUES Vector2-Objekt zurück, das aus Addition der beiden Vektoren entsteht.",
        "en": "Returns a NEW Vector2-object which is the sum of the two vectors.",
    })

    static Vector2MinusComment = () => lm({
        "de": "Gibt ein NEUES Vector2-Objekt zurück, das aus Subtraktion der beiden Vektoren entsteht.",
        "en": "Returns a NEW Vector2-object which is the difference of the two vectors.",
    })

    static Vector2AddComment = () => lm({
        "de": "Addiert den übergebenen Vektor zu diesem und gibt diesen zurück (für Method-Chaining!). Diese Methode VERÄNDERT dieses Objekt!",
        "en": "Adds given vector to this one and returns this one. This Method ALTERS this object!",
    })

    static Vector2SubComment = () => lm({
        "de": "Subtrahiert den übergebenen Vektor von diesem und gibt diesen zurück (für Method-Chaining!). Diese Methode VERÄNDERT dieses Objekt!",
        "en": "Subtracts given vector from this one and returns this one. This Method ALTERS this object!",
    })

    static Vector2NormalizeComment = () => lm({
        "de": "Normalisiert das Vector2-Objekt (d.h. es wird auf die Länge 1 gestreckt) und gibt es zurück (für Method-Chaining!). Diese Methode VERÄNDERT dieses Objekt!",
        "en": "Normalizes this Vector2-object (that is: scales it to length 1) and returns it for method chaining. This Method ALTERS this object!",
    })

    static Vector2NormalizedComment = () => lm({
        "de": "Gibt ein NEUES Vector2-Objekt zurück, das parallel zu diesem ist aber die Länge 1 besitzt.",
        "en": "Returns a NEW Vector2-object parallel to this one but with length 1.",
    })

    static Vector2ScalarProductComment = () => lm({
        "de": "Gibt das Skalarprodukt der beiden Vektoren zurück.",
        "en": "Returns scalar product of vectors.",
    })

    static Vector2DistanceComment = () => lm({
        "de": "Berechnet den Abstand der beiden Punkte (x1, y1) und (x2, y2).",
        "en": "Returns distance of given points (x1, y1) and (x2, y2).",
    })

    static Vector2DistanceToComment = () => lm({
        "de": "Berechnet die Länge der Differenz der beiden Vektoren.",
        "en": "Returns the length of the difference of both vectors.",
    })

    static Vector2XComment = () => lm({
        "de": "X-Komponente des Vektors",
        "en": "x-component",
    })

    static Vector2YComment = () => lm({
        "de": "Y-Komponente des Vektors",
        "en": "y-component",
    })

    /**
     * Matrix4
     */
    static Matrix4ClassComment = () => lm({
        "de": `Eine 4x4-Matrix, die insbesondere verwendet werden kann, um eine affine Abbildung im R³ zu beschreiben und räumliche Körper zu transformieren.`,
        "en": `Matrix4 represents a 4x4-Matrix. It may be used to describe affine mappings in R³ and to transform bodys in 3d.`,
    })

    static Matrix4ConstructorIdentityComment = () => lm({
        "de": `Erstellt eine 4x4-Einheitsmatrix, d.h. eine Matrix mit 1-sen in der Diagonalen und ansonsten 0-en.`,
        "en": `Creates a 4x4 identity matrix.`,
    })

    static Matrix4ConstructorTupleComment = () => lm({
        "de": `Erstellt eine 4x4-Matrix mit den gegebenen Komponenten (zeilenweise).`,
        "en": `Creates a 4x4 matrix with the given arguments in row-major order.`,
    })

    static Matrix4ConstructorOtherMatrixComment = () => lm({
        "de": `Erstellt eine Kopie der übergebenen Matrix.`,
        "en": `Creates a copy of given Matrix.`,
    })

    static Matrix4MakeRotationXComment = () => lm({
        "de": `Ersetzt diese Matrix durch eine, die eine Rotation um die X-Achse mit gegebenem Winkel (in Grad) repräsentiert.`,
        "en": `Sets this matrix as a rotational transformation around the X axis by angle degrees.`,
    })

    static Matrix4MakeRotationYComment = () => lm({
        "de": `Ersetzt diese Matrix durch eine, die eine Rotation um die Y-Achse mit gegebenem Winkel (in Grad) repräsentiert.`,
        "en": `Sets this matrix as a rotational transformation around the Y axis by angle degrees.`,
    })

    static Matrix4MakeRotationZComment = () => lm({
        "de": `Ersetzt diese Matrix durch eine, die eine Rotation um die Z-Achse mit gegebenem Winkel (in Grad) repräsentiert.`,
        "en": `Sets this matrix as a rotational transformation around the Z axis by angle degrees.`,
    })

    static Matrix4MakeRotationAxisComment = () => lm({
        "de": `Ersetzt diese Matrix durch eine, die eine Rotation um die gegebene mit gegebenem Winkel (in Grad) repräsentiert.`,
        "en": `Sets this matrix as a rotational transformation around the given axis by angle degrees.`,
    })

    static Matrix4MakeScaleComment = () => lm({
        "de": `Ersetzt diese Matrix durch eine, die die Streckung um die gegebenen Faktoren in x-, y- und z-Richtung repräsentiert.`,
        "en": `Sets this matrix as scale transform with given factors in x-, y- and z-diretion.`,
    })

    static Matrix4MakeTranslationComment = () => lm({
        "de": `Ersetzt diese Matrix durch eine, die die Verschiebung um den gegebenen Vektor repräsentiert.`,
        "en": `Sets this matrix as scale transform with given vector.`,
    })

    static Matrix4MultiplyScalarComment = () => lm({
        "de": `Multipliziert die Matrix mit dem gegebenen Faktor (Skalarmultiplikation).`,
        "en": `Multiplies every component of the matrix by given scalar value.`,
    })

    static Matrix4InvertComment = () => lm({
        "de": `Invertiert diese Matrix. Is sie nicht invertierbar, so wird sie auf die Nullmatrix gesetzt.`,
        "en": `Inverts this matrix, using the analytic method. You can not invert with a determinant of zero. If you attempt this, the method produces a zero matrix instead.`,
    })

    static Matrix4DeterminantComment = () => lm({
        "de": `Berechnet die Determinante dieser Matrix.`,
        "en": `Computes and returns the determinant of this matrix.`,
    })

    static Matrix4CloneComment = () => lm({
        "de": `Erzeugt eine Kopie dieser Matrix.`,
        "en": `Creates a clone of this matrix.`,
    })

    static Matrix4CopyFromComment = () => lm({
        "de": `Kopiert die gegebene Matrix in diese hinein.`,
        "en": `Copies the elements of matrix m into this matrix.`,
    })

    static Matrix4MultiplyComment = () => lm({
        "de": `Multipliziert diese Matrix von rechts mit der gegebene Matrix und schreibt das Ergebnis in diese Matrix.`,
        "en": `Post-multiplies this matrix by m.`,
    })

    static Matrix4preMultiplyComment = () => lm({
        "de": `Multipliziert diese Matrix von links mit der gegebene Matrix und schreibt das Ergebnis in diese Matrix.`,
        "en": `Pre-multiplies this matrix by m.`,
    })

    /**
     * Vector3
     */
    static Vector3ClassComment = () => lm({
        "de": "Ein zweidimensionaler Vektor mit double-Koordinaten.",
        "en": "2-dimensional vector with double-precision.",
    })

    static Vector3ConstructorComment = () => lm({
        "de": "Erstellt einen neuen Vektor mit den Koordinaten (x, y).",
        "en": "Creates a new vector with given coordinates.",
    })

    static Vector3ToStringComment = () => lm({
        "de": "Wandelt den Vektor in einen String der Form (x, y) um.",
        "en": "Transforms vector into String (x, y).",
    })

    static Vector3FromPolarCoordinatesComment = () => lm({
        "de": "Gibt einen neuen zweidimensionalen Vektor zurück, der mit den Polarkoordinaten (r/alphaDeg) gebildet wird. Datei ist r (Abstand zum Ursprung des Koordinatensystems) und alphaDeg (Winkel zur positiven x-Achse in Grad).",
        "en": "Creates a new Vector3-object from given polar coordinates r, alphaDeg. r is it's length, alphaDeg it's angle towards the positive x-axis.",
    })

    static Vector3GetAngleDegComment = () => lm({
        "de": "Gibt den Winkel zur positiven x-Achse in Grad zurück.",
        "en": "Returns angle towards positive x-axis in degrees.",
    })

    static Vector3GetAngleRadComment = () => lm({
        "de": "Gibt den Winkel zur positiven x-Achse im Bogenmaß (rad) zurück.",
        "en": "Returns angle towards positive x-axis in radians.",
    })

    static Vector3GetLengthComment = () => lm({
        "de": "Gibt die Länge des Vektors zurück.",
        "en": "Returns length of this vector.",
    })

    static Vector3GetUnitVectorComment = () => lm({
        "de": "Gibt einen NEUEN Vektor zurück, der parallel zu diesem ist aber die Länge 1 besitzt.",
        "en": "Returns a NEW Vector parallel to this one but with length 1.",
    })

    static Vector3CloneComment = () => lm({
        "de": "Gibt eine identische Kopie dieses Vector3-Objekts zurück.",
        "en": "Returns an identical copy of this Vector3-object.",
    })

    static Vector3SetLengthComment = () => lm({
        "de": "Streckt/staucht das Vector3-Objekt auf die angegebene Länge und gibt es zurück (für Method-Chaining!). Das Vector3-Objekt wird dabei verändert!",
        "en": "Scales this Vector3-object to given length and returns it for method chaining.",
    })

    static Vector3ScaledByComment = () => lm({
        "de": "Gibt ein NEUES Vector3-Objekt zurück, das parallel zu diesem ist aber um den angegebenen Faktor gestreckt ist.",
        "en": "Returns a NEW Vector3-object parallel to this one but with given length.",
    })

    static Vector3ScaleComment = () => lm({
        "de": "Streckt das Vector3-Objekt um den angegebenen Faktor und gibt es zurück (für Method-Chaining!). Diese Methode VERÄNDERT dieses Objekt!",
        "en": "Scales Vector3-object by given factor and returns it (for method chaining). This method ALTERS this object!",
    })

    static Vector3RotateComment = () => lm({
        "de": "Rotiert das Vector3-Objekt um den angegebenen Winkel (in Grad) und gibt es zurück (für Method-Chaining!). Positive Winkel bedeuten eine Drehung ENTGEGEN dem Uhrzeigersinn.",
        "en": "Rotates this Vector3-object by given angle (in degrees) and returns it for method chaining. Positive angles lead to COUNTERCLOCKWISE rotation.",
    })

    static Vector3RotatedByComment = () => lm({
        "de": "Gibt ein NEUES Vector3-Objekt zurück, das um den angegebenen Winkel (in Grad) gedreht ist. Positive Winkel bedeuten eine Drehung ENTGEGEN dem Uhrzeigersinn.",
        "en": "Returns a NEW Vector3-object rotated by given angle (in degrees). Positive angles lead to COUNTERCLOCKWISE rotation.",
    })

    static Vector3PlusComment = () => lm({
        "de": "Gibt ein NEUES Vector3-Objekt zurück, das aus Addition der beiden Vektoren entsteht.",
        "en": "Returns a NEW Vector3-object which is the sum of the two vectors.",
    })

    static Vector3MinusComment = () => lm({
        "de": "Gibt ein NEUES Vector3-Objekt zurück, das aus Subtraktion der beiden Vektoren entsteht.",
        "en": "Returns a NEW Vector3-object which is the difference of the two vectors.",
    })

    static Vector3AddComment = () => lm({
        "de": "Addiert den übergebenen Vektor zu diesem und gibt diesen zurück (für Method-Chaining!). Diese Methode VERÄNDERT dieses Objekt!",
        "en": "Adds given vector to this one and returns this one. This Method ALTERS this object!",
    })

    static Vector3SubComment = () => lm({
        "de": "Subtrahiert den übergebenen Vektor von diesem und gibt diesen zurück (für Method-Chaining!). Diese Methode VERÄNDERT dieses Objekt!",
        "en": "Subtracts given vector from this one and returns this one. This Method ALTERS this object!",
    })

    static Vector3ScalarProductComment = () => lm({
        "de": "Gibt das Skalarprodukt der beiden Vektoren zurück.",
        "en": "Returns scalar product of vectors.",
    })

    static Vector3DistanceComment = () => lm({
        "de": "Berechnet den Abstand der beiden Punkte (x1, y1) und (x2, y2).",
        "en": "Returns distance of given points (x1, y1) and (x2, y2).",
    })

    static Vector3DistanceToComment = () => lm({
        "de": "Berechnet die Länge der Differenz der beiden Vektoren.",
        "en": "Returns the length of the difference of both vectors.",
    })

    static Vector3XComment = () => lm({
        "de": "X-Komponente des Vektors",
        "en": "x-component",
    })

    static Vector3YComment = () => lm({
        "de": "Y-Komponente des Vektors",
        "en": "y-component",
    })

    static Vector3ApplyMatrix4Comment = () => lm({
        "de": `Multipliziert diesen Vektor (von links) mit der gegebenen Matrix (mit ergänzter 1 in der 4. Dimension) und teilt durch den perspektivischen Faktor.`,
        "en": `Multiplies this vector (with an implicit 1 in the 4th dimension) by m, and divides by perspective.`,
    })

    static Vector3xyNullPointerComment = (direction: string) => lm({
        "de": `Der Parameter ${direction} darf nicht null sein!`,
        "en": `The parameter ${direction} must not be null!`,
    })

    /**
     * Line3
     */

    static Line3ClassComment = () => lm({
        'de': `Line3 repräsentiert eine Strecke im 3D-Raum, definiert durch einen Start- und Endpunkt vom Typ Vector3. Es ist ein mathematisches Hilfsmittel für geometrische Berechnungen, Raycasting und Schnittests, und kein direkt renderbares Objekt im Szenengraphen.`,
        'en': `Line3 represents an analytical line segment in 3D space, defined by a start and end Vector3. It is a mathematical utility used for geometric calculations, raycasting, and intersection testing, rather than a renderable object in the scene graph.`
    });
    
    static Line3ConstructorComment = () => lm({
        'de': `Erstellt ein neues Line3-Objekt mit gegebenen Start- und Endpunkten.`,
        'en': `Creates a new Line3 object with given start and end points.`
    });

    static Line3GetLengthComment = () => lm({
        'de': `Gibt die Länge der Strecke zurück.`,
        'en': `Returns the length of the line.`
    });

    static Line3CloneComment = () => lm({
        'de': `Gibt eine identische Kopie dieses Line3-Objekts zurück.`,
        'en': `Returns an identical copy of this Line3 object.`
    });

    static Line3ApplyMatrix4Comment = () => lm({
        'de': ` Wendet eine 4x4-Matrix auf diese Linie an.`,
        'en': `Applies a 4x4 matrix to this line.`
    });

    static Line3ClosestPointToComment = () => lm({
        'de': `Gibt den Punkt auf der Linie zurück, der dem gegebenen Punkt am nächsten ist. ClampeToLine bestimmt, ob der zurückgegebene Punkt innerhalb der Strecke liegen muss oder ob er auch außerhalb der Endpunkte liegen darf.`,
        'en': `Returns the point on the line that is closest to the given point. clampToLine determines whether the returned point must lie within the line segment or if it can also lie outside the endpoints.`
    });
    
    static Line3DistanceToPointComment = () => lm({
        'de': `Gibt den Abstand des gegebenen Punkts zur Linie zurück. ClampeToLine bestimmt, ob der Abstand zum nächsten Punkt auf der Strecke oder zur unendlich verlängerten Linie berechnet wird.`,
        'en': `Returns the distance from the given point to the line. ClampToLine determines whether the distance is calculated to the nearest point on the line segment or to the infinitely extended line.`
    });

    static Line3ToStringComment = () => lm({
        'de': `Gibt eine String-Repräsentation der Linie zurück.`,
        'en': `Returns a string representation of the line.`
    });

    static Line3AtComment = () => lm({
        'de': `Gibt den Punkt zurück, der sich bei einem bestimmten Parameter t auf der Linie befindet. t=0 entspricht dem Startpunkt, t=1 dem Endpunkt, und Werte außerhalb des Bereichs [0, 1] liegen entsprechend außerhalb der Strecke.`,
        'en': `Returns the point at a given parameter t along the line. t=0 corresponds to the start point, t=1 to the end point, and values outside the range [0, 1] lie accordingly outside the line segment.`
    });

    static Line3StartComment = () => lm({
        'de': `Gibt den Startpunkt der Linie zurück.`,
        'en': `Returns the start point of the line.`
    });

    static Line3EndComment = () => lm({
        'de': `Gibt den Endpunkt der Linie zurück.`,
        'en': `Returns the end point of the line.`
    });

    /**
     * Group3d
     */

    static Group3dAddComment = () => lm({
        "de": `Fügt der Gruppe ein 3d-Objekt hinzu.`,
        "en": `Adds a 3d-object to this group.`,
    })

    static Group3dRemoveComment = () => lm({
        "de": `Entfernt ein 3d-Objekt aus dieser Gruppe.`,
        "en": `Removes a 3d-object from this group.`,
    })

    static Group3dSizeComment = () => lm({
        "de": `Gibt die Anzahl der 3d-Objekte in dieser Gruppe zurück.`,
        "en": `Returns the size of this group.`,
    })

    static Group3dGetComment = () => lm({
        "de": `Gibt das Element mit dem gegebenen Index zurück. Das erste Element hat Index 0.`,
        "en": `Returns element with given index. First element has index 0.`,
    })

    /**
     * Group3d
     */

    static Group3dClassComment = () => lm({
        "de": `Ein Group3d-Objekt gruppiert mehrere 3d-Objekte zusammen, so dass sie miteinander gedreht verschoben, ... werden können.`,
        "en": `A Group of 3d objects.`,
    })

    static Comment = () => lm({
        "de": ``,
        "en": ``,
    })

    /**
     * class MathTools
     */
    static MathToolsClassComment = () => lm({
        "de": "Klasse mit mathematischen Hilfsfunktionen als statische Methoden",
        "en": "Class with mathematical/geometrical tools.",
    })

    static MathToolsIntersectCircleWithPolygonComment = () => lm({
        "de": "Zu einem gegebenen Kreis werden die Punkte berechnet, die auf den Seiten eines gegebenen Polygons liegen.",
        "en": "Intersects given circle with given polygon.",
    })

    static MathToolsIntersectLineSegmentsComment = () => lm({
        "de": "Berechnet den Schnittpunkt der Strecken [p0, p1] und [p2, p3]. Gibt null zurück, wenn sich die Strecken nicht schneiden oder wenn sie parallel sind und teilweise aufeinander liegen.",
        "en": "Calculates intersection of Line segments [p0, p1] and [p2, p3]. Returns null if line segments don't intersect.",
    })

    static MathToolsPolygonContainsPointComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn das Polygon den Punkt enthält.",
        "en": "Returns true if and only if given Polygon contains given point.",
    })

    static MathToolsDistancePointToLineComment = () => lm({
        "de": "Berechnet den Abstand des Punktes P zur Gerade AB.",
        "en": "Calculates distance from point P to line AB.",
    })

    static MathToolsDistancePointToLineSegmentComment = () => lm({
        "de": "Berechnet den Abstand des Punktes P zur Gerade AB.",
        "en": "Calculates distance from point P to line segment [AB].",
    })

    /**
     * System class
     */

    static SystemClassComment = () => lm({
        "de": "Klasse mit statischen Methoden für Systemfunktionen.",
        "en": "Class with static methods for system function.",
    })

    static SystemExitComment = () => lm({
        "de": "Beendet das Programm und gibt den übergebenen Wert in der Konsole aus.",
        "en": "Exits program and prints given value to console.",
    })

    static SystemCurrentTimeMillisComment = () => lm({
        "de": "Gibt die Anzahl der Millisekunden zurück, die seit dem Laden der Seite vergangen sind (anders als in Java nicht seit dem 01.01.1970, damit der Wert in einen int passt). Nach dem Verbinden mit einem WebSocket ist es die Zeit des Servers (modulo 2^31), die auf allen Clients gleich ist.",
        "en": "Milliseconds since the page was loaded (unlike Java not since 1970-01-01, so that the value fits into an int). After connecting to a WebSocket it is the server's time (modulo 2^31), which is the same on all clients.",
    })

    static SystemNanoTimeComment = () => lm({
        "de": "Gibt die Anzahl an Nanosekunden seit einem nicht näher definierten Startzeitpunkt zurück.",
        "en": "Nanoseconds since arbitrary start timestamp.",
    })

    static SystemOutComment = () => lm({
        "de": "PrintStream-Objekt, mit dem Text ausgegeben werden kann.",
        "en": "PrintStream-object to print text.",
    })

    /**
     * class PrintStream
     */
    static PrintStreamClassComment = () => lm({
        "de": "Interne Hilfsklasse, um System.out.println zu ermöglichen. Das Objekt System.out ist von der Klasse PrintStream.",
        "en": "Internal auxiliary class to make System.out.println possible. Object System.out is of class PrintStream.",
    })

    static PrintStreamPrintComment = () => lm({
        "de": "Gibt den Text aus.",
        "en": "Prints Text.",
    })

    static PrintStreamPrintlnComment = () => lm({
        "de": "Gibt den Text aus, gefolgt von einem Zeilenumbruch.",
        "en": "Prints Text followed by a line break.",
    })

    static PrintStreamPrintlnComment2 = () => lm({
        "de": "Gibt einen Zeilenumbruch aus.",
        "en": "Prints a line break.",
    })

    static PrintStreamPrintfComment = () => lm({
        "de": "Gibt eine formatierte Zeichenkette aus. Der Formatstring enthält Formatangaben wie %d (ganze Zahl), %.2f (Kommazahl mit 2 Nachkommastellen), %s (Zeichenkette), %10s (rechtsbündig in 10 Zeichen), %-10s (linksbündig), %n (Zeilenumbruch), %% (Prozentzeichen). Beispiel: System.out.printf(\"%s ist %d Jahre alt.%n\", \"Max\", 12)",
        "en": "Prints a formatted string. The format string contains format specifiers like %d (integer), %.2f (floating point number with 2 fraction digits), %s (string), %10s (right-aligned in 10 characters), %-10s (left-aligned), %n (line break), %% (percent sign). Example: System.out.printf(\"%s is %d years old.%n\", \"Max\", 12)",
    })

    static IllegalFormatExceptionClassComment = () => lm({
        "de": "Wird von String.format, String.formatted und System.out.printf geworfen, wenn der Formatstring fehlerhaft ist, eine Formatangabe nicht zum übergebenen Argument passt oder zu wenige Argumente übergeben wurden.",
        "en": "Thrown by String.format, String.formatted and System.out.printf when the format string contains illegal syntax, a format specifier is incompatible with the given argument or too few arguments are given.",
    })

    static NumberFormatExceptionClassComment = () => lm({
        "de": "Wird geworfen, um anzuzeigen, dass eine Zeichenkette nicht in einen numerischen Typ umgewandelt werden konnte, da sie kein gültiges Zahlenformat hat.",
        "en": "Thrown to indicate that the application has attempted to convert a string to one of the numeric types, but that the string does not have the appropriate format.",
    })

    /**
     * class Gamepad
     */
    static GamepadClassComment = () => lm({
        "de": "Klasse mit statischen Methoden zur Abfrage der Gamepads.",
        "en": "class with static methods to get gamepad state.",
    })

    static GamepadIsButtonDownComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn der Button buttonIndex des Gamepads GamepadIndex gedrückt ist. VORSICHT: Das erste Gamepad hat Index 0.",
        "en": "Returns true if and only if button buttonIndex is pressed on gamepad with index gamepadIndex. BEWARE: First gamepad has index 0.",
    })

    static GamepadIsConnectedComment = () => lm({
        "de": "Gibt true zurück, falls das Gamepad mit dem übergebenen Index angeschlossen ist. VORSICHT: Das erste Gamepad hat Index 0.",
        "en": "Returns true if gamepad with given index is connected. BEWARE: First gamepad has index 0.",
    })

    static GamepadGetAxisValueComment = () => lm({
        "de": "Gibt den Wert des Gamepad-Steuerknüppels mit Index axisIndex zurück.",
        "en": "Returns value of gamepad-stick with given index",
    })

    /**
     * class SystemTools
     */
    static SystemToolsClassComment = () => lm({
        "de": "Klasse mit statischen Methoden für Systemfunktionen, z.B. Löschen der Ausgabe, Registrieren eines Tastaturlisteners usw.",
        "en": "Class with static system Methods, e.g. clear text output, register keyboard listener",
    })

    static SystemToolsClearScreenComment = () => lm({
        "de": "Löscht den Textausgabe-Bildschirm",
        "en": "Clears text output.",
    })

    static SystemToolsSetSpeedComment = () => lm({
        "de": "Setzt die Ausführungsgeschwindigkeit. Der Parameter speed wir in Steps/Sekunde angegeben. Eine negative Zahl bedeutet: 'maximal'.",
        "en": "Sets speed in which program is executed. Parameter speed is given in steps/second. A negative value for speed means: maximum speed.",
    })

    static SystemToolsGetSpeedComment = () => lm({
        "de": "Gibt die Ausführungsgeschwindigkeit in Steps pro Sekunde zurück.",
        "en": "Returns execution speed in steps/second.",
    })

    static SystemToolsGetNumberOfProcessorCoresComment = () => lm({
        "de": "Gibt die Anzahl der Prozessorkerne des Systems zurück.",
        "en": "Returns the number of logical processors available to run threads on the user's computer.",
    })

    static StartLoggingPrintOutputComment = () => lm({
        "de": "Beginnt damit, ab diesem Zeitpunkt alle print-Ausgaben aufzuzeichnen. Sie können dann mittels SystemTools.getPrintLog() ausgewertet werden."
    })

    static StopLoggingPrintOutputComment = () => lm({
        "de": "Beendet die Aufzeichnung der print-Ausgaben."
    })

    static GetPrintLogComment = () => lm({
        "de": "Gibt die aufgezeichneten print-Ausgaben zurück."
    })

    static SystemToolsSetCallActMethodFrequency = () => lm({
        "de": "Legt fest, wie oft pro Sekunde die Methode act() von Actor-Objekten aufgerufen wird. Der Parameter frequency wird in Aufrufen pro Sekunde angegeben. Die Frequenz ist für alle Actor-Objekte gleich.",
        "en": "Sets how often per second the method act() of Actor-objects is called. Parameter frequency is given in calls/second. Frequency is the same for all Actor-objects.",
    })

    static SystemToolsPauseComment = () => lm({
        "de": "Pausiert das Programm für die angegebene Zeit in ms.",
        "en": "Makes current thread pause execution for given time in ms.",
    })

    static SystemToolsGetStepCountComment = () => lm({
        "de": "Gibt die Anzahl der seit dem Start des Programms ausgeführten Steps (== Programmschritte) zurück.",
        "en": "Gets number of steps since program start.",
    })

    static SystemToolsAddKeyListenerComment = () => lm({
        "de": "Fügt einen KeyListener hinzu, dessen Methode keyTyped immer dann aufgerufen wird, wenn eine Taste gedrückt und anschließend losgelassen wird.",
        "en": "Adds a KeyListener whose method keyTyped is called every time a key was pressed and subsequently released.",
    })

    static SystemToolsPauseTimeLower0 = () => lm({
        "de": "Der Parameter milliseconds der Methode SystemTools.pause muss >= 0 sein.",
        "en": "Parameter milliseconds of method SystemTools.pause has to be >= 0.",
    })


    /**
     * interface KeyListener
     */
    static KeyListenerInterfaceComment = () => lm({
        "de": "Interface mit Methode onKeyTyped. Eine Klasse, die dieses Interface implementiert, kann auf Tastatureingaben reagieren. Ein Objekt dieser Klasse muss zuvor aber mit System.addKeyListener() registriert werden.",
        "en": "Interface with method onKeyTyped. Register a KeyListener with SystemTools.addKeyListener().",
    })

    static KeyListenerOnKeyTypedComment = () => lm({
        "de": "Wird aufgerufen, nachdem eine Taste gedrückt und wieder losgelassen wurde.",
        "en": "Is called if a key was pressed and then released.",
    })

    /**
     * class Timer
     */
    static TimerClassComment = () => lm({
        "de": "Timer Klasse zur periodischen Ausführung von Methoden",
        "en": "Class Timer to execute methods periodically",
    })

    static TimerClassRepeatComment = () => lm({
        "de": "Fügt ein neues Runnable-Objekt hinzu und ruft dessen tick-Methode immer wieder auf.",
        "en": "Adds a new Runnable object and call it's run-method periodically.",
    })

    static TimerClassPauseComment = () => lm({
        "de": "Hält den Timer an. Er kann später mit der Methode restart() wieder gestartet werden.",
        "en": "Pauses timer. Use method restart() to restart it later.",
    })

    static TimerClassRestartComment = () => lm({
        "de": "Startet den Timer erneut, nachdem er mit pause() pausiert wurde.",
        "en": "Restart timer if it had been paused with pause()-method.",
    })

    static TimerClassExecuteLaterComment = () => lm({
        "de": "Führt die übergebene Methode nach dt millisekunden ein Mal aus.",
        "en": "Waits dt milliseconds and then executes given method once.",
    })

    /**
     * class Input
     */
    static InputClassComment = () => lm({
        "de": "Klasse mit statischen Methoden zur Eingabe von Text per Tastatur",
        "en": "Class with static Method to retrieve input from keyboard.",
    })

    static InputClassReadCharComment = () => lm({
        "de": "Schreibt die message in die Ausgabe und erwartet vom Benutzer dann die Eingabe eines Wertes vom Datentyp char",
        "en": "Writes message to output and takes char-input from user.",
    })

    static InputWaitForKeyComment = () => lm({
        "de": `Wartet, bis die Benutzerin/der Benutzer eine der angegebenen Tasten gedrückt hat.`,
        "en": `Waits until the user presses one of given keys.`,
    })

    static InputWaitForAnyKeyComment = () => lm({
        "de": `Wartet, bis die Benutzerin/der Benutzer eine beliebige Taste gedrückt hat.`,
        "en": `Waits until the user presses any key.`,
    })

    static InputIsKeyDownComment = () => lm({
        "de": `Gibt genau dann true zurück, wenn die angegebene Taste gerade heruntergedrückt ist. N.B.: Für Sondertasten gibt es die vordefinierten statische Konstanten der Klasse Key, z.B. prüft Input.isKeyDown(Key.ArrowLeft), ob gerade die Pfeil-nach-links-Taste heruntergedrückt ist. `,
        "en": `Returns true if and only if given key is pressed down currently. N.B.: There are predefined static constants in Klass Key for special key, e.g.  Input.isKeyDown(Key.ArrowLeft)`,
    })

    static InputClassReadIntComment = () => lm({
        "de": "Schreibt die message in die Ausgabe und erwartet vom Benutzer dann die Eingabe eines Wertes vom Datentyp int",
        "en": "Writes message to output and takes int-input from user.",
    })

    static InputClassReadDoubleComment = () => lm({
        "de": "Schreibt die message in die Ausgabe und erwartet vom Benutzer dann die Eingabe eines Wertes vom Datentyp double",
        "en": "Writes message to output and takes double-input from user.",
    })

    static InputClassReadFloatComment = () => lm({
        "de": "Schreibt die message in die Ausgabe und erwartet vom Benutzer dann die Eingabe eines Wertes vom Datentyp float",
        "en": "Writes message to output and takes float-input from user.",
    })

    static InputClassReadBooleanComment = () => lm({
        "de": "Schreibt die message in die Ausgabe und erwartet vom Benutzer dann die Eingabe eines Wertes vom Datentyp boolean",
        "en": "Writes message to output and takes boolean-input from user.",
    })

    static InputClassReadStringComment = () => lm({
        "de": "Schreibt die message in die Ausgabe und erwartet vom Benutzer dann die Eingabe eines Wertes vom Datentyp String.",
        "en": "Writes message to output and takes string-input from user.",
    })

    static InputClassBooleanError = () => lm({
        "de": "Erwartet wird true oder false.",
        "en": "true or false expected.",
    })

    static InputClassFloatError = () => lm({
        "de": "Erwartet wird eine Fließkommazahl mit Dezimalpunkt, z.B. 1.2 oder 1.34e-10 oder -3e-10.",
        "en": "Floating point value with decimal point expected, e.g. 1.2 or 1.34e-10 or -3e-10.",
    })

    static InputClassCharError = () => lm({
        "de": "Erwartet wird ein einzelnes Zeichen.",
        "en": "Single character expected.",
    })

    static InputClassIntError = () => lm({
        "de": "Erwartet wird eine ganze Zahl.",
        "en": "Integer value expected.",
    })

    /**
     * class GUIComponent
     */
    static GUIComponentClassComment = () => lm({
        "de": "Oberklasse für alle GUI-Komponenten",
        "en": "Base class of all GUI components",
    })

    static GUIComponentOnChangeComment = () => lm({
        "de": "Wird aufgerufen, wenn sich der Wert der GUI-Komponente aufgrund von Benutzeraktionen ändert.",
        "en": "Gets called whenever this GUI-Component changes it's value.",
    })

    static GUIComponentAddChangeListenerComment = () => lm({
        "de": "Fügt einen ChangeListener hinzu, dessen onChange-Methode immer dann aufgerufen wird, wenn sich der Wert der GUI-Komponente aufgrund von Benutzeraktionen ändert.",
        "en": "Adds a ChangeListener whose onChange-method gets called whenever this component's value changes.",
    })

    static GUIComponentGetWidthComment = () => lm({
        "de": "Gibt die Breite des GUI-Objekts zurück.",
        "en": "Returns width of this GUI object.",
    })

    static GUIComponentGetHeightComment = () => lm({
        "de": "Gibt die Höhe des GUI-Objekts zurück.",
        "en": "Returns height of this GUI object.",
    })

    /**
     * class GuiTextComponent
     */
    static GuiTextComponentClassComment = () => lm({
        "de": "Abstrakte Oberklasse für alle Gui-Komponenten mit Textanteil",
        "en": "Abstract base class for all GUI components that display text",
    })

    static GuiTextComponentSetFontsizeComment = () => lm({
        "de": "Setzt die Schriftgröße des Textes (Einheit: Pixel).",
        "en": "Set fontsize in pixels.",
    })

    static GuiTextComponentGetFontsizeComment = () => lm({
        "de": "Gibt die Schriftgröße zurück.",
        "en": "Returns fontsize.",
    })

    static GuiTextComponentSetTextComment = () => lm({
        "de": "Setzt den Text.",
        "en": "Set text of this component.",
    })

    static GuiTextComponentGetTextComment = () => lm({
        "de": "Gibt den Text zurück.",
        "en": "Returns text of this component.",
    })

    static GuiTextComponentSetStyleComment = () => lm({
        "de": "Setzt die Eigenschaften Fettdruck (bold) und Schrägschrift (italic).",
        "en": "Set style of text (bold, italic).",
    })

    static GuiTextComponentSetTextColor = () => lm({
        "de": "Setzt die Textfarbe. Die Farbe wird als int-Wert gegeben, wobei farbe == 256*256*rot + 256*grün + blau",
        "en": "Set text color. Color is given as int value: color == 256*256*red + 256*green + blue",
    })

    /**
     * interface ChangeListener
     */
    static ChangeListenerInterfaceComment = () => lm({
        "de": "Listener-Interface für GUI-Klassen (Button, TextField, Checkbox, Radiobutton)",
        "en": "Listener interface for GUI classes (Button, TextField, Checkbox, Radiobutton)",
    })

    static ChangeListenerOnChangeComment = () => lm({
        "de": "Wird immer dann aufgerufen, wenn sich das GUI-Objekt verändert hat.",
        "en": "Gets called whenever the GUI-object has changed.",
    })

    /**
     * class Button
     */
    static ButtonClassComment = () => lm({
        "de": "Button, der innerhalb der Grafikausgabe dargestellt werden kann",
        "en": "Button inside graphics pane",
    })

    static ButtonConstructorComment = () => lm({
        "de": "Instanziiert ein neues Button-Objekt. (x, y) sind die Koordinaten der linken oberen Ecke, fontsize die Höhe des Textes in Pixeln.",
        "en": "Creates a new Button object. (x,y) is it's top left corner, fontsize the height of it's caption in pixels.",
    })

    static ButtonCopyComment = () => lm({
        "de": "Erstellt eine Kopie des Button-Objekts und git sie zurück.",
        "en": "Creates a copy of this button and returns it.",
    })

    static ButtonIsDownComment = () => lm({
        "de": `Gibt genau dann true zurück, wenn der Button gerade heruntergedrückt ist.`,
        "en": `Returns true if and only if button currently is pressed down.`,
    })

    /**
     * class CheckBox
     */

    static CheckBoxClassComment = () => lm({
        "de": "Checkbox, die innerhalb der Grafikausgabe dargestellt werden kann",
        "en": "Checkbox inside graphics pane",
    })

    static CheckBoxConstructorComment = () => lm({
        "de": "Instanziiert ein neues CheckBox-Objekt. (x, y) sind die Koordinaten der linken oberen Ecke, fontsize die Höhe des Textes in Pixeln.",
        "en": "Creates a new CheckBox object. (x,y) is it's top left corner, fontsize the height of it's caption in pixels.",
    })

    static CheckBoxCopyComment = () => lm({
        "de": "Erstellt eine Kopie der CheckBox.",
        "en": "Creates a copy of this CheckBox.",
    })

    static CheckBoxSetCrossColorComment = () => lm({
        "de": "Setzt die Farbe des Kreuzchens. Die Farbe wird als int-Wert gegeben, wobei farbe == 256*256*rot + 256*grün + blau",
        "en": "Sets color of cross. Color is given as int value: color = 256<*256*red + 256*green + blue.",
    })

    static CheckBoxSetCheckedComment = () => lm({
        "de": "Setzt den Zustand der Checkbox: angekreuzt bzw. nicht angekreuzt",
        "en": "Sets state checked/unchecked of this checkbox.",
    })

    static CheckBoxIsCheckedComment = () => lm({
        "de": "Gibt genau dann true zurück, falls die Checkbox angekreuzt ist.",
        "en": "Returns true if and only if this checkbox is checked.",
    })


    /**
     * Radiobutton class
     */

    static RadiobuttonClassComment = () => lm({
        "de": "Radiobutton, der innerhalb der Grafikausgabe dargestellt werden kann",
        "en": "Radiobutton inside graphics pane",
    })

    static RadiobuttonConstructorComment = () => lm({
        "de": "Instanziiert ein neues Radiobutton-Objekt. (x, y) sind die Koordinaten der linken oberen Ecke, fontsize die Höhe des Textes in Pixeln.",
        "en": "Creates a new Radiobutton object. (x,y) is it's top left corner, fontsize the height of it's caption in pixels.",
    })

    static RadiobuttonCopyComment = () => lm({
        "de": "Erstellt eine Kopie des Radiobutton.",
        "en": "Creates a copy of this Radiobutton.",
    })

    static RadiobuttonGetIndexComment = () => lm({
        "de": "Gibt den Index des Radiobuttons zurück.",
        "en": "Returns this radiobutton's index.",
    })

    static RadiobuttonGetIndexOfSelectedRadiobuttonComment = () => lm({
        "de": "Sind mehrere Radiobuttons mittels connectTo logisch verbunden, so ist genau einer davon selektiert. Diese Methode gibt den Index dieses selektierten Radiobuttons zurück.",
        "en": "If there are several radiobuttons grouped together via method connectTo then this method returns the selected radiobutton's index.",
    })

    static RadiobuttonGetTextOfSelectedRadiobuttonComment = () => lm({
        "de": "Sind mehrere Radiobuttons mittels connectTo logisch verbunden, so ist genau einer davon selektiert. Diese Methode gibt den Text dieses selektierten Radiobuttons zurück.",
        "en": "If there are several radiobuttons grouped together via method connectTo then this method returns the selected radiobutton's text.",
    })

    static RadiobuttonSetIndexComment = () => lm({
        "de": "Setzt den Index des Radiobuttons.",
        "en": "Set this radiobutton's index.",
    })

    static RadiobuttonSetDotColorComment = () => lm({
        "de": "Setzt die Farbe des Punktes. Die Farbe wird als int-Wert gegeben, wobei farbe == 256*256*rot + 256*grün + blau",
        "en": "Sets dot color of this radiobutton. Color is given as int-value: color = 256*256*red + 256*green + blue",
    })

    static RadiobuttonConnectToComment = () => lm({
        "de": "Verbindet diesen Radiobutton logisch mit den anderen Radiobuttons. Wird anschließend auf einen davon geklickt, so wird dieser selektiert, die anderen deselektiert.",
        "en": "Connects this radiobutton with given radiobuttons to a radiobutton group. If you click at one of them subsequently then all others get deselected so that only one of them is selected at any given time.",
    })

    static RadiobuttonIsSelectedComment = () => lm({
        "de": "Gibt genau dann true zurück, falls die RadioButton selektiert ist.",
        "en": "Returns true if and only if this radiobutton is selected.",
    })

    static RadiobuttonSelectComment = () => lm({
        "de": "Selektiert diesen Radiobutton und deselektiert alle via connectTo mit ihm verbundenen Radiobuttons.",
        "en": "Selects this Radiobutton and deselects all Radiobuttons in same group as this one.",
    })

    /**
     * class Textfield
     */

    static TextfieldClassComment = () => lm({
        "de": "Textfeld, das innerhalb der Grafikausgabe dargestellt werden kann",
        "en": "Textfield inside graphic panel",
    })

    static TextfieldConstructorComment = () => lm({
        "de": "Instanziiert ein neues TextField-Objekt. (x, y) sind die Koordinaten der linken oberen Ecke, fontsize die Höhe des Textes in Pixeln.",
        "en": "Creates a new Textfield. (x, y) is it's top left edge, fontsize it's text height in pixels.",
    })

    static TextfieldCopyComment = () => lm({
        "de": "Erzeugt eine Kopie des Textfield-Objekts",
        "en": "Creates a clone of this Textfield object",
    })

    static TextfieldSetPaddingComment = () => lm({
        "de": "'Setzt den Innenabstand (padding) des Textes zum umgebenden Rechteck.",
        "en": "Sets the padding between text and surrounding rectangle.",
    })

    static TextfieldGetTextComment = () => lm({
        "de": "Gibt den Inhalt des Textfeldes zurück.",
        "en": "Returns content of this Textfield object.",
    })

    /**
     *  class Sound
     */

    static SoundClassComment = () => lm({
        "de": "Klasse mit statischen Methoden und statischen Konstanten zur Ausgabe von Sound",
        "en": "Class with static methods and static constants to play sound.",
    })

    static SoundGetVolumeComment = () => lm({
        "de": "Gibt die aktuelle Mikrofonlautstärke zurück. Beim ersten Aufruf muss der Benutzer dem Browser die Erlaubnis zur Benutzung des Mikrofons geben. Solange dies noch nicht erfolgt ist, gibt die Funktion den Wert -1 zurück.",
        "en": "Returns current microphone level.",
    })

    static SoundPlaySoundComment = () => lm({
        "de": "Spielt einen Sound ab. Die Möglichen Sounds sind als statische Variablen der Klasse Sound hinterlegt. Tippe als Parameter also Sound gefolgt von einem Punkt ein, um eine Auswahl zu sehen!",
        "en": "Plays given sound. Possible sounds are given by static fields of Sound class.",
    })

    static SoundStopAllSoundsComment = () => lm({
        "de": "Stoppt alle Sounds, die gerade abgespielt werden.",
        "en": "Stops all sounds which are playing.",
    })

    static SoundOwnSoundComment = () => lm({
        "de": "Eigener Sound dieses Workspaces",
        "en": "Own sound of this workspace",
    })

    /**
     * FileNotFoundException
     */
    static FileNotFoundExceptionComment = (filename: string) => lm({
        "de": "Konnte die Datei '" + filename + "' nicht finden.",
        "en": "File not found: '" + filename + "'",
    })

    /**
     * class Files
     */
    static FilesClassComment = () => lm({
        "de": "Klasse mit statischen Methoden zum Lesen/Schreiben von Dateien.",
        "en": "Class with static methods to read/write files.",
    })

    static FilesReadComment = () => lm({
        "de": "Gibt den Inhalt der Workspacedatei zurück.",
        "en": "Returns content of workspace file with given filename.",
    })

    static FilesWriteComment = () => lm({
        "de": "Schreibt den Text in die Workspacedatei.",
        "en": "Erases workspace file and then writes given text into it.",
    })

    static FilesAppendComment = () => lm({
        "de": "Fügt den Text hinten an die Workspacedatei an.",
        "en": "Appends given text to workspace file.",
    })

    /**
     * JsonElement
     */
    static JsonElementClassComment = () => lm({
        "de": "Repräsentiert einen Knoten in einem Json-Objektbaum.",
        "en": "Represents a single node inside a json object tree.",
    })

    static JsonElementGetTypeComment = () => lm({
        "de": 'Gibt den Typ des Json-Elements zurück. Mögliche Werte sind "string", "number", "array", "boolean" und "object".',
        "en": 'Returns the type of this Json-Element. Possible values are "string", "number", "array", "boolean" and "object".',
    })

    static JsonElementGetArrayValuesComment = () => lm({
        "de": "Falls das Json-Element ein Array ist, gibt diese Funktion es als Array von Json-Elementen zurück, andernfalls wirft sie eine Exception.",
        "en": "If this Json element is an array, this method returns the corresponding array of json elements, otherwise it throws an Exception.",
    })

    static JsonElementNoArrayException = () => lm({
        "de": "Das Json-Element ist kein Array, daher kann getArrayValues() kein Array zurückgeben.",
        "en": "This json element is no array, therefore getArrayValues() cannot return an array of json elements.",
    })

    static JsonElementNoObjectException = () => lm({
        "de": "Das Json-Element ist kein Objekt, daher kann getAttributeValue() keinen Attributwert zurückgeben.",
        "en": "This json element is no object, therefore getAttributeValue() cannot return an attribute value.",
    })

    static JsonElementGetAttributeValueComment = () => lm({
        "de": "Falls das Json-Element ein Objekt ist, gibt diese Funktion den Wert seines Attributs mit dem übergebenen Bezeichner als JsonElement zurück.",
        "en": "If this json element is an object, this method returns the value of it's field with given identifier.",
    })

    static JsonElementGetAsStringComment = () => lm({
        "de": "Gibt den String-Wert des JSon-Elements zurück.",
        "en": "Returns string-value of this json element.",
    })

    static JsonElementNoStringExceptionComment = () => lm({
        "de": "Das Json-Element ist kein String, daher kann getAsString() keinen Wert zurückgeben.",
        "en": "This json element is no string, therefore method getAsString() cannot return a string value.",
    })

    static JsonElementGetAsIntComment = () => lm({
        "de": "Gibt den int-Wert des JSon-Elements zurück.",
        "en": "Returns int value of this json element.",
    })

    static JsonElementNoIntValueException = () => lm({
        "de": "Das Json-Element ist keine Zahl, daher kann getAsInt() keinen Wert zurückgeben.",
        "en": "This json element is no number, therefore getAsInt() cannot return an int value.",
    })

    static JsonElementToJsonComment = () => lm({
        "de": "Gibt den Wert des Json-Elements als Json-codierten String zurück.",
        "en": "Returns value of this json element as json encoded string.",
    })

    static JsonElementGetAsDoubleComment = () => lm({
        "de": "Gibt den double-Wert des JSon-Elements zurück.",
        "en": "Returns double value of this json element.",
    })

    static JsonElementNoDoubleException = () => lm({
        "de": "Das Json-Element ist keine Zahl, daher kann getAsDouble() keinen Wert zurückgeben.",
        "en": "This json element is no number, therefore method getAsDouble() cannot return a double value.",
    })

    static JsonElementGetAsBooleanComment = () => lm({
        "de": "Gibt den boolean-Wert des JSon-Elements zurück.",
        "en": "Returns boolean value of this json element.",
    })

    static JsonElementNoBooleanException = () => lm({
        "de": "Das Json-Element ist kein boolescher Wert, daher kann getAsBoolean() keinen Wert zurückgeben.",
        "en": "This json element is no boolean value, therefore method getAsBoolean() cannot return a boolean value.",
    })

    static JsonElementGetAttributeIdentifiersComment = () => lm({
        "de": "Falls das Json-Element ein Objekt ist, gibt diese Funktion ein Array mit seinen Attributbezeichnern zurück.",
        "en": "If this json element is an object, this method returns an array with it's field identifiers.",
    })

    static JsonElementGetAttributeIdentifiersException = () => lm({
        "de": "Das Json-Element ist kein Objekt, daher kann diese Methode kein Array von Attributbezeichnern liefern.",
        "en": "This json element is no object, therefore this method cannot return an array with field identifiers.",
    })

    /**
     * class HttpHeader
     */
    static HttpHeaderComment = () => lm({
        "de": "Ein Http-Header ist ein Schlüssel-Wert-Paar (key-value-pair).",
        "en": "A Http-header is a key-value-pair.",
    })

    static HttpHeaderKeyComment = () => lm({
        "de": "Schlüssel (key) des Http-Headers",
        "en": "key of this header",
    })

    static HttpHeaderValueComment = () => lm({
        "de": "Wert (value) des Http-Headers",
        "en": "value of this header",
    })

    /**
     * class JsonParser
     */

    static JsonParserClassComment = () => lm({
        "de": "Parst Json-Code und gibt ihn als Objektbaum zurück.",
        "en": "Parses Json-code and builds object tree.",
    })

    static JsonParserParseComment = () => lm({
        "de": "Wandelt einen Json-String in einen Objektbaum um.",
        "en": "Transforms Json-string to object tree.",
    })

    static JsonParserParseException = (error: string) => lm({
        "de": "Fehler beim Parsen des Json-Strings: " + error,
        "en": "Error parsing json-string: " + error,
    })

    /**
     * class HttpRequest
     */
    static HttpRequestClassComment = () => lm({
        "de": "Ein Objekt der Klasse HttpRequest umfasst die URI, den Header und die Daten eines Http-Requests.",
        "en": "An object of class HttpRequest consists of URI, Header and data (body).",
    })

    static HttpRequestConstructorComment = () => lm({
        "de": "Instanziiert ein neues HttpRequest-Objekt.",
        "en": "Creates a new HttpRequest-object.",
    })

    static HttpRequestUriComment = () => lm({
        "de": "Legt die URI des Requests fest. Gibt ein HttpRequest-Objekt zurück (zum method-chaining).",
        "en": "Sets the URI of this request. Returns a HttpRequest-object for method chaining.",
    })


    static HttpRequestHeaderComment = () => lm({
        "de": "Fügt dem Request einen Header hinzu.",
        "en": "Adds a header to this request.",
    })

    static HttpRequestPOSTComment = () => lm({
        "de": "Setzt die Request-Methode auf POST und fügt dem Request die übergebenen Daten hinzu.",
        "en": "Sets request method to POST and adds given data to this request.",
    })

    static HttpRequestGETComment = () => lm({
        "de": "Setzt die Request-Methode auf GET.",
        "en": "Sets request method to GET.",
    })


    /**
     * class HttpResponse
     */
    static HttpResponseClassComment = () => lm({
        "de": "Ein Objekt der Klasse HttpResponse umfasst den Statuscode, die Header und den Body (d.h. die Daten) eines http-Response.",
        "en": "An object of class HttpResponse consists of status code, headers and body (that is: data) of an http-response.",
    })

    static HttpResponseUriComment = () => lm({
        "de": "Gibt die URI des Responses zurück.",
        "en": "Returns the URI of this response.",
    })

    static HttpResponseBodyComment = () => lm({
        "de": "Gibt den Body dieses Responses zurück.",
        "en": "Returns the body of this response.",
    })

    static HttpResponseStatusCodeComment = () => lm({
        "de": "Gibt den Statuscode dieses Responses zurück.",
        "en": "Returns the status code of this response.",
    })

    static HttpResponseStatusTextComment = () => lm({
        "de": "Gibt den den http-Status dieses Responses in Textform zurück.",
        "en": "Returns the status of this response as text (string).",
    })

    static HttpResponseRequestComment = () => lm({
        "de": "Gibt das Request-Objekt zurück, das diesen Response zur Folge hatte.",
        "en": "Returns the request-object which lead to this response.",
    })

    static HttpResponseHeadersComment = () => lm({
        "de": "Gibt die Header dieses Responses zurück.",
        "en": "Returns the headers of this response.",
    })


    static HttpClientComment = () => lm({
        "de": "Ein Objekt der Klasse HttpClient kann Http-Requests senden.",
        "en": "An object of class HttpClient can send HTTP-requests.",
    })

    static HttpClientSendComment = () => lm({
        "de": "Sendet den Request an den Server.",
        "en": "Sends request to server.",
    })

    static HttpClientConstructorComment = () => lm({
        "de": "Instanziiert ein neues HttpClient-Objekt.",
        "en": "Creates a new HttpClient-object.",
    })

    /**
     * class URLEncoder
     */
    static URLEncoderClassComment = () => lm({
        "de": "Klasse mit einer statischen Methode zum Encodieren von URLs.",
        "en": "Class with static methods to encode URLs",
    })

    static URLEncoderEncodeComment = () => lm({
        "de": "Encodiert eine URL gemäß RFC3986.",
        "en": "Encodes URL as described in RFC3986.",
    })

    /**
     * class WebSocket
     */
    static WebSocketClassComment = () => lm({
        "de": "Ein Objekt der Klasse WebSocket kann Daten über das Internet senden und empfangen. Um die Klasse benutzen zu können, musst Du eine eigene Klasse schreiben, die die Klasse WebSocket erweitert und die Methoden onConnect, onMessage, onOtherClientConnected und onOtherClientDisconnected überschreibt.",
        "en": "An Object of class WebSocket can send/receive data over the internet. To use this class you have to write your own class extending this one. By overwriting methods onConnect, onMessage, onOtherClientConnected and onOtherClientDisconnected you can react to these events.",
    })

    static WebSocketConstructorComment = () => lm({
        "de": "Instanziiert ein neues WebSocket-Objekt.",
        "en": "Creates a new WebSocket object.",
    })

    static WebSocketOpenComment = () => lm({
        "de": `Startet die Verbindung mit dem Server. Den SessionCode kannst Du frei wählen. Mit allen anderen Clients, die eine Verbindung mit demselben SessionCode aufbauen, kannst Du anschließend Daten austauschen. Auch der Nickname ist frei wählbar. Er ist für alle anderen Clients sichtbar.`,
        "en": `Starts the connection to the server. You can freely choose the session code. You can then exchange data with all other clients that establish a connection with the same session code. The nickname can also be freely chosen. It is visible to all other clients.`,
    })

    static WebSocketSendToAllComment = () => lm({
        "de": `Sendet Daten (message) an alle anderen Clients. Den messageType kannst Du frei wählen. Die empfangenden Clients bekommen ihn zusammen mit den Daten übermittelt. Tipp: Du kannst auch Objekte senden, musst sie dazu aber vorher serialisieren, d.h. mithilfe der Methode toJson in eine Zeichenkette verwandeln.`,
        "en": `Sends data (message) to all other clients. You can freely choose the message type. The receiving clients receive it together with the data. Tip: You can also send objects, but you have to serialize them first, i.e. convert them into a string using the toJson method.`,
    })

    static WebSocketFindClientsComment = () => lm({
        "de": `Sucht die übergebene Anzahl von "kontaktbereiten" Clients, d.h. solchen Clients, die exakt dieselbe Suchanfrage abgegeben haben. Findet der Server die Clients, so ruft er bei allen beteiligten Clients onClientsFound auf.`,
        "en": `Searches for the number of "ready to contact" clients, i.e. those clients that have submitted exactly the same search query. If the server finds the clients, it calls onClientsFound for all clients involved.`,
    })

    static WebSocketFindClientsByNicknamesComment = () => lm({
        "de": `Sucht die Clients mit den angegebenen Nicknames. Haben sie eine entsprechende Suchanfrage (d.h. dieselben Nicknames) abgegeben, so so ruft der Server bei allen beteiligten Clients onClientsFound auf.`,
        "en": `Searches for the clients with the specified nicknames. If you have submitted a corresponding search query (i.e. the same nickname), the server calls onClientsFound for all clients involved.`,
    })

    static WebSocketFindClientComment = () => lm({
        "de": `Sucht den Client mit dem angegebenen Nickname. Hat er eine entsprechende Suchanfrage (d.h. mit dem Nickname DIESES clients) abgegeben, so so ruft der Server bei beiden Clients onClientsFound auf.`,
        "en": `Searches for the client with the specified nickname. If he has submitted a corresponding search query (i.e. with the nickname THIS client), the server calls onClientsFound for both clients.`,
    })

    static WebSocketCloseComment = () => lm({
        "de": `Beendet die Verbindung. Bei allen anderen Clients, die sich mit derselben sessionId verbunden haben, wird daraufhin die Methode onOtherClientDisconnected aufgerufen.`,
        "en": `Terminates the connection. The onOtherClientDisconnected method is then called for all other clients that have connected with the same sessionId.`,
    })

    static WebSocketGetOtherClientsComment = () => lm({
        "de": `Gibt alle bisher bei der selben Session angemeldeten Clients zurück.`,
        "en": `Returns an Array of all clients connected to the same session.`,
    })

    static WebSocketOnOpenComment = () => lm({
        "de": `Wird aufgerufen, sobald die Verbindung mit dem Server zustandegekommen ist.`,
        "en": `Is called as soon as the connection to the server has been established.`,
    })

    static WebSocketOnCloseComment = () => lm({
        "de": `Wird aufgerufen, nachdem die Verbindung geschlossen wurde.`,
        "en": `This method is called after connection had been closed.`,
    })

    static WebSocketOnMessageComment = () => lm({
        "de": `Wird immer dann aufgerufen, wenn eine Nachricht eines anderen Clients empfangen wurde.`,
        "en": `Called whenever a message from another client has been received.`,
    })

    static WebSocketOnOtherClientDisconnectedComment = () => lm({
        "de": `Wird immer dann aufgerufen, wenn ein anderer Client unter Nutzung desselben sessionCodes die Verbindung mit dem Server beendet hat.`,
        "en": `Is always called when another client using the same sessionCode has terminated the connection to the server.`,
    })

    static WebSocketOnOtherClientConnectedComment = () => lm({
        "de": `Wird immer dann aufgerufen, wenn ein anderer Client unter Nutzung desselben sessionCodes die Verbindung mit dem Server öffnet.`,
        "en": `Is always called when another client using the same sessionCode connects to the server.`,
    })

    static WebSocketOnClientsFoundComment = () => lm({
        "de": `Wird aufgerufen, wenn die durch die Methoden findClient bzw. findClients zuvor gesuchten Clients gefunden wurden.`,
        "en": `Called when the clients previously searched for by the findClient or findClients methods have been found.`,
    })

    static WebSocketFunctionalityNotInEmbeddedModeException = () => lm({
        "de": `Die Netzwerkfunktionalitäten stehen nur eingeloggten Nutzern in der Entwicklungsumgebung zur Verfügung und können daher leider hier nicht ausprobiert werden.`,
        "en": `The network functionalities are only available to logged in users at www.online-ide.de and therefore unfortunately cannot be tried out here.`,
    })

    static WebSocketCommunicationError = () => lm({
        "de": `Kommunikationsfehler beim WebSocket: `,
        "en": `The WebSocket object had a communication error: `,
    })

    /**
     * class WebSocketClient
     */
    static WebSocketClientClassComment = () => lm({
        "de": "Ein Objekt der Klasse WebSocketClient repräsentiert einen anderen Rechner, mit dem dieser Rechner über den WebSocket in Kontakt steht.",
        "en": "An Object of class WebSocketClient represents an other ",
    })

    static WebSocketClientSendComment = () => lm({
        "de": "Sendet Daten (message) an diesen Client. Den messageType kannst Du frei wählen. Die client bekommt ihn zusammen mit den Daten übermittelt. Tipp: Du kannst auch Objekte senden, musst sie dazu aber vorher serialisieren, d.h. mithilfe der Methode toJson in eine Zeichenkette verwandeln.",
        "en": "Sends data (message) to this client. You may choose messageType freely. Receiving client gets it along with the sent data. Hint: You may send objects if you serialize them beforehand by calling toJSon on them. This creates a string representing this object.",
    })

    static WebSocketClientSetUserDataComment = () => lm({
        "de": "Mit dieser Methode kannst Du beliebige Objektreferenzen in diesem WebSocketClient-Objekt speichern. Den Schlüssel kannst Du dabei frei wählen und später nutzen, um den Wert durch die Methode getUserData wieder zu holen.",
        "en": "This method lets you save arbitrary object references alongside this WebSocketClient-object. You may choose the key freely and use it later on to retrieve the value by calling getUserData.",
    })

    static WebSocketClientGetUserDataComment = () => lm({
        "de": "Mit dieser Methode kannst Du eine Objektreferenz erhalten, die Du zuvor mit der Methode setUserData gespeichert hast. Bemerkung1: Diese Methode entfernt die Objekreferenz nicht aus dem WebSocketClient-Objekt. Bemerkung2: Damit Du alle Methoden des erhaltenen Objekts aufrufen kannst, musst Du dem Computer mitteilen, von welcher Klasse es ist ('casten'). Das geht für die Klasse MeineNutzerDaten bspw. so: MeineNutzerDaten mnd = (MeineNutzerDaten)client.getUserData('schlüssel');",
        "en": "Method GetUserData lets you retrieve object references you stored beforehand with method setUserData. Hint: you can cast the object to it's proper data type like so: (String) getUserData(\"key\")",
    })

    static WebSocketClientGetNumberComment = () => lm({
        "de": "Gehört ein Client zu einer mit findClient bzw. findClients gefundenen Gruppe, so erhältst Du mit dieser Methode die 'Rangfolge' dieses Clients in dieser Gruppe. Allen Clients wird dieselbe Rangfolgeordnung vom Server mitgeteilt. So lässt sich bspw. einfach festlegen, welcher Client eine besondere Rolle (Server) in der Gruppe erhalten soll (z.B. Client mit Nummer 1). Bemerkung: Die Nummer ist eine Zahl zwischen 1 und der Anzahl der Clients in der Gruppe.",
        "en": "If this client belongs to a group obtained by method findClient or findClients then you get this client's order with this method. This order is given each client by the server so you get the identical value on every computer.",
    })

    static WebSocketClientGetIndexComment = () => lm({
        "de": "Diese Methode ist veraltet. Benutze stattdessen getNumber.",
        "en": "This method is deprecated. Use getNumber instead.",
    })

    static WebSocketNotInEmbeddedException = () => lm({
        "de": "Die Netzwerkfunktionalitäten stehen nur eingeloggten Nutzern in der Entwicklungsumgebung zur Verfügung und können daher leider hier nicht ausprobiert werden.",
        "en": "Network functionality doesn't run in embedded mode.",
    })

    /**
     * Class Collections
     */
    static CollectionsClassComment = () => lm({
        "de": "Diese Klasse besteht aus Methoden, die auf Collections operieren oder Collections zurückgeben.",
        "en": "This class consists exclusively of static methods that operate on or return collections. It contains polymorphic algorithms that operate on collections, 'wrappers', which return a new collection backed by a specified collection, and a few other odds and ends.",
    })

    static CollectionsShuffleComment = () => lm({
        "de": "Vertauscht die Elemente der Liste in zufälliger Weise.",
        "en": "Randomly permutes the specified list.",
    })

    static CollectionsSortComparableListComment = () => lm({
        "de": "Sortiert eine Liste von Elementen, die das Interface Comparable implementieren.",
        "en": "Sorts a List of Comparable elements.",
    })

    /**
     * interface queue
     */

    static queueInterfaceComment = () => lm({
        "de": "",
        "en": "",
    })

    static queueRemoveComment = () => lm({
        "de": "Entfernt das Element am Kopf der Liste und gibt es zurück. Führt zum Fehler, wenn die Liste leer ist.",
        "en": "Retrieves and removes the head of this queue.",
    })

    static queuePollComment = () => lm({
        "de": "Entfernt das Element am Kopf der Liste und gibt es zurück. Gibt null zurück, wenn die Liste leer ist.",
        "en": "Retrieves and removes the head of this queue, or returns null if this queue is empty.",
    })

    static queuePeekComment = () => lm({
        "de": "Gibt das Element am Kopf der Liste zurück, entfernt es aber nicht. Gib null zurück, wenn die Liste leer ist.",
        "en": "Retrieves, but does not remove, the head of this queue, or returns null if this queue is empty.",
    })

    static queueOfferComment = () => lm({
        "de": "Fügt ein Element hinten an die Liste an. Gibt true zurück, wenn das Element eingefügt werden konnte, ansonsten false.",
        "en": "Inserts the specified element into this queue if it is possible to do so immediately without violating capacity restrictions. When using a capacity-restricted queue, this method is generally preferable to add(E), which can fail to insert an element only by throwing an exception.",
    })

    /**
     * interface dequeue
     */

    static dequeInterfaceComment = () => lm({
        "de": "Interface für Liste mit zweiseitigem Zugriff (insbesondere Anfügen an beiden Enden). Der Name steht für 'double ended queue' und wird meist 'deck' ausgesprochen.",
        "en": `A linear collection that supports element insertion and removal at both ends. The name deque is short for "double ended queue" and is usually pronounced "deck"`,
    })

    static dequeRemoveFirstOccurrenceComment = () => lm({
        "de": "Löscht das erste Vorkommen des Objekts. Gibt true zurück, wenn die Liste dadurch verändert wurde.",
        "en": "Removes the first occurrence of the specified element from this deque.",
    })

    static dequeRemoveLastOccurrenceComment = () => lm({
        "de": "Löscht das letzte Vorkommen des Objekts. Gibt true zurück, wenn die Liste dadurch verändert wurde.",
        "en": "Removes the last occurrence of the specified element from this deque.",
    })

    static dequeAddFirstComment = () => lm({
        "de": "Fügt das Element am Anfang der Liste ein.",
        "en": "Inserts the specified element at the front of this deque.",
    })

    static dequeAddLastComment = () => lm({
        "de": "Fügt das Element am Ende der Liste ein.",
        "en": "Inserts the specified element at the end of this deque.",
    })

    static dequeRemoveFirstComment = () => lm({
        "de": "Entfernt das Element am Anfang der Liste und gibt es zurück. Führt zum Fehler, wenn die Liste leer ist.",
        "en": "Retrieves and removes the first element of this deque.",
    })

    static dequeRemoveLastComment = () => lm({
        "de": "Entfernt das Element am Ende der Liste und gibt es zurück. Führt zum Fehler, wenn die Liste leer ist.",
        "en": "Retrieves and removes the last element of this deque.",
    })

    static dequePeekFirstComment = () => lm({
        "de": "Gibt das Element am Anfang der Liste zurück, entfernt es aber nicht. Gib null zurück, wenn die Liste leer ist.",
        "en": "Retrieves, but does not remove, the first element of this deque, or returns null if this deque is empty.",
    })

    static dequePeekLastComment = () => lm({
        "de": "Gibt das Element am Ende der Liste zurück, entfernt es aber nicht. Gib null zurück, wenn die Liste leer ist.",
        "en": "Retrieves, but does not remove, the last element of this deque, or returns null if this deque is empty.",
    })

    static dequePushComment = () => lm({
        "de": "Fügt das Element am Ende der Liste hinzu.",
        "en": "Pushes an element onto the stack represented by this deque (in other words, at the head of this deque).",
    })

    static dequePopComment = () => lm({
        "de": "Gibt das Element am Ende der Liste zurück und entfernt es von der Liste. Erzeugt einen Fehler, wenn die Liste leer ist.",
        "en": "Pops an element from the stack represented by this deque.",
    })

    static dequeDescendingIteratorComment = () => lm({
        "de": "Gibt einen Iterator über die Elemente dieser Collection zurück, der die Liste in umgekehrter Reihenfolge (Ende -> Anfang) durchläuft.",
        "en": "Returns an iterator over the elements in this deque in reverse sequential order.",
    })

    /**
     * class LinkedList
     */
    static linkedListConstructorComment = () => lm({
        "de": "Erzeugt eine neue, leere LinkedList.",
        "en": "Creates a new empty LinkedList.",
    })

    static linkedListIsEmptyError = () => lm({
        "de": "Die Liste ist leer, daher kann kein Element entnommen werden.",
        "en": "Empty list, therefore you can't remove an element from it.",
    })

    /**
     * class PriorityQueue
     */
    static priorityQueueClassComment = () => lm({
        "de": "Warteschlange, die ihre Elemente nach Priorität ordnet: Am Kopf steht immer das kleinste Element (gemäß der natürlichen Ordnung der Elemente oder gemäß dem Comparator, der dem Konstruktor übergeben wurde). Elemente gleicher Priorität werden in der Reihenfolge entnommen, in der sie eingefügt wurden. iterator(), toArray() und toString() liefern die Elemente in Prioritätsreihenfolge. null-Elemente sind nicht erlaubt.",
        "en": "A queue that orders its elements by priority: its head is always the least element with respect to the elements' natural ordering or to the Comparator passed to the constructor. Elements of equal priority are retrieved in insertion order. iterator(), toArray() and toString() return the elements in priority order. null elements are not permitted.",
    })

    static priorityQueueConstructorComment = () => lm({
        "de": "Erzeugt eine neue, leere PriorityQueue, die ihre Elemente nach ihrer natürlichen Ordnung anordnet. Die Elemente müssen dazu das Interface Comparable implementieren (String, Integer, Double, ... tun das bereits).",
        "en": "Creates an empty PriorityQueue that orders its elements according to their natural ordering. The elements have to implement interface Comparable (String, Integer, Double, ... already do).",
    })

    static priorityQueueConstructorCollectionComment = () => lm({
        "de": "Erzeugt eine neue PriorityQueue, die alle Elemente der übergebenen Collection enthält. Ist die Collection selbst eine PriorityQueue, so wird deren Comparator übernommen, ansonsten werden die Elemente nach ihrer natürlichen Ordnung angeordnet.",
        "en": "Creates a PriorityQueue containing the elements of the specified collection. If the collection is a PriorityQueue itself, its comparator is used, otherwise the elements are ordered according to their natural ordering.",
    })

    static priorityQueueConstructorComparatorComment = () => lm({
        "de": "Erzeugt eine neue, leere PriorityQueue, die ihre Elemente mithilfe des übergebenen Comparators anordnet. Am Kopf der Warteschlange steht das Element, das laut Comparator das kleinste ist.",
        "en": "Creates an empty PriorityQueue that orders its elements according to the specified comparator. The head of the queue is the least element with respect to the comparator.",
    })

    static priorityQueueAddComment = () => lm({
        "de": "Fügt das Element gemäß seiner Priorität in die Warteschlange ein und gibt true zurück. Elemente gleicher Priorität werden hinter den bereits vorhandenen eingeordnet.",
        "en": "Inserts the specified element into this priority queue according to its priority and returns true. Elements of equal priority are placed behind the ones already present.",
    })

    static priorityQueuePeekComment = () => lm({
        "de": "Gibt das Element mit der höchsten Priorität (d.h. das kleinste Element) zurück, ohne es zu entfernen. Gibt null zurück, wenn die Warteschlange leer ist.",
        "en": "Retrieves, but does not remove, the head (i.e. the least element) of this queue, or returns null if this queue is empty.",
    })

    static priorityQueuePollComment = () => lm({
        "de": "Entfernt das Element mit der höchsten Priorität (d.h. das kleinste Element) und gibt es zurück. Gibt null zurück, wenn die Warteschlange leer ist.",
        "en": "Retrieves and removes the head (i.e. the least element) of this queue, or returns null if this queue is empty.",
    })

    static priorityQueueRemoveHeadComment = () => lm({
        "de": "Entfernt das Element mit der höchsten Priorität (d.h. das kleinste Element) und gibt es zurück. Wirft eine NoSuchElementException, wenn die Warteschlange leer ist.",
        "en": "Retrieves and removes the head (i.e. the least element) of this queue. Throws a NoSuchElementException if this queue is empty.",
    })

    static priorityQueueElementComment = () => lm({
        "de": "Gibt das Element mit der höchsten Priorität (d.h. das kleinste Element) zurück, ohne es zu entfernen. Wirft eine NoSuchElementException, wenn die Warteschlange leer ist.",
        "en": "Retrieves, but does not remove, the head (i.e. the least element) of this queue. Throws a NoSuchElementException if this queue is empty.",
    })

    static priorityQueueIteratorComment = () => lm({
        "de": "Gibt einen Iterator zurück, der die Elemente in Prioritätsreihenfolge durchläuft (beginnend mit dem kleinsten Element).",
        "en": "Returns an iterator over the elements in this queue in priority order (starting with the least element).",
    })

    static priorityQueueToArrayComment = () => lm({
        "de": "Gibt ein Array zurück, das alle Elemente der Warteschlange in Prioritätsreihenfolge enthält.",
        "en": "Returns an array containing all of the elements in this queue in priority order.",
    })

    static priorityQueueNullElementException = () => lm({
        "de": "Eine PriorityQueue kann keine null-Elemente enthalten.",
        "en": "A PriorityQueue can't contain null elements.",
    })

    static priorityQueueIsEmptyException = () => lm({
        "de": "Die PriorityQueue ist leer, daher gibt es kein Element mit höchster Priorität.",
        "en": "The PriorityQueue is empty, so there is no head element.",
    })

    static priorityQueueIteratorNoMoreElementsException = () => lm({
        "de": "Der Iterator hat bereits alle Elemente der PriorityQueue geliefert.",
        "en": "The iterator has already returned all elements of the PriorityQueue.",
    })

    static priorityQueueNotComparableException = (className: string) => lm({
        "de": `Die Klasse ${className} implementiert nicht das Interface Comparable. Übergib dem Konstruktor der PriorityQueue einen Comparator oder lass die Klasse ${className} das Interface Comparable<${className}> implementieren.`,
        "en": `Class ${className} doesn't implement interface Comparable. Pass a Comparator to the constructor of PriorityQueue or let class ${className} implement Comparable<${className}>.`,
    })

    static priorityQueueIncomparableTypesException = (className1: string, className2: string) => lm({
        "de": `Objekte der Klassen ${className1} und ${className2} können nicht miteinander verglichen werden.`,
        "en": `Objects of classes ${className1} and ${className2} can't be compared to each other.`,
    })

    static priorityQueueAddAllToItselfException = () => lm({
        "de": "Eine PriorityQueue kann nicht zu sich selbst hinzugefügt werden.",
        "en": "A PriorityQueue can't be added to itself.",
    })

    /**
     * interface Map
     */
    static mapInterfaceComment = () => lm({
        "de": "Eine Map ist ein Schlüssel-Wert-Speicher (key-value store). Eine Map kann keinen Schlüssel mehrfach enthalten.",
        "en": "An object that maps keys to values. A map cannot contain duplicate keys; each key can map to at most one value.",
    })

    static mapSizeComment = () => lm({
        "de": "Gibt die Anzahl der Schlüssel-Wert-Paare der Map zurück.",
        "en": "Returns the number of key-value mappings in this map.",
    })

    static mapIsEmptyComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn die Map keine Schlüssel-Wert-Paare enthält.",
        "en": "Returns true if this map contains no key-value mappings.",
    })

    static mapContainsValueComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn die Map den Wert enthält.",
        "en": "Returns true if this map maps one or more keys to the specified value. More formally, returns true if and only if this map contains at least one mapping to a value v such that Objects.equals(value, v). This operation will probably require time linear in the map size for most implementations of the Map interface.",
    })

    static mapContainsKeyComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn die Map zum Schlüssel key einen Wert enthält.",
        "en": "Returns true if this map contains a mapping for the specified key.",
    })

    static mapGetComment = () => lm({
        "de": "Gibt den Wert zum Schlüssel key zurück. Gibt null zurück, falls die Map zum Schlüssel key keinen Wert enthält.",
        "en": "Returns the value to which the specified key is mapped, or null if this map contains no mapping for the key. \nMore formally, if this map contains a mapping from a key k to a value v such that Objects.equals(key, k), then this method returns v; otherwise it returns null.",
    })

    static mapPutComment = () => lm({
        "de": "Speichert das key-value pair in der Map. Falls zum key vorher schon ein Value gespeichert war, wird dieser zurückgegeben. In der Map wird er dann durch den neuen Value überschrieben. Falls es zum key noch keinen value in der Map gab, wird null zurückgegeben.",
        "en": "Associates the specified value with the specified key in this map (optional operation). If the map previously contained a mapping for the key, the old value is replaced by the specified value. Returns the previous value associated with key, or null if there was no mapping for key.",
    })

    static mapClearComment = () => lm({
        "de": "Entfernt alle Schlüssel-Wert-Paare aus der Map.",
        "en": "Removes all of the mappings from this map",
    })

    static mapForeachComment = () => lm({
        "de": "Führt die angegebene Aktion für jedes Schlüssel-Wert-Paar dieser Map aus.",
        "en": "Performs the given action for each key-value pair in this map until all entries have been processed.",
    })

    static mapValuesComment = () => lm({
        "de": "Gibt eine Collection zurück, die alle Werte der Map enthält (ggf. auch mehrfach).",
        "en": "Returns a Collection containing all values of this map.",
    })

    static mapKeySetComment = () => lm({
        "en": "Returns a Set containing all keys of this map.",
        "de": "Gibt ein Set zurück, das alle Schlüssel dieser Map enthält.",
    })

    static mapRemoveComment1 = () => lm({
        "en": "Removes the mapping for a key from this map if it is present (optional operation). Returns the previous value associated with key, or null if there was no mapping for key.",
        "de": "Entfernt das Mapping für den gegebenen Schlüssel (falls vorhanden). Gibt ggf. den zu diesem Schlüssel gespeicherten Wert zurück oder null, falls zum Schlüssel kein Wert gespeichert war.",
    })

    static mapRemoveComment2 = () => lm({
        "en": "Removes the entry for the specified key only if it is currently mapped to the specified value. Returns true if the value was removed.",
        "de": "Entfernt das Mapping für den gegebenen Schlüssel falls es vorhanden ist und zum Schlüssel der gegebenen Wert gehört. Gibt genau dann true zurück, wenn ein Schlüssel-Wert-Paar ('Mapping') entfernt wurde.",
    })


    /**
     * Class HashMap
     */
    static hashMapClassComment = () => lm({
        "de": "Map-Klasse mit Zugriffszeit proportional zu log(Anzahl der Elemente)",
        "en": "A mutable hash map providing O(1) lookup.",
    })

    static hashMapConstructorComment = () => lm({
        "de": "Erstellt ein neues HashMap-Objekt",
        "en": "Creates a new HashMap-object.",
    })

    /**
     * Interface Set
     */
    static setInterfaceComment = () => lm({
        "de": "Interface mit Methoden eines Set, d.h. einer Menge, die jedes Element maximal einmal enthält",
        "en": "A collection that contains no duplicate elements.",
    })

    static setContainsComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn das Set das Element enthält.",
        "en": "Returns true if this set contains the specified element.",
    })

    static setContainsAllComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn das Set alle Elemente der übergebenen Collection enthält.",
        "en": "Returns true if this set contains all of the elements of the specified collection.",
    })

    /**
     * Class HashSet
     */
    static hashSetClassComment = () => lm({
        "de": "Set mit konstanter Zugriffszeit",
        "en": "This class implements the Set interface, backed by a hash table (actually a HashMap instance). It makes no guarantees as to the iteration order of the set; in particular, it does not guarantee that the order will remain constant over time. This class permits the null element.",
    })

    static hashSetConstructorComment = () => lm({
        "de": "Erstellt ein neues HashSet-Objekt.",
        "en": "Creates a new HashSet object.",
    })

    /**
     * Class Stack
     */
    static stackClassComment = () => lm({
        "de": "Stack (Stapelspeicher/Kellerspeicher)",
        "en": "Stack implementation using Javascript array",
    })

    static stackConstructorComment = () => lm({
        "de": "Erstellt ein neues, leeres Stack-Objekt.",
        "en": "Creates a new, empty stack object.",
    })

    static stackPushComment = () => lm({
        "de": "Legt ein Element 'oben' auf den Stack.",
        "en": "Pushes an element on top of this stack.",
    })

    static stackPopComment = () => lm({
        "de": "Nimmt ein Element 'von oben' vom Stack.",
        "en": "Pops an element from the top of this stack.",
    })

    static stackPeekComment = () => lm({
        "de": "Gibt das oberste Elements des Stacks zurück ohne es vom Stack zu nehmen.",
        "en": "Returns element at top of this stack without removing it from this stack.",
    })

    static stackEmptyComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn der Stack leer ist.",
        "en": "Returns true if and only if this stack is empty.",
    })

    static stackSearchComment = () => lm({
        "de": "Sucht das Element vom 'Boden' des Stack aus und gibt seinen Index zurück, falls das Element gefunden wurde. Das unterste Element hat Index 0. Falls das Element nicht gefunden wurde, wird -1 zurückgegeben.",
        "en": "Returns the index of the first occurrence of the specified element in this vector, or -1 if this vector does not contain the element.",
    })

    static emptyStackException = () => lm({
        "de": "Der Stack ist leer, daher kann diese Methode nicht aufgerufen werden.",
        "en": "This stack is empty.",
    })

    /**
     * Object3d
     */
    static Object3dClassComment = () => lm({
        "de": "Basisklasse für alle 3d-Objekte",
        "en": "Base class of all 3d objects",
    })


    /**
     * Mesh3d
     */
    static Mesh3dClassComment = () => lm({
        "de": "Basisklasse für alle 3d-Meshes, d.h. Objekte, die aus Dreiecken bestehen.",
        "en": "Base class of all 3d meshes (objects consisting of triangles)",
    })


    /**
     * GraphicsManager
     */
    static GraphicSystemNotAvailableError = (systemOld: string, systemNew: string) => lm({
        "de": "Die Grafikausgabe ist schon in Gebrauch durch " + systemOld + ", daher kann das Grafiksystem " + systemNew + " nicht gestartet werden.",
        "en": "Graphic output is in use by " + systemOld + ", therefore it is not available for " + systemNew + ".",
    })


    /**
     * class DatabaseManager
     */
    static databaseManagerClassComment = () => lm({
        "de": `Über die statische Methode DatabaseManager.getConnection(String code) kann die Verbindung zu einer Datenbank auf www.sql-ide.de aufgebaut werden.`,
        "en": `A connection to a database on www.sql-ide.de can be established using the static method DatabaseManager.getConnection(String code).`,
    })

    static databaseManagerNotInEmbeddedVersionException = () => lm({
        "de": `Verbindung zu einer Datenbank kann nur von www.online-ide.de aus aufgebaut werden.`,
        "en": `You can reach databases at www.sql-ide.de only from the ide in www.online-ide.de.`,
    })

    static databaseManagerGetConnectionComment = () => lm({
        "de": `Baut eine Verbindung mit einer Datenbank auf www.sql-ide.de auf. Gibt ein Connection-Objekt zurück, das diese Verbindung repräsentiert.`,
        "en": `Sets up a connection to a database on www.sql-ide.de. Returns a Connection object representing this connection.`,
    })

    /**
     * class Connection
     */
    static connectionClassComment = () => lm({
        "de": `Ein Connection-Objekt repräsentiert die Verbindung zu einer Datenbank auf www.sql-ide.de`,
        "en": `A connection object represents the connection to a database on www.sql-ide.de`,
    })

    static connectionCreateStatementComment = () => lm({
        "de": `Erstellt ein Statement-Objekt, mit dem Statements zur Datenbank geschickt werden können.`,
        "en": `Creates a Statement object that can be used to send statements to the database.`,
    })

    static connectionPrepareStatementComment = () => lm({
        "de": `Erstellt ein PreparedStatement-Objekt, mit dem Anweisungen zur Datenbank geschickt werden können.`,
        "en": `Creates a PreparedStatement object that can be used to send statements to the database.`,
    })

    static connectionCloseComment = () => lm({
        "de": `Schließt die Verbindung zur Datenbank.`,
        "en": `Closes connection to the database.`,
    })

    static connectionDatabaseConnectionError = () => lm({
        "de": `Es besteht keine Verbindung zur Datenbank.`,
        "en": `Connection to database lost.`,
    })

    static connectionAlreadyClosedError = () => lm({
        "de": `Die Verbindung wurde bereits mit der Methode close() geschlossen.`,
        "en": `Connection has already been closed with method close().`,
    })

    /**
     * class Statement
     */
    static statementClassComment = () => lm({
        "de": `Ein Statement-Objekt repräsentiert eine Anweisung an die Datenbank.`,
        "en": `A Statement object represents a statement to the database.`,
    })

    static statementOnlySelectionStatementsWithQueryException = () => lm({
        "de": `Mit der Methode executeQuery können nur select-Anweisungen ausgeführt werden. Benutze für datenverändernde Anweisungen die Methode executeUpdate.`,
        "en": `The executeQuery method can only execute select statements. For data changing statements, use the executeUpdate method.`,
    })

    static statementExecuteQueryComment = () => lm({
        "de": `Führt ein SQL-Statement aus, das eine selcet-Anweisung enthält.`,
        "en": `Executes a SQL-statement containing a select-query.`,
    })

    static statementExecuteUpdateException = () => lm({
        "de": `Mit der Methode executeUpdate können nur datenverändernde Anweisungen ausgeführt werden. Benutze für select-Anweisungen die Methode executeQuery.`,
        "en": `Only statements that change data can be executed with the executeUpdate method. Use the executeQuery method for select statements.`,
    })

    static statementExecuteUpdateComment = () => lm({
        "de": `Führt ein SQL-Statement aus, das eine datenverändernde Anweisung enthält.`,
        "en": `Executes a SQL-statement which manipulates data.`,
    })

    /**
     * class ResultSet
     */

    static resultSetClassComment = () => lm({
        "de": `Ein ResultSet-Objekt speichert das Ergebnis einer Abfrage an die Datenbank.`,
        "en": `A ResulSet object contains the result of a database query.`,
    })

    static resultSetNextComment = () => lm({
        "de": `Bewegt den "Cursor" zum nächsten Datensatz und gibt genau dann true zurück, wenn noch ein Datensatz da ist.`,
        "en": `Moves the "cursor" to the next record and returns true if there is another record.`,
    })

    static resultSetSizeComment = () => lm({
        "de": `Gibt die Anzahl der Zeilen der Ergebnistabelle zurück.`,
        "en": `Returns number of rows of result table.`,
    })

    static resultSetGetIndexComment = () => lm({
        "de": `Gibt den Index zurück, auf dem der "Cursor" in der Liste der Zeilen der Ergebnistabelle steht. Vor dem ersten Aufruf von next() wird -1 zurückgegeben.`,
        "en": `Returns the index where the "cursor" is located in the list of rows of the result table. -1 is returned before the first call to next().`,
    })

    static resultSetWasNullComment = () => lm({
        "de": `Gibt genau dann true zurück, wenn der zuletzt gelesene Wert null war.`,
        "en": `Returns true if and only if the last value read was null.`,
    })

    static resultSetGetByIndexComment = (type: string) => lm({
        "de": `Gibt den Wert der Spalte mit dem angegebenen Spaltenindex als ${type} zurück.`,
        "en": `Returns value of column with given index as ${type}.`,
    })

    static resultSetGetByLabelComment = (type: string) => lm({
        "de": `Gibt den Wert der Spalte mit dem angegebenen Spaltenlabel als ${type} zurück.`,
        "en": `Returns value of column with given label as ${type}.`,
    })

    static resultHasNoColumnWithGivenIndexException = () => lm({
        "de": `Die Ergebnistabelle hat keine Spalte mit dem angegebenen Index.`,
        "en": `Resultset-table has no column with given index.`,
    })

    static cursorAfterLastRecordException = () => lm({
        "de": `Der Cursor befindet sich hinter dem letzten Datensatz der Ergebnistabelle.`,
        "en": `Cursor is located after last record of resultset table.`,
    })


    /**
     * class PreparedStatement
     */
    static preparedStatementClassComment = () => lm({
        "de": `Ein PreparedStatement-Objekt repräsentiert eine parametrisierte Anweisung an die Datenbank.`,
        "en": `A SQL statement is precompiled and stored in a PreparedStatement object. This object can then be used to efficiently execute this statement multiple times.`,
    })

    static preparedStatementSetComment = (type: string) => lm({
        "de": `Ersetzt den Parameter mit dem angegebenen Index durch den ${type}-Wert.`,
        "en": `Replaces parameter with given index with given ${type}-value.`,
    })

    static preparedStatementParametersMissingException = () => lm({
        "de": `Es gibt keine Parameter (mit ? besetzte Stellen) in dieser Anweisung.`,
        "en": `There are no parameters (given as ?) in this statement.`,
    })

    static preparedStatementWrongParameterIndex = (count: number, actual: number) => lm({
        "de": "Es gibt nur die Parameterpositionen 1 bis " + count + " in der SQL-Anweisung, keine Position " + actual + ".",
        "en": `In this statement parameter positions are numbered ${1} ... ${count}. There's no parameter with position ${actual}.`,
    })

    /**
     * class Robot
     */
    static robotClassComment = () => lm({
        "de": `Robot Karol`,
        "en": `Carol the robot`,
    })

    static robotEmptyConstructorComment = () => lm({
        "de": `Instanziiert ein neues Robot-Objekt. Der Roboter steht anfangs an der Stelle (1/1)'`,
        "en": `Creates a new Robot object. Start position is at (1, 1).`,
    })

    static robotConstructorStartXStartY = () => lm({
        "de": `Instanziiert ein neues Robot-Objekt. Der Roboter wird anfangs an die Stelle (startX/startY) gesetzt.`,
        "en": `Creates a new Robot object. Start position is at (startX, startY).`,
    })

    static robotConstructorStartXStartYWorldXWorldY = () => lm({
        "de": `Instanziiert ein neues Robot-Objekt. Der Roboter wird anfangs an die Stelle (startX/startY) gesetzt. WorldX und WorldY sind die Ausmaße der Welt.`,
        "en": `Creates a new Robot object. Start position is at (startX, startY). WorldX and WorldY define the extent of the world.`,
    })

    static robotConstructorStartXStartYinitialWorld = () => lm({
        "de": `Instanziiert ein neues Robot-Objekt. Der Roboter wird anfangs an die Stelle (startX/startY) gesetzt. Wenn die RobotWorld noch nicht instanziiert ist, wird sie auf Grundlage des Strings initialeWelt erstellt.`,
        "en": `Creates a new Robot object. Start position is at (startX, startY). World is generated from string initialWorld.`,
    })

    static robotGetWelt = () => lm({
        "de": `Gibt das RobotWorld-Objekt zurück`,
    })

    static robotRechtsDrehen = () => lm({
        "de": `Dreht den Roboter um 90° nach rechts.`,
    })

    static robotLinksDrehen = () => lm({
        "de": `Dreht den Roboter um 90° nach links.`,
    })

    static robotSchritt = () => lm({
        "de": `Lässt den Roboter einen Schritt nach vorne gehen.`,
    })

    static robotHitWall = () => lm({
        "de": `Der Roboter ist gegen eine Wand geprallt.`,
        "en": ``,
    })

    static robotMaximumJumpHeightUp = () => lm({
        "de": `Der Roboter kann maximal einen Ziegel hoch springen.`,
        "en": ``,
    })

    static robotMaximumJumpHeightDown = () => lm({
        "de": `Der Roboter kann maximal einen Ziegel nach unten springen.`,
        "en": ``,
    })

    static robotCantPlaceBricksIntoWall = () => lm({
        "de": `Der Roboter steht direkt vor einer Wand. Da kann er keine Ziegel hinlegen.`,
        "en": ``,
    })

    static robotPickUpBricksFromWall = () => lm({
        "de": `Der Roboter steht direkt vor einer Wand. Da kann er keine Ziegel aufheben.`,
        "en": ``,
    })

    static robotColorUnknown = () => lm({
        "de": `Es gibt nur Ziegel der Farben rot, gelb, blau und grün.`,
        "en": ``,
    })

    static robotOutOfBricks = () => lm({
        "de": `Der Roboter hat keine Ziegel mehr bei sich und kann daher keinen mehr hinlegen.`,
        "en": ``,
    })

    static robotNoBricksToPickUp = () => lm({
        "de": `Vor dem Roboter liegt kein Ziegel, er kann daher keinen aufheben.`,
        "en": ``,
    })

    static robotCapacityExceeded = () => lm({
        "de": `Der Roboter kann nicht mehr Steine aufheben, da er keinen Platz mehr in seinem Rucksack hat.`,
        "en": ``,
    })

    static robotMaximumHeightExceeded = (maximumheight: number) => lm({
        "de": `Der Ziegelstapel darfd die maximale Höhe von ${maximumheight} nicht überschreiten.`,
        "en": ``,
    })

    static robotStoppedProgram = () => lm({
        "de": `Das Programm wurde durch einen Roboter angehalten.`,
        "en": ``,
    })

    static robotSchrittAnzahl = () => lm({
        "de": `Lässt den Roboter anzahl Schritte nach vorne gehen.`,
    })

    static robotHinlegen = () => lm({
        "de": `Lässt den Roboter einen roten Ziegel vor sich hinlegen.`,
    })

    static robotMarkeLöschen = () => lm({
        "de": `Lässt den Roboter eine Marke, die direkt unter ihm liegt, löschen.`,
    })

    static robotMarkeSetzen = () => lm({
        "de": `Lässt den Roboter eine gelbe Marke direkt unter sich setzen.`,
    })

    static robotMarkeSetzenFarbe = () => lm({
        "de": `Lässt den Roboter eine Marke der angegebenen Farbe direkt unter sich setzen.`,
    })

    static robotHinlegenAnzahl = () => lm({
        "de": `Lässt den Roboter Anzahl rote Ziegel vor sich hinlegen.`,
    })

    static robotHinlegenFarbe = () => lm({
        "de": `Lässt den Roboter einen Ziegel der angegebenen Farbe vor sich hinlegen.`,
    })

    static robotAufheben = () => lm({
        "de": `Lässt den Roboter einen roten Ziegel vor sich aufheben.`,
    })

    static robotAufhebenAnzahl = () => lm({
        "de": `Lässt den Roboter Anzahl rote Ziegel vor sich aufheben.`,
    })

    static robotWarten = () => lm({
        "de": `Pausiert das Programm für die angegebene Zeit in ms.`,
    })

    static robotSchnell = () => lm({
        "de": `Setzt die Ausführungsgeschwindigkeit auf 'maximal'.`,
    })

    static robotBeenden = () => lm({
        "de": `Beendet das Programm`,
    })

    static robotIstWand = () => lm({
        "de": `Gibt genau dann true zurück, wenn der Roboter direkt vor einer Wand steht.`,
    })

    static robotNichtIstWand = () => lm({
        "de": `Gibt genau dann true zurück, wenn der Roboter nicht direkt vor einer Wand steht.`,
    })

    static robotIstZiegel = () => lm({
        "de": `Gibt genau dann true zurück, wenn direkt vor dem Roboter mindestens ein Ziegel liegt.`,
    })

    static robotIstZiegelAnzahl = () => lm({
        "de": `Gibt genau dann true zurück, wenn direkt vor dem Roboter genau Anzahl Ziegel liegen.`,
    })

    static robotIstZiegelFarbe = () => lm({
        "de": `Gibt genau dann true zurück, wenn auf dem Ziegelstapel direkt vor dem Roboter mindestens ein Ziegel mit der angegebenen Farbe liegt.`,
    })

    static robotNichtIstZiegel = () => lm({
        "de": `Gibt genau dann true zurück, wenn direkt vor dem Roboter kein Ziegel liegt.`,
    })

    static robotNichtIstZiegelAnzahl = () => lm({
        "de": `Gibt genau dann true zurück, wenn direkt vor dem Roboter nicht genau Anzahl Ziegel liegen.`,
    })

    static robotNichtIstZiegelFarbe = () => lm({
        "de": `Gibt genau dann true zurück, wenn auf dem Ziegelstapel direkt vor dem Roboter kein Ziegel mit der angegebenen Farbe liegt.`,
    })

    static robotIstMarke = () => lm({
        "de": `Gibt genau dann true zurück, wenn unter dem Roboter eine Marke (egal in welcher Farbe) liegt.`,
    })

    static robotIstMarkeFarbe = () => lm({
        "de": `Gibt genau dann true zurück, wenn unter dem Roboter eine Marke in der angegebenen Farbe liegt.`,
    })

    static robotNichtIstMarkeFarbe = () => lm({
        "de": `Gibt genau dann true zurück, wenn unter dem Roboter keine Marke in der angegebenen Farbe liegt.`,
    })

    static robotNichtIstMarke = () => lm({
        "de": `Gibt genau dann true zurück, wenn unter dem Roboter keine Marke (egal in welcher Farbe) liegt.`,
    })

    static robotIstNorden = () => lm({
        "de": `Gibt genau dann true zurück, wenn der Roboter nach Norden blickt.`,
    })

    static robotIstWesten = () => lm({
        "de": `Gibt genau dann true zurück, wenn der Roboter nach Westen blickt.`,
    })

    static robotIstSueden = () => lm({
        "de": `Gibt genau dann true zurück, wenn der Roboter nach Süden blickt.`,
    })

    static robotIstOsten = () => lm({
        "de": `Gibt genau dann true zurück, wenn der Roboter nach Osten blickt.`,
    })

    static robotIstLeer = () => lm({
        "de": `Gibt genau dann true zurück, wenn der Roboter keinen Stein mit sich trägt.`,
    })

    static robotIstVoll = () => lm({
        "de": `Gibt genau dann true zurück, wenn der Roboter die maximale Anzahl von Steinen mit sich trägt.`,
    })

    static robotNichtIstLeer = () => lm({
        "de": `Gibt genau dann true zurück, wenn der Roboter mindestens einen Stein mit sich trägt.`,
    })

    static robotHatZiegel = () => lm({
        "de": `Gibt genau dann true zurück, wenn der Roboter mindestens einen Stein mit sich trägt.`,
    })

    static robotHatZiegelAnzahl = () => lm({
        "de": `Gibt genau dann true zurück, wenn der Roboter mindestens Anzahl Steine mit sich trägt.`,
    })

    static robotNichtIstVoll = () => lm({
        "de": `Gibt genau dann true zurück, wenn der Roboter weniger als die maximale Anzahl von Steinen mit sich trägt.`,
    })

    static robotSetzeAnzahlSteine = () => lm({
        "de": `Befüllt den Rucksack des Roboters mit genau Anzahl Steinen.`,
    })

    static robotSetzeRucksackGroesse = () => lm({
        "de": `Gibt dem Roboter einen Rucksack, der maximal Anzahl Steine fasst.`,
    })


    /**
     * class RobotWorld
     */
    static robotWorldClassComment = () => lm({
        "de": `Welt für Robot Karol`,
    })

    static robotWorldConstructorWorldXWorldY = () => lm({
        "de": `Instanziiert eine neue Robot-Welt`,
    })

    static robotWorldConstructorInitialWorld = () => lm({
        "de": `Instanziiert eine neue Robot-Welt`,
    })

    static robotWorldSetzeMaximalHoehe = () => lm({
        "de": `Ändert die maximale Höhe der Ziegelstapel.`,
    })

    static robotWorldSetzeZiegel = () => lm({
        "de": `Setzt Anzahl Ziegel an der angegebenen Position mit der angegebenen Farbe. Die x- und y-Koordinaten beginnen bei 1.`,
    })

    static robotWorldSetzeMarke = () => lm({
        "de": `Setzt einen Marker an der angegebenen Position mit der angegebenen Farbe. Die x- und y-Koordinaten beginnen bei 1.`,
    })

    static robotWorldPositionOutsideWorldError = (x: number, y: number) => lm({
        "de": `Die Position (${x}/${y}) ist außerhalb der Weltgrenzen.`,
        "en": ``,
    })

    /**
     * Box3d
     */

    static box3dClassComment = () => lm({
        "de": `Würfel (3D)`,
        "en": `Box (3D)`,
    })

    static box3dConstructorXYZComment = () => lm({
        "de": `Erzeugt einen neuen Würfel mit der Kantenlänge 1. (x, y, z) ist der Ort seines Mittelpunkts (genauer: seines Diagonalenschnittpunkts).`,
        "en": `Creates a new Box with edge length 1. (x, y, z) is it's center.`,
    })

    static box3dConstructorComment = () => lm({
        "de": `Erzeugt einen neuen Würfel mit der Kantenlänge 1. Sein Mittelpunkt befindet sich bei (0, 0, 0)`,
        "en": `Creates a new Box with edge length 1 and center (0, 0, 0).`,
    })

    static box3dYouNeedSixTexturesError = () => lm({
        "de": `Es ist ein Array mit exakt sechs Indices für diese Art von Methodenaufruf nötig.`,
        "en": `You need an array with exactly six indices for this method call.`,
    })

    /**
     * World3d
     */
    static textureNotFoundError = (textureIdentifier: string, index: number) => lm({
        "de": `Die Textur mit Identifier ${textureIdentifier} und Index ${index} konnte nicht gefunden werden.`,
        "en": `Can't find texture with identifier ${textureIdentifier} and index ${index}.`,
    })

    static canvasContext2dNotAvailableError = () => lm({
        "de": `Der Canvas-Context 2d ist nicht verfügbar.`,
        "en": `Canvas context 2d is not available.`,
    })

    /**
     * Material3d
     */
    static material3dClassComment = () => lm({
        "de": `Oberklasse aller Material3d-Klassen`,
        "en": `Base class of all Material3d classes`,
    })

    static material3dSetColorComment = () => lm({
        "de": `Setzt die Farbe des Materials. Zum Setzen der Durchsichtigkeit (Alpha-Value) benutze setAlpha.`,
        "en": `Set material color. To set alpha-value (transparency) use setAlpha.`,
    })

    static material3dGetColorComment = () => lm({
        "de": `Gibt die Farbe als int-Wert zurück.`,
        "en": `Returns the color of this material as int-value.`,
    })

    static material3dIsTransparentComment = () => lm({
        "de": `Gibt true zurück, falls transparente Teile des Körpers auch transparent gezeichnet werden sollen.`,
        "en": `Returns true if transparent parts of the 3d-object get rendered transparent.`,
    })

    static material3dSetTransparentComment = () => lm({
        "de": `Falls der Wert true ist, werden transparente Teile des 3d-Körpers auch transparent gezeichnet. Nachteil ist eine etwas geringere Performance.`,
        "en": `If this value is true, then transparent parts of the 3d object get rendered transparent. Setting 'true' is less performant than setting 'false'.`,
    })

    static material3dAlphaComment = () => lm({
        "de": `Der Alphawert (0 ... 1) bestimmt die Durchsichtigkeit des Objekts. Tipp: Damit die Durchsichtigkeit sichtbar wird, musst Du noch setTransparent(true) aufrufen.`,
        "en": `The alpha value (0 ... 1) determines the transparency of the object. Hint: To make the transparency visible, you have to call setTransparent(true).`,
    })

    static material3dFlatShadingComment = () => lm({
        "de": `Wenn flatShading == true ist, wird der Farbwert nur jeweils pro gerendertem Dreieck berechnet, nicht per Fragment (Pixel). Das hat eine etwas höhere Performance zur Folge.`,
        "en": `If flatShading == true then color is calculated for each triangle, not for each fragment (pixel). This leads to increased performance.`,
    })


    /**
     * BasicMaterial3d
     */
    static basicMaterial3dClassComment = () => lm({
        "de": `Ein Material, das keine Lichtquelle berücksichtigt, sondern jede Fläche einfach nur mit ihrer Farbe füllt. Geeignet vor allem für Wireframe-Darstellung. Im Vergleich zu den anderen Materialien bietet es die beste Performance.`,
        "en": `This material doesn't take light into account but fills every surface with it's given color. Usesful for drawing wireframes. Compared to all other materials this one has best performance.`,
    })

    static basicMaterial3dConstructorComment = () => lm({
        "de": `Erzeugt ein BasicMaterial-Objekt. Wireframe == true bewirkt, dass nur die Kanten gezeichnet werden.`,
        "en": `Creates a BasicMaterial object. Wireframe == true leads to surfaces not being filled.`,
    })

    static basicMaterial3dConstructorTextureComment = () => lm({
        "de": `Erzeugt ein BasicMaterial-Objekt mit einer Textur, z.B. new BasicMaterial(Texture.earth2k).`,
        "en": `Creates a BasicMaterial object with a texture, e.g. new BasicMaterial(Texture.earth2k).`,
    })

    static basicMaterial3dConstructorSpriteLibraryComment = () => lm({
        "de": `Erzeugt ein BasicMaterial-Objekt mit einer Textur, z.B. new BasicMaterial(SpriteLibrary.Platforms, 20).`,
        "en": `Creates a BasicMaterial object with a texture, e.g. new BasicMaterial(SpriteLibrary.Platforms, 20).`,
    })

    static lambertMaterial3dConstructorTextureComment = () => lm({
        "de": `Erzeugt ein LambertMaterial-Objekt mit einer Textur, z.B. new LambertMaterial(Texture.earth2k).`,
        "en": `Creates a LambertMaterial object with a texture, e.g. new LambertMaterial(Texture.earth2k).`,
    })

    static lambertMaterial3dConstructorSpriteLibraryComment = () => lm({
        "de": `Erzeugt ein LambertMaterial-Objekt mit einer Textur, z.B. new LambertMaterial(SpriteLibrary.Platforms, 20).`,
        "en": `Creates a LambertMaterial object with a texture, e.g. new LambertMaterial(SpriteLibrary.Platforms, 20).`,
    })

    static phongMaterial3dConstructorTextureComment = () => lm({
        "de": `Erzeugt ein PhongMaterial-Objekt mit einer Textur, z.B. new PhongMaterial(Texture.earth2k).`,
        "en": `Creates a PhongMaterial object with a texture, e.g. new PhongMaterial(Texture.earth2k).`,
    })

    static phongMaterial3dConstructorSpriteLibraryComment = () => lm({
        "de": `Erzeugt ein PhongMaterial-Objekt mit einer Textur, z.B. new PhongMaterial(SpriteLibrary.Platforms, 20).`,
        "en": `Creates a PhongMaterial object with a texture, e.g. new PhongMaterial(SpriteLibrary.Platforms, 20).`,
    })

    static physicallyBasedMaterial3dConstructorTextureComment = () => lm({
        "de": `Erzeugt ein PhysicallyBasedMaterial-Objekt mit einer Textur, z.B. new PhysicallyBasedMaterial(Texture.earth2k).`,
        "en": `Creates a PhysicallyBasedMaterial object with a texture, e.g. new PhysicallyBasedMaterial(Texture.earth2k).`,
    })

    static physicallyBasedMaterial3dConstructorSpriteLibraryComment = () => lm({
        "de": `Erzeugt ein PhysicallyBasedMaterial-Objekt mit einer Textur, z.B. new PhysicallyBasedMaterial(SpriteLibrary.Platforms, 20).`,
        "en": `Creates a PhysicallyBasedMaterial object with a texture, e.g. new PhysicallyBasedMaterial(SpriteLibrary.Platforms, 20).`,
    })

    static colorMustNotBeNull = () => lm({
        "de": `Der Wert null ist als Farbe hier nicht möglich.`,
        "en": `color must not be null.`,
    })

    /**
     * SpriteMaterial3d
     */
    static spriteMaterial3dClassComment = () => lm({
        "de": `Ein Material, das mit Hilfe eines Sprite dargestellt werden kann.`,
        "en": `A material used for sprites.`,
    })

    static spriteMaterial3dConstructorSpriteLibraryComment = () => lm({
        "de": `Erzeugt ein Sprite3dMaterial-Objekt mithilfe einer Grafik aus der Sprite Library, z.B. new SpriteMaterial3d(SpriteLibrary.Platforms, 20)`,
        "en": `Creates a Sprite3dMaterial using a texture from sprite libary, e.g. new SpriteMaterial3d(SpriteLibrary.Platforms, 20)`,
    })

    static spriteMaterial3dConstructorTextureComment = () => lm({
        "de": `Erzeugt ein Sprite3dMaterial-Objekt mithilfe einer Textur-Grafik, z.B. new SpriteMaterial3d(Texture.2kmoon)`,
        "en": `Creates a Sprite3dMaterial using a texture, e.g. new SpriteMaterial3d(Texture.2kmoon)`,
    })



    /**
     * PhongMaterial
     */
    static phongMaterial3dClassComment = () => lm({
        "de": `Dieses Material verwendet ein nichtphysikalisches Blinn-Phong-Modell zur Berechnung des Reflexionsgrads. kann glänzende Oberflächen mit spiegelnden Glanzlichtern simulieren (z. B. lackiertes Holz). MeshPhongMaterial berechnet die Schattierung je Fragment (entspricht ca. einem Bildschirmpixel). Der Parameter Shininess (0...1000) definiert die Intensität dieser Glanzlichter.`,
        "en": `This material uses a non-physically based Blinn-Phong model for calculating reflectance. can simulate shiny surfaces with specular highlights (such as varnished wood). MeshPhongMaterial uses per-fragment shading. Parameter shininess (0...1000) defines the intensity of these specular highlights.`,
    })

    static phongMaterial3dConstructorComment = () => lm({
        "de": `Erzeugt ein PhongMaterial-Objekt. Der Parameter Shininess (0...1000) definiert die Intensität der Glanzlichter.`,
        "en": `Creates a PhongMaterial object. The Shininess parameter (0...1000) defines the intensity of the highlights.`,
    })

    static phongMaterial3dShininessComment = () => lm({
        "de": `Die Shininess (0...1000) des Materials definiert die Intensität der Glanzlichter.`,
        "en": `The shininess value (0...1000) defines the intensity of the highlights.`,
    })

    static phongMaterial3dSpecularComment = () => lm({
        "de": `Farbe der Glanzlichter`,
        "en": `Color of specular highlights`,
    })

    static material3dEmissiveComment = () => lm({
        "de": `Farbe, mit der das Objekt selbst leuchtet.`,
        "en": `Color with which the object itself emits light.`,
    })

    static materialWireframeComment = () => lm({
        "de": `Legt fest, ob das Objekt ungefüllt (nur als Gitter) gezeichnet werden soll.`,
        "en": `If true, then the object is renderd as wireframe (without filling).`,
    })

    /**
     * 
     * Toon Material
     */
    static toonMaterialClassComment = () => lm({
        "de": `Comic-ähnliches Material`,
        "en": `A material implementing toon shading.`,
    })

    static toonMaterialConstructorComment = () => lm({
        "de": ``,
        "en": ``,
    })

    /**
     * Lambert Material
     */
    static lambertMaterial3dClassComment = () => lm({
        "de": `Das Material verwendet ein nichtphysikalisches Lambertmodell zur Berechnung des Reflexionsgrads. Dadurch können einige Oberflächen (z. B. unbehandeltes Holz oder Stein) gut simuliert werden.
    Glänzende Oberflächen mit Glanzlichtern (z. B. lackiertes Holz) können jedoch nicht simuliert werden. MeshLambertMaterial berechnet die Schattierung je Fragment (d.h. ca. je Bildschirmpixel).
    Aufgrund der Einfachheit der Reflexions- und Beleuchtungsmodelle ist die Performance bei Verwendung dieses Materials höher als bei PhongMaterial oder StandardMaterial, allerdings auf Kosten einer gewissen grafischen Genauigkeit.
    `,
        "en": `The material uses a non-physically based Lambertian model for calculating reflectance. This can simulate some surfaces (such as untreated wood or stone) well,
    but cannot simulate shiny surfaces with specular highlights (such as varnished wood). MeshLambertMaterial uses per-fragment shading.
    Due to the simplicity of the reflectance and illumination models, performance will be greater when using this material over the PhongMaterial or StandardMaterial, at the cost of some graphical accuracy.`,
    })

    static lambertMaterial3dConstructorComment = () => lm({
        "de": `Erzeugt ein neues LambertMaterial-Objekt`,
        "en": `Creates a new LambertMaterial object.`,
    })

    /**
     * PhysicallyBasedMaterial
     */

    static physicallyBasedMaterial3dClassComment = () => lm({
        "de": `in Standardmaterial auf physikalischer Basis. Physically Based Rendering (PBR) ist in vielen 3D-Anwendungen wie Unity, Unreal und 3D Studio Max in letzter Zeit zum Standard geworden.
    Dieser Ansatz unterscheidet sich von älteren Ansätzen dadurch, dass statt Näherungen für die Art und Weise, wie Licht mit einer Oberfläche interagiert, ein physikalisch korrektes Modell verwendet wird.
    In der Praxis liefert dies ein genaueres und realistischeres Ergebnis als LambertMaterial oder PhongMaterial, allerdings ist der Rechenaufwand etwas höher.`,
        "en": `A standard physically based material, using Metallic-Roughness workflow. Physically based rendering (PBR) has recently become the standard in many 3D applications, such as Unity, Unreal and 3D Studio Max.
    This approach differs from older approaches in that instead of using approximations for the way in which light interacts with a surface, a physically correct model is used.
    In practice this gives a more accurate and realistic looking result than the LambertMaterial or PhongMaterial, at the cost of being somewhat more computationally expensive.`,
    })

    static physicallyBasedMaterial3dConstructorComment = () => lm({
        "de": `Erzeugt ein neues PhysicallyBasedMaterial-Objekt`,
        "en": `Creates a new PhysicallyBasedMaterial object.`,
    })

    static physicallyBasedMaterial3dRoughnessComment = () => lm({
        "de": `Rauheit des Materials (Wert zwischen 0 und 1)`,
        "en": `Roughness value between 0 and 1`,
    })

    static physicallyBasedMaterial3dMetalnessComment = () => lm({
        "de": `Metallisches Reflektieren des Materials (Wert zwischen 0 und 1)`,
        "en": `Metalness value between 0 and 1`,
    })

    /**
     * TexturesEnum
     */
    static TexturesEnumComment = () => lm({
        "de": `Texturen, die mit den 3d-Klassen (z.B. Sphere3d, Box3d) genutzt werden können, z.B. new Spere3d().setTexture(Textures.earth)`,
        "en": `You may use these textures with 3d classes (Sphere3d, Box3d, ...), e.g. new Spere3d().setTexture(Textures.earth)`,
    })


    /**
     * Sprite3d
     */

    static Sprite3dClassComment = () => lm({
        "de": `Ein 3d-Sprite ist ein Rechteck mit Textur, das immer automatisch zur Kamera hingewandt ist.`,
        "en": `A sprite is a plane that always faces towards the camera, generally with a partially transparent texture applied.`,
    })

    static Sprite3dConstructorComment = () => lm({
        "de": `Erzeugt ein neues 3d-Sprite am gegebenen Ort mit der gegebenen Textur.`,
        "en": `Creates a new 3d sprite at given position with given texture.`,
    })

    /**
     * Class Color
     */
    static RedValueOutOfBoundsException = () => lm({
        "de": `Der Rotwert muss sich zwischen 0 und 255 befinden.`,
        "en": `Red component has to be from 0 to 255.`,
    })

    static GreenValueOutOfBoundsException = () => lm({
        "de": `Der Grünwert muss sich zwischen 0 und 255 befinden.`,
        "en": `Green component has to be from 0 to 255.`,
    })

    static BlueValueOutOfBoundsException = () => lm({
        "de": `Der Blauwert muss sich zwischen 0 und 255 befinden.`,
        "en": `Blue component has to be from 0 to 255.`,
    })

    static AlphaValueOutOfBoundsException = () => lm({
        "de": `Der Alphawert ("Undurchsichtigkeit") muss sich zwischen 0 und 1 befinden.`,
        "en": `Alpha component (opacity) has to be from 0 to 1.`,
    })

    static ColorFromRGB = () => lm({
        "de": `Erzeugt aus den Werten für Rot, Grün und Blau (jeweils zwischen 0 und 255) ein Color-Objekt.`,
        "en": `Creates a Color object from red, green and blue value. Values between 0 and 255.`,
    })

    static ColorConstructorFromRGB = () => lm({
        "de": `Erzeugt aus den Werten für Rot, Grün und Blau (jeweils zwischen 0 und 255) ein Color-Objekt.`,
        "en": `Creates a Color object from red, green and blue value. Values between 0 and 255.`,
    })

    static ColorFromRGBA = () => lm({
        "de": `Erzeugt aus den Werten für Rot, Grün, Blau (jeweils zwischen 0 und 255) und Alpha (zwischen 0 und 1) ein Color-Objekt.`,
        "en": `Creates a Color object from red, green, blue (0...255) and alpha (0 - 1) value.`,
    })

    static ColorConstructorFromRGBA = () => lm({
        "de": `Erzeugt aus den Werten für Rot, Grün, Blau (jeweils zwischen 0 und 255) und Alpha (zwischen 0 und 1) ein Color-Objekt.`,
        "en": `Creates a Color object from red, green, blue (0...255) and alpha (0 - 1) value.`,
    })

    static ColorFromHSLA = () => lm({
        "de": `Erzeugt aus den Werten für hue (Farbton, zwischen 0 und 360), saturation (Sättigung, zwischen 0 und 100), luminescence (Helligkeit, zwischen 0 und 100) und alpha (zwischen 0 und 1) ein Color-Objekt.`,
        "en": `Creates a Color object from values for hue (between 0 and 360), saturation (between 0 and 100), luminescence (between 0 and 100) and alpha (between 0 and 1) value.`,
    })

    static ColorFromHSL = () => lm({
        "de": `Erzeugt aus den Werten für hue (Farbton, zwischen 0 und 360), saturation (Sättigung, zwischen 0 und 100) und luminescence (Helligkeit, zwischen 0 und 100) ein Color-Objekt.`,
        "en": `Creates a Color object from values for hue (between 0 and 360), saturation (between 0 and 100) and luminescence (between 0 and 100) value.`,
    })

    static ColorGetRed = () => lm({
        "de": `Gibt den Rotwert der Farbe zurück (zwischen 0 und 255).`,
        "en": `Returns this color's red component (between 0 and 255).`,
    })

    static ColorGetGreen = () => lm({
        "de": `Gibt den Grünwert der Farbe zurück (zwischen 0 und 255).`,
        "en": `Returns this color's green component (between 0 and 255).`,
    })

    static ColorGetBlue = () => lm({
        "de": `Gibt den Blauwert der Farbe zurück (zwischen 0 und 255).`,
        "en": `Returns this color's blue component (between 0 and 255).`,
    })

    static ColorToInt = () => lm({
        "de": `Gibt die Farbe (ohne Berücksichtigung des Alpha-Wertes) als int-Zahl zurück.`,
        "en": `Returns this color as int value (without alpha).`,
    })

    static ColorToString = () => lm({
        "de": `Gibt die Farbe als Zeichenkette zurück.`,
        "en": `Returns this color as String value.`,
    })

    static ColorRandomColor0 = () => lm({
        "de": `Erzeugt eine zufällige Farbe.`,
        "en": `Returns a random color.`,
    })
    static ColorRandomColor1 = () => lm({
        "de": `Erzeugt eine zufällige Farbe mit der angegebenen Maximalhelligkeit (zwischen 0 und 255).`,
        "en": `Returns a random color with given maximum brightness (between 0 and 255).`,
    })

    static ColorRandomColor2 = () => lm({
        "de": `Erzeugt eine zufällige Farbe mit der angegebenen Minimal- und Maximalhelligkeit (zwischen 0 und 255).`,
        "en": `Returns a random color with given minimum and maximum brightness (between 0 and 255).`,
    })


    /**
     * Object3dBatch
     */
    static Object3dBatchClassComment = () => lm({
        "de": `Eine Sammlung von 3d-Objekten, mit einheitlicher Form und Textur, die sehr schnell gerendert werden können.`,
        "en": `A collection of 3d-objects with same shape and texture, that can be rendered very fast.`,
        "fr": `Une collection d'objets 3D avec la même forme et la même texture, qui peuvent être rendus très rapidement.`,
    })


    static Object3dBatchConstructorComment = () => lm({
        "de": `Erzeugt ein neues Object3dBatch-Objekt mit der Form und Textur der angegebenen Vorlage. MaxInstanceCount ist die maximale Anzahl gleichartiger Objekte, die mit der gegebenen Vorlage erzeugt wereden sollen.`,
        "en": `Creates a new Object3dBatch object with the shape and texture of the given template. MaxInstanceCount is the maximum number of similar objects that should be created with the given template.`,
        "fr": `Crée un nouvel objet Object3dBatch avec la forme et la texture du modèle donné. MaxInstanceCount est le nombre maximum d'objets similaires qui doivent être créés avec le modèle donné.`,
    });

    static BatchedObject3dClassComment = () => lm({
        "de": `Ein einzelnes Objekt, das Teil eines Object3dBatch ist.`,
        "en": `A single object that is part of an Object3dBatch.`,
        "fr": `Un seul objet qui fait partie d'un Object3dBatch.`,
    });

    static Object3dBatchCreateInstanceComment = () => lm({
        "de": `Erzeugt eine neue Instanz eines BatchedObject3d.`,
        "en": `Creates a new instance of a BatchedObject3d.`,
        "fr": `Crée une nouvelle instance d'un BatchedObject3d.`,
    });

    static Object3dBatchSetOpacityComment = () => lm({
        "de": `Setzt die Durchsichtigkeit (Alpha-Wert) aller Objekte in diesem Object3dBatch. Wert zwischen 0 und 1.`,
        "en": `Sets the opacity (alpha value) of all objects in this Object3dBatch. Value between 0 and 1.`,
        "fr": `Définit l'opacité (valeur alpha) de tous les objets de cet Object3dBatch. Valeur entre 0 et 1.`,
    });
    
    /**
     * Arrays
     */

    static ArraysClassComment = () => lm({
        "de": `Hilfsklasse für Arrays`,
        "en": `Helper class for arrays`,
        "fr": `Classe d'aide pour les tableaux`,
    })

    static ArraysClassAsListComment = () => lm({
        "de": `Gibt das Array als Liste zurück.`,
        "en": `Returns the array as a list.`,
        "fr": `Renvoie le tableau sous forme de liste.`,
    })

    /**
     * Executable
     */
    static executableInterfaceComment = () => lm({
        "en": "Executable is a functional interface that can be used to implement any generic block of code.",
        "de": "Executable ist ein funktionales Interface, das verwendet werden kann, um einen beliebigen generischen Codeblock zu implementieren.",
    })



    static visualDebuggerClassComment = () => lm({
        "de": "Konfiguriert den visuellen Debugger (Reiter \"Visualisiert\" im Debugger) durch Verkettung von Methodenaufrufen, z. B.\n" +
            "VisualDebugger.setType(VisualDebugger.arrayType).setArrayExpression(\"zahlen\").addIndexExpressions(\"i\", \"j\");\n" +
            "oder VisualDebugger.setType(VisualDebugger.objectType).setStartObjectExpression(\"liste\").addReferenceExpression(\"aktuell\");\n" +
            "oder VisualDebugger.setType(VisualDebugger.adjacencyMatrixType).setArrayExpression(\"adjazenz\").setNodeNames(staedte);\n" +
            "Den Aufruf für die aktuelle Konfiguration kopiert der Button \"copy\" des visuellen Debuggers in die Zwischenablage. Die Aufrufe halten das Programm nicht an.",
        "en": "Configures the visual debugger (tab \"Visualized\" of the debugger) by method chaining, e.g.\n" +
            "VisualDebugger.setType(VisualDebugger.arrayType).setArrayExpression(\"numbers\").addIndexExpressions(\"i\", \"j\");\n" +
            "or VisualDebugger.setType(VisualDebugger.objectType).setStartObjectExpression(\"list\").addReferenceExpression(\"current\");\n" +
            "or VisualDebugger.setType(VisualDebugger.adjacencyMatrixType).setArrayExpression(\"adjacency\").setNodeNames(cities);\n" +
            "Button \"copy\" of the visual debugger copies the calls for the current configuration to the clipboard. The calls don't pause the program.",
    })

    static visualDebuggerArrayTypeComment = () => lm({
        "de": "Visualisierungstyp \"Array\" (Array mit Indizes und Zwischenwerten), siehe VisualDebugger.setType.",
        "en": "Visualizer type \"array\" (array with indices and temporary values), see VisualDebugger.setType.",
    })

    static visualDebuggerObjectTypeComment = () => lm({
        "de": "Visualisierungstyp \"Objektgraph\" (Objekte ab einem Startobjekt und Referenzen darauf), siehe VisualDebugger.setType.",
        "en": "Visualizer type \"object graph\" (objects reachable from a start object, references to them), see VisualDebugger.setType.",
    })

    static visualDebuggerAdjacencyMatrixTypeComment = () => lm({
        "de": "Visualisierungstyp \"Adjazenzmatrix\" (Graph, gegeben durch seine Adjazenzmatrix), siehe VisualDebugger.setType. " +
            "Die Matrix legt man mit setArrayExpression oder setArray fest: Eine Kante von Knoten i zu Knoten j gibt es, wenn matrix[i][j] " +
            "nicht 0, false, unendlich, NaN, Integer.MAX_VALUE oder Long.MAX_VALUE ist; der Wert ist das Gewicht der Kante.",
        "en": "Visualizer type \"adjacency matrix\" (graph given by its adjacency matrix), see VisualDebugger.setType. " +
            "The matrix is set with setArrayExpression or setArray: there's an edge from node i to node j if matrix[i][j] is not 0, false, " +
            "infinity, NaN, Integer.MAX_VALUE or Long.MAX_VALUE; the value is the weight of the edge.",
    })

    static #visualDebuggerChaining = () => lm({
        "de": " Gibt null zurück, damit weitere Methoden angehängt werden können: VisualDebugger.setType(...).setArrayExpression(...)...",
        "en": " Returns null so that further methods can be chained: VisualDebugger.setType(...).setArrayExpression(...)...",
    })

    static #visualDebuggerArrayOnly = () => lm({
        "de": " Nur beim Visualisierungstyp VisualDebugger.arrayType möglich, sonst wird eine IllegalStateException geworfen.",
        "en": " Only possible with visualizer type VisualDebugger.arrayType, otherwise an IllegalStateException is thrown.",
    })

    static #visualDebuggerArrayOrMatrixOnly = () => lm({
        "de": " Nur bei den Visualisierungstypen VisualDebugger.arrayType und VisualDebugger.adjacencyMatrixType möglich, sonst wird eine IllegalStateException geworfen.",
        "en": " Only possible with visualizer types VisualDebugger.arrayType and VisualDebugger.adjacencyMatrixType, otherwise an IllegalStateException is thrown.",
    })

    static #visualDebuggerMatrixOnly = () => lm({
        "de": " Nur beim Visualisierungstyp VisualDebugger.adjacencyMatrixType möglich, sonst wird eine IllegalStateException geworfen.",
        "en": " Only possible with visualizer type VisualDebugger.adjacencyMatrixType, otherwise an IllegalStateException is thrown.",
    })

    static #visualDebuggerObjectsOnly = () => lm({
        "de": " Nur beim Visualisierungstyp VisualDebugger.objectType möglich, sonst wird eine IllegalStateException geworfen.",
        "en": " Only possible with visualizer type VisualDebugger.objectType, otherwise an IllegalStateException is thrown.",
    })

    static visualDebuggerSetTypeComment = () => lm({
        "de": "Beginnt eine neue Konfiguration des visuellen Debuggers mit dem Visualisierungstyp VisualDebugger.arrayType, VisualDebugger.objectType " +
            "oder VisualDebugger.adjacencyMatrixType (ohne Datenquellen).",
        "en": "Starts a new configuration of the visual debugger with visualizer type VisualDebugger.arrayType, VisualDebugger.objectType " +
            "or VisualDebugger.adjacencyMatrixType (without datasources).",
    }) + JRC.#visualDebuggerChaining()

    static visualDebuggerSetArrayExpressionComment = () => lm({
        "de": "Legt den Ausdruck fest, dessen Wert (Array oder Liste, bei einer Adjazenzmatrix ein zweidimensionales Array bzw. eine Liste von Listen) dargestellt wird, z. B. \"zahlen\".",
        "en": "Sets the expression whose value (array or list, with an adjacency matrix a two-dimensional array or a list of lists) is shown, e.g. \"numbers\".",
    }) + JRC.#visualDebuggerArrayOrMatrixOnly() + JRC.#visualDebuggerChaining()

    static visualDebuggerSetArrayComment = () => lm({
        "de": "Legt das dargestellte Array (bzw. die Adjazenzmatrix) direkt fest (statt durch einen Ausdruck). Ist der Wert kein Array, wird eine IllegalArgumentException geworfen.",
        "en": "Sets the array (resp. the adjacency matrix) that is shown directly (instead of by an expression). If the value is no array, an IllegalArgumentException is thrown.",
    }) + JRC.#visualDebuggerArrayOrMatrixOnly() + JRC.#visualDebuggerChaining()

    static visualDebuggerAddIndexExpressionsComment = () => lm({
        "de": "Fügt Indizes hinzu, die am Array angezeigt werden, z. B. addIndexExpressions(\"i\", \"j\").",
        "en": "Adds indices which are shown at the array, e.g. addIndexExpressions(\"i\", \"j\").",
    }) + JRC.#visualDebuggerArrayOnly() + JRC.#visualDebuggerChaining()

    static visualDebuggerAddIndexExpressionComment = () => lm({
        "de": "Fügt einen Index hinzu (oder ändert seine Dimension). Dimension 1: erster Index (Zeile), 2: zweiter Index (Spalte) eines zweidimensionalen Arrays.",
        "en": "Adds an index (or changes its dimension). Dimension 1: first index (row), 2: second index (column) of a two-dimensional array.",
    }) + JRC.#visualDebuggerArrayOnly() + JRC.#visualDebuggerChaining()

    static visualDebuggerAddTempValueExpressionsComment = () => lm({
        "de": "Fügt Zwischenwerte hinzu, die neben dem Array angezeigt werden, z. B. addTempValueExpressions(\"temp\").",
        "en": "Adds temporary values which are shown next to the array, e.g. addTempValueExpressions(\"temp\").",
    }) + JRC.#visualDebuggerArrayOnly() + JRC.#visualDebuggerChaining()

    static visualDebuggerSetStartObjectExpressionComment = () => lm({
        "de": "Legt den Ausdruck des Startobjekts fest, z. B. \"liste\": Der Objektgraph zeigt die Objekte, die von ihm aus erreichbar sind.",
        "en": "Sets the expression of the start object, e.g. \"list\": the object graph shows the objects that are reachable from it.",
    }) + JRC.#visualDebuggerObjectsOnly() + JRC.#visualDebuggerChaining()

    static visualDebuggerSetStartObjectComment = () => lm({
        "de": "Legt das Startobjekt direkt fest (statt durch einen Ausdruck). Bei null oder einem Array wird eine IllegalArgumentException geworfen.",
        "en": "Sets the start object directly (instead of by an expression). null or an array cause an IllegalArgumentException.",
    }) + JRC.#visualDebuggerObjectsOnly() + JRC.#visualDebuggerChaining()

    static visualDebuggerAddReferenceExpressionComment = () => lm({
        "de": "Fügt eine Referenz hinzu, z. B. \"aktuell\": Sie wird als Pfeil auf das Objekt dargestellt, auf das der Ausdruck verweist.",
        "en": "Adds a reference, e.g. \"current\": it is shown as arrow to the object which the expression refers to.",
    }) + JRC.#visualDebuggerObjectsOnly() + JRC.#visualDebuggerChaining()

    static visualDebuggerSetMaxDepthComment = () => lm({
        "de": "Legt fest, wie weit der Objektgraph vom Startobjekt und den Referenzen aus verfolgt wird (0: nur diese Objekte selbst; Standard: unbegrenzt). " +
            "Bei einem Wert < 0 wird eine IllegalArgumentException geworfen.",
        "en": "Sets how far the object graph is followed from the start object and the references (0: only these objects themselves; default: unlimited). " +
            "A value < 0 causes an IllegalArgumentException.",
    }) + JRC.#visualDebuggerObjectsOnly() + JRC.#visualDebuggerChaining()

    static visualDebuggerSetNodeNamesComment = () => lm({
        "de": "Legt die Namen der Knoten der Adjazenzmatrix fest: names[i] ist der Name von Knoten i (statt seines Index). Bei null wird eine IllegalArgumentException geworfen.",
        "en": "Sets the names of the nodes of the adjacency matrix: names[i] is the name of node i (instead of its index). null causes an IllegalArgumentException.",
    }) + JRC.#visualDebuggerMatrixOnly() + JRC.#visualDebuggerChaining()

    static visualDebuggerCornerComment = () => lm({
        "de": "Ecke eines Objekts, siehe VisualDebugger.addObjectRibbon.",
        "en": "Corner of an object, see VisualDebugger.addObjectRibbon.",
    })

    static #visualDebuggerObjectMark = () => lm({
        "de": " Ist das Objekt null, geschieht nichts.",
        "en": " If the object is null, nothing happens.",
    })

    static #visualDebuggerMarkRemoved = () => lm({
        "de": " Die Markierung bleibt, bis sie entfernt wird oder das nächste Programm startet.",
        "en": " The mark stays until it is removed or the next program starts.",
    })

    static #visualDebuggerElementRange = () => lm({
        "de": " mit den Indizes von indexFrom bis indexTo (jeweils einschließlich). Indizes außerhalb des Arrays werden ignoriert. " +
            "Bei zweidimensionalen Arrays sind die Elemente ganze Zeilen, bei einer Adjazenzmatrix die Knoten.",
        "en": " with indices from indexFrom to indexTo (both inclusive). Indices outside of the array are ignored. " +
            "The elements of two-dimensional arrays are whole rows, those of an adjacency matrix the nodes.",
    })

    static visualDebuggerSetObjectBorderComment = () => lm({
        "de": "Zeichnet das Objekt im Objektgraphen mit einem dicken Rand in der angegebenen Farbe, z. B. setObjectBorder(knoten, 0xff0000).",
        "en": "Draws the object in the object graph with a thick border in the given color, e.g. setObjectBorder(node, 0xff0000).",
    }) + JRC.#visualDebuggerMarkRemoved() + JRC.#visualDebuggerObjectMark() + JRC.#visualDebuggerChaining()

    static visualDebuggerAddObjectRibbonComment = () => lm({
        "de": "Zeichnet im Objektgraphen einen schrägen farbigen Streifen über eine Ecke des Objekts, z. B. addObjectRibbon(knoten, 0xff0000, VisualDebugger.topLeft). " +
            "Mögliche Ecken: VisualDebugger.topLeft, topRight, bottomLeft und bottomRight. Jede Ecke kann einen Streifen haben.",
        "en": "Draws a diagonal colored ribbon across a corner of the object in the object graph, e.g. addObjectRibbon(node, 0xff0000, VisualDebugger.topLeft). " +
            "Possible corners: VisualDebugger.topLeft, topRight, bottomLeft and bottomRight. Each corner may have one ribbon.",
    }) + JRC.#visualDebuggerMarkRemoved() + JRC.#visualDebuggerObjectMark() + JRC.#visualDebuggerChaining()

    static visualDebuggerRemoveObjectBorderComment = () => lm({
        "de": "Entfernt den mit setObjectBorder gesetzten Rand des Objekts.",
        "en": "Removes the border of the object set by setObjectBorder.",
    }) + JRC.#visualDebuggerObjectMark() + JRC.#visualDebuggerChaining()

    static visualDebuggerRemoveObjectRibbonComment = () => lm({
        "de": "Entfernt den mit addObjectRibbon gesetzten Streifen an der angegebenen Ecke des Objekts.",
        "en": "Removes the ribbon set by addObjectRibbon from the given corner of the object.",
    }) + JRC.#visualDebuggerObjectMark() + JRC.#visualDebuggerChaining()

    static visualDebuggerSetArrayElementsBorderComment = () => lm({
        "de": "Zeichnet einen dicken farbigen Rand um die Elemente des dargestellten Arrays",
        "en": "Draws a thick colored border around the elements of the array shown",
    }) + JRC.#visualDebuggerElementRange() + JRC.#visualDebuggerMarkRemoved() + JRC.#visualDebuggerChaining()

    static visualDebuggerFillArrayElementsComment = () => lm({
        "de": "Setzt die Hintergrundfarbe der Elemente des dargestellten Arrays",
        "en": "Sets the background color of the elements of the array shown",
    }) + JRC.#visualDebuggerElementRange() + JRC.#visualDebuggerMarkRemoved() + JRC.#visualDebuggerChaining()

    static #visualDebuggerCell = () => lm({
        "de": " in Zeile index1 und Spalte index2 des dargestellten zweidimensionalen Arrays. Indizes außerhalb des Arrays werden ignoriert. " +
            "Bei einer Adjazenzmatrix ist das Element die Kante von Knoten index1 zu Knoten index2: Der Rand färbt ihre Linie, die Hintergrundfarbe ihr Gewicht.",
        "en": " in row index1 and column index2 of the two-dimensional array shown. Indices outside of the array are ignored. " +
            "With an adjacency matrix the element is the edge from node index1 to node index2: the border colors its line, the background color its weight.",
    })

    static visualDebuggerSetArrayElementsBorder2DComment = () => lm({
        "de": "Zeichnet einen dicken farbigen Rand um das Element",
        "en": "Draws a thick colored border around the element",
    }) + JRC.#visualDebuggerCell() + JRC.#visualDebuggerMarkRemoved() + JRC.#visualDebuggerChaining()

    static visualDebuggerFillArrayElements2DComment = () => lm({
        "de": "Setzt die Hintergrundfarbe des Elements",
        "en": "Sets the background color of the element",
    }) + JRC.#visualDebuggerCell() + JRC.#visualDebuggerMarkRemoved() + JRC.#visualDebuggerChaining()

    static visualDebuggerRemoveBorderFromArrayElements2DComment = () => lm({
        "de": "Entfernt den mit setArrayElementsBorder2D oder setArrayElementsBorder gesetzten Rand des Elements",
        "en": "Removes the border set by setArrayElementsBorder2D or setArrayElementsBorder from the element",
    }) + JRC.#visualDebuggerCell() + JRC.#visualDebuggerChaining()

    static visualDebuggerRemoveFillFromArrayElements2DComment = () => lm({
        "de": "Entfernt die mit fillArrayElements2D oder fillArrayElements gesetzte Hintergrundfarbe des Elements",
        "en": "Removes the background color set by fillArrayElements2D or fillArrayElements from the element",
    }) + JRC.#visualDebuggerCell() + JRC.#visualDebuggerChaining()

    static visualDebuggerRemoveBorderFromArrayElementsComment = () => lm({
        "de": "Entfernt den mit setArrayElementsBorder gesetzten Rand der Elemente",
        "en": "Removes the border set by setArrayElementsBorder from the elements",
    }) + JRC.#visualDebuggerElementRange() + JRC.#visualDebuggerChaining()

    static visualDebuggerRemoveFillFromArrayElementsComment = () => lm({
        "de": "Entfernt die mit fillArrayElements gesetzte Hintergrundfarbe der Elemente",
        "en": "Removes the background color set by fillArrayElements from the elements",
    }) + JRC.#visualDebuggerElementRange() + JRC.#visualDebuggerChaining()

    /**
     * Assertions class
     */

    static assertEqualsComment = () => lm({
        "de": `Prüft, ob der erwartete Wert gleich dem tatsächlichen Wert ist. Das Ergebnis der Prüfung wird dem Testrunner mitgeteilt.`,
        "en": `Checks if the expected value is equal to the actual value. The result of the check is reported to the test runner.`,
        "fr": `Vérifie si la valeur attendue est égale à la valeur réelle. Le résultat de la vérification est signalé au testeur.`,
    })

    static assertThrowsComment = () => lm({
        "de": `Prüft, ob der übergebene Codeblock eine Exception wirft. Das Ergebnis der Prüfung wird dem Testrunner mitgeteilt.`,
        "en": `Checks if the given code block throws an exception. The result of the check is reported to the test runner.`,
        "fr": `Vérifie si le bloc de code donné lance une exception. Le résultat de la vérification est signalé au testeur.`,
    })

    static assertTrueComment = () => lm({
        "de": `Prüft, ob der übergebene Wert true ist. Das Ergebnis der Prüfung wird dem Testrunner mitgeteilt.`,
        "en": `Checks if the given value is true. The result of the check is reported to the test runner.`,
        "fr": `Vérifie si la valeur donnée est vraie. Le résultat de la vérification est signalé au testeur.`,
    })

    static assertFalseComment = () => lm({
        "de": `Prüft, ob der übergebene Wert false ist. Das Ergebnis der Prüfung wird dem Testrunner mitgeteilt.`,
        "en": `Checks if the given value is false. The result of the check is reported to the test runner.`,
        "fr": `Vérifie si la valeur donnée est fausse. Le résultat de la vérification est signalé au testeur.`,
    })

    static assertCodeReachedComment = () => lm({
        "de": `Prüft, ob die Codestelle, an der diese Methode aufgerufen wird, erreicht wurde. Das Ergebnis der Prüfung wird dem Testrunner mitgeteilt.`,
        "en": `Checks if the given code block was reached. The result of the check is reported to the test runner.`,
        "fr": `Vérifie si le bloc de code donné a été atteint. Le résultat de la vérification est signalé au testeur.`,
    })

    static failComment = () => lm({
        "de": `Meldet dem Testrunner, dass der Test fehlgeschlagen ist.`,
        "en": `Reports to the test runner that the test has failed.`,
        "fr": `Signale au testeur que le test a échoué.`,
    })

    /**
     * Functional interfaces (java.util.function)
     */
    static functionInterfaceComment = () => lm({
        "de": "Funktion, die einen Wert in einen anderen Wert umwandelt.",
        "en": "Function that accepts one argument and produces a result.",
    })

    static functionApplyComment = () => lm({
        "de": "Wendet die Funktion auf das übergebene Argument an und gibt das Ergebnis zurück.",
        "en": "Applies this function to the given argument and returns the result.",
    })

    static functionAndThenComment = () => lm({
        "de": "Gibt eine Funktion zurück, die zuerst diese Funktion und dann auf deren Ergebnis die Funktion after anwendet.",
        "en": "Returns a composed function that first applies this function and then the function after to its result.",
    })

    static functionComposeComment = () => lm({
        "de": "Gibt eine Funktion zurück, die zuerst die Funktion before und dann auf deren Ergebnis diese Funktion anwendet.",
        "en": "Returns a composed function that first applies the function before and then this function to its result.",
    })

    static functionIdentityComment = () => lm({
        "de": "Gibt eine Funktion zurück, die ihr Argument unverändert zurückgibt.",
        "en": "Returns a function that always returns its input argument.",
    })

    static predicateInterfaceComment = () => lm({
        "de": "Bedingung (Funktion mit Rückgabewert boolean) für einen Wert.",
        "en": "Predicate (boolean-valued function) of one argument.",
    })

    static predicateTestComment = () => lm({
        "de": "Gibt true zurück, wenn das Argument die Bedingung erfüllt.",
        "en": "Evaluates this predicate on the given argument.",
    })

    static predicateNegateComment = () => lm({
        "de": "Gibt die Verneinung dieser Bedingung zurück.",
        "en": "Returns a predicate that represents the logical negation of this predicate.",
    })

    static predicateAndComment = () => lm({
        "de": "Gibt eine Bedingung zurück, die genau dann erfüllt ist, wenn diese Bedingung und die Bedingung other erfüllt sind. other wird nur ausgewertet, wenn diese Bedingung erfüllt ist.",
        "en": "Returns a predicate that represents a short-circuiting logical AND of this predicate and another.",
    })

    static predicateOrComment = () => lm({
        "de": "Gibt eine Bedingung zurück, die genau dann erfüllt ist, wenn diese Bedingung oder die Bedingung other erfüllt ist. other wird nur ausgewertet, wenn diese Bedingung nicht erfüllt ist.",
        "en": "Returns a predicate that represents a short-circuiting logical OR of this predicate and another.",
    })

    static predicateNotComment = () => lm({
        "de": "Gibt die Verneinung der übergebenen Bedingung zurück.",
        "en": "Returns a predicate that is the negation of the supplied predicate.",
    })

    static supplierInterfaceComment = () => lm({
        "de": "Lieferant von Werten: Funktion ohne Parameter, die einen Wert zurückgibt.",
        "en": "Supplier of results: function without arguments that returns a value.",
    })

    static supplierGetComment = () => lm({
        "de": "Gibt einen Wert zurück.",
        "en": "Gets a result.",
    })

    static biFunctionInterfaceComment = () => lm({
        "de": "Funktion, die zwei Werte in einen Wert umwandelt.",
        "en": "Function that accepts two arguments and produces a result.",
    })

    static biFunctionApplyComment = () => lm({
        "de": "Wendet die Funktion auf die übergebenen Argumente an und gibt das Ergebnis zurück.",
        "en": "Applies this function to the given arguments and returns the result.",
    })

    static unaryOperatorInterfaceComment = () => lm({
        "de": "Funktion, deren Argument und Ergebnis denselben Typ haben.",
        "en": "Operation on a single operand that produces a result of the same type as its operand.",
    })

    static binaryOperatorInterfaceComment = () => lm({
        "de": "Funktion mit zwei Argumenten, deren Argumente und Ergebnis denselben Typ haben.",
        "en": "Operation upon two operands of the same type, producing a result of the same type as the operands.",
    })

    static biPredicateInterfaceComment = () => lm({
        "de": "Bedingung (Funktion mit Rückgabewert boolean) für zwei Werte.",
        "en": "Predicate (boolean-valued function) of two arguments.",
    })

    static intFunctionInterfaceComment = () => lm({
        "de": "Funktion, die einen int-Wert in einen Wert umwandelt.",
        "en": "Function that accepts an int-valued argument and produces a result.",
    })

    static toIntFunctionInterfaceComment = () => lm({
        "de": "Funktion, die einen Wert in einen int-Wert umwandelt.",
        "en": "Function that produces an int-valued result.",
    })

    static toDoubleFunctionInterfaceComment = () => lm({
        "de": "Funktion, die einen Wert in einen double-Wert umwandelt.",
        "en": "Function that produces a double-valued result.",
    })

    static intPredicateInterfaceComment = () => lm({
        "de": "Bedingung (Funktion mit Rückgabewert boolean) für einen int-Wert.",
        "en": "Predicate (boolean-valued function) of one int-valued argument.",
    })

    static intUnaryOperatorInterfaceComment = () => lm({
        "de": "Funktion, die einen int-Wert in einen int-Wert umwandelt.",
        "en": "Operation on a single int-valued operand that produces an int-valued result.",
    })

    static intBinaryOperatorInterfaceComment = () => lm({
        "de": "Funktion, die zwei int-Werte in einen int-Wert umwandelt.",
        "en": "Operation upon two int-valued operands and producing an int-valued result.",
    })

    static intConsumerInterfaceComment = () => lm({
        "de": "Operation, die einen int-Wert verarbeitet und kein Ergebnis zurückgibt.",
        "en": "Operation that accepts a single int-valued argument and returns no result.",
    })

    static consumerAcceptComment = () => lm({
        "de": "Führt die Operation mit dem übergebenen Argument aus.",
        "en": "Performs this operation on the given argument.",
    })

    /**
     * Comparator
     */
    static comparatorReversedComment = () => lm({
        "de": "Gibt einen Comparator zurück, der umgekehrt sortiert wie dieser.",
        "en": "Returns a comparator that imposes the reverse ordering of this comparator.",
    })

    static comparatorThenComparingComment = () => lm({
        "de": "Gibt einen Comparator zurück, der zuerst mit diesem Comparator vergleicht und bei Gleichheit mit dem Comparator other.",
        "en": "Returns a lexicographic-order comparator with another comparator: if this comparator considers two elements equal, other determines the order.",
    })

    static comparatorThenComparingKeyComment = () => lm({
        "de": "Gibt einen Comparator zurück, der zuerst mit diesem Comparator vergleicht und bei Gleichheit die Schlüssel vergleicht, die keyExtractor zu den Objekten liefert.",
        "en": "Returns a lexicographic-order comparator: if this comparator considers two elements equal, the keys keyExtractor extracts from them determine the order.",
    })

    static comparatorComparingComment = () => lm({
        "de": "Gibt einen Comparator zurück, der Objekte anhand der Schlüssel vergleicht, die keyExtractor zu ihnen liefert. Beispiel: Comparator.comparing(Person::getName)",
        "en": "Returns a comparator that compares objects by the keys keyExtractor extracts from them. Example: Comparator.comparing(Person::getName)",
    })

    static comparatorNaturalOrderComment = () => lm({
        "de": "Gibt einen Comparator zurück, der nach der natürlichen Ordnung (Methode compareTo) sortiert.",
        "en": "Returns a comparator that compares Comparable objects in natural order (method compareTo).",
    })

    static comparatorReverseOrderComment = () => lm({
        "de": "Gibt einen Comparator zurück, der umgekehrt zur natürlichen Ordnung (bzw. umgekehrt zum übergebenen Comparator) sortiert.",
        "en": "Returns a comparator that imposes the reverse of the natural ordering (or of the given comparator).",
    })

    /**
     * Arrays
     */
    static arraysToStringComment = () => lm({
        "de": "Gibt die Elemente des Arrays als Zeichenkette zurück, z.B. [1, 2, 3].",
        "en": "Returns a string representation of the contents of the array, e.g. [1, 2, 3].",
    })

    static arraysDeepToStringComment = () => lm({
        "de": "Gibt die Elemente des Arrays als Zeichenkette zurück; Elemente, die selbst Arrays sind, werden ebenfalls ausgegeben, z.B. [[1, 2], [3, 4]].",
        "en": "Returns a string representation of the \"deep contents\" of the array, e.g. [[1, 2], [3, 4]].",
    })

    static arraysSortComment = () => lm({
        "de": "Sortiert die Elemente des Arrays aufsteigend.",
        "en": "Sorts the array into ascending numerical order.",
    })

    static arraysSortRangeComment = () => lm({
        "de": "Sortiert die Elemente des Arrays von Index fromIndex (einschließlich) bis toIndex (ausschließlich) aufsteigend.",
        "en": "Sorts the range from fromIndex (inclusive) to toIndex (exclusive) of the array into ascending order.",
    })

    static arraysSortObjectsComment = () => lm({
        "de": "Sortiert die Elemente des Arrays nach ihrer natürlichen Ordnung (Methode compareTo). Gleiche Elemente behalten ihre Reihenfolge.",
        "en": "Sorts the array into ascending order, according to the natural ordering of its elements (method compareTo). The sort is stable.",
    })

    static arraysSortWithComparatorComment = () => lm({
        "de": "Sortiert die Elemente des Arrays mithilfe des übergebenen Comparators. Gleiche Elemente behalten ihre Reihenfolge.",
        "en": "Sorts the array according to the order induced by the specified comparator. The sort is stable.",
    })

    static arraysFillComment = () => lm({
        "de": "Setzt alle Elemente des Arrays (bzw. die Elemente von fromIndex bis toIndex - 1) auf den übergebenen Wert.",
        "en": "Assigns the specified value to each element of the array (or of the range from fromIndex to toIndex - 1).",
    })

    static arraysEqualsComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn beide Arrays gleich lang sind und an jeder Position gleiche Elemente enthalten.",
        "en": "Returns true if the two arrays have the same length and contain equal elements in the same order.",
    })

    static arraysCopyOfComment = () => lm({
        "de": "Gibt eine Kopie des Arrays mit der Länge newLength zurück. Ist das neue Array länger, werden die übrigen Elemente mit dem Standardwert (0, false, null) belegt.",
        "en": "Copies the array, truncating or padding with default values (0, false, null) so the copy has the specified length.",
    })

    static arraysCopyOfRangeComment = () => lm({
        "de": "Gibt eine Kopie der Elemente von Index from (einschließlich) bis to (ausschließlich) zurück.",
        "en": "Copies the specified range from (inclusive) to (exclusive) of the array into a new array.",
    })

    static arraysBinarySearchComment = () => lm({
        "de": "Sucht key im aufsteigend sortierten Array durch binäre Suche. Gibt den Index von key zurück, falls key enthalten ist, sonst -(Einfügeposition) - 1.",
        "en": "Searches the sorted array for key using the binary search algorithm. Returns the index of key if it is contained in the array, otherwise -(insertion point) - 1.",
    })

    static arraysStreamComment = () => lm({
        "de": "Gibt einen Stream der Elemente des Arrays zurück.",
        "en": "Returns a stream with the array as its source.",
    })

    /**
     * IntStream, Stream
     */
    static intStreamClassComment = () => lm({
        "de": "Folge von int-Werten, die mit Methoden wie filter, map, sum verarbeitet werden kann.",
        "en": "Sequence of int values supporting aggregate operations like filter, map, sum.",
    })

    static intStreamRangeComment = () => lm({
        "de": "Gibt den IntStream der Zahlen von startInclusive (einschließlich) bis endExclusive (ausschließlich) zurück.",
        "en": "Returns an IntStream from startInclusive (inclusive) to endExclusive (exclusive) by an incremental step of 1.",
    })

    static intStreamRangeClosedComment = () => lm({
        "de": "Gibt den IntStream der Zahlen von startInclusive bis endInclusive (jeweils einschließlich) zurück.",
        "en": "Returns an IntStream from startInclusive (inclusive) to endInclusive (inclusive) by an incremental step of 1.",
    })

    static intStreamOfComment = () => lm({
        "de": "Gibt den IntStream der übergebenen Werte zurück.",
        "en": "Returns an IntStream whose elements are the specified values.",
    })

    static intStreamBoxedComment = () => lm({
        "de": "Gibt einen Stream<Integer> mit denselben Werten zurück.",
        "en": "Returns a Stream consisting of the elements of this stream, each boxed to an Integer.",
    })

    static intStreamSumComment = () => lm({
        "de": "Gibt die Summe der Werte zurück.",
        "en": "Returns the sum of elements in this stream.",
    })

    static streamFilterComment = () => lm({
        "de": "Gibt einen Stream mit den Elementen zurück, die die Bedingung erfüllen.",
        "en": "Returns a stream consisting of the elements of this stream that match the given predicate.",
    })

    static streamMapComment = () => lm({
        "de": "Gibt einen Stream mit den Ergebnissen der Funktion für die Elemente dieses Streams zurück.",
        "en": "Returns a stream consisting of the results of applying the given function to the elements of this stream.",
    })

    static streamForEachComment = () => lm({
        "de": "Führt die Operation für jedes Element des Streams aus.",
        "en": "Performs an action for each element of this stream.",
    })

    static streamAnyMatchComment = () => lm({
        "de": "Gibt true zurück, wenn mindestens ein Element die Bedingung erfüllt.",
        "en": "Returns whether any elements of this stream match the provided predicate.",
    })

    static streamAllMatchComment = () => lm({
        "de": "Gibt true zurück, wenn alle Elemente die Bedingung erfüllen.",
        "en": "Returns whether all elements of this stream match the provided predicate.",
    })

    static streamNoneMatchComment = () => lm({
        "de": "Gibt true zurück, wenn kein Element die Bedingung erfüllt.",
        "en": "Returns whether no elements of this stream match the provided predicate.",
    })

    static streamReduceComment = () => lm({
        "de": "Verknüpft die Elemente nacheinander mit der Operation op, beginnend mit identity, und gibt das Ergebnis zurück.",
        "en": "Performs a reduction on the elements of this stream, using the provided identity value and an associative accumulation function.",
    })

    static streamCountComment = () => lm({
        "de": "Gibt die Anzahl der Elemente zurück.",
        "en": "Returns the count of elements in this stream.",
    })

    static streamToArrayComment = () => lm({
        "de": "Gibt die Elemente als Array zurück.",
        "en": "Returns an array containing the elements of this stream.",
    })

    static streamDistinctComment = () => lm({
        "de": "Gibt einen Stream ohne doppelte Elemente zurück.",
        "en": "Returns a stream consisting of the distinct elements of this stream.",
    })

    static streamSortedComment = () => lm({
        "de": "Gibt einen Stream mit den aufsteigend sortierten Elementen zurück.",
        "en": "Returns a stream consisting of the elements of this stream in sorted order.",
    })

    static streamLimitComment = () => lm({
        "de": "Gibt einen Stream mit höchstens maxSize Elementen (den ersten) zurück.",
        "en": "Returns a stream consisting of the elements of this stream, truncated to be no longer than maxSize in length.",
    })

    static streamSkipComment = () => lm({
        "de": "Gibt einen Stream ohne die ersten n Elemente zurück.",
        "en": "Returns a stream consisting of the remaining elements of this stream after discarding the first n elements.",
    })

    /**
     * Streams, Collectors, Optional, summary statistics (see documentation/claude-tasks/stream-api.md)
     */
    static arraysStreamRangeComment = () => lm({
        "de": "Gibt einen Stream der Elemente des Arrays von startInclusive (einschließlich) bis endExclusive (ausschließlich) zurück.",
        "en": "Returns a stream with the specified range of the array as its source.",
    })

    static stringLinesComment = () => lm({
        "de": "Gibt einen Stream der Zeilen der Zeichenkette zurück (Zeilenenden: \\n, \\r oder \\r\\n).",
        "en": "Returns a stream of lines extracted from this string, separated by line terminators (\\n, \\r or \\r\\n).",
    })

    static patternSplitAsStreamComment = () => lm({
        "de": "Wie split(input), gibt die Teile aber als Stream zurück.",
        "en": "Like split(input), but returns the parts as a stream.",
    })

    static binaryOperatorMinByComment = () => lm({
        "de": "Gibt einen BinaryOperator zurück, der von zwei Elementen das kleinere bzgl. des Comparators zurückgibt (bei Gleichheit das erste).",
        "en": "Returns a BinaryOperator which returns the lesser of two elements according to the specified Comparator (the first one if they are equal).",
    })

    static binaryOperatorMaxByComment = () => lm({
        "de": "Gibt einen BinaryOperator zurück, der von zwei Elementen das größere bzgl. des Comparators zurückgibt (bei Gleichheit das erste).",
        "en": "Returns a BinaryOperator which returns the greater of two elements according to the specified Comparator (the first one if they are equal).",
    })

    static randomIntsComment = () => lm({
        "de": "Gibt einen Stream von Zufallszahlen vom Typ int zurück (alle int-Werte möglich), mit streamSize Werten bzw. unendlich viele, wenn streamSize fehlt.",
        "en": "Returns a stream of pseudorandom int values (streamSize values, or an effectively unlimited stream if streamSize is missing).",
    })

    static randomIntsRangeComment = () => lm({
        "de": "Gibt einen Stream von Zufallszahlen vom Typ int von randomNumberOrigin (einschließlich) bis randomNumberBound (ausschließlich) zurück, mit streamSize Werten bzw. unendlich viele, wenn streamSize fehlt.",
        "en": "Returns a stream of pseudorandom int values, each between randomNumberOrigin (inclusive) and randomNumberBound (exclusive) (streamSize values, or an effectively unlimited stream if streamSize is missing).",
    })

    static randomLongsComment = () => lm({
        "de": "Gibt einen Stream von Zufallszahlen vom Typ long zurück, mit streamSize Werten bzw. unendlich viele, wenn streamSize fehlt.",
        "en": "Returns a stream of pseudorandom long values (streamSize values, or an effectively unlimited stream if streamSize is missing).",
    })

    static randomLongsRangeComment = () => lm({
        "de": "Gibt einen Stream von Zufallszahlen vom Typ long von randomNumberOrigin (einschließlich) bis randomNumberBound (ausschließlich) zurück, mit streamSize Werten bzw. unendlich viele, wenn streamSize fehlt.",
        "en": "Returns a stream of pseudorandom long values, each between randomNumberOrigin (inclusive) and randomNumberBound (exclusive) (streamSize values, or an effectively unlimited stream if streamSize is missing).",
    })

    static randomDoublesComment = () => lm({
        "de": "Gibt einen Stream von Zufallszahlen vom Typ double von 0.0 (einschließlich) bis 1.0 (ausschließlich) zurück, mit streamSize Werten bzw. unendlich viele, wenn streamSize fehlt.",
        "en": "Returns a stream of pseudorandom double values, each between zero (inclusive) and one (exclusive) (streamSize values, or an effectively unlimited stream if streamSize is missing).",
    })

    static randomDoublesRangeComment = () => lm({
        "de": "Gibt einen Stream von Zufallszahlen vom Typ double von randomNumberOrigin (einschließlich) bis randomNumberBound (ausschließlich) zurück, mit streamSize Werten bzw. unendlich viele, wenn streamSize fehlt.",
        "en": "Returns a stream of pseudorandom double values, each between randomNumberOrigin (inclusive) and randomNumberBound (exclusive) (streamSize values, or an effectively unlimited stream if streamSize is missing).",
    })

    static streamInterfaceComment = () => lm({
        "de": "Folge von Elementen, die mit Operationen wie filter, map, sorted und collect verarbeitet wird. Die Zwischenoperationen werden erst ausgeführt, wenn eine abschließende Operation (z. B. forEach, collect, count) die Elemente anfordert, und zwar Element für Element. Ein Stream kann nur einmal benutzt werden. Abweichung von Java: Streams werden immer sequentiell ausgeführt, auch nach parallel().",
        "en": "Sequence of elements supporting aggregate operations like filter, map, sorted and collect. Intermediate operations are executed lazily, element by element, when a terminal operation (e.g. forEach, collect, count) requests the elements. A stream may be used only once. Deviation from java: streams are always executed sequentially, even after parallel().",
    })

    static streamOfComment = () => lm({
        "de": "Gibt einen Stream mit den übergebenen Elementen zurück.",
        "en": "Returns a stream whose elements are the specified values.",
    })

    static streamEmptyComment = () => lm({
        "de": "Gibt einen leeren Stream zurück.",
        "en": "Returns an empty stream.",
    })

    static streamOfNullableComment = () => lm({
        "de": "Gibt einen Stream mit dem Element t zurück, bzw. einen leeren Stream, falls t null ist.",
        "en": "Returns a stream containing a single element t if t is non-null, otherwise returns an empty stream.",
    })

    static streamIterateComment = () => lm({
        "de": "Gibt den unendlichen Stream seed, f(seed), f(f(seed)), ... zurück. Mit limit oder takeWhile kann er begrenzt werden.",
        "en": "Returns an infinite stream produced by iterative application of f to an initial element seed: seed, f(seed), f(f(seed)), ... Use limit or takeWhile to make it finite.",
    })

    static streamIterateWithConditionComment = () => lm({
        "de": "Gibt den Stream seed, next(seed), next(next(seed)), ... zurück, solange hasNext für das Element true ergibt (wie eine for-Schleife).",
        "en": "Returns a stream produced by iterative application of next to an initial element seed, as long as hasNext returns true for the element (like a for loop).",
    })

    static streamGenerateComment = () => lm({
        "de": "Gibt einen unendlichen Stream zurück, dessen Elemente der Supplier s liefert. Mit limit kann er begrenzt werden.",
        "en": "Returns an infinite stream where each element is generated by the provided supplier s. Use limit to make it finite.",
    })

    static streamConcatComment = () => lm({
        "de": "Gibt einen Stream mit den Elementen von a gefolgt von den Elementen von b zurück.",
        "en": "Returns a stream whose elements are all the elements of stream a followed by all the elements of stream b.",
    })

    static streamBuilderComment = () => lm({
        "de": "Gibt einen Builder zurück, mit dem ein Stream Element für Element aufgebaut werden kann.",
        "en": "Returns a builder which builds a stream element by element.",
    })

    static streamFlatMapComment = () => lm({
        "de": "Ersetzt jedes Element durch die Elemente des Streams, den die Funktion für das Element zurückgibt.",
        "en": "Returns a stream consisting of the results of replacing each element of this stream with the contents of the stream produced by applying the provided mapping function to it.",
    })

    static streamMapMultiComment = () => lm({
        "de": "Ersetzt jedes Element durch die Elemente, die die Funktion dem übergebenen Consumer übergibt (beliebig viele).",
        "en": "Returns a stream consisting of the results of replacing each element of this stream with the elements the mapper passes to the given consumer (any number of them).",
    })

    static streamSortedWithComparatorComment = () => lm({
        "de": "Gibt einen Stream mit den Elementen zurück, die mit dem Comparator sortiert sind (stabil).",
        "en": "Returns a stream consisting of the elements of this stream, sorted according to the provided comparator (stable).",
    })

    static streamPeekComment = () => lm({
        "de": "Gibt einen Stream mit denselben Elementen zurück und führt zusätzlich die Aktion für jedes Element aus, wenn es den Stream durchläuft. Nützlich zur Fehlersuche.",
        "en": "Returns a stream consisting of the elements of this stream, additionally performing the provided action on each element as elements are consumed. Useful for debugging.",
    })

    static streamTakeWhileComment = () => lm({
        "de": "Gibt einen Stream mit den ersten Elementen zurück, solange die Bedingung erfüllt ist.",
        "en": "Returns a stream consisting of the longest prefix of elements taken from this stream that match the given predicate.",
    })

    static streamDropWhileComment = () => lm({
        "de": "Gibt einen Stream ohne die ersten Elemente zurück, die die Bedingung erfüllen.",
        "en": "Returns a stream consisting of the remaining elements of this stream after dropping the longest prefix of elements that match the given predicate.",
    })

    static streamParallelComment = () => lm({
        "de": "Gibt in Java einen parallelen Stream zurück. Abweichung von Java: Streams werden in der Online-IDE immer sequentiell ausgeführt.",
        "en": "Returns an equivalent stream that is parallel in java. Deviation from java: streams are always executed sequentially in the Online-IDE.",
    })

    static streamSequentialComment = () => lm({
        "de": "Gibt einen sequentiellen Stream zurück.",
        "en": "Returns an equivalent stream that is sequential.",
    })

    static streamUnorderedComment = () => lm({
        "de": "Gibt einen Stream zurück, bei dem die Reihenfolge keine Rolle spielt. In der Online-IDE ohne Wirkung.",
        "en": "Returns an equivalent stream that is unordered. Has no effect in the Online-IDE.",
    })

    static streamOnCloseComment = () => lm({
        "de": "Gibt den Stream zurück; die Aktion wird ausgeführt, wenn close() aufgerufen wird.",
        "en": "Returns an equivalent stream with an additional close handler, which is run when close() is called.",
    })

    static streamIsParallelComment = () => lm({
        "de": "Gibt true zurück, wenn parallel() aufgerufen wurde (der Stream wird trotzdem sequentiell ausgeführt).",
        "en": "Returns whether parallel() has been called (the stream is executed sequentially anyway).",
    })

    static streamIteratorComment = () => lm({
        "de": "Gibt einen Iterator über die Elemente des Streams zurück.",
        "en": "Returns an iterator for the elements of this stream.",
    })

    static streamCloseComment = () => lm({
        "de": "Schließt den Stream und führt die mit onClose übergebenen Aktionen aus.",
        "en": "Closes this stream, causing all close handlers for this stream pipeline to be called.",
    })

    static streamToArrayWithGeneratorComment = () => lm({
        "de": "Gibt die Elemente in einem Array zurück, das generator erzeugt, z. B. toArray(String[]::new).",
        "en": "Returns an array containing the elements of this stream, using the provided generator function to allocate the returned array, e.g. toArray(String[]::new).",
    })

    static streamReduceToOptionalComment = () => lm({
        "de": "Verknüpft die Elemente nacheinander mit der Operation. Gibt ein leeres Optional zurück, wenn der Stream leer ist.",
        "en": "Performs a reduction on the elements of this stream using an associative accumulation function, and returns an Optional describing the reduced value, if any.",
    })

    static streamReduceWithCombinerComment = () => lm({
        "de": "Verknüpft die Elemente nacheinander mit accumulator, beginnend mit identity. Der combiner wird in der Online-IDE nicht benötigt (sequentielle Ausführung).",
        "en": "Performs a reduction on the elements of this stream, using the provided identity and accumulation function. The combiner isn't needed in the Online-IDE (sequential execution).",
    })

    static streamCollectComment = () => lm({
        "de": "Sammelt die Elemente mit dem Collector, z. B. collect(Collectors.toList()) oder collect(Collectors.groupingBy(...)).",
        "en": "Performs a mutable reduction operation on the elements of this stream using a Collector, e.g. collect(Collectors.toList()) or collect(Collectors.groupingBy(...)).",
    })

    static streamCollectWithSupplierComment = () => lm({
        "de": "Sammelt die Elemente in dem Objekt, das supplier liefert: accumulator fügt jeweils ein Element hinzu. Der combiner wird in der Online-IDE nicht benötigt.",
        "en": "Performs a mutable reduction: accumulator adds each element to the container supplied by supplier. The combiner isn't needed in the Online-IDE.",
    })

    static streamToListComment = () => lm({
        "de": "Gibt eine unveränderbare Liste mit den Elementen zurück.",
        "en": "Returns an unmodifiable List containing the elements of this stream.",
    })

    static streamMinComment = () => lm({
        "de": "Gibt das kleinste Element bzgl. des Comparators zurück (leeres Optional bei leerem Stream).",
        "en": "Returns the minimum element of this stream according to the provided Comparator (empty Optional if the stream is empty).",
    })

    static streamMaxComment = () => lm({
        "de": "Gibt das größte Element bzgl. des Comparators zurück (leeres Optional bei leerem Stream).",
        "en": "Returns the maximum element of this stream according to the provided Comparator (empty Optional if the stream is empty).",
    })

    static streamFindFirstComment = () => lm({
        "de": "Gibt das erste Element zurück (leeres Optional bei leerem Stream). Weitere Elemente werden nicht verarbeitet.",
        "en": "Returns an Optional describing the first element of this stream, or an empty Optional if the stream is empty. No further elements are processed.",
    })

    static streamFindAnyComment = () => lm({
        "de": "Gibt irgendein Element zurück (in der Online-IDE das erste), bzw. ein leeres Optional bei leerem Stream.",
        "en": "Returns an Optional describing some element of the stream (the first one in the Online-IDE), or an empty Optional if the stream is empty.",
    })

    static streamBuilderInterfaceComment = () => lm({
        "de": "Baut einen Stream Element für Element auf: add bzw. accept fügen Elemente hinzu, build gibt den Stream zurück.",
        "en": "Mutable builder for a stream: add or accept add elements, build returns the stream.",
    })

    static streamBuilderAddComment = () => lm({
        "de": "Fügt dem Stream ein Element hinzu.",
        "en": "Adds an element to the stream being built.",
    })

    static streamBuilderBuildComment = () => lm({
        "de": "Gibt den Stream mit den hinzugefügten Elementen zurück. Danach können keine Elemente mehr hinzugefügt werden.",
        "en": "Builds the stream. Afterwards no more elements can be added.",
    })

    static primitiveStreamClassComment = () => lm({
        "de": "Folge von Zahlen, die mit Methoden wie filter, map, sum, average verarbeitet werden kann (wie Stream, siehe dort).",
        "en": "Sequence of primitive values supporting aggregate operations like filter, map, sum, average (like Stream, see there).",
    })

    static primitiveStreamAsLongStreamComment = () => lm({
        "de": "Gibt einen LongStream mit denselben Werten zurück.",
        "en": "Returns a LongStream consisting of the elements of this stream, converted to long.",
    })

    static primitiveStreamAsDoubleStreamComment = () => lm({
        "de": "Gibt einen DoubleStream mit denselben Werten zurück.",
        "en": "Returns a DoubleStream consisting of the elements of this stream, converted to double.",
    })

    static primitiveStreamMinComment = () => lm({
        "de": "Gibt den kleinsten Wert zurück (leeres Optional bei leerem Stream).",
        "en": "Returns an Optional describing the minimum element of this stream, or an empty Optional if this stream is empty.",
    })

    static primitiveStreamMaxComment = () => lm({
        "de": "Gibt den größten Wert zurück (leeres Optional bei leerem Stream).",
        "en": "Returns an Optional describing the maximum element of this stream, or an empty Optional if this stream is empty.",
    })

    static primitiveStreamAverageComment = () => lm({
        "de": "Gibt den Mittelwert zurück (OptionalDouble.empty bei leerem Stream).",
        "en": "Returns an OptionalDouble describing the arithmetic mean of elements of this stream, or an empty optional if this stream is empty.",
    })

    static primitiveStreamSummaryStatisticsComment = () => lm({
        "de": "Gibt Anzahl, Summe, Minimum, Maximum und Mittelwert der Werte zurück.",
        "en": "Returns an object describing count, sum, min, max and average of the elements of this stream.",
    })

    static collectorInterfaceComment = () => lm({
        "de": "Beschreibt, wie die Elemente eines Streams gesammelt werden (Parameter von Stream.collect). Fertige Collectoren liefert die Klasse Collectors.",
        "en": "Describes how the elements of a stream are accumulated (parameter of Stream.collect). Class Collectors provides common collectors.",
    })

    static collectorSupplierComment = () => lm({
        "de": "Gibt die Funktion zurück, die einen neuen Ergebnisbehälter erzeugt.",
        "en": "A function that creates and returns a new mutable result container.",
    })

    static collectorAccumulatorComment = () => lm({
        "de": "Gibt die Funktion zurück, die ein Element in den Ergebnisbehälter einfügt.",
        "en": "A function that folds a value into a mutable result container.",
    })

    static collectorCombinerComment = () => lm({
        "de": "Gibt die Funktion zurück, die zwei Ergebnisbehälter vereinigt (wird in der Online-IDE nicht benötigt).",
        "en": "A function that accepts two partial results and merges them (not needed in the Online-IDE).",
    })

    static collectorFinisherComment = () => lm({
        "de": "Gibt die Funktion zurück, die aus dem Ergebnisbehälter das Ergebnis berechnet.",
        "en": "Perform the final transformation from the intermediate accumulation type A to the final result type R.",
    })

    static collectorCharacteristicsMethodComment = () => lm({
        "de": "Gibt die Eigenschaften des Collectors zurück.",
        "en": "Returns a Set of Collector.Characteristics indicating the characteristics of this Collector.",
    })

    static collectorCharacteristicsComment = () => lm({
        "de": "Eigenschaften eines Collectors.",
        "en": "Characteristics indicating properties of a Collector.",
    })

    static collectorOfComment = () => lm({
        "de": "Gibt einen Collector zurück, der durch die übergebenen Funktionen beschrieben ist.",
        "en": "Returns a new Collector described by the given functions.",
    })

    static collectorsClassComment = () => lm({
        "de": "Fertige Collectoren für Stream.collect, z. B. Collectors.toList(), Collectors.groupingBy(...), Collectors.joining(\", \").",
        "en": "Common collectors for Stream.collect, e.g. Collectors.toList(), Collectors.groupingBy(...), Collectors.joining(\", \").",
    })

    static collectorsToListComment = () => lm({
        "de": "Sammelt die Elemente in einer Liste (ArrayList).",
        "en": "Returns a Collector that accumulates the input elements into a new List (ArrayList).",
    })

    static collectorsToUnmodifiableListComment = () => lm({
        "de": "Sammelt die Elemente in einer unveränderbaren Liste (null-Elemente sind nicht erlaubt).",
        "en": "Returns a Collector that accumulates the input elements into an unmodifiable List (null elements are not allowed).",
    })

    static collectorsToSetComment = () => lm({
        "de": "Sammelt die Elemente in einer Menge (HashSet); gleiche Elemente (equals) kommen nur einmal vor.",
        "en": "Returns a Collector that accumulates the input elements into a new Set (HashSet).",
    })

    static collectorsToUnmodifiableSetComment = () => lm({
        "de": "Sammelt die Elemente in einer unveränderbaren Menge.",
        "en": "Returns a Collector that accumulates the input elements into an unmodifiable Set.",
    })

    static collectorsToCollectionComment = () => lm({
        "de": "Sammelt die Elemente in der Collection, die collectionFactory erzeugt, z. B. toCollection(TreeSet::new).",
        "en": "Returns a Collector that accumulates the input elements into a new Collection created by collectionFactory, e.g. toCollection(TreeSet::new).",
    })

    static collectorsJoiningComment = () => lm({
        "de": "Verkettet die Elemente zu einer Zeichenkette, getrennt durch delimiter, mit prefix am Anfang und suffix am Ende. Abweichung von Java: nur für Streams von Strings (es gibt kein CharSequence).",
        "en": "Returns a Collector that concatenates the input elements, separated by the specified delimiter, with the specified prefix and suffix. Deviation from java: for streams of Strings only (there is no CharSequence).",
    })

    static collectorsCountingComment = () => lm({
        "de": "Zählt die Elemente.",
        "en": "Returns a Collector that counts the number of input elements.",
    })

    static collectorsSummingComment = () => lm({
        "de": "Summiert die Werte, die mapper für die Elemente liefert.",
        "en": "Returns a Collector that produces the sum of the values mapper returns for the input elements.",
    })

    static collectorsAveragingComment = () => lm({
        "de": "Berechnet den Mittelwert der Werte, die mapper für die Elemente liefert (0, falls es keine Elemente gibt).",
        "en": "Returns a Collector that produces the arithmetic mean of the values mapper returns for the input elements (0 if there are no elements).",
    })

    static collectorsSummarizingComment = () => lm({
        "de": "Berechnet Anzahl, Summe, Minimum, Maximum und Mittelwert der Werte, die mapper für die Elemente liefert.",
        "en": "Returns a Collector which produces summary statistics (count, sum, min, max, average) of the values mapper returns for the input elements.",
    })

    static collectorsMinByComment = () => lm({
        "de": "Bestimmt das kleinste Element bzgl. des Comparators (als Optional).",
        "en": "Returns a Collector that produces the minimal element according to the given Comparator, described as an Optional.",
    })

    static collectorsMaxByComment = () => lm({
        "de": "Bestimmt das größte Element bzgl. des Comparators (als Optional).",
        "en": "Returns a Collector that produces the maximal element according to the given Comparator, described as an Optional.",
    })

    static collectorsReducingComment = () => lm({
        "de": "Verknüpft die Elemente nacheinander mit der Operation op (wie Stream.reduce).",
        "en": "Returns a Collector which performs a reduction of its input elements using the specified BinaryOperator (like Stream.reduce).",
    })

    static collectorsMappingComment = () => lm({
        "de": "Wendet mapper auf jedes Element an und sammelt die Ergebnisse mit downstream, z. B. groupingBy(Person::city, mapping(Person::name, toList())).",
        "en": "Adapts the downstream Collector by applying mapper to each input element, e.g. groupingBy(Person::city, mapping(Person::name, toList())).",
    })

    static collectorsFilteringComment = () => lm({
        "de": "Sammelt nur die Elemente mit downstream, die die Bedingung erfüllen.",
        "en": "Adapts the downstream Collector by accepting only the elements that match the predicate.",
    })

    static collectorsFlatMappingComment = () => lm({
        "de": "Sammelt die Elemente der Streams, die mapper für die Elemente liefert, mit downstream.",
        "en": "Adapts the downstream Collector by applying a flat mapping function to each input element.",
    })

    static collectorsCollectingAndThenComment = () => lm({
        "de": "Sammelt mit downstream und wendet dann finisher auf das Ergebnis an.",
        "en": "Adapts a Collector to perform an additional finishing transformation.",
    })

    static collectorsTeeingComment = () => lm({
        "de": "Sammelt die Elemente mit beiden Collectoren und verknüpft die beiden Ergebnisse mit merger.",
        "en": "Returns a Collector that is a composite of two downstream collectors whose results are merged by the merger function.",
    })

    static collectorsGroupingByComment = () => lm({
        "de": "Gruppiert die Elemente nach dem Schlüssel, den classifier liefert: Ergebnis ist eine Map Schlüssel -> Liste der Elemente (bzw. Ergebnis von downstream). Abweichung von Java: die HashMap der Online-IDE gibt die Schlüssel in der Reihenfolge des Einfügens aus.",
        "en": "Groups the elements according to the key classifier returns: the result is a map key -> list of elements (or result of downstream). Deviation from java: the HashMap of the Online-IDE iterates in insertion order.",
    })

    static collectorsPartitioningByComment = () => lm({
        "de": "Teilt die Elemente in zwei Gruppen ein: Ergebnis ist eine Map mit den Schlüsseln false und true.",
        "en": "Partitions the input elements according to a Predicate: the result is a map with keys false and true.",
    })

    static collectorsToMapComment = () => lm({
        "de": "Sammelt die Elemente in einer Map: Schlüssel und Wert liefern keyMapper und valueMapper. Bei doppelten Schlüsseln wird eine IllegalStateException geworfen.",
        "en": "Returns a Collector that accumulates elements into a Map whose keys and values are the result of applying the provided mapping functions. Duplicate keys lead to an IllegalStateException.",
    })

    static collectorsToMapWithMergeComment = () => lm({
        "de": "Sammelt die Elemente in einer Map: Schlüssel und Wert liefern keyMapper und valueMapper. Bei doppelten Schlüsseln werden die Werte mit mergeFunction verknüpft.",
        "en": "Returns a Collector that accumulates elements into a Map whose keys and values are the result of applying the provided mapping functions. Values of duplicate keys are merged with mergeFunction.",
    })

    static collectorsToUnmodifiableMapComment = () => lm({
        "de": "Wie toMap, aber das Ergebnis ist eine unveränderbare Map.",
        "en": "Like toMap, but the result is an unmodifiable Map.",
    })

    static optionalOfNullableComment = () => lm({
        "de": "Gibt ein Optional mit dem Wert zurück, bzw. ein leeres Optional, falls der Wert null ist.",
        "en": "Returns an Optional describing the given value, if non-null, otherwise returns an empty Optional.",
    })

    static optionalGetComment = () => lm({
        "de": "Gibt den Wert zurück. Wirft eine NoSuchElementException, wenn kein Wert vorhanden ist.",
        "en": "If a value is present, returns the value, otherwise throws NoSuchElementException.",
    })

    static optionalIsPresentComment = () => lm({
        "de": "Gibt true zurück, wenn ein Wert vorhanden ist.",
        "en": "If a value is present, returns true, otherwise false.",
    })

    static optionalIfPresentOrElseComment = () => lm({
        "de": "Führt action mit dem Wert aus, falls einer vorhanden ist, ansonsten emptyAction.",
        "en": "If a value is present, performs the given action with the value, otherwise performs the given empty-based action.",
    })

    static optionalFilterComment = () => lm({
        "de": "Gibt dieses Optional zurück, wenn ein Wert vorhanden ist, der die Bedingung erfüllt, ansonsten ein leeres Optional.",
        "en": "If a value is present, and the value matches the given predicate, returns an Optional describing the value, otherwise returns an empty Optional.",
    })

    static optionalOrComment = () => lm({
        "de": "Gibt dieses Optional zurück, wenn ein Wert vorhanden ist, ansonsten das Optional, das supplier liefert.",
        "en": "If a value is present, returns an Optional describing the value, otherwise returns an Optional produced by the supplying function.",
    })

    static optionalStreamComment = () => lm({
        "de": "Gibt einen Stream mit dem Wert zurück, bzw. einen leeren Stream, wenn kein Wert vorhanden ist.",
        "en": "If a value is present, returns a stream containing only that value, otherwise returns an empty stream.",
    })

    static optionalOrElseGetComment = () => lm({
        "de": "Gibt den Wert zurück, falls einer vorhanden ist, ansonsten den Wert, den supplier liefert.",
        "en": "If a value is present, returns the value, otherwise returns the result produced by the supplying function.",
    })

    static optionalOrElseThrowComment = () => lm({
        "de": "Gibt den Wert zurück. Wirft eine NoSuchElementException, wenn kein Wert vorhanden ist.",
        "en": "If a value is present, returns the value, otherwise throws NoSuchElementException.",
    })

    static optionalOrElseThrowSupplierComment = () => lm({
        "de": "Gibt den Wert zurück. Wenn kein Wert vorhanden ist, wird die Exception geworfen, die exceptionSupplier liefert.",
        "en": "If a value is present, returns the value, otherwise throws an exception produced by the exception supplying function.",
    })

    static optionalHashCodeComment = () => lm({
        "de": "Gibt den Hashcode des Werts zurück, bzw. 0, wenn kein Wert vorhanden ist.",
        "en": "Returns the hash code of the value, if present, otherwise 0 (zero) if no value is present.",
    })

    static optionalPrimitiveClassComment = () => lm({
        "de": "Ein Wert oder kein Wert (leer), z. B. Ergebnis von IntStream.max().",
        "en": "A container object which may or may not contain a value, e.g. result of IntStream.max().",
    })

    static summaryStatisticsClassComment = () => lm({
        "de": "Berechnet Anzahl, Summe, Minimum, Maximum und Mittelwert von Zahlen, z. B. Ergebnis von IntStream.summaryStatistics().",
        "en": "A state object for collecting statistics such as count, min, max, sum, and average, e.g. result of IntStream.summaryStatistics().",
    })

    static summaryStatisticsConstructorComment = () => lm({
        "de": "Erzeugt ein Objekt ohne Werte.",
        "en": "Constructs an empty instance.",
    })

    static summaryStatisticsAcceptComment = () => lm({
        "de": "Berücksichtigt einen weiteren Wert.",
        "en": "Records a new value into the summary information.",
    })

    static summaryStatisticsCombineComment = () => lm({
        "de": "Berücksichtigt die Werte des anderen Objekts.",
        "en": "Combines the state of another instance into this one.",
    })

    static summaryStatisticsGetCountComment = () => lm({
        "de": "Gibt die Anzahl der Werte zurück.",
        "en": "Returns the count of values recorded.",
    })

    static summaryStatisticsGetSumComment = () => lm({
        "de": "Gibt die Summe der Werte zurück.",
        "en": "Returns the sum of values recorded, or zero if no values have been recorded.",
    })

    static summaryStatisticsGetMinComment = () => lm({
        "de": "Gibt den kleinsten Wert zurück (bei int: Integer.MAX_VALUE, falls es keine Werte gibt).",
        "en": "Returns the minimum value recorded (for int: Integer.MAX_VALUE if no values have been recorded).",
    })

    static summaryStatisticsGetMaxComment = () => lm({
        "de": "Gibt den größten Wert zurück (bei int: Integer.MIN_VALUE, falls es keine Werte gibt).",
        "en": "Returns the maximum value recorded (for int: Integer.MIN_VALUE if no values have been recorded).",
    })

    static summaryStatisticsGetAverageComment = () => lm({
        "de": "Gibt den Mittelwert zurück (0, falls es keine Werte gibt).",
        "en": "Returns the arithmetic mean of values recorded, or zero if no values have been recorded.",
    })

    static longFunctionInterfaceComment = () => lm({
        "de": "Funktion, die einen long-Wert in einen Wert umwandelt.",
        "en": "Function that accepts a long-valued argument and produces a result.",
    })

    static doubleFunctionInterfaceComment = () => lm({
        "de": "Funktion, die einen double-Wert in einen Wert umwandelt.",
        "en": "Function that accepts a double-valued argument and produces a result.",
    })

    static toLongFunctionInterfaceComment = () => lm({
        "de": "Funktion, die einen Wert in einen long-Wert umwandelt.",
        "en": "Function that produces a long-valued result.",
    })

    static toIntBiFunctionInterfaceComment = () => lm({
        "de": "Funktion, die aus zwei Werten einen int-Wert berechnet.",
        "en": "Function that accepts two arguments and produces an int-valued result.",
    })

    static toLongBiFunctionInterfaceComment = () => lm({
        "de": "Funktion, die aus zwei Werten einen long-Wert berechnet.",
        "en": "Function that accepts two arguments and produces a long-valued result.",
    })

    static toDoubleBiFunctionInterfaceComment = () => lm({
        "de": "Funktion, die aus zwei Werten einen double-Wert berechnet.",
        "en": "Function that accepts two arguments and produces a double-valued result.",
    })

    static longPredicateInterfaceComment = () => lm({
        "de": "Bedingung für einen long-Wert.",
        "en": "Predicate (boolean-valued function) of one long-valued argument.",
    })

    static doublePredicateInterfaceComment = () => lm({
        "de": "Bedingung für einen double-Wert.",
        "en": "Predicate (boolean-valued function) of one double-valued argument.",
    })

    static longUnaryOperatorInterfaceComment = () => lm({
        "de": "Operation, die aus einem long-Wert einen long-Wert berechnet.",
        "en": "Operation on a single long-valued operand that produces a long-valued result.",
    })

    static doubleUnaryOperatorInterfaceComment = () => lm({
        "de": "Operation, die aus einem double-Wert einen double-Wert berechnet.",
        "en": "Operation on a single double-valued operand that produces a double-valued result.",
    })

    static longBinaryOperatorInterfaceComment = () => lm({
        "de": "Operation, die aus zwei long-Werten einen long-Wert berechnet.",
        "en": "Operation upon two long-valued operands that produces a long-valued result.",
    })

    static doubleBinaryOperatorInterfaceComment = () => lm({
        "de": "Operation, die aus zwei double-Werten einen double-Wert berechnet.",
        "en": "Operation upon two double-valued operands that produces a double-valued result.",
    })

    static primitiveConversionFunctionInterfaceComment = () => lm({
        "de": "Funktion, die einen Wert eines primitiven Datentyps in einen Wert eines anderen primitiven Datentyps umwandelt.",
        "en": "Function that converts a value of a primitive type into a value of another primitive type.",
    })

    static longConsumerInterfaceComment = () => lm({
        "de": "Operation, die einen long-Wert verarbeitet und kein Ergebnis zurückgibt.",
        "en": "Operation that accepts a single long-valued argument and returns no result.",
    })

    static doubleConsumerInterfaceComment = () => lm({
        "de": "Operation, die einen double-Wert verarbeitet und kein Ergebnis zurückgibt.",
        "en": "Operation that accepts a single double-valued argument and returns no result.",
    })

    static objPrimitiveConsumerInterfaceComment = () => lm({
        "de": "Operation, die ein Objekt und einen Wert eines primitiven Datentyps verarbeitet und kein Ergebnis zurückgibt.",
        "en": "Operation that accepts an object-valued and a primitive-valued argument, and returns no result.",
    })

    static primitiveSupplierInterfaceComment = () => lm({
        "de": "Lieferant von Werten eines primitiven Datentyps: Funktion ohne Parameter, die einen Wert zurückgibt.",
        "en": "Supplier of primitive-valued results.",
    })

    /**
     * Collections
     */
    static collectionsMaxComment = () => lm({
        "de": "Gibt das größte Element der Collection zurück (natürliche Ordnung bzw. nach dem übergebenen Comparator). Wirft eine NoSuchElementException, wenn die Collection leer ist.",
        "en": "Returns the maximum element of the collection, according to the natural ordering (or the given comparator). Throws a NoSuchElementException if the collection is empty.",
    })

    static collectionsMinComment = () => lm({
        "de": "Gibt das kleinste Element der Collection zurück (natürliche Ordnung bzw. nach dem übergebenen Comparator). Wirft eine NoSuchElementException, wenn die Collection leer ist.",
        "en": "Returns the minimum element of the collection, according to the natural ordering (or the given comparator). Throws a NoSuchElementException if the collection is empty.",
    })

    static collectionsReverseComment = () => lm({
        "de": "Kehrt die Reihenfolge der Elemente der Liste um.",
        "en": "Reverses the order of the elements in the specified list.",
    })

    static collectionsSwapComment = () => lm({
        "de": "Vertauscht die Elemente an den Positionen i und j der Liste.",
        "en": "Swaps the elements at the specified positions in the specified list.",
    })

    static collectionsFrequencyComment = () => lm({
        "de": "Gibt zurück, wie viele Elemente der Collection gleich o sind (Methode equals).",
        "en": "Returns the number of elements in the specified collection equal to the specified object (method equals).",
    })

    static collectionsFillComment = () => lm({
        "de": "Ersetzt alle Elemente der Liste durch obj.",
        "en": "Replaces all of the elements of the specified list with the specified element.",
    })

    static collectionsAddAllComment = () => lm({
        "de": "Fügt alle übergebenen Elemente zur Collection hinzu. Gibt true zurück, wenn sich die Collection dadurch geändert hat.",
        "en": "Adds all of the specified elements to the specified collection. Returns true if the collection changed as a result of the call.",
    })

    static collectionsNCopiesComment = () => lm({
        "de": "Gibt eine unveränderliche Liste zurück, die n-mal das Objekt o enthält.",
        "en": "Returns an immutable list consisting of n copies of the specified object.",
    })

    static collectionsEmptyListComment = () => lm({
        "de": "Gibt eine leere, unveränderliche Liste zurück.",
        "en": "Returns an empty, immutable list.",
    })

    static collectionsUnmodifiableListComment = () => lm({
        "de": "Gibt eine unveränderliche Liste mit den Elementen der übergebenen Liste zurück. (Abweichung von Java: Spätere Änderungen der übergebenen Liste wirken sich nicht aus.)",
        "en": "Returns an unmodifiable list with the elements of the specified list. (Unlike java, later changes of the specified list are not visible in it.)",
    })

    /**
     * List, Set, Map: of, copyOf
     */
    static listOfComment = () => lm({
        "de": "Gibt eine unveränderliche Liste mit den übergebenen Elementen zurück. null-Elemente sind nicht erlaubt.",
        "en": "Returns an unmodifiable list containing the given elements. Null elements are not allowed.",
    })

    static listCopyOfComment = () => lm({
        "de": "Gibt eine unveränderliche Liste mit den Elementen der übergebenen Collection zurück.",
        "en": "Returns an unmodifiable list containing the elements of the given collection.",
    })

    static setOfComment = () => lm({
        "de": "Gibt eine unveränderliche Menge mit den übergebenen Elementen zurück. null-Elemente und doppelte Elemente sind nicht erlaubt.",
        "en": "Returns an unmodifiable set containing the given elements. Null elements and duplicates are not allowed.",
    })

    static setCopyOfComment = () => lm({
        "de": "Gibt eine unveränderliche Menge mit den Elementen der übergebenen Collection zurück.",
        "en": "Returns an unmodifiable set containing the elements of the given collection.",
    })

    static mapOfComment = () => lm({
        "de": "Gibt eine unveränderliche Map mit den übergebenen Schlüssel-Wert-Paaren zurück (k1, v1, k2, v2, ...). null und doppelte Schlüssel sind nicht erlaubt.",
        "en": "Returns an unmodifiable map containing the given mappings (k1, v1, k2, v2, ...). Null keys and values and duplicate keys are not allowed.",
    })

    static mapEntryComment = () => lm({
        "de": "Gibt ein unveränderliches Schlüssel-Wert-Paar zurück.",
        "en": "Returns an unmodifiable Map.Entry containing the given key and value.",
    })

    /**
     * Map: default methods, entries
     */
    static mapEntrySetComment = () => lm({
        "de": "Gibt die Menge der Schlüssel-Wert-Paare (Map.Entry) der Map zurück. Typische Verwendung: for (Map.Entry<String, Integer> e : map.entrySet()) { ... e.getKey() ... e.getValue() ... }",
        "en": "Returns a set view of the mappings (Map.Entry) contained in this map. Typical use: for (Map.Entry<String, Integer> e : map.entrySet()) { ... e.getKey() ... e.getValue() ... }",
    })

    static mapGetOrDefaultComment = () => lm({
        "de": "Gibt den Wert zum Schlüssel key zurück bzw. defaultValue, falls die Map den Schlüssel nicht enthält.",
        "en": "Returns the value to which the specified key is mapped, or defaultValue if this map contains no mapping for the key.",
    })

    static mapPutIfAbsentComment = () => lm({
        "de": "Speichert value zum Schlüssel key, falls die Map zu key noch keinen Wert (oder null) enthält. Gibt den bisherigen Wert zurück (null, falls es keinen gab).",
        "en": "If the specified key is not already associated with a value (or is mapped to null), associates it with the given value. Returns the previous value (or null).",
    })

    static mapMergeComment = () => lm({
        "de": "Falls die Map zu key noch keinen Wert enthält, wird value gespeichert. Andernfalls wird der Wert durch das Ergebnis von remappingFunction(alterWert, value) ersetzt (bzw. entfernt, falls das Ergebnis null ist). Beispiel zum Zählen: map.merge(wort, 1, Integer::sum)",
        "en": "If the specified key is not already associated with a value, associates it with value. Otherwise, replaces the value with the result of remappingFunction(oldValue, value), or removes it if the result is null. Example for counting: map.merge(word, 1, Integer::sum)",
    })

    static mapComputeIfAbsentComment = () => lm({
        "de": "Falls die Map zu key noch keinen Wert enthält, wird mappingFunction(key) berechnet und gespeichert (außer es ist null). Gibt den (neuen oder vorhandenen) Wert zurück. Beispiel: map.computeIfAbsent(key, k -> new ArrayList<>()).add(x)",
        "en": "If the specified key is not already associated with a value, computes its value using mappingFunction(key) and enters it into this map unless null. Returns the current (existing or computed) value. Example: map.computeIfAbsent(key, k -> new ArrayList<>()).add(x)",
    })

    static mapComputeIfPresentComment = () => lm({
        "de": "Falls die Map zu key einen Wert enthält, wird er durch remappingFunction(key, alterWert) ersetzt (bzw. entfernt, falls das Ergebnis null ist). Gibt den neuen Wert zurück.",
        "en": "If the value for the specified key is present, computes a new mapping given the key and its current value (removes it if the result is null). Returns the new value.",
    })

    static mapComputeComment = () => lm({
        "de": "Speichert zum Schlüssel key das Ergebnis von remappingFunction(key, alterWert) (alterWert ist null, falls es keinen gibt). Ist das Ergebnis null, wird der Schlüssel entfernt. Gibt den neuen Wert zurück.",
        "en": "Attempts to compute a mapping for the specified key and its current mapped value (or null if there is no current mapping). If the result is null, the mapping is removed. Returns the new value.",
    })

    static mapReplaceComment = () => lm({
        "de": "Ersetzt den Wert zum Schlüssel key durch value, falls die Map key enthält. Gibt den bisherigen Wert zurück (null, falls key nicht enthalten war).",
        "en": "Replaces the entry for the specified key only if it is currently mapped to some value. Returns the previous value (or null).",
    })

    static mapEntryInterfaceComment = () => lm({
        "de": "Schlüssel-Wert-Paar einer Map (siehe Map.entrySet()).",
        "en": "A map entry (key-value pair), see Map.entrySet().",
    })

    static mapEntryGetKeyComment = () => lm({
        "de": "Gibt den Schlüssel zurück.",
        "en": "Returns the key corresponding to this entry.",
    })

    static mapEntryGetValueComment = () => lm({
        "de": "Gibt den Wert zurück.",
        "en": "Returns the value corresponding to this entry.",
    })

    static mapEntrySetValueComment = () => lm({
        "de": "Ersetzt den Wert (auch in der Map, aus der das Paar stammt) und gibt den bisherigen Wert zurück.",
        "en": "Replaces the value corresponding to this entry with the specified value (writes through to the map). Returns the old value.",
    })

    static mapEntryComparingByKeyComment = () => lm({
        "de": "Gibt einen Comparator zurück, der Map.Entry-Objekte nach ihren Schlüsseln vergleicht.",
        "en": "Returns a comparator that compares Map.Entry objects by key.",
    })

    static mapEntryComparingByValueComment = () => lm({
        "de": "Gibt einen Comparator zurück, der Map.Entry-Objekte nach ihren Werten vergleicht.",
        "en": "Returns a comparator that compares Map.Entry objects by value.",
    })

    static hashMapCopyConstructorComment = () => lm({
        "de": "Erstellt eine HashMap mit den Schlüssel-Wert-Paaren der übergebenen Map.",
        "en": "Constructs a new HashMap with the same mappings as the specified map.",
    })

    /**
     * TreeMap
     */
    static treeMapClassComment = () => lm({
        "de": "Map, deren Schlüssel sortiert sind (natürliche Ordnung, d.h. Methode compareTo, oder Comparator). Die Methoden keySet, entrySet, forEach usw. liefern die Schlüssel in aufsteigender Reihenfolge.",
        "en": "Map whose keys are sorted according to their natural ordering (method compareTo) or by a comparator. keySet, entrySet, forEach etc. return the keys in ascending order.",
    })

    static treeMapConstructorComment = () => lm({
        "de": "Erstellt eine leere TreeMap, deren Schlüssel nach ihrer natürlichen Ordnung (Methode compareTo) sortiert werden.",
        "en": "Constructs a new, empty tree map, using the natural ordering of its keys (method compareTo).",
    })

    static treeMapConstructorComparatorComment = () => lm({
        "de": "Erstellt eine leere TreeMap, deren Schlüssel mit dem übergebenen Comparator sortiert werden.",
        "en": "Constructs a new, empty tree map, ordered according to the given comparator.",
    })

    static treeMapConstructorMapComment = () => lm({
        "de": "Erstellt eine TreeMap mit den Schlüssel-Wert-Paaren der übergebenen Map.",
        "en": "Constructs a new tree map containing the same mappings as the given map.",
    })

    static treeMapKeySetComment = () => lm({
        "de": "Gibt die Menge der Schlüssel in aufsteigender Reihenfolge zurück. Entfernt man Schlüssel aus der Menge, so werden sie auch aus der Map entfernt.",
        "en": "Returns a set view of the keys in ascending order. Removing keys from the set removes them from the map.",
    })

    static treeMapEntrySetComment = () => lm({
        "de": "Gibt die Menge der Schlüssel-Wert-Paare in aufsteigender Reihenfolge der Schlüssel zurück.",
        "en": "Returns a set view of the mappings in ascending key order.",
    })

    static treeMapFirstKeyComment = () => lm({
        "de": "Gibt den kleinsten Schlüssel zurück. Wirft eine NoSuchElementException, wenn die Map leer ist.",
        "en": "Returns the first (lowest) key. Throws a NoSuchElementException if this map is empty.",
    })

    static treeMapLastKeyComment = () => lm({
        "de": "Gibt den größten Schlüssel zurück. Wirft eine NoSuchElementException, wenn die Map leer ist.",
        "en": "Returns the last (highest) key. Throws a NoSuchElementException if this map is empty.",
    })

    static treeMapFirstEntryComment = () => lm({
        "de": "Gibt das Schlüssel-Wert-Paar mit dem kleinsten Schlüssel zurück (null, falls die Map leer ist).",
        "en": "Returns the mapping with the least key, or null if the map is empty.",
    })

    static treeMapLastEntryComment = () => lm({
        "de": "Gibt das Schlüssel-Wert-Paar mit dem größten Schlüssel zurück (null, falls die Map leer ist).",
        "en": "Returns the mapping with the greatest key, or null if the map is empty.",
    })

    static treeMapPollFirstEntryComment = () => lm({
        "de": "Entfernt das Schlüssel-Wert-Paar mit dem kleinsten Schlüssel und gibt es zurück (null, falls die Map leer ist).",
        "en": "Removes and returns the mapping with the least key, or null if the map is empty.",
    })

    static treeMapPollLastEntryComment = () => lm({
        "de": "Entfernt das Schlüssel-Wert-Paar mit dem größten Schlüssel und gibt es zurück (null, falls die Map leer ist).",
        "en": "Removes and returns the mapping with the greatest key, or null if the map is empty.",
    })

    static treeMapFloorKeyComment = () => lm({
        "de": "Gibt den größten Schlüssel (bzw. sein Paar) zurück, der kleiner oder gleich key ist (null, falls es keinen gibt).",
        "en": "Returns the greatest key (or its mapping) less than or equal to the given key, or null if there is no such key.",
    })

    static treeMapCeilingKeyComment = () => lm({
        "de": "Gibt den kleinsten Schlüssel (bzw. sein Paar) zurück, der größer oder gleich key ist (null, falls es keinen gibt).",
        "en": "Returns the least key (or its mapping) greater than or equal to the given key, or null if there is no such key.",
    })

    static treeMapLowerKeyComment = () => lm({
        "de": "Gibt den größten Schlüssel (bzw. sein Paar) zurück, der echt kleiner als key ist (null, falls es keinen gibt).",
        "en": "Returns the greatest key (or its mapping) strictly less than the given key, or null if there is no such key.",
    })

    static treeMapHigherKeyComment = () => lm({
        "de": "Gibt den kleinsten Schlüssel (bzw. sein Paar) zurück, der echt größer als key ist (null, falls es keinen gibt).",
        "en": "Returns the least key (or its mapping) strictly greater than the given key, or null if there is no such key.",
    })

    static treeMapComparatorComment = () => lm({
        "de": "Gibt den Comparator zurück, nach dem die Schlüssel sortiert werden (null bei natürlicher Ordnung).",
        "en": "Returns the comparator used to order the keys, or null if the map uses the natural ordering of its keys.",
    })

    /**
     * Queue, Deque, ArrayDeque
     */
    static queueElementComment = () => lm({
        "de": "Gibt das erste Element zurück, ohne es zu entfernen. Wirft eine NoSuchElementException, wenn die Queue leer ist.",
        "en": "Retrieves, but does not remove, the head of this queue. Throws a NoSuchElementException if this queue is empty.",
    })

    static dequePollFirstComment = () => lm({
        "de": "Entfernt das erste Element und gibt es zurück (null, falls die Deque leer ist).",
        "en": "Retrieves and removes the first element of this deque, or returns null if this deque is empty.",
    })

    static dequePollLastComment = () => lm({
        "de": "Entfernt das letzte Element und gibt es zurück (null, falls die Deque leer ist).",
        "en": "Retrieves and removes the last element of this deque, or returns null if this deque is empty.",
    })

    static dequeOfferFirstComment = () => lm({
        "de": "Fügt das Element am Anfang ein und gibt true zurück.",
        "en": "Inserts the specified element at the front of this deque and returns true.",
    })

    static dequeOfferLastComment = () => lm({
        "de": "Fügt das Element am Ende ein und gibt true zurück.",
        "en": "Inserts the specified element at the end of this deque and returns true.",
    })

    static dequeGetFirstComment = () => lm({
        "de": "Gibt das erste Element zurück, ohne es zu entfernen. Wirft eine NoSuchElementException, wenn die Deque leer ist.",
        "en": "Retrieves, but does not remove, the first element of this deque. Throws a NoSuchElementException if this deque is empty.",
    })

    static dequeGetLastComment = () => lm({
        "de": "Gibt das letzte Element zurück, ohne es zu entfernen. Wirft eine NoSuchElementException, wenn die Deque leer ist.",
        "en": "Retrieves, but does not remove, the last element of this deque. Throws a NoSuchElementException if this deque is empty.",
    })

    static arrayDequeClassComment = () => lm({
        "de": "Warteschlange, bei der an beiden Enden Elemente eingefügt und entnommen werden können. Kann als Stack (push, pop, peek) und als Queue (offer, poll, peek) verwendet werden. null-Elemente sind nicht erlaubt.",
        "en": "Double ended queue: elements can be added and removed at both ends. Usable as a stack (push, pop, peek) and as a queue (offer, poll, peek). Null elements are not allowed.",
    })

    static arrayDequeConstructorComment = () => lm({
        "de": "Erstellt eine leere ArrayDeque.",
        "en": "Constructs an empty array deque.",
    })

    /**
     * StringBuilder, StringBuffer
     */
    static stringBuilderClassComment = () => lm({
        "de": "Veränderliche Zeichenkette. Mit append, insert, delete usw. kann eine Zeichenkette schrittweise effizient aufgebaut werden; toString() liefert sie als String.",
        "en": "Mutable sequence of characters. append, insert, delete etc. build a string efficiently step by step; toString() returns it as String.",
    })

    static stringBuilderConstructorComment = () => lm({
        "de": "Erstellt eine leere veränderliche Zeichenkette.",
        "en": "Constructs a string builder with no characters in it.",
    })

    static stringBuilderConstructorStringComment = () => lm({
        "de": "Erstellt eine veränderliche Zeichenkette mit dem Inhalt str.",
        "en": "Constructs a string builder initialized to the contents of the specified string.",
    })

    static stringBuilderConstructorCapacityComment = () => lm({
        "de": "Erstellt eine leere veränderliche Zeichenkette (die Kapazität hat hier keine Bedeutung).",
        "en": "Constructs a string builder with no characters in it (the capacity has no meaning here).",
    })

    static stringBuilderAppendComment = () => lm({
        "de": "Hängt die Zeichenkettendarstellung des Arguments an und gibt dieses Objekt zurück (so dass Aufrufe verkettet werden können: sb.append(\"a\").append(1)).",
        "en": "Appends the string representation of the argument and returns this object (so calls can be chained: sb.append(\"a\").append(1)).",
    })

    static stringBuilderInsertComment = () => lm({
        "de": "Fügt die Zeichenkettendarstellung des Arguments an der Position offset ein und gibt dieses Objekt zurück.",
        "en": "Inserts the string representation of the argument at position offset and returns this object.",
    })

    static stringBuilderReverseComment = () => lm({
        "de": "Kehrt die Reihenfolge der Zeichen um und gibt dieses Objekt zurück.",
        "en": "Reverses the sequence of characters and returns this object.",
    })

    static stringBuilderDeleteComment = () => lm({
        "de": "Entfernt die Zeichen von Index start (einschließlich) bis end (ausschließlich) und gibt dieses Objekt zurück.",
        "en": "Removes the characters from start (inclusive) to end (exclusive) and returns this object.",
    })

    static stringBuilderDeleteCharAtComment = () => lm({
        "de": "Entfernt das Zeichen an der Position index und gibt dieses Objekt zurück.",
        "en": "Removes the char at the specified position and returns this object.",
    })

    static stringBuilderReplaceComment = () => lm({
        "de": "Ersetzt die Zeichen von Index start (einschließlich) bis end (ausschließlich) durch str und gibt dieses Objekt zurück.",
        "en": "Replaces the characters from start (inclusive) to end (exclusive) with str and returns this object.",
    })

    static stringBuilderSetCharAtComment = () => lm({
        "de": "Ersetzt das Zeichen an der Position index durch ch.",
        "en": "The character at the specified index is set to ch.",
    })

    static stringBuilderSetLengthComment = () => lm({
        "de": "Kürzt die Zeichenkette auf die Länge newLength bzw. verlängert sie mit Zeichen '\\u0000'.",
        "en": "Truncates the sequence to newLength or extends it with characters '\\u0000'.",
    })

    /**
     * String
     */
    static stringStripComment = () => lm({
        "de": "Gibt die Zeichenkette ohne Leerraum (Leerzeichen, Tabulatoren, Zeilenumbrüche, ...) am Anfang und am Ende zurück.",
        "en": "Returns this string with all leading and trailing white space removed.",
    })

    static stringStripLeadingComment = () => lm({
        "de": "Gibt die Zeichenkette ohne Leerraum am Anfang zurück.",
        "en": "Returns this string with all leading white space removed.",
    })

    static stringStripTrailingComment = () => lm({
        "de": "Gibt die Zeichenkette ohne Leerraum am Ende zurück.",
        "en": "Returns this string with all trailing white space removed.",
    })

    static stringIsBlankComment = () => lm({
        "de": "Gibt true zurück, wenn die Zeichenkette leer ist oder nur aus Leerraum besteht.",
        "en": "Returns true if the string is empty or contains only white space.",
    })

    static stringRepeatComment = () => lm({
        "de": "Gibt die Zeichenkette count-mal hintereinander zurück.",
        "en": "Returns a string whose value is the concatenation of this string repeated count times.",
    })

    static stringCharsComment = () => lm({
        "de": "Gibt einen IntStream der Zeichen (als int-Werte) zurück.",
        "en": "Returns an IntStream of int zero-extending the char values from this sequence.",
    })

    static stringJoinComment = () => lm({
        "de": "Gibt die Elemente verbunden durch delimiter zurück, z.B. String.join(\", \", \"a\", \"b\") ergibt \"a, b\".",
        "en": "Returns the elements joined together with a copy of the specified delimiter, e.g. String.join(\", \", \"a\", \"b\") returns \"a, b\".",
    })

    /**
     * Integer, Long, Double, Character
     */
    static integerToBinaryStringComment = () => lm({
        "de": "Gibt die Zahl im Zweiersystem zurück (negative Zahlen im Zweierkomplement).",
        "en": "Returns a string representation of the argument as an unsigned integer in base 2 (negative numbers in two's complement).",
    })

    static integerToHexStringComment = () => lm({
        "de": "Gibt die Zahl im Sechzehnersystem zurück (negative Zahlen im Zweierkomplement).",
        "en": "Returns a string representation of the argument as an unsigned integer in base 16 (negative numbers in two's complement).",
    })

    static integerToOctalStringComment = () => lm({
        "de": "Gibt die Zahl im Achtersystem zurück (negative Zahlen im Zweierkomplement).",
        "en": "Returns a string representation of the argument as an unsigned integer in base 8 (negative numbers in two's complement).",
    })

    static integerCompareComment = () => lm({
        "de": "Vergleicht x und y: Gibt einen negativen Wert zurück, falls x < y, 0, falls x == y, und einen positiven Wert, falls x > y.",
        "en": "Compares x and y: returns a negative value if x < y, 0 if x == y and a positive value if x > y.",
    })

    static integerSumComment = () => lm({
        "de": "Gibt die Summe a + b zurück (nützlich als Methodenreferenz, z.B. Integer::sum).",
        "en": "Returns the sum a + b (useful as method reference, e.g. Integer::sum).",
    })

    static integerSignumComment = () => lm({
        "de": "Gibt -1 zurück, falls die Zahl negativ ist, 0, falls sie 0 ist, und 1, falls sie positiv ist.",
        "en": "Returns -1 if the argument is negative, 0 if it is zero and 1 if it is positive.",
    })

    static integerBitCountComment = () => lm({
        "de": "Gibt die Anzahl der Einsen in der Binärdarstellung (Zweierkomplement) zurück.",
        "en": "Returns the number of one-bits in the two's complement binary representation.",
    })

    static integerNumberOfLeadingZerosComment = () => lm({
        "de": "Gibt die Anzahl der führenden Nullen in der 32-Bit-Binärdarstellung zurück.",
        "en": "Returns the number of zero bits preceding the highest-order one-bit in the 32 bit representation.",
    })

    static integerNumberOfTrailingZerosComment = () => lm({
        "de": "Gibt die Anzahl der Nullen nach der niederwertigsten Eins in der Binärdarstellung zurück.",
        "en": "Returns the number of zero bits following the lowest-order one-bit.",
    })

    static integerHighestOneBitComment = () => lm({
        "de": "Gibt die Zahl zurück, in der nur das höchstwertige Eins-Bit gesetzt ist.",
        "en": "Returns an int value with at most a single one-bit, in the position of the highest-order one-bit.",
    })

    static integerLowestOneBitComment = () => lm({
        "de": "Gibt die Zahl zurück, in der nur das niederwertigste Eins-Bit gesetzt ist.",
        "en": "Returns an int value with at most a single one-bit, in the position of the lowest-order one-bit.",
    })

    static integerReverseComment = () => lm({
        "de": "Gibt die Zahl mit umgekehrter Reihenfolge der 32 Bits zurück.",
        "en": "Returns the value obtained by reversing the order of the bits in the 32 bit representation.",
    })

    static longParseLongComment = () => lm({
        "de": "Wandelt die Zeichenkette in eine long-Zahl um. Wirft eine NumberFormatException, wenn das nicht möglich ist.",
        "en": "Parses the string argument as a signed long. Throws a NumberFormatException if this isn't possible.",
    })

    static doubleNaNComment = () => lm({
        "de": "\"Not a Number\": Ergebnis undefinierter Rechnungen wie 0.0 / 0. NaN ist zu keinem Wert gleich (auch nicht zu sich selbst), daher mit Double.isNaN(x) prüfen.",
        "en": "\"Not a Number\": result of undefined operations like 0.0 / 0. NaN isn't equal to any value (not even to itself), so check with Double.isNaN(x).",
    })

    static doubleParseDoubleComment = () => lm({
        "de": "Wandelt die Zeichenkette in eine double-Zahl um. Wirft eine NumberFormatException, wenn das nicht möglich ist.",
        "en": "Parses the string argument as a double. Throws a NumberFormatException if this isn't possible.",
    })

    static doubleIsNaNComment = () => lm({
        "de": "Gibt true zurück, wenn der Wert NaN (\"Not a Number\") ist.",
        "en": "Returns true if the value is NaN (\"Not a Number\").",
    })

    static doubleIsInfiniteComment = () => lm({
        "de": "Gibt true zurück, wenn der Wert positiv oder negativ unendlich ist.",
        "en": "Returns true if the value is infinitely large in magnitude.",
    })

    static doubleIsFiniteComment = () => lm({
        "de": "Gibt true zurück, wenn der Wert weder unendlich noch NaN ist.",
        "en": "Returns true if the argument is a finite floating-point value (neither infinite nor NaN).",
    })

    static doubleCompareComment = () => lm({
        "de": "Vergleicht d1 und d2: Gibt -1 zurück, falls d1 < d2, 0, falls sie gleich sind, und 1, falls d1 > d2. NaN gilt als größer als alle anderen Werte, -0.0 als kleiner als 0.0.",
        "en": "Compares d1 and d2: returns -1 if d1 < d2, 0 if they are equal and 1 if d1 > d2. NaN is considered greater than all other values, -0.0 less than 0.0.",
    })

    static characterIsWhitespaceComment = () => lm({
        "de": "Gibt true zurück, wenn das Zeichen Leerraum ist (Leerzeichen, Tabulator, Zeilenumbruch, ...).",
        "en": "Returns true if the character is white space (space, tab, line break, ...).",
    })

    static characterIsSpaceCharComment = () => lm({
        "de": "Gibt true zurück, wenn das Zeichen ein Unicode-Leerzeichen ist.",
        "en": "Returns true if the character is a Unicode space character.",
    })

    static characterIsAlphabeticComment = () => lm({
        "de": "Gibt true zurück, wenn das Zeichen (Unicode-Codepoint) ein Buchstabe ist.",
        "en": "Returns true if the character (Unicode code point) is alphabetic.",
    })

    static characterGetNumericValueComment = () => lm({
        "de": "Gibt den Zahlenwert des Zeichens zurück: '0' bis '9' ergeben 0 bis 9, 'a' bis 'z' (und 'A' bis 'Z') 10 bis 35, alle anderen Zeichen -1.",
        "en": "Returns the numeric value of the character: '0' to '9' give 0 to 9, 'a' to 'z' (and 'A' to 'Z') 10 to 35, all other characters -1.",
    })

    static characterDigitComment = () => lm({
        "de": "Gibt den Wert der Ziffer c im Zahlensystem zur Basis radix zurück (-1, falls c dort keine Ziffer ist).",
        "en": "Returns the numeric value of the character c in the specified radix (-1 if c isn't a digit there).",
    })

    static characterForDigitComment = () => lm({
        "de": "Gibt das Zeichen der Ziffer digit im Zahlensystem zur Basis radix zurück, z.B. Character.forDigit(11, 16) ergibt 'b'.",
        "en": "Returns the character for the specified digit in the specified radix, e.g. Character.forDigit(11, 16) returns 'b'.",
    })

    static characterToStringComment = () => lm({
        "de": "Gibt das Zeichen als Zeichenkette zurück.",
        "en": "Returns a String object representing the specified char.",
    })

    /**
     * Math
     */
    static mathHypotComment = () => lm({
        "de": "Gibt sqrt(x² + y²) zurück (Länge der Hypotenuse).",
        "en": "Returns sqrt(x² + y²) (length of the hypotenuse).",
    })

    static mathCbrtComment = () => lm({
        "de": "Gibt die dritte Wurzel zurück.",
        "en": "Returns the cube root of a double value.",
    })

    static mathRintComment = () => lm({
        "de": "Gibt die nächstgelegene ganze Zahl (als double) zurück; bei .5 wird zur geraden Zahl gerundet.",
        "en": "Returns the double value that is closest in value to the argument and is equal to a mathematical integer; .5 is rounded to the even neighbour.",
    })

    static mathFloorDivComment = () => lm({
        "de": "Ganzzahlige Division, die (anders als /) immer abrundet: Math.floorDiv(-7, 2) ergibt -4.",
        "en": "Integer division that rounds toward negative infinity (unlike /): Math.floorDiv(-7, 2) returns -4.",
    })

    static mathFloorModComment = () => lm({
        "de": "Rest der Division, der (anders als %) das Vorzeichen von y hat: Math.floorMod(-7, 3) ergibt 2.",
        "en": "Remainder of the division which (unlike %) has the sign of y: Math.floorMod(-7, 3) returns 2.",
    })

    static mathSinhComment = () => lm({
        "de": "Gibt den Sinus hyperbolicus zurück.",
        "en": "Returns the hyperbolic sine of a double value.",
    })

    static mathCoshComment = () => lm({
        "de": "Gibt den Kosinus hyperbolicus zurück.",
        "en": "Returns the hyperbolic cosine of a double value.",
    })

    static mathTanhComment = () => lm({
        "de": "Gibt den Tangens hyperbolicus zurück.",
        "en": "Returns the hyperbolic tangent of a double value.",
    })

    /**
     * Throwable
     */
    static throwableGetCauseComment = () => lm({
        "de": "Gibt die Ursache dieser Exception zurück (null, falls es keine gibt).",
        "en": "Returns the cause of this throwable or null if the cause is nonexistent or unknown.",
    })

    static throwableInitCauseComment = () => lm({
        "de": "Setzt die Ursache dieser Exception und gibt diese Exception zurück.",
        "en": "Initializes the cause of this throwable to the specified value and returns this throwable.",
    })

    /**
     * Record, MatchException
     */
    static recordClassComment = () => lm({
        "de": "Basisklasse aller Records (record Punkt(int x, int y) {...}). equals, hashCode und toString eines Records arbeiten mit seinen Komponenten.",
        "en": "Base class of all records (record Point(int x, int y) {...}). equals, hashCode and toString of a record work on its components.",
    })

    static recordToStringComment = () => lm({
        "de": "Gibt den Record als Zeichenkette zurück, z.B. Punkt[x=1, y=2].",
        "en": "Returns a string representation of the record, e.g. Point[x=1, y=2].",
    })

    static recordEqualsComment = () => lm({
        "de": "Gibt genau dann true zurück, wenn das andere Objekt ein Record derselben Klasse ist und alle seine Komponenten gleich sind (Komponenten mit Objekten werden mit equals verglichen).",
        "en": "Returns true if and only if the other object is a record of the same class whose components are all equal (components holding objects are compared by equals).",
    })

    static recordHashCodeComment = () => lm({
        "de": "Gibt einen Hashcode zurück, der aus den Hashcodes der Komponenten berechnet wird: Gleiche Records haben gleiche Hashcodes.",
        "en": "Returns a hash code computed from the hash codes of the components: equal records have equal hash codes.",
    })

    static matchExceptionClassComment = () => lm({
        "de": "Wird geworfen, wenn bei einem switch ohne default-Zweig, der alle Fälle abdeckt, trotzdem kein Zweig passt (z.B. weil eine Record-Komponente null ist).",
        "en": "Thrown if no label of a switch without default label which covers all cases matches (e.g. because a record component is null).",
    })

    /**
     * java.util.Objects
     */
    static objectsClassComment = () => lm({
        "de": "Hilfsmethoden für Objekte, die auch mit null zurechtkommen.",
        "en": "Utility methods for objects which are null-safe.",
    })

    static objectsEqualsComment = () => lm({
        "de": "Gibt true zurück, wenn beide Argumente null sind oder a.equals(b) true ergibt.",
        "en": "Returns true if both arguments are null or a.equals(b) returns true.",
    })

    static objectsHashComment = () => lm({
        "de": "Berechnet einen Hashcode aus den Hashcodes der übergebenen Werte (wie Arrays.hashCode). Praktisch für eigene hashCode-Methoden: return Objects.hash(x, y);",
        "en": "Computes a hash code from the hash codes of the given values (like Arrays.hashCode). Useful for hashCode methods: return Objects.hash(x, y);",
    })

    static objectsHashCodeComment = () => lm({
        "de": "Gibt den Hashcode von o zurück bzw. 0, falls o null ist.",
        "en": "Returns the hash code of o or 0 if o is null.",
    })

    static objectsToStringComment = () => lm({
        "de": "Gibt o.toString() zurück bzw. \"null\", falls o null ist.",
        "en": "Returns o.toString() or \"null\" if o is null.",
    })

    static objectsToStringWithDefaultComment = () => lm({
        "de": "Gibt o.toString() zurück bzw. nullDefault, falls o null ist.",
        "en": "Returns o.toString() or nullDefault if o is null.",
    })

    static objectsRequireNonNullComment = () => lm({
        "de": "Gibt obj zurück. Ist obj null, wird eine NullPointerException geworfen.",
        "en": "Returns obj. Throws a NullPointerException if obj is null.",
    })

    static objectsRequireNonNullWithMessageComment = () => lm({
        "de": "Gibt obj zurück. Ist obj null, wird eine NullPointerException mit der Fehlermeldung message geworfen.",
        "en": "Returns obj. Throws a NullPointerException with the given message if obj is null.",
    })

    static objectsRequireNonNullElseComment = () => lm({
        "de": "Gibt obj zurück bzw. defaultObj, falls obj null ist.",
        "en": "Returns obj or defaultObj if obj is null.",
    })

    static objectsIsNullComment = () => lm({
        "de": "Gibt true zurück, wenn obj null ist.",
        "en": "Returns true if obj is null.",
    })

    static objectsNonNullComment = () => lm({
        "de": "Gibt true zurück, wenn obj nicht null ist.",
        "en": "Returns true if obj is not null.",
    })

}
