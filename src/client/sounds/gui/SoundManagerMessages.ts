import { lm } from "../../../tools/language/LanguageManager";
import { MAX_SOUND_IDENTIFIER_LENGTH } from "../SoundIdentifiers";

export class SoundManagerMessages {

    static caption = () => lm({
        "de": "Eigene Sounds hochladen",
        "en": "Upload own sounds"
    })

    static cancel = () => lm({
        "de": "Abbrechen",
        "en": "Cancel"
    })

    static close = () => lm({
        "de": "Schließen",
        "en": "Close"
    })

    static saveAndClose = () => lm({
        "de": "Speichern und Schließen",
        "en": "Save and close"
    })

    static description = () => lm({
        "de": "Hier können Sie eigene Sounds in den Formaten MP3, Ogg Vorbis, Opus, AAC (aac, m4a, m4b, mp4) und WebM hochladen. Die maximale Gesamtgröße der Dateien ist je Workspace auf 2 MB beschränkt.",
        "en": "Here you can upload your own sounds in the formats MP3, Ogg Vorbis, Opus, AAC (aac, m4a, m4b, mp4) and WebM. The total size of the files is limited to 2 MB per workspace."
    })

    static readonly = () => lm({
        "de": "Sie haben keine Schreibrechte und können die Sounds daher nicht ändern.",
        "en": "You don't have write permission, so you can't change the sounds."
    })

    static uploadSound = () => lm({
        "de": "Sound hochladen",
        "en": "Upload sound"
    })

    static chooseFile = () => lm({
        "de": "Datei auswählen...",
        "en": "Choose file..."
    })

    static dropFile = () => lm({
        "de": "Alternativ: Datei in dieses Feld ziehen",
        "en": "Alternatively: drag file into this area"
    })

    static sounds = () => lm({
        "de": "Sounds",
        "en": "Sounds"
    })

    static details = () => lm({
        "de": "Details",
        "en": "Details"
    })

    static noSounds = () => lm({
        "de": "Dieser Workspace hat noch keine eigenen Sounds.",
        "en": "This workspace doesn't have own sounds yet."
    })

    static nothingSelected = () => lm({
        "de": "Kein Sound ausgewählt",
        "en": "No sound selected"
    })

    static usedSize = (size: string) => lm({
        "de": `${size} von 2 MB belegt`,
        "en": `${size} of 2 MB used`
    })

    static remove = () => lm({
        "de": "Sound entfernen",
        "en": "Remove sound"
    })

    static identifier = () => lm({
        "de": "Bezeichner",
        "en": "Identifier"
    })

    static invalidIdentifier = () => lm({
        "de": `Der Bezeichner darf nur aus Buchstaben, Ziffern und _ bestehen (höchstens ${MAX_SOUND_IDENTIFIER_LENGTH} Zeichen), nicht mit einer Ziffer beginnen und kein Schlüsselwort und keine Methode der Klasse Sound sein.`,
        "en": `The identifier may only consist of letters, digits and _ (at most ${MAX_SOUND_IDENTIFIER_LENGTH} characters), can't start with a digit and can't be a keyword or a method of class Sound.`
    })

    static identifierInUse = () => lm({
        "de": "Ein anderer Sound hat schon diesen Bezeichner.",
        "en": "Another sound already has this identifier."
    })

    static usage = () => lm({
        "de": "Verwendung im Programm",
        "en": "Usage in programs"
    })

    static play = () => lm({
        "de": "Sound abspielen",
        "en": "Play sound"
    })

    static stop = () => lm({
        "de": "Sound stoppen",
        "en": "Stop sound"
    })

    static download = () => lm({
        "de": "Sound herunterladen",
        "en": "Download sound"
    })

    static notPlayable = () => lm({
        "de": "Dieser Browser kann den Sound nicht abspielen.",
        "en": "This browser can't play the sound."
    })

    static notLoaded = () => lm({
        "de": "Der Sound konnte nicht geladen werden.",
        "en": "The sound couldn't be loaded."
    })

    static loading = () => lm({
        "de": "Die Sounds werden geladen ...",
        "en": "Loading sounds ..."
    })

    static wrongFormat = (filename: string) => lm({
        "de": `Die Datei ${filename} hat kein unterstütztes Format.`,
        "en": `The format of file ${filename} isn't supported.`
    })

    static notDecodable = (filename: string) => lm({
        "de": `Der Browser kann die Datei ${filename} nicht abspielen. Sie wird daher nicht hinzugefügt.`,
        "en": `The browser can't play file ${filename}, so it isn't added.`
    })

    static tooBig = () => lm({
        "de": "Die Gesamtgröße aller Sounds inklusive des hochgeladenen übersteigt 2 MB.",
        "en": "The total size of all sounds including the uploaded one exceeds 2 MB."
    })

    static noWorkspaceSelected = () => lm({
        "de": "Bitte wählen Sie zuerst einen Workspace aus.",
        "en": "Please select a workspace first."
    })

    static saveError = (message: string) => lm({
        "de": "Die Sounds konnten nicht gespeichert werden: " + message,
        "en": "The sounds couldn't be saved: " + message
    })

    static soundsNotImported = (name: string, message: string) => lm({
        "de": `Die Sounds von ${name} konnten nicht importiert werden: ${message}`,
        "en": `The sounds of ${name} couldn't be imported: ${message}`
    })
}
