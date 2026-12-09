import * as monaco from 'monaco-editor';
import type { LspHover, LspSignatureHelp } from "../languageserver/LspTypes";
import { PythonLspProvider } from "./PythonLspProvider";

export class PythonHoverProvider extends PythonLspProvider implements monaco.languages.HoverProvider {

    async provideHover(model: monaco.editor.ITextModel, position: monaco.Position, token: monaco.CancellationToken): Promise<monaco.languages.Hover | undefined> {
        const context = this.getDocumentContext(model);
        if (!context) return undefined;

        const hover = await context.server.request<LspHover | null>("textDocument/hover", {
            textDocument: { uri: context.uri },
            position: this.toLspPosition(position)
        });
        if (!hover || token.isCancellationRequested) return undefined;

        let contents: monaco.IMarkdownString[] = [];
        if (Array.isArray(hover.contents)) {
            contents = hover.contents.map(c => typeof c == "string" ? { value: c } : { value: "```" + c.language + "\n" + c.value + "\n```" });
        } else {
            const markdown = this.toMarkdown(hover.contents);
            if (markdown) contents = [markdown];
        }
        if (contents.length == 0) return undefined;

        return {
            contents: contents,
            range: hover.range ? this.toRange(hover.range) : undefined
        };
    }
}

export class PythonSignatureHelpProvider extends PythonLspProvider implements monaco.languages.SignatureHelpProvider {

    signatureHelpTriggerCharacters = ["(", ","];
    signatureHelpRetriggerCharacters = [")"];

    async provideSignatureHelp(model: monaco.editor.ITextModel, position: monaco.Position, token: monaco.CancellationToken,
        context: monaco.languages.SignatureHelpContext): Promise<monaco.languages.SignatureHelpResult | undefined> {

        const documentContext = this.getDocumentContext(model);
        if (!documentContext) return undefined;

        const help = await documentContext.server.request<LspSignatureHelp | null>("textDocument/signatureHelp", {
            textDocument: { uri: documentContext.uri },
            position: this.toLspPosition(position),
            context: {
                triggerKind: context.triggerKind == monaco.languages.SignatureHelpTriggerKind.TriggerCharacter ? 2
                    : context.triggerKind == monaco.languages.SignatureHelpTriggerKind.ContentChange ? 3 : 1,
                triggerCharacter: context.triggerCharacter,
                isRetrigger: context.isRetrigger
            }
        });
        if (!help || !help.signatures || help.signatures.length == 0 || token.isCancellationRequested) return undefined;

        return {
            value: {
                signatures: help.signatures.map(signature => ({
                    label: signature.label,
                    documentation: this.toMarkdown(signature.documentation),
                    parameters: (signature.parameters ?? []).map(p => ({
                        label: p.label,
                        documentation: this.toMarkdown(p.documentation)
                    })),
                    activeParameter: signature.activeParameter
                })),
                activeSignature: help.activeSignature ?? 0,
                activeParameter: help.activeParameter ?? 0
            },
            dispose: () => { }
        };
    }
}
