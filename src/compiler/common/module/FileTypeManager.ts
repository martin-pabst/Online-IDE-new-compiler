import { ProgrammingLanguage } from "../programminglanguage/ProgrammingLanguage";
import { ProgrammingLanguageData } from "../programminglanguage/ProgrammingLanguageData";
import { lm } from "../../../tools/language/LanguageManager";

type FileType = {
    name: string,
    file_type: number,
    iconclass: string,
    language: string,
    suffix: string
}


export class FileTypeManager {
    static filetypes: FileType[] = [
        { name: "Textdatei", file_type: 1, iconclass: "img_file-text", language: "text", suffix: ".txt" },
        { name: "Java-Quelltext", file_type: 0, iconclass: "img_file-java", language: ProgrammingLanguageData.Java.monacoLanguageSelector, suffix: "." + ProgrammingLanguageData.Java.fileEndingWithOutDot },
        { name: "JSON-Datei", file_type: 1, iconclass: "img_file-json", language: "json", suffix: ".json" },
        { name: "XML-Datei", file_type: 1, iconclass: "img_file-xml", language: "xml", suffix: ".xml" },
        { name: "CSV-Datei", file_type: 1, iconclass: "img_file-csv", language: "csv", suffix: ".csv" },
        { name: "Markup", file_type: 1, iconclass: "img_file-md", language: "md", suffix: ".md" },
        { name: "Assembler-Quelltext", file_type: 0, iconclass: "img_file-assembly", language: ProgrammingLanguageData.ByAssembly.monacoLanguageSelector, suffix: "." + ProgrammingLanguageData.ByAssembly.fileEndingWithOutDot },
        { name: "Python-Quelltext", file_type: 0, iconclass: "img_file-python", language: ProgrammingLanguageData.Python.monacoLanguageSelector, suffix: "." + ProgrammingLanguageData.Python.fileEndingWithOutDot },
        { name: "EOS-Quelltext", file_type: 0, iconclass: "img_file-eos", language: ProgrammingLanguageData.EOS.monacoLanguageSelector, suffix: "." + ProgrammingLanguageData.EOS.fileEndingWithOutDot }
    ];

    static fileTypeToIconClass(file_type: number): string {
        for (let ft of this.filetypes) {
            if (ft.file_type == file_type) return ft.iconclass;
        }
        return "java";
    }

    // static suffixToFileType(suffix: string): FileType {
    //     for(let ft of this.filetypes){
    //         if(ft.suffix == suffix) return ft;
    //     }
    //     return this.filetypes[0];
    // }

    /**
     * A source file of programming language X in a workspace of programming language Y is displayed
     * with its own icon, but is neither compiled nor executed.
     */
    static isInactiveFile(filename: string, currentLanguage: ProgrammingLanguage): boolean {
        if (!currentLanguage) return false;
        let ft = this.filenameToFileType(filename, currentLanguage);
        return ft.file_type == 0 && ft.suffix != "." + currentLanguage.fileEndingWithOutDot;
    }

    private static shortLanguageName(suffix: string): string {
        if (suffix == "." + ProgrammingLanguageData.ByAssembly.fileEndingWithOutDot) return lm({ "de": "Assembler", "en": "assembly" });
        if (suffix == "." + ProgrammingLanguageData.Python.fileEndingWithOutDot) return "Python";
        if (suffix == "." + ProgrammingLanguageData.EOS.fileEndingWithOutDot) return "EOS";
        return "Java";
    }

    /** Explanation for inactive files (see isInactiveFile): tooltip and info bar of the editor. */
    static inactiveFileMessage(filename: string, currentLanguage: ProgrammingLanguage): string {
        let fileLanguage = this.shortLanguageName(this.filenameToFileType(filename, currentLanguage).suffix);
        let workspaceLanguage = this.shortLanguageName("." + currentLanguage.fileEndingWithOutDot);
        return lm({
            "de": `${fileLanguage}-Datei – wird in einem ${workspaceLanguage}-Workspace nicht kompiliert oder ausgeführt.`,
            "en": `${fileLanguage} file – is not compiled or run in a ${workspaceLanguage} workspace.`
        });
    }

    /** Sets icon, dimming and tooltip of the node of a file in a treeview. */
    static applyToNode(node: { iconClass: string, iconInactive: boolean, iconTooltip: string }, filename: string, currentLanguage: ProgrammingLanguage): void {
        node.iconClass = this.filenameToFileType(filename, currentLanguage).iconclass;
        let inactive = this.isInactiveFile(filename, currentLanguage);
        node.iconInactive = inactive;
        node.iconTooltip = inactive ? this.inactiveFileMessage(filename, currentLanguage) : "";
    }

    /** Icon while the user enters the name of a new file: a source file of the workspace's language */
    static iconClassOfNewFile(currentLanguage: ProgrammingLanguage): string {
        return this.filenameToFileType("", currentLanguage).iconclass;
    }

    static filenameToFileType(filename: string, currentLanguage: ProgrammingLanguage): FileType {
        for (let ft of this.filetypes) {
            if (filename.endsWith(ft.suffix)) return ft;
        }
        if (currentLanguage) {
            let ft = this.filetypes.find(ft => ft.suffix == "." + currentLanguage.fileEndingWithOutDot);
            if (ft) return ft;
        }

        return this.filetypes[0];
    }


}