import * as monaco from 'monaco-editor';
import type { Executable } from "../../common/Executable";
import type { IMain } from "../../common/IMain";
import { ExceptionPrinter } from "../../common/interpreter/ExceptionPrinter";
import { Program } from "../../common/interpreter/Program";
import { SchedulerState } from "../../common/interpreter/SchedulerState";
import { StepParams } from "../../common/interpreter/StepFunction";
import { Helpers } from "../codegenerator/Helpers";
import { classObject, mainObject } from "../codegenerator/GeneratedCode";
import { ThreadState } from "../../common/interpreter/ThreadState";
import { ProgrammingLanguageData } from "../../common/programminglanguage/ProgrammingLanguageData";
import { TestFailureHtml } from "../../common/testrunner/TestFailureHtml";
import { TestCase, TestFramework, TestGroup, TestNode, TestResult } from "../../common/testrunner/TestFramework";
import { JavaExecutable } from "../JavaExecutable";
import { JUnitMessages } from "../language/JUnitMessages";
import type { JavaClass } from "../types/JavaClass";
import type { JavaMethod } from "../types/JavaMethod";
import { AggregatingAssertionObserver } from "./AggregatingAssertionObserver";

/**
 * Java part of the test runner: test classes are groups, their parameterless void methods annotated with @Test
 * are the tests (JavaExecutable.getTestMethods). Each test runs as a program of its own: static initializers,
 * then a stub that instantiates the test class and calls the test method. Assertions (class Assertions) report to
 * an AggregatingAssertionObserver.
 */
export class JUnitTestFramework extends TestFramework {

    #assertionObserver?: AggregatingAssertionObserver;

    constructor(private main: IMain) {
        super();
    }

    async findTests(executable: Executable): Promise<TestNode[]> {
        if (!(executable instanceof JavaExecutable)) return [];

        let groups: TestGroup[] = [];

        executable.getTestMethods().forEach((methods, klass) => {
            groups.push({
                kind: "group",
                identifier: klass.identifier,
                position: { module: klass.module, range: klass.identifierRange },
                // only classes annotated with @Test get a button
                startButtonLine: klass.getAnnotation("Test")?.range.startLineNumber,
                children: methods.map(method => this.#createTestCase(method))
            });
        });

        return groups;
    }

    async getNoTestsAvailableHtml(): Promise<string> {
        let exampleHtml = await monaco.editor.colorize(JUnitMessages.noTestsAvailableExampleProgram(),
            ProgrammingLanguageData.Java.monacoLanguageSelector, {});
        return JUnitMessages.noTestsAvailableHtml(exampleHtml);
    }

    #createTestCase(method: JavaMethod): TestCase {
        return {
            kind: "test",
            identifier: method.identifier,
            position: { module: method.module, range: method.identifierRange },
            startButtonLine: method.getAnnotation("Test")?.range.startLineNumber,
            run: () => this.#runTestMethod(method)
        };
    }

    #runTestMethod(method: JavaMethod): Promise<TestResult> {
        let interpreter = this.main.getInterpreter();
        let executable = interpreter.executable;
        let program = this.#createTestStub(method);

        if (!executable || !program) {
            return Promise.resolve({ failures: [TestFailureHtml.error(JUnitMessages.couldntGetMainThread())] });
        }

        return new Promise<TestResult>((resolve) => {

            // the observer of a test which was stopped is still attached
            if (this.#assertionObserver) interpreter.detachAssertionObserver(this.#assertionObserver);
            let assertionObserver = new AggregatingAssertionObserver(this.main);
            this.#assertionObserver = assertionObserver;
            interpreter.attachAssertionObserver(assertionObserver);

            // the test runner doesn't reset the runtime: if the code was edited since the last run, the
            // new steps don't know the breakpoints yet
            interpreter.breakpointManager?.writeAllBreakpointsIntoPrograms();

            interpreter.terminateProgram();
            let mainThread = interpreter.scheduler.initTestAndReturnMainThread(executable, program, () => {
                interpreter.detachAssertionObserver(assertionObserver);
                this.#assertionObserver = undefined;

                let failures = assertionObserver.failures;

                if (mainThread.state == ThreadState.terminatedWithException) {
                    let exceptionHtml = mainThread.exception ?
                        ExceptionPrinter.getHtmlWithLinks(mainThread.exception, mainThread.exception.stacktrace, this.main) : undefined;
                    failures.push(TestFailureHtml.uncaughtException(exceptionHtml));
                }

                resolve({ failures: failures });
            });

            interpreter.startTest(mainThread);
        });
    }

    /**
     * Program which instantiates the test class with its parameterless constructor (unless the test method is static or
     * belongs to the main program) and calls the test method.
     */
    #createTestStub(method: JavaMethod): Program | undefined {
        let klass = method.classEnumInterface as JavaClass;
        let program = new Program(klass.module, undefined, klass.identifier + ".testStub_" + method.identifier);

        if (method.isStatic) {
            // Static methods have no callback parameter: their stub pushes [class, ...parameters]
            // onto the stack (see installJavaStubs in codegenerator/RuntimeClasses.ts). An additional
            // undefined argument would land on the stack as well and shift the stack base, so that
            // __s[__sb] (the class object) would become undefined inside the test method.
            let statement1 = `${classObject(klass)}.${method.getInternalName("java")}(${StepParams.thread});
                              return 1; `;
            program.createAndAddStep(statement1);
        } else {
            // Step 1: instantiate object and call its parameterless constructor
            if (klass.isMainClass) {
                program.createAndAddStep(`${StepParams.stack}.push(${mainObject(klass)});
                              return 1;\n`);
            } else {
                let parameterlessConstructor = klass.getAllMethods().find(m => m.isConstructor && m.parameters.length == 0);
                if (!parameterlessConstructor) {
                    console.log("Couldn't find parameterless constructor for class " + klass.identifier + ".");
                    return undefined;
                }

                let statement1 = `new ${classObject(klass)}().${parameterlessConstructor.getInternalName("java")}(${StepParams.thread}, () => {});
                              return 1;\n`;
                program.createAndAddStep(statement1);
            }

            // Step 2: call test method
            let statement2 = `${Helpers.elementRelativeToStackbase(0)}.${method.getInternalName("java")}(${StepParams.thread}, undefined);
                              return 2; `;
            program.createAndAddStep(statement2);
        }

        // Step 3: return
        let statement3 = `${Helpers.return}(); `;
        program.createAndAddStep(statement3);

        if (program.compileToJavascriptFunctions() != null) {
            // this error should be impossible:
            console.log("JUnitTestFramework: Error compiling test method stub.");
            return undefined;
        }

        return program;
    }

}
