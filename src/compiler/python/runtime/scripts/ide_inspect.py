"""Variables, watch expressions and values for the debugger view (PythonDebugger.ts).

While the program is paused, the view sends requests (DebugRequest in PythonProtocol.ts), ide_debugger.py
passes them to the Inspector of the current pause:
- {"kind": "frame", "frame": i}: variables of stack frame i (0: innermost frame)
- {"kind": "children", "ref": r}: elements/attributes of an expandable value
- {"kind": "evaluate", "expression": e, "frame": i}: watch expression, evaluated in stack frame i
- {"kind": "set", "edit": n, "expression": e, "frame": i}: the user changed a value in the view: the value of
  expression e (evaluated in stack frame i) replaces the value at place n

Values are described by a short repr. Containers and objects of the program's own classes get a reference number
(ref > 0): the view requests their children when the user expands them. Values in a place that can get another
value (variable, list element, dict value, attribute) get a number for request "set" (edit > 0) if their short
repr shows the whole value: the user edits this text, so an omission ("...") would end up in the new value.
References and places are valid during one pause.
"""
import itertools
import json
import reprlib
import sys
import types

from ide_base import is_user_file

MAX_CHILDREN = 100

# reprlib marks each omission (of elements, characters or nesting levels) with fillvalue. Reprs of builtin values
# never contain this character, so it shows whether a repr is complete; it is shown as "...".
_OMITTED = "\x00"

_repr = reprlib.Repr(maxlevel=3, maxtuple=10, maxlist=10, maxarray=10, maxdict=10, maxset=10, maxfrozenset=10,
                     maxdeque=10, maxstring=120, maxlong=60, maxother=120, fillvalue=_OMITTED)

# not shown as variables: modules, functions and classes (imports and definitions)
_HIDDEN_TYPES = (types.ModuleType, types.FunctionType, types.BuiltinFunctionType, types.MethodType, type)

_CONTAINERS = (list, tuple, set, frozenset, dict)


def _is_own_object(value) -> bool:
    """Instance of a class defined in the program (its attributes are shown as children)."""
    if isinstance(value, _HIDDEN_TYPES) or not hasattr(value, "__dict__"):
        return False
    module = sys.modules.get(type(value).__module__)
    return type(value).__module__ == "__main__" or is_user_file(getattr(module, "__file__", None) or "")


def _attributes(value) -> dict:
    try:
        return {name: v for name, v in vars(value).items() if not name.startswith("__")}
    except TypeError:
        return {}


def _text(value) -> str:
    return _repr.repr(value).replace(_OMITTED, "...")


def _short(value) -> tuple:
    """Short repr and whether it is complete, i.e. a python expression for the whole value."""
    try:
        if type(value).__repr__ is object.__repr__:
            if _is_own_object(value):
                # Point(x=1, y=2) is more helpful than <__main__.Point object at 0x...>
                fields = ", ".join(f"{name}={_text(v)}" for name, v in _attributes(value).items())
                text = f"{type(value).__name__}({fields})"
                return (text if len(text) <= 200 else text[:197] + "..."), False
            return _text(value), False
        text = _repr.repr(value)
        return text.replace(_OMITTED, "..."), _OMITTED not in text
    except Exception as error:
        return f"<repr failed: {type(error).__name__}>", False


def _visible(name: str, value) -> bool:
    return not name.startswith("__") and not isinstance(value, _HIDDEN_TYPES)


class Inspector:

    def __init__(self, frames: list):
        self.frames = frames        # frames of project files, innermost first
        self.objects = [None]       # ref -> value
        self.places = [None]        # edit -> (container, key, is_attribute): place of a value

    def handle(self, request_json: str) -> str:
        request = {}
        try:
            request = json.loads(request_json)
            kind = request["kind"]
            if kind == "frame":
                response = self._frame(int(request["frame"]))
            elif kind == "children":
                response = {"variables": self._children(int(request["ref"]))}
            elif kind == "evaluate":
                response = self._evaluate(str(request["expression"]), int(request.get("frame", 0)))
            elif kind == "set":
                response = self._set(int(request["edit"]), str(request["expression"]), int(request.get("frame", 0)))
            else:
                response = {"error": f"unknown request {kind}"}
        except Exception as error:
            response = {"error": f"{type(error).__name__}: {error}"}
        response["id"] = request.get("id")
        return json.dumps(response)

    def describe(self, name: str, value, place: tuple = None) -> dict:
        """place: (container, key, is_attribute) if the value can be replaced there"""
        ref = 0
        if (isinstance(value, _CONTAINERS) and len(value) > 0) or (_is_own_object(value) and _attributes(value)):
            self.objects.append(value)
            ref = len(self.objects) - 1
        text, complete = _short(value)
        description = {"name": name, "value": text, "type": type(value).__name__, "ref": ref}
        if place is not None and complete:
            self.places.append(place)
            description["edit"] = len(self.places) - 1
        return description

    def _frame(self, index: int) -> dict:
        frame = self.frames[index]
        if frame.f_code.co_name == "<module>":
            return {"variables": self._namespace(frame.f_globals), "globals": None}
        # since python 3.13 (PEP 667) f_locals of a function frame writes through to the frame's variables
        return {"variables": self._namespace(frame.f_locals), "globals": self._namespace(frame.f_globals)}

    def _namespace(self, namespace) -> list:
        return [self.describe(name, value, (namespace, name, False))
                for name, value in list(namespace.items()) if _visible(name, value)]

    def _children(self, ref: int) -> list:
        value = self.objects[ref]
        if isinstance(value, dict):
            items = ((_text(key), v, (value, key, False)) for key, v in value.items())
            count = len(value)
        elif isinstance(value, (list, tuple)):
            # elements of tuples can't be replaced
            is_list = isinstance(value, list)
            items = ((f"[{index}]", v, (value, index, False) if is_list else None) for index, v in enumerate(value))
            count = len(value)
        elif isinstance(value, (set, frozenset)):
            items = (("", v, None) for v in value)
            count = len(value)
        else:
            attributes = _attributes(value)
            items = ((name, v, (value, name, True)) for name, v in attributes.items())
            count = len(attributes)
        children = [self.describe(name, v, place) for name, v, place in itertools.islice(items, MAX_CHILDREN)]
        if count > MAX_CHILDREN:
            children.append({"name": "", "value": "", "type": "", "ref": 0, "more": count - MAX_CHILDREN})
        return children

    def _evaluate(self, expression: str, frame_index: int) -> dict:
        frame = self.frames[min(frame_index, len(self.frames) - 1)]
        try:
            value = eval(expression, frame.f_globals, frame.f_locals)
        except Exception as error:
            return {"error": f"{type(error).__name__}: {error}"}
        return {"variables": [self.describe(expression, value)]}

    def _set(self, edit: int, expression: str, frame_index: int) -> dict:
        container, key, is_attribute = self.places[edit]
        frame = self.frames[min(frame_index, len(self.frames) - 1)]
        try:
            value = eval(expression, frame.f_globals, frame.f_locals)
            if is_attribute:
                setattr(container, key, value)
            else:
                container[key] = value
        except Exception as error:
            return {"error": f"{type(error).__name__}: {error}"}
        return {}
