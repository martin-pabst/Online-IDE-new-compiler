# BlueJ-Projekte in der Online-IDE

**Status:** Analyse (2026-12-29), nichts implementiert.

Fragen:
1. Welche Klassen, Methoden und Attribute müsste eine Systembibliothek enthalten?
2. Kann pixi.js die Grafikausgabe übernehmen? Geht ein Mischbetrieb mit den bisherigen Grafikklassen?
3. Was ist für einen Importer zu tun?

## 1. Ergebnis in Kürze

- **BlueJ selbst liefert keine Laufzeitklassen.** Ein BlueJ-Projekt ist ein Ordner mit normalen Java-Dateien. Was fehlt, sind Klassen der Java-Standardbibliothek (AWT, Swing, `Scanner`, Dateien), einige Sprachelemente und die Arbeitsweise „Objekt erzeugen, Methode aufrufen“ ohne `main`.
- **Der größte Gewinn kostet am wenigsten.** 114 der 247 untersuchten Projekte sind Vorlagen des bayerischen Schulbuchs und enthalten die Bibliothek „Graphics and Games“ als Quelltext. Ersetzt man diese Dateien durch das vorhandene Modul `gng`, übersetzen 62 davon sofort und 92, wenn zusätzlich die Namen `Text` und `Turtle` passen. Swing ist dafür nicht nötig.
- **Eine AWT/Swing-Teilbibliothek ist machbar.** Mit einem Versuchsmodul, das die Klassen nur deklariert, übersetzen die BlueJ-Einstiegsprojekte `figures` und `house` ohne Fehler.
- **Zeichnen mit Canvas 2D, nicht mit pixi.js.** `Graphics2D` und Canvas 2D arbeiten nach demselben Modell. pixi.js ist als Anzeige- und Verbindungsschicht sinnvoll: Eine Canvas lässt sich dort als Textur einblenden. Der Mischbetrieb ist dadurch möglich.
- **Der Importer ist überschaubar.** `ImportWorkspaceGUI` und `ExportedWorkspace` lassen sich weiterverwenden. Am Server ist nach jetzigem Stand nichts zu ändern.
- **Die heikelste Stelle ist die Objektleiste.** Nur 3 der 247 Projekte haben eine `main`-Methode. Die Konsole kann Objekte erzeugen und benutzen, danach steht der Interpreter aber still: Timer, Threads und Ereignisse laufen nicht weiter (Abschnitt 6).

Empfohlene Reihenfolge: Importer mit `gng`-Erkennung → Sprachlücken → Objektleisten-Betrieb → AWT/Swing (Abschnitt 8).

## 2. Untersuchte Projekte

| Quelle | Projekte |
|---|---|
| [„Objects First with Java“, 7. Auflage](https://www.bluej.org/objects-first/) (`projects.zip`) | 96 |
| [informatikschulbuch.de](https://informatikschulbuch.de/jahrgangsstufe-9-uebersicht/objektorientierte-modellierung-und-programmierung/): BlueJ-Vorlagen Kapitel 4 (Jgst. 9), [Kapitel 1](https://informatikschulbuch.de/jahrgangsstufe-12-spaet/objektorientierte-modellierung-und-programmierung-kapitel-2/) (Jgst. 12 spät beginnend) | 140 |
| GitHub: [cps/BlueJ-Projects](https://github.com/cps/BlueJ-Projects), [Jon2411/Bljy](https://github.com/Jon2411/Bljy), [engine-alpha/edu-klassen](https://github.com/engine-alpha/edu-klassen) | 11 |

Identische Projekte sind nur einmal gezählt. Methode:
- Jedes Projekt wurde mit `JavaCompiler` übersetzt, einmal unverändert und einmal mit Modul `gng` statt der mitgelieferten Quelltexte.
- Die benutzten Bibliotheksmethoden stammen aus den Constant Pools der mitgelieferten `.class`-Dateien (156 Projekte). Sie sind also gemessen, nicht geschätzt.

**Grenzen:** Geprüft wurde, ob Projekte *übersetzen*, nicht ob sie richtig laufen. Die Stichprobe ist von einem Schulbuch geprägt; Projekte anderer Bundesländer und Verlage können anders aussehen.

### Verteilung

| Gruppe | Projekte | Heute fehlerfrei | Was fehlt |
|---|---|---|---|
| Graphics and Games (Schulbuch) | 114 | 0 | Zuordnung zum Modul `gng` |
| Ohne GUI | 70 | 27 | Sprachlücken, `Scanner`, Dateien |
| Eigene AWT/Swing-Oberfläche | 17 | 0 | AWT/Swing-Bibliothek |
| JavaFX | 18 | 0 | JavaFX (6 davon benutzen auch AWT) |
| JavaKarol | 13 | 0 | Paket `javakarol` |
| Engine Alpha | 7 | 0 | Paket `ea` |
| MP3-/MIDI-Wiedergabe | 8 | 0 | `javazoom.jl`, `javax.sound.midi` |

## 3. Benötigte Klassen, Methoden und Attribute

### 3.1 Einbindung

**Empfehlung: AWT/Swing als stets vorhandene Pakete, die erst durch `import` sichtbar werden.**

- `JavaLibraryModule.getStandardImports()` liefert `[]`. Die Klassen liegen dann nicht im globalen Namensraum und stören bestehende Programme nicht, obwohl es `Color`, `Shape`, `Rectangle`, `Polygon` und `Timer` schon gibt.
- `TypeNameResolver` hat dafür bereits die passende Reihenfolge: einzelner Import → eigene Typen → `import x.*` → Benutzerbibliotheken → globale Systemtypen. `import java.awt.*;` macht `Color` also zu `java.awt.Color`, ohne Import bleibt es `graphics2d.Color`. Eine eigene Klasse `Canvas` hat Vorrang vor `java.awt.*`.
- Niemand muss eine Bibliothek pro Workspace einschalten.

**Achtung bei der Deklaration:** In Signaturen von Bibliotheksklassen wird ein einfacher Name über `JavaTypeStore.simpleNameIndex` gesucht, und der *zuerst* eingetragene Typ gewinnt. `Shape` meint dort `graphics2d.Shape`. Im Versuch führte das zum Absturz in `InheritanceChecker.getInterfacesToCheck`. Alle AWT/Swing-Signaturen müssen Typen deshalb voll qualifizieren (`void fill(java.awt.Shape s)`).

Das neue Modul sollte bei Bedarf geladen werden (Lazy Import), damit die eingebettete IDE nicht unnötig wächst. Deren Build muss aber genau eine JS-Datei liefern; dort ist zu prüfen, ob die Zusatzgröße annehmbar ist.

### 3.2 AWT und Swing

Die Stufen richten sich danach, welche Projekte damit laufen können.

**Stufe A – Zeichnen im Fenster** (`figures`, `house`, `bouncing-balls`, `scribble`, deutsche Varianten mit `Leinwand`)

| Klasse | Benutzte Member |
|---|---|
| `javax.swing.JFrame` | `JFrame()`, `JFrame(String)`, `setTitle`, `setSize`, `setLocation`, `setVisible`, `isVisible`, `pack`, `add(Component)`, `add(Component, Object)`, `add(Component, int)`, `remove`, `getContentPane`, `setContentPane`, `setDefaultCloseOperation`, `setResizable`, `setLayout`, `getInsets`, `repaint`, `getWidth`, `getHeight` |
| `javax.swing.JPanel`, `JComponent` (von Schülern erweitert) | `paint(Graphics)`, `paintComponent(Graphics)`, `repaint`, `getSize`, `getWidth`, `getHeight`, `setSize`, `setPreferredSize`, `setMinimumSize`, `setLocation`, `setVisible`, `setOpaque`, `setBackground`, `setLayout`, `add`, `createImage(int, int)`, `invalidate`, `requestFocus`, `requestFocusInWindow` |
| `java.awt.Component`, `Container` | gemeinsame Oberklassen der oben genannten Member |
| `java.awt.Graphics` | `setColor`, `getColor`, `fillRect`, `drawRect`, `clearRect`, `drawLine`, `drawOval`, `fillOval`, `drawArc`, `fillArc`, `fillPolygon(int[], int[], int)`, `drawString`, `setFont`, `getFont`, `drawImage` (mit und ohne Größe), `copyArea` |
| `java.awt.Graphics2D` | zusätzlich `fill(Shape)`, `draw(Shape)`, `setBackground`, `rotate(double, double, double)`, `scale`, `transform`, `getTransform`, `setTransform`, `getStroke`, `setStroke`, `getFontRenderContext`, `drawImage(BufferedImage, BufferedImageOp, int, int)` |
| `java.awt.Color` | Konstruktoren mit 3 und 4 `int`, `equals`; Konstanten in **beiden** Schreibweisen (`red`/`RED`, `lightGray`/`LIGHT_GRAY`, …) |
| `java.awt.Dimension`, `Point`, `Insets` | `width`/`height`, `x`/`y`, `top`/`left`/`bottom`/`right`, Konstruktoren, `equals` |
| `java.awt.Font` | `Font(String, int, int)`, `deriveFont(float)`, `getStringBounds`, Konstanten `PLAIN`, `BOLD`, `ITALIC` |
| `java.awt.Image`, `java.awt.image.BufferedImage` | `getGraphics`, `createGraphics`, `getWidth`, `getHeight`, Konstruktor `(int, int, int)`, `TYPE_INT_RGB`, `TYPE_INT_ARGB`; sinnvoll auch `getRGB`/`setRGB` |
| `java.awt.Shape` (Interface), `Rectangle`, `Polygon`, `geom.Ellipse2D.Double`, `geom.Rectangle2D.Double`, `geom.Line2D.Double` | Konstruktoren, `contains`, `getBounds2D`, `getX`, `getY`, `getWidth`, `getHeight` |
| `java.awt.BorderLayout` | Konstruktoren, `CENTER`, `NORTH`, `SOUTH`, `EAST`, `WEST` |

`graphics2d.Color` taugt nicht als Ersatz für `java.awt.Color`: Es kennt weder `WHITE` noch `lightGray`, und Alpha ist dort `double` von 0 bis 1 statt `int` von 0 bis 255.

**Stufe B – Bedienelemente und Ereignisse** (`clock-display-with-GUI`, `foxes-and-rabbits`, `brain`, Snake- und Adventure-Vorlagen)

| Klasse | Benutzte Member |
|---|---|
| `JLabel` | `JLabel()`, `JLabel(String)`, `JLabel(String, int)`, `setText`, `setFont`, `getFont`, `setHorizontalAlignment`, `setEnabled`, Konstante `CENTER` |
| `JButton` | `JButton()`, `JButton(String)`, `setText`, `setEnabled`, `addActionListener` |
| `JTextField`, `JTextArea` | `getText`, `setText`, `setEnabled`, `setEditable` |
| `JSlider` | Konstruktoren `(min, max)` und `(min, max, wert)`, `getValue`, `setValue`, `setMajorTickSpacing`, `setPaintTicks`, `setPaintLabels`, `addChangeListener` |
| `javax.swing.Timer` | `Timer(int, ActionListener)`, `start`, `stop`, `setDelay` |
| Ereignisse | `ActionListener`/`ActionEvent`, `MouseListener`/`MouseAdapter`/`MouseEvent` (`getX`, `getY`, `getPoint`, `getClickCount`), `KeyListener`/`KeyAdapter`/`KeyEvent` (`getKeyCode`, `getKeyChar`, `VK_…`, `CHAR_UNDEFINED`), `WindowListener`/`WindowAdapter`, `ComponentListener`/`ComponentAdapter`, `ChangeListener`/`ChangeEvent` |
| Layout | `GridLayout`, dazu `FlowLayout` (Standard von `JPanel`) und Layout `null` mit festen Positionen |

**Stufe C – selten** (je 1 bis 4 Projekte): `JMenuBar`, `JMenu`, `JMenuItem`, `KeyStroke`, `JOptionPane.showMessageDialog`, `JList`, `DefaultListModel`, `JScrollPane`, `EmptyBorder`, `ImageIcon`, `Toolkit` (`beep`, `getScreenSize`), `SwingWorker`, `ImageIO`.

**Nur für das unveränderte `Zeichenfenster.java`:** `geom.Area` (Vereinigung, Schnitt, Differenz), `geom.Path2D.Double`, `geom.AffineTransform`, `BasicStroke`, `FontRenderContext`. `Area` braucht echte Polygon-Verschneidung und ist das aufwendigste Einzelstück. Es entfällt, wenn der Importer diese Projekte auf `gng` umstellt.

**Nachweis der Machbarkeit:** Mit einem Versuchsmodul ohne Funktion, das rund 45 dieser Typen deklariert, ergab sich:

| Projekt | Fehler | Ursache |
|---|---|---|
| `figures`, `house` | 0 | – |
| `bouncing-balls` | 3 | `InterruptedException`; zwei Member, die im Versuchsmodul fehlten |
| `foxes-and-rabbits-v2` | 19 | `assert`, `Random(long)`, `nextDouble`, `setSeed`, `LinkedHashMap`, `Collections.shuffle(list, random)`; `JLabel` fehlte im Versuchsmodul |
| Graphics and Games (Original) | 42 | überwiegend Zugriff auf `protected` im selben Paket, dazu die Punkte aus 3.5 |

### 3.3 Graphics and Games: das vorhandene Modul `gng`

Die 8 mitgelieferten Klassen entsprechen dem Modul `gng` fast vollständig. Übersetzungsergebnis der 114 Projekte:

| Variante | Fehlerfrei |
|---|---|
| Unverändert | 0 |
| Bibliotheksdateien weggelassen, Modul `gng` aktiv | 62 (davon 4 reine Bibliotheksprojekte ohne weitere Klasse) |
| zusätzlich `Text` → `GText`, `Turtle` → `GTurtle` und `throws`-Klauseln entfernt | 92 |

Die übrigen 22:

| Projekte | Ursache |
|---|---|
| 8 | `java.awt.event.*`, meist `KeyEvent.VK_LEFT`/`VK_RIGHT` |
| 8 | Vorlagen, die absichtlich fehlerhaft oder unvollständig sind, oder Tippfehler des Autors |
| 2 | `InterruptedException` |
| 2 | JDBC mit SQLite (`DriverManager`) |
| 1 | `Thread.sleep(long)`: die IDE deklariert `int` |
| 1 | `import lang.stride.*` |

Mit einer kleinen Klasse `KeyEvent` und den drei Kleinigkeiten sind demnach etwa 104 von 114 zu erwarten.

**Empfehlung für `Text` und `Turtle`:** eine zweite Modulvariante, z. B. mit der id `gng-original`, die dieselben TypeScript-Klassen unter den Originalnamen anbietet. Sie blendet `graphics2d.Text` und `graphics2d.Turtle` aus, weil im globalen Namensraum das spätere Modul gewinnt (`JavaLibraryModuleManager.initGlobalTypes`). Das bestehende Modul umzubenennen scheidet aus, denn es würde vorhandene Workspaces brechen. Den Schülercode beim Import umzuschreiben wäre einfacher, aber dann passt er nicht mehr zum Buch. Für Python wurde aus demselben Grund die Fassung mit Originalnamen gewählt.

Für Jgst. 9 und 10 bietet die Verlagsseite bereits eigene Online-IDE-Vorlagen an. Der Import hilft dort vor allem bei schon bearbeiteten Schülerprojekten.

### 3.4 Weitere Klassen der Standardbibliothek

| Klasse | Benutzte Member | Projekte |
|---|---|---|
| `java.util.Scanner` | `Scanner(InputStream)`, `Scanner(String)`, `nextLine`, `next`, `nextInt`, `hasNext`; dazu `System.in` | 17 |
| `java.io.IOException`, `InterruptedException`, `FileNotFoundException` im Paket `java.io` | als Typ in `catch` und `throws` | 24 / 11 / 1 |
| `java.nio.file.Files`, `Paths`, `Path` | `Files.lines`, `Files.readAllLines`, `Paths.get` | 12 |
| `java.io.File` | `getName`, `getPath`, `exists`, `isDirectory`, `listFiles`, `canRead`, `length` | 14 |
| `java.io.FileWriter`, `FileReader`, `BufferedReader` | `write`, `close`, `readLine` | 3 |
| `java.util.TreeSet`, `SortedMap`, `LinkedHashMap` | Konstruktoren, `tailMap` | 8 / 8 / 2 |
| `java.util.Random` | `Random(long)`, `nextDouble`, `setSeed`; für gleiche Zahlenfolgen Javas Generator nachbauen | 7 / 5 / 3 |
| `Iterator.remove`, `removeIf`, `new HashSet<>(collection)`, `Collections.shuffle(list, random)` | – | 1 bis 3 |
| `System.err` | `println` | ca. 9 |
| `java.util.Calendar` | – | 2 |

`Scanner(System.in)` braucht eine blockierende Eingabe; dafür gibt es mit `InputClass` und `t.block()` ein Vorbild. Dateizugriffe können auf Textdateien des Workspace gehen (`IFilesManager`). Einen Ordnerbaum wie in `file-system` bildet das nicht vollständig ab.

### 3.5 Lücken in Sprache und Compiler

Alle Punkte wurden mit Minimalprogrammen oder an echten Projekten geprüft. Sie nützen auch unabhängig von BlueJ.

| Lücke | Fundstelle bzw. Hinweis |
|---|---|
| `throws` an Methoden und Konstruktoren führt zu Syntaxfehlern | `parser/Parser.ts`; einlesen und ignorieren genügt, weil die IDE keine geprüften Ausnahmen kennt |
| Methoden namens `print` oder `println` sind nicht deklarierbar | `TokenType.ts` (`keywordPrint`); als kontextabhängiges Schlüsselwort behandeln. Betrifft schon Kapitel 1 (`lab-classes`) |
| `import static` | `Parser.parseImportStatements`; Voraussetzung für JUnit-Tests aus BlueJ |
| `import java.util.Map.Entry` | `ImportResolver` findet keine geschachtelten Bibliothekstypen |
| `assert` | als Anweisung; in Java standardmäßig abgeschaltet |
| `try (…)` mit Ressourcen | dazu `AutoCloseable` |
| Marken an Schleifen (`outer:`) | in den Projekten nicht aufgetreten, nur im Minimaltest |
| `protected` gilt nicht für Klassen desselben Pakets | `types/VisibilityTools.ts`, `getVisibilityUpTo` |
| Unsichtbare Zeichen (U+200B) werden Teil eines Bezeichners | `lexer/Lexer.ts`; steckt in `stateChanged(…)` der Schulbuchbibliothek, dadurch gilt das Interface als nicht implementiert |
| JUnit 4 (`org.junit.Test`, `Before`, `After`, `Assert`) | 4 Projekte; auf die JUnit-5-Entsprechungen abbilden |
| `sealed` | 2 Projekte, bewusst nicht unterstützt |

`case KeyEvent.VK_ENTER:` funktioniert nur, wenn die Konstante als `static final` mit `constantValue` deklariert ist, wie in `IntegerClass`.

### 3.6 Größere Fremdbibliotheken

- **JavaKarol** (13 Projekte): kleine, klare Schnittstelle mit `Welt` und `Roboter`. Das vorhandene Paket `robot` kann fast alles davon unter anderen Namen (`Schritt` ↔ `schritt`). Lohnend als dünne Hülle. Zu ergänzen wäre das Lesen der Weltdateien (`.kdw`).
- **Engine Alpha** (7 Projekte): rund 95 Klassen. Fachlich nahe an `graphics2d`, aber ein eigenes Vorhaben.
- **JavaFX** (18 Projekte, vor allem Kapitel 9 und 17 der neuesten Auflage): eigener Szenengraph, CSS und FXML. Nicht im ersten Schritt.
- **Greenfoot**: von der Architektur her verwandt, aber eine eigene Klassenwelt. Nicht untersucht.

`.jar`-Dateien aus `+libs` enthalten Bytecode und können grundsätzlich nicht ausgeführt werden.

## 4. Grafikausgabe

### 4.1 Warum nicht direkt mit pixi.js zeichnen?

AWT zeichnet *sofort*: `g.fillRect(…)` ändert Pixel, danach ist der Aufruf vergessen. pixi.js verwaltet einen *Szenengraphen* aus Objekten, der in jedem Frame neu gezeichnet wird.

| Anforderung | pixi.js (`PIXI.Graphics`) | Canvas 2D |
|---|---|---|
| Dauerhaft in ein Bild zeichnen (`createImage` in `Canvas.java`) | Jeder Aufruf vergrößert die Szene oder muss in eine `RenderTexture` übertragen werden | direkt |
| `fill(Shape)`, `draw(Shape)`, `setTransform`, `setStroke` | nachzubauen | direkte Entsprechung |
| `clearRect`, `copyArea` | Umweg über Texturen | direkt |
| `getRGB` | Rücklesen von der GPU | `getImageData` |
| Textmaße (`getStringBounds`) | möglich | `measureText` |
| Viele bewegte Objekte | sehr schnell | für die untersuchten Projekte voraussichtlich ausreichend |

**Antwort:** Es ginge mit pixi.js, wäre aber mehr Arbeit mit schlechterem Ergebnis. Das Repo enthält bereits zwei Ausgaben ohne pixi, an denen man sich orientieren kann: `EosScreen` mit `EosCanvasPainter` (höchstens eine Zeichnung pro Browser-Frame) und `PygameScreen` (Tastatur und Maus).

### 4.2 Vorgeschlagener Aufbau

```
Java-Code des Schülers:  paint(Graphics g)
        │
AwtGraphics              Graphics/Graphics2D → CanvasRenderingContext2D
        │
AwtSurface               Canvas im Speicher je JFrame bzw. BufferedImage
        │
        ├── AwtScreen    Fenster im Grafikbereich (DOM), Standardfall
        └── AwtShape     Textur in der pixi-World (Mischbetrieb)
```

- **Fenster:** Jedes `JFrame` wird ein `div` mit Titelzeile im Grafikbereich. `AwtScreen` implementiert `GraphicSystem`.
- **Bedienelemente:** echte HTML-Elemente (`button`, `input`, `textarea`). Eingabe, Fokus und Auswahl funktionieren damit ohne Nachbau. Die vorhandenen Klassen im Paket `gui` zeichnen mit pixi, und ein Schieberegler oder mehrzeiliger Text fehlt dort.
- **Layout:** in TypeScript berechnen, nicht per CSS. Programme fragen direkt nach `pack()` oder `setSize()` die Größe ab, z. B. `canvas.getSize()` in `figures`.
- **Skalierung:** wie bei `World` und `EosScreen` in den Grafikbereich einpassen, Mauskoordinaten umrechnen.

### 4.3 Ablauf von `repaint` und Ereignissen

`paint` ist Schülercode und muss schrittweise laufen (Haltepunkte, Einzelschritt). Vorschlag:

1. `repaint()` merkt die Komponente nur vor. Mehrere Aufrufe werden zusammengefasst.
2. Ein eigener Ereignis-Thread (`scheduler.createThread("AWT-EventQueue")`) ruft `paint(g)` nacheinander für alle vorgemerkten Komponenten auf. `g` zeichnet in einen Hintergrundpuffer.
3. Erst wenn `paint` fertig ist, wird der Puffer angezeigt. So sieht man auch bei langsamer Ausführung keine halben Bilder.
4. Maus, Tastatur und `javax.swing.Timer` laufen über denselben Thread, streng nacheinander wie in Java. `GNGEventlistenerManager` zeigt das Prinzip.
5. Solange ein Fenster sichtbar ist oder ein Timer läuft, darf das Programm nicht enden: `JavaRuntime.keepsProgramRunning` erweitern.

Aufzupassen ist auf `synchronized` in `paint` und auf `Thread.sleep` im Ereignis-Thread. Letzteres friert die Oberfläche ein, wie in echtem Java.

### 4.4 Mischbetrieb

| Form | Machbarkeit |
|---|---|
| `gng` mit `graphics2d` | **Geht heute schon:** `gng` zeichnet in dieselbe `World` (`GNGZeichenfensterClass.getWorld`) |
| `JFrame` neben oder über einer `World` | Machbar. `World` und `World3d` liegen bereits übereinander. Anzupassen sind `GraphicsManager.resizeGraphicsDivHeight` (nimmt nur die höchste Canvas) und die Verteilung von Tastatur und Fokus |
| AWT-Zeichnung als Objekt in der `World` | Machbar über `PIXI.CanvasSource` und `texture.source.update()`. Das `JPanel` würde zu einem `Shape`, das man verschieben und drehen kann. Bedienelemente aus HTML sind dabei ausgenommen |
| `graphics2d`-Objekte in einem `JPanel` | Nicht empfohlen, dafür müsste pixi in die Canvas zurückkopiert werden |

Zu beachten: Sobald eine `World` existiert, treibt der pixi-Ticker den Interpreter an (`runLoop.isExternalTimer`). `AwtScreen` darf daher keinen eigenen Takt verlangen, sondern hängt sich an `onTick` oder `requestAnimationFrame`.

Bei gleichnamigen Klassen hilft der qualifizierte Name: `java.awt.Color` neben `graphics2d.Color`. Eine Umrechnung zwischen beiden sollte es geben.

## 5. Importer

### 5.1 Aufbau eines BlueJ-Projekts

| Datei | Inhalt | Behandlung |
|---|---|---|
| `package.bluej` (früher auch `bluej.pkg`) | Schlüssel/Wert-Text: Klassen mit Position (`target1.name`, `.type`, `.x`, `.y`), Pfeile, `project.charset` | Erkennungsmerkmal; Zeichensatz und Positionen auswerten |
| `*.java` | Quelltext | übernehmen |
| `*.class`, `*.ctxt`, `doc/` | Übersetzung, Kommentare für BlueJ, Javadoc | weglassen |
| `README.TXT` | Projektbeschreibung, oft mit Startanleitung | als `README.txt` übernehmen |
| `+libs/*.jar` | Fremdbibliotheken | nicht ausführbar, im Bericht nennen |
| `*.stride` | Stride-Quelltext | weglassen; im geprüften Projekt lag der erzeugte Java-Code daneben |
| Unterordner mit eigenem `package.bluej` | Unterpaket | als Ordner übernehmen (kam in keinem der 247 Projekte vor) |
| Bilder, Audio, CSV | Daten | siehe 5.4 |

Ein Ordner ohne `package.bluej` mit `.java`-Dateien sollte ebenfalls angenommen werden. Dann funktionieren nebenbei auch einfache Java-Ordner.

### 5.2 Fallstricke aus den echten Projekten

- **`README.TXT` würde als Java übersetzt.** `FileTypeManager.filenameToFileType` prüft Endungen mit Groß-/Kleinschreibung, und Unbekanntes gilt als Datei der Workspace-Sprache. Umbenennen oder besser den Vergleich korrigieren.
- **macOS-Reste:** In `projects.zip` ist etwa die Hälfte der `.java`-Einträge Metadaten (`__MACOSX/`, `._Name.java`). Unbedingt herausfiltern.
- **Zeichensatz:** 73 Dateien sind kein gültiges UTF-8. Reihenfolge: UTF-8 streng → `project.charset` → Windows-1252, ähnlich wie `decodeEosFile`. `x-MacRoman` heißt in `TextDecoder` `macintosh`.
- **Zeilenenden:** gemischt, auf `\n` vereinheitlichen.
- **Verschachtelte ZIPs:** Kapitelpakete enthalten Projekt-ZIPs. Alle Ebenen durchsuchen, mit Grenzen für Tiefe und Gesamtgröße.
- **Mehrere Projekte je ZIP** sind der Normalfall: je Projekt ein Workspace, Ordnerstruktur als Workspace-Ordner.

### 5.3 Ablauf

Neue Datei `src/client/workspace/BlueJImporter.ts` ohne GUI-Abhängigkeiten, damit sie sich mit vitest prüfen lässt. Vorbild ist `EosFileImporter.ts`.

```
ZIP / Ordner → Dateiliste → Projekte finden → Dateien filtern und dekodieren
             → Bibliothek erkennen → ExportedWorkspace[] + Bericht
```

1. **Einstieg:** `ImportWorkspaceGUI.fillSourceTreeview`. Fehlt `all_workspaces.json` im ZIP, erscheint heute eine Fehlermeldung. An dieser Stelle zuerst nach BlueJ-Projekten suchen.
2. **Ordner direkt annehmen:** `<input webkitdirectory>` und beim Ablegen `webkitGetAsEntry`. Das ist wichtig, weil BlueJ-Projekte normalerweise als Ordner vorliegen.
3. **Ergebnis:** `ExportedWorkspace` mit `settings: { language: Java, libraries: [...] }`. `WorkspaceImporter.importWorkspaces` legt Workspaces und Ordner damit wie bisher an.
4. **Bibliothek erkennen:** Sind `Zeichenfenster.java` und die übrigen Dateien der Schulbuchbibliothek vorhanden, werden sie weggelassen und das Modul aktiviert. Verglichen wird ein Hash des Quelltexts ohne Kommentare und Leerraum. Das ist zuverlässig, denn 111 von 115 geprüften `Zeichenfenster.java` sind danach identisch. Weicht eine Datei ab, hat sie vermutlich jemand geändert: dann nachfragen statt löschen.
5. **Bericht vor dem Import** je Projekt: Anzahl der Dateien, erkannte Bibliothek, weggelassene Dateien, nicht unterstützte Pakete (z. B. „benutzt JavaFX, wird nicht laufen“). Dazu genügt ein Blick auf die Importe.
6. **Klassendiagramm (Zugabe):** `target.x/y` in `SerializedClassBox.leftCm/topCm` umrechnen, damit das Diagramm wie in BlueJ aussieht. Die Positionen liegen im GUI-Zustand und nicht im Workspace, müssen also nach dem Anlegen eingetragen werden.

### 5.4 Bilder, Audio, Textdateien

- **CSV und Text:** normale Workspace-Dateien.
- **Bilder:** Der Workspace speichert nur Text. Möglich ist die Übernahme ins Spritesheet (`EditableSpritesheet`); `ImageIO.read` und `ImageIcon` müssten dann dort nach dem Dateinamen suchen. Betrifft wenige Projekte, daher zunächst nur im Bericht nennen.
- **Audio:** kein Speicherort vorhanden, weglassen und nennen.

### 5.5 Tests

`src/test/BlueJImporter.test.ts` mit kleinen, selbst geschriebenen Projekten: Zeichensätze, `__MACOSX`, verschachteltes ZIP, Unterpaket, `README.TXT`, Bibliothekserkennung. Fremde Projekte sollten nicht ins Repo, weil ihre Lizenzen nicht geklärt sind. Aus demselben Grund ist AWT/Swing anhand der öffentlichen Dokumentation neu zu schreiben und kein OpenJDK-Quelltext zu übertragen.

## 6. Arbeiten ohne `main`: die Objektleiste

In BlueJ klickt man eine Klasse an, wählt `new Circle()` und ruft am Objekt Methoden auf. Die Konsole der IDE kann das bereits als Text:

```java
Circle c = new Circle();
c.makeVisible();
```

Geprüft mit `JavaRepl` ohne laufendes Programm:

| Verhalten | Ergebnis |
|---|---|
| Variablen und statische Attribute bleiben zwischen Anweisungen erhalten (nötig für `Canvas.getCanvas()`) | funktioniert |
| Ein gestarteter Thread läuft nach der Anweisung weiter | **funktioniert nicht**, der Zähler blieb bei 0 |

Die Ursache liegt in `Interpreter.endReplStatement`: Der vorige Zustand (`stopped`) wird wiederhergestellt, und `RunLoop.tick` arbeitet nur im Zustand `running`. Ohne Änderung wäre nach `new Zelle()` in der Konsole Folgendes tot: Taktgeber, Tasten, Maus, Swing-Timer und ein noch ausstehendes `repaint`.

**Nötig ist ein „Objektleisten-Betrieb“:**
1. Nach einer Konsolenanweisung läuft der Interpreter weiter, solange `keepsProgramRunning()` wahr ist oder noch Threads bereit sind.
2. Weitere Anweisungen sind währenddessen möglich. `InterpreterRepl.#prepareThread` nimmt bei laufendem Programm derzeit den aktuellen Thread; hier braucht es den eigenen Thread der Konsole.
3. Der Stopp-Knopf beendet alles und setzt die Konsole zurück.

Das betrifft den gemeinsamen Kern von Java und EOS und braucht deshalb eigene Tests in `Interpreter.test.ts` und `JavaRepl.test.ts`.

**Oberfläche, in zwei Schritten:**
- Kontextmenü an der Klassenbox im Klassendiagramm: „new Circle()“ und statische Methoden. Es schreibt die passende Anweisung in die Konsole. Schüler sehen dabei den Java-Code.
- Danach eine echte Objektleiste unter dem Diagramm mit Methodenmenü und Objektinspektor.

Bis dahin kann der Importer auf Wunsch eine Datei mit einem kurzen Hauptprogramm anlegen. Das umgeht das Problem, weil dann ein normales Programm läuft.

## 7. Risiken

| Risiko | Umgang |
|---|---|
| Erwartung „alles aus BlueJ läuft“ | Importbericht nennt Grenzen vorab (JavaFX, `.jar`, Audio) |
| Swing wächst unbegrenzt | Feste Liste aus 3.2; Erweiterung nur bei Bedarf aus echten Projekten |
| Objektleisten-Betrieb verändert den Interpreter-Kern | Vor AWT umsetzen und getrennt testen |
| Projekt übersetzt, verhält sich aber anders | Je Stufe einige Projekte in der GUI mit BlueJ vergleichen |
| Zweite `gng`-Variante verwirrt | Nur vom Importer setzen lassen, in den Einstellungen klar benennen |

## 8. Vorgeschlagene Schritte

Aufwand relativ zueinander: S = eng begrenzt, M = mehrere Dateien, L = eigenes Teilprojekt.

| # | Schritt | Aufwand | Nutzen |
|---|---|---|---|
| 1 | Importer mit Filter, Zeichensatz, Bericht, Ordnerauswahl | M | Voraussetzung für alles |
| 2 | `gng` mit Originalnamen, automatische Erkennung | S–M | 92 von 114 Schulbuchprojekten übersetzen (zusammen mit `throws` aus Schritt 3) |
| 3 | Sprachlücken: `throws`, `print` als Methodenname, `import static`, `protected`, U+200B, `InterruptedException`, `KeyEvent`, `Random`, `System.err` | M | etwa 104 von 114, dazu weitere Projekte ohne GUI |
| 4 | `Scanner`, Dateien, `TreeSet`/`SortedMap`, `assert`, `try` mit Ressourcen, JUnit 4 | M | Großteil der Projekte ohne GUI |
| 5 | Objektleisten-Betrieb im Interpreter, Kontextmenü im Klassendiagramm | L | BlueJ-typisches Arbeiten |
| 6 | AWT/Swing Stufe A | L | `figures`, `house` und verwandte Projekte |
| 7 | AWT/Swing Stufe B, Mischbetrieb mit `World` | L | restliche AWT/Swing-Projekte |
| 8 | JavaKarol-Hülle | M | 13 Projekte |
| – | JavaFX, Engine Alpha, Greenfoot, `Area` | L | zurückstellen |

Nach den Schritten 1 bis 3 gibt es bereits ein nützliches Ergebnis für bayerische Schulen, ohne eine Zeile Swing.

## 9. Offene Entscheidungen

1. **Zielgruppe:** zuerst die bayerischen Schulbuchprojekte (Vorschlag oben) oder zuerst `figures`/`house` aus „Objects First“? Im zweiten Fall rücken die Schritte 5 und 6 nach vorn.
2. **`Text`/`Turtle`:** zweite Modulvariante (empfohlen) oder Quelltext beim Import umschreiben?
3. **Objektleiste:** Genügen Konsole und Kontextmenü, oder soll es eine grafische Leiste wie in BlueJ geben?
4. **Eingebettete IDE:** Soll sie BlueJ-Projekte und AWT/Swing ebenfalls können?
