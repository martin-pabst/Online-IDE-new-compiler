// API documentation of the Java runtime classes (JavaRuntimeLibraryComments.ts,
// about 290 kB) is shown in editor hovers only. The headless build compiles
// and runs, so every `JRC.someComment` is a function returning "". Compiler
// error messages are separate (JavaCompilerMessages) and stay complete.
const noComment = () => "";
export const JRC: Record<string, () => string> = new Proxy({}, { get: () => noComment });
