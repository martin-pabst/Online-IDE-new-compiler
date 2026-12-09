import { lm } from "../../../tools/language/LanguageManager";

const de = (n: number, one: string, many: string) => n == 1 ? one : n + " " + many;

export class SpriteManagerMessages {

    // ---------------------------------------------------------------- header
    static headingWorkspace = (name: string) => lm({
        'de': 'Sprites des Workspace „' + name + '“',
        'en': 'Sprites of workspace "' + name + '"'
    });
    static headingRepository = (name: string) => lm({
        'de': 'Sprites des Repositorys „' + name + '“',
        'en': 'Sprites of repository "' + name + '"'
    });
    static subtitle = () => lm({
        'de': 'Eigene Bilder hochladen und in Sprite-Bibliotheken ordnen',
        'en': 'Upload your own images and organize them in sprite libraries'
    });
    static undo = () => lm({ 'de': 'Rückgängig', 'en': 'Undo' });
    static redo = () => lm({ 'de': 'Wiederherstellen', 'en': 'Redo' });
    static ctrl = () => lm({ 'de': 'Strg', 'en': 'Ctrl' });
    static undone = (what: string) => lm({ 'de': 'Rückgängig gemacht: ' + what, 'en': 'Undone: ' + what });
    static redone = (what: string) => lm({ 'de': 'Wiederhergestellt: ' + what, 'en': 'Redone: ' + what });
    static importZip = () => lm({ 'de': 'ZIP importieren…', 'en': 'Import ZIP…' });
    static importZipTitle = () => lm({
        'de': 'Ein komplettes Spritesheet (zip-Datei, z.B. aus einem anderen Workspace exportiert) importieren',
        'en': 'Import a complete spritesheet (zip file, e.g. exported from another workspace)'
    });
    static exportZip = () => lm({ 'de': 'ZIP exportieren', 'en': 'Export ZIP' });
    static exportZipTitle = () => lm({
        'de': 'Alle Sprites als Spritesheet (zip-Datei) herunterladen',
        'en': 'Download all sprites as spritesheet (zip file)'
    });
    static close = () => lm({ 'de': 'Schließen', 'en': 'Close' });
    static cancel = () => lm({ 'de': 'Abbrechen', 'en': 'Cancel' });
    static save = () => lm({ 'de': 'Speichern', 'en': 'Save' });
    static saveTitle = () => lm({
        'de': 'Änderungen speichern und Sprite-Verwaltung schließen (Strg+S)',
        'en': 'Save changes and close the sprite manager (Ctrl+S)'
    });
    static saveBlockedByProblems = () => lm({
        'de': 'Speichern ist erst möglich, wenn alle Probleme (siehe Statusleiste) behoben sind.',
        'en': 'Saving is possible as soon as all problems (see status bar) are fixed.'
    });
    static readonlyBanner = () => lm({
        'de': 'Nur Lesezugriff: Du hast keine Schreibberechtigung für dieses Repository. Sprites können angesehen und exportiert, aber nicht verändert werden.',
        'en': 'Read only: you have no write permission for this repository. Sprites can be viewed and exported, but not changed.'
    });

    // ---------------------------------------------------------------- sidebar
    static libraries = () => lm({ 'de': 'Sprite-Bibliotheken', 'en': 'Sprite libraries' });
    static newLibrary = () => lm({ 'de': 'Neue Bibliothek', 'en': 'New library' });
    static newLibraryOption = () => lm({ 'de': 'Neue Bibliothek…', 'en': 'New library…' });
    static empty = () => lm({ 'de': 'leer', 'en': 'empty' });
    static noLibrariesYet = () => lm({ 'de': 'Noch keine Bibliotheken', 'en': 'No libraries yet' });

    // ---------------------------------------------------------------- main area
    static emptyTitle = () => lm({ 'de': 'Noch keine eigenen Sprites', 'en': 'No sprites of your own yet' });
    static noSpritesReadonly = () => lm({ 'de': 'Dieses Repository hat keine eigenen Sprites.', 'en': 'This repository has no sprites of its own.' });
    static emptyExplanation = () => lm({
        'de': 'Hier kannst du eigene Bilder (z.B. png-Dateien) hochladen und in deinen Programmen als Sprites verwenden. Die Bilder werden in Sprite-Bibliotheken geordnet; innerhalb einer Bibliothek hat jedes Bild eine eindeutige Nummer (Index). Ein Bild mit vielen Einzelbildern (Spritesheet, Tileset) kann beim Hochladen automatisch in einzelne Sprites zerlegt werden. Im Programm sieht das z.B. so aus:',
        'en': 'Here you can upload images of your own (e.g. png files) and use them as sprites in your programs. Images are organized in sprite libraries; within a library each image has a unique number (index). An image containing many single pictures (spritesheet, tileset) can be cut into single sprites automatically while uploading. In a program it looks like this:'
    });
    static dropHint = () => lm({ 'de': 'Bilddateien hierher ziehen, mit Strg+V einfügen oder', 'en': 'Drag image files here, paste them with Ctrl+V or' });
    static dropHintShort = () => lm({ 'de': 'Bilder hinzufügen oder hierher ziehen', 'en': 'Add images or drop them here' });
    static chooseImages = () => lm({ 'de': 'Bilder auswählen…', 'en': 'Choose images…' });
    static emptyZipHint = () => lm({
        'de': 'Du hast schon ein Spritesheet als zip-Datei exportiert? Dann importiere es über „ZIP importieren…“ oben rechts.',
        'en': 'You have exported a spritesheet as zip file before? Import it with "Import ZIP…" at the top right.'
    });
    static dropFilesInto = (library: string) => lm({
        'de': 'Bilder loslassen, um sie zur Bibliothek „' + library + '“ hinzuzufügen',
        'en': 'Drop images to add them to library "' + library + '"'
    });
    static dropFilesNew = () => lm({ 'de': 'Bilder loslassen, um sie hinzuzufügen', 'en': 'Drop images to add them' });
    static noImagesDropped = () => lm({ 'de': 'Keine Bilddateien gefunden.', 'en': 'No image files found.' });
    static addImages = () => lm({ 'de': 'Bilder hinzufügen…', 'en': 'Add images…' });
    static addImagesTitle = () => lm({
        'de': 'Bilddateien zu dieser Bibliothek hinzufügen (oder Dateien einfach hierher ziehen)',
        'en': 'Add image files to this library (or simply drop files here)'
    });
    static renameLibrary = () => lm({ 'de': 'Bibliothek umbenennen', 'en': 'Rename library' });
    static deleteLibrary = () => lm({ 'de': 'Bibliothek löschen', 'en': 'Delete library' });
    static renumber = () => lm({ 'de': 'Neu nummerieren', 'en': 'Renumber' });
    static renumberTitle = () => lm({
        'de': 'Lücken schließen: Die Sprites erhalten in ihrer jetzigen Reihenfolge die Indizes 0, 1, 2, … (Achtung: Programme, die die alten Indizes verwenden, müssen angepasst werden.)',
        'en': 'Close gaps: sprites get the indices 0, 1, 2, … in their current order. (Programs using the old indices have to be adapted.)'
    });
    static tileSize = () => lm({ 'de': 'Vorschaugröße', 'en': 'Preview size' });
    static spritesCount = (n: number) => lm({ 'de': de(n, '1 Sprite', 'Sprites'), 'en': n == 1 ? '1 sprite' : n + ' sprites' });
    static indexRange = (from: number, to: number) => lm({
        'de': from == to ? 'Index ' + from : 'Index ' + from + ' bis ' + to,
        'en': from == to ? 'index ' + from : 'indices ' + from + ' to ' + to
    });
    static unusedIndex = (index: number) => lm({
        'de': 'Index ' + index + ' ist frei. Ziehe ein Sprite hierher, um ihm diesen Index zu geben.',
        'en': 'Index ' + index + ' is unused. Drag a sprite here to give it this index.'
    });
    static free = () => lm({ 'de': 'frei', 'en': 'free' });

    // ---------------------------------------------------------------- details
    static help = () => lm({ 'de': 'So geht’s', 'en': 'How it works' });
    static helpLibraries = () => lm({
        'de': 'Lege mit „Bilder hinzufügen…“ oder per Drag & Drop deine erste Sprite-Bibliothek an. Der Name der Bibliothek wird im Programm hinter SpriteLibrary. geschrieben.',
        'en': 'Create your first sprite library with "Add images…" or by drag & drop. In programs the library\'s name follows SpriteLibrary.'
    });
    static spriteDetails = () => lm({ 'de': 'Ausgewähltes Sprite', 'en': 'Selected sprite' });
    static libraryDetails = () => lm({ 'de': 'Bibliothek', 'en': 'Library' });
    static library = () => lm({ 'de': 'Bibliothek', 'en': 'Library' });
    static name = () => lm({ 'de': 'Name', 'en': 'Name' });
    static sprites = () => lm({ 'de': 'Sprites', 'en': 'Sprites' });
    static index = () => lm({ 'de': 'Index', 'en': 'Index' });
    static indices = () => lm({ 'de': 'Indizes', 'en': 'Indices' });
    static size = () => lm({ 'de': 'Größe', 'en': 'Size' });
    static source = () => lm({ 'de': 'Datei', 'en': 'File' });
    static indexHint = () => lm({
        'de': 'Ist der neue Index schon vergeben, tauschen die beiden Sprites ihre Indizes. Du kannst Sprites auch per Drag & Drop auf eine andere Position ziehen.',
        'en': 'If the new index is already used, both sprites swap their indices. You can also drag sprites to another position.'
    });
    static moveTo = () => lm({ 'de': 'Verschieben nach', 'en': 'Move to' });
    static chooseLibrary = () => lm({ 'de': 'Bibliothek wählen…', 'en': 'Choose library…' });
    static usageInProgram = () => lm({ 'de': 'Verwendung im Programm', 'en': 'Usage in programs' });
    static copy = () => lm({ 'de': 'Kopieren', 'en': 'Copy' });
    static copyCode = () => lm({ 'de': 'Programmcode kopieren', 'en': 'Copy code' });
    static copied = () => lm({ 'de': 'In die Zwischenablage kopiert.', 'en': 'Copied to clipboard.' });
    static downloadPng = () => lm({ 'de': 'Als PNG herunterladen', 'en': 'Download as PNG' });
    static delete = () => lm({ 'de': 'Löschen', 'en': 'Delete' });
    static deleteSelected = (n: number) => lm({ 'de': de(n, 'Sprite', 'Sprites') + ' löschen', 'en': 'Delete ' + (n == 1 ? 'sprite' : n + ' sprites') });
    static spritesSelected = (n: number) => lm({ 'de': n + ' Sprites ausgewählt', 'en': n + ' sprites selected' });
    static multiSelectHint = () => lm({
        'de': 'Ziehe die ausgewählten Sprites auf eine Bibliothek links, um sie dorthin zu verschieben.',
        'en': 'Drag the selected sprites onto a library on the left to move them there.'
    });
    static emptyLibraryHint = () => lm({
        'de': 'Diese Bibliothek ist leer. Leere Bibliotheken werden beim Speichern nicht übernommen.',
        'en': 'This library is empty. Empty libraries are dropped when saving.'
    });
    static selectHint = () => lm({
        'de': 'Klicke auf ein Sprite, um es auszuwählen; mit Strg bzw. Umschalt wählst du mehrere aus. Entf löscht, Strg+Z macht rückgängig.',
        'en': 'Click on a sprite to select it; use Ctrl or Shift to select several. Del deletes, Ctrl+Z undoes.'
    });
    static selectHintReadonly = () => lm({ 'de': 'Klicke auf ein Sprite, um Details zu sehen.', 'en': 'Click on a sprite to see its details.' });

    // ---------------------------------------------------------------- status bar
    static statusCount = (sprites: number, libraries: number) => lm({
        'de': de(sprites, '1 Sprite', 'Sprites') + ' in ' + de(libraries, '1 Bibliothek', 'Bibliotheken'),
        'en': (sprites == 1 ? '1 sprite' : sprites + ' sprites') + ' in ' + (libraries == 1 ? '1 library' : libraries + ' libraries')
    });
    static statusSize = (size: string) => lm({ 'de': 'Spritesheet: ' + size + ' (max. 8 MB)', 'en': 'Spritesheet: ' + size + ' (max. 8 MB)' });
    static sizeComputing = () => lm({ 'de': 'Spritesheet: Größe wird berechnet…', 'en': 'Spritesheet: computing size…' });
    static sizeTitle = () => lm({
        'de': 'Größe der Spritesheet-Datei, die beim Speichern auf den Server hochgeladen wird',
        'en': 'Size of the spritesheet file that is uploaded to the server when saving'
    });
    static sizeTooLarge = () => lm({
        'de': 'Das Spritesheet ist größer als 8 MB und kann vermutlich nicht gespeichert werden. Entferne große Bilder oder verkleinere sie.',
        'en': 'The spritesheet is larger than 8 MB and probably can\'t be saved. Remove large images or make them smaller.'
    });
    static moreProblems = (n: number) => lm({ 'de': '(und ' + n + ' weitere)', 'en': '(and ' + n + ' more)' });
    static unsavedChanges = () => lm({ 'de': '● Ungespeicherte Änderungen', 'en': '● Unsaved changes' });

    // ---------------------------------------------------------------- toasts
    static spritesAdded = (n: number, library: string) => lm({
        'de': de(n, '1 Sprite', 'Sprites') + ' zu „' + library + '“ hinzugefügt.',
        'en': (n == 1 ? '1 sprite' : n + ' sprites') + ' added to "' + library + '".'
    });
    static spritesDeleted = (n: number) => lm({ 'de': de(n, '1 Sprite', 'Sprites') + ' gelöscht.', 'en': (n == 1 ? '1 sprite' : n + ' sprites') + ' deleted.' });
    static spritesMoved = (n: number, library: string) => lm({
        'de': de(n, '1 Sprite', 'Sprites') + ' nach „' + library + '“ verschoben.',
        'en': (n == 1 ? '1 sprite' : n + ' sprites') + ' moved to "' + library + '".'
    });
    static libraryDeleted = (library: string, n: number) => lm({
        'de': 'Bibliothek „' + library + '“ mit ' + de(n, '1 Sprite', 'Sprites') + ' gelöscht.',
        'en': 'Library "' + library + '" with ' + (n == 1 ? '1 sprite' : n + ' sprites') + ' deleted.'
    });
    static libraryRenamed = (oldName: string, newName: string) => lm({
        'de': '„' + oldName + '“ heißt jetzt „' + newName + '“. Passe deine Programme entsprechend an.',
        'en': '"' + oldName + '" is now called "' + newName + '". Adapt your programs accordingly.'
    });
    static renumbered = (library: string) => lm({ 'de': 'Sprites von „' + library + '“ neu nummeriert.', 'en': 'Sprites of "' + library + '" renumbered.' });
    static indicesSwapped = (a: number, b: number) => lm({ 'de': 'Indizes ' + a + ' und ' + b + ' getauscht.', 'en': 'Indices ' + a + ' and ' + b + ' swapped.' });
    static zipImported = (n: number) => lm({ 'de': de(n, '1 Sprite', 'Sprites') + ' aus zip-Datei importiert.', 'en': (n == 1 ? '1 sprite' : n + ' sprites') + ' imported from zip file.' });

    // ---------------------------------------------------------------- undo labels
    static undoNewLibrary = (name: string) => lm({ 'de': 'Bibliothek „' + name + '“ anlegen', 'en': 'Create library "' + name + '"' });
    static undoRenameLibrary = (oldName: string, newName: string) => lm({ 'de': 'Umbenennen „' + oldName + '“ → „' + newName + '“', 'en': 'Rename "' + oldName + '" → "' + newName + '"' });
    static undoDeleteLibrary = (name: string) => lm({ 'de': 'Bibliothek „' + name + '“ löschen', 'en': 'Delete library "' + name + '"' });
    static undoAddSprites = (n: number) => lm({ 'de': de(n, '1 Sprite', 'Sprites') + ' hinzufügen', 'en': 'Add ' + (n == 1 ? '1 sprite' : n + ' sprites') });
    static undoDeleteSprites = (n: number) => lm({ 'de': de(n, '1 Sprite', 'Sprites') + ' löschen', 'en': 'Delete ' + (n == 1 ? '1 sprite' : n + ' sprites') });
    static undoMoveSprites = (n: number, library: string) => lm({ 'de': de(n, '1 Sprite', 'Sprites') + ' nach „' + library + '“ verschieben', 'en': 'Move ' + (n == 1 ? '1 sprite' : n + ' sprites') + ' to "' + library + '"' });
    static undoChangeIndex = (from: number, to: number) => lm({ 'de': 'Index ' + from + ' → ' + to, 'en': 'Index ' + from + ' → ' + to });
    static undoSwapIndices = (a: number, b: number) => lm({ 'de': 'Indizes ' + a + ' und ' + b + ' tauschen', 'en': 'Swap indices ' + a + ' and ' + b });
    static undoRenumber = (library: string) => lm({ 'de': '„' + library + '“ neu nummerieren', 'en': 'Renumber "' + library + '"' });
    static undoImportZip = (filename: string) => lm({ 'de': 'Import von ' + filename, 'en': 'Import of ' + filename });

    // ---------------------------------------------------------------- library names
    static libraryName = () => lm({ 'de': 'Name der Bibliothek', 'en': 'Name of the library' });
    static libraryNameHint = () => lm({
        'de': 'Der Name wird im Programm verwendet (SpriteLibrary.Name). Erlaubt sind Buchstaben, Ziffern und _, am Anfang keine Ziffer.',
        'en': 'The name is used in programs (SpriteLibrary.Name). Letters, digits and _ are allowed, but no digit at the beginning.'
    });
    static renameHint = () => lm({
        'de': 'Programme, die den alten Namen verwenden, müssen danach angepasst werden.',
        'en': 'Programs that use the old name have to be adapted afterwards.'
    });
    static create = () => lm({ 'de': 'Anlegen', 'en': 'Create' });
    static rename = () => lm({ 'de': 'Umbenennen', 'en': 'Rename' });
    static nameEmpty = () => lm({ 'de': 'Bitte gib einen Namen ein.', 'en': 'Please enter a name.' });
    static nameNoIdentifier = (name: string) => lm({
        'de': '„' + name + '“ ist kein gültiger Name: nur Buchstaben, Ziffern und _ verwenden, am Anfang keine Ziffer.',
        'en': '"' + name + '" is no valid name: use only letters, digits and _, no digit at the beginning.'
    });
    static nameReservedWord = (name: string) => lm({ 'de': '„' + name + '“ ist ein reserviertes Wort.', 'en': '"' + name + '" is a reserved word.' });
    static nameUsedBySystem = (name: string) => lm({
        'de': 'Der Name „' + name + '“ wird schon von einer eingebauten Sprite-Bibliothek verwendet.',
        'en': 'The name "' + name + '" is already used by a built-in sprite library.'
    });
    static nameAlreadyExists = (name: string) => lm({ 'de': 'Es gibt schon eine Bibliothek „' + name + '“.', 'en': 'There already is a library "' + name + '".' });
    static duplicateIndex = (library: string, index: number) => lm({
        'de': 'In „' + library + '“ ist der Index ' + index + ' mehrfach vergeben.',
        'en': 'In "' + library + '" index ' + index + ' is used more than once.'
    });

    // ---------------------------------------------------------------- import dialog
    static importDialogTitleOne = (filename: string) => lm({ 'de': 'Bild hinzufügen: ' + filename, 'en': 'Add image: ' + filename });
    static importDialogTitleMany = (n: number) => lm({ 'de': n + ' Bilder hinzufügen', 'en': 'Add ' + n + ' images' });
    static add = () => lm({ 'de': 'Hinzufügen', 'en': 'Add' });
    static filesNotLoaded = (files: string) => lm({ 'de': 'Diese Dateien konnten nicht gelesen werden: ' + files, 'en': 'These files couldn\'t be read: ' + files });
    static splitHeading = () => lm({ 'de': '1. Aufteilen', 'en': '1. Split' });
    static targetHeading = () => lm({ 'de': '2. Ziel', 'en': '2. Target' });
    static modeSingle = () => lm({ 'de': 'Ganzes Bild', 'en': 'Whole image' });
    static modeSingleTitle = () => lm({ 'de': 'Das ganze Bild wird ein Sprite.', 'en': 'The whole image becomes one sprite.' });
    static modeCount = () => lm({ 'de': 'Zeilen × Spalten', 'en': 'Rows × columns' });
    static modeCountTitle = () => lm({
        'de': 'Das Bild enthält ein Raster aus Einzelbildern: Gib an, wie viele Zeilen und Spalten es hat.',
        'en': 'The image contains a grid of single pictures: enter the number of rows and columns.'
    });
    static modeSize = () => lm({ 'de': 'Kachelgröße', 'en': 'Tile size' });
    static modeSizeTitle = () => lm({
        'de': 'Das Bild enthält ein Raster aus Einzelbildern: Gib an, wie groß ein Einzelbild ist.',
        'en': 'The image contains a grid of single pictures: enter the size of one picture.'
    });
    static rows = () => lm({ 'de': 'Zeilen', 'en': 'Rows' });
    static columns = () => lm({ 'de': 'Spalten', 'en': 'Columns' });
    static tileWidth = () => lm({ 'de': 'Breite (px)', 'en': 'Width (px)' });
    static tileHeight = () => lm({ 'de': 'Höhe (px)', 'en': 'Height (px)' });
    static margin = () => lm({ 'de': 'Rand (px)', 'en': 'Margin (px)' });
    static spacing = () => lm({ 'de': 'Abstand (px)', 'en': 'Spacing (px)' });
    static skipEmpty = () => lm({ 'de': 'Leere (ganz durchsichtige) Felder überspringen', 'en': 'Skip empty (fully transparent) cells' });
    static applyToAllFiles = () => lm({ 'de': 'Diese Aufteilung für alle Dateien übernehmen', 'en': 'Use this split for all files' });
    static gridInfo = (cells: number, w: number, h: number, empty: number) => lm({
        'de': cells + ' Felder à ' + w + ' × ' + h + ' px' + (empty > 0 ? ', davon ' + empty + ' leer' : ''),
        'en': cells + ' cells of ' + w + ' × ' + h + ' px' + (empty > 0 ? ', ' + empty + ' of them empty' : '')
    });
    static gridTooSmall = () => lm({ 'de': 'Mit diesen Angaben passt kein Feld ins Bild.', 'en': 'With these values no cell fits into the image.' });
    static targetLibrary = () => lm({ 'de': 'Bibliothek (vorhanden oder neu)', 'en': 'Library (existing or new)' });
    static firstIndex = () => lm({ 'de': 'Erster Index', 'en': 'First index' });
    static importSummary = (n: number, library: string, first: number, last: number) => lm({
        'de': de(n, '1 Sprite wird', 'Sprites werden') + ' zu „' + library + '“ hinzugefügt (' + (first == last ? 'Index ' + first : 'Index ' + first + ' bis ' + last) + ').',
        'en': (n == 1 ? '1 sprite' : n + ' sprites') + ' will be added to "' + library + '" (' + (first == last ? 'index ' + first : 'indices ' + first + ' to ' + last) + ').'
    });
    static libraryWillBeCreated = (library: string) => lm({ 'de': 'Die Bibliothek „' + library + '“ wird neu angelegt.', 'en': 'Library "' + library + '" will be created.' });
    static spritesWillBeReplaced = (n: number, indices: string) => lm({
        'de': 'Achtung: ' + de(n, '1 vorhandenes Sprite wird', 'vorhandene Sprites werden') + ' ersetzt (Index ' + indices + ').',
        'en': 'Attention: ' + (n == 1 ? '1 existing sprite' : n + ' existing sprites') + ' will be replaced (index ' + indices + ').'
    });
    static noSprites = () => lm({ 'de': 'Mit diesen Einstellungen entstehen keine Sprites.', 'en': 'These settings result in no sprites.' });

    // ---------------------------------------------------------------- dialogs, errors
    static noWorkspaceSelected = () => lm({ 'de': 'Kein Workspace ausgewählt.', 'en': 'No workspace selected.' });
    static loading = () => lm({ 'de': 'Sprites werden geladen…', 'en': 'Loading sprites…' });
    static loadingImages = () => lm({ 'de': 'Bilder werden gelesen…', 'en': 'Reading images…' });
    static loadingZip = () => lm({ 'de': 'zip-Datei wird gelesen…', 'en': 'Reading zip file…' });
    static exporting = () => lm({ 'de': 'Spritesheet wird erstellt…', 'en': 'Creating spritesheet…' });
    static saving = () => lm({ 'de': 'Wird gespeichert…', 'en': 'Saving…' });
    static loadErrorTitle = () => lm({ 'de': 'Fehler beim Laden', 'en': 'Loading failed' });
    static loadError = () => lm({
        'de': 'Die Sprites dieses Workspace konnten nicht vom Server geladen werden. Bitte versuche es später noch einmal.',
        'en': 'The sprites of this workspace couldn\'t be loaded from the server. Please try again later.'
    });
    static saveErrorTitle = () => lm({ 'de': 'Fehler beim Speichern', 'en': 'Saving failed' });
    static saveError = (message: string) => lm({
        'de': 'Die Sprites konnten nicht gespeichert werden. Deine Änderungen sind noch da; versuche es noch einmal oder exportiere sie als zip-Datei. Meldung des Servers: ' + message,
        'en': 'The sprites couldn\'t be saved. Your changes are still there; try again or export them as zip file. Message of the server: ' + message
    });
    static discardTitle = () => lm({ 'de': 'Änderungen verwerfen?', 'en': 'Discard changes?' });
    static discardQuestion = () => lm({
        'de': 'Du hast Änderungen, die noch nicht gespeichert sind. Wenn du jetzt schließt, gehen sie verloren.',
        'en': 'You have unsaved changes. If you close now, they will be lost.'
    });
    static continueEditing = () => lm({ 'de': 'Weiter bearbeiten', 'en': 'Continue editing' });
    static discardChanges = () => lm({ 'de': 'Verwerfen', 'en': 'Discard' });
    static importErrorTitle = () => lm({ 'de': 'Import nicht möglich', 'en': 'Import failed' });
    static noImagesLoaded = (files: string) => lm({
        'de': 'Keine der Dateien konnte als Bild gelesen werden' + (files ? ': ' + files : '.'),
        'en': 'None of the files could be read as image' + (files ? ': ' + files : '.')
    });
    static pleaseSelectZip = () => lm({
        'de': 'Spritesheets sind immer in einer zip-Datei gespeichert. Bitte wähle eine zip-Datei aus.',
        'en': 'Spritesheets are always stored in a zip file. Please choose a zip file.'
    });
    static zipNotReadable = (filename: string) => lm({
        'de': '„' + filename + '“ enthält kein Spritesheet der Online-IDE (png- und json-Datei).',
        'en': '"' + filename + '" contains no spritesheet of the Online-IDE (png and json file).'
    });
    static zipEmpty = () => lm({ 'de': 'Die zip-Datei enthält keine Sprites.', 'en': 'The zip file contains no sprites.' });
    static zipImportQuestion = (filename: string, n: number) => lm({
        'de': '„' + filename + '“ enthält ' + de(n, '1 Sprite', 'Sprites') + '. Sollen sie die bisherigen Sprites ersetzen oder hinzugefügt werden? (Beim Hinzufügen werden Sprites mit gleicher Bibliothek und gleichem Index ersetzt.)',
        'en': '"' + filename + '" contains ' + (n == 1 ? '1 sprite' : n + ' sprites') + '. Shall they replace the current sprites or be added? (When adding, sprites with the same library and index are replaced.)'
    });
    static zipReplace = () => lm({ 'de': 'Alle ersetzen', 'en': 'Replace all' });
    static zipMerge = () => lm({ 'de': 'Hinzufügen', 'en': 'Add' });
}
