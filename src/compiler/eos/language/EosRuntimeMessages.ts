import { lm } from "../../../tools/language/LanguageManager";

export class EosRuntimeMessages {

    static RuntimeError = () => lm({
        "de": "Fehler",
        "en": "Error"
    });

    static DivisionByZero = () => lm({
        "de": "Durch 0 kann man nicht teilen.",
        "en": "Division by zero is impossible."
    });

    static IntegerOverflow = () => lm({
        "de": "Das Ergebnis der Rechnung ist zu groß für den Datentyp Integer (erlaubt: -2147483648 bis 2147483647).",
        "en": "The result of this calculation is too large for type Integer (allowed: -2147483648 to 2147483647)."
    });

    static NumberTooLargeForInteger = (value: string) => lm({
        "de": `Die Zahl ${value} ist zu groß für den Datentyp Integer (erlaubt: -2147483648 bis 2147483647).`,
        "en": `The number ${value} is too large for type Integer (allowed: -2147483648 to 2147483647).`
    });

    static ObjectNotDeclaredYet = (name: string) => lm({
        "de": `Das Objekt ${name} gibt es noch nicht: Die Methode wurde aufgerufen, bevor das Programm die Deklaration von ${name} erreicht hat.`,
        "en": `The object ${name} doesn't exist yet: the method has been called before the program has reached the declaration of ${name}.`
    });

    static GroupContainsItself = () => lm({
        "de": "Eine Gruppe kann sich nicht selbst enthalten.",
        "en": "A group can't contain itself."
    });

    static RandomRange = (from: number, to: number) => lm({
        "de": `zufall(${from}, ${to}): Die erste Zahl darf nicht größer sein als die zweite.`,
        "en": `zufall(${from}, ${to}): the first number must not be larger than the second one.`
    });

    static StackOverflow = () => lm({
        "de": "Es wurden zu viele Methoden ineinander aufgerufen. Vermutlich ruft sich eine Methode endlos selbst auf.",
        "en": "Too many method calls inside each other. Probably a method calls itself endlessly."
    });

    static EnterValue = () => lm({
        "de": "Eingabe:",
        "en": "Input:"
    });

    static NoInteger = (text: string) => lm({
        "de": `"${text}" ist keine ganze Zahl.`,
        "en": `"${text}" is not a whole number.`
    });

    static NoReal = (text: string) => lm({
        "de": `"${text}" ist keine Zahl.`,
        "en": `"${text}" is not a number.`
    });

    static NoBoolean = () => lm({
        "de": `Gib "wahr" oder "falsch" ein.`,
        "en": `Enter "wahr" (true) or "falsch" (false).`
    });

    static NoChar = () => lm({
        "de": "Gib genau ein Zeichen ein.",
        "en": "Enter exactly one character."
    });

    static NoColor = (names: string) => lm({
        "de": `Gib eine dieser Farben ein: ${names}.`,
        "en": `Enter one of these colors: ${names}.`
    });

    static InputNotPossible = () => lm({
        "de": "Hier ist keine Eingabe möglich.",
        "en": "Input isn't possible here."
    });
}
