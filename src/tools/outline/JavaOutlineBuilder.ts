import type {
    ASTClassDefinitionNode, ASTEnumDefinitionNode, ASTFieldDeclarationNode, ASTGlobalNode, ASTInterfaceDefinitionNode,
    ASTMethodDeclarationNode, ASTNodeWithModifiers
} from "../../compiler/java/parser/AST";
import { Lexer } from "../../compiler/java/lexer/Lexer";
import { JavaCompiledModule } from "../../compiler/java/module/JavaCompiledModule";
import { Parser } from "../../compiler/java/parser/Parser";
import { TokenType } from "../../compiler/java/TokenType";
import { JavaCompilerStringConstants } from "../../compiler/java/JavaCompilerStringConstants";
import { CompilerFile } from "../../compiler/common/module/CompilerFile";
import type { OutlineNode, OutlineOptions, OutlineRange } from "./OutlineNode";

type TypeNode = ASTClassDefinitionNode | ASTEnumDefinitionNode | ASTInterfaceDefinitionNode;

/**
 * Outline of java source code: public classes, enums and interfaces with their methods, fields, enum values and
 * inner types. It is built from the AST of the compiler's parser:
 *  - buildJavaOutline lexes and parses the text itself (e.g. the API of a library, no compiler needed),
 *  - buildJavaOutlineFromAst uses the AST which the compiler already made (e.g. for the editor's outline panel).
 */
export function buildJavaOutline(sourceCode: string, options: OutlineOptions = {}): OutlineNode[] {
    let module = new JavaCompiledModule(new CompilerFile("outline.java"));
    module.storeLexerOutput(new Lexer().lex(sourceCode));
    new Parser(module).parse();
    return buildJavaOutlineFromAst(module.ast!, sourceCode, options, module.mainClass);
}

/**
 * @param sourceCode the text the AST was made from; optional, only needed for the details of methods
 * (parameters), see JavaOutlineBuilder.detailOf
 */
export function buildJavaOutlineFromAst(ast: ASTGlobalNode, sourceCode?: string, options: OutlineOptions = {}, mainClass?: ASTClassDefinitionNode): OutlineNode[] {
    return new JavaOutlineBuilder(sourceCode?.split("\n"), options).build(ast.innerTypes, mainClass);
}

class JavaOutlineBuilder {

    constructor(private lines: string[] | undefined, private options: OutlineOptions) {
    }

    /**
     * @param mainClass invisible class of the main program: its methods (functions outside of classes) are listed
     * at top level, between the types in the order of the source code
     */
    build(types: TypeNode[], mainClass?: ASTClassDefinitionNode): OutlineNode[] {
        let result = types.filter(t => !t.isAnonymousInnerType && !(t.kind == TokenType.keywordClass && t.isMainClass))
            .filter(t => this.isShown(t, undefined)).map(t => this.#typeNode(t));
        if (mainClass) {
            for (let method of mainClass.methods) {
                if (method.identifier == JavaCompilerStringConstants.mainMethodIdentifier || !this.isShown(method, undefined)) continue;
                result.push(this.#methodNode(method));
            }
            result.sort((a, b) => a.range.startLineNumber - b.range.startLineNumber || a.range.startColumn - b.range.startColumn);
        }
        return result;
    }

    /**
     * @param container type declaring the member; undefined for top level types. Members of interfaces are public.
     */
    isShown(member: ASTNodeWithModifiers, container: TypeNode | undefined): boolean {
        if (!this.options.onlyPublic) return true;
        if (container?.kind == TokenType.keywordInterface) return true;
        return !!member.hasVisibilityModifier
            && (member.visibility == TokenType.keywordPublic || member.visibility == TokenType.keywordProtected);
    }

    #typeNode(type: TypeNode): OutlineNode {
        let kind: OutlineNode["kind"] = type.kind == TokenType.keywordEnum ? "enum" : type.kind == TokenType.keywordInterface ? "interface"
            : type.isRecord ? "record" : "class";
        let children: OutlineNode[] = [];

        // record components (their accessors and the canonical constructor aren't in the AST unless declared)
        if (type.kind == TokenType.keywordClass) {
            for (let component of type.recordComponents ?? []) {
                children.push({
                    kind: "property", name: component.identifier, range: component.range, selectionRange: component.identifierRange, children: []
                });
            }
        }

        if (type.kind == TokenType.keywordEnum) {
            for (let value of type.valueNodes) {
                children.push({
                    kind: "enumMember", name: value.identifier, range: value.range, selectionRange: value.identifierRange, children: []
                });
            }
        }

        for (let field of type.fieldsOrInstanceInitializers) {
            if (field.kind != TokenType.fieldDeclaration || !this.isShown(field, type)) continue;
            children.push(this.#fieldNode(field, type));
        }

        for (let method of type.methods) {
            if (!this.isShown(method, type)) continue;
            children.push(this.#methodNode(method));
        }

        for (let inner of type.innerTypes) {
            if (inner.isAnonymousInnerType || !this.isShown(inner, type)) continue;
            children.push(this.#typeNode(inner));
        }

        return { kind, name: type.identifier, range: type.range, selectionRange: type.identifierRange, children };
    }

    #fieldNode(field: ASTFieldDeclarationNode, container: TypeNode): OutlineNode {
        // fields of interfaces are constants implicitly
        let isConstant = field.isFinal || container.kind == TokenType.keywordInterface;
        return {
            kind: isConstant ? "constant" : "property", name: field.identifier,
            range: field.range, selectionRange: field.identifierRange, children: []
        };
    }

    #methodNode(method: ASTMethodDeclarationNode): OutlineNode {
        return {
            kind: "method", name: method.identifier, detail: this.#detailOf(method),
            range: method.range, selectionRange: method.identifierRange, children: []
        };
    }

    /** "(String name)": the source text from the method's identifier to the opening parenthesis's closing partner */
    #detailOf(method: ASTMethodDeclarationNode): string | undefined {
        let range: OutlineRange = method.identifierRange;
        let line = this.lines?.[range.startLineNumber - 1];
        if (line == null) return undefined;
        let rest = line.substring(range.endColumn - 1);
        let end = rest.indexOf(")");
        return end >= 0 ? rest.substring(0, end + 1).trim() : undefined;
    }
}
