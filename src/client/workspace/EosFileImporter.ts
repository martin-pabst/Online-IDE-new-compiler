import { ProgrammingLanguageData } from "../../compiler/common/programminglanguage/ProgrammingLanguageData";
import type { ExportedWorkspace } from "./WorkspaceImporterExporter";

export function isEosFile(filename: string): boolean {
    return filename.toLowerCase().endsWith("." + ProgrammingLanguageData.EOS.fileEndingWithOutDot);
}

/**
 * Text of an .eos file. The original EOS IDE (Windows) stored its files in Windows-1252 and wrote a line
 * "// EOS 1.5 - Programm" at the beginning, which has no meaning any more.
 */
export function decodeEosFile(bytes: Uint8Array<ArrayBuffer>): string {
    let text: string;
    try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch (e) {
        text = new TextDecoder("windows-1252").decode(bytes);
    }
    return text.replaceAll("\r\n", "\n").replace(/^\s*\/\/ *EOS *[\d.]* *- *Programm[^\n]*(\n|$)/i, "");
}

/**
 * Makes a workspace from .eos files.
 */
export async function importEosFiles(files: File[]): Promise<ExportedWorkspace> {
    const modules = await Promise.all(files.map(async (file, i) => ({
        name: file.name, text: decodeEosFile(new Uint8Array(await file.arrayBuffer())), id: i + 1,
        identical_to_repository_version: false, isFolder: false
    })));
    return {
        name: files.length == 1 ? files[0].name.replace(/\.eos$/i, "") : "EOS", id: 1, modules,
        settings: { language: ProgrammingLanguageData.EOS.name, libraries: [] }
    };
}
