# JUnit: @BeforeEach, @AfterEach, @BeforeAll, @AfterAll

A teacher asks for the four lifecycle annotations of JUnit 5 in Java tests.

**Status:** implemented on 2026-12-28 with the recommendations of section 5. Deviations from the plan: the queue of
actions (4.2) became a generator (`JUnitTestSession.#course`). Still open: the JUnit page on learnj.de (step 6).

## 1. Summary

- **Feasible, no change to parser, code generator or interpreter needed.** The work is in the Java part of the test
  runner (`src/compiler/java/testrunner/`), plus a check of the declarations, code completion and texts.
- **Today the annotations are silently ignored.** `@BeforeEach void setUp()` compiles without any message, but `setUp`
  is never called.
- **`@BeforeEach`/`@AfterEach` fit the present design, `@BeforeAll`/`@AfterAll` don't.** Each test runs as a program of
  its own with fresh static variables, so nothing that `@BeforeAll` prepares could survive until the second test.
- **Proposal:** the tests of a class with `@BeforeAll` or `@AfterAll` share one program run. All other tests keep a run
  of their own, so existing tests behave as before.
- A prototype of the shared run worked, with and without step fusion (section 3.3).

Section 5 lists the decisions to confirm before the implementation starts.

## 2. What JUnit does

From the JUnit 5.13 user guide and the API documentation of JUnit 6.1:

| Annotation | Runs | Declaration |
|---|---|---|
| `@BeforeEach` / `@AfterEach` | before / after each test method, on the test's object | `void`, not static, not private |
| `@BeforeAll` / `@AfterAll` | once before / after all test methods of the class | `void`, **static**, not private |

- Each test method gets a new object of the test class.
- Lifecycle methods are inherited unless they are overridden. "Before" methods of base classes run before those of
  subclasses, "after" methods of base classes run after those of subclasses.
- If a "before" method fails, the test isn't executed. The "after" methods run nevertheless, also after a failed test.
- `@TestInstance(PER_CLASS)`, which allows non-static `@BeforeAll` methods, and injected parameters aren't part of this
  plan.

## 3. Findings

### 3.1 How tests run today

- `JavaExecutable.getTestMethods()` collects the methods with `@Test`, return type `void` and no parameters.
- `JUnitTestFramework.#runTestMethod` starts a program run per test: static initializers, then a small stub program
  (`#createTestStub`) which creates the object and calls the test method.
- An uncaught exception ends the thread and with it the program. An `@AfterEach` call simply appended to the stub would
  therefore be skipped exactly when it matters.
- **A failed assertion doesn't throw.** It is reported to the `AggregatingAssertionObserver` and the method continues,
  so one test can show several failed assertions. This should stay.
- `TestFramework` has the optional method `runTests(tests, listener)`, which runs a selection in one go. Python already
  uses it. `JUnitTestFramework` can implement it without any change to the language-agnostic test runner.

### 3.2 What can be reused

- `NativeHandler` (`common/interpreter/Handler.ts`, used by `assertThrows`) catches an exception in TypeScript code and
  continues with the frame's next step. Locks and `finally` blocks of the methods left are handled by `Thread`.
- `Program.addCompiledSteps` accepts TypeScript functions as steps, so no JavaScript source has to be generated.
- `AnnotationCompletions` offers whatever is in the table `types/JavaAnnotations.ts`.
- `DIValidator` shows how annotations are checked in the last phase of the `TypeResolver`.
- `TestFailureHtml.uncaughtException(details, heading)` already takes a heading of its own.

### 3.3 Prototype

A temporary vitest file (deleted) ran four tests of a class `T extends Base` in a single program run built from
`addCompiledSteps` and `NativeHandler`. Results, identical with and without step fusion:

- order: `@BeforeAll` of base class and class, then per test a new object, `@BeforeEach`, test, `@AfterEach`, finally
  `@AfterAll`;
- an overridden `@BeforeEach` method ran only in the version of the subclass, private methods of the base class ran too;
- two tests which threw exceptions didn't affect `@AfterEach` or the tests after them, and the line numbers were right;
- a static counter kept its value over all tests, and the thread's stack was empty at the end.

### 3.4 Existing problems which matter here

| # | Problem (today) | Treatment |
|---|---|---|
| 1 | In the main program, `int z = 7;` is a statement, which tests don't execute. Test methods outside of classes see `z == 0`. | `@BeforeEach` in the main program is the natural solution, so it should be supported there. |
| 2 | Methods of the main program can't be `static` (syntax error). | `@BeforeAll` must be allowed on non-static methods there. |
| 3 | `import org.junit.jupiter.api.BeforeEach;` is an error (`importedTypesNotFound`), also for `Test`. `import org.junit.jupiter.api.*;` works. | step 5 |
| 4 | A test class which only has a constructor with parameters: the constructor is skipped and the test counts as passed. `getAllMethods()` finds the constructor of `Object`. | fixed by step 2 |
| 5 | A test which calls `System.exit`, or which starts a thread that ends with an exception, counts as passed. | has to be handled in step 2, because it ends a shared run too early |
| 6 | If a test is stopped, the promise of `TestCase.run()` never resolves (found by reading the code). | step 2 |
| 7 | After a test with an uncaught exception the interpreter is in state `error`, in which the button "start all tests" is inactive (found by reading the code). | disappears: the exception is caught, the run ends normally |

Also noticed, but **not part of this plan**:

- `@Test` methods inherited from a base class aren't found, and `@Test` methods of abstract classes are started on an
  object of the abstract class.
- Tests in nested classes aren't found (`@Nested`).
- `import static ...` isn't supported.
- Misspelled annotations (`@BeforeEech`) and those of JUnit 4 (`@Before`, `@BeforeClass`) are silently ignored.

## 4. Design

### 4.1 One run per test or per class

`JUnitTestFramework.runTests(tests, listener)` splits the selected tests into *sessions*. A session is one program run:

- class with `@BeforeAll` or `@AfterAll` methods (own or inherited): one session with all selected tests of the class;
- otherwise: one session per test, as today.

Alternatives:

- *Run `@BeforeAll` again before each test:* simplest, but wrong. A counter or a list filled by several tests would
  start again each time, `println` output would appear several times, and students would learn the wrong meaning.
- *One session per class for all classes:* closer to JUnit, but static variables would no longer be reset between
  tests. Existing tests could start to fail.

### 4.2 Course of a session

```
static initializers
@BeforeAll methods                      base class first
for each selected test:
    new object of the test class        main program: the main object of the run
    @BeforeEach methods                 base class first
    test method                         only if everything before has succeeded
    @AfterEach methods                  subclass first
@AfterAll methods                       subclass first
```

Several methods with the same annotation in one class run in the order of declaration (JUnit doesn't promise any order).

The program of a session has only two steps, both TypeScript functions, and a queue of actions:

- step 0 takes the next action, pushes a `NativeHandler` and calls the java method;
- step 1 is reached after the method has returned or thrown. It removes the handler, evaluates the result and returns to
  step 0, or ends the program when the queue is empty.

The prototype used one step per call instead. The mechanism is the same, but the queue makes it easy to skip actions
after a failure.

### 4.3 Failures

A "before" method has failed if it threw an exception or if an assertion in it failed. It still runs to its end in the
latter case, as every method does.

| Failure in | Result |
|---|---|
| `@BeforeEach` | the test fails and isn't executed, further `@BeforeEach` methods are skipped, `@AfterEach` runs |
| test method | the test fails, `@AfterEach` runs |
| `@AfterEach` | the test fails, the remaining `@AfterEach` methods run |
| `@BeforeAll` | all selected tests of the class fail without being executed, `@AfterAll` runs. The first test shows the details, the others a short reference to them |
| `@AfterAll` | the last test of the session fails (the test tree has no results for classes; pytest does the same). Its result is therefore reported only after `@AfterAll` |
| run ends early (`System.exit`, exception in another thread) | the running test fails with the reason, the remaining tests of the session fail as "not executed" |
| user stops the run | the running test fails as "stopped", the remaining tests stay without result, no further session starts |

`TestProgress` is part of the embedded IDE's api and stays unchanged.

### 4.4 Consequences of shared runs

They are the same as in real JUnit, but new for the IDE:

- static variables keep their values from test to test;
- threads, timers and graphics objects of one test are still there during the next one.

In the main program, tests of a shared session also share the variables of the main program, because there is only one
main object per run. Otherwise `@BeforeAll` couldn't prepare anything there. Without `@BeforeAll`/`@AfterAll` each test
starts with fresh variables, as today.

## 5. Decisions to confirm

| # | Question | Recommendation |
|---|---|---|
| D1 | Shared run only for classes with `@BeforeAll`/`@AfterAll`? | Yes: correct where it matters, no change for existing tests (4.1). |
| D2 | Wrong declaration (parameters, return value, `@BeforeAll` not static, `@BeforeEach` static): error or warning? | Error, as for `@Inject`/`@Instance`. A warning is easily overlooked, and the method would silently not run. Drawback: a workspace which already contains such a method no longer starts until it is corrected. |
| D3 | `private` lifecycle methods (forbidden in JUnit)? | Accept them: private `@Test` methods already run in the IDE. |
| D4 | Allow all four annotations in the main program, there without `static`? | Yes (3.4, no. 1 and 2). |
| D5 | Skip the test if an assertion in `@BeforeEach` fails? | Yes, as in JUnit. |
| D6 | Accept `import org.junit.jupiter.api.BeforeEach;` etc.? | Yes: otherwise code from BlueJ or IntelliJ doesn't compile. |

## 6. Implementation

### Step 1: find the methods

- `types/JavaAnnotations.ts`: four entries with descriptions (de, en), `beforeMethod` and `beforeMethodOfMainClass`
  true. Code completion offers them without further changes.
- New `testrunner/JUnitTestClass.ts`: test class, its tests and its lifecycle methods in execution order. It walks from
  the topmost base class down. A method which overrides another one (same `getRuntimeName("java")`, both not static)
  replaces it, **even if it has no annotation itself**.
- `JavaExecutable`: `getTestClasses(): JUnitTestClass[]` replaces `getTestMethods()`, which only `hasTests` and
  `JUnitTestFramework` use. User libraries stay excluded, but a base class from a library contributes its lifecycle
  methods.

### Step 2: run sessions

- New `testrunner/JUnitTestSession.ts`: builds and runs the program of 4.2, reports to the `TestRunListener`.
- `JUnitTestFramework.runTests` groups the tests and runs the sessions one after the other. `TestCase.run()` delegates to
  it for a single test (as in `PytestTestFramework`). `#runTestMethod` and `#createTestStub` are deleted.

Details to observe:

- `new Program(...)` registers itself in `module.programsToCompileToFunctions`. Remove it from there, because compiling
  it would replace the step functions by empty ones.
- Calling conventions: static methods are called on the class which declares them and get no callback parameter. A
  constructor pushes the object onto the stack.
- Search the parameterless constructor only among `getOwnMethods()`. If there is none, the test fails with a clear
  message (3.4, no. 4).
- `AggregatingAssertionObserver`: one per session, its `failures` list is switched for each test.
- An html element can only be shown at one place, so failures which concern several tests need one element per test.
- For a caught exception call `interpreter.showUncaughtException` as well: it prints the exception, marks its line and
  sets `interpreter.exception`, which the embedded IDE passes on to the page.
- Early end: a normal run fires the event `stop` and calls the callback of `initTestAndReturnMainThread` immediately
  afterwards. If `stop` comes without callback, the run has been stopped from outside. The promise of the session has to
  resolve in every case (3.4, no. 6).
- `System.exit` does call the callback, so check whether the queue is empty.
- Call `breakpointManager.writeAllBreakpointsIntoPrograms()` once per session, as today.

### Step 3: check the declarations

- New `TypeResolver/TestAnnotationValidator.ts`, called after the `DIValidator`. It checks the lifecycle methods
  according to D2-D4.
- New messages in `JavaCompilerMessages.ts` (de, en, fr like their neighbours), shown at the annotation:
  `lifecycleMethodSignature` (must be `void` without parameters), `lifecycleMethodMustBeStatic`,
  `lifecycleMethodMustNotBeStatic`.
- `@Test` methods with parameters or return value are silently ignored today. They get a **warning**
  (`testMethodSignature`), because existing programs must still start.

### Step 4: editor and texts

- `JavaCompletionService.assertionItems`: offer `assertEquals` etc. in lifecycle methods too, not only in `@Test`
  methods.
- `JUnitMessages`: headings such as "Exception in @BeforeEach method setUp:", texts for "not executed", "stopped" and
  the missing constructor. One more hint in the help text shown if there are no tests yet.

### Step 5: imports (D6)

- `ImportResolver`: no error if the import names one of the five test annotations in package `org.junit.jupiter.api`.
  The package belongs into the table `JavaAnnotations`, so that the names are listed only once.

### Step 6: documentation

- `CLAUDE.md`, paragraph "Test runner": sessions, new classes.
- The JUnit page on learnj.de, to which the help text links (has to be edited there by hand).

## 7. Tests

`src/test/JUnitTestFramework.test.ts` (its helper has to use `runTests` and drive several runs in a row):

- order of all methods, with base class, overridden method (with and without annotation) and generic base class;
- new object per test; static variables: kept with `@BeforeAll`, fresh without;
- each row of the table in 4.3, including `System.exit`, exception in another thread and stop, also while paused;
- single test of a class with `@BeforeAll`: `@BeforeAll`, the test, `@AfterAll`;
- main program: `@BeforeEach` sets a variable, `@BeforeAll` without `static`;
- class without parameterless constructor;
- everything with and without step fusion.

Other tests:

- `src/test/java/`: blocks with `expectedCompilationError`/`expectedWarnings` for step 3 and the imports of step 5.
- `src/test/JavaCompletionItemProvider.test.ts`: annotations offered before methods only, assertions in `@BeforeEach`.
- Browser, `embedded_java.html` and `index.html`: start buttons for method, class and all tests; breakpoint and single
  steps in a `@BeforeEach` method; stop during a shared run and start again.

## 8. Order of work

Steps 1 and 2 belong together and contain the actual feature. Steps 3 to 5 are independent of each other. Step 3 should
be released together with 1 and 2, because without it a `@BeforeAll` method without `static`, probably the most frequent
mistake, would have no visible explanation.

The riskiest part is the early end of a run (`System.exit`, stop, exceptions in other threads), because the prototype
didn't cover it. It should be tested first.

## 9. Example for the reply to the teacher

```java
@Test
class AccountTest {
   static int testsRun;
   Account account;

   @BeforeAll
   static void init() { testsRun = 0; }

   @BeforeEach
   void setUp() { account = new Account(100); }

   @Test
   void deposit() {
      account.deposit(50);
      assertEquals(150, account.getBalance(), "Wrong balance after deposit.");
   }

   @Test
   void withdraw() {
      account.withdraw(30);
      assertEquals(70, account.getBalance(), "Wrong balance after withdrawal.");
   }

   @AfterEach
   void tearDown() { testsRun++; }

   @AfterAll
   static void report() { println(testsRun + " tests finished."); }
}
```
