# debugger context menu
In the debugger view there's a tree that displays all visible local variables. If you right-click on a node of that tree, i want that a context menu pops up that shows
  * an entry "visualize as array" if the node represents an 1-dim or 2-dim array
  * an entry "visualize as graph" if the node is an object and not an array
  * an entry "visualize as adjaceny matrix" if the node is a 2-dim array with an element-type that can be interpreted as integer number (that is in java: byte, int, long, Byte, Integer, Long)
When the user clicks on the entry , the debug visualizer opens, selects the appropriate visualization and fills in the expression that points to the right-clicked node.
Please ask me questions until you are shure what i need.

## Decisions
  * Java and python, variables and watch expressions.
  * Lists (java: `ArrayList`, `LinkedList`, ...; python: `list`, `tuple`) get "as array" and "as graph".
  * "As adjacency matrix": all types the visualizer supports (integers including short, boolean, float, double and their wrapper classes), also lists of lists.
  * No entries for null, strings, numbers, enum constants and arrays with more than two dimensions (but for their two-dimensional elements).
  * Expressions of the visual debugger may access private and protected fields everywhere (also typed by hand). The console keeps java's rules.
  * If the visualizer is already selected, only its first expression is replaced (indices, references, node names, max. depth stay), otherwise a new configuration starts.
  * The padlock is closed: the visualization stays with the clicked object.
  * Values without an expression get no context menu, e.g. elements of sets, queues and stacks.
