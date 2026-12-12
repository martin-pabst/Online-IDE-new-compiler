import { IPosition } from "../../../common/range/Position";
import { JavaLocalVariable } from "../../codegenerator/JavaLocalVariable";
import { JavaSymbolTable } from "../../codegenerator/JavaSymbolTable";
import { JavaClass } from "../../types/JavaClass";
import { JavaEnum } from "../../types/JavaEnum";
import { JavaField } from "../../types/JavaField";
import { JavaParameter } from "../../types/JavaParameter";
import { TokenType } from "../../TokenType";
import { CursorInfo } from "./CompletionRequest";

export type LocalVariable = JavaLocalVariable | JavaParameter;

/**
 * Local variables, parameters and fields which are visible at the cursor position
 */
export class VisibleVariables {

    /**
     * Local variables and parameters declared before position, innermost scope first
     */
    static localVariables(symbolTable: JavaSymbolTable | undefined, position: IPosition): LocalVariable[] {
        let variables: LocalVariable[] = [];
        let identifiers: Set<string> = new Set();
        let isMainMethod = symbolTable?.methodContext?.isMainMethod() ?? false;
        let cursorModule = symbolTable?.module;

        for (let table = symbolTable; table; table = table.parent) {
            // console/expression editor of the visual debugger in a paused program: parent tables belong to the
            // program's module, so their positions can't be compared with the cursor position
            let sameModule = table.module === cursorModule;
            table.identifierToSymbolMap.forEach((symbol, identifier) => {
                if (identifiers.has(identifier) || identifier.startsWith("$")) return;
                if (isMainMethod && identifier == "args") return;
                if (sameModule && !VisibleVariables.isDeclaredBefore(symbol, position)) return;
                identifiers.add(identifier);
                variables.push(symbol);
            })
        }
        return variables;
    }

    private static isDeclaredBefore(symbol: LocalVariable, position: IPosition): boolean {
        let range = symbol.identifierRange;
        if (!range || range.startLineNumber < 1) return true;
        return range.startLineNumber < position.lineNumber ||
            range.startLineNumber == position.lineNumber && range.endColumn <= position.column;
    }

    /**
     * Fields of the class at cursor position and its base classes (without the private fields of base classes)
     */
    static fields(classContext: CursorInfo["classContext"]): JavaField[] {
        let klass = classContext?.kind == "static" ? classContext.nonPrimitiveType : classContext;
        if (!klass || (klass.kind != "class" && klass.kind != "enum")) return [];
        let fields: JavaField[] = [];
        let isOwnClass = true;
        for (let c: JavaClass | JavaEnum | undefined = <JavaClass | JavaEnum>klass; c; c = <JavaClass | undefined>c.getExtends()) {
            fields.push(...c.getFields().filter(f => f.identifier != "class" && !f.identifier.startsWith("$") &&
                (isOwnClass || f.visibility != TokenType.keywordPrivate)));
            isOwnClass = false;
        }
        return fields;
    }

    static names(symbolTable: JavaSymbolTable | undefined, classContext: CursorInfo["classContext"], position: IPosition): Set<string> {
        return new Set([...VisibleVariables.localVariables(symbolTable, position), ...VisibleVariables.fields(classContext)]
            .map(v => v.identifier));
    }

    /**
     * identifier, or identifier with appended number if identifier is in use
     */
    static unusedName(identifier: string, usedNames: Set<string>): string {
        if (!usedNames.has(identifier)) return identifier;
        let i = 2;
        while (usedNames.has(identifier + i)) i++;
        return identifier + i;
    }

}
