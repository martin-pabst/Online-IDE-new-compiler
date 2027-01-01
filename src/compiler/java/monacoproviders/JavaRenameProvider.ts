import { GUIFile } from "../../../client/workspace/File.ts";
import { IMain } from "../../common/IMain.ts";
import { BaseMonacoProvider } from "../../common/monacoproviders/BaseMonacoProvider.ts";
import { UsagePosition } from "../../common/UsagePosition.ts";
import { JavaLanguage } from "../JavaLanguage.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule.ts";
import * as monaco from 'monaco-editor'
import { JavaMethod } from "../types/JavaMethod.ts";
import { FileProtectionMessages } from "../../../client/main/gui/language/FileProtectionMessages.ts";
import { RecordComponentSymbols } from "./RecordComponentSymbols.ts";


export class JavaRenameProvider extends BaseMonacoProvider implements monaco.languages.RenameProvider {

    constructor(language: JavaLanguage) {
        super(language);
        monaco.languages.registerRenameProvider(language.monacoLanguageSelector, this);
    }

    provideRenameEdits(model: monaco.editor.ITextModel, position: monaco.Position, newName: string, token: monaco.CancellationToken):
        monaco.languages.ProviderResult<monaco.languages.WorkspaceEdit & monaco.languages.Rejection> {

        let main = this.findMainForModel(model);
        if (!main) return;

        let editor = monaco.editor.getEditors().find(e => e.getModel() == model);
        if (!editor) return;

        let usagePosition = this.getUsagePosition(main, position, editor);

        if (!usagePosition) {
            return;
        }

        let edits: monaco.languages.IWorkspaceTextEdit[] = [];
        let ranges: Set<string> = new Set();

        for (let up of this.getAllUsagePositions(main, usagePosition)) {
            if(up.file instanceof GUIFile){
                if(up.file.isProtectedFromUser()) {
                    return { edits: [], rejectReason: FileProtectionMessages.renameConcernsProtectedFile() };
                }
                if(ranges.has(up.range.startLineNumber + "_" + up.range.startColumn))
                    if (!up.file.getMonacoModel()!?.uri) continue;
                let id: string = up.file.name + "_" + up.range.startLineNumber + "_" + up.range.startColumn;

                if(ranges.has(id)) continue;
                ranges.add(id);

                edits.push({
                    resource: up.file.getMonacoModel()!.uri,
                    versionId: up.file.getMonacoModel()!.getVersionId(),
                    textEdit: { range: up.range, text: newName }
                })
            }
        }

        return {
            edits: edits
        }
    }

    resolveRenameLocation?(model: monaco.editor.ITextModel, position: monaco.Position, token: monaco.CancellationToken): monaco.languages.ProviderResult<monaco.languages.RenameLocation & monaco.languages.Rejection> {
        let main = this.findMainForModel(model);
        if (!main) return;

        let editor = monaco.editor.getEditors().find(e => e.getModel() == model);
        if (!editor) return;

        let usagePosition = this.getUsagePosition(main, position, editor);
        if (!usagePosition) return;

        // Monaco shows a rejectReason to the user only if it comes from this method, not if it comes from provideRenameEdits
        let concernsProtectedFile = this.getAllUsagePositions(main, usagePosition)
            .some(up => up.file instanceof GUIFile && up.file.isProtectedFromUser());

        return {
            range: usagePosition?.range,
            text: usagePosition?.symbol.identifier,
            rejectReason: concernsProtectedFile ? FileProtectionMessages.renameConcernsProtectedFile() : undefined
        }
    }

    /** all positions in the workspace which have to be changed when the symbol at the given position is renamed */
    private getAllUsagePositions(main: IMain, usagePosition: UsagePosition): UsagePosition[] {
        let symbol = usagePosition.symbol;
        if(usagePosition.symbol instanceof JavaMethod && usagePosition.symbol.isConstructor){
            symbol = usagePosition.symbol.classEnumInterface;
        }

        // record component: its field, accessor and canonical constructor parameter are renamed together
        let modules = <JavaCompiledModule[]>main.getCompiler().getAllModules();
        let recordComponentUsages = RecordComponentSymbols.usagePositions(symbol, modules);

        return modules.flatMap(module => recordComponentUsages?.filter(up => up.file === module.file)
            ?? module.getUsagePositionsForSymbol(symbol) ?? []);
    }

    getUsagePosition(main: IMain, position: monaco.Position, editor: monaco.editor.ICodeEditor): UsagePosition | undefined {
        if (editor.getModel()?.getLanguageId() != 'myJava') return undefined;

        let module = <JavaCompiledModule>main.getCurrentWorkspace()?.getModuleForMonacoModel(editor.getModel());
        if (!module) return;

        return module.compiledSymbolsUsageTracker.findSymbolAtPosition(position);
    }

}