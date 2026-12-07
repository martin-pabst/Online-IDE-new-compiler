import { lm } from "../../../tools/language/LanguageManager";

/**
 * Texts of the language-agnostic test runner (common/testrunner). Texts which only fit one programming
 * language belong to its TestFramework (e.g. JUnitMessages).
 */
export class TestRunnerMessages {
    static ExecuteAllTestsInWorkspace = () => lm({
    "de": "Führt alle im aktuellen Workspace enthaltenen Tests aus.",
    "en": "Executes all tests in current workspace.",
    })

    static allTests = () => lm({
    "de": "Alle Tests",
    "en": "All tests",
    })

    static startTests = () => lm({
    "de": "Tests starten",
    "en": "Start tests",
    })

    static startTest = () => lm({
    "de": "Test starten",
    "en": "Start test",
    })

    static failed = () => lm({
    "de": `schlug fehl`,
    "en": `failed`,
    })

    static expectedValue = () => lm({
    "de": "Erwarteter Wert:&nbsp;",
    "en": "Expected Value:&nbsp;",
    })

    static actualValue = () => lm({
    "de": "Erhaltener Wert:&nbsp;",
    "en": "Actual value:&nbsp;",
    })

    static testExitedWithException = () => lm({
    "de": "Test wurde mit einer Exception beendet:",
    "en": "Test exited with exception:",
    })

    static noPositionAvailable = () => lm({
    "de": "keine Position verfügbar",
    "en": "no position available",
    })

    static runningAllTestsOfClass = (classIdentifier: string) => lm({
    "de": `Führe alle Tests der Klasse <span class="jo_junitClassIdentifier">${classIdentifier}</span> aus:`,
    "en": `Running all tests of class <span class="jo_junitClassIdentifier">${classIdentifier}</span>:`,
    })

    static runningAllTestsOfWorkspace = (workspaceIdentifier: string) => lm({
    "de": `Führe alle Tests des Workspaces <span class="jo_junitWorkspaceIdentifier">${workspaceIdentifier}</span> aus:`,
    "en": `Running all tests of workspace <span class="jo_junitWorkspaceIdentifier">${workspaceIdentifier}</span>:`,
    })

    /**
     * @param testHtml identifier of the test, maybe preceded by the identifier of its group
     */
    static executingTest = (testHtml: string) => lm({
    "de": `Führe <span class="jo_junitLink">${testHtml}</span> aus ...`,
    "en": `Running <span class="jo_junitLink">${testHtml}</span> ...`,
    })

    static line = (line: number, column: number) => lm({
    "de": `Zeile ${line}`,
    "en": `line ${line}`,
    })

    static testsFound = (count: number) => lm({
    "de": `In diesem Workspace wurden ${count} Testmethoden gefunden.
    <br />Klicke auf die Test-Buttons
    <span class="img_test-start jo_junit_imagesInline"></span>, um sie zu starten!`,

    "en": `${count} test methods found in this workspace.
    <br />Click the test-buttons <span class="img_test-start jo_junit_imagesInline"></span> to start them!`,
    })
}
