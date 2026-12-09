/**
 * Results of the last test run, per node of the test tree. Part of the embedded IDE's api (ExitStatus.testProgress),
 * so the field names stay as they were when only Java was supported: classIdentifier is the identifier of a
 * TestGroup (empty for the root and for tests), methodIdentifier the identifier of a TestCase (empty otherwise).
 */
export type TestProgress = {
    overall: number,
    passed: number,
    failed: number,
    classIdentifier: string,
    methodIdentifier: string,
    children: TestProgress[]
}
