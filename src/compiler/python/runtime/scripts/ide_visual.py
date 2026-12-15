"""Visual debugger of the Online-IDE (see PythonDataFetcher.ts and DataFetcher.ts).

- visualize(): answers the request {"kind": "visualize", ...} of the visual debugger (passed on by ide_inspect.py):
  it evaluates the datasource expressions in the selected stack frame and describes the objects reachable from their
  values (FetchResult in DataFetcher.ts) - everything in one request.
- VisualDebugger: the builtin class with which programs configure the visual debugger by method chaining, e.g.
  VisualDebugger.set_type(VisualDebugger.ARRAY_TYPE).set_array_expression("numbers"), and mark objects and elements of
  the array resp. nodes and edges of the adjacency matrix (borders, fill colors, ribbons, see VisualDebuggerMarks.ts).
  visualize() delivers the marks.

The values of the datasource expressions are kept (STORED): if an expression can't be evaluated any more (e.g. a local
variable after its function has returned), the stored value is shown instead (marked as stale). They are released when
the configuration changes (request with "reset", except the roots in "keep") and when the program ends (release()).
A locked root ("lock": true) isn't evaluated while a value that isn't None is stored for it: it keeps the identity of
its object, the content is described fresh. A stored value whose expression differs from the root's one is dropped.
Of an identity root ("identityOnly": true, e.g. "self") only the identity is needed: its object isn't described (unless
another root reaches it), nothing is stored for it.
"""
import enum
import json
import math
import sys
import types
import weakref

import ide_ctl
from ide_base import is_user_file
from ide_inspect import _OMITTED, _repr

MAX_CAPTION = 60
MAX_ELEMENTS = 500

# datasource key -> (expression, value of the expression at the last request)
STORED = {}

# values the program has passed (VisualDebugger.set_array, set_start_object, set_node_names): datasource key -> value.
# Roots with "programValue" take their value from here instead of evaluating their expression (see FetchRoot.programValue).
PROGRAM_VALUES = {}
# keys of these datasources (see VisualDebuggerApi.ts)
ARRAY_KEY = "array"
START_KEY = "start"
NODE_NAMES_KEY = "nodeNames"

_HIDDEN_TYPES = (types.ModuleType, types.FunctionType, types.BuiltinFunctionType, types.MethodType, type)


def release() -> None:
    STORED.clear()
    PROGRAM_VALUES.clear()


# Marks set by the program, removed when the next one starts (clear_marks). Objects: id(object) -> (reference to the
# object, its ObjectMarks). The reference makes sure that the id isn't reused by another object while the mark exists: a
# weak reference removes the mark together with its object, objects without weak references (e.g. lists) are kept alive.
OBJECT_MARKS = {}
# ArrayMarks: "ranges" of elements {"from", "to" (inclusive), "color"} which don't overlap, "cells" of two-dimensional
# lists whose color differs from the one of their row ("row,column" -> color, None: no color); "cellMarks": colors of
# cells as the methods ..._2d have set them, independent of the rows (edges of the adjacency matrix, see CellMarks)
ARRAY_MARKS = {}


def clear_marks() -> None:
    OBJECT_MARKS.clear()
    ARRAY_MARKS.update({kind: {"ranges": [], "cells": {}} for kind in ("borders", "fills")})
    ARRAY_MARKS["cellMarks"] = {"borders": {}, "fills": {}}


clear_marks()


def _marks_of(value) -> dict:
    """marks of an object that is going to be marked"""
    key = id(value)
    if key not in OBJECT_MARKS:
        try:
            reference = weakref.ref(value, lambda _: OBJECT_MARKS.pop(key, None))
        except TypeError:
            reference = value
        OBJECT_MARKS[key] = (reference, {"ribbons": {}})
    return OBJECT_MARKS[key][1]


def _mark_elements(kind: str, index_from: int, index_to: int, color) -> None:
    """color of the array elements index_from..index_to (None: remove it), like colorElements in VisualDebuggerMarks.ts"""
    if index_from > index_to:
        return
    colors = ARRAY_MARKS[kind]
    # rows lose the colors of their cells
    colors["cells"] = {key: c for key, c in colors["cells"].items() if not index_from <= int(key.split(",")[0]) <= index_to}
    ranges = []
    for r in colors["ranges"]:
        if r["from"] < index_from:
            ranges.append({**r, "to": min(r["to"], index_from - 1)})
        if r["to"] > index_to:
            ranges.append({**r, "from": max(r["from"], index_to + 1)})
    if color is not None:
        ranges.append({"from": index_from, "to": index_to, "color": color})
    colors["ranges"] = ranges


def _shorten(text: str) -> str:
    return text if len(text) <= MAX_CAPTION else text[:MAX_CAPTION - 1] + "…"


def _is_user_class(cls) -> bool:
    module = sys.modules.get(cls.__module__)
    return cls.__module__ == "__main__" or is_user_file(getattr(module, "__file__", None) or "")


def _is_user_object(value) -> bool:
    return not isinstance(value, _HIDDEN_TYPES) and _is_user_class(type(value))


def _defines_str(value) -> bool:
    """__str__ or __repr__ defined by a class of the program (not inherited from a library class)"""
    for cls in type(value).__mro__:
        if cls is object:
            break
        if _is_user_class(cls) and ("__str__" in cls.__dict__ or "__repr__" in cls.__dict__):
            return True
    return False


def _str(value) -> str:
    """str() runs code of the program"""
    try:
        return _shorten(str(value))
    except Exception as error:
        return _shorten(f"⚠ {type(error).__name__}: {error}")


def _repr_text(value) -> str:
    try:
        return _shorten(_repr.repr(value).replace(_OMITTED, "..."))
    except Exception as error:
        return f"<repr failed: {type(error).__name__}>"


def _fields(value) -> list:
    """attributes of an object of the program's own classes (instance dict and slots, no dunder names)"""
    names = []
    try:
        names.extend(name for name in vars(value) if not name.startswith("__"))
    except TypeError:
        pass
    for cls in type(value).__mro__:
        slots = cls.__dict__.get("__slots__", ())
        if isinstance(slots, str):
            slots = (slots,)
        for name in slots:
            if not name.startswith("__") and name not in names and hasattr(value, name):
                names.append(name)
    return names


def _primitive(kind: str, value, text: str) -> dict:
    return {"kind": "primitive", "type": kind, "value": value, "text": text}


class _Fetch:
    """Breadth-first traversal of the objects reachable from the roots: objects get the smallest depth at which they
    are reachable. Objects deeper than max_depth (or beyond max_objects) are described without content."""

    def __init__(self, max_depth, max_objects: int):
        self.max_depth = max_depth
        self.max_objects = max_objects
        self.objects = {}
        self.queue = []
        self.queued = set()
        self.expanded = 0

    def value(self, value, depth: int, describe: bool = True) -> dict:
        """describe False: the object isn't queued for its description (identity roots)"""
        if value is None:
            return {"kind": "null"}
        if isinstance(value, bool):
            return _primitive("boolean", value, str(value))
        if isinstance(value, int):
            return _primitive("int", value if abs(value) < 2 ** 53 else str(value), str(value))
        if isinstance(value, float):
            text = repr(value)
            return _primitive("float", value if math.isfinite(value) else text, text)
        if isinstance(value, str):
            text = _shorten(value)
            return _primitive("string", text, text if text else '""')
        if isinstance(value, enum.Enum) or isinstance(value, complex):
            text = _shorten(str(value))
            return _primitive("other", text, text)
        object_id = f"p{id(value)}"
        if describe and object_id not in self.queued:
            self.queued.add(object_id)
            self.queue.append((value, object_id, depth))
        return {"kind": "ref", "id": object_id}

    def run(self) -> None:
        index = 0
        while index < len(self.queue):
            value, object_id, depth = self.queue[index]
            index += 1
            self.objects[object_id] = self.describe(value, object_id, depth)

    def describe(self, value, object_id: str, depth: int) -> dict:
        expanded = (self.max_depth is None or depth <= self.max_depth) and self.expanded < self.max_objects
        if expanded:
            self.expanded += 1
        description = {"id": object_id, "kind": "object", "className": type(value).__name__, "isUserClass": False,
                       "expanded": expanded}
        if id(value) in OBJECT_MARKS:
            description["marks"] = OBJECT_MARKS[id(value)][1]
        child = depth + 1
        if isinstance(value, (list, tuple)):
            description["kind"] = "list"
            if expanded:
                description["elements"] = [self.value(e, child) for e in value[:MAX_ELEMENTS]]
                description["str"] = _repr_text(value)
        elif isinstance(value, (set, frozenset)):
            description["kind"] = "set"
            if expanded:
                elements = []
                for element in value:
                    if len(elements) >= MAX_ELEMENTS:
                        break
                    elements.append(self.value(element, child))
                description["elements"] = elements
                description["str"] = _repr_text(value)
        elif isinstance(value, dict):
            description["kind"] = "map"
            if expanded:
                entries = []
                for key, v in value.items():
                    if len(entries) >= MAX_ELEMENTS:
                        break
                    entries.append({"key": self.value(key, child), "keyText": _repr_text(key), "value": self.value(v, child)})
                description["entries"] = entries
                description["str"] = _repr_text(value)
        elif _is_user_object(value):
            description["isUserClass"] = True
            if expanded:
                fields = []
                for name in _fields(value):
                    try:
                        fields.append({"name": name, "value": self.value(getattr(value, name), child)})
                    except Exception:
                        pass
                description["fields"] = fields
                if _defines_str(value):
                    description["str"] = _str(value)
        elif expanded:
            # library object: a leaf, described by its repr
            description["str"] = _repr_text(value)
        return description


def visualize(request: dict, globals_: dict, locals_) -> dict:
    """FetchResult (see DataFetcher.ts) for the request "visualize" """
    if request.get("reset"):
        keep = set(request.get("keep") or ())
        for key in [key for key in STORED if key not in keep]:
            del STORED[key]
    max_depth = request.get("maxDepth")
    fetch = _Fetch(None if max_depth is None else int(max_depth), int(request.get("maxObjects", 500)))
    roots = {}
    for root in request["roots"]:
        key = str(root["key"])
        expression = str(root["expression"])
        if root.get("identityOnly"):
            try:
                roots[key] = {"value": fetch.value(eval(expression, globals_, locals_), 0, False), "stale": False}
            except Exception as error:
                roots[key] = {"error": f"{type(error).__name__}: {error}", "stale": False}
            continue
        if root.get("programValue"):
            # no value: PythonDataFetcher reports that the value passed by the program is missing
            roots[key] = {"value": fetch.value(PROGRAM_VALUES[key], 0), "stale": False} if key in PROGRAM_VALUES else {"stale": False}
            continue
        stored = STORED.get(key)
        if stored is not None and stored[0] != expression:
            # the user edited the expression
            del STORED[key]
            stored = None
        if root.get("lock") and stored is not None and stored[1] is not None:
            roots[key] = {"value": fetch.value(stored[1], 0), "stale": False}
            continue
        try:
            value = eval(expression, globals_, locals_)
            STORED[key] = (expression, value)
            roots[key] = {"value": fetch.value(value, 0), "stale": False}
        except Exception as error:
            message = f"{type(error).__name__}: {error}"
            if stored is not None:
                roots[key] = {"value": fetch.value(stored[1], 0), "error": message, "stale": True}
            else:
                roots[key] = {"error": message, "stale": False}
    fetch.run()
    return {"roots": roots, "objects": fetch.objects, "arrayMarks": ARRAY_MARKS}


def _snake_case(name: str) -> str:
    return "".join("_" + c.lower() if c.isupper() else c for c in name.replace("2D", "_2d"))


def _call(method: str, *args) -> None:
    """Passes a call of the configuration api to the engine (VisualDebuggerApi.ts, method name in camel case), which
    hands the new configuration to the visual debugger. Raises ValueError if the call is invalid. Methods that mark
    something are only checked by the engine (color and corner, see checkMarkCall in VisualDebuggerMarks.ts)."""
    error = ide_ctl.visualDebugger(method, json.dumps(args))
    if error is not None:
        raise ValueError(str(error))


def _text(value, method: str, name: str = "expression") -> str:
    if not isinstance(value, str):
        raise TypeError(f"VisualDebugger.{_snake_case(method)}: {name} has to be a str, not {type(value).__name__}.")
    return value


def _int(value, method: str, name: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise TypeError(f"VisualDebugger.{_snake_case(method)}: {name} has to be an int, not {type(value).__name__}.")
    return int(value)


class VisualDebugger:
    """Builtin class (see ide_runner.py): class methods with which programs configure the visual debugger of the IDE by
    method chaining (each method returns the class), e.g.

        VisualDebugger.set_type(VisualDebugger.ARRAY_TYPE).set_array_expression("numbers").add_index_expressions("i", "j")

    The configuration belongs to the program run. A method which doesn't fit to the current visualizer type raises
    ValueError; the first method of a run which isn't set_type chooses the type it needs."""

    ARRAY_TYPE = "array"
    OBJECT_TYPE = "objectGraph"
    ADJACENCY_MATRIX_TYPE = "adjacencyMatrix"
    TOP_LEFT = "top-left"
    TOP_RIGHT = "top-right"
    BOTTOM_LEFT = "bottom-left"
    BOTTOM_RIGHT = "bottom-right"

    @classmethod
    def set_type(cls, visualizer_type: str):
        _call("setType", _text(visualizer_type, "setType", "the type"))
        PROGRAM_VALUES.clear()
        return cls

    @classmethod
    def set_array_expression(cls, expression: str):
        _call("setArrayExpression", _text(expression, "setArrayExpression"))
        PROGRAM_VALUES.pop(ARRAY_KEY, None)
        return cls

    @classmethod
    def set_array(cls, array):
        if not isinstance(array, (list, tuple)):
            raise TypeError(f"VisualDebugger.set_array: the array has to be a list or a tuple, not {type(array).__name__}.")
        _call("setArray")
        PROGRAM_VALUES[ARRAY_KEY] = array
        return cls

    @classmethod
    def add_index_expressions(cls, *expressions: str):
        _call("addIndexExpressions", [_text(e, "addIndexExpressions") for e in expressions])
        return cls

    @classmethod
    def add_index_expression(cls, expression: str, dimension: int):
        if isinstance(dimension, bool) or not isinstance(dimension, int):
            raise TypeError(f"VisualDebugger.add_index_expression: dimension has to be an int, not {type(dimension).__name__}.")
        _call("addIndexExpression", _text(expression, "addIndexExpression"), dimension)
        return cls

    @classmethod
    def add_temp_value_expressions(cls, *expressions: str):
        _call("addTempValueExpressions", [_text(e, "addTempValueExpressions") for e in expressions])
        return cls

    @classmethod
    def set_start_object_expression(cls, expression: str):
        _call("setStartObjectExpression", _text(expression, "setStartObjectExpression"))
        PROGRAM_VALUES.pop(START_KEY, None)
        return cls

    @classmethod
    def set_start_object(cls, start_object):
        if start_object is None:
            raise ValueError("VisualDebugger.set_start_object: the start object must not be None.")
        if isinstance(start_object, (list, tuple)):
            raise TypeError(f"VisualDebugger.set_start_object: the start object must not be a {type(start_object).__name__} "
                            "(use VisualDebugger.set_array for arrays).")
        _call("setStartObject")
        PROGRAM_VALUES[START_KEY] = start_object
        return cls

    @classmethod
    def add_reference_expression(cls, expression: str):
        _call("addReferenceExpression", _text(expression, "addReferenceExpression"))
        return cls

    @classmethod
    def set_node_names(cls, names):
        if not isinstance(names, (list, tuple)):
            raise TypeError(f"VisualDebugger.set_node_names: the names have to be a list or a tuple, not {type(names).__name__}.")
        for name in names:
            if not isinstance(name, str):
                raise TypeError(f"VisualDebugger.set_node_names: the names have to be strings, not {type(name).__name__} ({name!r}).")
        _call("setNodeNames")
        PROGRAM_VALUES[NODE_NAMES_KEY] = names
        return cls

    @classmethod
    def set_max_depth(cls, max_depth: int):
        if isinstance(max_depth, bool) or not isinstance(max_depth, int):
            raise TypeError(f"VisualDebugger.set_max_depth: max_depth has to be an int, not {type(max_depth).__name__}.")
        _call("setMaxDepth", max_depth)
        return cls

    # marks of objects (None: nothing happens) and of array elements

    @classmethod
    def set_object_border(cls, obj, color: int):
        color = _int(color, "setObjectBorder", "color")
        _call("setObjectBorder", color)
        if obj is not None:
            _marks_of(obj)["border"] = color
        return cls

    @classmethod
    def add_object_ribbon(cls, obj, color: int, corner: str):
        color = _int(color, "addObjectRibbon", "color")
        _call("addObjectRibbon", color, _text(corner, "addObjectRibbon", "corner"))
        if obj is not None:
            _marks_of(obj)["ribbons"][corner] = color
        return cls

    @classmethod
    def remove_object_border(cls, obj):
        if id(obj) in OBJECT_MARKS:
            _marks_of(obj).pop("border", None)
        return cls

    @classmethod
    def remove_object_ribbon(cls, obj, corner: str):
        _call("removeObjectRibbon", _text(corner, "removeObjectRibbon", "corner"))
        if id(obj) in OBJECT_MARKS:
            _marks_of(obj)["ribbons"].pop(corner, None)
        return cls

    @classmethod
    def _color_elements(cls, method: str, kind: str, index_from: int, index_to: int, color: int):
        args = [_int(index_from, method, "index_from"), _int(index_to, method, "index_to"), _int(color, method, "color")]
        _call(method, *args)
        _mark_elements(kind, *args)
        return cls

    @classmethod
    def _color_cell(cls, method: str, kind: str, index1: int, index2: int, color: int):
        args = [_int(index1, method, "index1"), _int(index2, method, "index2"), _int(color, method, "color")]
        _call(method, *args)
        ARRAY_MARKS[kind]["cells"][f"{args[0]},{args[1]}"] = args[2]
        ARRAY_MARKS["cellMarks"][kind][f"{args[0]},{args[1]}"] = args[2]
        return cls

    @classmethod
    def _uncolor_cell(cls, method: str, kind: str, index1: int, index2: int):
        row, column = _int(index1, method, "index1"), _int(index2, method, "index2")
        colors = ARRAY_MARKS[kind]
        if any(r["from"] <= row <= r["to"] for r in colors["ranges"]):
            # the row keeps its color
            colors["cells"][f"{row},{column}"] = None
        else:
            colors["cells"].pop(f"{row},{column}", None)
        ARRAY_MARKS["cellMarks"][kind].pop(f"{row},{column}", None)
        return cls

    @classmethod
    def _uncolor_elements(cls, method: str, kind: str, index_from: int, index_to: int):
        _mark_elements(kind, _int(index_from, method, "index_from"), _int(index_to, method, "index_to"), None)
        return cls

    @classmethod
    def set_array_elements_border(cls, index_from: int, index_to: int, color: int):
        return cls._color_elements("setArrayElementsBorder", "borders", index_from, index_to, color)

    @classmethod
    def fill_array_elements(cls, index_from: int, index_to: int, color: int):
        return cls._color_elements("fillArrayElements", "fills", index_from, index_to, color)

    @classmethod
    def set_array_elements_border_2d(cls, index1: int, index2: int, color: int):
        return cls._color_cell("setArrayElementsBorder2D", "borders", index1, index2, color)

    @classmethod
    def fill_array_elements_2d(cls, index1: int, index2: int, color: int):
        return cls._color_cell("fillArrayElements2D", "fills", index1, index2, color)

    @classmethod
    def remove_border_from_array_elements(cls, index_from: int, index_to: int):
        return cls._uncolor_elements("removeBorderFromArrayElements", "borders", index_from, index_to)

    @classmethod
    def remove_fill_from_array_elements(cls, index_from: int, index_to: int):
        return cls._uncolor_elements("removeFillFromArrayElements", "fills", index_from, index_to)

    @classmethod
    def remove_border_from_array_elements_2d(cls, index1: int, index2: int):
        return cls._uncolor_cell("removeBorderFromArrayElements2D", "borders", index1, index2)

    @classmethod
    def remove_fill_from_array_elements_2d(cls, index1: int, index2: int):
        return cls._uncolor_cell("removeFillFromArrayElements2D", "fills", index1, index2)
