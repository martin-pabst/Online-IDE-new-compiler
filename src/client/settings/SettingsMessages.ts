import { lm } from "../../tools/language/LanguageManager";

export class SettingsMessages {

    static Saving = () => lm({
        'de': 'Speichere...',
        'en': 'saving...',
        'fr': 'enregistrement...'
    });

    static Saved = () => lm({
        'de': 'Gespeichert',
        'en': 'saved',
        'fr': 'enregistré'
    });


    static OptionDefault = () => lm({
        'de': 'Standard',
        'en': 'default',
        'fr': 'par défaut'
    });

    static OptionTrue = () => lm({
        'de': 'Ja',
        'en': 'true',
        'fr': 'Oui'
    });

    static OptionFalse = () => lm({
        'de': 'Nein',
        'en': 'false',
        'fr': 'Non'
    });


    static CloseButton = () => lm({
        'de': 'Schließen',
        'en': 'Close',
        'fr': 'Fermer'
    });

    static SettingsHeading = () => lm({
        'de': 'Einstellungen',
        'en': 'Settings',
        'fr': 'Paramètres'
    })

    static SettingsDescription = () => lm({
        'de': 'Passe Editor, Ausgabe, Programmiersprachen und weitere IDE-Funktionen an.',
        'en': 'Customize the editor, output, programming languages and other IDE features.',
        'fr': 'Personnalisez l’éditeur, la sortie, les langages de programmation et les autres fonctions de l’IDE.'
    });

    static BackToCoding = () => lm({
        'de': 'Zurück zum Programmieren',
        'en': 'Back to coding',
        'fr': 'Retour à la programmation'
    });

    static Categories = () => lm({
        'de': 'Kategorien',
        'en': 'Categories',
        'fr': 'Catégories'
    });

    static Scope = () => lm({
        'de': 'Geltungsbereich',
        'en': 'Scope',
        'fr': 'Portée'
    });

    static UserSettingsTabHeading = () => lm({
        'de': 'Meine Einstellungen',
        'en': 'My Settings',
        'fr': 'Mes paramètres'
    });

    static ClassSettingsTabHeading = () => lm({
        'de': 'Klassen-Einstellungen für ',
        'en': 'Class Settings for ',
        'fr': 'Paramètres de la classe pour '
    });

    static SchoolSettingsTabHeading = () => lm({
        'de': 'Schul-Einstellungen',
        'en': 'School Settings',
        'fr': 'Paramètres de l\'école'
    });

    static ScopeUser = () => lm({
        'de': 'Benutzer',
        'en': 'User',
        'fr': 'Utilisateur'
    });

    static ScopeClass = () => lm({
        'de': 'Klasse',
        'en': 'Class',
        'fr': 'Classe'
    });

    static ScopeSchool = () => lm({
        'de': 'Schule',
        'en': 'School',
        'fr': 'École'
    });

    static EditorSettingsName = () => lm({
        'de': 'Editor',
        'en': 'Editor',
        'fr': 'Éditeur'
    });

    static SettingDisabledByHigherPrecedence = () => lm({
        'de': 'Diese Einstellung wird von einer klassen- oder schulweiten Einstellung mit höherer Präzedenz überschrieben und kann daher nicht geändert werden.',
        'en': 'This setting is overridden by a class- or school-wide setting with higher precedence and therefore cannot be changed.',
        'fr': 'Ce paramètre est remplacé par un paramètre de priorité supérieure au niveau de la classe ou de l\'école et ne peut donc pas être modifié.'
    });

    static EditorSettingsDescription = () => lm({
        'de': 'Hier können Sie die Einstellungen des Editors anpassen.',
        'en': 'Here you can adjust the editor settings.',
        'fr': 'Ici, vous pouvez ajuster les paramètres de l\'éditeur.'
    });

    static HoverVerbosityName = () => lm({
        'de': 'Texte beim Hovern über Code',
        'en': 'Hover-Verbosity',
        'fr': 'Verbosité des infobulles'
    });

    static HoverVerbosityDescription = () => lm({
        'de': 'Menge an Informationen, die in Hover-Infoballons angezeigt werden.',
        'en': 'Information amount displayed in hover tooltips.',
        'fr': 'Quantité d\'informations affichées dans les infobulles.'
    });

    static ShowHelpOnKeywordsAndOperators = () => lm({
        'de': 'Hilfstexte für Schlüsselwörter und Operatoren anzeigen',
        'en': 'Show help texts for keywords and operators',
        'fr': 'Afficher les textes d\'aide pour les mots-clés et les opérateurs'
    });

    static ShowMethodDeclaration = () => lm({
        'de': 'Methodendeklarationen anzeigen',
        'en': 'Show method declarations',
        'fr': 'Afficher les déclarations de méthodes'
    });

    static None = () => lm({
        'de': 'Keine',
        'en': 'None',
        'fr': 'Aucun'
    });

    static Declarations = () => lm({
        'de': 'Deklarationen',
        'en': 'Declarations',
        'fr': 'Déclarations'
    });

    static DeclarationsAndComments = () => lm({
        'de': 'Deklarationen und Kommentare',
        'en': 'Declarations and Comments',
        'fr': 'Déclarations et commentaires'
    });

    static ShowClassDeclaration = () => lm({
        'de': 'Klassendeklarationen anzeigen',
        'en': 'Show class declaration',
        'fr': 'Afficher la déclarations de la classes'
    });

    static ShowStructureStatementHelp = () => lm({
        'de': `Hilfe für Strukturanweisungen anzeigen`,
        'en': `Show help for structure statements`,
        'fr': `Afficher l'aide pour les instructions de structure`
    });


    static TypingAssistanceName = () => lm({
        'de': 'Unterstützung bei der Eingabe von Code',
        'en': 'Typing Assistance',
        'fr': 'Assistance à la saisie de code'
    });

    static EditorQuickFixSettingsName = () => lm({
        'de': 'Quick-Fix-Einstellungen',
        'en': 'Quick Fix Settings',
        'fr': 'Paramètres de correction rapide'
    });

    static EditorQuickFixSettingsDescription = () => lm({
        'de': 'Hier können Sie einstellen, welche Quick-Fixes angeboten werden sollen. Im Gegensatz zu den meisten anderen Einstellungen gilt hier: Klasseneinstellung vor Schuleinstellung vor User-Einstellung.',
        'en': 'Here you can set which quick fixes should be offered. In contrast to most other settings, here class setting takes precedence over school setting which takes precedence over user setting.',
        'fr': 'Ici, vous pouvez définir les corrections rapides qui doivent être proposées. Contrairement à la plupart des autres paramètres, ici la configuration de la classe a la priorité sur la configuration de l\'école qui a la priorité sur la configuration de l\'utilisateur.'
    });

    static EditorQuickFixGetterSetterName = () => lm({
        'de': 'Automatische Erstellung von Getter- und Setter-Methoden',
        'en': 'Automatic generation of getter and setter methods',
        'fr': 'Génération automatique des méthodes getter et setter'
    });

    static EditorQuickFixGetterSetterDescription = () => lm({
        'de': 'Befindet sich der Cursor in einem Attribut einer Klasse, so erscheint daneben eine Glühbirne, über die angeboten wird, automatisch eine Getter- und Setter-Methode für dieses Attribut zu erstellen.',
        'en': 'If the cursor is on an attribute of a class, a light bulb appears next to it, offering to automatically create a getter and setter method for that attribute.',
        'fr': 'Si le curseur se trouve sur un attribut d\'une classe, une ampoule apparaît à côté, offrant de créer automatiquement une méthode getter et setter pour cet attribut.'
    });

    static DefaultLibrariesGroupName = () => lm({
        'de': 'Default-Bibliotheken',
        'en': 'Default libraries',
        'fr': 'Bibliothèques par défaut'
    });

    static DefaultLibrariesGroupDescription = () => lm({
        'de': 'Hier können Sie einstellen, welche Systembibliotheken in neuen Java-Workspaces voreingestellt sind.',
        'en': 'Here you can set which system libraries are preselected in new Java workspaces.',
        'fr': 'Ici, vous pouvez définir les bibliothèques système présélectionnées dans les nouveaux espaces de travail Java.'
    });

    static DefaultLibrariesName = () => lm({
        'de': 'Systembibliotheken für neue Java-Workspaces',
        'en': 'System libraries for new Java workspaces',
        'fr': 'Bibliothèques système pour les nouveaux espaces de travail Java'
    });

    static DefaultLibrariesDescription = () => lm({
        'de': 'Die angekreuzten Bibliotheken werden beim Anlegen eines Java-Workspace automatisch eingebunden. Sie können danach für jeden Workspace einzeln geändert werden. Bestehende Workspaces bleiben unverändert. Die Standardbibliothek ist immer eingebunden.',
        'en': 'The checked libraries are added automatically when a Java workspace is created. They can be changed for each workspace afterwards. Existing workspaces remain unchanged. The standard library is always included.',
        'fr': 'Les bibliothèques cochées sont ajoutées automatiquement lors de la création d\'un espace de travail Java. Elles peuvent ensuite être modifiées pour chaque espace de travail. Les espaces de travail existants restent inchangés. La bibliothèque standard est toujours incluse.'
    });

    static CheckboxListNothingChecked = () => lm({
        'de': 'keine',
        'en': 'none',
        'fr': 'aucune'
    });

    static DebuggerSettingsName = () => lm({
        'de': 'Debugger',
        'en': 'Debugger',
        'fr': 'Débogueur'
    });

    static DebuggerSettingsDescription = () => lm({
        'de': 'Verhalten des Debuggers bei Bibliotheken',
        'en': 'Behaviour of the debugger with libraries',
        'fr': 'Comportement du débogueur avec les bibliothèques'
    });

    static DebuggerStepIntoLibrariesName = () => lm({
        'de': 'Einzelschritte in Benutzerbibliotheken',
        'en': 'Single steps into user libraries',
        'fr': 'Pas à pas dans les bibliothèques utilisateur'
    });

    static DebuggerStepIntoLibrariesDescription = () => lm({
        'de': 'Nein (Standard): Der Code von Benutzerbibliotheken läuft mit voller Geschwindigkeit, und Einzelschritte halten nicht in ihm an. Ja: Bibliothekscode wird wie der eigene Code ausgeführt.',
        'en': 'No (default): the code of user libraries runs at full speed, and single steps don\'t stop in it. Yes: library code is executed like the program\'s own code.',
        'fr': 'Non (par défaut) : le code des bibliothèques utilisateur s\'exécute à pleine vitesse et le pas à pas ne s\'y arrête pas. Oui : le code des bibliothèques est exécuté comme le code du programme.'
    });

    static EditorMiscellaneousName = () => lm({
        'de': 'Sonstige Einstellungen',
        'en': 'Miscellaneous Settings',
        'fr': 'Paramètres divers'
    });

    static EditorMiscellaneousDescription = () => lm({
        'de': 'Hier können Sie sonstige Einstellungen des Editors anpassen.',
        'en': 'Here you can adjust miscellaneous settings of the editor.',
        'fr': 'Ici, vous pouvez ajuster les paramètres divers de l\'éditeur.'
    });

    static EditorStopRunningProgramOnWhenEditingSourcecodeName = () => lm({
        'de': 'Laufendes Programm beenden, wenn Quellcode bearbeitet wird',
        'en': 'Stop running program when editing source code',
        'fr': 'Arrêter l\'exécution du programme lors de la modification du code source'
    });

    static EditorStopRunningProgramOnWhenEditingSourcecodeDescription = () => lm({
        'de': 'Hier können Sie einstellen, ob ein laufendes Programm automatisch beendet werden soll, wenn Sie den Quellcode bearbeiten.',
        'en': 'Here you can set whether a running program should be automatically stopped when you edit the source code.',
        'fr': 'Ici, vous pouvez définir si un programme en cours d\'exécution doit être automatiquement arrêté lorsque vous modifiez le code source.'
    });

    static offer = () => lm({
        'de': 'Anbieten',
        'en': 'Offer',
        'fr': 'Proposer'
    });

    static dontOffer = () => lm({
        'de': 'Nicht anbieten',
        'en': 'Do not offer',
        'fr': 'Ne pas proposer'
    });

    static EditorQuickFixGenerateConstructorName = () => lm({
        'de': 'Automatische Erstellung von Konstruktoren',
        'en': 'Automatic generation of constructors',
        'fr': 'Génération automatique des constructeurs'
    });

    static EditorQuickFixGenerateConstructorDescription = () => lm({
        'de': 'Befindet sich der Cursor in einer Klasse, aber nicht in einer Methode, so erscheint in der kontextsensitiven Hilfe (<Strg> + <Leertaste>) ein Menüpunkt zur automatischen Erstellung eines Konstruktors.',
        'en': 'If the cursor is in a class but not in a method, a menu item for automatically creating a constructor appears in the context-sensitive help (<Ctrl> + <Space>).',
        'fr': 'Si le curseur se trouve dans une classe mais pas dans une méthode, un élément de menu pour créer automatiquement un constructeur apparaît dans l\'aide contextuelle (<Ctrl> + <Espace>).'
    })


    static EditorViewSettings = () => lm({
        'de': `Anzeigeeinstellungen des Editors`,
        'en': `Editor View Settings`,
        'fr': `Paramètres d'affichage de l'éditeur`
    });

    static EditorViewSettingsDescription = () => lm({
        'de': `Hier können Sie die Anzeigeeinstellungen des Editors anpassen.`,
        'en': `You can adjust the editor view settings here.`,
        'fr': `Vous pouvez ajuster les paramètres d'affichage de l'éditeur ici.`
    });

    static EditorFormatterSettings = () => lm({
        'de': `Code-Formatter-Einstellungen`,
        'en': `Editor Formatter Settings`,
        'fr': `Paramètres du formateur de code`
    });

    static EditorFormatterSettingsDescription = () => lm({
        'de': `Hier können Sie die Einstellungen für den Code-Formatter anpassen.`,
        'en': `Here you can adjust the settings for the code formatter.`,
        'fr': `Ici, vous pouvez ajuster les paramètres du formateur de code.`
    });

    static ForceSpacesAfterIfForWhileDoName = () => lm({
        'de': `Anzahl von Leerzeichen nach if, for, while und do erzwingen`,
        'en': `Force number of spaces after if, for, while and do`,
        'fr': `Forcer le nombre d'espaces après if, for, while et do`
    });

    static ForceSpacesAfterIfForWhileDoDescription = () => lm({
        'de': `Erzwinge eine bestimmte Anzahl von Leerzeichen nach if, for, while und do`,
        'en': `Force a specific number of spaces after if, for, while and do`,
        'fr': `Forcer un nombre spécifique d'espaces après if, for, while et do`
    });

    static one = () => lm({
        'de': `1`,
        'en': `1`,
        'fr': `1`
    });

    static zero = () => lm({
        'de': `0`,
        'en': `0`,
        'fr': `0`
    });

    static dontForce = () => lm({
        'de': `Nein, nicht erzwingen`,
        'en': `No, do not force`,
        'fr': `Non, ne pas forcer`
    });

    static TypingAssistanceDescription = () => lm({
        'de': 'Hier können Sie die Eingabeunterstützung des Editors anpassen.',
        'en': 'Here you can adjust the typing assistance of the editor.',
        'fr': 'Ici, vous pouvez ajuster l\'assistance à la saisie de l\'éditeur.'
    });

    static AutoClosingBracketsName = () => lm({
        'de': 'Automatisches Schließen von Klammern',
        'en': 'Auto Closing Brackets',
        'fr': 'Fermeture automatique des parenthèses'
    });

    static BracketPairLines = () => lm({
        'de': `Linien zwischen Klammerpaaren anzeigen`,
        'en': `Display lines between bracket pairs`,
        'fr': `Afficher les lignes entre les paires de parenthèses`
    });

    static StickyScroll = () => lm({
        'de': `Sticky Scroll`,
        'en': `Sticky Scroll`,
        'fr': `Défilement fixe`
    });

    static StickyScrollDescription = () => lm({
        'de': `Zeigt die aktuellen Blocküberschriften (z.B. Methoden- oder Klassennamen) immer oben im Editor an, auch wenn diese nicht mehr im sichtbaren Bereich sind.`,
        'en': `Always displays the current block headers (e.g., method or class names) at the top of the editor, even when they are no longer in the visible area.`,
        'fr': `Affiche toujours les en-têtes de bloc actuels (par exemple, les noms de méthodes ou de classes) en haut de l'éditeur, même lorsqu'ils ne sont plus dans la zone visible.`
    });

    static BracketPairLinesDescription = () => lm({
        'de': `Vertikale Linien zwischen passenden Klammerpaaren anzeigen, gegebenfalls um Unterstreichung des Scope-Beginns.`,
        'en': `Display vertical lines between matching bracket pairs, possibly with underlined scope-start.`,
        'fr': `Afficher des lignes verticales entre les paires de parenthèses correspondantes, éventuellement avec le début du scope souligné.`
    });

    static BracketPairLinesOff = () => lm({
        'de': `Keine Linien anzeigen`,
        'en': `Do not display lines`,
        'fr': `Ne pas afficher de lignes`
    });

    static BracketPairLinesVertical = () => lm({
        'de': `Vertikale Linien anzeigen (entspricht Scope)`,
        'en': `Display vertical lines (according to scope)`,
        'fr': `Afficher des lignes verticales (selon le scope)`
    });

    static BracketPairLinesVerticalAndUnderlined = () => lm({
        'de': `Vertikale Linien und Unterstreichung anzeigen`,
        'en': `Display vertical lines and underline`,
        'fr': `Afficher des lignes verticales et souligner`
    });

    static AutoSemicolonsName = () => lm({
        'de': `Automatisches Ergänzen von Strichpunkten`,
        'en': `Auto Semicolons`,
        'fr': `Point-virgules automatiques`
    });

    static AutoSemicolonsDescription = () => lm({
        'de': `Fehlende Strichpunkte am Ende der Zeile werden in den meisten Fällen automatisch ergänzt.`,
        'en': `Missing semicolons at the end of the line are automatically added in most cases.`,
        'fr': `Les points-virgules manquants à la fin de la ligne sont automatiquement ajoutés dans la plupart des cas.`
    });

    static On = () => lm({
        'de': `Ein`,
        'en': `On`,
        'fr': `Activé`
    });

    static Off = () => lm({
        'de': `Aus`,
        'en': `Off`,
        'fr': `Désactivé`
    });


    static AutoClosingQuotesName = () => lm({
        'de': 'Automatisches Schließen von Anführungszeichen',
        'en': 'Auto Closing Quotes',
        'fr': 'Fermeture automatique des guillemets'
    });

    static AutoClosingBracketsDescription = () => lm({
        'de': 'Bei Eingabe von öffnenden Klammern wird automatisch die schließende Klammer hinzugefügt.',
        'en': 'Automatically add closing brackets when typing opening brackets.',
        'fr': 'Ajoute automatiquement les parenthèses fermantes lors de la saisie des parenthèses ouvrantes.'
    });

    static AutoClosingQuotesDescription = () => lm({
        'de': 'Bei Eingabe eines Anführungszeichens wird automatisch ein zweites hinter dem Cursor hinzugefügt.',
        'en': 'Automatically add a second quote behind the cursor when typing a quote.',
        'fr': 'Ajoute automatiquement un deuxième guillemet derrière le curseur lors de la saisie d\'un guillemet.'
    });

    static AutoClosingBracketsAlways = () => lm({
        'de': 'Immer',
        'en': 'Always',
        'fr': 'Toujours'
    });

    static AutoClosingBracketsNever = () => lm({
        'de': 'Nie',
        'en': 'Never',
        'fr': 'Jamais'
    });

    static AutoClosingBracketsBeforeWhitespace = () => lm({
        'de': 'Nur vor Leerzeichen',
        'en': 'Only before whitespace',
        'fr': 'Seulement avant les espaces'
    });

    static ClassDiagramSettingsName = () => lm({
        'de': 'Klassendiagramm',
        'en': 'Class Diagram',
        'fr': 'Diagramme de classes'
    });

    static ClassDiagramSettingsDescription = () => lm({
        'de': 'Hier können Sie die Einstellungen für das Klassendiagramm anpassen.',
        'en': 'Here you can adjust the settings for the class diagram.',
        'fr': 'Ici, vous pouvez ajuster les paramètres du diagramme de classes.'
    });

    static ClassDiagramTypeConventionName = () => lm({
        'de': 'Darstellungsweise von Datentypen',
        'en': 'Type Representation',
        'fr': 'Représentation des types'
    });

    static ClassDiagramBackground = () => lm({
        'de': 'Hintergrund beim Exportieren als png-Datei',
        'en': 'Background when exporting as png file',
        'fr': 'Arrière-plan lors de l\'exportation en fichier png'
    });

    static classDiagramOmitVoidReturnType = () => lm({
        'de': 'Rückgabetyp "void" im Klassendiagramm weglassen',
        'en': 'Omit "void" return type in class diagram',
        'fr': 'Omettre le type de retour "void" dans le diagramme de classes'
    });

    static ClassDiagramOmitVoidReturnTypeDescription = () => lm({
        'de': `Legt fest, ob im Klassendiagramm bei Methoden der Rückgabetyp "void" weggelassen werden soll.`,
        'en': `Determines whether the return type "void" should be omitted in the class diagram for methods.`,
        'fr': `Détermine si le type de retour "void" doit être omis dans le diagramme de classes pour les méthodes.`
    });

    static show = () => lm({
        'de': `anzeigen`,
        'en': `show`,
        'fr': `afficher`
    });

    static omit = () => lm({
        'de': `weglassen`,
        'en': `omit`,
        'fr': `omettre`
    });

    static ClassDiagramBackgroundDescription = () => lm({
        'de': `Legt fest, ob der Hintergrund des Klassendiagramms beim Exportieren als png-Datei transparent oder weiß sein soll.`,
        'en': `Determines whether the background of the class diagram should be transparent or white when exporting as a png file.`,
        'fr': `Détermine si l'arrière-plan du diagramme de classes doit`
    });


    static ClassDiagramTypeConventionDescription = () => lm({
        'de': 'Wenn Datentypen im Klassendiagramm angezeigt werden, kann dies entweder in der Art von Java (z.B. String name) erfolgen oder in der Art von Pascal (name: String). Die dritte Möglichkeit richtet sich nach der Programmiersprache: Java-Stil für Java, Pascal-Stil für Python (wie bei Typangaben in Python).',
        'en': 'If data types are displayed in the class diagram, they can be shown in either Java style (e.g., String name) or Pascal style (name: String). The third option depends on the programming language: Java style for Java, Pascal style for Python (like type hints in Python).',
        'fr': 'Si les types de données sont affichés dans le diagramme de classes, ils peuvent être présentés dans le style Java (par exemple, String name) ou dans le style Pascal (name: String). La troisième option dépend du langage de programmation : style Java pour Java, style Pascal pour Python (comme les annotations de type en Python).'
    });

    static ClassDiagramTypeConventionLanguageDependent = () => lm({
        'de': 'Java style für Java, Pascal style für Python',
        'en': 'Java style for Java, Pascal style for Python',
        'fr': 'Style Java pour Java, style Pascal pour Python'
    });

    static ClassDiagramTypeConventionJava = () => lm({
        'de': 'Java-Stil (z.B. String name)',
        'en': 'Java Style (e.g., String name)',
        'fr': 'Style Java (par exemple, String name)'
    });

    static ClassDiagramTypeConventionPascal = () => lm({
        'de': 'Pascal-Stil (name: String)',
        'en': 'Pascal Style (name: String)',
        'fr': 'Style Pascal (name: String)'
    });

    static ClassDiagramBackgroundTransparent = () => lm({
        'de': `durchsichtig`,
        'en': `transparent`,
        'fr': `transparent`
    });

    static ClassDiagramBackgroundWhite = () => lm({
        'de': `weiß`,
        'en': `white`,
        'fr': `blanc`
    });

    static CompilerSettingsName = () => lm({
        'de': `Compiler`,
        'en': `Compiler`,
        'fr': `Compilateur`
    });

    static CompilerSettingsDescription = () => lm({
        'de': `Hier können Sie die Einstellungen des Compilers vornehmen.`,
        'en': `Here you can adjust the compiler settings.`,
        'fr': `Ici, vous pouvez ajuster les paramètres du compilateur.`
    });

    static ExplorerSettingsName = () => lm({
        'de': `Explorer`,
        'en': `Explorer`,
        'fr': `Explorateur`
    });

    static ExplorerSettingsDescription = () => lm({
        'de': `Einstellungen für den Datei- und Workspaceexplorer (im Hauptfenster links).`,
        'en': `Settings for file- and workspace explorer (in the main window on the left).`
    });

    static CompilerShadowedSymbolErrorLevelName = () => lm({
        'de': `Errorlevel bei verdeckten Symbolen`,
        'en': `Error level for shadowed symbols`
    });

    static CompilerShadowedSymbolErrorLevelDescription = () => lm({
        'de': `Welches Errorlevel soll der Fehler haben, wenn eine Variable in einem inneren Scope eine andere gleichnamige Variable in einem äußeren Scope verdeckt?`,
        'en': `What error level should the error have if a variable in an inner scope shadows another variable with the same name in an outer scope?`
    });

    static CompilerOptimizeName = () => lm({
        'de': `Optimierung`,
        'en': `Optimize`
    });

    static CompilerOptimizeDescription = () => lm({
        'de': `Einstellungen zur Geschwindigkeit, mit der Java-Programme ausgeführt werden.`,
        'en': `Settings which affect the speed of Java programs.`
    });

    static CompilerFuseStepsName = () => lm({
        'de': `Programmschritte zusammenfassen`,
        'en': `Fuse program steps`
    });

    static CompilerFuseStepsDescription = () => lm({
        'de': `Bei maximaler Geschwindigkeit werden häufig ausgeführte Programmteile (z. B. Schleifen und kurze Methoden) jeweils als Ganzes
            statt Schritt für Schritt ausgeführt. Schleifen mit Berechnungen laufen dadurch etwa 5- bis 40-mal so schnell.
            <br>Drückt man bei maximaler Geschwindigkeit auf "Pause", so hält das Programm dann nur am Beginn eines Schleifendurchlaufs
            oder nach einem Methodenaufruf an. Einzelschritte, Haltepunkte und niedrigere Geschwindigkeiten funktionieren wie gewohnt.
            <br>Schalten Sie diese Option aus, wenn Sie vermuten, dass sich ein Programm ihretwegen falsch verhält.
            Änderungen wirken ab dem nächsten Programmstart.`,
        'en': `At maximum speed, parts of the program which are executed often (e.g. loops and short methods) are executed as a whole
            instead of step by step. This makes loops with calculations about 5 to 40 times as fast.
            <br>If you press "pause" while a program runs at maximum speed, it only halts at the beginning of a loop iteration or after
            a method call. Single steps, breakpoints and lower speeds work as usual.
            <br>Turn this option off if you suspect that it makes a program behave incorrectly.
            Changes take effect when a program is started the next time.`
    });

    static CompilerFuseStepsOnlyWithSingleThreadName = () => lm({
        'de': `Programmschritte nur zusammenfassen, solange genau ein Thread rechnet`,
        'en': `Fuse program steps only while exactly one thread is computing`
    });

    static CompilerFuseStepsOnlyWithSingleThreadDescription = () => lm({
        'de': `Diese Einstellung sorgt dafür, dass man Race-Conditions beobachten kann: Wenn mehrere Threads ohne Synchronisierung
            auf dieselbe Variable zugreifen, z. B. mit <code>int h = counter; h = h + 1; counter = h;</code>, dann gehen Änderungen verloren,
            sobald ein Thread zwischen diesen Anweisungen unterbrochen wird. Bei zusammengefassten Schritten wird ein Thread aber nur
            am Beginn eines Schleifendurchlaufs oder nach einem Methodenaufruf unterbrochen. Solche Fehler treten dann fast nie auf,
            obwohl das Programm fehlerhaft ist.
            <ul>
            <li><b>ja:</b> Solange mehrere Threads gleichzeitig rechnen, werden sie Schritt für Schritt ausgeführt. Race-Conditions sind
            sichtbar, solche Programme laufen aber langsamer. Threads, die gerade warten (z. B. mit sleep, wait, join, auf eine Sperre
            oder auf eine Eingabe), zählen nicht mit.</li>
            <li><b>nein:</b> Auch Programme mit mehreren rechnenden Threads laufen mit höchster Geschwindigkeit, Race-Conditions sind
            aber kaum zu beobachten.</li>
            </ul>`,
        'en': `This setting makes it possible to observe race conditions: if several threads access the same variable without
            synchronization, e.g. by <code>int h = counter; h = h + 1; counter = h;</code>, then changes get lost as soon as a thread is
            interrupted between these statements. But if steps are fused, threads are only interrupted at the beginning of a loop
            iteration or after a method call. Then such errors hardly ever occur although the program is incorrect.
            <ul>
            <li><b>yes:</b> As long as several threads are computing at the same time, they are executed step by step. Race conditions
            can be seen, but such programs are slower. Threads which are waiting (e.g. because of sleep, wait, join, for a lock or for
            input) don't count.</li>
            <li><b>no:</b> Programs with several computing threads run at maximum speed, too, but race conditions can hardly be
            observed.</li>
            </ul>`
    });

    static ExplorerFileOrderName = () => lm({
        'de': `Sortierung des Dateibaums`,
        'en': `Order of file treeview`
    });

    static ExplorerFileOrderDescription = () => lm({
        'de': `Hier können Sie einstellen, ob der Dateibaum grundsätzlich alphabetisch sortiert werden soll oder der Nutzer durch drag and drop eine davon abweichende Sortierung festlegen kann.`,
        'en': `You can set here whether the file tree should be sorted alphabetically by default or whether the user can define a different sorting by drag and drop.`
    });

    static ExplorerWorkspaceOrderName = () => lm({
        'de': `Sortierung des Workspacebaums`,
        'en': `Order of workspace treeview`
    });

    static ExplorerWorkspaceOrderDescription = () => lm({
        'de': `Hier können Sie einstellen, ob der Workspacebaum grundsätzlich alphabetisch sortiert werden soll oder der Nutzer durch drag and drop eine davon abweichende Sortierung festlegen kann.`,
        'en': `You can set here whether the workspace tree should be sorted alphabetically by default or whether the user can define a different sorting by drag and drop.`
    });

    static ExplorerOrderComparator = () => lm({
        'de': `Immer alphabetisch`,
        'en': `Always alphabetical`,
        'fr': `Toujours alphabétique`
    });

    static ExplorerOrderUserDefined = () => lm({
        'de': `Nutzerdefinierte Sortierung`,
        'en': `User-defined order`,
        'fr': `Ordre défini par l'utilisateur`
    });

    static ErrorLevelIgnore = () => lm({
        'de': `Ignorieren`,
        'en': `Ignore`,
        'fr': `Ignorer`
    });

    static ErrorLevelWarning = () => lm({
        'de': `Warnung`,
        'en': `Warning`,
        'fr': `Avertissement`
    });

    static ErrorLevelError = () => lm({
        'de': `Fehler`,
        'en': `Error`,
        'fr': `Erreur`
    });

    static ErrorLevelInfo = () => lm({
        'de': `Info`,
        'en': `Info`,
        'fr': `Info`
    });
    static ContextSensitiveHelpName = () => lm({
        'de': `Kontextsensitive Hilfe`,
        'en': `Context-sensitive help`
    });

    static ContextSensitiveHelpDescription = () => lm({
        'de': `Hier können Sie einstellen, ob in bestimmten Bereichen der Anwendung kontextsensitive Hilfetexte angezeigt werden sollen.`,
        'en': `Here you can set whether context-sensitive help texts should be displayed in certain areas of the application.`, 
        'fr': `Ici, vous pouvez définir si des textes d'aide contextuels doivent être affichés dans certaines zones de l'application.`
    });

    static ContextSensitiveHelpParameterHintsName = () => lm({
        'de': `Parameterhinweise`,
        'en': `Parameter hints`,
        'fr': `Indications de paramètres`
    });

    static ContextSensitiveHelpParameterHintsDescription = () => lm({
        'de': `Hier können Sie einstellen, ob dann, wenn sich der Cursor in einem Methodenaufruf befindet, Hinweise zu den Parametern dieser Methode angezeigt werden sollen. <br>`,
        'en': `Here you can set whether hints about the parameters of a method should be displayed whenever the cursor is inside a method call.`,
        'fr': `Ici, vous pouvez définir si des indications sur les paramètres d'une méthode doivent être affichées lorsque le curseur est à l'intérieur d'un appel de méthode.`
    });
    static ClassDiagramDrawCompositionDiamond = () => lm({
        'de': `Kompositionsbeziehungen mit Raute darstellen`,
        'en': `Draw composition relationships with diamond`,
        'fr': `Dessiner les relations de composition avec un losange`
    });

    static ClassDiagramDrawCompositionDiamondDescription = () => lm({
        'de': `Hier können Sie einstellen, ob Kompositionsbeziehungen mit einer Raute dargestellt werden sollen oder nur als einfache Linien.`,
        'en': `Here you can set whether composition relationships should be displayed with a diamond or as simple lines.`,
        'fr': `Ici, vous pouvez définir si les relations de composition doivent être affichées avec un losange ou sous forme de lignes simples.`
    });
    static CompositionDiamondYes = () => lm({
        'de': `Ja, als Raute darstellen`,
        'en': `Yes, display with diamond`,
        'fr': `Oui, afficher avec un losange`
    });
    static CompositionDiamondNo = () => lm({
        'de': `Nein, nur einfache Linien`,
        'en': `No, display as simple lines`,
        'fr': `Non, afficher sous forme de lignes simples`
    });

    static OutputSettingsName = () => lm({
        'de': `Ausgabe`,
        'en': `Output`,
        'fr': `Sortie`
    });

    static OutputSettingsDescription = () => lm({
        'de': `Hier können Sie die Einstellungen für die Ausgabe (rechter Teil der Online-IDE) anpassen.`,
        'en': `Here you can adjust the settings for the output (right part of the online IDE).`,
        'fr': `Ici, vous pouvez ajuster les paramètres de la sortie (partie droite de l'IDE en ligne).`
    });

    static clearOutputAfterWorkspaceChangeName = () => lm({
        'de': `Ausgabe nach Wechsel des Workspaces löschen`,
        'en': `Clear output after changing workspace`,
        'fr': `Effacer la sortie après le changement de workspace`
    });

    static clearOutputAfterWorkspaceChangeDescription = () => lm({
        'de': `Hier können Sie einstellen, ob die Ausgabe (rechter Teil der Online-IDE) automatisch gelöscht werden soll, wenn Sie den Workspace wechseln.`,
        'en': `Here you can set whether the output (right part of the online IDE) should be automatically cleared when you change the workspace.`,
        'fr': `Ici, vous pouvez définir si la sortie (partie droite de l'IDE en ligne) doit être automatiquement effacée lorsque vous changez de workspace.`
    });

    static yes = () => lm({
        'de': `Ja`,
        'en': `Yes`,
        'fr': `Oui`
    });

    static no = () => lm({
        'de': `Nein`,
        'en': `No`,
        'fr': `Non`
    });

    static AssemblyEnabledName = () => lm({
        'de': `Maschinensprache zur Sprachauswahl hinzufügen`,
        'en': `Add machine language to language selection`,
        'fr': `Ajouter le langage machine à la sélection de langue`
    });

    static AssemblyEnabledDescription = () => lm({
        'de': `Hier können Sie einstellen, ob die Sprache "Maschinensprache" in der Sprachauswahl hinzugefügt werden soll.`,
        'en': `Here you can set whether the language "Machine Language" should be added to the language selection.`,
        'fr': `Ici, vous pouvez définir si le langage "Langage Machine" doit être ajouté à la sélection de langue.`
    });

    static AssemblyName = () => lm({
        'de': `Maschinensprache`,
        'en': `Machine Language`,
        'fr': `Langage Machine`
    });

    static JavaName = () => lm({
        'de': `Java`,
        'en': `Java`,
        'fr': `Java`
    });

    static AssemblyDescription = () => lm({
        'de': `Einstellungen zur Programmiersprache Maschinensprache.`,
        'en': `Settings for machine language.`,
        'fr': `Paramètres pour le langage de programmation Langage Machine.`
    });

    static AssemblyAutoIndentationName = () => lm({
        'de': `Automatisch einrücken bei Assemblercode`,
        'en': `Auto-indent for assembly code`,
        'fr': `Indentation automatique pour le code d'assemblage`
    });

    static AssemblyAutoIndentationDescription = () => lm({
        'de': `Rückt Maschinensprachcode beim Zeilenwechsel und bei Tab am Zeilenanfang automatisch ein.`,
        'en': `Automatically indents machine language code after a line break and when Tab is pressed at the beginning of a line.`,
        'fr': `Indente automatiquement le code en langage machine après un saut de ligne et lorsque la touche Tab est pressée en début de ligne.`
    });

    static AssemblyMaximumAutoIndentationName = () => lm({
        'de': `Maximale automatische Einrückung bei Assemblercode`,
        'en': `Maximum automatic indentation for assembly code`,
        'fr': `Indentation automatique maximale pour le code d'assemblage`
    });

    static AssemblyMaximumAutoIndentationDescription = () => lm({
        'de': `Begrenzt die automatische Einrückung auf die angegebene Spalte. „Keine“ verwendet die ungekürzte Einrückung.`,
        'en': `Limits automatic indentation to the specified column. “None” uses the uncapped indentation.`,
        'fr': `Limite l’indentation automatique à la colonne indiquée. « Aucune » utilise l’indentation sans limite.`
    });

    static PythonEnabledName = () => lm({
        'de': `Python zur Sprachauswahl hinzufügen`,
        'en': `Add Python to language selection`,
        'fr': `Ajouter Python à la sélection de langue`
    });

    static PythonEnabledDescription = () => lm({
        'de': `Hier können Sie einstellen, ob die Sprache "Python" in der Sprachauswahl hinzugefügt werden soll.`,
        'en': `Here you can set whether the language "Python" should be added to the language selection.`,
        'fr': `Ici, vous pouvez définir si le langage "Python" doit être ajouté à la sélection de langue.`
    });

    static PythonName = () => lm({
        'de': `Python`,
        'en': `Python`,
        'fr': `Python`
    });

    static PythonDescription = () => lm({
        'de': `Einstellungen zur Programmiersprache Python.`,
        'en': `Settings for the programming language Python.`,
        'fr': `Paramètres pour le langage de programmation Python.`
    });

    static EosEnabledName = () => lm({
        'de': `EOS zur Sprachauswahl hinzufügen`,
        'en': `Add EOS to language selection`,
        'fr': `Ajouter EOS à la sélection de langue`
    });

    static EosEnabledDescription = () => lm({
        'de': `Hier können Sie einstellen, ob die Sprache "EOS" in der Sprachauswahl hinzugefügt werden soll.`,
        'en': `Here you can set whether the language "EOS" should be added to the language selection.`,
        'fr': `Ici, vous pouvez définir si le langage "EOS" doit être ajouté à la sélection de langue.`
    });

    static EosName = () => lm({
        'de': `EOS`,
        'en': `EOS`,
        'fr': `EOS`
    });

    static EosDescription = () => lm({
        'de': `Einstellungen zur Programmiersprache EOS (Einfache Objektorientierte Sprache).`,
        'en': `Settings for the programming language EOS.`,
        'fr': `Paramètres pour le langage de programmation EOS.`
    });

    static EosAttributeAssignmentName = () => lm({
        'de': `Wertzuweisungen an Attribute`,
        'en': `Assignments to attributes`,
        'fr': `Affectations aux attributs`
    });

    static EosAttributeAssignmentDescription = () => lm({
        'de': `Legt fest, ob Attributwerte direkt zugewiesen werden dürfen (kreis1.radius := 20) oder nur mit Methoden geändert werden können (kreis1.radiusSetzen(20)).`,
        'en': `Determines whether attributes may be changed by assignments (kreis1.radius := 20) or only by methods (kreis1.radiusSetzen(20)).`,
        'fr': `Détermine si les attributs peuvent être modifiés par affectation (kreis1.radius := 20) ou seulement par des méthodes (kreis1.radiusSetzen(20)).`
    });

    static EosAttributeAssignmentAllow = () => lm({
        'de': `erlaubt`,
        'en': `allowed`,
        'fr': `autorisées`
    });

    static EosAttributeAssignmentForbid = () => lm({
        'de': `verboten`,
        'en': `forbidden`,
        'fr': `interdites`
    });

    static EosAttributeTypeName = () => lm({
        'de': `Datentypen von Attributwerten`,
        'en': `Data types of attribute values`,
        'fr': `Types de données des valeurs d'attributs`
    });

    static EosAttributeTypeDescription = () => lm({
        'de': `Legt fest, welchen Datentyp die Attribute haben, die Lage und Größe einer Figur beschreiben: <code>links</code>, <code>rechts</code>,
            <code>oben</code>, <code>unten</code>, <code>breite</code>, <code>höhe</code>, <code>seitenlänge</code>, <code>radius</code>,
            <code>radiusX</code>, <code>radiusY</code>, <code>mitteX</code>, <code>mitteY</code> sowie <code>x1</code>, <code>y1</code>,
            <code>x2</code> und <code>y2</code> einer Linie.
            <br>Im ursprünglichen EOS haben sie den Datentyp Integer. Sobald eine Figur gedreht oder gestreckt wird, sind ihre Maße und
            Koordinaten aber meist keine ganzen Zahlen mehr: Ein Quadrat mit Seitenlänge 5 hat nach <code>strecken(0.5)</code> die Seitenlänge 2.5.
            <ul>
                <li><b>Integer</b>: Die Attribute liefern gerundete Werte (im Beispiel 2) und nehmen nur ganze Zahlen an. Programme, die für das
                    ursprüngliche EOS geschrieben wurden, laufen unverändert.</li>
                <li><b>Real</b>: Die Attribute liefern Kommazahlen (im Beispiel 2.5) und nehmen sie auch an. Um einen Wert in einer Variablen vom
                    Typ Integer zu speichern, muss man ihn runden, z. B. <code>n := round(kreis1.radius)</code>. Ältere Programme müssen
                    deshalb eventuell angepasst werden.</li>
            </ul>
            Gezeichnet wird in beiden Fällen gleich, denn intern rechnet EOS immer mit den genauen Werten.`,
        'en': `Determines the data type of the attributes which describe position and size of a figure: <code>links</code>, <code>rechts</code>,
            <code>oben</code>, <code>unten</code>, <code>breite</code>, <code>höhe</code>, <code>seitenlänge</code>, <code>radius</code>,
            <code>radiusX</code>, <code>radiusY</code>, <code>mitteX</code>, <code>mitteY</code> and <code>x1</code>, <code>y1</code>,
            <code>x2</code>, <code>y2</code> of a line.
            <br>In the original EOS their data type is Integer. But as soon as a figure is turned or stretched, its lengths and coordinates
            usually aren't whole numbers any more: a square with side length 5 has side length 2.5 after <code>strecken(0.5)</code>.
            <ul>
                <li><b>Integer</b>: The attributes return rounded values (2 in the example) and only accept whole numbers. Programs written for
                    the original EOS run unchanged.</li>
                <li><b>Real</b>: The attributes return decimal numbers (2.5 in the example) and accept them, too. To store a value in a variable
                    of type Integer you have to round it, e.g. <code>n := round(kreis1.radius)</code>. So older programs may have to be
                    adapted.</li>
            </ul>
            Figures are drawn the same way in both cases, because internally EOS always calculates with the exact values.`,
        'fr': `Détermine le type de données des attributs qui décrivent la position et la taille d'une figure : <code>links</code>, <code>rechts</code>,
            <code>oben</code>, <code>unten</code>, <code>breite</code>, <code>höhe</code>, <code>seitenlänge</code>, <code>radius</code>,
            <code>radiusX</code>, <code>radiusY</code>, <code>mitteX</code>, <code>mitteY</code> ainsi que <code>x1</code>, <code>y1</code>,
            <code>x2</code> et <code>y2</code> d'une ligne.
            <br>Dans la version originale d'EOS, leur type est Integer. Mais dès qu'une figure est tournée ou étirée, ses dimensions et ses
            coordonnées ne sont en général plus des nombres entiers : un carré de côté 5 a un côté de 2.5 après <code>strecken(0.5)</code>.
            <ul>
                <li><b>Integer</b> : les attributs fournissent des valeurs arrondies (2 dans l'exemple) et n'acceptent que des nombres entiers. Les
                    programmes écrits pour la version originale d'EOS fonctionnent sans modification.</li>
                <li><b>Real</b> : les attributs fournissent des nombres décimaux (2.5 dans l'exemple) et les acceptent aussi. Pour enregistrer une
                    valeur dans une variable de type Integer, il faut l'arrondir, p. ex. <code>n := round(kreis1.radius)</code>. Il peut donc être
                    nécessaire d'adapter des programmes plus anciens.</li>
            </ul>
            Le dessin est identique dans les deux cas, car EOS calcule toujours en interne avec les valeurs exactes.`
    });

    static ProgrammingLanguagesSettingsName = () => lm({
        'de': `Programmiersprachen`,
        'en': `Programming Languages`,
        'fr': `Langages de programmation`
    });

    static ProgrammingLanguagesSettingsDescription = () => lm({
        'de': `Hier können Sie Einstellungen vornehmen, die sich auf die unterstützten Programmiersprachen beziehen.`,
        'en': `Here you can adjust settings related to the supported programming languages.`,
        'fr': `Ici, vous pouvez ajuster les paramètres liés aux langages de programmation pris en charge.`
    });

    static AssemblyDefaultArchitectureName = () => lm({
        'de': `Standard-Speicherarchitektur für Assembler`,
        'en': `Default memory architecture for assembly language`,
        'fr': `Architecture mémoire par défaut pour le langage assembleur`
    });

    static AssemblyDefaultArchitectureDescription = () => lm({
        'de': `Hier können Sie einstellen, wie viel Bit die Speicherzellen standardmäßig haben sollen und ob ihr Wert vorzeichenbehaftet oder vorzeichenlos interpretiert werden soll.`,
        'en': `Here you can set how many bits the memory cells should have by default and whether their value should be interpreted as signed or unsigned.`,
        'fr': `Ici, vous pouvez définir combien de bits les cellules de mémoire doivent avoir par défaut et si leur valeur doit être interprétée comme signée ou non signée.`
    });

    static PruefungenSettingsName = () => lm({
        'de': 'Prüfungen ein/ausschalten',
        'en': 'Enable/disable Exams',
        'fr': 'Activer/désactiver les examens'
    });

    static PruefungenSettingsDescription = () => lm({
        'de': 'Hier können Sie die Funktionalität "Prüfungen" ein- oder ausschalten.',
        'en': 'Here you can enable or disable the functionality "Exams".',
        'fr': 'Ici, vous pouvez activer ou désactiver la fonctionnalité "Examens".'
    });

    static PruefungenSettingsDetailName = () => lm({
        'de': 'Prüfungen - Detaileinstellungen',
        'en': 'Exams - Detailed Settings',
        'fr': 'Examens - Paramètres détaillés'
    });

    static PruefungenSettingsDetailDescription = () => lm({
        'de': 'Hier können Sie die Detaileinstellungen für die Funktionalität "Prüfungen" vornehmen.',
        'en': 'Here you can adjust the detailed settings for the functionality "Exams".',
        'fr': 'Ici, vous pouvez ajuster les paramètres détaillés de la fonctionnalité "Examens".'
    });

    static EnablePruefungFunctionalityName = () => lm({
        'de': 'Funktionalität "Prüfungen" aktivieren/deaktivieren',
        'en': 'Functionality "Exams" enable/disable',
        'fr': 'Fonctionnalité "Examens" activer/désactiver'
    });

    static EnablePruefungFunctionalityDescription = () => lm({
        'de': 'Hier können Sie einstellen, ob die Funktionalität "Prüfungen" in der Online-IDE aktiviert oder deaktiviert werden soll.',
        'en': 'Here you can set whether the functionality "Exams" should be enabled or disabled in the online IDE.',
        'fr': 'Ici, vous pouvez définir si la fonctionnalité "Examens" doit être activée ou désactivée dans l\'IDE en ligne.'
    });

    static enabled = () => lm({
        'de': 'aktiviert',
        'en': 'enabled',
        'fr': 'activé'
    });

    static disabled = () => lm({
        'de': 'deaktiviert',
        'en': 'disabled',
        'fr': 'désactivé'
    });

    static EqualityOperatorForStringsComparesName = () => lm({
        'de': 'Verhalten des Vergleichsoperators für Strings',
        'en': 'Behavior of the equality operator for strings',
        'fr': 'Comportement de l\'opérateur d\'égalité pour les chaînes'
    });
    
    static EqualityOperatorForStringsComparesDescription = () => lm({
        'de': 'Legt fest, ob der Gleichheitsoperator Strings anhand ihrer Werte oder ihrer Referenzen vergleichen soll.',
        'en': 'Determines whether the equality operator should compare strings based on their values or their references.',
        'fr': 'Détermine si l\'opérateur d\'égalité doit comparer les chaînes en fonction de leurs valeurs ou de leurs références.' 
    });

    static EqualityOperatorForStringsComparesValues = () => lm({
        'de': 'Vergleich der Werte',
        'en': 'compare values',
        'fr': 'comparer les valeurs'
    });

    static EqualityOperatorForStringsComparesReferences = () => lm({
        'de': 'Vergleich der Referenzen',
        'en': 'compare references',
        'fr': 'comparer les références'
    });

    static ShowClassDiagramName = () => lm({
        'de': 'Klassendiagramm während Prüfungen anzeigen',
        'en': 'Show class diagram in exams',
        'fr': 'Afficher le diagramme de classes dans les examens'
    });

    static ShowClassDiagramDescription = () => lm({
        'de': 'Legt fest, ob das Klassendiagramm während Prüfungen angezeigt werden soll.',
        'en': 'Determines whether the class diagram should be displayed during exams.',
        'fr': 'Détermine si le diagramme de classes doit être affiché pendant les examens.'
    });

}