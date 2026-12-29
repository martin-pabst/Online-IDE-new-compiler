import { lm } from "../../../tools/language/LanguageManager";

export class UserLibraryMessages {

    // ---------------------------------------------------------------- project explorer
    static files = () => lm({ "de": "Dateien", "en": "Files" });
    static libraries = () => lm({ "de": "Bibliotheken", "en": "Libraries" });
    static systemLibraries = () => lm({ "de": "Systembibliotheken", "en": "System libraries" });
    static systemLibrary = () => lm({ "de": "Systembibliothek", "en": "System library" });
    static userLibraries = () => lm({ "de": "Benutzerbibliotheken", "en": "User libraries" });
    static standardLibrary = () => lm({ "de": "Standardbibliothek", "en": "Standard library" });
    static chooseLibraries = () => lm({ "de": "Bibliotheken dieses Workspaces auswählen...", "en": "Choose the libraries of this workspace..." });
    static chooseLibrariesTooltip = () => lm({ "de": "Diesem Workspace Bibliotheken hinzufügen...", "en": "Add libraries to this workspace..." });
    static helpTooltip = () => lm({ "de": "Hilfe zu Bibliotheken (Wiki)", "en": "Help on libraries (wiki)" });
    static versionCaption = (name: string, version: number) => lm({ "de": `${name} (Version ${version})`, "en": `${name} (version ${version})` });
    static newerVersionAvailable = (version: number) => lm({ "de": `Version ${version} verfügbar`, "en": `version ${version} available` });
    static libraryNotAvailable = () => lm({ "de": "Bibliothek nicht verfügbar (gelöscht oder keine Berechtigung)", "en": "Library not available (deleted or no permission)" });
    static noWorkspace = () => lm({ "de": "Kein Workspace ausgewählt", "en": "No workspace selected" });
    static noUserLibraries = () => lm({ "de": "Keine Benutzerbibliotheken", "en": "No user libraries" });
    static readOnlyFileCaption = (file: string, library: string, version: number) => lm({
        "de": `${file} (Bibliothek ${library}, Version ${version}, schreibgeschützt)`,
        "en": `${file} (library ${library}, version ${version}, read-only)`
    });
    static libraryCantBeCompiled = (library: string, version: number, message: string) => lm({
        "de": `Die Bibliothek ${library} (Version ${version}) kann nicht übersetzt werden: ${message}`,
        "en": `Library ${library} (version ${version}) can't be compiled: ${message}`
    });

    // ---------------------------------------------------------------- dialog: libraries of a workspace
    static dialogTitle = (workspace: string) => lm({ "de": `Bibliotheken für Workspace ${workspace}`, "en": `Libraries for workspace ${workspace}` });
    static dialogSubtitle = () => lm({
        "de": "Die Klassen der verwendeten Bibliotheken stehen im Workspace zur Verfügung.",
        "en": "The classes of the libraries used are available in the workspace."
    });
    static usedLibraries = () => lm({ "de": "Verwendete Bibliotheken", "en": "Libraries used" });
    static availableLibraries = () => lm({ "de": "Verfügbare Bibliotheken", "en": "Available libraries" });
    static publishedFor = () => lm({ "de": "Veröffentlicht für:", "en": "Published for:" });
    static filterSystem = () => lm({ "de": "System", "en": "System" });
    static filterSchool = () => lm({ "de": "Schule", "en": "School" });
    static filterClass = () => lm({ "de": "Klasse", "en": "Class" });
    static filterPrivate = () => lm({ "de": "Privat", "en": "Private" });
    static filterPlaceholder = () => lm({ "de": "Filtern...", "en": "Filter..." });
    static details = () => lm({ "de": "Infos", "en": "Info" });
    static detailsOf = (library: string) => lm({ "de": "Infos zu " + library, "en": "About " + library });
    static name = () => lm({ "de": "Name", "en": "Name" });
    static version = () => lm({ "de": "Version", "en": "Version" });
    static lastPublished = () => lm({ "de": "Zuletzt veröffentlicht", "en": "Last published" });
    static author = () => lm({ "de": "Autor/in", "en": "Author" });
    static importedBy = (owner: string) => lm({ "de": `importiert von ${owner}`, "en": `imported by ${owner}` });
    static description = () => lm({ "de": "Beschreibung", "en": "Description" });
    static api = () => lm({ "de": "Öffentliche Klassen/Methoden der selektierten Bibliothek", "en": "Public classes/methods of the selected library" });
    static noApi = () => lm({ "de": "Keine API-Beschreibung vorhanden.", "en": "No API description available." });
    static addLibrary = () => lm({ "de": "Zum Workspace hinzufügen", "en": "Add to workspace" });
    static removeLibrary = () => lm({ "de": "Aus dem Workspace entfernen", "en": "Remove from workspace" });
    static updateToVersion = (version: number) => lm({ "de": `Auf Version ${version} aktualisieren`, "en": `Update to version ${version}` });
    static close = () => lm({ "de": "Schließen", "en": "Close" });
    static standardLibraryCantBeRemoved = () => lm({ "de": "Die Standardbibliothek wird immer verwendet.", "en": "The standard library is always used." });
    static noChangesDuringExam = () => lm({
        "de": "Während einer Prüfung können die Bibliotheken nicht geändert werden.",
        "en": "Libraries can't be changed during an exam."
    });
    static loading = () => lm({ "de": "Lade...", "en": "Loading..." });
    static noEntries = () => lm({ "de": "Keine Einträge", "en": "No entries" });
    static error = (message: string) => lm({ "de": `Fehler: ${message}`, "en": `Error: ${message}` });
    static systemLibraryDescription = (id: string) => {
        switch (id) {
            case "standard": return lm({
                "de": "Klassen der Java-Standardbibliothek (java.lang, java.util, ...) und der Online-IDE (Grafik, GUI, Netzwerk, ...). Sie werden immer verwendet.",
                "en": "Classes of the Java standard library (java.lang, java.util, ...) and of the Online-IDE (graphics, GUI, network, ...). They are always used."
            });
            default: return "";
        }
    }
    static publishedToCaption = (publishedTo: number) => {
        switch (publishedTo) {
            case 1: return lm({ "de": "Klasse", "en": "class" });
            case 2: return lm({ "de": "Schule", "en": "school" });
            default: return lm({ "de": "privat", "en": "private" });
        }
    }

    // ---------------------------------------------------------------- publish
    static publishAsLibrary = () => lm({ "de": "Als Bibliothek veröffentlichen...", "en": "Publish as library..." });
    static updateLibrary = () => lm({ "de": "Bibliothek updaten...", "en": "Update library..." });
    static updateTitle = (workspace: string, library: string) => lm({ "de": `Bibliothek ${library} aus Workspace ${workspace} updaten`, "en": `Update library ${library} from workspace ${workspace}` });
    static updateSubtitle = () => lm({
        "de": "Der Workspace wurde bereits als Bibliothek veröffentlicht. Die Dateien der Bibliothek werden durch die aktuellen Dateien des Workspaces ersetzt (neue Version). Workspaces, die die Bibliothek verwenden, behalten ihre Version, bis ihre Benutzer/innen aktualisieren.",
        "en": "The workspace has already been published as library. The library's files will be replaced by the workspace's current files (new version). Workspaces which use the library keep their version until their users update."
    });
    static updateInfo = (library: string, version: number) => lm({
        "de": `Bibliothek ${library}, aktuelle Version: ${version}. Name, Beschreibung und Sichtbarkeit ändern Sie unter "Eigene Bibliotheken verwalten...".`,
        "en": `Library ${library}, current version: ${version}. Change name, description and visibility under "Manage own libraries...".`
    });
    static publishUpdateButton = (version: number) => lm({ "de": `Als Version ${version} veröffentlichen`, "en": `Publish as version ${version}` });
    static publishAsNewLibrary = () => lm({ "de": "Stattdessen als neue Bibliothek veröffentlichen", "en": "Publish as new library instead" });
    static publishTitle =(workspace: string) => lm({ "de": `Workspace ${workspace} als Bibliothek veröffentlichen`, "en": `Publish workspace ${workspace} as library` });
    static publishSubtitle = () => lm({
        "de": "Die Quelltextdateien des Workspaces werden in die Bibliothek kopiert. Workspaces, die sie verwenden, können ihre public-Klassen nutzen.",
        "en": "The source files of the workspace are copied into the library. Workspaces which use it can use its public classes."
    });
    static libraryDetails = () => lm({ "de": "Angaben zur Bibliothek", "en": "Library details" });
    static libraryName = () => lm({ "de": "Name der Bibliothek", "en": "Name of the library" });
    static publishedTo = () => lm({ "de": "Veröffentlicht für", "en": "Published for" });
    static publishedToPrivate = () => lm({ "de": "Privat (nur für mich)", "en": "Private (only me)" });
    static publishedToClassTeacher = () => lm({ "de": "Alle Schüler/innen meiner Klassen", "en": "All students of my classes" });
    static publishedToClassStudent = () => lm({ "de": "Meine Mitschüler/innen und Lehrkräfte", "en": "My classmates and teachers" });
    static publishedToSchool = () => lm({ "de": "Alle Benutzer/innen der Schule", "en": "All users of the school" });
    static pythonPackage = () => lm({ "de": "Package (Ordner des Workspaces)", "en": "Package (folder of the workspace)" });
    static pythonPackageHint = (pkg: string) => lm({
        "de": `Benutzer/innen der Bibliothek schreiben: from ${pkg} import ...`,
        "en": `Users of the library write: from ${pkg} import ...`
    });
    static pythonNeedsFolder = () => lm({
        "de": "Eine Python-Bibliothek ist ein Ordner auf oberster Ebene des Workspaces; sein Name ist der Package-Name. Legen Sie die Dateien der Bibliothek in einen solchen Ordner.",
        "en": "A Python library is a top level folder of the workspace; its name is the package name. Put the files of the library into such a folder."
    });
    static publish = () => lm({ "de": "Veröffentlichen", "en": "Publish" });
    static cancel = () => lm({ "de": "Abbrechen", "en": "Cancel" });
    static compiling = () => lm({ "de": "Übersetze den Workspace...", "en": "Compiling the workspace..." });
    static compileErrors = () => lm({
        "de": "Der Workspace enthält Fehler. Er kann erst veröffentlicht werden, wenn alle Fehler behoben sind:",
        "en": "The workspace contains errors. It can be published only after all errors have been fixed:"
    });
    static noSourceFiles = () => lm({ "de": "Der Workspace enthält keine Quelltextdateien.", "en": "The workspace contains no source files." });
    static exportedApi = () => lm({ "de": "Exportierte API (public-Klassen und ihre public/protected-Elemente)", "en": "Exported API (public classes and their public/protected members)" });
    static noExportedClasses = () => lm({
        "de": "Keine public-Klassen: Nur Klassen, die mit public deklariert sind, können in anderen Workspaces verwendet werden.",
        "en": "No public classes: only classes declared public can be used in other workspaces."
    });
    static published = (name: string) => lm({ "de": `Die Bibliothek ${name} wurde veröffentlicht.`, "en": `Library ${name} has been published.` });
    static libraryNameMissing = () => lm({ "de": "Bitte geben Sie einen Namen ein.", "en": "Please enter a name." });
    static pythonPackageCollision = (pkg: string) => lm({
        "de": `Das Package ${pkg} gibt es im Workspace schon (als Ordner, Datei oder Package einer anderen Bibliothek).`,
        "en": `Package ${pkg} already exists in the workspace (as folder, file or package of another library).`
    });
    static languageNotSupported = () => lm({ "de": "Für diese Programmiersprache gibt es keine Bibliotheken.", "en": "There are no libraries for this programming language." });

    // ---------------------------------------------------------------- manage
    static manageLibraries = () => lm({ "de": "Eigene Bibliotheken verwalten...", "en": "Manage own libraries..." });
    static manageTitle = () => lm({ "de": "Bibliotheken verwalten", "en": "Manage libraries" });
    static myLibraries = () => lm({ "de": "Eigene Bibliotheken", "en": "Own libraries" });
    static allLibrariesOfSchool = () => lm({ "de": "Alle Bibliotheken der Schule", "en": "All libraries of the school" });
    static noLibrariesYet = () => lm({
        "de": "Noch keine Bibliotheken. Veröffentlichen Sie einen Workspace über sein Kontextmenü als Bibliothek.",
        "en": "No libraries yet. Publish a workspace as library via its context menu."
    });
    static editDetails = () => lm({ "de": "Details bearbeiten", "en": "Edit details" });
    static save = () => lm({ "de": "Speichern", "en": "Save" });
    static saved = () => lm({ "de": "Gespeichert.", "en": "Saved." });
    static publishUpdate = () => lm({ "de": "Update veröffentlichen", "en": "Publish update" });
    static publishUpdateText = (workspace: string) => lm({
        "de": `Hier können Sie den Inhalt des Workspaces ${workspace} in die Bibliothek kopieren und sie damit updaten. Workspaces, die die Bibliothek verwenden, behalten ihre Version, bis ihre Benutzer/innen aktualisieren.`,
        "en": `Here you can copy the content of workspace ${workspace} into the library and thus update it. Workspaces which use the library keep their version until their users update.`
    });
    static sourceWorkspaceDeleted = () => lm({
        "de": "Der Workspace, aus dem die Bibliothek veröffentlicht wurde, existiert nicht mehr. Wählen Sie unten einen anderen Workspace als Quelle.",
        "en": "The workspace the library was published from doesn't exist any more. Choose another workspace as source below."
    });
    static lastPublishDate = (date: string) => lm({ "de": `Letzte Veröffentlichung: ${date}`, "en": `Last publish date: ${date}` });
    static update = () => lm({ "de": "Update", "en": "Update" });
    static updated = (version: number) => lm({ "de": `Version ${version} wurde veröffentlicht.`, "en": `Version ${version} has been published.` });
    static usage = () => lm({ "de": "Verwendung", "en": "Usage" });
    static versionUsage = (version: number, count: number) => lm({
        "de": `Version ${version}: ${count} Workspace${count == 1 ? "" : "s"}`,
        "en": `Version ${version}: ${count} workspace${count == 1 ? "" : "s"}`
    });
    static chooseOtherWorkspace = () => lm({ "de": "Anderen Workspace als Quelle für die Bibliothek wählen", "en": "Choose other workspace as source for library" });
    static chooseOtherWorkspaceTitle = () => lm({ "de": "Quelle der Bibliothek ändern", "en": "Change the library's source" });
    static confirmOtherWorkspace = (workspace: string, library: string) => lm({
        "de": `Wollen Sie wirklich den Workspace ${workspace} als Quelle für die Bibliothek ${library} wählen? Die Dateien der Bibliothek werden durch die Dateien des Workspaces ersetzt (als neue Version).`,
        "en": `Do you really want to choose workspace ${workspace} as source for library ${library}? The library's files will be replaced by the workspace's files (as new version).`
    });
    static yes = () => lm({ "de": "Ja", "en": "Yes" });
    static deleteLibrary = () => lm({ "de": "Bibliothek löschen", "en": "Delete library" });
    static confirmDelete = () => lm({ "de": "Ich bin mir sicher: löschen!", "en": "I'm sure: delete!" });
    static deleteHint = () => lm({
        "de": "Die Bibliothek wird nicht mehr angeboten. Workspaces, die sie verwenden, funktionieren weiterhin.",
        "en": "The library won't be offered any more. Workspaces which use it keep working."
    });
    static owner = () => lm({ "de": "Eigentümer/in", "en": "Owner" });
    static sourceWorkspace = () => lm({ "de": "Quell-Workspace", "en": "Source workspace" });

    // ---------------------------------------------------------------- export/import
    static librariesNotExported = (count: number) => lm({
        "de": `${count} Bibliothek(en) konnten nicht geladen werden und fehlen in der Exportdatei.`,
        "en": `${count} libraries couldn't be loaded and are missing in the export file.`
    });
    static librariesNotImported = (message: string) => lm({
        "de": `Die Bibliotheken konnten nicht importiert werden: ${message}`,
        "en": `The libraries couldn't be imported: ${message}`
    });
}
