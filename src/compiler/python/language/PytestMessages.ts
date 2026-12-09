import { lm } from "../../../tools/language/LanguageManager";

/**
 * Texts of the python part of the test runner (PytestTestFramework). Language-agnostic texts: TestRunnerMessages.
 */
export class PytestMessages {

    static testStopped = () => lm({
        "de": "Der Test wurde abgebrochen.",
        "en": "The test has been stopped."
    });

    static testsCouldNotBeRun = () => lm({
        "de": "Die Tests konnten nicht ausgeführt werden:",
        "en": "The tests couldn't be run:"
    });

    static pythonNotAvailable = () => lm({
        "de": "Python ist nicht verfügbar.",
        "en": "Python isn't available."
    });

    static testNotFound = () => lm({
        "de": "pytest hat diesen Test nicht gefunden. Testfunktionen müssen auf oberster Ebene der Datei stehen (nicht " +
            "in if-Blöcken oder Funktionen), Testklassen dürfen keinen Konstruktor (__init__) haben.",
        "en": "pytest didn't find this test. Test functions have to be defined at the top level of the file (not in " +
            "if blocks or functions), test classes mustn't have a constructor (__init__)."
    });

    static fileCouldNotBeImported = (file: string) => lm({
        "de": `Die Datei ${file} konnte nicht importiert werden:`,
        "en": `File ${file} couldn't be imported:`
    });

    static errorInSetup = () => lm({
        "de": "Fehler beim Vorbereiten des Tests (Fixture, setUp, setUpClass):",
        "en": "Error while preparing the test (fixture, setUp, setUpClass):"
    });

    static errorInTeardown = () => lm({
        "de": "Fehler beim Aufräumen nach dem Test (Fixture, tearDown, tearDownClass):",
        "en": "Error while cleaning up after the test (fixture, tearDown, tearDownClass):"
    });

    /**
     * @param parameters parameter set of a parametrized test, e.g. "1-2"
     */
    static withParameters = (text: string, parameters: string | undefined) =>
        parameters === undefined ? text : lm({
            "de": `${text} (Parameter ${parameters})`,
            "en": `${text} (parameters ${parameters})`
        });

    static skipped = (reason: string) => lm({
        "de": "Übersprungen" + (reason ? `: ${reason}` : ""),
        "en": "Skipped" + (reason ? `: ${reason}` : "")
    });

    static xfailed = (reason: string) => lm({
        "de": "Schlug erwartungsgemäß fehl (xfail)" + (reason ? `: ${reason}` : ""),
        "en": "Failed as expected (xfail)" + (reason ? `: ${reason}` : "")
    });

    static xpassed = (reason: string) => lm({
        "de": "Bestanden, obwohl ein Fehlschlag erwartet wurde (xfail)" + (reason ? `: ${reason}` : ""),
        "en": "Passed although it was expected to fail (xfail)" + (reason ? `: ${reason}` : "")
    });

    static noTestsAvailableHtml = (exampleHtml: string) => lm({
        "de": `<div>In deinem Workspace gibt es noch keine Tests. Die Tests werden mit
    <a target="_blank" href="https://docs.pytest.org/">pytest</a> ausgeführt, das auch Tests mit
    <a target="_blank" href="https://docs.python.org/3/library/unittest.html">unittest</a> ausführen kann.</div>
    <br />
    <div style="font-weight: bold">Hier ein kurzes Beispiel:</div>
    <div>${exampleHtml}</div>
    <br />
    <span style="font-weight: bold">Tipps: </span>
    <ul>
      <li>Ein Test ist eine Funktion, deren Name mit <code>test</code> beginnt. Sie prüft mit <code>assert</code>, ob das
          Programm richtig rechnet.</li>
      <li>Testklassen fassen Tests zusammen: Ihr Name beginnt mit <code>Test</code>, sie haben keinen Konstruktor
          (<code>__init__</code>). Unterklassen von <code>unittest.TestCase</code> sind auch Testklassen.</li>
      <li>Tests können in jeder Datei des Workspace stehen. Links neben jedem Test und jeder Testklasse siehst Du einen
          kleinen Button, mit dem Du sie startest.</li>
      <li><code>import pytest</code> brauchst Du nur für Funktionen wie <code>pytest.raises</code>,
          <code>pytest.approx</code> oder <code>pytest.mark.parametrize</code>.</li>
      <li>Ausgaben der Tests (<code>print</code>) erscheinen in der Ausgabe, Haltepunkte funktionieren auch in Tests.</li>
    </ul>`,

        "en": `<div>There aren't any tests in your workspace yet. Tests are run by
    <a target="_blank" href="https://docs.pytest.org/">pytest</a>, which also runs tests written with
    <a target="_blank" href="https://docs.python.org/3/library/unittest.html">unittest</a>.</div>
    <br />
    <div style="font-weight: bold">Here a quick example:</div>
    <div>${exampleHtml}</div>
    <br />
    <span style="font-weight: bold">Hints: </span>
    <ul>
      <li>A test is a function whose name starts with <code>test</code>. It checks with <code>assert</code> whether the
          program computes correctly.</li>
      <li>Test classes group tests: their name starts with <code>Test</code>, they have no constructor
          (<code>__init__</code>). Subclasses of <code>unittest.TestCase</code> are test classes as well.</li>
      <li>Tests may be in any file of the workspace. To the left of each test and each test class you see a small
          button which starts them.</li>
      <li>You need <code>import pytest</code> only for functions like <code>pytest.raises</code>,
          <code>pytest.approx</code> or <code>pytest.mark.parametrize</code>.</li>
      <li>Output of tests (<code>print</code>) appears in the output area, breakpoints work in tests as well.</li>
    </ul>`
    });

    static noTestsAvailableExampleProgram = () => lm({
        "de": `def quadrat(x):
    return x * x

def test_quadrat():
    assert quadrat(3) == 9
    assert quadrat(-2) == 4

class TestQuadrat:
    def test_null(self):
        assert quadrat(0) == 0

import unittest

class QuadratTest(unittest.TestCase):
    def test_negativ(self):
        self.assertEqual(quadrat(-3), 9)`,
        "en": `def square(x):
    return x * x

def test_square():
    assert square(3) == 9
    assert square(-2) == 4

class TestSquare:
    def test_zero(self):
        assert square(0) == 0

import unittest

class SquareTest(unittest.TestCase):
    def test_negative(self):
        self.assertEqual(square(-3), 9)`
    });

}
