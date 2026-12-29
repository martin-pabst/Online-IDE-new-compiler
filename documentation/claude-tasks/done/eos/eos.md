# EOS as fourth language of the Online-IDE

EOS (Einfache Objektorientierte Sprache, 2004, Delphi) is a small German teaching language: objects, attributes and
methods, drawn immediately in a coordinate system. It is the fourth language next to Java, ByAssembly and Python.

**Status:** implemented (2026-12-29): language, drawing window, editor support, debugger, console, embedded IDE, tests.
Not done: wiki pages (section 8). This file began as the plan and now describes the result. Section 9 lists the decisions.

Sources: `C:\programs_portable\eos` (Delphi sources, `EOS.exe` of 2009 and 2019, manual, 36 example programs). "Observed"
below means: seen while running `EOS.exe` (2019). Everything else about the original comes from reading its sources.

## 1. Summary

- EOS has a lexer, parser, checker and code generator of its own (`src/compiler/eos/`) and produces the same `Step` lists
  as Java. Run, pause, single step, breakpoints, speed control and step fusion come from the common interpreter, the
  debugger view and most of the console are shared with Java.
- The Delphi interpreter was not ported. It executes the source text directly, without syntax tree; its freezes and wrong
  results (section 3) are consequences of that design. The *language* was taken over, not the code.
- The language got three extensions: methods with return values, input (`eingabe`) and text output (`ausgabe`).
- There is one drawing window (canvas 2D) in the graphics area. The speed of drawing isn't limited.
- The server didn't have to be changed.

## 2. The language

### 2.1 Syntax

- Not case-sensitive (`Kreis` = `KREIS`); umlauts and `ß` in identifiers. Keywords and names of the library may also be
  written without umlauts (`fuer`, `fuellfarbe`). No separators between statements: several statements may share a line
  (a `;` between them is tolerated).
- Comments `// ...` and `{ ... }` (over several lines). Strings `'...'` or `"..."` without escapes. Numbers `12`, `1.5`,
  `2e3`.
- `*wiederhole`, `*wenn`, `*solange`, `*für` are one token each; otherwise `*` is the multiplication.

```
program       = { method | statement }
method        = "methode" name [ "(" [ params { ";" params } ] ")" ] [ ":" type ] { statement } "ende"
params        = [ "var" ] name { "," name } ":" type
declaration   = name { "," name } ":" type
statement     = declaration | place ":=" expr | [ place "." ] name "(" [ expr { "," expr } ] ")"
              | "wenn" expr "dann" { statement } [ "sonst" { statement } ] "*wenn"
              | "wiederhole" ( "immer" | expr "mal" | "solange" expr ) { statement } "*wiederhole"
              | "wiederhole" { statement } "*wiederhole" ( "bis" | "solange" ) expr
              | "solange" expr "tue" { statement } "*solange"
              | "für" place { statement } "*für"
              | "return" [ expr ]                                    the value begins in the same line
place         = name { "." name }
expr          = conjunction { "oder" conjunction }
conjunction   = negation { "und" negation }
negation      = "nicht" negation | comparison
comparison    = sum [ ("<" | ">" | "<=" | ">=" | "=" | "<>") sum ]
sum           = product { ("+" | "-") product }
product       = factor { ("*" | "/") factor }
factor        = ("-" | "+") factor | number | string | "wahr" | "falsch" | place | call | "(" expr ")"
```

One ambiguity follows from the missing separators: after `wiederhole` and `*wiederhole`, a `solange` may be the condition
of this loop or a new `solange ... tue` loop. The parser decides by looking for `tue` behind the condition.

### 2.2 Semantics

- **Types:** `Boolean`, `Integer`, `Real`, `Char`, `String` and the classes. A declaration creates the object at once;
  there is no `new`, no `null`, no user-defined class and no array.
- **Declarations** are allowed at the top level and directly inside a method, not inside loops and conditions. Scoping is
  static. Using an object before the program has reached its declaration is a runtime error.
- **Assigning an object copies its state** (`k1 := k`, also `r.füllfarbe := gelb`). Two variables never share an object.
- **Parameters** are passed by value, with `var` by reference. Object parameters are only allowed with `var`.
- **Methods with return value:** `methode quadrat(x: Real): Real return x*x ende`. All types are possible, also classes.
  A path without `return` is a compile error.
- **`für obj ... *für`** is a with-block: names inside are looked up as members of `obj` first, then as variables. It
  may be nested; the innermost object comes first.
- **`wiederhole n mal`:** any Integer expression; 0 and negative numbers skip the body.
- **`und`** binds stronger than `oder`, **`nicht`** weaker than comparisons (`nicht a = b`). The right operand is only
  evaluated if necessary.
- **Conversions:** Integer → Real; `+` concatenates as in Java as soon as one operand is a string. Real → Integer only
  with `round`/`trunc`; geometric parameters of library methods are `Real`. Integer / Integer truncates toward zero.
- **Functions:** `sin cos tan arctan` (degrees), `round` (half to even: `round(2.5)` = 2), `trunc`, `zufall(von, bis)`,
  `ausgabe(value)`, `eingabe(question)`. A program may declare methods with these names.
- **`eingabe`** returns the type which its place needs: assignment, argument, operand, condition, `return`; otherwise
  `String`. Decimal commas, `ja`/`nein` and names of colors (for `Farbe`) are accepted. A wrong entry is asked for again.
- **Constants:** colors, line styles, fill styles, alignments (spelled as in the original, including `gepunktelt`).
- **Window:** if the program declares no `Fenster`, a window opens by itself and shows all figures. Otherwise only what
  `f.zeichne(obj)` has added is shown. A second `Fenster` is a compile error.
- **Runtime errors** with position: division by zero, results outside of the 32-bit range, use before declaration.
- Programs with errors don't start; all errors are shown. Each `.eos` file is a program of its own.

### 2.3 Class library

Every visible attribute `x` also has a method `xSetzen(value)`. The setting `programmingLanguages.EOS.attributeAssignment`
can forbid assignments to attributes (`r.breite := 5`), so that pupils have to use the methods; default: allowed.

| Class | Own members besides the inherited ones |
|---|---|
| Figur (abstract) | `links oben rechts unten breite höhe sichtbar randstärke randart randfarbe`; `verschieben verschiebenNach drehen drehenUm strecken streckenAn eckenSetzen linksObenSetzen rechtsUntenSetzen` |
| Rechteck, Quadrat | `füllfarbe füllart`; Quadrat: `seitenlänge`, no corner methods |
| Kreis, Ellipse | `radius` / `radiusX radiusY`, `mitteX mitteY mittelpunktSetzen` |
| Dreieck | `eckenSetzen(x1,y1,x2,y2,x3,y3) spiegleX spiegleY` |
| Linie | `x1 y1 x2 y2 farbe linienstärke linienart punkt1Setzen punkt2Setzen endpunkteSetzen` |
| Textfeld | `zeileHinzufügen zeilenLöschen groesseAutomatischAnpassen ausrichtungHorizontal ausrichtungVertikal schriftart schriftgröße schriftfarbe durchsichtig` |
| Turtle | `vor zurück linksdrehen rechtsdrehen setzeXY stiftAuf stiftAb allesLöschen aufPunkt vorPunkt farbe linienstärke turtleSichtbar x y kurs` |
| Gruppe | `kopiere(figur)` (copy), `schlucke(figur)` (the original stays connected), `spiegleX spiegleY`; colors and transformations apply to all members |
| Farbe | `rot grün blau setzeRGB` |
| Fenster | `zeichne gitterein gitteraus strichabstand name breite höhe hintergrundfarbe gitterfarbe`; `links oben verschiebe` exist, but don't move anything |

Origin in the center, y axis upwards, grid every 10 units, thick axes. Positive angles turn counterclockwise.

- Positions and lengths of figures (`links oben rechts unten breite höhe`, `seitenlänge`, `radius radiusX radiusY mitteX
  mitteY`, `x1 y1 x2 y2`) are `Real` by default (Integer in the original), because turned or stretched figures rarely have
  whole numbers there. The setting `programmingLanguages.EOS.attributeType` ("Integer" / "Real") switches between both
  (type `Measure` in `EosClassTable`, `setMeasureType`, `EosContext.measure`). As Real they are read rounded to 10 decimal places (`withoutRoundingErrors`), so that comparisons still work
  after turning; internally the values stay exact, so many small rotations or stretchings don't add up errors.
  `schriftgröße`, line widths and the attributes of `Fenster` are Integer.
- A rotated rectangle keeps its own side lengths. Groups and turtles rotate about a fixed pivot. `strecken` and `drehen`
  of a triangle refer to its centroid, `spiegleX`/`spiegleY` to the center of its bounding box.
- The text of a text field rotates and scales with the field.

## 3. What deliberately differs from the original

| Original | New |
|---|---|
| `1/i` with `i` = 0 and `100000*100000` freeze the IDE (observed) | runtime error with position |
| Comparisons with a Real on the right side may be wrong: `x > 2.0` is false for `x` = 3.0 (observed) | correct |
| `und` and `oder` have the same precedence | `und` binds stronger, as in all common languages |
| `wiederhole 0 mal` ends with a runtime error (observed) | body is skipped |
| A called method sees the variables of its caller, although the checker reports an error (observed) | static scoping, as the checker says |
| `kurs` doesn't change with `linksdrehen` (observed) | always the current direction |
| Drawing a local object of a method hangs the IDE when the method ends (observed) | the object stays drawn |
| `methode m` followed directly by `ende` is an error (observed) | allowed |
| `sin(30)` = 0.499999986 (observed) | 0.5 (result rounded to 15 digits) |
| Only the first error is shown, and faulty programs start anyway | all errors are shown; programs with errors don't start |
| Drawing is slow (at most about 600 painted statements per second, computed) | no limit; the speed control slows a program down |
| Several windows | one window |
| Dashed borders only with line width 1 | with every line width |
| Positions and lengths of figures (`breite`, `radius`, `x1`, ...) are Integer | Real (a setting switches back to Integer); `n := r.breite` with `n: Integer` needs `round` (compile error) |
| `links(w)`, `rechts(w)` of the turtle (missing in the class, but used by some old programs) | compile error which names `linksdrehen`/`rechtsdrehen` |

## 4. How EOS fits into the IDE

### 4.1 Compiler: `src/compiler/eos/`

```
EosLanguage.ts          registration with monaco (Monarch grammar), providers, repl, tabs and buttons
EosCompiler.ts          implements Compiler (synchronous, short delay while the user types)
EosModule.ts, EosExecutable.ts, EosNames.ts (case, umlauts, similar names)
types/                  EosTypes, EosClassTable, EosConstants (constants and functions)
lexer/  parser/         EosLexer, EosToken, EosParser, EosAST
checker/                EosChecker (names, types), EosSymbols (variables, methods, symbol table)
codegenerator/          EosCodeGenerator
repl/                   EosRepl, EosReplValuePresenter
monacoproviders/        completion, hover, signature help, definition, references, rename, formatter, symbol marker
runtime/                EosThread (helpers for generated code), EosRuntime (LanguageRuntime), EosScene, EosInput, EosMath
runtime/figures/        the classes of the library: geometry without access to the DOM
runtime/graphics/       EosScreen (GraphicSystem), EosCanvasPainter, Painter (interface), TextMeasurement
language/               messages and documentation (de/en)
```

- **Parser:** builds a syntax tree and continues after errors. Incomplete programs are the normal case while typing, so it
  always makes progress; tests cut the programs at many positions to guard against endless loops.
- **Checker:** first all methods and global variables, then the bodies, because methods may be declared after their use.
  It stores types, symbols and conversions in the syntax tree. The code generator only sees programs without errors.

### 4.2 Code generation

One step per statement; conditions of loops have steps of their own.

- `Code.ts` (labels, jumps, linker) and `Expr.ts` (expressions with code which has to run before them, needed because of
  methods with return values) moved from `java/codegenerator` to `src/compiler/common/codegenerator/`. The old files
  re-export them.
- Global variables are fields (`$f_<name>`) of one program object, which is `this` in the main program and in all methods.
  Parameters and local variables are on the stack, addressed with the same markers as in Java.
- `var` parameters of simple types get an object with property `v` (`EosReference`). Local variables which are passed this
  way are stored in such a box, for global variables and attributes `EosThread.fieldReference` creates a reference.
- Integer operations call helpers of `EosThread` which check for division by zero and the 32-bit range.
- Calls of EOS methods end with `CALL_STEP`; library methods are ordinary TypeScript methods.

### 4.3 Class library: one table

`types/EosClassTable.ts` declares each class once: name, base class, attributes, methods, hidden inherited members,
implementation (e.g. `"randart: Integer lineStyle"`, `"drehenUm(x, y, winkel: Real)"`). Checker, code completion, hover,
signature help and debugger read this table; `xSetzen` methods are derived from the attributes. The texts are in
`language/EosLibraryDocs.ts`. A test compares the table with the implementations.

To add a member: line in the table, property or method in `runtime/figures/` (umlauts replaced: `höhe` → `hoehe`), text in
`EosLibraryDocs.ts`.

### 4.4 Places outside of `src/compiler/eos/`

| Place | Purpose |
|---|---|
| `common/programminglanguage/ProgrammingLanguageData.ts`, `ProgrammingLanguageManager.ts`, `common/module/FileTypeManager.ts` | entry `EOS`, file suffix `eos` |
| `common/repl/InterpreterRepl.ts` | what the consoles of Java and EOS have in common, taken out of `JavaRepl` |
| `common/debugger/Debugger.ts`, `client/main/gui/DebuggerFactory.ts` | type `"eos"`: `JavaDebugger` without the tab "Visualized" |
| `common/BaseSymbolTable.ts`, `common/BaseType.ts`, `common/debugger/*` | the debugger view no longer depends on Java types |
| `client/settings/Settings{Store,Metadata,Messages}.ts` | `programmingLanguages.EOS.enabled` (default "yes"), `programmingLanguages.EOS.attributeAssignment`, `programmingLanguages.EOS.attributeType` (default "Real") |
| `assets/css/eos.css`, `icons.css`, `assets/icons/{dark,light}/` | drawing window, icons |
| `tools/outline/EosOutlineBuilder.ts`, `client/main/gui/OutlineTab.ts` | outline: global variables and methods |
| `client/workspace/EosFileImporter.ts`, `client/main/gui/ImportWorkspaceGUI.ts` | import of `.eos` files (section 6) |
| `client/embedded/MainEmbedded.ts`, `embedded_eos.html` | embedded IDE (`'programmingLanguage': 'EOS'`) and its dev page |
| `client/main/gui/RightDiv.ts` | tabs "Klassen" and "Objekte" (section 6) |
| `client/help/EosApiDoc.ts`, `eos_api_documentation.html` | API reference, generated from the class table, constants and texts; menu "Hilfe" |

EOS has no test runner, disassembler and user libraries, and no class diagram of the workspace: programs can't declare
classes. The tab "Klassen" shows the classes of the library instead.

## 5. Drawing window

- `EosScene` holds what the program draws and works without a screen (tests). `EosScreen` is a `GraphicSystem` in the
  graphics area, created as soon as there is something to see and removed when the next program starts. The last picture
  stays visible after the end of the program.
- Changes only request a frame; the scene is drawn at most once per browser frame. So a program without pauses only shows
  what is there at the time of each frame. To watch how a picture is created, use the speed control.
- Order as in the original: background, grid, axes, figures in the order of `zeichne`, turtles.
- The canvas is scaled to the graphics area and to the device's pixel ratio; EOS coordinates don't change. A title bar
  appears if the window has a name. The IDE shows the coordinates of the mouse pointer.
- Fill styles are canvas patterns with transparent gaps. Line width 0 is drawn 1 pixel wide, as in the original.
- A turtle's trail has a canvas of its own (`TrailLayer`) which only gets the new lines, so long drawings don't slow down.
- `aufPunkt`/`vorPunkt` tell whether a visible figure covers the turtle's position or the point 1 unit ahead. They are
  computed from the geometry, not from pixels as in the original: the result doesn't depend on zoom, antialiasing or the
  time of the last frame. A turtle sees figures, but no turtle's trail.

## 6. Editor, debugger, console

- **Code completion** after `.` (attributes, methods), after `:` (types), otherwise variables, methods, constants and
  statement snippets with their closing keyword. Inside `für`, the members of the object come first. Arguments and values
  with a fixed set of constants (colors, line styles, ...) offer these. Names are also found without umlauts.
- **Indentation:** the closing keywords, `sonst` and `ende` move back while typing; the formatter only changes the
  indentation of lines.
- **Errors** in simple sentences (de/en) with hints where the cause is typical: `=` instead of `:=` and vice versa,
  missing `()`, missing `*wenn`, Real assigned to Integer, names with a similar spelling.
- **Debugger view:** variables of the current method, global variables, watch expressions, call stack. Objects expand to
  their attributes. Style constants are shown as numbers.
- **Console:** statements and terms. While a program is paused, they run in the paused method and can't declare variables;
  afterwards they see the global variables and methods of the last program. Methods and windows can't be declared.
- **Tab "Klassen":** the chosen class as UML box with all attributes and methods, inherited ones included.
- **Tab "Objekte":** the object of the chosen variable with its current values. It follows every step while the program is
  stepped or runs with at most 20 steps/s; at higher speeds it is updated when the program pauses or ends. Variables of
  simple types (Integer, String, ...) aren't listed. In the embedded IDE both tabs need the option `withClassDiagram`.
- **Opening old files:** they are stored in Windows-1252 and begin with `// EOS 1.5 - Programm`. The import decodes them
  (UTF-8 if valid, otherwise Windows-1252) and removes this line.

## 7. Tests

- `src/test/eos/*.eos`: one test file per topic, harness `src/test/EosTestHarness.ts`. The comments of a program say what
  is expected: `//:: title` begins a test, `//> text` is a line of output, `//< text` an entry, `//! id` a compiler error
  or warning in this line, `//!! text` a runtime error in this line. Each program runs with fine and with fused steps.
- `src/test/eos/examples/` + `EosExamples.test.ts`: the original programs. They have to compile and to draw what is
  expected. `links`/`rechts` of the turtle are replaced by `linksdrehen`/`rechtsdrehen` in them. The works of pupils
  aren't in the repository.
- `EosRepl.test.ts` (console; checks every prefix of a statement, as the IDE does while the user types) and
  `EosEditorSupport.test.ts` (completion, signature help, outline, indentation, import, class table against
  implementation, compiler with a workspace).
- `EosDiagrams.test.ts`: tabs "Klassen" and "Objekte", API reference.
- `InterpreterChecks.ts` has the checks of generated code which the harnesses of Java and EOS share.
- The drawings of 24 example programs were compared by eye with captures of the original window, not pixel by pixel.

## 8. Open

- Wiki pages: language, examples.

## 9. Decisions

| | Question | Decision |
|---|---|---|
| D1 | Limit the speed of drawing? | No. Pupils can use the speed control. |
| D2 | Should calculations count for the limit? | No (there is none). |
| D3 | Several windows? | No, one is enough. |
| D4 | What happens to a local object which was drawn when its method ends? | It stays visible. |
| D5 | Static instead of dynamic scoping? | Yes. |
| D6 | Attribute assignment `r.breite := 5` allowed by default? | Yes; a setting forbids it. |
| D7 | Use the works of pupils as tests and examples? | No, they are left out. |
| D8 | Extend the language? | Only methods with return values (`return` as in Java, type after a colon) and input with `eingabe`, whose type follows from the context; output with `ausgabe`, concatenation with `+` as in Java. |
| D9 | Setting `programmingLanguages.EOS.enabled` on by default? | Yes. |
| D10 | `links()`/`rechts()` of the turtle? | Not implemented. |
| D11 | Console? | Yes. |
| D12 | How close to the original? | Not pixel perfect; where the original behaves irritatingly, cleaner. |
