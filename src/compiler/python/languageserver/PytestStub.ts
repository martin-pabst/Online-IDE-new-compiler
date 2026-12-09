import { t } from "./Graphics2dStub";

/**
 * Stub of pytest for the language server: the functions students use in tests (raises, approx, fixture, mark, skip,
 * fail, ...) with documentation; everything else is found by __getattr__ (type Any).
 */
export function getPytestStub(): string {
    return `${t("pytest: Tests schreiben und ausführen (Reiter \"Testrunner\"). Tests sind Funktionen, deren Name mit test beginnt; sie prüfen mit assert.",
        "pytest: writing and running tests (tab \"Test runner\"). Tests are functions whose name starts with test; they check with assert.")}
import builtins
from typing import Any, Callable, Generic, Iterable, NoReturn, Sequence, TypeVar, overload

_E = TypeVar("_E", bound=BaseException)
_F = TypeVar("_F", bound=Callable[..., Any])

class ExceptionInfo(Generic[_E]):
    ${t("Informationen über die Exception, die pytest.raises abgefangen hat.", "Information about the exception caught by pytest.raises.")}
    @property
    def value(self) -> _E:
        ${t("Die Exception selbst, z. B. str(info.value) für ihre Meldung.", "The exception itself, e.g. str(info.value) for its message.")}
    @property
    def type(self) -> builtins.type[_E]:
        ${t("Die Klasse der Exception.", "The exception's class.")}
    def match(self, regexp: str) -> bool:
        ${t("Prüft, ob die Meldung der Exception zum regulären Ausdruck passt (sonst schlägt der Test fehl).",
            "Checks whether the exception's message matches the regular expression (otherwise the test fails).")}

class RaisesContext(Generic[_E]):
    def __enter__(self) -> ExceptionInfo[_E]: ...
    def __exit__(self, *args: Any) -> bool: ...

@overload
def raises(expected_exception: type[_E] | tuple[type[_E], ...], *, match: str | None = None) -> RaisesContext[_E]:
    ${t("Prüft, dass der Code im with-Block eine Exception dieser Art auslöst, sonst schlägt der Test fehl. Beispiel:\n\n" +
        "    with pytest.raises(ZeroDivisionError):\n        1 / 0\n\nmatch: regulärer Ausdruck, zu dem die Meldung passen muss.",
        "Checks that the code in the with block raises an exception of this kind, otherwise the test fails. Example:\n\n" +
        "    with pytest.raises(ZeroDivisionError):\n        1 / 0\n\nmatch: regular expression the message has to match.")}
@overload
def raises(expected_exception: type[_E] | tuple[type[_E], ...], func: Callable[..., Any], *args: Any, **kwargs: Any) -> ExceptionInfo[_E]:
    ${t("Prüft, dass func(*args, **kwargs) eine Exception dieser Art auslöst, sonst schlägt der Test fehl.",
        "Checks that func(*args, **kwargs) raises an exception of this kind, otherwise the test fails.")}

def approx(expected: Any, rel: float | None = None, abs: float | None = None, nan_ok: bool = False) -> Any:
    ${t("Ungefähr gleich: assert 0.1 + 0.2 == pytest.approx(0.3). Kommazahlen sind selten exakt gleich. rel: erlaubte relative " +
        "Abweichung (Standard 1e-6), abs: erlaubte absolute Abweichung. Funktioniert auch mit Listen und Dictionaries von Zahlen.",
        "Approximately equal: assert 0.1 + 0.2 == pytest.approx(0.3). Floating point numbers are seldom exactly equal. rel: allowed " +
        "relative tolerance (default 1e-6), abs: allowed absolute tolerance. Works with lists and dictionaries of numbers as well.")}

@overload
def fixture(function: _F) -> _F:
    ${t("Macht eine Funktion zur Fixture: Ein Test, der einen Parameter dieses Namens hat, bekommt ihren Rückgabewert. " +
        "Mit yield statt return läuft der Code nach yield nach dem Test (Aufräumen).",
        "Turns a function into a fixture: a test with a parameter of this name gets its return value. With yield instead " +
        "of return, the code after yield runs after the test (clean up).")}
@overload
def fixture(*, scope: str = "function", params: Iterable[Any] | None = None, autouse: bool = False, ids: Any = None,
    name: str | None = None) -> Callable[[_F], _F]:
    ${t("Fixture mit Einstellungen, z. B. @pytest.fixture(scope=\"module\"): einmal für alle Tests der Datei.",
        "Fixture with settings, e.g. @pytest.fixture(scope=\"module\"): once for all tests of the file.")}

class MarkDecorator:
    ${t("Markierung eines Tests (@pytest.mark....)", "Mark of a test (@pytest.mark....)")}
    def __call__(self, *args: Any, **kwargs: Any) -> Any: ...

class MarkGenerator:
    ${t("Markierungen für Tests: @pytest.mark.parametrize, @pytest.mark.skip, @pytest.mark.skipif, @pytest.mark.xfail",
        "Marks for tests: @pytest.mark.parametrize, @pytest.mark.skip, @pytest.mark.skipif, @pytest.mark.xfail")}
    def parametrize(self, argnames: str | Sequence[str], argvalues: Iterable[Any], *, indirect: bool = False,
        ids: Any = None, scope: str | None = None) -> MarkDecorator:
        ${t("Führt den Test mit mehreren Parametersätzen aus. Beispiel:\n\n" +
            "    @pytest.mark.parametrize(\"a, b, summe\", [(1, 2, 3), (2, 2, 4)])\n    def test_add(a, b, summe):\n        assert add(a, b) == summe\n\n" +
            "Der Testrunner zeigt ihn als einen Test; er schlägt fehl, wenn ein Parametersatz fehlschlägt.",
            "Runs the test with several parameter sets. Example:\n\n" +
            "    @pytest.mark.parametrize(\"a, b, total\", [(1, 2, 3), (2, 2, 4)])\n    def test_add(a, b, total):\n        assert add(a, b) == total\n\n" +
            "The test runner shows it as one test; it fails if one of the parameter sets fails.")}
    def skipif(self, condition: bool | str, *conditions: Any, reason: str = "") -> MarkDecorator:
        ${t("Überspringt den Test, wenn die Bedingung erfüllt ist.", "Skips the test if the condition holds.")}
    def usefixtures(self, *names: str) -> MarkDecorator:
        ${t("Der Test benutzt diese Fixtures (ohne Parameter dafür).", "The test uses these fixtures (without parameters for them).")}
    skip: MarkDecorator
    ${t("Überspringt den Test: @pytest.mark.skip oder @pytest.mark.skip(reason=\"...\").",
        "Skips the test: @pytest.mark.skip or @pytest.mark.skip(reason=\"...\").")}
    xfail: MarkDecorator
    ${t("Der Test soll fehlschlagen (z. B. wegen eines bekannten Fehlers): @pytest.mark.xfail(reason=\"...\").",
        "The test is expected to fail (e.g. because of a known bug): @pytest.mark.xfail(reason=\"...\").")}
    def __getattr__(self, name: str) -> MarkDecorator: ...

mark: MarkGenerator
${t("Markierungen für Tests: @pytest.mark.parametrize, @pytest.mark.skip, @pytest.mark.skipif, @pytest.mark.xfail",
        "Marks for tests: @pytest.mark.parametrize, @pytest.mark.skip, @pytest.mark.skipif, @pytest.mark.xfail")}

def skip(reason: str = "", *, allow_module_level: bool = False) -> NoReturn:
    ${t("Beendet den Test sofort, er gilt als übersprungen.", "Ends the test immediately, it counts as skipped.")}

def fail(reason: str = "", pytrace: bool = True) -> NoReturn:
    ${t("Lässt den Test mit dieser Meldung fehlschlagen.", "Makes the test fail with this message.")}

def xfail(reason: str = "") -> NoReturn:
    ${t("Beendet den Test sofort, er gilt als erwartungsgemäß fehlgeschlagen.", "Ends the test immediately, it counts as failed as expected.")}

def importorskip(modname: str, minversion: str | None = None, reason: str | None = None) -> Any:
    ${t("Importiert das Modul; gibt es das Modul nicht, wird der Test übersprungen.", "Imports the module; if there is no such module, the test is skipped.")}

def param(*values: Any, marks: Any = (), id: str | None = None) -> Any:
    ${t("Ein Parametersatz für @pytest.mark.parametrize mit eigener Bezeichnung oder Markierung.",
        "A parameter set for @pytest.mark.parametrize with its own id or mark.")}

def __getattr__(name: str) -> Any: ...
`;
}
