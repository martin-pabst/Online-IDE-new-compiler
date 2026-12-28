"""::
Debugger view: variables of a function frame and of the module frame
"""
import json
import sys
from ide_inspect import Inspector

g = "global"

class Point:
    def __init__(self, x, y):
        self.x = x
        self.y = y

def ask(inspector, **request):
    response = json.loads(inspector.handle(json.dumps({"id": 7, **request})))
    assert response["id"] == 7, response
    return response

def f(numbers):
    p = Point(1, 2)
    inspector = Inspector([sys._getframe(), sys._getframe().f_back])

    frame = ask(inspector, kind="frame", frame=0)
    local = {v["name"]: v for v in frame["variables"]}
    assert local["numbers"]["value"] == "[1, 2, 3]" and local["numbers"]["ref"] > 0, local
    assert local["p"]["value"] == "Point(x=1, y=2)" and local["p"]["type"] == "Point" and local["p"]["ref"] > 0, local
    names = [v["name"] for v in frame["globals"]]
    assert "g" in names, names
    # imports, functions and classes aren't shown
    for hidden in ("json", "sys", "Inspector", "Point", "f", "ask", "__name__"):
        assert hidden not in names, names

    module_frame = ask(inspector, kind="frame", frame=1)
    assert module_frame["globals"] is None
    assert "g" in [v["name"] for v in module_frame["variables"]]

f([1, 2, 3])

"""::
Debugger view: children of lists, dicts, sets and objects
"""
import json
import sys
from ide_inspect import Inspector

class Point:
    def __init__(self, x, y):
        self.x = x
        self.y = y

def ask(inspector, **request):
    return json.loads(inspector.handle(json.dumps({"id": 1, **request})))

numbers = [10, 20, 30]
ages = {"anna": 17, "bert": 18}
point = Point(1, [2, 3])
long_list = list(range(150))
empty = []

inspector = Inspector([sys._getframe()])
variables = {v["name"]: v for v in ask(inspector, kind="frame", frame=0)["variables"]}
assert variables["empty"]["ref"] == 0

children = ask(inspector, kind="children", ref=variables["numbers"]["ref"])["variables"]
assert [(c["name"], c["value"]) for c in children] == [("[0]", "10"), ("[1]", "20"), ("[2]", "30")], children

children = ask(inspector, kind="children", ref=variables["ages"]["ref"])["variables"]
assert [(c["name"], c["value"]) for c in children] == [("'anna'", "17"), ("'bert'", "18")], children

children = ask(inspector, kind="children", ref=variables["point"]["ref"])["variables"]
assert [c["name"] for c in children] == ["x", "y"], children
assert children[1]["ref"] > 0, children   # the list in attribute y can be expanded as well

children = ask(inspector, kind="children", ref=variables["long_list"]["ref"])["variables"]
assert len(children) == 101 and children[-1]["more"] == 50, children[-1]

"""::
Debugger view: watch expressions
"""
import json
import sys
from ide_inspect import Inspector

def ask(inspector, **request):
    return json.loads(inspector.handle(json.dumps({"id": 1, **request})))

def f(a):
    b = a * 2
    inspector = Inspector([sys._getframe(), sys._getframe().f_back])
    value = ask(inspector, kind="evaluate", expression="a + b", frame=0)["variables"][0]
    assert value["name"] == "a + b" and value["value"] == "15", value
    # evaluated in the module frame: a and b don't exist there
    error = ask(inspector, kind="evaluate", expression="a + b", frame=1)["error"]
    assert error.startswith("NameError"), error
    error = ask(inspector, kind="evaluate", expression="a +", frame=0)["error"]
    assert error.startswith("SyntaxError"), error

f(5)

"""::
Debugger view: changing values
"""
import json
import sys
from ide_inspect import Inspector

class Point:
    def __init__(self, x, y):
        self.x = x
        self.y = y

def ask(inspector, **request):
    return json.loads(inspector.handle(json.dumps({"id": 1, **request})))

def by_name(variables):
    return {v["name"]: v for v in variables}

counter = 0

def f(n):
    numbers = [1, 2, 3]
    ages = {"anna": 17}
    p = Point(1, 2)
    pair = (1, 2)
    letters = {"a"}
    long_text = "x" * 200
    deep = [[[[1]]]]
    inspector = Inspector([sys._getframe(), sys._getframe().f_back])

    def set_value(description, expression, frame=0):
        return ask(inspector, kind="set", edit=description["edit"], expression=expression, frame=frame)

    frame = ask(inspector, kind="frame", frame=0)
    local = by_name(frame["variables"])

    # the new value is an expression, evaluated in the selected stack frame
    assert set_value(local["n"], "n * 10") == {"id": 1}
    assert n == 50, n
    assert set_value(local["n"], "None") == {"id": 1} and n is None, n
    assert set_value(by_name(frame["globals"])["counter"], "counter + 1") == {"id": 1}
    assert counter == 1, counter

    # list elements, dict values and attributes
    children = ask(inspector, kind="children", ref=local["numbers"]["ref"])["variables"]
    assert set_value(children[1], "'new'") == {"id": 1} and numbers == [1, "new", 3], numbers
    children = ask(inspector, kind="children", ref=local["ages"]["ref"])["variables"]
    assert set_value(children[0], "18") == {"id": 1} and ages == {"anna": 18}, ages
    children = ask(inspector, kind="children", ref=local["p"]["ref"])["variables"]
    assert set_value(children[0], "[1, 2]") == {"id": 1} and p.x == [1, 2], p.x

    # invalid expressions don't change the value
    error = set_value(local["pair"], "undefined_name")["error"]
    assert error.startswith("NameError"), error
    error = set_value(local["pair"], "1 +")["error"]
    assert error.startswith("SyntaxError") and pair == (1, 2), error

    # values shown completely can be replaced as a whole
    assert set_value(local["numbers"], "[]") == {"id": 1} and numbers == [], numbers

    # not editable: own objects as a whole, elements of tuples and sets, values not shown completely,
    # watch expressions
    assert "edit" not in local["p"], local["p"]
    for name in ("pair", "letters"):
        children = ask(inspector, kind="children", ref=local[name]["ref"])["variables"]
        assert all("edit" not in c for c in children), children
    for name in ("long_text", "deep"):
        assert "edit" not in local[name] and "..." in local[name]["value"], local[name]
    assert "edit" not in ask(inspector, kind="evaluate", expression="n", frame=0)["variables"][0]

f(5)

# variables of the module frame
inspector = Inspector([sys._getframe()])
variables = by_name(ask(inspector, kind="frame", frame=0)["variables"])
response = ask(inspector, kind="set", edit=variables["counter"]["edit"], expression="counter + 41", frame=0)
assert response == {"id": 1} and counter == 42, (response, counter)
"""::
Debugger view: visualizers and expressions of values (context menu, visual debugger)
"""
import enum
import json
import sys
from ide_inspect import Inspector

class Color(enum.Enum):
    RED = 1

class Node:
    def __init__(self, value):
        self.value = value
        self.next = None
        self.__secret = [1]

def ask(inspector, **request):
    return json.loads(inspector.handle(json.dumps({"id": 1, **request})))

def by_name(variables):
    return {v["name"]: v for v in variables}

def menu(variable):
    """visualizers and expression, None: no context menu"""
    return (variable["visualizers"], variable["expression"]) if "visualizers" in variable else None

ARRAY = ["array", "objects"]
MATRIX = ["array", "adjacencyMatrix", "objects"]

numbers = [1, 2]
hidden = [5]

def f(hidden):
    matrix = [[0, 1], [1.5, None], None]
    flags = ((True, False), (False, True))
    texts = [["a"]]
    empty = []
    head = Node(1)
    head.next = Node(2)
    table = {"a b": [1], (1, "x"): [2], Color.RED: [3], 7: 7}
    group = {frozenset([1])}
    color = Color.RED
    text = "abc"
    count = 3
    nothing = None
    frame = sys._getframe()
    inspector = Inspector([frame, frame.f_back])

    def children(variable):
        return by_name(ask(inspector, kind="children", ref=variable["ref"])["variables"])

    response = ask(inspector, kind="frame", frame=0)
    local = by_name(response["variables"])
    assert menu(local["matrix"]) == (MATRIX, "matrix"), local["matrix"]
    assert menu(local["flags"]) == (MATRIX, "flags"), local["flags"]
    assert menu(local["texts"]) == (ARRAY, "texts") and menu(local["empty"]) == (ARRAY, "empty")
    for name in ("color", "text", "count", "nothing"):
        assert menu(local[name]) is None, local[name]
    assert menu(children(local["matrix"])["[1]"]) == (ARRAY, "matrix[1]")

    assert menu(local["head"]) == (["objects"], "head")
    fields = children(local["head"])
    assert menu(fields["value"]) is None
    assert menu(fields["next"]) == (["objects"], "head.next")
    secret = children(fields["next"])["_Node__secret"]
    assert menu(secret) == (ARRAY, "head.next._Node__secret"), secret

    entries = children(local["table"])
    assert menu(entries["'a b'"]) == (ARRAY, "table['a b']"), entries
    assert menu(entries["(1, 'x')"]) == (ARRAY, "table[(1, 'x')]"), entries
    # no expression for this key resp. for elements of sets
    assert all(menu(v) is None for name, v in entries.items() if "Color" in name or name == "7"), entries
    assert menu(local["group"]) == (["objects"], "group")
    assert menu(children(local["group"])[""]) is None

    # a local variable hides the global one
    globals_ = by_name(response["globals"])
    assert menu(globals_["numbers"]) == (ARRAY, "numbers")
    assert menu(globals_["hidden"]) == (ARRAY, "globals()['hidden']"), globals_["hidden"]
    assert menu(local["hidden"]) == (ARRAY, "hidden")
    for variable in (globals_["hidden"], secret):
        value = ask(inspector, kind="evaluate", expression=variable["expression"], frame=0)["variables"][0]
        assert value["value"] == variable["value"], value

    # watch expressions and their children
    watch = ask(inspector, kind="evaluate", expression="matrix + [[1]]", frame=0)["variables"][0]
    assert menu(watch) == (MATRIX, "matrix + [[1]]"), watch
    assert menu(children(watch)["[0]"]) == (ARRAY, "(matrix + [[1]])[0]")
    # values of console statements belong to no expression
    assert menu(inspector.describe_result(numbers)) is None

f([6])
