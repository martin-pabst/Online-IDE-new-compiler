import type { LibraryData } from "../../common/programminglanguage/LibraryManager";

/**
 * System libraries which can be activated per workspace (the standard library is always active). They are kept apart
 * from JavaLibraryManager so that the settings can list them without importing the compiler.
 */
export const JavaSystemLibraries: LibraryData[] = [
    {
        identifier: 'Graphics and Games Library',
        description: 'Graphische Klassenbibliothek für die bayerischen Informatikbücher des Cornelsen-Verlages',
        id: 'gng'
    },
    {
        identifier: 'Abiturklassen Nordrhein-Westfalen',
        description: 'Klassenbibliothek zur Verwendung im Zentralabitur Nordrhein-Westfalen',
        id: 'nrw'
    },
    {
        identifier: 'Abiturklassen Niedersachsen',
        description: 'Klassenbibliothek zur Verwendung im Abitur Niedersachsen',
        id: 'niedersachsen'
    },
];
