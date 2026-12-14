"""::
VisualDebugger.configure with a valid configuration doesn't pause and doesn't print
{"expectedOutput": "before\nafter\n"}
"""
print("before")
numbers = [3, 1, 2]
i = 0
VisualDebugger.configure({"type": "array", "expression": "numbers", "indices": [{"expression": "i"}, {"expression": "j", "dimension": 2}],
                "temporaryValues": [{"expression": "t", "caption": "name"}]})
print("after")

"""::
VisualDebugger.configure: start objects, pointers, indices and temporary values may be given as strings (their expressions)
{"expectedOutput": "ok\n"}
"""
tree = {"left": None}
current = tree
VisualDebugger.configure({"type": "objects", "startObjects": ["tree"], "pointers": ["current", {"expression": "tree", "color": "red"}]})
numbers = [3, 1, 2]
i = 0
VisualDebugger.configure({"type": "array", "expression": "numbers", "indices": ["i", {"expression": "i + 1"}], "temporaryValues": ["numbers[0]"]})
for definition, part in [({"type": "objects", "pointers": [1]}, "pointers[0]"),
                         ({"type": "array", "expression": "numbers", "indices": [None]}, "indices[0]"),
                         ({"type": "array", "expression": "numbers", "temporaryValues": ["t", 2]}, "temporaryValues[1]")]:
    try:
        VisualDebugger.configure(definition)
        assert False, definition
    except ValueError as error:
        assert part in str(error), (part, str(error))
print("ok")

"""::
VisualDebugger.configure: start object with lock, references, array without lock, the former list "startObjects"
{"expectedOutput": "ok\n"}
"""
tree = {"left": None}
numbers = [3, 1, 2]
VisualDebugger.configure({"type": "objects", "startObject": {"expression": "tree", "lock": False}, "pointers": [{"expression": "tree"}]})
VisualDebugger.configure({"type": "array", "expression": "numbers", "lock": False, "indices": ["0"]})
VisualDebugger.configure({"type": "objects", "startObjects": [{"expression": "tree", "color": "red"}], "defaultColor": "blue"})
try:
    VisualDebugger.configure({"type": "array", "expression": "numbers", "lock": 1})
    assert False
except ValueError as error:
    assert "lock" in str(error), str(error)
try:
    VisualDebugger.configure({"type": "objects", "startObject": "tree", "pointers": [{"expression": "tree", "name": "t"}]})
    assert False
except ValueError as error:
    assert "name" in str(error), str(error)
print("ok")

"""::
VisualDebugger.configure with an invalid configuration raises ValueError
{"expectedError": {"type": "ValueError", "line": 5}}
"""
VisualDebugger.configure({"type": "tree"})

"""::
VisualDebugger.configure: error messages tell what's wrong
"""
for definition, part in [({"type": "array"}, "expression"), ({"type": "objects", "startObjects": [{"expression": "a", "colour": "red"}]}, "colour"),
                         ({"type": "objects", "maxDepth": -2}, "maxDepth"), ([1, 2], "")]:
    try:
        VisualDebugger.configure(definition)
        assert False, definition
    except ValueError as error:
        assert part in str(error), (part, str(error))

try:
    VisualDebugger.configure({"type": "array", "expression": object()})
    assert False
except TypeError:
    pass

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
VisualDebugger is a builtin class, there is no builtin function visualDebugger (any more)
"""
import builtins
assert isinstance(VisualDebugger, type) and builtins.VisualDebugger is VisualDebugger
assert not hasattr(builtins, "visualDebugger")
