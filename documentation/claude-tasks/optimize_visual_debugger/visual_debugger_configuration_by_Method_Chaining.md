The visual debugger configuration by VisualDebugger.configure is not userfriendly as you pass a json string without any compile-time verification. Please remove it and add configuration by method chaining instead. So please remove the configure-method from java class VisualDebugger and Python class VisualDebugger and instead add these Methods:

static String VisualDebugger.arrayType = "array";
static String VisualDebugger.objectType = "objectGraph";

static VisualDebugger setType(String type)

static VisualDebugger setArrayExpression(String expression)
static VisualDebugger setArray(Object array)
static VisualDebugger addIndexExpressions(String... expressions)
static VisualDebugger addIndexExpression(String expression, int dimension)
static VisualDebugger addTempValueExpressions(String... expressions)
static VisualDebugger setStartObjectExpression(String expression)
static VisualDebugger setStartObject(Object object)
static VisualDebugger addReferenceExpression(String expression)


  * The methods should return null (Java) or the Class itself (Python) to allow method chaining. 
  * The copy-button in the visual debugger should return a method chaining configuration instead of a json string.
  * The VisualDebugger.configure method should be removed from both Java and Python classes.
  * If the method invoked is not compatible with the current type (array or objectGraph), it should throw an exception.
  * If the parameter value passed to setArray is not an array, it should throw an exception.
  * If the parameter value passed to setStartObject is null or an array, it should throw an exception.

## Implementation notes

* Shared logic: `common/debugger/visual/VisualDebuggerApi.ts` (one `VisualDebuggerApi` per program run: java per interpreter, reset by `resetRuntime`; python in `PythonEngine`, reset per run request). It also generates the source of the "copy" button.
* Semantics: `setType` starts a new, empty configuration. The first call of a run that isn't `setType` starts an empty configuration of the type it needs. The `add...` methods append (an expression that is there already isn't added again); `addIndexExpression` changes the dimension of an existing index (dimension 1 or 2).
* Exceptions (java): method doesn't fit to the current type -> `IllegalStateException`; invalid argument (unknown type, empty/null expression, dimension not 1/2, `setArray` without array, `setStartObject` with null/array) -> `IllegalArgumentException`. Python: `ValueError`; wrong argument types -> `TypeError`.
* Python uses python names: `set_type`, `set_array_expression`, ..., constants `ARRAY_TYPE`, `OBJECT_TYPE`; arrays are lists or tuples.
* `setArray`/`setStartObject`: the datasource gets the expression `PROGRAM_VALUE_EXPRESSION` (shown as "‹value passed by the program›"), the fetcher uses the passed value instead of evaluating it. The values are forgotten at program start and end. Java arrays passed this way lose their static type (parameter type `Object`): e.g. `1.0` of a `double[]` is shown as `1`.
* `setMaxDepth(int maxDepth)` (python: `set_max_depth`): depth limit of the object graph (0: only the start object and the referenced objects themselves); a value < 0 is an invalid argument.
* Not expressible by the api (and therefore missing in the "copy" source): `lock: false`, captions of temporary values.

  