import type { CompilerFile } from "./CompilerFile";

/**
 * A user library version as the compilers see it (see documentation/claude-tasks/user-libraries/user-libraries.md).
 * Java compiles its files as hidden modules together with the files of the workspace (see TypeNameResolver), Python
 * writes them into a package of the engine's file system.
 */
export type CompilerUserLibrary = {
    /** id of the library version (database id); Java: part of the runtime keys of the library's types */
    versionId: number;
    /** name of the library */
    name: string;
    /** version number (1, 2, 3, ...) */
    version: number;
    /** source files; their names are paths relative to the library's root folder, e.g. "graphs/Graph.java" */
    files: CompilerFile[];
    /** optional system libraries (gng, nrw, niedersachsen) the library needs */
    systemLibraries: string[];
    /** only Python: name of the package (users write from <pythonPackage> import ...) */
    pythonPackage?: string;
}
