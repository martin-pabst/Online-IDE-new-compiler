import * as monaco from 'monaco-editor';
import type { Executable } from "../../common/Executable";
import type { IMain } from "../../common/IMain";
import { ProgrammingLanguageData } from "../../common/programminglanguage/ProgrammingLanguageData";
import { TestFailureHtml } from "../../common/testrunner/TestFailureHtml";
import { TestCase, TestFramework, TestGroup, TestNode, TestResult, TestRunListener } from "../../common/testrunner/TestFramework";
import { JavaExecutable } from "../JavaExecutable";
import { JUnitMessages } from "../language/JUnitMessages";
import type { JavaMethod } from "../types/JavaMethod";
import type { JUnitTestClass } from "./JUnitTestClass";
import { JUnitTestSession, type JUnitTestCase } from "./JUnitTestSession";

/**
 * Java part of the test runner: test classes are groups, their parameterless void methods annotated with @Test
 * are the tests (JavaExecutable.getTestClasses). They run in one or several program runs, see JUnitTestSession.
 */
export class JUnitTestFramework extends TestFramework {

    constructor(private main: IMain) {
        super();
    }

    async findTests(executable: Executable): Promise<TestNode[]> {
        if (!(executable instanceof JavaExecutable)) return [];

        let groups: TestGroup[] = [];

        for (const testClass of executable.getTestClasses()) {
            const klass = testClass.klass;
            groups.push({
                kind: "group",
                identifier: klass.identifier,
                position: { module: klass.module, range: klass.identifierRange },
                // only classes annotated with @Test get a button
                startButtonLine: klass.getAnnotation("Test")?.range.startLineNumber,
                children: testClass.tests.map(method => this.#createTestCase(testClass, method))
            });
        }

        return groups;
    }

    async getNoTestsAvailableHtml(): Promise<string> {
        let exampleHtml = await monaco.editor.colorize(JUnitMessages.noTestsAvailableExampleProgram(),
            ProgrammingLanguageData.Java.monacoLanguageSelector, {});
        return JUnitMessages.noTestsAvailableHtml(exampleHtml);
    }

    #createTestCase(testClass: JUnitTestClass, method: JavaMethod): JUnitTestCase {
        const testCase: JUnitTestCase = {
            kind: "test",
            identifier: method.identifier,
            position: { module: method.module, range: method.identifierRange },
            startButtonLine: method.getAnnotation("Test")?.range.startLineNumber,
            testClass: testClass,
            method: method,
            run: () => this.#runSingleTest(testCase)
        };
        return testCase;
    }

    async runTests(testCases: TestCase[], listener: TestRunListener): Promise<void> {
        for (const tests of this.#splitIntoSessions(<JUnitTestCase[]>testCases)) {
            const hasFinished = await new JUnitTestSession(this.main, tests[0].testClass, tests, listener).run();
            if (!hasFinished) return;
        }
    }

    /**
     * Usually each test has a program run of its own, so that it starts with fresh static variables. The tests of a class
     * with @BeforeAll or @AfterAll methods share one run.
     */
    #splitIntoSessions(tests: JUnitTestCase[]): JUnitTestCase[][] {
        const sessions: JUnitTestCase[][] = [];
        const sharedSessions: Map<JUnitTestClass, JUnitTestCase[]> = new Map();
        for (const test of tests) {
            const sharedSession = sharedSessions.get(test.testClass);
            if (sharedSession) {
                sharedSession.push(test);
                continue;
            }
            const session = [test];
            sessions.push(session);
            if (test.testClass.hasSharedRun()) sharedSessions.set(test.testClass, session);
        }
        return sessions;
    }

    /**
     * TestCase.run (the TestRunner uses runTests)
     */
    async #runSingleTest(test: JUnitTestCase): Promise<TestResult> {
        let result: TestResult = { failures: [TestFailureHtml.error(JUnitMessages.testStopped())] };
        await this.runTests([test], {
            testStarted: () => { },
            testFinished: (_test, testResult) => { result = testResult; }
        });
        return result;
    }

}
