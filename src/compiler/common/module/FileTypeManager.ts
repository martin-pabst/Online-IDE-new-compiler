import { ProgrammingLanguage } from "../programminglanguage/ProgrammingLanguage";
import { ProgrammingLanguageData } from "../programminglanguage/ProgrammingLanguageData";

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
        { name: "Python-Quelltext", file_type: 0, iconclass: "img_file-python", language: ProgrammingLanguageData.Python.monacoLanguageSelector, suffix: "." + ProgrammingLanguageData.Python.fileEndingWithOutDot }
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