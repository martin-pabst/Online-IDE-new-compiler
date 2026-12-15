import { lm } from "../../../../tools/language/LanguageManager";
import type { BilingualText } from "./VisualDebuggerConfiguration";

/**
 * Texts of the visual debugger
 */
export class VDM {
    static symbolic = () => lm({ "de": "Symbolisch", "en": "Symbolic" });
    static help = () => lm({ "de": "Hilfe zum visuellen Debugger", "en": "Help on the visual debugger" });
    static visualized =() => lm({ "de": "Visualisiert (Alpha!)", "en": "Visualized" });

    static visualizer = () => lm({ "de": "Visualisierung:", "en": "Visualizer:" });
    static arrayWithIndices = () => lm({ "de": "Array", "en": "Array" });
    static objectGraph = () => lm({ "de": "Objektgraph", "en": "Object graph" });

    static copy = () => lm({ "de": "copy", "en": "copy" });
    static copyDefinition = () => lm({ "de": "Visualisierungs-Definition in die Zwischenablage kopieren", "en": "Copy visualizer definition to clipboard" });
    static copied = () => lm({ "de": "In die Zwischenablage kopiert.", "en": "Copied to clipboard." });
    static settings = () => lm({ "de": "Einstellungen", "en": "Settings" });
    static addDatasource = () => lm({ "de": "Datenquelle hinzufügen", "en": "Add datasource" });
    static deleteDatasource = () => lm({ "de": "Datenquelle löschen", "en": "Delete datasource" });
    static expressionPlaceholder = () => lm({ "de": "Ausdruck", "en": "expression" });
    static clickToEdit = () => lm({ "de": "Klicken zum Bearbeiten (Enter: übernehmen, Escape: abbrechen)", "en": "Click to edit (Enter: commit, Escape: cancel)" });

    // roles
    static roleArray = () => lm({ "de": "Array", "en": "Array" });
    static roleIndex = () => lm({ "de": "Index", "en": "Index" });
    static roleFirstIndex = () => lm({ "de": "1. Index", "en": "1st index" });
    static roleSecondIndex = () => lm({ "de": "2. Index", "en": "2nd index" });
    static roleTemporary = () => lm({ "de": "Zwischenwert", "en": "Temporary value" });
    static roleStartObject = () => lm({ "de": "Startobjekt", "en": "Start object" });
    static rolePointer = () => lm({ "de": "Referenz", "en": "Reference" });

    // options
    static maxDepth = () => lm({ "de": "Max. Tiefe:", "en": "Max. depth:" });
    static unlimited = () => lm({ "de": "unbegrenzt", "en": "unlimited" });
    static locked = () => lm({
        "de": "Gesperrt: Der Wert des Ausdrucks wird beim ersten Mal ermittelt und dann beibehalten (die Inhalte des Objekts werden jedes Mal neu gelesen). Klicken zum Entsperren.",
        "en": "Locked: the value of the expression is determined the first time and then kept (the contents of the object are read each time). Click to unlock."
    });
    static unlocked = () => lm({
        "de": "Nicht gesperrt: Der Ausdruck wird jedes Mal neu ausgewertet. Klicken zum Sperren.",
        "en": "Not locked: the expression is evaluated each time. Click to lock."
    });

    // panel
    static noData = () => lm({ "de": "Die Visualisierung wird angezeigt, wenn das Programm pausiert.", "en": "The visualization is shown when the program pauses." });
    static legend = () => lm({ "de": "Legende:", "en": "Legend:" });
    static fit = () => lm({ "de": "Alles anzeigen (Zoom: Mausrad, Verschieben: rechte Maustaste)", "en": "Show everything (zoom: mouse wheel, pan: right mouse button)" });
    static stale = () => lm({ "de": "(veralteter Wert)", "en": "(stale value)" });

    // evaluation errors
    static notEvaluated = () => lm({ "de": "Der Ausdruck konnte nicht ausgewertet werden.", "en": "The expression couldn't be evaluated." });
    static noArray = (expression: string) => lm({ "de": `Der Wert von ${expression} ist kein Array und keine Liste.`, "en": `The value of ${expression} is no array and no list.` });
    static isNull = (expression: string) => lm({ "de": `Der Wert von ${expression} ist null.`, "en": `The value of ${expression} is null.` });
    static noInt = (expression: string) => lm({ "de": `Der Wert von ${expression} ist keine ganze Zahl.`, "en": `The value of ${expression} is no integer.` });
    static noObject = (expression: string) => lm({ "de": `Der Wert von ${expression} ist kein Objekt.`, "en": `The value of ${expression} is no object.` });
    static emptyExpression = () => lm({ "de": "Kein Ausdruck angegeben.", "en": "No expression given." });
    static tooManySteps = () => lm({ "de": "Die Auswertung wurde abgebrochen, da sie zu viele Schritte benötigte.", "en": "The evaluation was aborted as it took too many steps." });
    static noValue = () => lm({ "de": "Der Ausdruck hat keinen Wert.", "en": "The expression has no value." });
    static notPaused = () => lm({ "de": "Das Programm ist nicht pausiert.", "en": "The program isn't paused." });

    // values passed by the program (VisualDebugger.setArray, setStartObject)
    static programValue = () => lm({ "de": "‹Wert vom Programm übergeben›", "en": "‹value passed by the program›" });
    static programValueTooltip = () => lm({
        "de": "Der Wert wurde vom Programm mit VisualDebugger.setArray(...) bzw. setStartObject(...) übergeben. Klicken, um stattdessen einen Ausdruck einzugeben.",
        "en": "The value has been passed by the program with VisualDebugger.setArray(...) or setStartObject(...). Click to enter an expression instead."
    });
    static programValueMissing = () => lm({
        "de": "Der vom Programm übergebene Wert ist nicht mehr verfügbar (z. B. weil das Programm neu gestartet wurde).",
        "en": "The value passed by the program isn't available any more (e.g. because the program has been restarted)."
    });

    /** text of an error of VisualDebuggerConfiguration in the IDE's current language */
    static bilingual(text: BilingualText): string {
        return lm({ "de": text.de, "en": text.en });
    }
}
