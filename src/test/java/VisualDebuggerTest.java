/**::
 * VisualDebugger.configure with a valid configuration (text block) doesn't pause and doesn't print
 * { "expectedOutput": "before after\n" }
 */
print("before ");
int[] numbers = {3, 1, 2};
int i = 0;
VisualDebugger.configure("""
    {
      "type": "array",
      "expression": "numbers",
      "indices": [ {"expression": "i"}, {"expression": "j", "dimension": 2} ],
      "temporaryValues": [ {"expression": "t", "caption": "name"} ]
    }
    """);
println("after");


/**::
 * VisualDebugger.configure inside methods and with an object graph configuration
 * { "expectedOutput": "ok\n" }
 */
new Tree().show();
println("ok");

class Tree {
    Tree left;
    void show() {
        String definition = "{\"type\": \"objects\", \"maxDepth\": 3, \"startObjects\": [{\"expression\": \"this\", \"color\": \"orange\"}], \"pointers\": []}";
        VisualDebugger.configure(definition);
    }
}


/**::
 * Start objects, pointers, indices and temporary values may be given as strings (their expressions)
 * { "expectedOutput": "ok\n" }
 */
Tree tree = new Tree();
Tree current = tree;
VisualDebugger.configure("""
    {"type": "objects", "startObjects": ["tree"], "pointers": ["current", {"expression": "tree.left", "color": "red"}]}
    """);
int[] numbers = {3, 1, 2};
int i = 0;
VisualDebugger.configure("""
    {"type": "array", "expression": "numbers", "indices": ["i", {"expression": "i + 1"}], "temporaryValues": ["numbers[0]"]}
    """);
println("ok");

class Tree {
    Tree left;
}


/**::
 * Start object with lock, references, array without lock; the former list "startObjects" is still read
 * { "expectedOutput": "ok\n" }
 */
Tree tree = new Tree();
VisualDebugger.configure("""
    {"type": "objects", "startObject": {"expression": "tree", "lock": false}, "pointers": [{"expression": "tree.left"}]}
    """);
VisualDebugger.configure("""
    {"type": "objects", "startObject": "tree", "maxDepth": 2, "captionFieldIdentifier": "name"}
    """);
int[] numbers = {3, 1, 2};
VisualDebugger.configure("""
    {"type": "array", "expression": "numbers", "lock": false, "indices": ["0"]}
    """);
VisualDebugger.configure("""
    {"type": "objects", "startObjects": [{"expression": "tree", "color": "red"}, "tree.left"], "defaultColor": "blue"}
    """);
println("ok");

class Tree {
    Tree left;
    String name = "root";
}


/**::
 * "lock" has to be true or false; references have no "name"
 * { "expectedOutput": "caught\ncaught\n" }
 */
try {
    VisualDebugger.configure("{\"type\": \"array\", \"expression\": \"a\", \"lock\": \"yes\"}");
} catch (RuntimeException e) {
    if (e.getMessage().contains("lock")) println("caught");
}
try {
    VisualDebugger.configure("{\"type\": \"objects\", \"startObject\": \"a\", \"pointers\": [{\"expression\": \"b\", \"name\": \"c\"}]}");
} catch (RuntimeException e) {
    if (e.getMessage().contains("name")) println("caught");
}


/**::
 * Invalid JSON throws an exception
 * { "expectedOutput": "caught\n" }
 */
try {
    VisualDebugger.configure("{ \"type\": ");
    println("not caught");
} catch (RuntimeException e) {
    assertTrue(e.getMessage().length() > 0, "message of the exception");
    println("caught");
}


/**::
 * Invalid configuration throws an exception
 * { "expectedOutput": "caught: tree\n" }
 */
try {
    VisualDebugger.configure("{ \"type\": \"tree\" }");
} catch (RuntimeException e) {
    if (e.getMessage().contains("\"tree\"")) println("caught: tree");
}


/**::
 * VisualDebugger.configure needs exactly one string
 * { "expectedCompilationErrors": [{"id": "cantFindMethod", "line": 5}] }
 */
VisualDebugger.configure(3);


/**::
 * There is no global function visualDebugger (any more): VisualDebugger.configure has to be used
 * { "expectedCompilationErrors": [{"id": "cantFindMethod", "line": 5}] }
 */
visualDebugger("{ \"type\": \"array\", \"expression\": \"a\" }");
