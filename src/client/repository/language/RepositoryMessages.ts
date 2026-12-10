import { lm } from "../../../tools/language/LanguageManager";

export class HistoryElementMessages {
    static displayOnLeftSide = () => lm({
        'de': 'Auf der linken Seite darstellen',
        'en': 'Display on left side'
    });
    
    static displayOnRightSide = () => lm({
        'de': 'Auf der rechten Seite darstellen',
        'en': 'Display on right side'
    });
    
}

export class RepositoryManagerMessages {
    static caption = () => lm({
        'de': 'Repositories verwalten',
        'en': 'Manage repositories'
    });

    static subtitle = () => lm({
        'de': 'Eigene Repositories bearbeiten, Workspaces verbinden oder Repository-Dateien importieren.',
        'en': 'Edit your repositories, connect workspaces or import repository files.'
    });

    static own = () => lm({
        'de': 'Eigene Repositories',
        'en': 'Own repositories'
    });

    static ownDescription = () => lm({
        'de': 'Einstellungen, Freigaben und Zugriffsrechte bearbeiten.',
        'en': 'Edit settings, sharing and access permissions.'
    });

    static connect = () => lm({
        'de': 'Repository verbinden',
        'en': 'Connect repository'
    });

    static connectDescription = () => lm({
        'de': 'Einen Workspace mit einem Repository verknüpfen.',
        'en': 'Connect a workspace to a repository.'
    });

    static import = () => lm({
        'de': 'Aus Datei importieren',
        'en': 'Import from file'
    });

    static importDescription = () => lm({
        'de': 'Ein exportiertes Repository wiederherstellen.',
        'en': 'Restore an exported repository.'
    });

    static back = () => lm({
        'de': 'Zurück zum Programmieren',
        'en': 'Back to coding'
    });
}

export class RepoSMessages {
    static serverTemporarilyNotReachable = () => lm({
        'de': 'Ser Server ist temporär nicht erreichbar.',
        'en': 'Server is temporarily not reachable.'
    });
    
    static chooseFile = () => lm({
        'de': 'Wählen Sie eine Datei aus!',
        'en': 'Choose a file!'
    });
    
    static yourWorkspace = () => lm({
        'de': 'Dein Workspace:',
        'en': 'Your Workspace:'
    });
    
    static withWriteAccess = () => lm({
        'de': ', mit Schreibzugriff',
        'en': ', with write access'
    });
    
    static withoutWriteAccess = () => lm({
        'de': ', ohne Schreibzugriff',
        'en': ', without write access'
    });
    
    static repoCurrentVersion = (version: string) => lm({
        'de': 'Repository (aktuelle Version ' + version + '):',
        'en': 'Repository (current Version ' + version + '):'
    });

    static synchronizeWithRepository = () => lm({
        'de': 'Synchronisieren mit Repository',
        'en': 'Synchronize with Repository'
    });
    
    static synchronizeWorkspaceWithRepository = () => lm({
        'de': 'Workspace mit Repository synchronisieren',
        'en': 'Synchronize Workspace with repository'
    });

    static synchronizeSubtitle = () => lm({
        'de': 'Vergleiche den Workspace mit dem Repository, übernimm Änderungen und verwalte Versionen.',
        'en': 'Compare the workspace with the repository, merge changes and manage versions.'
    });
    
    static backToCoding = () => lm({
        'de': 'Zurück zum Programmieren',
        'en': 'Back to coding'
    });
    
    static history = () => lm({
        'de': 'History:',
        'en': 'History:'
    });

    static historyHint = () => lm({
        'de': 'Eine Version anklicken oder auf eine Seite ziehen, um sie zu vergleichen.',
        'en': 'Click a version or drag it to either side to compare it.'
    });
    
    static repositoryCurrentVersion = () => lm({
        'de': 'Repository (aktuelle Version):',
        'en': 'Repository (current version):'
    });

    static repositoryCurrentVersionWithAccess = (writable: boolean) => lm({
        'de': 'Repository (aktuelle Version · ' + (writable ? 'Schreibzugriff' : 'nur Lesezugriff') + '):',
        'en': 'Repository (current version · ' + (writable ? 'write access' : 'read-only') + '):'
    });
    
    static showOwnWorkspace = () => lm({
        'de': 'Zeige eigenen Workspace',
        'en': 'Show own workspace'
    });

    static showCurrentRepoVersion = () => lm({
        'de': 'Zeige aktuelle Repository-Version',
        'en': 'Show current Repository version'
    });
    
    static saveWorkspaceChanges = () => lm({
        'de': 'Änderungen am Workspace (rot!) speichern',
        'en': 'Save workspace-changes (red!)'
    });
    
    static saveRepoChanges = () => lm({
        'de': 'Änderungen am Repository (rot!) speichern',
        'en': 'Save Repository changes (red!)'
    });
    
    static commitMessage = () => lm({
        'de': 'Beschreibe kurz die vorgenommenen Änderungen:',
        'en': 'Commit message:'
    });

    static OK = () => lm({
        'de': 'OK',
        'en': 'OK'
    });
    
    
}

export class SynchroListElementMessages {
    static withoutVersion = () => lm({
        'de': '(ohne Version)',
        'en': '(without version)'
    });
    
    static withChanges = () => lm({
        'de': 'mit Änderungen',
        'en': 'with changes'
    });
    
    static DELETED = () => lm({
        'de': ' - GELÖSCHT',
        'en': ' - DELETED'
    });
    
    static synchronized = () => lm({
        'de': 'synchron',
        'en': 'identical'
    });
    
    static markAsMerged = () => lm({
        'de': 'Als "merged" markieren',
        'en': 'Mark as "merged"'
    });
    
    static merged = () => lm({
        'de': 'merged',
        'en': 'merged'
    });
    
}

export class SynchroWorkspaceMessages {
    static Workspace = () => lm({
        'de': 'Workspace: ',
        'en': 'Workspace: '
    });

    static historyVersion = () => lm({
        'de': 'History-Version ',
        'en': 'History version'
    });
    
    static serverNotReachable = () => lm({
        'de': 'Der Server ist nicht erreichbar!',
        'en': 'Server not reachable!'
    });
    
}

export class RepocheckoutManagerMessages {
    static all = () => lm({
        'de': 'alle',
        'en': 'all'
    });

    static private = () => lm({
        'de': 'private',
        'en': 'private'
    });
    
    static accessableForClass = () => lm({
        'de': 'für die Klasse freigegebene',
        'en': 'accessible for whole class'
    });

    static accessableForSchool = () => lm({
        'de': 'für die Schule freigegebene',
        'en': 'accessible for whole school'
    });
    
    static caption = () => lm({
        'de': 'Checkout Repository - Workspace mit Repository verbinden',
        'en': 'Checkout Repository - connect workspace to repository'
    });

    static subtitle = () => lm({
        'de': 'Verbinde einen Workspace mit einem vorhandenen Repository oder nutze einen Zugriffscode.',
        'en': 'Connect a workspace to an existing repository or use an access code.'
    });

    static target = () => lm({
        'de': 'Ziel auswählen',
        'en': 'Choose a target'
    });

    static filters = () => lm({
        'de': 'Repositories filtern',
        'en': 'Filter repositories'
    });
    
    static backToCoding = () => lm({
        'de': 'Zurück zum Programmieren',
        'en': 'Back to coding'
    });
    
    static connectThisWorkspaceToRepository = () => lm({
        'de': 'Diesen Workspace mit dem Repository verbinden:',
        'en': 'Connect this workspace to repository:'
    });
    
    static inputRepositoryCode = () => lm({
        'de': 'Bitte unten Repository auswählen oder hier den Repository-Code eingeben:',
        'en': 'Please select a repository below or enter repository code here:'
    });
    
    static showTheseRepositories = () => lm({
        'de': 'Diese Repositories anzeigen:',
        'en': 'Show these repositories:'
    });
    
    static filterSearch = () => lm({
        'de': 'Filter/Suche:',
        'en': 'Filter/search:'
    });

    static repositories = () => lm({
        'de': 'Verfügbare Repositories',
        'en': 'Available repositories'
    });

    static checkout = () => lm({
        'de': 'Verbinden',
        'en': 'Connect'
    });

    static noRepositories = () => lm({
        'de': 'Keine passenden Repositories gefunden.',
        'en': 'No matching repositories found.'
    });

    static chooseRepository = () => lm({
        'de': 'Bitte ein Repository auswählen oder einen Repository-Code eingeben.',
        'en': 'Please select a repository or enter a repository code.'
    });
    
    static createNewWorkspace = () => lm({
        'de': 'Neuen Workspace erstellen',
        'en': 'Create new workspace'
    });
    
    static codeMustContainT = () => lm({
        'de': 'Der Code muss den Buchstaben T enthalten.',
        'en': 'Code has to contain character T.'
    });
    
    static digitPriorToTInsideCode = () => lm({
        'de': 'Im Code muss vor dem T eine Zahl stehen.',
        'en': 'Code has to contain a digit prior to character T.'
    });

    static newWorkspaceCreateSuccessfully = (name: string) => lm({
        'de': 'Der neue Workspace ' + name + ' wurde erfolgreich angelegt.',
        'en': 'New workspace ' + name + ' successfully created.'
    });
    
    static workspaceSuccessfullyConnectedToRepository = (name: string) => lm({
        'de': 'Der Workspace ' + name + ' wurde erfolgreich mit dem Repository verbunden.',
        'en': 'Workspace ' + name + ' successfully connected to repository.'
    });
       
}

export class RepositoryCreateManagerMessages {
    static createRepository = () => lm({
        'de': 'Repository erstellen',
        'en': 'Create repository'
    });

    static repositoryDetails = () => lm({
        'de': 'Repository-Details',
        'en': 'Repository details'
    });

    static create = () => lm({
        'de': 'Erstellen',
        'en': 'Create'
    });

    static cancel = () => lm({
        'de': 'Abbrechen',
        'en': 'Cancel'
    });

    static nameOfRepository = () => lm({
        'de': 'Name des Repositorys',
        'en': 'Name of repository'
    });
    
    static description = () => lm({
        'de': 'Beschreibung',
        'en': 'Description'
    });
    
    static publishedFor = () => lm({
        'de': 'Veröffentlicht für',
        'en': 'Published for'
    });
    
    static privateRepository = () => lm({
        'de': 'Keine Veröffentlichung (privates Repository)',
        'en': 'Private repository (not published)'
    });

    static publishedToClassStudents = () => lm({
        'de': 'Veröffentlicht für alle Schüler/-innen der Klasse',
        'en': 'Published to students of own class'
    });

    static publishedToClasses = () => lm({
        'de': 'Veröffentlicht für alle Schüler/-innen der unterrichteten Klassen',
        'en': 'Published to all students in all of my classes'
    });
    
    static publishedToSchool = () => lm({
        'de': 'Veröffentlicht für alle Nutzer/-innen an meiner Schule',
        'en': 'Published to all users in my school'
    });
    
    static createRepositoryAndConnectToWorkspace = (name: string) => lm({
        'de': 'Repository anlegen und mit Workspace „' + name + '“ verknüpfen',
        'en': 'Create a repository and connect it to workspace “' + name + '”'
    });
    
}

export class RepositorySettingsMessages {
    static caption = () => lm({
        'de': 'Repository-Verwaltung',
        'en': 'Repository Management'
    });
    
    static backToCoding = () => lm({
        'de': 'Zurück zum Programmieren',
        'en': 'Back to coding'
    });

    static subtitle = () => lm({
        'de': 'Verwalte Name, Freigaben, Zugriffscodes und Schreibrechte deiner Repositories.',
        'en': 'Manage names, sharing options, access codes and write permissions for your repositories.'
    });
    
    static repositories = () => lm({
        'de': 'Repositories:',
        'en': 'Repositories:'
    });

    static details = () => lm({
        'de': 'Repository-Einstellungen',
        'en': 'Repository settings'
    });
    
    static owner = () => lm({
        'de': 'Eigentümer:',
        'en': 'Owner:'
    });
    
    static codeForRepoReadAccess = () => lm({
        'de': 'Code zum lesenden Zugriff aufs Repository:',
        'en': 'Repository read access code:'
    });
    
    static codeForRepoWriteAccess = () => lm({
        'de': 'Code zum schreibenden Zugriff aufs Repository:',
        'en': 'Repository write access code:'
    });
    
    static copy = () => lm({
        'de': 'Kopieren',
        'en': 'Copy'
    });
    
    static change = () => lm({
        'de': 'Ändern',
        'en': 'Change'
    });
    
    static repositoryUsers = () => lm({
        'de': 'Benutzer, die das Repository nutzen',
        'en': 'Users using this repository'
    });
    
    static writeAccess = () => lm({
        'de': 'Schreibberechtigung',
        'en': 'Write access'
    });
    
    static saveChanges = () => lm({
        'de': 'Änderungen speichern',
        'en': 'Save changes'
    });

    static exportRepository = () => lm({
        'de': 'Repository exportieren',
        'en': 'Export repository'
    });

    static exportingRepository = () => lm({
        'de': 'Repository wird exportiert …',
        'en': 'Exporting repository …'
    });

    static exportRepositoryFailed = () => lm({
        'de': 'Das Repository konnte nicht exportiert werden.',
        'en': 'The repository could not be exported.'
    });
    
    static noOwnRepositories = () => lm({
        'de': 'Noch keine eigenen Repositories',
        'en': 'No own repositories yet'
    });

    static noOwnRepositoriesHint = () => lm({
        'de': 'Du kannst über „Repository verbinden“ ein vorhandenes Repository nutzen oder ein Repository aus einer Datei importieren.',
        'en': 'Use “Connect repository” to connect an existing repository or import one from a file.'
    });

    static loadRepositoriesError = () => lm({
        'de': 'Repositories konnten nicht geladen werden.',
        'en': 'Repositories could not be loaded.'
    });
    
    static deleteRepository = () => lm({
        'de': 'Repository löschen...',
        'en': 'Delete Repository...'
    });
    
    static cancel = () => lm({
        'de': 'Abbrechen',
        'en': 'Cancel'
    });
    
    static sureDelete = () => lm({
        'de': 'Ich bin mir sicher: löschen!',
        'en': "I'm sure: delete!"
    });

    static deleteRepositoriesFailed = (details: string) => lm({
        'de': 'Einige Repositories konnten nicht gelöscht werden:\n' + details,
        'en': 'Some repositories could not be deleted:\n' + details
    });
    
    static changesNotSaved = (repoName: string) => lm({
        'de': 'Deine Änderungen am Repository ' + repoName + ' wurden nicht gespeichert.',
        'en': 'Your changes to repository ' + repoName + ' have not been saved.'
    });
    
    static transferOwnership = (repoName: string, username: string) => lm({
        'de': 'Soll die Eigentümerschaft am Repository ' + repoName + ' wirklich an ' + username + ' übertragen werden?',
        'en': 'Transfer ownership of repository ' + repoName + ' to user ' + username + '?'
    });
    
    static changesSavedSuccessfully = () => lm({
        'de': 'Die Änderungen wurden erfolgreich gespeichert.',
        'en': 'Changes have been saved successfully.'
    });

    static error = () => lm({
        'de': 'Fehler: ',
        'en': 'Fehler: '
    });
    
    static notSaved = () => lm({
        'de': 'Der Speichervorgang wurde nicht durchgeführt.',
        'en': 'Changes have not been saved.'
    });
    
    
}