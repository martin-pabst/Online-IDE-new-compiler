"""Visual debugger of the Online-IDE (see PythonDataFetcher.ts and DataFetcher.ts).

- visualize(): answers the request {"kind": "visualize", ...} of the visual debugger (passed on by ide_inspect.py):
  it evaluates the datasource expressions in the selected stack frame and describes the objects reachable from their
  values (FetchResult in DataFetcher.ts) - everything in one request.
- VisualDebugger: the builtin class with which programs control the visual debugger, e.g.
  VisualDebugger.configure(dict) configures it.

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

import ide_ctl
from ide_base import is_user_file
from ide_inspect import _OMITTED, _repr

MAX_CAPTION = 60
MAX_ELEMENTS = 500

# datasource key -> (expression, value of the expression at the last request)
STORED = {}

_HIDDEN_TYPES = (types.ModuleType, types.FunctionType, types.BuiltinFunctionType, types.MethodType, type)


def release() -> None:
    STORED.clear()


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
    return {"roots": roots, "objects": fetch.objects}


class VisualDebugger:
    """Builtin class (see ide_runner.py): static methods with which programs control the visual debugger of the IDE."""

    @staticmethod
    def configure(definition) -> None:
        """Configures the visual debugger of the IDE (see visual_debugger.md). It doesn't pause the program. An invalid
        configuration raises an error."""
        try:
            text = json.dumps(definition)
        except (TypeError, ValueError) as error:
            raise TypeError(f"VisualDebugger.configure: {error}") from None
        error = ide_ctl.visualDebugger(text)
        if error is not None:
            raise ValueError(str(error))
