# Einschätzung: Eigener Python-Compiler statt Pyodide und basedpyright

Stand: 9. Dezember 2026

## Kurzfassung

Ein vollständiger Ersatz von Pyodide und basedpyright durch einen selbst geschriebenen Python-Compiler wäre
für die Online-IDE **derzeit nicht lohnend**. Ein eigener Codegenerator allein löst nur einen kleinen Teil des
Problems. Die großen Kosten entstehen durch die Python-Laufzeit: dynamisches Objektmodell, Exceptions, Module,
Standardbibliothek, Generatoren, Introspektion, Debugger, Importsystem und insbesondere Drittbibliotheken.

Die heute verwendete Python-Version ist dabei kein nur zur Ausführung verwendeter Interpreter, sondern liefert
gleichzeitig:

- eine weitgehend vollständige Python-Implementierung,
- die Standardbibliothek,
- das Import- und Paketsystem,
- NumPy, pandas, SciPy, Matplotlib, Pillow, pygame und weitere Pakete,
- die Python-typischen Exceptions und Tracebacks,
- Introspektion für Konsole und Debugger,
- pytest.

PyPI-Wheels können von JavaScript aus nicht einfach geladen werden. Reine Python-Wheels enthalten Python-Quellcode
und benötigen weiterhin einen Python-Parser, eine Python-Laufzeit und die importierte Standardbibliothek. Native
Wheels hängen von der CPython-C-API und vom konkreten Pyodide/Emscripten-ABI ab. Sie lassen sich von einem eigenen
JavaScript-Laufzeitsystem ohne CPython nicht direkt nutzen.

Sinnvoll wäre dagegen ein **hybrider Ansatz**:

1. Pyodide und basedpyright zunächst beibehalten.
2. Performancekritische IDE-Bibliotheken, insbesondere Grafik, direkt in TypeScript implementieren und über
   schmale Python/JavaScript-Schnittstellen ansprechen.
3. Fehlermeldungen in der bestehenden Integration lokalisieren.
4. Nur dann einen eigenen Compiler für eine ausdrücklich begrenzte, für die Schule definierte Python-Teilmenge
   erwägen, wenn Messungen zeigen, dass die verbleibenden Engpässe tatsächlich in der Python-Ausführung liegen.
   Ein Pyodide-Fallback muss dabei für alle nicht unterstützten Programme erhalten bleiben.

Ein solcher inkrementeller Ansatz kann die genannten Nachteile teilweise beheben, ohne die vorhandene
Python-Kompatibilität aufzugeben.

## 1. Ausgangslage im Repository

Die heutige Integration trennt Editoranalyse und Ausführung bereits sauber:

- [`PythonCompiler.ts`](../src/compiler/python/PythonCompiler.ts) kompiliert Python nicht selbst. Es verwaltet
  Dateien, übergibt sie an basedpyright und erzeugt ausführbare Programme.
- [`PythonRuntime.ts`](../src/compiler/python/runtime/PythonRuntime.ts) verbindet den gemeinsamen
  `Interpreter`/`Scheduler` der IDE mit einer externen Laufzeit.
- [`PythonEngine.ts`](../src/compiler/python/runtime/PythonEngine.ts) betreibt Pyodide in einem Web Worker.
- [`PythonLanguageServer.ts`](../src/compiler/python/languageserver/PythonLanguageServer.ts) startet
  browser-basedpyright in weiteren Web Workern.
- Die bestehenden Python-IDE-Hilfen umfassen unter anderem Debugger, Konsole, Test-Runner, Import-Lader und
  Grafikadapter in [`src/compiler/python`](../src/compiler/python/).

Ein vollständiger Ersatz wäre deshalb kein Austausch einer einzigen Datei oder Compilerklasse. Er würde mehrere
heute voneinander getrennte Subsysteme ersetzen müssen.

### Relevante Größenordnung der vorhandenen Integration

Die folgenden Werte sind Rohgrößen aus diesem Repository:

| Bestandteil | Umfang |
| --- | ---: |
| Python-spezifische TypeScript- und Python-Dateien ohne Wheels | 76 Dateien, etwa 18.300 Zeilen |
| Java-Compiler und Java-Laufzeitbibliotheken | 366 Dateien, etwa 53.300 Zeilen |
| Pyodide-WASM und -JavaScript | etwa 10,8 MB |
| Python-Standardbibliothek von Pyodide | etwa 2,5 MB |
| browser-basedpyright-Worker einschließlich Typeshed | etwa 18,0 MB |
| lokale Pyodide-Wheels | 32 Dateien, insgesamt etwa 43,9 MB |

Die Größen sind kein Aufwandsschätzer, zeigen aber die Größenordnung der Funktionalität. Native
Emscripten-Wheels machen neun der 32 Dateien, aber etwa 33,7 MB und damit rund drei Viertel der Wheel-Daten aus.
Zu den nativen Paketen gehören unter anderem NumPy, pandas, SciPy, Matplotlib, Pillow, pygame und scikit-learn.

Die aktuell angebotenen Bibliotheken sind in
[`PythonLibraries.ts`](../src/compiler/python/libraries/PythonLibraries.ts) zentral aufgeführt. Unter anderem sind
NumPy, Matplotlib, pandas, SciPy, SymPy, NetworkX, Pillow, scikit-learn, pytest und pygame aktiviert. Zusätzlich
gibt es IDE-eigene Python-Module für Grafik, pygame, Systemzugriffe, Sprites und Games-and-Graphics.

## 2. Was ein eigener Compiler tatsächlich ersetzen müsste

### 2.1 Compiler und Frontend

Eine Python-Untermenge nach Art des bestehenden Java-Compilers könnte folgende Teile enthalten:

1. Lexer und Parser einschließlich Einrückung, mehrzeiliger Ausdrücke, f-Strings und Python-Grammatik.
2. AST und Namensauflösung für lokale, globale, nichtlokale, geschlossene und Modulnamen.
3. Erzeugung von `Step`-Funktionen für den vorhandenen Interpreter.
4. Source-Maps bzw. eine Abbildung jeder Operation auf Python-Quellpositionen.
5. Übersetzung von Kontrollfluss, Exceptions, Generatoren und asynchronen Funktionen.
6. Eine Laufzeit für primitive Werte, Container, Funktionen, Klassen und Module.
7. Anpassung von Konsole, Debugger, Test-Runner und Klassendiagramm an die erzeugten Daten.

Der Parser ist dabei **nicht** der größte Anteil. Die Semantik ist dynamisch und wird erst zur Laufzeit aufgelöst:
Attributzugriffe, Aufrufe, Operatoren, Vererbung, Deskriptoren, Kontextmanager und Iteratoren führen häufig
benutzerspezifische Methoden aus.

Gerade einfache Python-Programme der vorhandenen Tests setzen bereits voraus:

- rekursive Funktionen,
- Klassen und Vererbung,
- Exceptions und Tracebacks,
- Import von Standardbibliothek und Drittpaketen,
- `input`, `sleep`, `exit`,
- Generatoren,
- Comprehensions,
- interaktive Ausgabe der letzten Ausdrucksanweisung.

Siehe dazu insbesondere
[`BasicsTest.py`](../src/test/python/BasicsTest.py).

### 2.2 Laufzeitsemantik

Eine nennenswerte Python-Kompatibilität erfordert mindestens:

- `list`, `tuple`, `dict`, `set` und `frozenset` mit Python-Iteration und -Vergleich,
- `int` beliebiger Genauigkeit, `float`, `complex`, `bool`, `None`, `str` und `bytes`,
- Attribute, Slots, Properties und Deskriptoren,
- Klassen, Mehrfachvererbung und MRO,
- spezielle Methoden wie `__iter__`, `__next__`, `__getattr__`, `__add__`, `__enter__` und `__exit__`,
- Closures, Defaults, `*args`, `**kwargs`, Decorators und Metaklassen,
- Generatoren, `yield from` und die Generator-Lifecycle-Regeln,
- `try`/`except`/`else`/`finally`, `raise`, Exceptionketten und Tracebacks,
- dynamische Module und das `sys.modules`-Verhalten,
- `is`, Identität, `repr`, Hashing, Garbage Collection und finale Aufräumfunktionen,
- Unicode- und Datenmodellregeln, die nicht immer mit JavaScript übereinstimmen.

Feinere Sprachmerkmale können zunächst weggelassen werden. Dann darf die IDE Python-Programme aber nicht mehr
pauschal als Python bezeichnen. Fehler wie „nicht unterstützt“ müssen für die Nutzerinnen und Nutzer klar und
lokalisiert sein.

### 2.3 Standardbibliothek

Viele syntaktisch einfache Pakete und Programme benötigen erhebliche Teile der Standardbibliothek. Bereits
[`cycler`](../src/compiler/python/pyodide-packages/cycler-0.12.1-py3-none-any.whl) ist zwar ein kleines,
reines Python-Wheel, importiert aber unter anderem `collections.abc`, `copy`, `functools`, `itertools`,
`operator` und `typing`.

Die vorhandenen Tests verwenden darüber hinaus `math`, `json`, `random`, `collections`, `time`, `reprlib`,
`ast`, `pathlib`-artige Funktionalität und weitere Module indirekt. Eine vollständige eigene Standardbibliothek
wäre daher ein langlaufendes Projekt. Für reine Schulbeispiele wäre eine Teilbibliothek möglich; dann verlieren
jedoch viele real existierende Python-Programme und Lehrbücher ihre Funktionsfähigkeit.

### 2.4 Debugger, Konsole und Tests

Pyodide liefert für den Debugger echte Python-Frames. Die heutige Integration kann deshalb:

- Variablen in jedem Stackframe anzeigen,
- Watch-Ausdrücke in diesem Frame auswerten,
- Werte verändern,
- Code im pausierten Frame ausführen,
- Stack und Quellzeilen melden,
- `repr` und Objektattribute untersuchen.

Diese Funktionen sind insbesondere in
[`ide_debugger.py`](../src/compiler/python/runtime/scripts/ide_debugger.py) und
[`ide_inspect.py`](../src/compiler/python/runtime/scripts/ide_inspect.py) umgesetzt. Ein eigener Compiler müsste
nicht nur Zeilenschritte erzeugen, sondern auch die passenden virtuellen Frames, lokalen Namen, Closure-Zellen
und Schreiborte erhalten.

Auch die Unterstützung für REPL und pytest ist nicht kostenlos:

- Die Konsole verwendet den Namensraum des letzten Laufs.
- Konsolenanweisungen können während einer Pause im gewählten Frame ausgeführt werden.
- Testläufe werden gemeinsam durch pytest ausgeführt.

Ein Compiler, der normale Beispiele ausführt, wäre somit noch kein Ersatz für den heutigen Python-Modus.

## 3. Können PyPI-Bibliotheken direkt aus JavaScript verwendet werden?

Kurz: **nein, nicht allgemein**.

Ein Wheel ist ein ZIP-Archiv mit Quell- oder Binärdateien und Metadaten. Ob und wie es verwendet werden kann,
hängt vom Wheel-Tag ab.

### 3.1 Reine Python-Wheels

Beispiel: `cycler-0.12.1-py3-none-any.whl`.

Das Tag `py3-none-any` bedeutet:

- keine native Binärbibliothek,
- nur Python-Bytecode/-Quellcode beziehungsweise plattformunabhängige Daten,
- kein JavaScript-Modul.

Der große Teil des Wheel ist hier `cycler/__init__.py`, ergänzt um Lizenz und Paketmetadaten. JavaScript kann die
Datei zwar als Text aus dem ZIP lesen, aber es kann die darin enthaltenen Python-Klassen, Iteratoren und
Spezialmethoden nicht direkt als JavaScript-Funktionen ausführen.

Zwei realistische Wege gibt es:

1. Den Python-Quellcode mit dem eigenen Compiler kompilieren und in der eigenen Python-Laufzeit ausführen.
   Das setzt wiederum nahezu alle von diesem Modul verwendeten Sprach- und Standardbibliotheksfunktionen voraus.
2. Die Bibliothek oder eine Teilmenge der öffentlichen API in TypeScript neu implementieren.

Der zweite Weg ist für kleine, stabile APIs möglich. Er ist jedoch eine Portierung und keine Wiederverwendung des
Wheels.

### 3.2 Native Wheels

Wheels wie `numpy`, `pygame-ce` oder `matplotlib` enthalten für das Pyodide-WASM-ABI kompilierte nativen Code.
Dieser Code verwendet die C-API beziehungsweise intern die Objekt- und Speicherrepräsentationen von CPython.
JavaScript kann ein WebAssembly-Modul nicht einfach an ein beliebiges Python-Objektmodell anbinden.

Ein eigener Interpreter müsste mindestens:

- ein kompatibles `PyObject`-Speichermodell anbieten,
- die verwendeten CPython-C-API-Funktionen implementieren,
- Emscripten-Dynamic-Linking und Speicherverwaltung nachbilden,
- Exceptions und Referenzzählung korrekt über die C-Grenze führen,
- das konkrete Wheel-ABI passend zu Version und Compileroptionen abdecken.

Das käme faktisch dem Bau eines Pyodide-ähnlichen CPython-Laufzeitsystems gleich. Für ein einfaches JavaScript
Laden eines Wheels gibt es deshalb keinen belastbaren allgemeinen Mechanismus.

### 3.3 JavaScript-Bibliotheken als Alternative

Für einzelne Funktionen können bestehende JavaScript- oder WASM-Bibliotheken wiederverwendet werden:

- ein TypeScript-Grafiksystem statt pygame,
- Chart.js oder eine andere JS-Bibliothek statt Matplotlib,
- eine JS-Bildbibliothek statt Pillow,
- ein JS-Datenmodell statt pandas.

Die Python-API wäre dabei aber eine eigene Adapter- oder Kompatibilitätsschicht. NumPy-artiges Verhalten lässt sich
nicht durch einen generischen JavaScript-Aufruf auf ein anders modelliertes Array-Paket gewinnen; Broadcasting,
dtype, Views, Slicing und Fehlerverhalten müssten angepasst werden.

Für den vorhandenen Code ist diese Richtung ausdrücklich vorbereitet:
[`PythonLibraries.ts`](../src/compiler/python/libraries/PythonLibraries.ts) kennt aktuell `pyodide`- und
`ide`-Bibliotheken und enthält bereits den Hinweis auf geplante TypeScript-Bibliotheken.

## 4. Nebenläufigkeit

Pyodide selbst löst das Problem von Java-ähnlichen Threads im Browser nicht. Threads, Multiprocessing und mehrere
WASM-typische Plattformfunktionen sind in Pyodide/Emscripten eingeschränkt oder nicht verfügbar.

Ein eigener Step-Interpreter könnte dagegen mehrere Python-Ausführungskontexte kooperativ abwechseln. Das wäre
insbesondere für Lernprogramme mit Grafik nützlich:

- Aktoren können an Zeilen- oder Funktionsgrenzen geplant werden.
- `sleep` kann als kooperative Warteoperation modelliert werden.
- Ereignisse und Animationen können im selben Scheduler laufen.

Das wäre aber **nicht automatisch Python-`threading`**. Ein korrektes `threading` würde zusätzlich erfordern:

- echte Thread-Lebenszyklen und Synchronisationsprimitive,
- gleiche Objekte und konsistenten gemeinsamen Zustand,
- Festlegung einer GIL- oder freien Thread-Semantik,
- Blocking-I/O in mehreren Ausführungskontexten,
- Verhalten von Signalen, Threads in C-Erweiterungen und Finalisierung.

Parallele Ausführung in echten Web Workern bringt außerdem die Serialisierung des Zustands mit sich. Mit
`SharedArrayBuffer` können gemeinsame Primitive und Speicherbereiche verwendet werden; beliebige Python-Objekte,
Closure-Frames und C-Erweiterungen sind dadurch aber nicht automatisch teilbar.

Für die Schule wäre eine eigene, bewusst kooperative „Actor-/Task“-API wahrscheinlich deutlich realistischer als
zu behaupten, CPython-Threads zu unterstützen. Falls vollständige Python-Kompatibilität erforderlich bleibt,
beseitigt ein eigener Compiler den heutigen Nebenläufigkeitsnachteil also nur teilweise.

## 5. Performance

### 5.1 Wo Pyodide heute Zeit kostet

Bei einem Grafikprogramm gibt es mehrere mögliche Kostenstellen:

1. Python-Code und die virtuelle Maschinenlogik in CPython/WASM,
2. die Python-Grafikbibliothek,
3. pygame/SDL bzw. Pixelmanipulation,
4. die Übergabe jedes oder jedes n-ten Frames an den Main Thread,
5. Konvertierung in `ImageBitmap` und Anzeige in Pixi/WebGL,
6. Debugging- oder paced-execution-Instrumentierung.

Bei maximaler Geschwindigkeit und ohne Breakpoints schaltet der vorhandene Debugger die Zeilenereignisse ab.
Das ist eine bewusste Optimierung, die in
[`ide_debugger.py`](../src/compiler/python/runtime/scripts/ide_debugger.py) dokumentiert ist. Trotzdem bleiben
WASM-Ausführung und die Grafikgrenzen bestehen.

Ein eigener Compiler kann rechenintensive Schleifen potenziell beschleunigen, weil viele Operationen direkt in
JavaScript ausgeführt werden. Das ist aber nicht garantiert: Ein dynamisches Python-Objektmodell erfordert
häufig Laufzeitdispatch, Boxen/Unboxen, Namenswörterbücher und Wrapper. Diese Kosten können einen naiv erzeugten
Interpreter wieder langsamer als optimiertes CPython/WASM machen.

### 5.2 Größter Hebel: die Grafikgrenze reduzieren

Die vorhandenen Bibliotheken enthalten bereits JavaScript-/TypeScript-Komponenten für die Darstellung. Pygame
zeichnet jedoch in Python beziehungsweise in pygame und übermittelt anschließend das fertige Bild. Sinnvoller
wäre es zu untersuchen, ob häufig verwendete APIs direkt einen TypeScript-Grafikbaum oder direkte
Pixi-/Canvas-Kommandos aufbauen.

Diese Optimierung benötigt keinen Python-Compiler. Sie kann unter Pyodide pro API oder pro Library schrittweise
ausgerollt werden.

Vor einem Compilerprojekt sollten mindestens folgende Messungen erhoben werden:

- reine Python-Schleife,
- viele Objektattribute und Methodenaufrufe,
- 100/1.000 Grafikobjekte pro Frame,
- viele kleine Zeichenvorgänge pro Frame,
- nur Frameübertragung ohne Python-Zeichenlogik,
- dieselben Programme mit und ohne Breakpoint-/Geschwindigkeitslogik,
- SAB-, JSPI- und Basic-Modus.

Erst diese Aufteilung zeigt, ob der Compiler, die Grafikbibliothek oder die Übergabe zwischen Worker und Seite
der Hauptengpass ist.

## 6. basedpyright und Lokalisierung

basedpyright sollte nicht allein wegen deutscher Fehlermeldungen durch einen eigenen Compiler ersetzt werden.
Die bestehende Architektur bietet zwei deutlich kleinere Ansatzpunkte.

### 6.1 Eigene Diagnostic-Codes behalten

[`PythonCompiler.ts`](../src/compiler/python/PythonCompiler.ts) übernimmt `code` und `message` jeder
basedpyright-Diagnostic bereits getrennt. Aktuell wird der englische Text unverändert angezeigt. Ein
Nachbearbeitungsschritt kann `reportXxx`-Codes auf lokalisierte Texte abbilden. Die Originalmeldung kann zusätzlich
im Englischen oder als Fallback verwendet werden.

Dabei sollten Platzhalter, Symbolnamen, Typen und Quellbereiche erhalten bleiben. Eine vollständige Übersetzung
braucht eine umfangreiche, versionierte Nachrichtenmatrix; häufige Schulfehler können aber früh mit hoher
Abdeckung lokalisiert werden.

### 6.2 basedpyright selbst auf eine Locale setzen oder forken

Die upstream-Quellen von basedpyright/Pyright besitzen einen Lokalisierungsmechanismus mit mehreren Sprachdateien.
Ob ein bestimmtes Build alle Übersetzungen enthält und wie die Web-Worker-Version die Locale auswählt, ist ein
separater technischer Punkt. Die aktuelle IDE-Initialisierung in
[`PythonLanguageServer.ts`](../src/compiler/python/languageserver/PythonLanguageServer.ts) setzt keine
Locale und übergibt LSP-Diagnosen unverändert.

Das führt zu drei möglichen Varianten:

1. vorhandene Locale des browser-builds bei der Initialisierung verwenden,
2. den Browser-Worker mit einer deutschen NLS-Konfiguration bauen,
3. Diagnostic-Texte nach `code` in der IDE lokalisieren.

Ein eigener Sprachserver hätte außerdem Parser, Typinferenz, Stubs, Imports, Completion, Hover, Signaturhilfe,
Definitionen, Referenzen, Highlights und Rename zu ersetzen. Das wäre wesentlich aufwendiger als die
Lokalisierung der bestehenden Ausgabe.

### 6.3 Laufzeitfehlermeldungen

Syntax- und Typdiagnosen sind nur ein Teil. CPython erzeugt beispielsweise englische Meldungen wie
`division by zero`, `list index out of range` oder `name 'x' is not defined`. Ein eigener Compiler könnte für seine
eigenen Exceptions deutsche Texte produzieren. Alternativ kann die heutige Integration Fehler nach Exceptiontyp
und, soweit robust möglich, nach stabiler Struktur lokalisieren.

Eine rein textbasierte Erkennung vieler englischer CPython-Meldungen wäre jedoch fragil. Vorzugswürdig wäre eine
kleine stabile Tabelle häufiger Fehlertypen plus unveränderte Details oder ein lokalisierter Fallbacktext.

## 7. Aufwand und Risiken

Die folgenden Schätzungen sind nur Größenordnungen, keine verbindliche Projektplanung.

### Stufe A: begrenzter Bildungs-Compiler

Unterstützung nur für:

- top-level-Anweisungen, Funktionen und einfache Klassen,
- primitive Werte und Container,
- Schleifen, Bedingungen, einfache Exceptions,
- ausgewählte Standardbibliothek,
- keine beliebigen Imports,
- keine Drittanbieter-Wheels,
- eigene, reduzierte Grafik-API,
- bestehender Pyodide-Fallback.

Aufwand voraussichtlich mindestens mehrere Personenmonate, selbst wenn Parser oder Teile eines vorhandenen
AST-/Compiler-Frameworks verwendet werden. Bis Konsole, Tracebacks, Generatoren und Debugger die heutige Qualität
erreichen, steigt der Aufwand deutlich.

### Stufe B: heutiger Funktionsumfang ohne beliebige Pakete

Für robuste Klassen, Closures, Generatoren, Imports, Module, Debugger, REPL, Test-Runner und einen größeren Teil
der Standardbibliothek ist eher mit **ein bis mehreren Personenjahren** zu rechnen. Wartung und laufende
Abweichungen zur Python-Version kommen hinzu.

### Stufe C: CPython-nahe Kompatibilität plus native Wheels

Diese Stufe ist kein sinnvoll abgegrenztes IDE-Projekt mehr. Sie umfasst einen neuen Python-Interpreter beziehungsweise
eine zweite, Pyodide-ähnliche WASM-Plattform inklusive CPython-ABI. Sie sollte nur verfolgt werden, wenn die
komplette Laufzeit selbst das Produktziel ist.

### Haupt-Risiken

- Ein auf Unterrichtsbeispiele zugeschnittener Compiler wird leicht als „Python“ wahrgenommen, verhält sich aber
  in Randfällen anders.
- Lehrbücher, Lösungsvorlagen und externe Beispiele können Standardbibliothek oder Sprachmerkmale voraussetzen,
  die noch nicht unterstützt sind.
- Neue Python-Versionen führen zu weiterer Nacharbeit.
- Ein eigener Fehlerparser und Typechecker verdoppelt Funktionalität, die basedpyright bereits bietet.
- Die native Paketunterstützung bleibt trotz großem Compileraufwand verloren.
- Performanceverbesserungen müssen gegen zusätzliche dynamische Laufzeitdispatch-Kosten gegengerechnet werden.
- Zwei Laufzeiten parallel zu warten, ist nur dann vertretbar, wenn die Fallback-Regeln einfach und transparent
  sind.

## 8. Empfohlene Roadmap

### 8.1 Sofort: messen und lokalisieren

1. Repräsentative Schul- und Grafikprogramme als kleine Benchmarks festhalten.
2. Worker-Verarbeitung, pygame-Zeichnen, Frameübertragung und Darstellung separat messen.
3. Die häufigsten basedpyright- und Laufzeitfehler lokalisieren, ohne basedpyright zu ersetzen.
4. In der IDE die aktuelle Python-Version, den Ausführungsmodus und den Fallbackstatus sichtbarer machen.

### 8.2 Danach: Grafikbibliotheken schrittweise nach TypeScript

Der vorhandene Vorschlag für `"kind": "javascript"` sollte konkretisiert werden. Geeignete Kandidaten sind:

- `graphics2d`,
- die häufigsten pygame-Funktionen des Schulumfangs,
- Spriteladen,
- Ereignis- und Frameübergabe.

Die Python-API sollte möglichst unverändert bleiben. Intern kann ein Python-Wrapper statt eines kompletten
pygame-Bildes nur Datenbefehle an TypeScript senden. Pakete, die nicht portiert werden, bleiben über Pyodide
verfügbar.

### 8.3 Optional: Fast-Modus für ein klar definiertes Subset

Ein eigener Compiler lohnt sich nur als optionaler Modus, wenn die Benchmarks einen Compilerengpass belegen.
Voraussetzungen:

- klar dokumentierte unterstützte Teilmenge,
- kein `threading`- oder Paketkompatibilitätsversprechen ohne Implementation,
- automatische, unauffällige Umschaltung zu Pyodide bei nicht unterstützten Konstrukten,
- identische Zeilen, Exceptions, Konsole und Debugger-Funktionen,
- dieselben Tests mindestens in beiden Modi,
- messbarer Performancegewinn bei den tatsächlichen Unterrichtsprogrammen.

Eine lohnende erste Scheibe wäre kein vollständiger Python-Compiler, sondern beispielsweise:

- reine numerische Schleifen mit Listen und einfachen Klassen,
- direkter Aufruf der TypeScript-Grafikbibliothek,
- ein minimales Modul- und Funktionsmodell,
- kein allgemeines Import- oder Paketmodell,
- Fallback auf Pyodide für alles andere.

### 8.4 Nicht als erstes tun

- basedpyright komplett ersetzen,
- pytest nachbauen,
- NumPy oder pandas in TypeScript portieren,
- die CPython-C-API emulieren,
- Threading als echtes Python-versprechen anbieten,
- alle Pyodide-Wheels durch JavaScript-Pendants ersetzen.

## 9. Entscheidung

| Ziel | Empfehlung |
| --- | --- |
| Grafik schneller machen | Direkte TypeScript-API und weniger Datenübergabe untersuchen; keinen vollständigen Compiler bauen |
| Nebenläufige Lernprogramme | Begrenzte kooperative Tasks/Aktoren in die IDE-Runtime integrieren |
| Deutsche Fehlermeldungen | basedpyright-Locale beziehungsweise Message-Mapping und häufige Laufzeitfehler lokalisieren |
| Dieselben Python-Programme wie heute | Pyodide beibehalten |
| NumPy/pandas/Matplotlib/pygame/pytest beibehalten | Pyodide beibehalten |
| Einfache, sehr schnelle Python-Schulprogramme | Optionalen Subset-Compiler nur nach Benchmarks und mit Pyodide-Fallback prüfen |
| Vollständige Alternative zu Pyodide | Nicht als Ziel für die Online-IDE empfehlen |

## 10. Externe Referenzen

- Pyodide: [Loading packages](https://pyodide.org/en/stable/usage/loading-packages.html)
- Pyodide: [WebAssembly platform constraints](https://pyodide.org/en/stable/usage/wasm-constraints.html)
- Python Packaging: [Binary distribution format / Wheel](https://packaging.python.org/en/latest/specifications/binary-distribution-format/)
- PEP 783: [Emscripten system ABI for Python wheel packages](https://peps.python.org/pep-0783/)
- Python-Dokumentation: [Import system](https://docs.python.org/3/reference/import.html)
- Python-Dokumentation: [Data model](https://docs.python.org/3/reference/datamodel.html)
- CPython-Dokumentation: [Stable Application Binary Interface](https://docs.python.org/3/c-api/stable.html)
- basedpyright: [Configuration files](https://docs.basedpyright.com/latest/configuration/config-files/)
- basedpyright: [Localization](https://github.com/DetachHead/basedpyright/blob/main/docs/development/localization.md)

Diese Referenzen beantworten die Interop-Grundfragen. Die konkrete Entscheidung für die Online-IDE sollte
zusätzlich durch die unter 5.2 beschriebenen, projektspezifischen Performance- und Kompatibilitätsmessungen
fundiert werden.
