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
