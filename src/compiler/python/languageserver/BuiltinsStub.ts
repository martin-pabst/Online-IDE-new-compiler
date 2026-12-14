import { lm } from "../../../tools/language/LanguageManager";

/**
 * Path of the stub with the IDE's additional builtin functions in the language server's virtual file system: pyright
 * adds the symbols of a file __builtins__.pyi in the root of the execution environment to the builtins.
 */
export const BUILTINS_STUB_PATH = "/__builtins__.pyi";

/**
 * Builtins the IDE adds to python (see ide_runner.py): class VisualDebugger with VisualDebugger.configure(dict)
 */
export function getBuiltinsStub(): string {
    const classDoc = lm({
        "de": 'Steuert den visuellen Debugger (Reiter "Visualisiert" im Debugger), z. B. VisualDebugger.configure(...).',
        "en": 'Controls the visual debugger (tab "Visualized" of the debugger), e.g. VisualDebugger.configure(...).'
    });
    const configureDoc = lm({
        "de": 'Konfiguriert den visuellen Debugger (Reiter "Visualisiert" im Debugger), z. B. ' +
            'VisualDebugger.configure({"type": "array", "expression": "zahlen", "indices": [{"expression": "i"}], "temporaryValues": []}) oder ' +
            'VisualDebugger.configure({"type": "objects", "startObject": "liste", "pointers": [{"expression": "aktuell"}]}). ' +
            'Das Array und das Startobjekt sind gesperrt ("lock": True, Standard): Ihr Ausdruck wird nur ausgewertet, solange noch ' +
            'kein Objekt gespeichert ist; mit "lock": False wird er jedes Mal ausgewertet. ' +
            'Die Definition kann man mit dem Button "@" des visuellen Debuggers in die Zwischenablage kopieren. ' +
            'Der Aufruf hält das Programm nicht an. Eine ungültige Konfiguration führt zu einem ValueError.',
        "en": 'Configures the visual debugger (tab "Visualized" of the debugger), e.g. ' +
            'VisualDebugger.configure({"type": "array", "expression": "numbers", "indices": [{"expression": "i"}], "temporaryValues": []}) or ' +
            'VisualDebugger.configure({"type": "objects", "startObject": "list", "pointers": [{"expression": "current"}]}). ' +
            'The array and the start object are locked ("lock": True, default): their expression is only evaluated while no ' +
            'object is stored; with "lock": False it is evaluated each time. ' +
            'Button "@" of the visual debugger copies the definition to the clipboard. ' +
            "The call doesn't pause the program. An invalid configuration raises a ValueError."
    });
    const docstring = (text: string) => `"""${text.replace(/"""/g, "'''")}"""`;
    return `from typing import Any

class VisualDebugger:
    ${docstring(classDoc)}

    @staticmethod
    def configure(definition: dict[str, Any]) -> None:
        ${docstring(configureDoc)}
        ...
`;
}
