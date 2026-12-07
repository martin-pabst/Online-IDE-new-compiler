import { lm } from "../../../tools/language/LanguageManager";

export class PythonMessages {

    static loadingPython = () => lm({
        "de": "Python wird geladen ...",
        "en": "Loading Python ..."
    });

    static pythonLoaded = (version: string, seconds: string) => lm({
        "de": `Python ${version} wurde in ${seconds} s geladen.`,
        "en": `Python ${version} loaded in ${seconds} s.`
    });

    static pythonCouldNotBeLoaded = (details: string) => lm({
        "de": `Python konnte nicht geladen werden: ${details}`,
        "en": `Python couldn't be loaded: ${details}`
    });

    static loadingPackages = (names: string) => lm({
        "de": `Lade Bibliothek(en) ${names} ...`,
        "en": `Loading library/libraries ${names} ...`
    });

    static packagesLoaded = (seconds: string) => lm({
        "de": `Geladen in ${seconds} s.`,
        "en": `Loaded in ${seconds} s.`
    });

    static packagesFailed = (names: string, details: string) => lm({
        "de": `Diese Bibliotheken konnten nicht geladen werden: ${names}. Besteht eine Verbindung zum Server? ${details}`,
        "en": `These libraries couldn't be loaded: ${names}. Is the server reachable? ${details}`
    });

    static librariesLoadedAfterRun = (names: string) => lm({
        "de": `Hinweis: Die Bibliothek ${names} wurde erst während des Programmlaufs importiert und konnte in diesem Browser nicht sofort geladen werden. Sie wird jetzt geladen; starten Sie das Programm danach bitte noch einmal.`,
        "en": `Hint: library ${names} was imported while the program was running and couldn't be loaded immediately in this browser. It's being loaded now; please start the program again afterwards.`
    });

    static noPauseInThisBrowser = () => lm({
        "de": "Python-Programme können in diesem Browser bzw. auf dieser Seite nicht angehalten werden (dazu ist entweder eine Cross-Origin-Isolation der Seite oder ein Browser mit JavaScript Promise Integration nötig). Haltepunkte, Einzelschritte und Eingaben sind daher nicht möglich.",
        "en": "Python programs can't be paused in this browser or on this page (this needs either a cross-origin isolated page or a browser supporting JavaScript Promise Integration). Therefore breakpoints, single steps and input aren't available."
    });

    static inputNotPossible = () => lm({
        "de": "input() ist in diesem Browser bzw. auf dieser Seite nicht möglich.",
        "en": "input() isn't possible in this browser or on this page."
    });

    static error = () => lm({
        "de": "Fehler",
        "en": "Error"
    });

    static inMainProgram = () => lm({
        "de": "im Hauptprogramm",
        "en": "in main program"
    });

    static inFunction = (name: string) => lm({
        "de": `in ${name}`,
        "en": `in ${name}`
    });

    static fileAndLine = (file: string, line: number) => lm({
        "de": `Datei ${file}, Zeile ${line}`,
        "en": `File ${file}, line ${line}`
    });

    static programWasStoppedForcibly = () => lm({
        "de": "Das Python-Programm reagierte nicht und wurde abgebrochen.",
        "en": "The python program didn't react and has been terminated."
    });

    static waitingForLibraries = () => lm({
        "de": "Warte, bis die Bibliotheken des vorherigen Programms fertig geladen sind ...",
        "en": "Waiting until the libraries of the previous program have been loaded ..."
    });

    static stoppedForOtherEditor = () => lm({
        "de": "Das Programm wurde beendet, weil in einem anderen Editor auf dieser Seite Python-Code gestartet wurde. Alle Editoren auf dieser Seite teilen sich einen Python-Interpreter.",
        "en": "The program has been stopped because Python code has been started in another editor on this page. All editors on this page share one Python interpreter."
    });

    static internalError = (details: string) => lm({
        "de": `Interner Fehler des Python-Laufzeitsystems: ${details}`,
        "en": `Internal error of python runtime: ${details}`
    });

    static noPythonFile = () => lm({
        "de": "Python-Programm",
        "en": "Python program"
    });

    static globalVariables = () => lm({
        "de": "Globale Variablen",
        "en": "Global variables"
    });

    static librariesHeading = () => lm({
        "de": "Python-Bibliotheken",
        "en": "Python libraries"
    });

    static librariesAreLoadedAutomatically = (names: string) => lm({
        "de": `Diese Bibliotheken werden automatisch geladen, wenn ein Programm sie importiert: ${names}.`,
        "en": `These libraries are loaded automatically when a program imports them: ${names}.`
    });

    static languageServerLoading = () => lm({
        "de": "Python-Sprachserver wird geladen ...",
        "en": "Loading Python language server ..."
    });

    static consoleWhileProgramRuns = () => lm({
        "de": "Während ein Programm läuft, kann die Console keine Anweisungen ausführen. Pausieren Sie es, um Anweisungen an der aktuellen Programmposition auszuführen.",
        "en": "The console can't execute statements while a program is running. Pause it to execute statements at the current program position."
    });

    static consoleStatementStopped = () => lm({
        "de": "Die Ausführung wurde abgebrochen.",
        "en": "Execution has been stopped."
    });

    static consoleStatementNotExecuted = () => lm({
        "de": "Die Anweisung konnte nicht ausgeführt werden, da das Programm nicht mehr pausiert.",
        "en": "The statement couldn't be executed because the program isn't paused any more."
    });

}
