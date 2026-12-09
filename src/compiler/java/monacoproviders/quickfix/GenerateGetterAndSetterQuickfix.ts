import { editor, languages } from "monaco-editor";
import { Quickfix } from "./Quickfix";
import { JavaField } from "../../types/JavaField";
import { ASTClassDefinitionNode, ASTFieldDeclarationNode, ASTMethodDeclarationNode } from "../../parser/AST";
import { JavaCompiledModule } from "../../module/JavaCompiledModule";
import { TokenType } from "../../TokenType";
import { AccessorGenerator } from "../completion/ClassBodyGenerators";
import { MonacoProviderLanguage } from "../MonacoProviderLanguage";


class GenerateGetterAndSetterQuickfix extends Quickfix {

    constructor(private fieldNode: ASTFieldDeclarationNode, private field: JavaField, private lineToInsert: number, private type: "getter" | "setter" | "both") {
        super({
            startLineNumber: field.identifierRange.startLineNumber,
            startColumn: 0,
            endLineNumber: field.identifierRange.endLineNumber,
            endColumn: field.identifierRange.endColumn
        });
    }

    provideCodeAction(model: editor.ITextModel): languages.CodeAction | undefined {
        if(!this.field?.type) return;

        // indentation of the class body (line of the field declaration) and indentation unit of the editor
        let baseIndentation = model.getLineContent(this.field.identifierRange.startLineNumber).match(/^\s*/)![0];
        let options = model.getOptions();
        let unit = options.insertSpaces ? " ".repeat(options.indentSize ?? options.tabSize) : "\t";
        let format = (code: string) => "\n" + AccessorGenerator.indent(code, baseIndentation, unit) + "\n";

        let title = "";
        let text = "";
        let getterText = format(AccessorGenerator.getter(this.field));
        let setterText = format(AccessorGenerator.setter(this.field));

        switch (this.type) {
            case "getter":
                title = MonacoProviderLanguage.addGetterFor(this.field.identifier);
                text = getterText;
                break;
            case "setter":
                title = MonacoProviderLanguage.addSetterFor(this.field.identifier);
                text = setterText;
                break;
            case "both":
                title = MonacoProviderLanguage.addGetterAndSetterFor(this.field.identifier);
                text = getterText + setterText;
                break;
        }

        let edits: languages.IWorkspaceTextEdit[] = [
            {
                resource: model.uri,
                textEdit: {
                    range: { startLineNumber: this.lineToInsert, startColumn: 0, endLineNumber: this.lineToInsert, endColumn: 0 },
                    text: text
                },
                versionId: model.getVersionId()
            }
        ]

        if(this.field.visibility == TokenType.keywordPublic){
            let range = this.fieldNode.type?.range;
            if(range){
                edits.push({
                    resource: model.uri,
                    textEdit: {
                        range: { startLineNumber: range.startLineNumber, startColumn: range.startColumn, endLineNumber: this.field.identifierRange.startLineNumber, endColumn: range.startColumn },
                        text: "private "
                    },
                    versionId: model.getVersionId()
                })
            }
        }

        return {
            title: title, //this.message,
            diagnostics: [],
            kind: 'quickfix',
            edit: {
                edits: edits
            }
        }


    }



}


export class GenerateGetterAndSetterQuickfixHelper {
    static start(module: JavaCompiledModule) {
        if(!module.ast) return;
        for (let klassNode of module.ast.innerTypes.filter(ast => ast.kind == TokenType.keywordClass && !ast.isMainClass)) {
            klassNode = klassNode as ASTClassDefinitionNode;
            let klass = klassNode.resolvedType;
            if (!klass) continue;
            let methodMap: Map<string, ASTMethodDeclarationNode> = new Map();
            klassNode.methods.forEach(m => methodMap.set(m.identifier, m));
            GenerateGetterAndSetterQuickfixHelper.generateQuickfixesForField(klassNode, methodMap);
        }
    }

    static generateQuickfixesForField(classNode: ASTClassDefinitionNode, methodMap: Map<string, ASTMethodDeclarationNode>): void {

        if (classNode.fieldsOrInstanceInitializers.length == 0) return;

        let lineToInsert = classNode.fieldsOrInstanceInitializers[classNode.fieldsOrInstanceInitializers.length - 1].range.endLineNumber + 1;
        let lastConstructor = methodMap.get(classNode.identifier);
        if (lastConstructor) lineToInsert = Math.max(lineToInsert, lastConstructor.range.endLineNumber + 1);

        for (let fieldNode of classNode.fieldsOrInstanceInitializers.filter(node => node.kind == TokenType.fieldDeclaration)) {
            let field = fieldNode.resolvedField;
            if (!field || !AccessorGenerator.canHaveGetter(field)) continue;
            let getterNeeded = !methodMap.get(AccessorGenerator.accessorName("get", field));
            let setterNeeded = AccessorGenerator.canHaveSetter(field) && !methodMap.get(AccessorGenerator.accessorName("set", field));

            if (getterNeeded) {
                classNode.module.quickfixes.push(new GenerateGetterAndSetterQuickfix(fieldNode, field, lineToInsert, "getter"));
            }
            if (setterNeeded) {
                classNode.module.quickfixes.push(new GenerateGetterAndSetterQuickfix(fieldNode, field, lineToInsert, "setter"));
            }
            if (getterNeeded && setterNeeded) {
                classNode.module.quickfixes.push(new GenerateGetterAndSetterQuickfix(fieldNode, field, lineToInsert, "both"));
            }
        }


    }

}