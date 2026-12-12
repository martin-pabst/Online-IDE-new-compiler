"""::
visualDebugger with a valid configuration doesn't pause and doesn't print
{"expectedOutput": "before\nafter\n"}
"""
print("before")
numbers = [3, 1, 2]
i = 0
visualDebugger({"type": "array", "expression": "numbers", "indices": [{"expression": "i"}, {"expression": "j", "dimension": 2}],
                "temporaryValues": [{"expression": "t", "caption": "name"}]})
print("after")

"""::
visualDebugger: start objects, pointers, indices and temporary values may be given as strings (their expressions)
{"expectedOutput": "ok\n"}
"""
tree = {"left": None}
current = tree
visualDebugger({"type": "objects", "startObjects": ["tree"], "pointers": ["current", {"expression": "tree", "color": "red"}]})
numbers = [3, 1, 2]
i = 0
visualDebugger({"type": "array", "expression": "numbers", "indices": ["i", {"expression": "i + 1"}], "temporaryValues": ["numbers[0]"]})
for definition, part in [({"type": "objects", "pointers": [1]}, "pointers[0]"),
                         ({"type": "array", "expression": "numbers", "indices": [None]}, "indices[0]"),
                         ({"type": "array", "expression": "numbers", "temporaryValues": ["t", 2]}, "temporaryValues[1]")]:
    try:
        visualDebugger(definition)
        assert False, definition
    except ValueError as error:
        assert part in str(error), (part, str(error))
print("ok")

"""::
visualDebugger with an invalid configuration raises ValueError
{"expectedError": {"type": "ValueError", "line": 5}}
"""
visualDebugger({"type": "tree"})

"""::
visualDebugger: error messages tell what's wrong
"""
for definition, part in [({"type": "array"}, "expression"), ({"type": "objects", "startObjects": [{"expression": "a", "colour": "red"}]}, "colour"),
                         ({"type": "objects", "maxDepth": -2}, "maxDepth"), ([1, 2], "")]:
    try:
        visualDebugger(definition)
        assert False, definition
    except ValueError as error:
        assert part in str(error), (part, str(error))

try:
    visualDebugger({"type": "array", "expression": object()})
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
