import { lm } from "../../../tools/language/LanguageManager";

/** Texts of the tabs "Klassen" and "Objekte" */
export class EosDiagramMessages {
    static classes = () => lm({ "de": "Klassen", "en": "Classes" });
    static objects = () => lm({ "de": "Objekte", "en": "Objects" });
    static class_ = () => lm({ "de": "Klasse:", "en": "Class:" });
    static variable = () => lm({ "de": "Variable:", "en": "Variable:" });
    static chooseVariable = () => lm({ "de": "Variable wählen ...", "en": "choose a variable ..." });
    static notVisible = (name: string) => lm({ "de": `${name} (zurzeit nicht sichtbar)`, "en": `${name} (not visible at the moment)` });
    static noObjects = () => lm({
        "de": "Zurzeit gibt es keine Objekte. Sie erscheinen, sobald das Programm ihre Deklaration erreicht.",
        "en": "There are no objects at the moment. They appear as soon as the program reaches their declaration."
    });
    static runsTooFast = () => lm({
        "de": "Das Programm läuft zu schnell, um jeden Schritt zu zeigen. Halte es an oder stelle höchstens 20 Schritte/s ein.",
        "en": "The program is too fast to show each step. Pause it or choose at most 20 steps/s."
    });
}
