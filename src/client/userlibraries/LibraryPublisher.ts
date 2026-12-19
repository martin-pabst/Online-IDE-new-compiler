import { RequiredResources } from "../../compiler/common/interpreter/RequiredResources";
import { FileTypeManager } from "../../compiler/common/module/FileTypeManager";
import type { JavaCompiler } from "../../compiler/java/JavaCompiler";
import type { Main } from "../main/Main";
import type { GUIFile } from "../workspace/File";
import type { Workspace } from "../workspace/Workspace";
import { JavaApiSummary } from "./JavaApiSummary";
import { PythonApiSummary } from "./PythonApiSummary";
import type { LibraryApiSummary, LibraryFileData } from "./UserLibraryData";

export type PublishData = {
    /** compilation errors ("file, line: message"); publishing is refused if there are any */
    errors: string[],
    files: LibraryFileData[],
    api: LibraryApiSummary,
    systemLibraries: string[]
}

/**
 * Collects what is published from a workspace: compiles it (it becomes the current workspace), checks that it has
 * no errors, flushes pending file updates (the library equals the stored workspace) and collects source files, API
 * summary and system libraries.
 */
export class LibraryPublisher {

    constructor(private main: Main) { }

    /**
     * Makes the workspace the current one (if it isn't) and waits until it is compiled
     */
    async compile(workspace: Workspace): Promise<void> {
        if (this.main.getCurrentWorkspace() !== workspace) {
            this.main.projectExplorer.setWorkspaceActive(workspace, true);
        }
        let resources = RequiredResources.whenLoaded();
        if (resources) await resources;
        await this.main.getCompiler()?.finishPendingCompilation();
        await this.main.networkManager.sendUpdatesAsync(true);
    }

    static languageOf(workspace: Workspace): string {
        return workspace.settings?.language ?? "Java";
    }

    /**
     * Top level folders of a python workspace which contain python files: the candidates for the package of a
     * python library
     */
    pythonPackageFolders(workspace: Workspace): GUIFile[] {
        return workspace.getFiles().filter(f => f.isFolder && f.parent_folder_id == null
            && /^[A-Za-z_][A-Za-z0-9_]*$/.test(f.name)
            && f.getFolderContentsRecursively(workspace.getFiles()).some(c => !c.isFolder && this.#isSourceFile(c, workspace)));
    }

    #isSourceFile(file: GUIFile, workspace: Workspace): boolean {
        let language = this.main.getCurrentProgrammingLanguage();
        let fileType = FileTypeManager.filenameToFileType(file.name, language);
        return LibraryPublisher.languageOf(workspace) == "Python" ? fileType.language == "python" : fileType.language == "myJava";
    }

    /**
     * @param pythonPackage only Python: top level folder whose content is published (paths relative to it)
     */
    collect(workspace: Workspace, pythonPackage?: string): PublishData {
        let compiler = this.main.getCompiler();
        let isPython = LibraryPublisher.languageOf(workspace) == "Python";

        let sourceFiles = workspace.getFiles().filter(f => !f.isFolder && this.#isSourceFile(f, workspace));
        let paths: Map<GUIFile, string> = new Map();
        for (let file of sourceFiles) {
            let path = [...workspace.getPath(file), file.name];
            if (isPython) {
                if (path[0] != pythonPackage || path.length < 2) continue;
                path = path.slice(1);
            }
            paths.set(file, path.join("/"));
        }
        let publishedFiles = Array.from(paths.keys());

        let errors: string[] = [];
        for (let file of (isPython ? publishedFiles : sourceFiles)) {
            for (let error of compiler?.getSortedAndFilteredErrors(file) ?? []) {
                if (error.level != "error") continue;
                errors.push(`${file.name}, ${error.range.startLineNumber}: ${error.message}`);
            }
        }

        let files: LibraryFileData[] = publishedFiles.map(f => ({ path: paths.get(f)!, text: f.getText() }));

        let api: LibraryApiSummary = isPython
            ? PythonApiSummary.generate(publishedFiles.map(f => ({ path: paths.get(f)!, text: f.getText() })), pythonPackage ?? "")
            : JavaApiSummary.generate((<JavaCompiler>compiler).moduleManager, publishedFiles);

        return {
            errors,
            files,
            api,
            systemLibraries: isPython ? [] : (workspace.settings.libraries ?? []).slice()
        };
    }
}
