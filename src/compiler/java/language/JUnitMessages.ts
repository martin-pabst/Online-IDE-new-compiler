import { lm } from "../../../tools/language/LanguageManager";

/**
 * Texts of the Java part of the test runner (JUnitTestFramework). Language-agnostic texts: TestRunnerMessages.
 */
export class JUnitMessages {

    static couldntGetMainThread = () => lm({
    "de": `Fehler: Konnte den main thread nicht erhalten.`,
    "en": `Error: Couldn't get main thread.`,
    })

    static testStopped = () => lm({
    "de": `Der Test wurde abgebrochen.`,
    "en": `The test has been stopped.`,
    })

    /**
     * @param annotation without @, e.g. BeforeEach
     */
    static exceptionInLifecycleMethod = (annotation: string, methodIdentifier: string) => lm({
    "de": `Exception in der @${annotation}-Methode ${methodIdentifier}:`,
    "en": `Exception in @${annotation} method ${methodIdentifier}:`,
    })

    static notExecutedAfterBeforeAll = (methodIdentifier: string) => lm({
    "de": `Der Test wurde nicht ausgeführt, weil die @BeforeAll-Methode ${methodIdentifier} fehlgeschlagen ist (siehe erster Test der Klasse).`,
    "en": `The test hasn't been executed because @BeforeAll method ${methodIdentifier} has failed (see first test of the class).`,
    })

    static notExecutedAfterEndOfRun = () => lm({
    "de": `Der Test wurde nicht ausgeführt, weil das Programm während eines vorhergehenden Tests der Klasse beendet wurde.`,
    "en": `The test hasn't been executed because the program has ended during a previous test of the class.`,
    })

    static systemExitInTest = () => lm({
    "de": `Das Programm wurde mit System.exit beendet, bevor der Test fertig war.`,
    "en": `The program has been ended by System.exit before the test was finished.`,
    })

    static runEndedTooEarly = () => lm({
    "de": `Das Programm wurde beendet, bevor der Test fertig war.`,
    "en": `The program has ended before the test was finished.`,
    })

    static noParameterlessConstructor = (classIdentifier: string) => lm({
    "de": `Der Test kann nicht ausgeführt werden, weil die Klasse ${classIdentifier} keinen parameterlosen Konstruktor hat.`,
    "en": `The test can't be executed because class ${classIdentifier} has no constructor without parameters.`,
    })

    static noTestsAvailableHtml = (exampleHtml: string) => lm({
    "de": `<div>In deinem Workspace gibt es noch keine JUnit-Tests. Wenn du wissen möchtest, was ein JUnit-Test ist und wie man einen
    schreibt, schau' dir <a target="_blank" href="https://www.learnj.de/doku.php?id=api:documentation:junit:start">die ausführliche Anleitung auf www.learnj.de</a> dazu an.</div>
    <br />
    <div style="font-weight: bold">Hier ein kurzer Beispieltest:</div>
    <div>${exampleHtml}</div>
    <br />
    <span style="font-weight: bold">Tipp: </span>
    <ul>
      <li>Jede Testmethode muss mit einer @Test-Annotation gekennzeichnet sein.</li>
      <li>Im Quelltext siehst Du links neben der Deklaration der Testmethode einen kleinen
          Button, mit dem Du diese Testmethode starten kannst.</li>
      <li>Eine Testmethode muss parameterlos sein und besitzt immer den Rückgabetyp void. </li>
      <li>Wenn Du auch die Klasse mit @Test annotierst, erhältst Du links neben ihrer
      Deklaration im Quelltext einen kleinen Button, mit dem Du alle Tests der Klasse
      gemeinsam starten kannst. </li>
      <li>Methoden mit der Annotation @BeforeEach bzw. @AfterEach werden vor bzw. nach jeder Testmethode der Klasse
      ausgeführt, statische Methoden mit @BeforeAll bzw. @AfterAll einmal vor bzw. nach allen Testmethoden.</li>
    </ul>`,


    "en": `<div>There aren't any JUnit-tests in your workspace yet. If you want to know more about JUnit-Tests and how to write them,
     <a target="_blank" href="https://www.learnj.de/doku.php?id=api:documentation:junit:start">look here!</a>.</div>
    <br />
     <div style="font-weight: bold">Here a quick example:</div>
    <div>${exampleHtml}</div>
    <br />
    <span style="font-weight: bold">Hint: </span>
    <ul>
      <li>Each test-method is preceeded by a @Test-annotation.</li>
      <li>To the left of the test-method's declaration you get a small button with
      which you can start the test.</li>
      <li>A test method must be parameterless and must have return-type void. </li>
      <li>If you also preceed your Test class with @Test then you get a button left to
      it's declaration which you can use to start all tests of this class.</li>
      <li>Methods annotated with @BeforeEach or @AfterEach are executed before or after each test method of the class,
      static methods annotated with @BeforeAll or @AfterAll once before or after all test methods.</li>
    </ul>`,
    })

    static noTestsAvailableExampleProgram = () => lm({
    "de": `@Test
class MyFirstTestClass {

   @Test
   void testSquareRoot() {
      double squareRootOfFour = Math.sqrt(4);
      assertEquals(2.0, squareRootOfFour,
         "There seems to be something wrong with Math.sqrt!");
   }

   @Test
   void testDivision() {
      double n = 5 / 2 * 3;
      println(n);
      assertEquals(7.5, n,
         "5/2 * 3 doesn't yield 7.5 -> mysterious...");
   }
}`,
    })

}
