import { lm } from "../../language/LanguageManager";

export class TreeviewMessages {
    static caption = () => lm({
        'de': 'Überschrift',
        'en': 'Caption'
    });

    static newElement = () => lm({
        'de': 'Neues Element anlegen...',
        'en': 'Create new element...',
    });

    static newFolder = (parentFolder: string) => lm({
        'de': "Neuen Ordner anlegen (unterhalb " + parentFolder + ")",
        'en': 'Create new folder (as subfolder of ' + parentFolder + ')...',
    });
    
    static rename = () => lm({
        'de': 'Umbenennen',
        'en': 'Rename'
    });

    static delete = () => lm({
        'de': `Löschen`,
        'en': `Delete`
    });
    
    static confirmDelete = () => lm({
        'de': `Wirklich löschen?`,
        'en': `Are you sure to delete this elements/folders?`
    });
    
    
    static addElements = () => lm({
        'de': 'Elemente hinzufügen',
        'en': 'Add elements'
    });
    
    static addFolder = () => lm({
        'de': 'Ordner hinzufügen (auf oberster Ebene)',
        'en': 'Add folder (at root level)',
    });
    
    static collapseAll = () => lm({
        'de': 'Alle Ordner zusammenfalten',
        'en': 'Collapse all folders'
    });

    static filter = () => lm({
        'de': 'Filtern',
        'en': 'Filter'
    });

    static cancelFilter = () => lm({
        'de': 'Filter beenden (Esc)',
        'en': 'Close filter (Esc)'
    });

    static filterPlaceholder = () => lm({
        'de': 'Filtern... (↑↓ wählen, Enter öffnen)',
        'en': 'Filter... (↑↓ choose, Enter open)'
    });

    static clearFilter = () => lm({
        'de': 'Filter löschen (Esc)',
        'en': 'Clear filter (Esc)'
    });

    static quickFilterPlaceholder = () => lm({
        'de': 'Schnellfilter (↑↓, Enter)',
        'en': 'Quick filter (↑↓, Enter)'
    });

    static elementsFolders = () => lm({
        'de': 'Elemente/Ordner',
        'en': 'elements/folders'
    });
    
    
    
}