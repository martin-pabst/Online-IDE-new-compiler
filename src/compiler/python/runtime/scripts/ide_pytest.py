"""Runs tests with pytest for the Online-IDE's test runner (see PytestTestFramework.ts) and reports each test while
the tests run.

The IDE finds the tests itself, without importing the files (PythonTestFinder.ts), and asks for them by pytest node
id ("tests.py::TestKlasse::test_add"). pytest gets the files of these tests and runs only the requested ones: a node
id pytest doesn't know would abort the whole session, so requested tests pytest doesn't find are reported by this
module. pytest also collects unittest.TestCase classes.

A test function with parameters (pytest.mark.parametrize) is one test for the IDE: its result combines the results of
its parameter sets. Events (ide_ctl.testEvent, TestEvent in PythonProtocol.ts):
    {"kind": "started", "test": id}                    the test's first parameter set starts
    {"kind": "finished", "test": id, "report": ...}    its last parameter set has finished (TestReport)

The program's output isn't captured (option -s): print and input work as in programs. pytest's own report goes
nowhere: the IDE shows the results.
"""
import io
import json
import os
import sys
import unittest.case

import ide_ctl
import pytest
from ide_base import PROJECT, describe_error, flush_output, is_user_file, relative

# pytest.fail and a failed pytest.raises raise this exception
_FAILED = pytest.fail.Exception

# longest repr of an expected or actual value
_MAX_REPR = 1000


def run_tests(test_ids: list) -> bool:
    """Runs the tests (pytest node ids relative to PROJECT) and reports them. Returns False if the run has been
    interrupted (stop button)."""
    test_run = _TestRun(test_ids, sys.stdout)
    files = list(dict.fromkeys(test_id.split("::", 1)[0] for test_id in test_ids))
    # -c os.devnull: configuration files of the workspace (pytest.ini, ...) are ignored, their options could
    # prevent the IDE from getting the results (e.g. -x or --capture=fd)
    args = ["-c", os.devnull, "--rootdir", PROJECT, "--confcutdir", PROJECT, "-p", "no:cacheprovider", "-s",
            "--continue-on-collection-errors", *files]
    # the terminal reporter writes into test_run.report (see _TestRun.pytest_configure)
    sys.stdout = test_run.report
    try:
        exit_code = pytest.main(args, plugins=[test_run])
    finally:
        sys.stdout = test_run.stdout
    if exit_code == pytest.ExitCode.INTERRUPTED:
        return False
    test_run.report_missing_tests(exit_code)
    return True


def _send(event: dict) -> None:
    # output written so far belongs to the test before the event
    flush_output()
    ide_ctl.testEvent(json.dumps(event))


def _split_parameters(nodeid: str):
    """"tests.py::test_add[1-2]" -> ("tests.py::test_add", "1-2"), without parameters: (nodeid, None)"""
    if nodeid.endswith("]"):
        index = nodeid.find("[", nodeid.rfind("::"))
        if index >= 0:
            return nodeid[:index], nodeid[index + 1:-1]
    return nodeid, None


def _short_repr(value) -> str:
    try:
        text = repr(value)
    except Exception as error:
        text = f"<repr failed: {type(error).__name__}>"
    return text if len(text) <= _MAX_REPR else text[:_MAX_REPR] + " ..."


def _unittest_assertion_frame(error: BaseException):
    """Frame of the unittest assertion (assertEqual, assertTrue, fail, ...) the test called, if any."""
    found = None
    called_from_user_code = False
    tb = error.__traceback__
    while tb is not None:
        code = tb.tb_frame.f_code
        if is_user_file(code.co_filename):
            called_from_user_code = True
        else:
            if (called_from_user_code and code.co_filename == unittest.case.__file__
                    and code.co_name.startswith(("assert", "fail"))):
                found = tb.tb_frame
            called_from_user_code = False
        tb = tb.tb_next
    return found


class _Result:
    def __init__(self):
        self.items = 0              # items (parameter sets) collected
        self.skipped_items = set()  # node ids of skipped items
        self.failures = []
        self.notes = []


class _TestRun:
    """pytest plugin: selects the requested tests and reports them."""

    def __init__(self, test_ids: list, stdout):
        self.test_ids = test_ids
        self.results = {test_id: _Result() for test_id in test_ids}
        self.items_left = {}        # test id -> number of its items which haven't finished yet
        self.started = set()
        self.finished = set()
        self.collect_errors = {}    # file (relative to PROJECT) -> failure
        self.stdout = stdout
        self.report = io.StringIO()
        # last failed comparison of an assert statement: (operator, repr of left side, repr of right side)
        self.comparison = None
        # failure of the report just logged: pytest_exception_interact adds the exception
        self.pending = None

    # ---------------- pytest hooks ----------------

    @pytest.hookimpl(trylast=True)
    def pytest_configure(self, config):
        # pytest's terminal reporter has been created (with sys.stdout == self.report): the tests write to the IDE
        sys.stdout = self.stdout

    @pytest.hookimpl(trylast=True)
    def pytest_collection_modifyitems(self, session, config, items):
        selected = []
        deselected = []
        for item in items:
            test_id = _split_parameters(item.nodeid)[0]
            result = self.results.get(test_id)
            if result is None:
                deselected.append(item)
            else:
                selected.append(item)
                result.items += 1
                self.items_left[test_id] = self.items_left.get(test_id, 0) + 1
        if deselected:
            config.hook.pytest_deselected(items=deselected)
        items[:] = selected

    def pytest_runtest_logstart(self, nodeid, location):
        self.comparison = None
        test_id = _split_parameters(nodeid)[0]
        if test_id in self.results and test_id not in self.started:
            self.started.add(test_id)
            _send({"kind": "started", "test": test_id})

    def pytest_assertrepr_compare(self, config, op, left, right):
        # called for the comparison that made an assert statement fail; pytest's explanation stays as it is
        self.comparison = (op, _short_repr(left), _short_repr(right))
        return None

    def pytest_runtest_logreport(self, report):
        self.pending = None
        test_id, parameters = _split_parameters(report.nodeid)
        result = self.results.get(test_id)
        if result is None:
            return
        wasxfail = getattr(report, "wasxfail", None)
        if report.failed:
            failure = {"kind": "other", "phase": report.when, "message": str(report.longrepr)}
            if parameters is not None:
                failure["parameters"] = parameters
            result.failures.append(failure)
            self.pending = failure
        elif report.skipped:
            result.skipped_items.add(report.nodeid)
            if wasxfail is not None:
                note = {"kind": "xfailed", "reason": str(wasxfail)}
            else:
                longrepr = report.longrepr
                reason = str(longrepr[2] if isinstance(longrepr, tuple) and len(longrepr) == 3 else longrepr)
                note = {"kind": "skipped", "reason": reason.removeprefix("Skipped: ")}
            if parameters is not None:
                note["parameters"] = parameters
            result.notes.append(note)
        elif report.when == "call" and wasxfail is not None:
            note = {"kind": "xpassed", "reason": str(wasxfail)}
            if parameters is not None:
                note["parameters"] = parameters
            result.notes.append(note)

    def pytest_exception_interact(self, node, call, report):
        excinfo = call.excinfo
        if excinfo is None:
            return
        if isinstance(node, pytest.Item):
            if self.pending is not None:
                self.pending.update(self._describe(excinfo.value))
                self.pending = None
            return
        # a file couldn't be collected (e.g. syntax error, failed import, exception in its top level code)
        error = excinfo.value
        if isinstance(error, pytest.Collector.CollectError) and error.__cause__ is not None:
            error = error.__cause__
        path = getattr(node, "path", None)
        if path is not None:
            self.collect_errors[relative(str(path))] = {
                "kind": "collection", "message": str(error), "error": describe_error(error)}

    def pytest_runtest_logfinish(self, nodeid, location):
        test_id = _split_parameters(nodeid)[0]
        if test_id not in self.results:
            return
        left = self.items_left.get(test_id, 1) - 1
        self.items_left[test_id] = left
        if left <= 0:
            self._finish(test_id)

    # ---------------- results ----------------

    def _describe(self, error: BaseException) -> dict:
        """Kind, message and values of a failure from its exception."""
        description = describe_error(error)
        message = str(error)
        if isinstance(error, _FAILED):
            name = "pytest.raises" if message.startswith("DID NOT RAISE") else "pytest.fail"
            return {"kind": "assertion", "assertion": name, "message": message, "error": description}
        if not isinstance(error, AssertionError):
            return {"kind": "error", "message": message, "error": description}

        # pytest's hints for the command line (option -v) make no sense in the IDE
        message = "\n".join(line for line in message.split("\n")
                            if not line.strip().startswith(("Use -v to get", "...Full output truncated")))
        failure = {"kind": "assertion", "assertion": "assert", "message": message, "error": description}
        frame = _unittest_assertion_frame(error)
        if frame is not None:
            code = frame.f_code
            failure["assertion"] = code.co_name
            # assertEqual(first, second), assertListEqual(list1, list2), ...: the first argument is the actual value
            # (as in python's documentation: self.assertEqual('foo'.upper(), 'FOO'))
            if "Equal" in code.co_name and "Not" not in code.co_name and code.co_argcount >= 3:
                actual, expected = code.co_varnames[1:3]
                values = frame.f_locals
                if actual in values and expected in values:
                    failure["actual"] = _short_repr(values[actual])
                    failure["expected"] = _short_repr(values[expected])
        elif self.comparison is not None and self.comparison[0] == "==":
            # assert actual == expected (pytest's convention)
            failure["actual"] = self.comparison[1]
            failure["expected"] = self.comparison[2]
        self.comparison = None
        return failure

    def _finish(self, test_id: str, failures: list = None) -> None:
        if test_id in self.finished:
            return
        self.finished.add(test_id)
        result = self.results[test_id]
        if failures is not None:
            result.failures.extend(failures)
        if result.failures:
            outcome = "failed"
        elif result.items > 0 and len(result.skipped_items) == result.items:
            outcome = "skipped"
        else:
            outcome = "passed"
        _send({"kind": "finished", "test": test_id,
               "report": {"outcome": outcome, "failures": result.failures, "notes": result.notes}})

    def report_missing_tests(self, exit_code) -> None:
        """Tests pytest hasn't run: their file couldn't be collected, pytest didn't find them or pytest failed."""
        internal_error = exit_code in (pytest.ExitCode.INTERNAL_ERROR, pytest.ExitCode.USAGE_ERROR)
        for test_id in self.test_ids:
            if test_id in self.finished:
                continue
            collect_error = self.collect_errors.get(test_id.split("::", 1)[0])
            if collect_error is not None:
                failure = dict(collect_error)
            elif internal_error:
                failure = {"kind": "other", "message": self.report.getvalue()[-3000:]}
            else:
                failure = {"kind": "notFound", "message": test_id}
            self._finish(test_id, [failure])
