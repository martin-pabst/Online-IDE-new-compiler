import { JRC } from "../../java/language/JavaRuntimeLibraryComments";
import { SoundTools } from "../../../tools/SoundTools";
import { j, t } from "./Graphics2dStub";

/** names of the workspaces' own sounds: IDE instance -> names (all instances of a page share the language server) */
const ownSounds: Map<object, string[]> = new Map();

/**
 * @param ide any object which identifies the IDE instance
 * @returns true if the stub has changed
 */
export function setOwnSoundsOfSystemStub(ide: object, names: string[]): boolean {
    if ((ownSounds.get(ide) ?? []).join() == names.join()) return false;
    ownSounds.set(ide, names);
    return true;
}

/**
 * Stub of the IDE's module system (python module ../runtime/scripts/system.py) for the language server. The
 * documentation is the one of the java classes where the methods do the same.
 */
export function getSystemStub(): string {
    const own = Array.from(new Set(Array.from(ownSounds.values()).flat()));
    const sounds = [
        // own sounds replace built-in ones of the same name
        ...SoundTools.sounds.filter(sound => !own.includes(sound.name)).map(sound => ({ name: sound.name, doc: t(sound.description, sound.description) })),
        ...own.map(name => ({ name: name, doc: j(JRC.SoundOwnSoundComment) }))
    ].map(sound => `    ${sound.name}: ClassVar[str]\n    ${sound.doc}\n`).join("");
    return `${t("Die Klassen SystemTools, Files, Gamepad und Sound der Online-IDE (wie in Java): from system import *",
        "The Online-IDE's classes SystemTools, Files, Gamepad and Sound (as in java): from system import *")}
from typing import ClassVar

__all__ = ["SystemTools", "Files", "Gamepad", "Sound"]

class SystemTools:
    ${t("Klasse mit statischen Methoden für Systemfunktionen: Ausgabe löschen, Geschwindigkeit, Pause, Aufzeichnen der Ausgabe usw.",
        "Class with static system methods: clear the output, speed, pause, record the output, ...")}
    @staticmethod
    def clear_screen() -> None:
        ${j(JRC.SystemToolsClearScreenComment)}
    @staticmethod
    def set_speed(steps_per_second: int) -> None:
        ${t("Setzt die Ausführungsgeschwindigkeit in Zeilen pro Sekunde (wie der Geschwindigkeitsregler). Ein negativer Wert bedeutet: maximal.",
            "Sets the speed of the program in lines per second (like the speed slider). A negative value means maximum speed.")}
    @staticmethod
    def get_speed() -> int:
        ${t("Gibt die Ausführungsgeschwindigkeit in Zeilen pro Sekunde zurück, -1 bei maximaler Geschwindigkeit.",
            "Returns the speed of the program in lines per second, -1 at maximum speed.")}
    @staticmethod
    def pause(milliseconds: float) -> None:
        ${t("Pausiert das Programm für die angegebene Zeit in Millisekunden (wie time.sleep).",
            "Pauses the program for the given time in milliseconds (like time.sleep).")}
    @staticmethod
    def get_number_of_processor_cores() -> int:
        ${j(JRC.SystemToolsGetNumberOfProcessorCoresComment)}
    @staticmethod
    def start_logging_print_output() -> None:
        ${t("Zeichnet ab jetzt alle Ausgaben des Programms auf. SystemTools.get_print_log() gibt sie zurück.",
            "From now on all output of the program is recorded. SystemTools.get_print_log() returns it.")}
    @staticmethod
    def stop_logging_print_output() -> None:
        ${t("Beendet die Aufzeichnung der Ausgaben.", "Stops recording the output.")}
    @staticmethod
    def get_print_log() -> str:
        ${t("Gibt die seit start_logging_print_output() aufgezeichneten Ausgaben zurück.",
            "Returns the output recorded since start_logging_print_output().")}

class Files:
    ${j(JRC.FilesClassComment, {
        "de": "Es sind die Dateien des Workspace; Änderungen bleiben nach dem Ende des Programms erhalten.",
        "en": "These are the files of the workspace; changes remain after the program has ended."
    })}
    @staticmethod
    def read(filename: str) -> str:
        ${t('Gibt den Inhalt einer Datei des Workspace zurück. filename: Pfad im Workspace ("daten/werte.txt") oder nur der Dateiname ("werte.txt").',
            'Returns the content of a file of the workspace. filename: path in the workspace ("data/values.txt") or only the name of the file ("values.txt").')}
    @staticmethod
    def write(filename: str, text: str) -> None:
        ${j(JRC.FilesWriteComment)}
    @staticmethod
    def append(filename: str, text: str) -> None:
        ${j(JRC.FilesAppendComment)}

class Gamepad:
    ${j(JRC.GamepadClassComment, {
        "de": "Der Browser zeigt ein Gamepad erst, nachdem einer seiner Buttons gedrückt wurde.",
        "en": "The browser shows a gamepad only after one of its buttons has been pressed."
    })}
    @staticmethod
    def is_button_down(gamepad_index: int, button_index: int) -> bool:
        ${t("Gibt genau dann True zurück, wenn der Button button_index des Gamepads gamepad_index gedrückt ist. Das erste Gamepad hat den Index 0.",
            "Returns True if and only if button button_index of gamepad gamepad_index is pressed. The first gamepad has index 0.")}
    @staticmethod
    def is_connected(gamepad_index: int) -> bool:
        ${j(JRC.GamepadIsConnectedComment)}
    @staticmethod
    def get_axis_value(gamepad_index: int, axis_index: int) -> float:
        ${t("Gibt die Stellung der Achse axis_index (Steuerknüppel) des Gamepads gamepad_index zurück (-1.0 bis 1.0).",
            "Returns the position of axis axis_index (stick) of gamepad gamepad_index (-1.0 to 1.0).")}

class Sound:
    ${j(JRC.SoundClassComment)}
${sounds}
    @staticmethod
    def play_sound(sound: str) -> None:
        ${j(JRC.SoundPlaySoundComment)}
    @staticmethod
    def stop_all_sounds() -> None:
        ${j(JRC.SoundStopAllSoundsComment)}
    @staticmethod
    def get_volume() -> float:
        ${t("Gibt die aktuelle Lautstärke des Mikrofons zurück. Beim ersten Aufruf fragt der Browser den Benutzer, ob das Programm das Mikrofon benutzen darf; bis dahin ist die Lautstärke -1.0.",
            "Returns the current volume of the microphone. The first call makes the browser ask the user for permission to use the microphone; until then the volume is -1.0.")}
`;
}
