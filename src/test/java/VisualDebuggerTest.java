/**::
 * VisualDebugger: method chain for an array doesn't pause and doesn't print
 * { "expectedOutput": "before after\n" }
 */
print("before ");
int[] numbers = {3, 1, 2};
int i = 0;
VisualDebugger.setType(VisualDebugger.arrayType)
    .setArrayExpression("numbers")
    .addIndexExpressions("i", "i + 1")
    .addIndexExpression("j", 2)
    .addTempValueExpressions("t", "numbers[0]");
println("after");


/**::
 * VisualDebugger: method chain for an object graph, inside a method; values passed directly
 * { "expectedOutput": "ok\n" }
 */
new Tree().show();
int[] numbers = {3, 1, 2};
VisualDebugger.setType(VisualDebugger.arrayType).setArray(numbers).addIndexExpressions("0");
println("ok");

class Tree {
    Tree left;
    void show() {
        VisualDebugger.setType(VisualDebugger.objectType).setStartObjectExpression("this").addReferenceExpression("left");
        VisualDebugger.setType(VisualDebugger.objectType).setStartObject(this).addReferenceExpression("this.left").setMaxDepth(2);
    }
}


/**::
 * VisualDebugger.setMaxDepth: only for object graphs, only values >= 0
 * { "expectedOutput": "array\nnegative\n" }
 */
VisualDebugger.setType(VisualDebugger.objectType).setMaxDepth(0).setMaxDepth(5);
try {
    VisualDebugger.setType(VisualDebugger.arrayType).setMaxDepth(2);
} catch (IllegalStateException e) {
    println("array");
}
try {
    VisualDebugger.setType(VisualDebugger.objectType).setMaxDepth(-1);
} catch (IllegalArgumentException e) {
    if (e.getMessage().contains("-1")) println("negative");
}


/**::
 * VisualDebugger: constants and return value null
 * { "expectedOutput": "ok\n" }
 */
assertEquals("array", VisualDebugger.arrayType, "arrayType");
assertEquals("objectGraph", VisualDebugger.objectType, "objectType");
assertTrue(VisualDebugger.setType(VisualDebugger.objectType) == null, "methods return null");
assertTrue(VisualDebugger.addReferenceExpression("p") == null, "methods return null");
println("ok");


/**::
 * VisualDebugger: the first method of a run without setType chooses the type it needs
 * { "expectedOutput": "caught\n" }
 */
VisualDebugger.setStartObjectExpression("a").addReferenceExpression("b");
try {
    VisualDebugger.setArrayExpression("a");
} catch (IllegalStateException e) {
    println("caught");
}


/**::
 * VisualDebugger: a method which doesn't fit to the current type throws an IllegalStateException
 * { "expectedOutput": "setStartObjectExpression\naddReferenceExpression\naddIndexExpressions\nsetArray\naddTempValueExpressions\n" }
 */
int[] numbers = {1};
VisualDebugger.setType(VisualDebugger.arrayType);
try {
    VisualDebugger.setStartObjectExpression("a");
} catch (IllegalStateException e) {
    if (e.getMessage().contains("objectType")) println("setStartObjectExpression");
}
try {
    VisualDebugger.addReferenceExpression("a");
} catch (IllegalStateException e) {
    println("addReferenceExpression");
}
VisualDebugger.setType(VisualDebugger.objectType);
try {
    VisualDebugger.addIndexExpressions("i");
} catch (IllegalStateException e) {
    if (e.getMessage().contains("arrayType")) println("addIndexExpressions");
}
try {
    VisualDebugger.setArray(numbers);
} catch (IllegalStateException e) {
    println("setArray");
}
try {
    VisualDebugger.setStartObjectExpression("a").addTempValueExpressions("t");
} catch (IllegalStateException e) {
    println("addTempValueExpressions");
}


/**::
 * VisualDebugger: invalid arguments throw an IllegalArgumentException
 * { "expectedOutput": "type\nempty\nnull\ndimension\nnot an array\nnull array\nnull start object\narray as start object\n" }
 */
try {
    VisualDebugger.setType("tree");
} catch (IllegalArgumentException e) {
    if (e.getMessage().contains("\"tree\"")) println("type");
}
try {
    VisualDebugger.setType(VisualDebugger.arrayType).addIndexExpressions("i", " ");
} catch (IllegalArgumentException e) {
    println("empty");
}
try {
    VisualDebugger.setArrayExpression(null);
} catch (IllegalArgumentException e) {
    println("null");
}
try {
    VisualDebugger.addIndexExpression("i", 3);
} catch (IllegalArgumentException e) {
    if (e.getMessage().contains("3")) println("dimension");
}
try {
    VisualDebugger.setArray("abc");
} catch (IllegalArgumentException e) {
    println("not an array");
}
try {
    VisualDebugger.setArray(null);
} catch (IllegalArgumentException e) {
    println("null array");
}
VisualDebugger.setType(VisualDebugger.objectType);
try {
    VisualDebugger.setStartObject(null);
} catch (IllegalArgumentException e) {
    println("null start object");
}
try {
    int[][] grid = new int[2][2];
    VisualDebugger.setStartObject(grid);
} catch (IllegalArgumentException e) {
    println("array as start object");
}


/**::
 * VisualDebugger.configure doesn't exist any more
 * { "expectedCompilationErrors": [{"id": "cantFindMethod", "line": 5}] }
 */
VisualDebugger.configure("{ \"type\": \"array\", \"expression\": \"a\" }");


/**::
 * There is no global function visualDebugger (any more)
 * { "expectedCompilationErrors": [{"id": "cantFindMethod", "line": 5}] }
 */
visualDebugger("{ \"type\": \"array\", \"expression\": \"a\" }");


/**::
 * VisualDebugger: marks of objects and array elements return null (method chaining), null as object is ignored
 * { "expectedOutput": "ok\n" }
 */
int[] numbers = {3, 1, 2};
Mark m = new Mark();
// marks don't choose a visualizer type
VisualDebugger.setObjectBorder(m, 0xff0000).addObjectRibbon(m, 0x00ff00, VisualDebugger.topRight)
    .addObjectRibbon(numbers, 0, "bottom-left").removeObjectBorder(m).removeObjectRibbon(m, VisualDebugger.bottomRight);
VisualDebugger.setType(VisualDebugger.arrayType).setArray(numbers).setArrayElementsBorder(0, 1, 0xffffff)
    .fillArrayElements(2, 100, 255).setArrayElementsBorder2D(0, 1, 255).fillArrayElements2D(-1, 7, 0)
    .removeBorderFromArrayElements2D(0, 1).removeFillFromArrayElements2D(5, -5).removeBorderFromArrayElements(-1, 0).removeFillFromArrayElements(2, 1);
VisualDebugger.setObjectBorder(null, 1).removeObjectBorder(null).addObjectRibbon(m.next, 1, VisualDebugger.topLeft);
assertTrue(VisualDebugger.fillArrayElements(0, 0, 0) == null, "methods return null");
assertEquals("top-left", VisualDebugger.topLeft, "topLeft");
assertEquals("top-right", VisualDebugger.topRight, "topRight");
assertEquals("bottom-left", VisualDebugger.bottomLeft, "bottomLeft");
assertEquals("bottom-right", VisualDebugger.bottomRight, "bottomRight");
println("ok");

class Mark { Mark next; }


/**::
 * VisualDebugger: marks with an invalid color or corner throw an IllegalArgumentException
 * { "expectedOutput": "border\nribbon\ncorner\nfill\n" }
 */
Object o = new Object();
try {
    VisualDebugger.setObjectBorder(o, -1);
} catch (IllegalArgumentException e) {
    if (e.getMessage().contains("-1")) println("border");
}
try {
    VisualDebugger.addObjectRibbon(o, 0xff, "middle");
} catch (IllegalArgumentException e) {
    if (e.getMessage().contains("\"middle\"")) println("ribbon");
}
try {
    VisualDebugger.removeObjectRibbon(o, null);
} catch (IllegalArgumentException e) {
    println("corner");
}
try {
    VisualDebugger.fillArrayElements(0, 1, 0x1000000);
} catch (IllegalArgumentException e) {
    println("fill");
}


/**::
 * VisualDebugger: adjacency matrix with setArrayExpression, setArray and setNodeNames
 * { "expectedOutput": "ok\n" }
 */
assertEquals("adjacencyMatrix", VisualDebugger.adjacencyMatrixType, "adjacencyMatrixType");
int[][] graph = {{0, 1}, {1, 0}};
String[] names = {"A", "B"};
VisualDebugger.setType(VisualDebugger.adjacencyMatrixType).setArrayExpression("graph").setArray(graph).setNodeNames(names);
assertTrue(VisualDebugger.setNodeNames(names) == null, "methods return null");
VisualDebugger.fillArrayElements(0, 0, 0xff0000).setArrayElementsBorder2D(0, 1, 0x00ff00);
println("ok");


/**::
 * VisualDebugger: methods which don't fit to the adjacency matrix; setNodeNames(null)
 * { "expectedOutput": "index\nnames\nnull\n" }
 */
String[] names = {"a"};
try {
    VisualDebugger.setType(VisualDebugger.adjacencyMatrixType).addIndexExpressions("i");
} catch (IllegalStateException e) {
    if (e.getMessage().contains("VisualDebugger.arrayType")) println("index");
}
try {
    VisualDebugger.setType(VisualDebugger.arrayType).setNodeNames(names);
} catch (IllegalStateException e) {
    if (e.getMessage().contains("VisualDebugger.adjacencyMatrixType")) println("names");
}
try {
    VisualDebugger.setType(VisualDebugger.adjacencyMatrixType).setNodeNames(null);
} catch (IllegalArgumentException e) {
    println("null");
}
