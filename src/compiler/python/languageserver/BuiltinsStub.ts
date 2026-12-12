import { lm } from "../../../tools/language/LanguageManager";

/**
 * Path of the stub with the IDE's additional builtin functions in the language server's virtual file system: pyright
 * adds the symbols of a file __builtins__.pyi in the root of the execution environment to the builtins.
 */
export const BUILTINS_STUB_PATH = "/__builtins__.pyi";

/**
 * Builtin functions the IDE adds to python (see ide_runner.py): visualDebugger(dict)
 */
export function getBuiltinsStub(): string {
    const doc = lm({
        "de": 'Konfiguriert den visuellen Debugger (Reiter "Visualisiert" im Debugger), z. B. ' +
            'visualDebugger({"type": "array", "expression": "zahlen", "indices": [{"expression": "i"}], "temporaryValues": []}). ' +
            'Die Definition kann man mit dem Button "@" des visuellen Debuggers in die Zwischenablage kopieren. ' +
            'Der Aufruf hält das Programm nicht an. Eine ungültige Konfiguration führt zu einem ValueError.',
        "en": 'Configures the visual debugger (tab "Visualized" of the debugger), e.g. ' +
            'visualDebugger({"type": "array", "expression": "numbers", "indices": [{"expression": "i"}], "temporaryValues": []}). ' +
            'Button "@" of the visual debugger copies the definition to the clipboard. ' +
            "The call doesn't pause the program. An invalid configuration raises a ValueError."
    });
    return `from typing import Any

def visualDebugger(definition: dict[str, Any]) -> None:
    """${doc.replace(/"""/g, "'''")}"""
    ...
`;
}
