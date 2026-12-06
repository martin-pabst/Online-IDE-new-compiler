"""::
Console: statements in a stack frame of the paused program (request "execute")
"""
import json
import sys
from ide_inspect import Inspector

def ask(inspector, **request):
    response = json.loads(inspector.handle(json.dumps({"id": 3, **request})))
    assert response["id"] == 3, response
    return response

def f(n):
    total = n * 2
    inspector = Inspector([sys._getframe(), sys._getframe().f_back])

    # the value of an expression is the result
    value = ask(inspector, kind="execute", statement="total + n", frame=0)["variables"][0]
    assert value["value"] == "15" and value["type"] == "int" and value["name"] == "", value

    # statements change the frame's variables, there's no result
    assert ask(inspector, kind="execute", statement="total = 100", frame=0) == {"id": 3}
    assert total == 100, total

    # several statements: the value of the last expression is the result, containers can be expanded
    value = ask(inspector, kind="execute", statement="pair = [n, total]\npair", frame=0)["variables"][0]
    assert value["value"] == "[5, 100]" and value["ref"] > 0, value
    children = ask(inspector, kind="children", ref=value["ref"])["variables"]
    assert [c["value"] for c in children] == ["5", "100"], children

    # None isn't shown (as in python's interactive mode), constants are
    assert ask(inspector, kind="execute", statement="None", frame=0) == {"id": 3}
    assert ask(inspector, kind="execute", statement="'abc'", frame=0)["variables"][0]["value"] == "'abc'"

    # executed in the selected frame: the module's frame doesn't know n
    response = ask(inspector, kind="execute", statement="n", frame=1)
    assert response["error"].startswith("NameError"), response
    assert response["exception"]["type"] == "NameError" and response["exception"]["frames"] == [], response
    return total

assert f(5) == 100

"""::
Console: errors of statements in a stack frame
{ "expectedOutput": "before\n" }
"""
import json
import sys
from ide_inspect import Inspector

def ask(inspector, **request):
    return json.loads(inspector.handle(json.dumps({"id": 1, **request})))

def divide(a, b):
    return a // b

inspector = Inspector([sys._getframe()])
response = ask(inspector, kind="execute", statement="print('before')\ndivide(1, 0)", frame=0)
exception = response["exception"]
assert exception["type"] == "ZeroDivisionError", exception
# the traceback only shows lines of the project's files (line 13 is divide's return statement)
assert [(frame["function"], frame["line"]) for frame in exception["frames"]] == [("divide", 13)], exception
assert exception["file"] == 0 and exception["line"] == 13, exception

response = ask(inspector, kind="execute", statement="1 +", frame=0)
assert response["exception"]["type"] == "SyntaxError" and response["exception"]["file"] is None, response

"""::
Console: requests for the console's namespace (no program running)
"""
import json
from ide_inspect import Inspector, NO_VALUE, execute_statement

namespace = {"__name__": "__main__"}
inspector = Inspector([], namespace)

def ask(**request):
    return json.loads(inspector.handle(json.dumps({"id": 1, **request})))

assert execute_statement("x = 1\ny = [x, 2]", namespace, namespace) is NO_VALUE
assert execute_statement("for i in range(3):\n    x += i", namespace, namespace) is NO_VALUE
assert execute_statement("x * 10", namespace, namespace) == 40

variables = {v["name"]: v for v in ask(kind="frame", frame=0)["variables"]}
assert variables["x"]["value"] == "4" and variables["y"]["ref"] > 0, variables
assert ask(kind="frame", frame=0)["globals"] is None
assert ask(kind="evaluate", expression="x + y[1]", frame=0)["variables"][0]["value"] == "6"
assert ask(kind="set", edit=variables["x"]["edit"], expression="7", frame=0) == {"id": 1}
assert namespace["x"] == 7

value = ask(kind="execute", statement="def double(a):\n    return 2 * a\ndouble(x)", frame=0)["variables"][0]
assert value["value"] == "14", value
assert inspector.describe_result(NO_VALUE) is None and inspector.describe_result(None) is None
