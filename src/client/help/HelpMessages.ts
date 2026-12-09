import { lm } from "../../tools/language/LanguageManager";

export class HelpMessages {
    static noAdditionalLibrary = () => lm({
        "de": "Keine zusätzliche Bibliothek",
        "en": "No additional library",
        "fr": "Aucune bibliothèque supplémentaire"
    })

    static apiDocNone = () => lm({
        "de": "Keine",
        "en": "None",
        "fr": "Aucun"
    })

    static apiDocClasses= () => lm({
        "de": "Klassen",
        "en": "Classes",
        "fr": "Classes"
    })

    static apiDocInterfaces = () => lm({
        "de": "Interfaces",
        "en": "Interfaces",
        "fr": "Interfaces"
    })

    static apiDocEnums = () => lm({
        "de": "Enums",
        "en": "enums",
        "fr": "Énumérations"
    })

    static apiDocConstructors = () => lm({
        'de': 'Konstruktoren',
        'en': 'Constructors',
        'fr': 'Constructeurs'
    });

    static apiDocMethods = () => lm({
        'de': 'Methoden',
        'en': 'Methods',
        'fr': 'Méthodes'
    });
    
    static apiDocFields = () => lm({
        'de': 'Attribute',
        'en': 'Fields',
        'fr': 'Champs'
    });
    
    static apiDocInheritedFrom = () => lm({
        'de': 'geerbt von',
        'en': 'inherited from',
        'fr': 'hérité de'
    });
    
    static apiDocDownloadForAIPrompt = () => lm({
        'de': 'Download (für AI-Prompt)',
        'en': 'Download (for AI-prompt)',
        'fr': 'Télécharger (pour AI-prompt)'
    });

    static apiDocSubtitle = () => lm({
        'de': 'Klassen, Interfaces, Enums und ihre Java-Schnittstellen durchsuchen.',
        'en': 'Browse classes, interfaces, enums and their Java interfaces.',
        'fr': 'Parcourez les classes, interfaces, énumérations et leurs interfaces Java.'
    });

    static apiDocLibrary = () => lm({
        'de': 'Zusätzliche Bibliothek',
        'en': 'Additional library',
        'fr': 'Bibliothèque supplémentaire'
    });

    static apiDocSearch = () => lm({
        'de': 'Typ suchen',
        'en': 'Search type',
        'fr': 'Rechercher un type'
    });

    static apiDocSearchPlaceholder = () => lm({
        'de': 'z. B. String oder Sprite',
        'en': 'e.g. String or Sprite',
        'fr': 'p. ex. String ou Sprite'
    });

    static apiDocNoMatches = () => lm({
        'de': 'Keine passenden Typen gefunden.',
        'en': 'No matching types found.',
        'fr': 'Aucun type correspondant.'
    });

    static apiDocChooseType = () => lm({
        'de': 'Typ auswählen',
        'en': 'Select a type',
        'fr': 'Sélectionnez un type'
    });

    static apiDocChooseTypeHint = () => lm({
        'de': 'Wähle links einen Typ, um Konstruktoren, Methoden und Attribute anzuzeigen.',
        'en': 'Select a type on the left to view constructors, methods and fields.',
        'fr': 'Sélectionnez un type à gauche pour afficher les constructeurs, méthodes et champs.'
    });
    

    static apiDocMainHeading = () => lm({
        "de": "Online-IDE: Dokumentation der Java-API",
        "en": "Online-IDE: Java-API documentation",
        "fr": "Online-IDE : Documentation de l’API Java"
    })

    static spriteLibraryHeading = () => lm({
        'de': 'Spritelibrary-Einträge',
        'en': 'Spritelibrary entries',
        'fr': 'Entrées de la bibliothèque de sprites'
    });

    static spriteLibrarySubtitle = () => lm({
        'de': 'Sprite-Sammlungen entdecken und direkt im Java- oder Python-Programm verwenden.',
        'en': 'Explore sprite collections and use them directly in Java or Python programs.',
        'fr': 'Explorez les collections de sprites et utilisez-les dans vos programmes Java ou Python.'
    });

    static spriteLibraryLibraries = () => lm({
        'de': 'Bibliotheken',
        'en': 'Libraries',
        'fr': 'Bibliothèques'
    });

    static spriteLibrarySprites = () => lm({
        'de': 'Sprites',
        'en': 'Sprites',
        'fr': 'Sprites'
    });

    static spriteLibrarySpriteCount = (count: number) => count === 1
        ? lm({ 'de': '1 Sprite', 'en': '1 sprite', 'fr': '1 sprite' })
        : `${count} ${lm({ 'de': 'Sprites', 'en': 'sprites', 'fr': 'sprites' })}`;

    static spriteLibraryDetails = () => lm({
        'de': 'Sprite-Details',
        'en': 'Sprite details',
        'fr': 'Détails du sprite'
    });

    static spriteLibraryLibraryDetails = () => lm({
        'de': 'Bibliothek',
        'en': 'Library',
        'fr': 'Bibliothèque'
    });

    static spriteLibrarySelectTitle = () => lm({
        'de': 'Sprite auswählen',
        'en': 'Select a sprite',
        'fr': 'Sélectionnez un sprite'
    });

    static spriteLibrarySelectHint = () => lm({
        'de': 'Klicke auf einen Sprite, um Vorschau, Größe und Codebeispiele zu sehen.',
        'en': 'Click a sprite to see its preview, dimensions and code examples.',
        'fr': 'Cliquez sur un sprite pour afficher son aperçu, ses dimensions et des exemples de code.'
    });

    static spriteLibraryTileSize = () => lm({
        'de': 'Kachelgröße',
        'en': 'Tile size',
        'fr': 'Taille des vignettes'
    });

    static spriteLibraryIndex = () => lm({
        'de': 'Index',
        'en': 'Index',
        'fr': 'Index'
    });

    static spriteLibrarySize = () => lm({
        'de': 'Größe',
        'en': 'Size',
        'fr': 'Taille'
    });

    static spriteLibraryJava = () => lm({
        'de': 'Java',
        'en': 'Java',
        'fr': 'Java'
    });

    static spriteLibraryPython = () => lm({
        'de': 'Python',
        'en': 'Python',
        'fr': 'Python'
    });

    static spriteLibraryCopy = () => lm({
        'de': 'Kopieren',
        'en': 'Copy',
        'fr': 'Copier'
    });

    static spriteLibraryCopied = () => lm({
        'de': 'Kopiert',
        'en': 'Copied',
        'fr': 'Copié'
    });

    static spriteLibraryOwnSpritesTitle = () => lm({
        'de': 'Eigene Sprites hochladen',
        'en': 'Upload your own sprites',
        'fr': 'Importer vos propres sprites'
    });

    static spriteLibraryOwnSpritesHint = () => lm({
        'de': 'In der IDE: Sprites → Spritesheet ergänzen …',
        'en': 'In the IDE: Sprites → Spritesheet ergänzen …',
        'fr': 'Dans l’IDE : Sprites → Spritesheet ergänzen …'
    });

    static spriteLibraryDescriptionFor(name: string): string {
        const descriptions: Record<string, Record<string, string>> = {
            Ship_1: {
                de: 'Drei Raumschiff-Ansichten für einfache Flug- und Weltraumspiele.',
                en: 'Three spaceship views for simple flight and space games.'
            },
            Werkzeug: {
                de: 'Eine Schaufel als Werkzeug- oder Inventarsymbol.',
                en: 'A shovel as a tool or inventory icon.'
            },
            Minesweeper: {
                de: 'Felder, Zahlen und Symbole für Minesweeper-Spielbretter.',
                en: 'Cells, numbers and symbols for Minesweeper boards.'
            },
            Sleepy_Blocks: {
                de: 'Bunte Blöcke für Rätsel-, Stapel- und Plattformspiele.',
                en: 'Colorful blocks for puzzle, stacking and platform games.'
            },
            Bird: {
                de: 'Vogel, Bäume, Häuser und Hindernisse im Flappy-Bird-Stil.',
                en: 'Bird, trees, houses and obstacles for Flappy-Bird-style games.'
            },
            Space_Shooter_1: {
                de: 'Raumschiff, Schüsse, Asteroid, Gegner und eine Explosionsanimation.',
                en: 'Spaceship, shots, asteroid, enemy and an explosion animation.'
            },
            Space_Shooter_2: {
                de: 'Verschiedene Raumschiffe, Geschosse und Satelliten für Weltraumspiele.',
                en: 'Various spaceships, missiles and satellites for space games.'
            },
            Particles: {
                de: 'Licht, Rauch und weiche Partikel für Effekte und Animationen.',
                en: 'Light, smoke and soft particles for effects and animations.'
            },
            Soko: {
                de: 'Figur, Kisten, Wände und Ziele für Sokoban-Rätsel.',
                en: 'Character, boxes, walls and goals for Sokoban puzzles.'
            },
            PMan: {
                de: 'Figuren und Labyrinthelemente für Pac-Man-ähnliche Spiele.',
                en: 'Characters and maze elements for Pac-Man-style games.'
            },
            Breakin: {
                de: 'Schläger, Bälle und Steine für Breakout-Spiele.',
                en: 'Paddles, balls and bricks for Breakout games.'
            },
            Boardgames: {
                de: 'Schachfiguren, Würfel und ein Spielstein für Brettspiele.',
                en: 'Chess pieces, dice and a token for board games.'
            },
            Plattforms: {
                de: 'Gelände, Blöcke, Gegner und Sammelobjekte für Jump-and-Run-Spiele.',
                en: 'Terrain, blocks, enemies and pickups for platform games.'
            },
            TowerDefense: {
                de: 'Türme, Gegner, Geschosse und Gelände für Tower-Defense-Spiele.',
                en: 'Towers, enemies, projectiles and terrain for tower-defense games.'
            },
            Characters_1: {
                de: 'Ein Spielfiguren-Satz mit Animationsbildern für Plattformspiele.',
                en: 'A player-character set with animation frames for platform games.'
            },
            Background: {
                de: 'Himmel, Berge, Wolken, Gras und Bäume für Landschaften.',
                en: 'Sky, mountains, clouds, grass and trees for landscapes.'
            },
            Frogger: {
                de: 'Frosch und Autos für Frogger-ähnliche Spiele.',
                en: 'Frog and cars for Frogger-style games.'
            },
            robot: {
                de: 'Block- und Boden-Texturen für 3D-Welten und Materialprojekte.',
                en: 'Block and ground textures for 3D worlds and material projects.'
            },
            standard_textures: {
                de: 'Markierte Achsen für 3D-Demos und Orientierungstests.',
                en: 'Labeled axes for 3D demos and orientation tests.'
            },
            pixelmon: {
                de: 'Figuren, Kreaturen, Landschaft, Zäune und Wasser für Pixelwelt-Spiele.',
                en: 'Characters, creatures, scenery, fences and water for pixel-world games.'
            },
            Sneaker: {
                de: 'Lauf- und Schleichbilder für eine animierte Spielfigur.',
                en: 'Running and sneaking frames for an animated player character.'
            },
            Kara: {
                de: 'Käfer, Blatt, Pilz und Baum für Kara-Aufgaben.',
                en: 'Beetle, leaf, mushroom and tree for Kara exercises.'
            },
            Hamster: {
                de: 'Hamster, Körner und Mauern für Hamster-Aufgaben.',
                en: 'Hamster, grain and walls for hamster exercises.'
            },
            Explosion_1: {
                de: 'Eine detaillierte 56-Bilder-Animation für Explosionen.',
                en: 'A detailed 56-frame animation for explosions.'
            },
            Boulders: {
                de: 'Steine als Hindernisse, Sammelobjekte oder Landschaftselemente.',
                en: 'Rocks as obstacles, collectibles or scenery elements.'
            }
        };
        return lm(descriptions[name] ?? {
            de: 'Sprite-Bilder für Spiele, Lernprojekte und Animationen.',
            en: 'Sprite images for games, learning projects and animations.'
        });
    }
    
}