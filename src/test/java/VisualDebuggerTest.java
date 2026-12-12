/**::
 * visualDebugger with a valid configuration (text block) doesn't pause and doesn't print
 * { "expectedOutput": "before after\n" }
 */
print("before ");
int[] numbers = {3, 1, 2};
int i = 0;
visualDebugger("""
    {
      "type": "array",
      "expression": "numbers",
      "indices": [ {"expression": "i"}, {"expression": "j", "dimension": 2} ],
      "temporaryValues": [ {"expression": "t", "caption": "name"} ]
    }
    """);
println("after");


/**::
 * visualDebugger inside methods and with an object graph configuration
 * { "expectedOutput": "ok\n" }
 */
new Tree().show();
println("ok");

class Tree {
    Tree left;
    void show() {
        String definition = "{\"type\": \"objects\", \"maxDepth\": 3, \"startObjects\": [{\"expression\": \"this\", \"color\": \"orange\"}], \"pointers\": []}";
        visualDebugger(definition);
    }
}


/**::
 * Start objects, pointers, indices and temporary values may be given as strings (their expressions)
 * { "expectedOutput": "ok\n" }
 */
Tree tree = new Tree();
Tree current = tree;
visualDebugger("""
    {"type": "objects", "startObjects": ["tree"], "pointers": ["current", {"expression": "tree.left", "color": "red"}]}
    """);
int[] numbers = {3, 1, 2};
int i = 0;
visualDebugger("""
    {"type": "array", "expression": "numbers", "indices": ["i", {"expression": "i + 1"}], "temporaryValues": ["numbers[0]"]}
    """);
println("ok");

class Tree {
    Tree left;
}


/**::
 * Invalid JSON throws an exception
 * { "expectedOutput": "caught\n" }
 */
try {
    visualDebugger("{ \"type\": ");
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
    visualDebugger("{ \"type\": \"tree\" }");
} catch (RuntimeException e) {
    if (e.getMessage().contains("\"tree\"")) println("caught: tree");
}


/**::
 * visualDebugger needs exactly one string
 * { "expectedCompilationErrors": [{"id": "cantFindMethod", "line": 5}] }
 */
visualDebugger(3);
