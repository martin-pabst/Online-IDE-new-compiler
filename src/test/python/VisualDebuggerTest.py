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
