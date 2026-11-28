"""::
Print to standard output
{"expectedOutput": "Hello World!\n1 2 3\n"}
"""
print("Hello World!")
print(1, 2, 3)

"""::
Arithmetic and assertions
"""
assert 7 // 2 == 3
assert 7 / 2 == 3.5
assert 2 ** 10 == 1024
assert -7 % 3 == 2
assert round(2.675, 2) == 2.67

"""::
Functions and recursion
{"expectedOutput": "120\n"}
"""
def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)

print(factorial(5))

"""::
Classes and inheritance
{"expectedOutput": "Woof! Rex\nMeow! Tom\n"}
"""
class Animal:
    def __init__(self, name):
        self.name = name

    def speak(self):
        return "..."

class Dog(Animal):
    def speak(self):
        return "Woof!"

class Cat(Animal):
    def speak(self):
        return "Meow!"

for animal in [Dog("Rex"), Cat("Tom")]:
    print(animal.speak(), animal.name)

"""::
Uncaught exception is reported with type and line
{"expectedError": {"type": "ZeroDivisionError", "line": 7}}
"""
x = 1
y = x / 2
z = x / 0

"""::
Exception inside function: line of innermost frame
{"expectedError": {"type": "ZeroDivisionError", "line": 6}}
"""
def divide(a, b):
    return a / b

divide(1, 0)

"""::
Failing assert fails the program
{"expectedError": {"type": "AssertionError", "line": 6}}
"""
assert 1 + 1 == 2
assert 1 + 1 == 3, "Math is broken"

"""::
Syntax error is reported with its line
{"expectedError": {"type": "SyntaxError", "line": 7}}
"""
print("before")

if x = 3:
    print("never")

"""::
Caught exceptions don't end the program
{"expectedOutput": "caught: division by zero\nafter\n"}
"""
try:
    1 / 0
except ZeroDivisionError as e:
    print("caught:", e)
print("after")

"""::
input() reads lines given by the test
{"input": ["Alice", "42"], "expectedOutput": "Name? Age? Alice is 42 years old.\n"}
"""
name = input("Name? ")
age = int(input("Age? "))
print(f"{name} is {age} years old.")

"""::
input() without input raises EOFError
{"expectedError": {"type": "EOFError", "line": 5}}
"""
x = input()

"""::
sys.exit ends the program without error
{"expectedOutput": "before exit\n"}
"""
import sys
print("before exit")
sys.exit(0)
print("not reached")

"""::
Standard library modules are available
{"expectedOutput": "3.0\n[1, 2, 3]\n"}
"""
import math
import json
import random
import collections
print(math.sqrt(9))
print(json.loads("[1, 2, 3]"))
random.seed(1)
assert 1 <= random.randint(1, 6) <= 6
assert collections.Counter("aab")["a"] == 2

"""::
Programs don't see variables of previous runs
"""
assert "factorial" not in globals()
assert __name__ == "__main__"

"""::
time.sleep works
"""
import time
start = time.time()
time.sleep(0.05)
assert time.time() - start >= 0.04

"""::
Generators and comprehensions
{"expectedOutput": "[0, 1, 4, 9, 16]\n{'a': 1, 'b': 2}\n55\n"}
"""
def squares(n):
    for i in range(n):
        yield i * i

print(list(squares(5)))
print({k: v for k, v in [("a", 1), ("b", 2)]})
print(sum(i for i in range(11)))

"""::
Value of an expression at the end of the program is printed
{"expectedOutput": "[0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89]\n"}
"""
def fib2(n):  # return Fibonacci series up to n
    """Return a list containing the Fibonacci series up to n."""
    result = []
    a, b = 0, 1
    while a < n:
        result.append(a)
        a, b = b, a+b
    return result

f100 = fib2(100)    # call it
f100  # comment

"""::
Last expression: None isn't printed
{"expectedOutput": "ab\n"}
"""
s = "a" + "b"
print(s)

"""::
Last expression: printed with repr
{"expectedOutput": "'ab'\n"}
"""
s = "a"
s + "b"

"""::
Last expression: constants (e.g. commented out code) aren't printed
{"expectedOutput": "x\n"}
"""
print("x")
"""
print("commented out")
"""

"""::
Last expression: only the last statement is printed
{"expectedOutput": "3\n"}
"""
1 + 1
x = 3
x

"""::
Last expression: error is reported with its line
{"expectedError": {"type": "ZeroDivisionError", "line": 7}}
"""
x = 0
y = 1
y / x

"""::
Imported libraries are loaded (from src/compiler/python/pyodide-packages)
{"expectedOutput": "6\n"}
"""
import numpy as np
print(np.array([1, 2, 3]).sum())

"""::
Libraries: imports inside functions and from-imports are found
{"expectedOutput": "3\n"}
"""
def count():
    from pandas import DataFrame
    return len(DataFrame({"a": [1, 2, 3]}))

print(count())

"""::
Libraries: importlib.import_module with a string literal is found
{"expectedOutput": "4\n"}
"""
import importlib
sympy = importlib.import_module("sympy")
print(sympy.sqrt(16))

"""::
Libraries: computed module names can't be loaded while the program runs in mode "basic"
{"expectedError": {"type": "ModuleNotFoundError", "line": 7}}
"""
import importlib
name = "network" + "x"   # works only as long as no other test imports networkx (it would stay loaded)
importlib.import_module(name)
