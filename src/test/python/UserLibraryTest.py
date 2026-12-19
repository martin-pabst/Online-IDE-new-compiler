""":: 
Classes and functions of a user library are imported from its package
{ "expectedOutput": "2\ngraph with 2 nodes\n" }
"""
from geometry import Graph, describe
from geometry.util import double

g = Graph()
g.add("a")
g.add("b")
print(g.size())
print(describe(g))
assert double(4) == 8

#:: library geometry/__init__.py
from .graph import Graph

def describe(graph):
    return "graph with " + str(graph.size()) + " nodes"

#:: library geometry/graph.py
class Graph:
    def __init__(self):
        self.nodes = []

    def add(self, node):
        self.nodes.append(node)

    def size(self):
        return len(self.nodes)

#:: library geometry/util.py
def double(x):
    return 2 * x

""":: 
Errors inside of library code: the traceback shows the library file
{ "expectedError": { "type": "ValueError", "line": 8 }, "expectedTraceback": "mylib/checks.py\" (Bibliothek)" }
"""
from mylib.checks import check_positive

check_positive(3)
check_positive(-1)

#:: library mylib/checks.py
def check_positive(x):
    if x < 0:
        raise ValueError("negative")

""":: 
Module level state of a library starts anew in each run
{ "expectedOutput": "1\n" }
"""
from counter import increment
print(increment())

#:: library counter/__init__.py
count = 0

def increment():
    global count
    count += 1
    return count
