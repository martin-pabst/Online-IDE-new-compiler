# adjacency matrix visualizer
Add an adjacency matrix visualizer as third visualizer to the visual debugger. 
  * The visualizer can be configured via gui (only datasource property) or program
  * Configuration via program:
    * The visualizer can be enabled by calling VisualDebugger.setType("adjacency matrix");
    * The array can be set with VisualDebugger.setArray or VisualDebugger.setArrayExpression.
    * the matrix visualizer  renders mark elements set with VisualDebugger.setArrayElementsBorder and VisualDebugger.fillArrayElements


## DataFetcher
The visualizer has only one kind of datasource expression. It is called matrix. It's value is a 2d matrix of number values. Be a this matrix.
  * a.length is the number of nodes. The nodes are described by their indices 0, ..., n - 1.
  * There's an arrow from node with index n to node with index m if and only if a[n][m] != 0. The value a[n][m] is called the weight of the arrow from the node with index n to the node with index m.
  * If there's at least one entry in a that is not 0 or 1, then the graph is weighted.
  * If there's at least on e pair (n, m) with a[n][m] != a[m][n] then the graph is directed.
  * The data hands this over to the renderer:
    * a list of node objects.
    * a list of entries together with their weights.
    * a boolean value "weighted" which is true if and only if the graph is weighted.
    * a boolean value "directed" which is true if and only if the graph is directed.

### Layout algorithm
  * the nodes are rendered as circles.
  * use elk.js for layout. If you no a better suited layout engine, please suggest it.

### renderer
  * the renderer renders nodes as circles
  * the renderer renders the weights in the middle of the arrows.
  * zoom, panning, ... like the objectgraph renderer
  * if the graph is undirected then edges between nodes have no arrow heads.
  * if there's an edge from a to b and from b to a, then render 
    * two arrows if the have different weights
    * one arrow with arrow heads on each side if both have the same weight.

---

# Additions and clarifications (result of the review, accepted by the author)

## B1. Type, api (Java and Python)
* Type value `"adjacencyMatrix"` (camelCase like `"objectGraph"`), constants `VisualDebugger.adjacencyMatrixType` (java) and `VisualDebugger.ADJACENCY_MATRIX_TYPE` (python). Configuration json: `{"type": "adjacencyMatrix", "expression": ..., "lock"?: false, "nodeNames"?: {"expression": ..., "lock"?: false}}`.
* `setArrayExpression`/`setArray` work with the types array and adjacency matrix; `addIndexExpressions` etc. only with array (`IllegalStateException`/`ValueError` otherwise).
* The matrix datasource has a lock like the array (default: locked).
* Optional second datasource "node names" (array or list; element i names node i, shown instead of the index; missing names: the index). GUI: second line with role "Knotennamen"; program: only `VisualDebugger.setNodeNames(String[] names)` (null: `IllegalArgumentException`), python `VisualDebugger.set_node_names(names)` (list or tuple of str, `TypeError` otherwise). The "copy" button writes the expression of the GUI line as argument: `.setNodeNames(cities)`.

## B2. Values of the matrix
* Entries are numbers (int, long, float, double, boxed or python int/float) or booleans (`true` = edge with weight 1, so a boolean matrix is never weighted). `null`/`None` is no edge; other values (strings, objects) are an error.
* No edge: 0, `false`, `null`, ±infinity, NaN, `Integer.MAX_VALUE`, `Long.MAX_VALUE` (= `Number.MAX_SAFE_INTEGER` in the IDE), 2^63 - 1 (python `sys.maxsize` is 2^31 - 1 in pyodide). These values don't make the graph weighted or directed.
* Arrays and lists (`int[][]`, `ArrayList<ArrayList<Integer>>`, lists of lists) are accepted. Rows that are null and missing entries are no edges, surplus columns are ignored (warning "not square"). At most 100 nodes are shown (warning).
* Self-loops (`a[i][i] != 0`) are drawn as loops pointing away from the node's neighbors.

## B3. Layout (instead of elk.js)
* elk.js is made for layered layouts of hierarchical graphs and would add well over 1 MB to both builds. Instead: own stress majorization (as "neato" of Graphviz), pure and unit-tested (`MatrixGraphLayout.ts`): drawing distance ~ graph-theoretic distance (number of edges; directions and weights are ignored). It starts from a circle (node 0 at the top, clockwise) and from classical multidimensional scaling and takes the better result (the circle if it is about as good). Deterministic.
* Stability: the positions are kept while the number of nodes stays the same (changed edges and weights are just redrawn). When the number changes, the layout starts from the previous positions. Button "arrange" (header of the renderer) computes a new layout from scratch.
* The user can drag nodes freely (no grid); dragged nodes keep their positions in later layouts until the program restarts or "arrange" is clicked.
* Larger nodes (long names) get longer edges.

## B4. Marks
* `setArrayElementsBorder`/`fillArrayElements` (and their remove methods): elements i are nodes i (border and fill color of the circle).
* `setArrayElementsBorder2D(i, j, c)`: the line of edge i -> j in color c (thick); `fillArrayElements2D(i, j, c)`: background of its weight label (a dot in the middle if the graph is unweighted). A merged line (both directions) shows the marks of either direction.
* Unlike the array visualizer, marking a node doesn't remove the marks of the edges leaving it (`ArrayMarks.cellMarks`).

## B5. Renderer
* Header: "directed/undirected, weighted/unweighted", buttons "arrange" and "fit". Errors and warnings below.
* Zoom, pan, pinch, fit like the object graph; tooltips of nodes ("Knoten 3: name") and edges ("A → B: 5").
