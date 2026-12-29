import { lm } from "../../../tools/language/LanguageManager";
import type { EosTokenType } from "../lexer/EosToken";

/** Texts of code completion, hover, rename and outline */
export class EosEditorMessages {
    static repeatTimes = () => lm({ "de": "Zählschleife: wiederholt die Anweisungen n-mal", "en": "loop: repeats the statements n times" });
    static repeatWhile = () => lm({ "de": "Schleife: wiederholt die Anweisungen, solange die Bedingung erfüllt ist", "en": "loop: repeats the statements as long as the condition is met" });
    static repeatUntil = () => lm({ "de": "Schleife: wiederholt die Anweisungen, bis die Bedingung erfüllt ist", "en": "loop: repeats the statements until the condition is met" });
    static repeatForever = () => lm({ "de": "Endlosschleife", "en": "endless loop" });
    static ifThen = () => lm({ "de": "bedingte Anweisung", "en": "conditional statement" });
    static ifThenElse = () => lm({ "de": "Fallunterscheidung", "en": "conditional statement with alternative" });
    static withObject = () => lm({ "de": "mehrere Anweisungen für ein Objekt", "en": "several statements for one object" });
    static method = () => lm({ "de": "neue Methode", "en": "new method" });
    static methodWithValue = () => lm({ "de": "neue Methode mit Rückgabewert", "en": "new method with return value" });
    static newMethodName = () => lm({ "de": "meineMethode", "en": "myMethod" });
    static condition = () => lm({ "de": "bedingung", "en": "condition" });
    static object = () => lm({ "de": "objekt", "en": "object" });
    static returnValue = () => lm({ "de": "beendet die Methode und gibt einen Wert zurück", "en": "ends the method and returns a value" });

    static cantRename = () => lm({ "de": "Nur selbst gewählte Namen können geändert werden.", "en": "Only names of your own can be changed." });
    static invalidName = (name: string) => lm({ "de": `${name} ist kein zulässiger Name.`, "en": `${name} is no valid name.` });
    static mainProgram = () => lm({ "de": "Hauptprogramm", "en": "main program" });
}

const repeat = () => lm({
    "de": "Wiederholt Anweisungen:\n* `wiederhole 10 mal ... *wiederhole`\n* `wiederhole solange <Bedingung> ... *wiederhole`\n* `wiederhole ... *wiederhole bis <Bedingung>`\n* `wiederhole immer ... *wiederhole`",
    "en": "Repeats statements:\n* `wiederhole 10 mal ... *wiederhole` (10 times)\n* `wiederhole solange <condition> ... *wiederhole` (as long as)\n* `wiederhole ... *wiederhole bis <condition>` (until)\n* `wiederhole immer ... *wiederhole` (forever)"
});
const whileLoop = () => lm({
    "de": "`solange <Bedingung> tue ... *solange`: wiederholt die Anweisungen, solange die Bedingung erfüllt ist.",
    "en": "`solange <condition> tue ... *solange`: repeats the statements as long as the condition is met."
});
const ifStatement = () => lm({
    "de": "`wenn <Bedingung> dann ... sonst ... *wenn`: führt den ersten Block nur aus, wenn die Bedingung erfüllt ist, sonst den zweiten.",
    "en": "`wenn <condition> dann ... sonst ... *wenn`: executes the first block only if the condition is met, otherwise the second one."
});
const withStatement = () => lm({
    "de": "`für <Objekt> ... *für`: Innerhalb des Blocks kann man Attribute und Methoden des Objekts ohne vorangestellten Objektnamen benutzen.",
    "en": "`für <object> ... *für`: attributes and methods of the object can be used inside the block without the name of the object."
});
const method = () => lm({
    "de": "`methode name(a: Integer; var k: Kreis): Real ... ende`: definiert eine Methode. Die Angabe `: Real` ist nur nötig, wenn sie einen Wert zurückgibt.",
    "en": "`methode name(a: Integer; var k: Kreis): Real ... ende`: defines a method. `: Real` is only necessary if it returns a value."
});

/** Shown when the mouse hovers over a keyword */
export const eosKeywordDocs: Partial<Record<EosTokenType, () => string>> = {
    "wiederhole": repeat, "*wiederhole": repeat, "mal": repeat, "immer": repeat, "bis": repeat,
    "solange": whileLoop, "*solange": whileLoop,
    "wenn": ifStatement, "dann": ifStatement, "sonst": ifStatement, "*wenn": ifStatement,
    "für": withStatement, "*für": withStatement,
    "methode": method, "ende": method,
    "var": () => lm({
        "de": "Die Methode bekommt die Variable selbst und nicht nur ihren Wert. Sie kann sie daher ändern. Objekte können nur so übergeben werden.",
        "en": "The method gets the variable itself, not only its value. So it can change it. This is the only way to pass objects."
    }),
    "return": () => lm({ "de": "`return <Wert>`: beendet die Methode und gibt den Wert zurück.", "en": "`return <value>`: ends the method and returns the value." }),
    "nicht": () => lm({ "de": "`nicht a`: wahr, wenn a falsch ist", "en": "`nicht a`: true if a is false" }),
    "und": () => lm({ "de": "`a und b`: wahr, wenn beide Bedingungen wahr sind", "en": "`a und b`: true if both conditions are true" }),
    "oder": () => lm({ "de": "`a oder b`: wahr, wenn mindestens eine der Bedingungen wahr ist", "en": "`a oder b`: true if at least one of the conditions is true" }),
    ":=": () => lm({ "de": "Wertzuweisung: `variable := wert`", "en": "assignment: `variable := value`" })
};
