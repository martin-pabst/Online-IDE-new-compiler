"""::
VisualDebugger: method chain for a list doesn't pause and doesn't print, the methods return the class
{"expectedOutput": "before\nafter\n"}
"""
print("before")
numbers = [3, 1, 2]
i = 0
result = (VisualDebugger.set_type(VisualDebugger.ARRAY_TYPE)
          .set_array_expression("numbers")
          .add_index_expressions("i", "i + 1")
          .add_index_expression("j", 2)
          .add_temp_value_expressions("t", "numbers[0]"))
assert result is VisualDebugger
assert VisualDebugger.ARRAY_TYPE == "array" and VisualDebugger.OBJECT_TYPE == "objectGraph"
print("after")

"""::
VisualDebugger: method chain for an object graph; values passed directly
{"expectedOutput": "ok\n"}
"""
import ide_visual

class Tree:
    def __init__(self):
        self.left = None

    def show(self):
        VisualDebugger.set_type(VisualDebugger.OBJECT_TYPE).set_start_object_expression("self").add_reference_expression("self.left")
        VisualDebugger.set_type(VisualDebugger.OBJECT_TYPE).set_start_object(self).add_reference_expression("self.left").set_max_depth(2)

tree = Tree()
tree.show()
assert ide_visual.PROGRAM_VALUES == {"start": tree}
numbers = (3, 1, 2)
VisualDebugger.set_type(VisualDebugger.ARRAY_TYPE).set_array(numbers).add_index_expressions("0")
# set_type forgets the start object
assert ide_visual.PROGRAM_VALUES == {"array": numbers}
VisualDebugger.set_array_expression("numbers")
assert ide_visual.PROGRAM_VALUES == {}
print("ok")

"""::
VisualDebugger: the first method of a run without set_type chooses the type it needs
"""
VisualDebugger.add_reference_expression("p")
try:
    VisualDebugger.set_array_expression("a")
    assert False
except ValueError as error:
    assert "VisualDebugger.set_array_expression" in str(error) and "ARRAY_TYPE" in str(error), str(error)

"""::
VisualDebugger: a method which doesn't fit to the current type raises ValueError
{"expectedError": {"type": "ValueError", "line": 5}}
"""
VisualDebugger.set_type(VisualDebugger.ARRAY_TYPE).set_start_object_expression("a")

"""::
VisualDebugger: invalid arguments raise errors that tell what's wrong
"""
VisualDebugger.set_type(VisualDebugger.ARRAY_TYPE)
for call, error_type, part in [(lambda: VisualDebugger.set_type("tree"), ValueError, '"tree"'),
                               (lambda: VisualDebugger.add_index_expressions("i", " "), ValueError, "2"),
                               (lambda: VisualDebugger.add_index_expression("i", 3), ValueError, "3"),
                               (lambda: VisualDebugger.add_index_expression("i", "2"), TypeError, "dimension"),
                               (lambda: VisualDebugger.set_array_expression(None), TypeError, "str"),
                               (lambda: VisualDebugger.set_array({"a": 1}), TypeError, "list"),
                               (lambda: VisualDebugger.set_start_object(None), ValueError, "None"),
                               (lambda: VisualDebugger.set_start_object([1]), TypeError, "set_array"),
                               (lambda: VisualDebugger.set_max_depth(2), ValueError, "OBJECT_TYPE"),
                               (lambda: VisualDebugger.set_type(VisualDebugger.OBJECT_TYPE).set_max_depth(-1), ValueError, "-1"),
                               (lambda: VisualDebugger.set_max_depth(1.5), TypeError, "int")]:
    try:
        call()
        assert False, part
    except error_type as error:
        assert part in str(error), (part, str(error))

"""::
Visual debugger: values of an array, indices and temporary values in one request
"""
import json
import sys
from ide_inspect import Inspector

def ask(inspector, **request):
    response = json.loads(inspector.handle(json.dumps({"id": 1, "kind": "visualize", "frame": 0, "maxDepth": 2,
                                                       "maxObjects": 100, "reset": False, **request})))
    assert "visual" in response, response
    return response["visual"]

class Person:
    def __init__(self, name, age):
        self.name = name
        self.age = age

    def __str__(self):
        return f"{self.name} ({self.age})"

class Plain:
    __slots__ = ("x",)

    def __init__(self):
        self.x = 1

def f():
    numbers = [12, 8.5, "a", True, None]
    grid = [[1, 2], [3, 4, 5]]
    persons = [Person("Anna", 17), Plain()]
    i = 2
    inspector = Inspector([sys._getframe()])
    visual = ask(inspector, roots=[{"key": "array", "expression": "numbers"}, {"key": "index0", "expression": "i"},
                                   {"key": "index1", "expression": "unknown"}, {"key": "grid", "expression": "grid"},
                                   {"key": "persons", "expression": "persons"}])
    roots = visual["roots"]
    objects = visual["objects"]
    array = objects[roots["array"]["value"]["id"]]
    assert array["kind"] == "list" and array["className"] == "list" and array["expanded"], array
    assert [e.get("text") for e in array["elements"]] == ["12", "8.5", "a", "True", None], array
    assert [e.get("type") for e in array["elements"]] == ["int", "float", "string", "boolean", None], array
    assert roots["index0"]["value"] == {"kind": "primitive", "type": "int", "value": 2, "text": "2"}, roots
    assert "NameError" in roots["index1"]["error"] and not roots["index1"]["stale"], roots

    grid_object = objects[roots["grid"]["value"]["id"]]
    rows = [objects[row["id"]] for row in grid_object["elements"]]
    assert [len(row["elements"]) for row in rows] == [2, 3], rows

    persons_object = objects[roots["persons"]["value"]["id"]]
    anna = objects[persons_object["elements"][0]["id"]]
    assert anna["isUserClass"] and anna["className"] == "Person" and anna["str"] == "Anna (17)", anna
    assert [field["name"] for field in anna["fields"]] == ["name", "age"], anna
    plain = objects[persons_object["elements"][1]["id"]]
    # no __str__/__repr__ of its own: no caption, fields from __slots__
    assert "str" not in plain and plain["fields"] == [{"name": "x", "value": {"kind": "primitive", "type": "int", "value": 1, "text": "1"}}], plain

f()

"""::
Visual debugger: stale references, depth limit and cycles
"""
import json
import sys
from ide_inspect import Inspector
import ide_visual

class Node:
    def __init__(self, value):
        self.value = value
        self.next = None

def ask(frame, **request):
    inspector = Inspector([frame])
    response = json.loads(inspector.handle(json.dumps({"id": 1, "kind": "visualize", "frame": 0, "maxObjects": 100,
                                                       "reset": False, **request})))
    return response["visual"]

def build():
    local = [4, 5]
    a, b = Node(1), Node(2)
    a.next = b
    b.next = a
    graph = ask(sys._getframe(), roots=[{"key": "start0", "expression": "a"}], maxDepth=None)
    assert len(graph["objects"]) == 2, graph
    limited = ask(sys._getframe(), roots=[{"key": "start0", "expression": "a"}], maxDepth=0)
    expanded = [o["expanded"] for o in limited["objects"].values()]
    assert sorted(expanded) == [False, True], limited
    return ask(sys._getframe(), roots=[{"key": "array", "expression": "local"}], maxDepth=2, reset=True)

inside = build()
# local is out of scope: the stored value is used
outside = ask(sys._getframe(), roots=[{"key": "array", "expression": "local"}], maxDepth=2)
assert outside["roots"]["array"]["stale"] and "NameError" in outside["roots"]["array"]["error"], outside
assert outside["roots"]["array"]["value"] == inside["roots"]["array"]["value"], (inside, outside)
released = ask(sys._getframe(), roots=[{"key": "array", "expression": "local"}], maxDepth=2, reset=True)
assert "value" not in released["roots"]["array"], released
ide_visual.release()

"""::
Visual debugger: a locked root keeps the identity of its value, its content is described fresh
"""
import json
import sys
from ide_inspect import Inspector
import ide_visual

def ask(expression, lock=True, **request):
    inspector = Inspector([sys._getframe(1)])
    response = json.loads(inspector.handle(json.dumps({"id": 1, "kind": "visualize", "frame": 0, "maxObjects": 100,
                                                       "maxDepth": None, "reset": False, "keep": [],
                                                       "roots": [{"key": "start", "expression": expression, "lock": lock}],
                                                       **request})))
    visual = response["visual"]
    root = visual["roots"]["start"]
    assert not root["stale"] and "error" not in root, root
    return root["value"]["id"], visual["objects"]

a = [1]
first, _ = ask("a", reset=True)
old = a
old.append(5)
a = [2, 3]
locked, objects = ask("a")
assert locked == first, (locked, first)
assert [e["text"] for e in objects[locked]["elements"]] == ["1", "5"], objects[locked]
unlocked, _ = ask("a", lock=False)
assert unlocked != first
# now the value of the last evaluation is locked; it is kept by a reset with "keep"
assert ask("a")[0] == unlocked
assert ask("a", reset=True, keep=["start"])[0] == unlocked
# another expression: the stored value is dropped
other, objects = ask("[7] + a")
assert [e["text"] for e in objects[other]["elements"]] == ["7", "2", "3"], objects[other]
assert ask("a")[0] == unlocked
# a full reset forgets the stored value
a = [9]
assert ask("a")[0] == unlocked
assert ask("a", reset=True)[0] != unlocked
ide_visual.release()

"""::
Visual debugger: of an identity root ("self") only the identity is fetched, nothing is stored
"""
import json
import sys
from ide_inspect import Inspector
import ide_visual

def ask(frame, roots):
    inspector = Inspector([frame])
    response = json.loads(inspector.handle(json.dumps({"id": 1, "kind": "visualize", "frame": 0, "maxObjects": 100,
                                                       "maxDepth": None, "reset": False, "keep": [], "roots": roots})))
    return response["visual"]

SELF = {"key": "this", "expression": "self", "lock": False, "identityOnly": True}

class Node:
    def __init__(self, value):
        self.value = value
        self.next = None

    def look(self, start):
        return ask(sys._getframe(), [{"key": "start", "expression": start, "lock": False}, SELF])

a = Node(1)
a.next = Node(2)
# self is reachable from the start object: it is described once
visual = a.next.look("a")
self_id = visual["roots"]["this"]["value"]["id"]
assert self_id == visual["objects"][visual["roots"]["start"]["value"]["id"]]["fields"][1]["value"]["id"], visual
assert len(visual["objects"]) == 2, visual
# self alone is not described
visual = a.look("None")
assert visual["roots"]["this"]["value"]["kind"] == "ref" and visual["objects"] == {}, visual
# outside of a method: NameError, no stored value
visual = ask(sys._getframe(), [SELF])
assert "NameError" in visual["roots"]["this"]["error"] and not visual["roots"]["this"]["stale"], visual
assert "value" not in visual["roots"]["this"], visual
assert "this" not in ide_visual.STORED
ide_visual.release()

"""::
Visual debugger: roots with "programValue" take the value passed by the program
"""
import json
import sys
from ide_inspect import Inspector
import ide_visual

def ask(roots):
    inspector = Inspector([sys._getframe(1)])
    response = json.loads(inspector.handle(json.dumps({"id": 1, "kind": "visualize", "frame": 0, "maxObjects": 100,
                                                       "maxDepth": None, "reset": True, "keep": [], "roots": roots})))
    return response["visual"]

ARRAY = {"key": "array", "expression": "«program value»", "lock": True, "programValue": True}
visual = ask([ARRAY])
# no value: PythonDataFetcher shows that it's missing
assert visual["roots"]["array"] == {"stale": False}, visual
VisualDebugger.set_type(VisualDebugger.ARRAY_TYPE).set_array([7, 8])
visual = ask([ARRAY])
array = visual["objects"][visual["roots"]["array"]["value"]["id"]]
assert [e["text"] for e in array["elements"]] == ["7", "8"], array
# a reset forgets stored values, not the values passed by the program
assert "value" in ask([ARRAY])["roots"]["array"]
ide_visual.release()
assert ide_visual.PROGRAM_VALUES == {}

"""::
VisualDebugger is a builtin class, there is no builtin function visualDebugger and no method configure (any more)
"""
import builtins
assert isinstance(VisualDebugger, type) and builtins.VisualDebugger is VisualDebugger
assert not hasattr(builtins, "visualDebugger")
assert not hasattr(VisualDebugger, "configure")

"""::
VisualDebugger: marks of objects (border, ribbons) are delivered with the objects
"""
import gc
import json
import sys
from ide_inspect import Inspector
import ide_visual

def marks(expression):
    """marks of the objects reachable from the expression's value, in the order of the traversal"""
    inspector = Inspector([sys._getframe(1)])
    response = json.loads(inspector.handle(json.dumps({"id": 1, "kind": "visualize", "frame": 0, "maxObjects": 100,
                                                       "maxDepth": None, "reset": True, "keep": [],
                                                       "roots": [{"key": "start", "expression": expression, "lock": False}]})))
    return [o.get("marks") for o in response["visual"]["objects"].values()]

class Node:
    def __init__(self):
        self.next = None

    def __eq__(self, other):
        # marks belong to the identity of an object; objects with __eq__ and without __hash__ can be marked, too
        return True

class Slots:
    __slots__ = ("next",)

# marks of the last program are gone
assert ide_visual.OBJECT_MARKS == {}
assert ide_visual.ARRAY_MARKS == {"borders": {"ranges": [], "cells": {}}, "fills": {"ranges": [], "cells": {}}, "cellMarks": {"borders": {}, "fills": {}}}

a = Node()
a.next = Node()
result = (VisualDebugger.set_object_border(a.next, 0xff0000).add_object_ribbon(a.next, 0xff, VisualDebugger.TOP_LEFT)
          .add_object_ribbon(a.next, 0xff00, VisualDebugger.BOTTOM_RIGHT).add_object_ribbon(a.next, 0xee, "top-left"))
assert result is VisualDebugger
assert marks("a") == [None, {"border": 0xff0000, "ribbons": {"top-left": 0xee, "bottom-right": 0xff00}}], marks("a")
VisualDebugger.remove_object_border(a.next).remove_object_ribbon(a.next, VisualDebugger.TOP_LEFT).remove_object_border(a)
assert marks("a") == [None, {"ribbons": {"bottom-right": 0xff00}}], marks("a")
VisualDebugger.set_object_border(None, 0).add_object_ribbon(None, 0, VisualDebugger.TOP_RIGHT).remove_object_border(None)

# a mark disappears together with its object: another object may get the same id
a.next = None
gc.collect()
assert ide_visual.OBJECT_MARKS == {}

# objects without weak references
items = [Slots()]
VisualDebugger.set_object_border(items, 1).set_object_border(items[0], 2)
assert [m["border"] for m in marks("items")] == [1, 2]
ide_visual.release()
assert len(ide_visual.OBJECT_MARKS) == 2
ide_visual.clear_marks()
assert marks("items") == [None, None]
ide_visual.release()

"""::
VisualDebugger: marks of array elements (border, fill color) belong to ranges of indices
"""
import json
import sys
from ide_inspect import Inspector
import ide_visual

assert ide_visual.OBJECT_MARKS == {}
assert ide_visual.ARRAY_MARKS == {"borders": {"ranges": [], "cells": {}}, "fills": {"ranges": [], "cells": {}}, "cellMarks": {"borders": {}, "fills": {}}}

def colors(kind):
    inspector = Inspector([sys._getframe(1)])
    response = json.loads(inspector.handle(json.dumps({"id": 1, "kind": "visualize", "frame": 0, "maxObjects": 100,
                                                       "maxDepth": None, "reset": True, "keep": [], "roots": []})))
    ranges = response["visual"]["arrayMarks"][kind]["ranges"]
    result = []
    for i in range(7):
        fitting = [r["color"] for r in ranges if r["from"] <= i <= r["to"]]
        assert len(fitting) < 2, ranges
        result.append(fitting[0] if fitting else 0)
    return result

assert VisualDebugger.fill_array_elements(1, 5, 7) is VisualDebugger
assert colors("fills") == [0, 7, 7, 7, 7, 7, 0]
VisualDebugger.fill_array_elements(2, 3, 8).set_array_elements_border(0, 10**12, 9)
assert colors("fills") == [0, 7, 8, 8, 7, 7, 0]
VisualDebugger.remove_fill_from_array_elements(3, 4).remove_border_from_array_elements(-3, 5)
assert colors("fills") == [0, 7, 8, 0, 0, 7, 0]
assert colors("borders") == [0, 0, 0, 0, 0, 0, 9]
VisualDebugger.fill_array_elements(3, 2, 1)
assert colors("fills") == [0, 7, 8, 0, 0, 7, 0]
# cells of two-dimensional lists: marking a row or removing its marks also removes the marks of its cells
cells = lambda kind: ide_visual.ARRAY_MARKS[kind]["cells"]
assert VisualDebugger.fill_array_elements_2d(0, 1, 5).fill_array_elements_2d(1, 0, 6).fill_array_elements_2d(10, 2, 7) is VisualDebugger
VisualDebugger.set_array_elements_border_2d(1, 1, 8).set_array_elements_border_2d(1, 1, 9)
assert cells("fills") == {"0,1": 5, "1,0": 6, "10,2": 7} and cells("borders") == {"1,1": 9}
VisualDebugger.fill_array_elements(1, 2, 1)
assert cells("fills") == {"0,1": 5, "10,2": 7} and cells("borders") == {"1,1": 9}
# a cell loses the color of its row, too (None); cells of rows without color are simply forgotten
VisualDebugger.remove_fill_from_array_elements_2d(1, 3).remove_fill_from_array_elements_2d(10, 2).remove_border_from_array_elements_2d(1, 1)
assert cells("fills") == {"0,1": 5, "1,3": None} and cells("borders") == {}
VisualDebugger.set_array_elements_border_2d(1, 1, 9)
VisualDebugger.remove_fill_from_array_elements(0, 100).remove_border_from_array_elements(1, 1)
assert cells("fills") == {} and cells("borders") == {}
ide_visual.release()

"""::
VisualDebugger: marks with invalid arguments raise errors that tell what's wrong
"""
o = [1]
for call, error_type, part in [(lambda: VisualDebugger.set_object_border(o, -1), ValueError, "-1"),
                               (lambda: VisualDebugger.set_object_border(o, "red"), TypeError, "color has to be an int"),
                               (lambda: VisualDebugger.add_object_ribbon(o, 1, "middle"), ValueError, '"middle"'),
                               (lambda: VisualDebugger.add_object_ribbon(o, 1, None), TypeError, "corner has to be a str"),
                               (lambda: VisualDebugger.remove_object_ribbon(o, "left"), ValueError, "remove_object_ribbon"),
                               (lambda: VisualDebugger.set_array_elements_border(0, 1, 0x1000000), ValueError, "set_array_elements_border"),
                               (lambda: VisualDebugger.fill_array_elements(0, 1.5, 0), TypeError, "index_to"),
                               (lambda: VisualDebugger.fill_array_elements_2d(0, "1", 0), TypeError, "fill_array_elements_2d: index2"),
                               (lambda: VisualDebugger.remove_fill_from_array_elements_2d(0, None), TypeError, "remove_fill_from_array_elements_2d: index2"),
                               (lambda: VisualDebugger.set_array_elements_border_2d(0, 1, -1), ValueError, "set_array_elements_border_2d"),
                               (lambda: VisualDebugger.remove_fill_from_array_elements(True, 1), TypeError, "index_from")]:
    try:
        call()
        assert False, part
    except error_type as error:
        assert part in str(error), (part, str(error))

"""::
VisualDebugger: adjacency matrix with set_array and set_node_names; invalid calls
{"expectedOutput": "ok\n"}
"""
import ide_visual

graph = [[0, 1], [1, 0]]
names = ("A", "B")
assert VisualDebugger.ADJACENCY_MATRIX_TYPE == "adjacencyMatrix"
result = VisualDebugger.set_type(VisualDebugger.ADJACENCY_MATRIX_TYPE).set_array_expression("graph").set_array(graph).set_node_names(names)
assert result is VisualDebugger
assert ide_visual.PROGRAM_VALUES == {"array": graph, "nodeNames": names}, ide_visual.PROGRAM_VALUES
for call, error_type, part in [(lambda: VisualDebugger.set_node_names("AB"), TypeError, "list"),
                               (lambda: VisualDebugger.set_node_names(["A", 1]), TypeError, "int"),
                               (lambda: VisualDebugger.add_index_expressions("i"), ValueError, "ARRAY_TYPE"),
                               (lambda: VisualDebugger.set_type(VisualDebugger.ARRAY_TYPE).set_node_names([]), ValueError, "ADJACENCY_MATRIX_TYPE")]:
    try:
        call()
        assert False, part
    except error_type as error:
        assert part in str(error), (part, str(error))
print("ok")

"""::
Visual debugger: adjacency matrix with infinity and big ints; marks of nodes and edges are independent
"""
import json
import math
import sys
from ide_inspect import Inspector

def f():
    # sys.maxsize is 2**31 - 1 in pyodide; ints beyond 2**53 come as text
    matrix = [[0, 2.5, math.inf], [2 ** 63 - 1, 0, 1], [True, None, 0]]
    (VisualDebugger.fill_array_elements_2d(0, 1, 0xff).fill_array_elements(0, 0, 0xff0000)
     .set_array_elements_border_2d(1, 2, 7).remove_border_from_array_elements_2d(1, 2))
    inspector = Inspector([sys._getframe()])
    response = json.loads(inspector.handle(json.dumps({"id": 1, "kind": "visualize", "frame": 0, "maxDepth": 1, "maxObjects": 100,
                                                       "reset": False, "roots": [{"key": "array", "expression": "matrix"}]})))
    visual = response["visual"]
    objects = visual["objects"]
    rows = [objects[row["id"]]["elements"] for row in objects[visual["roots"]["array"]["value"]["id"]]["elements"]]
    assert rows[0][2] == {"kind": "primitive", "type": "float", "value": "inf", "text": "inf"}, rows[0]
    assert rows[1][0]["value"] == str(2 ** 63 - 1), rows[1]
    assert rows[2][0]["type"] == "boolean" and rows[2][1] == {"kind": "null"}, rows[2]
    # marking the row 0 removed the cell's mark for the array visualizer, not for the edge
    assert visual["arrayMarks"]["fills"] == {"ranges": [{"from": 0, "to": 0, "color": 0xff0000}], "cells": {}}, visual["arrayMarks"]
    assert visual["arrayMarks"]["cellMarks"] == {"borders": {}, "fills": {"0,1": 0xff}}, visual["arrayMarks"]

f()
