import type { EosModule } from "../../compiler/eos/EosModule";
import { EosCompiler } from "../../compiler/eos/EosCompiler";
import type { OutlineNode } from "./OutlineNode";

/**
 * Outline of an EOS program: methods with their parameters and variables, variables of the program
 */
export function buildEosOutline(sourceCode: string): OutlineNode[] {
    const { program, methodTables }: EosModule = EosCompiler.analyze(sourceCode);
    const nodes: OutlineNode[] = [];

    for (const statement of program!.statements) {
        if (statement.kind == "declaration") nodes.push(...statement.variables!.map(variableNode));
    }
    for (const { symbol, range, name } of program!.methods) {
        if (name.name == "") continue;
        nodes.push({
            kind: "method", name: name.name, detail: symbol!.getDeclaration().substring(symbol!.getDeclaration().indexOf("(")), range,
            selectionRange: name.range, children: methodTables.get(symbol!)!.getVariables().filter(v => v.kind == "local").map(variableNode)
        });
    }
    return nodes.sort((a, b) => a.range.startLineNumber - b.range.startLineNumber || a.range.startColumn - b.range.startColumn);
}

function variableNode(variable: { identifier: string, identifierRange: OutlineNode["range"], type: { identifier: string } }): OutlineNode {
    return {
        kind: "property", name: variable.identifier, detail: ": " + variable.type.identifier,
        range: variable.identifierRange, selectionRange: variable.identifierRange, children: []
    };
}
