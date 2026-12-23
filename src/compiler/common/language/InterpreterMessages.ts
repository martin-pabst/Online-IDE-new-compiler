import { lm } from "../../../tools/language/LanguageManager";

export class InterpreterMessages {

    static ArrayLengthNegative = () => lm({
    "de": "Negative Array-Längen sind nicht möglich.",
    "en": "Negative array length is not feasible.",
    })

    static SystemException = () => lm({
    "de": "Interner Fehler: ",
    "en": "System exception: ",
    })

    static InternalCompilerError = () => lm({
    "de": "Interner Fehler, siehe Konsolenausgabe des Browsers",
    "en": "Internal error, see browser console output",
    })

    static StackOverflow = (maximum: number) => lm({
    "de": `Es sind mehr als ${maximum.toLocaleString("de-DE")} Methodenaufrufe ineinander geschachtelt. Ruft sich eine Methode endlos selbst auf?`,
    "en": `More than ${maximum.toLocaleString("en-US")} method calls are nested inside each other. Does a method call itself endlessly?`,
    })

    static OmittedCalls = (count: number) => lm({
    "de": `... ${count.toLocaleString("de-DE")} weitere Aufrufe ...`,
    "en": `... ${count.toLocaleString("en-US")} more calls ...`,
    })

    static NullPointerException = () => lm({
    "de": "Auf ein Attribut/eine Methode von null kann nicht zugegriffen werden.",
    "en": "Can't access field/method of null.",
    })

    static MatchException = () => lm({
    "de": "Kein Zweig der switch-Anweisung passt zum Wert (z.B. weil eine Record-Komponente null ist).",
    "en": "No label of the switch matches the value (e.g. because a record component is null).",
    })

    static ClassCastException = (type: string, destType: string) => lm({
    "de": `Ein Objekt der Klasse ${type} ist kein Objekt der Klasse ${destType} und kann daher nicht in diesen Typ gecastet werden.`,
    "en": `An object of class ${type} is no object of class ${destType}, therefore casting ist not possible.`,
    })

    static CastToArrayException = (type: string) => lm({    
    "de": `Ein Objekt der Klasse ${type} ist kein Array und kann daher nicht in einen Array-Typ gecastet werden.`,
    "en": `An object of class ${type} is no array, therefore casting to an array type is not possible.`,
    })

    static SimpleArrayIndexOutOfBoundsException = () => lm({
    "de": `Zugriff auf ein Element außerhalb des Arrays (d.h. index < 0 oder >= Anzahl der Elemente)`,
    "en": `The index is out of bounds of this array.`,
    })

    static AccessingElementOfNullArray = () => lm({
    "de": `Zugriff auf ein Element eines null-Arrays.`,
    "en": `Accessing an element of a null array.`,
    })

    static ArrayIndexOutOfBoundsException = (index: number, length: number, dimension: number) => lm({
    "de": `Der Index ${index}${dimension > 1 ? " (" + dimension + ". Dimension)" : ""} liegt außerhalb der Grenzen des Arrays. Mögliche Werte für den Index sind 0 ... ${length - 1}.`,
    "en": `Index ${index}${dimension > 1 ? " (dimension " + dimension + ")" : ""} is out of bounds of this array. Possible values for this index are 0 ... ${length - 1}.`,
    })

    static MethodOfDestroyedGraphicObjectCalled = () => lm({
    "de": `Es wurde eine Methode eines schon mittels destroy() zerstörten Grafikobjekts aufgerufen.`,
    "en": `A method of an already destroyed graphical object has been called.`,
    })

    static ExecutionTime = () => lm({
    "de": `Ausführungszeit`,
    "en": `Execution time`,
    })
}