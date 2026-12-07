# Build testrunner for python
  * Goal: Build a testrunner for python that uses the existing GUI
  * Tests need not be run in parallel. Sequential execution is fine.
  * User pytest to discover both pytest and unittest tests and to run them. The testrunner should search for tests in all user written sourcecode files.
  * What's the best way to discover tests for setting the "run test" icons alongside the source code? If we use pytest, it has to import the files and let pyodide compile them...
  Is it worth writing a parser to discover tests without importing the files? Or is it better to just import the files and let pyodide compile them?
  * Should we make pytest a default import? What do you think?