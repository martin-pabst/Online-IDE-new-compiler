# Visual debugger
Create a visual debugger for the online-ide which visualizes object graphs, arrays, ... when the java program or python program is paused or running with low speed (< 20 steps/s). The inspiration for this extension is https://github.com/hediet/vscode-debug-visualizer

## Scope
  * Languages: **Java** and **Python** workspaces. Assembly keeps its current debugger view without tabs.
  * IDE variants: **Online-IDE** (`Main`) and **embedded IDE** (`MainEmbedded`).
  * Re-rendering while the program runs with < 20 steps/s: **Java only** in version 1. Python re-renders only when paused (pause, breakpoint, after step over/into/out).

## GUI
### Location of the new visual debugger
The debugger view is replaced by a tab view (use [TabManager](../../../src/tools/TabManager.ts)) with tabs "Symbolic" (this tab contains the old debugger) and "Visualized" (which contains the new visual debugger).
  * The debugger view keeps its existing visibility behaviour: it replaces the project explorer while a program runs or is paused and disappears when the program ends (`Main.showDebugger`/`hideDebugger`, called by `Interpreter`). So the visual debugger can only be configured and seen during a run.
  * The tab view is created in `switchProgrammingLanguage` for Java and Python only (`getDebuggerType()` "java"/"python").

### GUI of the visual debugger
#### Mockup
Here a quick mockup:
![alt text](visual_debugger_mockup.drawio.png)

#### Parts
From top to bottom you see:
  * A line with a button with caption "@"/"copy" (tooltip "Copy visualizer definition to clipboard"), right-aligned.
  * The label "Visualizer:" and a dropdown to select the visualizer type. Behind this
    * a small settings button (expander) which opens a panel with the visualizer-wide options (see "Visualizer-wide options" below), collapsed by default.
  * One or more lines with datasources containing
    * a dropdown to select the datasource role in the current visualization. The options of this dropdown depend on the selected visualizer type.
    * a datasource expression
    * a small settings button (expander) which opens the per-datasource options `caption` (field identifier, one-line input) and `color` (color picker) where the role supports them (see configuration format), collapsed by default.
    * a garbage bin-button to delete the current line (not visible in the first line)

    Label/role dropdowns, type dropdown/expressions and the settings buttons of the visualizer line and all datasource lines line up in columns.
  * A round plus-button to add more datasources
  * The main panel of the visualizer. It contains the visualization of the data. It scrolls horizontally and vertically if the visualization is larger than the panel.

#### Visualizer-wide options
  * Object graph: `defaultColor`, `captionFieldIdentifier`, `maxDepth`.
  * Array with indices: `caption` (field identifier used for elements that are objects).

#### Functionality
  * If the visualizer type, one of the datasources, their role or their options change, then the main panel is re-rendered.
  * If the button with caption "Copy visualizer definition to clipboard" is clicked then the visualizer definition is converted to a language specific definition that can be pasted into the sourcecode of the java program or python program:
    * Java: a call with a **text block** containing pretty-printed JSON (the Java lexer supports text blocks):
      ```java
      VisualDebugger.configure("""
          {
            "type": "array",
            "expression": "numbers",
            "indices": [ {"expression": "i"}, {"expression": "j"} ],
            "temporaryValues": []
          }
          """);
      ```
    * Python: a call with a dict literal (Python syntax: `True`/`False`/`None`):
      ```python
      VisualDebugger.configure({"type": "array", "expression": "numbers", "indices": [{"expression": "i"}, {"expression": "j"}], "temporaryValues": []})
      ```
    * Optional fields that are not set are omitted.
  * If an expression is clicked with the mouse, a one-line monaco editor is inserted into the DOM and gets keyboard focus. Enter or losing the focus commits the expression, Escape cancels.
    * If the current program is paused, then the editor offers code completion and error-markers based on the current stack frame like the editor in the console tab. Therefore we need a REPL compiler behind it (Java: `JavaRepl.compileForCodeAssistance`/`checkStatement`; Python: the console's pyright-based providers).
    * The editor has syntax highlighting based on the program language of the current workspace.
  * The main panel is also re-rendered
    * after a step-over, step-into or step-out
    * when the program is paused
    * after each step if the program speed is lower than 20 steps/s (Java only, see "Scope")
    * when another frame is selected in the call stack of the "Symbolic" tab
  * Expressions are evaluated in the **frame that is selected in the call stack of the "Symbolic" tab** (that's the top frame after each pause/step).
  * **Evaluation errors** (syntax error, unknown identifier, exception, wrong type for the role): the expression field gets a red border and the error message as tooltip. If a stored reference from an earlier extraction exists (see "Stale references"), it is drawn dimmed; otherwise the item is omitted.
  * When the program ends, the last rendering stays as it is until the debugger view is hidden; the next run starts with an empty main panel (with the same configuration).
  * All texts are bilingual (`lm({"de": ..., "en": ...})`).

#### Persistence
The configuration is kept **in memory for the session only**: it survives program runs, but not a reload of the page. It is not stored in the workspace.

## Visualization (general)
Visualization is split into
  * fetching the data
  * extracting the data
  * visualizing the extracted data
### Fetching the data (`DataFetcher`)
The visual debugger has to be able to fetch data from the current execution context. Therefore we need a language-agnostic interface `DataFetcher` which defines
  * fetching data based on an expression (evaluated in the selected frame)
  * interpreting this data as
    * primitive value (string, int, double, boolean, char)
    * array (1-dimensional or 2-dimensional)
    * object (with fields)
  * fetching element values from an array (based on indices)
  * fetching field values from an object
  * a stable identity for objects/arrays (Java: identity of the JS object, e.g. via `WeakMap`; Python: `id(obj)` together with the kept reference, see "Stale references")
  * the class name of an object and whether its class is declared by the user (vs. library class)
  * the caption of an object (see "Caption rule")

The interface is **asynchronous** (Python fetches via `PythonRuntime.requestDebugInfo` while the program is paused; Java may resolve immediately). The Python fetcher should batch its work (one request per extraction, done in `ide_inspect.py`) instead of one round trip per field.

We need implementations of this interface for
  * java
  * python

#### Stale references (fallback)
Both implementations keep the references of the values of the datasource expressions of the last extraction:
  * Java: the JS objects themselves.
  * Python: strong references inside the worker (e.g. a dict in `ide_inspect.py` keyed by datasource). So the fact that the references live inside the WebWorker doesn't prevent the fallback.

If an expression can't be evaluated (e.g. a local variable out of scope after returning from the method), the extractor uses the stored reference instead and marks the item as stale (drawn dimmed). The references are released when the configuration changes and when the program ends.

### Extracting the data (`DataExtractor`)
For each visualizer type we need a data extractor (interface `DataExtractor`). It gets the list of datasources and a reference to the current fetcher. With this it fetches the data and builds a data structure the `DataVisualizer` (see below) can use. This data structure not only contains the data, but also labels and unique ids.
Each time the `DataExtractor` is invoked, it tries to identify the data-fields of the last run and give these fields the same ids as in the last run. Thus it enables the `DataVisualizer` to render this data at the same location as last time or to render move-animations to the new location.
  * Objects get ids based on their identity (see `DataFetcher`), pointer nodes based on their datasource, array cells based on their position (array identity + indices).

#### Technical details concerning all DataExtractor implementations:
  * The java data extractor recognizes boxed primitive values (Integer, Double, Character, Boolean, ...) and unboxes them. Strings are values, not objects.
  * **Caption rule** (used for array elements, temporary values and object graph nodes), in this order:
    1. if a caption field identifier applies (see the visualizers) and the object has this field: the value of this field
    2. Java: the result of `toString()` if the object's class (or a user superclass) overrides it; Python: `__str__`/`__repr__` if a user class defines it; library objects (e.g. `ArrayList`, `list`): their toString/repr
    3. `"---"` (the class name is not shown; it is obvious from the color and the legend); object graph nodes show their class name instead of `"---"`
  * Invoking `toString()` (Java) runs user code; it is executed synchronously (like hover/watch, `JavaRepl.executeSynchronously`) with a step limit so that an endless loop in `toString()` can't hang the IDE.
  * Caption field identifiers are plain field/attribute names (no expressions, no paths).

### Visualizing the data (`DataVisualizer`)
The `DataVisualizer` gets the data from the `DataExtractor` and renders it. If it had been invoked before and sees data it has seen before (based on the unique ids the `DataExtractor` sets), it tries to animate data-transitions.


## Visualizers
In the first Version, the Visual debugger gets two visualizers: "Object graph with pointers" and "Array with indices"

### Object graph with pointers
This visualizer uses the network renderer of [vis.js](https://visjs.org/) as renderer for this visualizer (npm package `vis-network`, bundled, no CDN).
#### Datasource roles
  * start object (german: "Startobjekt"): The value of this expression is an object that is used as starting point for traversing the object graph
  * pointer (german: "Zeiger"): it is used as starting point for traversing the object graph the same way a start object is used, but it is rendered differently: It's label is the expression itself and it's color is a special "pointer color". The vertex from the pointer to the object it points to is rendered in red. If the pointer's value is null, no vertex from this pointer to an object is rendered.
  * Per-datasource options:
    * `color`: start object: color of **only this object** (the object the expression evaluates to); pointer: color of **only the pointer node** (overrides the pointer color; the edge stays red).
    * `caption`: field identifier for the caption of **only this object** (start object: the object itself; pointer: the object it points to). It overrides `captionFieldIdentifier`.

#### DataExtractor:
  * The DataExtractor traverses the object graph starting by each start object and each pointer.
  * It reads every object's fields, but **not** internal fields of the compiler/runtime, but only fields the user declared in his programs (including fields inherited from user classes). Python: attributes in the instance's `__dict__` (and `__slots__`) of objects whose class is defined in a user file; dunder names are skipped.
  * If a field contains an object reference then the data extractor follows it (deep search). It keeps tracks of all analyzed objects so that it doesn't get in an infinite loop if the object graph is cyclic.
  * Containers are expanded: Java arrays, Lists (`ArrayList`, `LinkedList`, ...) and Maps, Python `list`/`tuple`/`set`/`dict` become a node of their own; their elements/values that are objects get edges to the referenced objects (edge caption = index or key). Strings and boxed primitives are values, not nodes. Other library objects are leaf nodes (caption via toString/repr); they are not traversed.
  * Traversal depth is limited by `maxDepth` (visualizer-wide option; start objects and pointer targets have depth 0). If it is omitted, the depth is unlimited. Objects beyond the limit are not shown; a node where the traversal stopped is marked (e.g. dashed border) as "has more".
  * The DataExtractor generates an object list and a vertex list:
  * The object list contains an entry for each object the data extractor encountered. The entry is a javascript object with fields
    * id (see above)
    * color: the `color` of the start object datasource if it has one; otherwise based on its class (automatic color per class from a fixed palette; if `defaultColor` is given, it is used for all objects without a specific color)
    * caption (caption rule, see above; field identifier: the start object's/pointer's `caption`, otherwise `captionFieldIdentifier`)
    * className (for legend and tooltip)
    * stale (true if it comes from a stored reference)
  * The object list also contains an entry for each datasource with role pointer. It's caption is the pointer's expression, it's color is a special "pointer color" (or the pointer's `color`)
  * The vertex list contains an entry for each reference from an object to another object. Each entry is a javascript object with fields
    * color
    * caption (identifier of the field of the source object that points to the target object; index/key for containers)
  * The vertex list also contains an entry for each datasource with role pointer. It's color is red. It's caption is the empty string "".
  * The DataExtractor stores the references of the start objects and the objects the pointers point at. Therefore if it cannot evaluate a start object expression or a pointer object expression, it uses the value of the last data extraction instead. **This is done for Java and Python** (see "Stale references").

#### Renderer
  * Force-directed (physics) layout. Nodes with known ids keep their position; only new nodes are placed (near their neighbours) and physics settles briefly. The user can drag nodes; dragged positions are kept as long as the node exists.
  * A small legend (colored chips with class names) is shown above or below the graph.
  * Tooltip of a node: class name and its field values.


### Array with indices
This Visualizer can display an array and indices that point to it's elements.
VS Code Debug Visualizer uses a custom-built component as renderer for this visualizer. We have to write one (HTML/SVG, no external library).
#### What counts as array
  * Java: arrays (`int[]`, `String[]`, `int[][]`, ...) and Lists (`ArrayList`, `LinkedList`, any `List<...>`; `List<List<...>>` and arrays of lists are 2-dimensional).
  * Python: `list` and `tuple` (a list of lists/tuples is 2-dimensional). numpy arrays are not supported in version 1.
  * Jagged 2-dimensional arrays are allowed: rows have different lengths, the column header shows the indices of the longest row.

#### Datasource roles
  * array: It's value is the array that is displayed. There's exactly one datasource with this value, so make the role dropdown of the first datasource inactive and set "array" as it's permanent value.
  * index: It's value has type int. It's value is interpreted as index of a one-dimensional array. (Configuration: `dimension` 1 or omitted.) On a 2-dimensional array it is treated like "1st index".
  * 1st index: It's value has type int. It's value is interpreted as first index of a two-dimensional array (row; arrow left of the row). (Configuration: `dimension: 1`.)
  * 2nd index: It's value has type int. It's value is interpreted as second index of a two-dimensional array (column; arrow below the last row). (Configuration: `dimension: 2`.)
  * temporary value: It's a expression whichs value is the copy of an array element's value. Option `caption` (field identifier, if the value is an object).

#### DataExtractor
  * The DataExtractor can cope with one-dimensional arrays and two-dimensional arrays. If the array has more than two dimensions, then it is interpreted as two-dimensional and it's elements are the arrays within.
  * The DataExtractor generates a list or arrays together with their indices.
    * Each array is transformed into a javascript array whose elements have this fields:
      * id (array identity + position)
      * caption:
        * If the element's value is primitive: use it's value as caption.
        * If the element's value is a boxed primitive value (Java): use it's contained primitive value as caption
        * If the elements's value is an object: caption rule (see above) with the field identifier `caption` of the array configuration:
          * If a caption field is defined: use it's value
          * Invoke it's toString()-method if it overrides it (Java) / `__str__`/`__repr__` if it defines it (Python)
          * use "---".
      * value identity (primitive value or object identity), used to detect copies for animations
  * The DataExtractor stores the reference of the array. Therefore if it cannot evaluate an array datasource expression it uses the value of the last data extraction instead. **This is done for Java and Python** (see "Stale references").


#### Renderer
  * Mockup: rendering a 1-dimensional array with indices i and j and temporary values z and t: ![alt text](array_visualizer_1-dimensional.drawio.png)
  * Mockup: rendering a 2-dimensional array with indices k and m (first dimension), indices i and j (second dimension) and temporary values z and t: ![alt text](array_visualizer_2-dimensional.drawio.png)
  * Index cells (blue), element cells (white), temporary values (orange) below the array with their expression as label.
  * Several indices with the same value share the arrow; their labels are listed below each other.
  * Index out of range (e.g. `i == a.length` or `-1`): the arrow is drawn at the virtual position (left of index 0 / right of the last index, resp. above/below the rows) in red with label `i = 8`. Index that is not an int or null: only the label (e.g. `i = null`) in error color, no arrow.
  * Long/wide arrays: fixed cell size, the main panel scrolls horizontally; after rendering it scrolls so that the first index arrow is visible.
  * Before rendering the renderer compares the current data with the data of the last rendering and animates:
    * element → temporary value, temporary value → element: if it's obvious from the previous and current array's elements values and the previous and current temporary values that an array element has been copied to a temporary value or a temporary value has been copied to an array value, then render this as animation (rectangle with value is copied and moves...)
    * element → element (e.g. `a[i] = a[j]`, shifting in insertion sort), same detection.
    * index arrows glide from their old to their new position.
    * elements and temporary values whose value changed without detectable source flash briefly (highlight).
    * "Obvious" means: the target's value changed to v, and exactly one source (element or temporary value) had the value v before the step. Among several candidates, a candidate at a position an index points at is preferred; if it's still ambiguous, no move animation is shown, only the highlight. Objects are compared by identity, primitives by value.


### Configuring visualization by invoking method VisualDebugger.configure(String definition)
In Java and in Python there is a globally visible class `VisualDebugger` with the static method `configure` (formerly a global function `visualDebugger`; a class keeps the global namespace clean when more methods are added). Its parameter is
  * a string in Java. The value of the string is a json-object representing a visual debugger configuration (strict JSON; invalid JSON or an invalid configuration throws an exception with a helpful message).
  * a dictionary representation of a visual debugger configuration in Python (the class is a built-in like `print`, no import needed; pyright gets a stub declaration). The dict is converted to JSON in the worker and sent to the main thread.

Every time the method is invoked, the visual debugger decides whether to reconfigure:
  * If the user has edited the configuration in the GUI **since the program has been started**, the parameter's configuration is compared to the **current GUI configuration**.
  * Otherwise it is compared to the parameter of the **last call** of `VisualDebugger.configure` in this run (the first call of a run is compared to the current GUI configuration).
  * Comparison is structural (JSON with omitted optional fields), not textual.
  * If it is the same, nothing happens.
  * If it is not the same, the visual debugger's current configuration is removed, the visual debugger is configured with the new configuration, and the "Visualized" tab is activated.

`VisualDebugger.configure` doesn't pause the program; it only sets the configuration. It does nothing where no visual debugger is visible (test runner, console without running program).

Configuration format in typescript notation:
```typescript
type VisualDebuggerConfiguration = ArrayWithIndicesConfiguration | ObjectGraphWithPointersConfiguration;

type ArrayWithIndicesConfiguration = {
  type: "array";
  expression: string;
  caption?: string;              // field identifier for elements that are objects
  indices: {expression: string, dimension?: 1 | 2}[];   // dimension omitted = 1
  temporaryValues: {expression: string, caption?: string}[]
}

type ObjectGraphWithPointersConfiguration = {
  type: "objects";
  defaultColor?: string;
  captionFieldIdentifier?: string;   // field identifier used for every object's caption
  maxDepth?: number;                 // omitted = unlimited
  startObjects: {
    expression: string;
    color?: string;                  // color of only this object
    caption?: string;                // field identifier for only this object; overrides captionFieldIdentifier
  }[];
  pointers: {
    expression: string;
    color?: string;                  // color of only the pointer node
    caption?: string;                // field identifier for only the object the pointer points to
  }[];
}
```
Colors are CSS color strings (e.g. `"#ff8000"`, `"orange"`).

Elements of `indices`, `temporaryValues`, `startObjects` and `pointers` may also be strings: a string is the expression of a datasource without options, e.g. `"indices": ["i", {"expression": "j", "dimension": 2}]` or `"startObjects": ["list"], "pointers": ["current", {"expression": "last", "color": "red"}]`. The configuration is normalized to the object form when it is validated, so the GUI and the "copy" button always use objects.

## Summary of decisions (Q&A of 2026-12-12)
| Topic | Decision |
|---|---|
| Languages / variants | Java + Python; Online-IDE + embedded IDE; assembly unchanged |
| `caption` | plain field identifier; per start object/pointer it applies only to that object and overrides `captionFieldIdentifier` |
| `color` | only that object / only the pointer node; other objects colored by class |
| Caption fallback | caption field → overridden toString/`__str__`/`__repr__` → `"---"` (object graph nodes: class name) |
| GUI for caption/color/options | small expander per datasource line and after the visualizer dropdown |
| Containers in object graph | expanded (arrays, lists, maps, dicts); other library objects are leaves |
| Graph size | `maxDepth` option |
| Stale references | in Java and Python |
| Evaluation frame | frame selected in the Symbolic tab's call stack |
| Slow-run updates | Java only; Python only at pauses/steps |
| Array kinds | Java arrays + Lists, Python list/tuple |
| Animations | element↔temporary, element→element, gliding index arrows, change highlight |
| Out-of-range index | red arrow beside the array |
| Long arrays | horizontal scroll |
| Graph layout | physics with stable positions, draggable nodes |
| Persistence | session only |
| Program end | debugger view hides as before; next run starts with an empty panel |
| `VisualDebugger.configure(...)` | compare with GUI if edited since start, else with last call; activates the tab on change |
| Legend | small class legend in the object graph |
| Java copy format | text block |
| Evaluation errors | red border + tooltip; stale value dimmed |
