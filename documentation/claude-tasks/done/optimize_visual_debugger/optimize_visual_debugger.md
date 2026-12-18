# Optimize the visual debugger
## both array and object graph visualization
### Lock datasource
For Datasources with type array or start object please add a boolean property `lock` (default value: true) and add control to the UI. The control is a padlock-icon with two states: locked and unlocked.
`lock == true` has the following effects:
  * From one rendering to the next, the value of the datasource is kept. The value of the datasource expression is only evaluated, if the stored value is `undefined` or `null`.
  * When the program is restarted, the stored value is cleared.
## Object graph visualization
The current object graph visualization is quite entangled and the relative position of the objects is often counter-intuitive. Please drop the current layout algorithm/renderer (together with datasource properties "Beschriftung" and "Farbe") and implement the following one:
### DataFetcher
  * The data fetcher fetches all objects starting from the start objects and the reference objects the same way it does now.  
  * Each object is represented as a rounded rectangle and has 16 anchor positions. Each anchor position has a direction. We denote them with compass directions (N, E, S, W, NE, NW, SE, SW, ...). See ![alt text](anchor_positions.drawio.png).
  * Here a list of anchor positions and their directions (right == 0 degrees, up == 90 degrees, left == 180 degrees, down == 270 degrees):
   | anchor position | direction (degrees) |
   |---|---|
   | E | 0 |
   | N | 90 |
   | W | 180 |
   | S | 270 |
   | NE | 45 |
   | NW | 135 | 
   | SE | 315 |
   | SW | 225 |
   | ENE | 22.5 |
   | NNE | 67.5 |
   | NNW | 112.5 |
   | WNW | 157.5 |
   | WSW | 202.5 |
   | SSW | 247.5 |
   | SSE | 292.5 |
   | ESE | 337.5 |
  * For each vertex between two objects it not only stores source and target and the property name, but also the preferred directions/anchor points of the vertex. Depending on the property name there are up to 5 preferred directions. The following table lists the property names and their preferred directions:
| property names | 1st | 2nd | 3rd | 4th | 5th |
|---|---|---|---|---|---|
| right, rechts  | SE  |  SSE  |   | | |
| left, links | SW  | SSW  |   | | |
| next, nächster, nachfolgender, folgender   | E  |  SE | NE | ESE  | ENE  | 
| last, letzter   | W  | SW | NW | WSW  | WNW  | 
| child   | S  |  SW  | SE  | | |
| parent   | N  |  NW  | NE  | | |
| root, wurzel, anfang   | S  |  SSW  | SSE  | | |
| daten, data, inhalt   | S  |  SSW  | SSE  | | |

Each property name that does not contain one of the above keywords is not assigned a preferred direction. In this case, the direction of the vertex is determined freely by the layout algorithm.

In the following, we denote vertices with a preffered direction as "structural vertices".

### Layout algorithm
  * In future releases, the user may choose between different layout algorithms. 
  * The output of the layout algorithm is 
    * a set of coordinates for each object. The coordinates are used by the renderer to place the objects in the visualization.
    * The list of vertices. Each vertex has
      * a source object
      * a target object
      * a property name
      * a source anchor position (for structural vertices)
      * a target anchor position (for structural vertices)
  * Definition of the grid and the objects:
    * Objects are placed in an invisible rectangular grid. The distance of the horizontal and vertical grid lines is called "unit".
    * Objects are represented as rounded rectangles, each with the same fixed size: width = 3 * unit, height = 2 * unit. 
    * The center of the rectangle is the position of the object in the grid. It is located at the intersection of two grid lines.
    * The horizontal distance between two objects is a multiple of 5 units. The vertical distance between two objects is a multiple of 4 units.
    * See this picture: ![alt text](visual_debugger_grid.drawio.png)
  * First step: Placement by structural vertices: 
    * Place the start object in the center of the grid. Traverse all objects in a breadth-first manner starting from the start object, using only structural vertices. 
    * For each structural vertex, place the target object in the preferred direction of the vertex. If the preferred position is already occupied, try the 2nd preferred direction, then the 3rd, and so on. If all preferred positions are occupied, place the target object in a nearby free position in the grid.
  * Second step: Placement by non-structural vertices: 
    * For all objects that have not yet been placed, traverse all objects in a breadth-first manner starting from the start object, using only non-structural vertices. Place each target object in a nearby free position in the grid.
  * Third step: merge vertices
    * If two vertices have the same source and target object, merge them into one vertex. Use one of the property names of the merged vertices as the property name of the new vertex.
    * If there's a vertex from object A to object B and a vertex from object B to object A, merge them into one undirected vertex.

### Renderer
  * Canvas:
    * The rendering is based on a grid (see above). How much pixels one unit corresponds to is determined by the zoom level. 
    * The zoom level can be changed by the user. The default zoom level is automatically set so that all objects are visible.
    * The user can pan the canvas by dragging it with the right mouse button.
  * The renderer should render the object graph based on the coordinates calculated by the layout algorithm.
  * Object rendering:
    * Objects are represented as rounded rectangles with the same fixed size. The object name is displayed in the rectangle.
    * Object captions are truncated if they are too long to fit into the rectangle. The truncation is indicated by an ellipsis ("...").
    * Objects are colored based on their class. There's a legend that shows the color for each class.
  * Vertex rendering:
    * Vertices are represented as arrows between the objects. Undirected vertices are represented as lines without arrowheads. 
    * If the vertex is a structural vertex, the vertex is drawn from the anchor position of the source object to the anchor position of the target object.
    * If the vertex is a non-structural vertex, the vertex is drawn from the edge of the source object to the edge of the target object. The exact position of the vertex on the edge is determined by the layout algorithm.
  * Reference rendering:
    * References are rendered as text only. The text is the reference expression.
    * A reference is displayed in the nearest free position in the grid to the object it refers to.
    * From the reference text to the object it refers to, a dashed red line is drawn. The line is drawn from the edge of the reference text to the edge of the object.

---

# Additions and clarifications (result of the review, accepted by the author)

Terminology: from here on "edge" is used for the connection between two objects (the text above says "vertex"); "object" is a node of the graph.

## A1. Directions and grid cells (P1)
* Each of the 16 directions is mapped by a table to (a) a cell offset and (b) an anchor on the source object.
* The eight 45-degree directions are real cell offsets: E=(+1,0), SE=(+1,+1), S=(0,+1), SW=(-1,+1), W=(-1,0), NW=(-1,-1), N=(0,-1), NE=(+1,-1). One cell step is 5 units horizontally and 4 units vertically.
* The 22.5-degree directions (ENE, ESE, SSE, SSW, WSW, WNW, NNW, NNE) use the cell of the nearest 45-degree direction (ESE/ENE -> E, SSE/SSW -> S, ...). They only differ in the anchor (and thus in the look of the edge). So "right: SE, SSE" means: first try cell SE; if it is occupied, try the cell S (anchor SSE).

## A2. Target anchor (P2)
* The target anchor of a structural edge is the opposite direction of the source anchor (E -> W, SSE -> NNW, ...).
* If the target object already lies somewhere else (e.g. a `parent` edge to an object that was placed earlier), both anchors are chosen from the actual geometry: the pair of anchors facing each other, preferring the structural one if it still fits.

## A3. Subtree placement: Reingold-Tilford-style pass (P3)
* The structural BFS only determines the *structure* (which child lies in which direction). Placing children at the cell offset of A1 would make the subtrees of left and right children collide at deeper levels.
* Therefore the structural placement is done in a Reingold-Tilford-style pass: subtrees (along the structural edges) are placed independently and then shifted apart in multiples of the grid distance (5 units horizontally, 4 units vertically) until their contours don't overlap. The preferred directions still decide on which side of the parent a child (subtree) is put (left/right/below/above ...).
* Objects that are reached more than once (DAGs, cycles) are placed only once, at the first time they are reached; further edges to them are just drawn.

## A4. Property name keywords (P4)
* A property name matches a keyword if it **contains** the keyword as a substring, case-insensitive (`lastName`, `thelastName` and `LAST` match "last"). This is deliberately simple, it also means that e.g. `database` matches "data".
* Additional keywords (besides the ones in the table above):
  | property names | 1st | 2nd | 3rd | 4th | 5th |
  |---|---|---|---|---|---|
  | prev, previous, vorgänger, vorheriger | same as `last` | | | | |
  | first, head, kopf | same as `root` | | | | |
* If a property name contains several keywords (`leftChild` contains left and child), the keyword that appears **first in the name** wins (`leftChild` -> left).

## A5. One BFS (P5)
* Steps 1 and 2 of the layout algorithm are replaced by a single breadth-first traversal. When an object is dequeued, first its structural out-edges are placed (A1/A3), then its non-structural out-edges (nearest free cell, see A8). Every newly placed object is queued and is expanded the same way. So an object that is only reachable via a non-structural edge (e.g. `owner` -> head of a linked list) still gets its structural neighbours placed structurally.

## A6. One start object, references, stability (P6)
* Only **one** start object is allowed. (Consequence: the configuration of the object graph has a single start object datasource instead of a list; the GUI, `validateConfiguration`, the "copy" button source and `VisualDebugger.configure(...)` in java/python have to be adapted. A configuration with several start objects is still read: the first one is used.)
* The user may add any number of references (pointers).
* Order of placement: first the start object and all objects reachable from it; then, for each reference in the order of the configuration, the objects reachable from the referenced object that are not placed yet.
* The referenced object that is not reachable from the start object is put at the free cell nearest to the already placed graph (to the right of its bounding box); the same algorithm then continues from there.
* References are evaluated on every step. A reference whose expression can't be evaluated (e.g. variable out of scope) or whose value is `null` is not rendered. References are **not** locked and have no `lock` property.
* Stability between renderings: positions of the previous rendering are **not** stored (objects are often inserted between existing ones, e.g. into a linked list). Instead the layout is computed from scratch, and then the whole graph is translated so that its center of gravity (mean of the object centers) equals the center of gravity of the previous rendering.
* The translation is by whole grid units (rounded), so that the objects stay on the grid.

## A7. Edge merging and drawing (P7, Q3)
* Edges A->B and B->A are merged into one edge with an arrowhead at both ends.
* Only for pairs of structural edges with opposite meaning (`next`/`last`, `parent`/`child`, `left`...) the merged edge is drawn as a plain line without arrowheads (the direction is obvious from the names).
* Edges with the same source and target are merged into one; the merged edge shows all property names (comma separated) as label.
* Edge labels (Q6): the property name is drawn as small text at the middle of the edge. For structural edges the label is only drawn if the source object has several edges that go into the same direction (otherwise the direction already tells it).

## A8. Non-structural placement, self-loops, edges across objects (P8, Q7)
* "Nearby free position" for a non-structural edge: the free cell nearest to the **source** object (smallest Manhattan distance in cells); ties are broken in favour of the cell below, then to the right. Among cells with the same distance the one whose straight edge crosses the fewest other objects is preferred.
* Self-loops (`n.next = n`) are drawn as a small arc at a corner (e.g. from NE to ENE).
* If a straight edge would run through a third object, it is drawn as a curve around the object.

## A9. Reference labels (P9)
* Reference labels are placed after the layout of all objects is finished, so they never occupy a slot needed by an object.
* The label is placed directly beside the object it refers to (in the 2-unit gap), preferring N, then W, then S, then E. If several references point to the same object they are stacked.

## A10. Interaction (P10, Q9)
* Mouse wheel and pinch: zoom. Pan: right mouse button, left mouse button on the empty background, one-finger drag. The context menu on the canvas is suppressed.
* A "fit" button sets the zoom so that all objects are visible. This is also the default after the program starts.
* Minimum zoom for the automatic zoom is about 40 %: larger graphs are scrolled instead of shrunk until unreadable.
* A truncated caption is shown completely in the tooltip.

## A11. Architecture (P11, Q10)
* The layout is a pure function without DOM: `layout(graph) -> { objects with coordinates, edges with anchors }` behind an interface `GraphLayout`, so that several algorithms can be offered later. It is unit-tested (like the other pure parts of the visual debugger).
* The renderer only draws what the layout delivers.
* The current vis-network based renderer and `EdgeDirections.ts` are deleted completely.

## A12. Lock (P12, Q2)
* `lock` exists for datasources of type array (the array expression) and for the start object. It does not exist for references.
* Default `true`. UI: padlock icon with two states.
* The stored value is the identity of the object (reference), not a copy of its content, so the content is always fetched fresh.
* The stored value is cleared when the program is restarted **and when the user edits the expression text**.
* `lock` is part of the configuration (JSON, validation in `validateConfiguration`, the "copy" button source, `VisualDebugger.configure(...)` of java and python, the pyright stub).

## A13. Object rendering (Q4)
* The rectangle shows, as the object's name: `toString()` if the class has a `toString()` method, else the class name. (Caption rule as in `visual_debugger.md`.)
* If the object has exactly one field of primitive (or boxed primitive/string) type, its value is shown under the name in the rectangle.
* Tooltip (up to 3 lines): class name; value of the primitive field (if there is exactly one); `toString()` value (if present). The tooltip is useful because the text in the rectangle is often truncated.

## A14. Arrays, lists and maps in the object graph (Q5, variant (b))
* An array/list/set is one rectangle (class name or caption); its elements that are objects are placed in a row below it: first element directly below (S), the next ones to the right (E of the previous one). The edges from the array to the elements are structural.
* Maps are rendered as one rectangle (caption/class name as for other objects). The entries are **not** rendered.

## A15. Dragging objects (Q8)
* The user can drag objects to other grid positions (the object snaps to the grid).
* If an object is dropped onto a cell that is occupied by another object, the other objects evade: they are pushed away to the nearest free cells.
* Absolute positions are not stored (see A6). Instead the dragged position is remembered as **relative position to the connected objects**: when object A is dropped, then for every edge that touches A (A -> B, C -> A) an entry `{from, to, property name, relative direction}` is stored, where the relative direction is the direction (one of the 8 cell directions, derived from the cell offset between the two objects after the drop) in which the target lies relative to the source. Objects are identified by their object id.
* At the next layout such an entry is treated like a structural edge with the stored direction (it replaces the preferred direction of the property name, see A1/A3), so the layout reproduces the user's arrangement even though objects were inserted or removed elsewhere.
* If in a later rendering the edge (same source, target and property name) does not exist any more, its entry is removed.
* The entries are cleared when the program is restarted (like the stored values of locked datasources, A12).
