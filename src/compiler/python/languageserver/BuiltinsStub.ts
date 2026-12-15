import { lm } from "../../../tools/language/LanguageManager";

/**
 * Path of the stub with the IDE's additional builtin functions in the language server's virtual file system: pyright
 * adds the symbols of a file __builtins__.pyi in the root of the execution environment to the builtins.
 */
export const BUILTINS_STUB_PATH = "/__builtins__.pyi";

/**
 * Builtins the IDE adds to python (see ide_runner.py): class VisualDebugger, configured by method chaining
 * (see ide_visual.py, VisualDebuggerApi.ts)
 */
export function getBuiltinsStub(): string {
    const chaining = lm({
        "de": " Gibt die Klasse zurück, damit weitere Methoden angehängt werden können.",
        "en": " Returns the class so that further methods can be chained."
    });
    const arrayOnly = lm({
        "de": " Nur beim Visualisierungstyp VisualDebugger.ARRAY_TYPE möglich, sonst ValueError.",
        "en": " Only possible with visualizer type VisualDebugger.ARRAY_TYPE, otherwise ValueError."
    }) + chaining;
    const objectsOnly = lm({
        "de": " Nur beim Visualisierungstyp VisualDebugger.OBJECT_TYPE möglich, sonst ValueError.",
        "en": " Only possible with visualizer type VisualDebugger.OBJECT_TYPE, otherwise ValueError."
    }) + chaining;

    const classDoc = lm({
        "de": 'Konfiguriert den visuellen Debugger (Reiter "Visualisiert" im Debugger) durch Verkettung von Methodenaufrufen, z. B. ' +
            'VisualDebugger.set_type(VisualDebugger.ARRAY_TYPE).set_array_expression("zahlen").add_index_expressions("i", "j") oder ' +
            'VisualDebugger.set_type(VisualDebugger.OBJECT_TYPE).set_start_object_expression("liste").add_reference_expression("aktuell"). ' +
            'Den Aufruf für die aktuelle Konfiguration kopiert der Button "copy" des visuellen Debuggers in die Zwischenablage. ' +
            'Die Aufrufe halten das Programm nicht an.',
        "en": 'Configures the visual debugger (tab "Visualized" of the debugger) by method chaining, e.g. ' +
            'VisualDebugger.set_type(VisualDebugger.ARRAY_TYPE).set_array_expression("numbers").add_index_expressions("i", "j") or ' +
            'VisualDebugger.set_type(VisualDebugger.OBJECT_TYPE).set_start_object_expression("list").add_reference_expression("current"). ' +
            'Button "copy" of the visual debugger copies the calls for the current configuration to the clipboard. ' +
            "The calls don't pause the program."
    });
    const methods: { signature: string, doc: string }[] = [
        {
            signature: "set_type(cls, visualizer_type: str)",
            doc: lm({
                "de": "Beginnt eine neue Konfiguration (ohne Datenquellen) mit dem Visualisierungstyp VisualDebugger.ARRAY_TYPE oder VisualDebugger.OBJECT_TYPE.",
                "en": "Starts a new configuration (without datasources) with visualizer type VisualDebugger.ARRAY_TYPE or VisualDebugger.OBJECT_TYPE."
            }) + chaining
        },
        {
            signature: "set_array_expression(cls, expression: str)",
            doc: lm({
                "de": 'Legt den Ausdruck fest, dessen Wert (Liste) dargestellt wird, z. B. "zahlen".',
                "en": 'Sets the expression whose value (list) is shown, e.g. "numbers".'
            }) + arrayOnly
        },
        {
            signature: "set_array(cls, array: list[Any] | tuple[Any, ...])",
            doc: lm({
                "de": "Legt die dargestellte Liste direkt fest (statt durch einen Ausdruck). Ist der Wert keine Liste und kein Tupel, gibt es einen TypeError.",
                "en": "Sets the list that is shown directly (instead of by an expression). If the value is no list and no tuple, a TypeError is raised."
            }) + arrayOnly
        },
        {
            signature: "add_index_expressions(cls, *expressions: str)",
            doc: lm({
                "de": 'Fügt Indizes hinzu, die an der Liste angezeigt werden, z. B. add_index_expressions("i", "j").',
                "en": 'Adds indices which are shown at the list, e.g. add_index_expressions("i", "j").'
            }) + arrayOnly
        },
        {
            signature: "add_index_expression(cls, expression: str, dimension: int)",
            doc: lm({
                "de": "Fügt einen Index hinzu (oder ändert seine Dimension). Dimension 1: erster Index (Zeile), 2: zweiter Index (Spalte) einer Liste von Listen.",
                "en": "Adds an index (or changes its dimension). Dimension 1: first index (row), 2: second index (column) of a list of lists."
            }) + arrayOnly
        },
        {
            signature: "add_temp_value_expressions(cls, *expressions: str)",
            doc: lm({
                "de": 'Fügt Zwischenwerte hinzu, die neben der Liste angezeigt werden, z. B. add_temp_value_expressions("temp").',
                "en": 'Adds temporary values which are shown next to the list, e.g. add_temp_value_expressions("temp").'
            }) + arrayOnly
        },
        {
            signature: "set_start_object_expression(cls, expression: str)",
            doc: lm({
                "de": 'Legt den Ausdruck des Startobjekts fest, z. B. "liste": Der Objektgraph zeigt die Objekte, die von ihm aus erreichbar sind.',
                "en": 'Sets the expression of the start object, e.g. "list": the object graph shows the objects that are reachable from it.'
            }) + objectsOnly
        },
        {
            signature: "set_start_object(cls, start_object: object)",
            doc: lm({
                "de": "Legt das Startobjekt direkt fest (statt durch einen Ausdruck). None führt zu einem ValueError, eine Liste oder ein Tupel zu einem TypeError.",
                "en": "Sets the start object directly (instead of by an expression). None raises a ValueError, a list or tuple a TypeError."
            }) + objectsOnly
        },
        {
            signature: "add_reference_expression(cls, expression: str)",
            doc: lm({
                "de": 'Fügt eine Referenz hinzu, z. B. "aktuell": Sie wird als Pfeil auf das Objekt dargestellt, auf das der Ausdruck verweist.',
                "en": 'Adds a reference, e.g. "current": it is shown as arrow to the object which the expression refers to.'
            }) + objectsOnly
        },
        {
            signature: "set_max_depth(cls, max_depth: int)",
            doc: lm({
                "de": "Legt fest, wie weit der Objektgraph vom Startobjekt und den Referenzen aus verfolgt wird (0: nur diese Objekte selbst; Standard: unbegrenzt). Ein Wert < 0 führt zu einem ValueError.",
                "en": "Sets how far the object graph is followed from the start object and the references (0: only these objects themselves; default: unlimited). A value < 0 raises a ValueError."
            }) + objectsOnly
        }
    ];
    const docstring = (text: string) => `"""${text.replace(/"""/g, "'''")}"""`;
    return `from typing import Any

class VisualDebugger:
    ${docstring(classDoc)}

    ARRAY_TYPE: str = "array"
    ${docstring(lm({ "de": 'Visualisierungstyp "Array" (Liste mit Indizes und Zwischenwerten)', "en": 'Visualizer type "array" (list with indices and temporary values)' }))}
    OBJECT_TYPE: str = "objectGraph"
    ${docstring(lm({ "de": 'Visualisierungstyp "Objektgraph" (Objekte ab einem Startobjekt, Referenzen darauf)', "en": 'Visualizer type "object graph" (objects reachable from a start object, references to them)' }))}
${methods.map(m => `
    @classmethod
    def ${m.signature} -> type[VisualDebugger]:
        ${docstring(m.doc)}
        ...
`).join("")}`;
}
