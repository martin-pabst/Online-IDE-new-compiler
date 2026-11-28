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
