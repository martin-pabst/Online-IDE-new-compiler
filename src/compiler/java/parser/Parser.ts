import { EmptyRange, Range } from "../../common/range/Range.ts";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { Token } from "../lexer/Token.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule.ts";
import { TokenType } from "../TokenType";
import {
    ASTAnnotationNode,
    ASTAnonymousClassNode,
    ASTArrayTypeNode,
    ASTBaseTypeNode,
    ASTBlockNode,
    ASTClassDefinitionNode,
    ASTEnumDefinitionNode,
    ASTEnumValueNode,
    ASTFieldDeclarationNode,
    ASTGenericParameterDeclarationNode,
    ASTGenericTypeInstantiationNode,
    ASTInterfaceDefinitionNode, ASTMethodDeclarationNode,
    ASTNewObjectNode,
    ASTNodeWithModifiers, ASTParameterNode, ASTStatementNode, ASTTypeNode, ASTWildcardTypeNode, TypeScope,
    type ASTImportStatementNode
} from "./AST.ts";
import { ASTNodeFactory } from "./ASTNodeFactory.ts";
import { StatementParser } from "./StatementParser.ts";
import { JavaCompilerStringConstants } from "../JavaCompilerStringConstants.ts";
import type { Visibility } from "../types/Visibility.ts";
import { libraryKeyPrefix } from "../types/RuntimeNames.ts";

export class Parser extends StatementParser {


    static forwardToInsideClass = [TokenType.keywordPublic, TokenType.keywordPrivate, TokenType.keywordProtected, TokenType.keywordVoid,
    TokenType.identifier, TokenType.rightCurlyBracket, TokenType.keywordStatic, TokenType.keywordAbstract,
    TokenType.keywordClass, TokenType.keywordEnum, TokenType.keywordInterface];

    static visibilityModifiers = [TokenType.keywordPrivate, TokenType.keywordProtected, TokenType.keywordPublic];
    static classOrInterfaceOrEnum = [TokenType.keywordClass, TokenType.keywordEnum, TokenType.keywordInterface];

    static visibilityModifiersOrTopLevelTypeDeclaration = Parser.visibilityModifiers.concat(Parser.classOrInterfaceOrEnum).concat([TokenType.keywordAbstract]);

    static mainClassCounter = 0;

    collectedAnnotations: ASTAnnotationNode[] = [];

    mainMethodStatements: ASTStatementNode[] = [];

    constructor(private javaCompiledModule: JavaCompiledModule) {
        super(javaCompiledModule);
        this.nodeFactory = new ASTNodeFactory(this);
        this.initializeAST();
    }

    initializeAST() {
        let globalRange = {
            startLineNumber: 0, startColumn: 0,
            endLineNumber: this.endToken.range.endLineNumber + 1, endColumn: this.endToken.range.endColumn + 1
        };

        this.javaCompiledModule.ast = {
            kind: TokenType.global,
            range: globalRange,
            innerTypes: [],
            mainProgramNode: this.nodeFactory.buildMainProgramNode(this.cct),
            collectedTypeNodes: this.nodeFactory.collectedTypenodesGettingRegisteredAtTypeResolver,
            importStatements: [],
            path: ""
        }

        this.javaCompiledModule.mainClass = this.nodeFactory.buildClassNode(this.nodeFactory.buildNodeWithModifiers(EmptyRange.instance),
            { tt: TokenType.identifier, value: "$MainClass" + (Parser.mainClassCounter++), range: EmptyRange.instance }, this.javaCompiledModule.ast!, [], this.javaCompiledModule);
        this.javaCompiledModule.mainClass.range = globalRange;
        this.javaCompiledModule.mainClass.isMainClass = true;

        let mainMethod = this.nodeFactory.buildMethodNode(undefined, false, this.nodeFactory.buildNodeWithModifiers(EmptyRange.instance),
            { tt: TokenType.identifier, value: JavaCompilerStringConstants.mainMethodIdentifier, range: EmptyRange.instance }, globalRange, [], this.javaCompiledModule.mainClass);

        let mainStatement: ASTBlockNode = {
            kind: TokenType.block,
            range: globalRange,
            statements: []
        }

        mainMethod.statement = mainStatement;
        this.mainMethodStatements = mainStatement.statements;

        let stringArrayType = this.nodeFactory.buildArrayTypeNode(this.buildBaseType("String"));
        let parameter = this.nodeFactory.buildParameterNode(EmptyRange.instance, { tt: TokenType.identifier, value: "args", range: EmptyRange.instance }, stringArrayType, false, true);
        parameter.trackMissingReadAccess = false;

        mainMethod.parameters.push(parameter);
        mainMethod.returnParameterType = this.buildBaseType("void");

        this.javaCompiledModule.mainClass.methods.push(mainMethod);
    }

    parse() {

        // types of user libraries get a prefix per library version (see RuntimeNames.ts)
        let userLibrary = this.javaCompiledModule.userLibrary;
        if (userLibrary) this.javaCompiledModule.ast!.path = libraryKeyPrefix(userLibrary.versionId);

        this.parsePackageDeclaration();

        this.parseImportStatements();

        while (!this.isEnd()) {
            let pos = this.pos;

            if (this.tt == TokenType.at) {
                this.maybeParseAndSkipAnnotation();
            } else if (this.isTypeDeclarationAhead()) {
                // e.g. public final class A, record P(int x), static class B (error), sealed interface I (error)
                this.parseClassOrInterfaceOrEnum(this.javaCompiledModule.ast!, undefined);
                this.currentClassOrInterface = undefined;
            } else if (this.comesToken(Parser.visibilityModifiers, false)) {
                if (Parser.visibilityModifiersOrTopLevelTypeDeclaration.indexOf(this.lookahead(1).tt) >= 0) {
                    this.parseClassOrInterfaceOrEnum(this.javaCompiledModule.ast!, undefined);
                    this.currentClassOrInterface = undefined;
                } else {
                    let visibility = this.tt;
                    this.nextToken();
                    this.parseMethodDeclarationInMainProgram(visibility);
                }
            } else if (this.comesToken(Parser.visibilityModifiersOrTopLevelTypeDeclaration, false)) {
                this.parseClassOrInterfaceOrEnum(this.javaCompiledModule.ast!, undefined);
                this.currentClassOrInterface = undefined;
            } else {
                this.parseMainProgramFragment();
            }

            if (pos == this.pos) {
                this.pushError(JCM.unexpectedToken("" + this.cct.value), "warning");
                this.nextToken();   // last safety net to prevent getting stuck in an endless loop
            }
        }

        // if(this.mainMethodStatements.length > 0){
        //     let lastStatement = this.mainMethodStatements[this.mainMethodStatements.length - 1];
        //     console.log(lastStatement);
        // }

    }

    /**
     * package a.b; as first statement. "package" is no keyword (programs may use it as identifier), it's only
     * recognized here: followed by an identifier.
     */
    parsePackageDeclaration() {
        if (this.isEnd() || this.tt != TokenType.identifier || this.cct.value != "package") return;
        if (this.lookahead(1).tt != TokenType.identifier) return;

        let startRange = this.cct.range;
        this.nextToken(); // skip "package"

        let parts: string[] = [];
        let error = false;
        do {
            if (this.tt as TokenType != TokenType.identifier) {
                this.pushError(JCM.packageDeclarationExpected(), "error");
                this.skipTokensTillEndOfLineOr([TokenType.semicolon]);
                error = true;
                break;
            }
            parts.push(<string>this.cct.value);
            this.nextToken();
        } while (this.comesToken(TokenType.dot, true));

        if (!error) this.expectSemicolon(true, true);
        if (parts.length == 0) return;

        let packageName = parts.join(".");
        if (parts[0] == "java") {
            this.pushError(JCM.reservedPackageName(packageName), "error", Range.fromPositions(Range.getStartPosition(startRange), Range.getEndPosition(this.lastToken.range)));
            return;
        }

        this.javaCompiledModule.packageName = packageName;
        let ast = this.javaCompiledModule.ast!;
        ast.path = (ast.path != "" ? ast.path + "." : "") + packageName;
    }

    parseImportStatements() {
        while (!this.isEnd() && this.tt == TokenType.keywordImport) {
            this.nextToken(); // skip "import"
            let astImportStatementNode: ASTImportStatementNode = {
                kind: TokenType.keywordImport,
                range: this.cct.range,
                importedPath: [],
                pathRanges: []
            }

            if (this.tt as TokenType != TokenType.identifier) {
                this.pushError(JCM.importStatementMustStartWithIdentifier(), "error");
                this.skipTokensTillEndOfLineOr([TokenType.semicolon]);
                break;
            }

            let error: boolean = false;
            let wildcardFound: boolean = false;
            do {
                switch (this.tt as TokenType) {
                    case TokenType.identifier:
                        astImportStatementNode.importedPath.push(this.cct.value as string);
                        astImportStatementNode.pathRanges.push(this.cct.range);
                        this.nextToken();
                        break;
                    case TokenType.multiplication:
                        if (wildcardFound) {
                            this.pushError(JCM.importStatementCannotHaveMultipleWildcards(), "error");
                        }
                        wildcardFound = true;
                        astImportStatementNode.importedPath.push("*");
                        this.nextToken();
                        break;
                    default:
                        this.pushError(JCM.identifierOrAsteriskExpectedInImportStatement(), "error");
                        this.skipTokensTillEndOfLineOr([]);
                        error = true;
                }
            } while (!error && this.comesToken(TokenType.dot, true));

            this.setEndOfRange(astImportStatementNode);

            if (!error) {
                this.expectSemicolon(true, true);
            }

            this.javaCompiledModule.ast!.importStatements.push(astImportStatementNode);

        }
    }

    parseMethodDeclarationInMainProgram(visibilityModifier?: TokenType) {
        this.isInsideMainMethod = true;
        this.isCodeOutsideClassdeclarations = true;

        let modifiers = this.nodeFactory.buildNodeWithModifiers(this.cct.range);
        modifiers.visibility = visibilityModifier == null ? TokenType.keywordPublic : visibilityModifier as Visibility;
        this.parseFieldOrMethodDeclaration(this.module.mainClass!, modifiers, undefined);

        this.maybeParseAndSkipAnnotation();

        this.isCodeOutsideClassdeclarations = false;
        this.isInsideMainMethod = false;
    }

    parseMainProgramFragment() {

        /**
         * Map<String, Integer> test(ArrayList<String> list){...} // -> method of the main class
         *
         * others: statements of main method
         */
        this.isInsideMainMethod = true;
        this.isCodeOutsideClassdeclarations = true;
        while (!this.isEnd() && Parser.visibilityModifiersOrTopLevelTypeDeclaration.indexOf(this.tt) < 0 && this.tt != TokenType.at
            && !this.isTypeDeclarationAhead()) {
            let pos = this.pos;
            let statement = this.parseStatementOrExpression();

            if (statement) {
                this.mainMethodStatements.push(statement);
            }

            if (pos == this.pos) this.nextToken(); // prevent endless loop
        }

        this.maybeParseAndSkipAnnotation();

        this.isCodeOutsideClassdeclarations = false;
        this.isInsideMainMethod = false;
    }

    parseClassOrInterfaceOrEnum(parent: TypeScope, documentation1: string | undefined, modifiers?: ASTNodeWithModifiers) {

        let documentation = documentation1 || <string>this.cct.commentBefore?.value;
        if (modifiers == null) modifiers = this.parseModifiers();

        let tt = this.tt; // preserve "class", "interface", "enum" for switch-case below
        let isRecord = this.isRecordDeclarationAhead();

        // top level types can't be static (JLS §8.1.1)
        if (parent.kind == TokenType.global && modifiers.isStatic) {
            this.pushError(JCM.staticTopLevelType(), "error", modifiers.staticRange);
            modifiers.isStatic = false;
        }

        // Member interfaces, enums and records are implicitly static (JLS §8.5.1, §8.9, §8.10), member types of
        // interfaces implicitly public and static (JLS §9.5).
        if (parent.kind != TokenType.global && (tt == TokenType.keywordInterface || tt == TokenType.keywordEnum || isRecord
            || parent.kind == TokenType.keywordInterface)) {
            modifiers.isStatic = true;
        }

        if (isRecord) {
            this.nextToken();   // skip "record"
            let identifier = this.expectAndSkipIdentifierAsToken();
            let currentClassOrInterface = this.currentClassOrInterface;
            this.parseRecordDeclaration(modifiers, identifier, parent, documentation);
            this.currentClassOrInterface = currentClassOrInterface;
            while (this.comesToken(TokenType.semicolon, true)) { }
            return;
        }

        if (this.expect(Parser.classOrInterfaceOrEnum, true)) {

            //let annotation = this.maybeParseAndSkipAnnotation();

            let identifier = this.expectAndSkipIdentifierAsToken();

            // back up current class before entering child class
            let currentClassOrInterface = this.currentClassOrInterface;

            if (identifier.value != "") {
                switch (tt) {
                    case TokenType.keywordClass:
                        this.parseClassDeclaration(modifiers, identifier, parent, this.collectedAnnotations, documentation);
                        break;
                    case TokenType.keywordEnum:
                        this.parseEnumDeclaration(modifiers, identifier, parent, documentation);
                        break;
                    case TokenType.keywordInterface:
                        this.parseInterfaceDeclaration(modifiers, identifier, parent, documentation);
                        break;
                }
            }

            // restore current class after leaving child class
            this.currentClassOrInterface = currentClassOrInterface;

            while (this.comesToken(TokenType.semicolon, true)) { }
        }

    }


    parseClassDeclaration(modifiers: ASTNodeWithModifiers, identifier: Token, parent: TypeScope, annotation: ASTAnnotationNode[], documentation: string | undefined) {
        let classASTNode = this.nodeFactory.buildClassNode(modifiers, identifier, parent, this.collectedAnnotations, this.javaCompiledModule);
        classASTNode.documentation = documentation;
        this.currentClassOrInterface = classASTNode;

        classASTNode.genericParameterDeclarations = this.parseGenericParameterDefinition();


        while (this.comesToken([TokenType.keywordExtends, TokenType.keywordImplements], false) || this.comesIdentifier("permits")) {
            switch (this.tt) {
                case TokenType.keywordImplements: this.nextToken(); this.parseImplements(classASTNode); break;
                case TokenType.keywordExtends: this.parseExtends(classASTNode); break;
                default: this.skipPermitsClause();
            }
        }

        this.parseClassBody(classASTNode);
    }

    /**
     * permits A, B in the header of a class or interface: sealed types aren't supported (yet), so the clause gives an
     * error and is skipped. Current token is permits.
     */
    private skipPermitsClause() {
        this.pushError(JCM.sealedTypesNotSupported(), "error", this.cct.range);
        this.nextToken();   // skip "permits"
        do {
            if (!this.parseType(false)) break;
        } while (this.comesToken(TokenType.comma, true));
    }

    /**
     * Record declaration (JLS §8.10): record Name<T>(components) implements ... { body }. "record" and the identifier
     * have been parsed. The record is a final class whose base class is java.lang.Record (see HeaderResolver); its
     * fields, accessors and canonical constructor are built by MemberBuilder from the components.
     */
    parseRecordDeclaration(modifiers: ASTNodeWithModifiers, identifier: Token, parent: TypeScope, documentation: string | undefined) {
        if (modifiers.isAbstract) this.pushError(JCM.recordCantBeAbstract(), "error", modifiers.abstractRange ?? identifier.range);
        modifiers.isAbstract = false;
        modifiers.isFinal = true;

        let recordNode = this.nodeFactory.buildClassNode(modifiers, identifier.value == "" ? undefined : identifier, parent, this.collectedAnnotations, this.javaCompiledModule);
        recordNode.documentation = documentation;
        recordNode.isRecord = true;
        recordNode.recordComponents = [];
        this.currentClassOrInterface = recordNode;

        recordNode.genericParameterDeclarations = this.parseGenericParameterDefinition();

        if (this.expect(TokenType.leftBracket, true)) {
            if (!this.comesToken(TokenType.rightBracket, false)) {
                do {
                    let component = this.parseRecordComponent();
                    if (!component) break;
                    recordNode.recordComponents.push(component);
                } while (this.comesToken(TokenType.comma, true));
            }
            this.expect(TokenType.rightBracket, true);
        }
        this.checkRecordComponents(recordNode.recordComponents);

        while (this.comesToken([TokenType.keywordExtends, TokenType.keywordImplements], false) || this.comesIdentifier("permits")) {
            switch (this.tt) {
                case TokenType.keywordImplements: this.nextToken(); this.parseImplements(recordNode); break;
                case TokenType.keywordExtends:
                    // records can't extend classes: the type is parsed and dropped
                    this.pushError(JCM.recordCantExtend(), "error", this.cct.range);
                    this.nextToken();
                    this.parseType(false);
                    break;
                default: this.skipPermitsClause();
            }
        }

        this.parseClassBody(recordNode);
    }

    /**
     * Record component: [annotations] Type [...] identifier. Annotations are ignored, final isn't allowed.
     */
    private parseRecordComponent(): ASTParameterNode | undefined {
        let annotationCount = this.collectedAnnotations.length;
        while (this.tt == TokenType.at) this.maybeParseAndSkipAnnotation();
        this.collectedAnnotations.splice(annotationCount);

        if (this.tt == TokenType.keywordFinal) {
            this.pushError(JCM.recordComponentCantBeFinal(), "error", this.cct.range);
            this.nextToken();
        }

        let startRange = this.cct.range;
        let type = this.parseType(false);
        let isEllipsis = this.comesToken(TokenType.ellipsis, true);
        let identifier = this.expectAndSkipIdentifierAsToken();
        if (!type || identifier.value == "") return undefined;

        let component = this.nodeFactory.buildParameterNode(startRange, identifier, type, isEllipsis, false);
        component.trackMissingReadAccess = false;
        this.setEndOfRange(component);
        return component;
    }

    /**
     * Varargs only on the last component, no duplicate names, no names of methods of Object (JLS §8.10.1)
     */
    private checkRecordComponents(components: ASTParameterNode[]) {
        const forbiddenNames = ["clone", "finalize", "getClass", "hashCode", "notify", "notifyAll", "toString", "wait"];
        let names: Set<string> = new Set();
        components.forEach((component, index) => {
            if (component.isEllipsis && index < components.length - 1) {
                this.pushError(JCM.recordVarargsNotLast(), "error", component.range);
            }
            if (names.has(component.identifier)) {
                this.pushError(JCM.duplicateRecordComponent(component.identifier), "error", component.identifierRange);
            }
            names.add(component.identifier);
            if (forbiddenNames.includes(component.identifier)) {
                this.pushError(JCM.recordComponentNameNotAllowed(component.identifier), "error", component.identifierRange);
            }
        });
    }

    /**
     * Compact canonical constructor of a record, e.g. Point { if (x < 0) throw new IllegalArgumentException(); }
     * (JLS §8.10.4.2). Its parameters are copies of the record's components which share their type nodes; the
     * assignments of the fields follow the body (see MemberCodeGenerator.compileMethodBody). Current token is the
     * record's identifier.
     */
    private parseCompactConstructor(recordNode: ASTClassDefinitionNode, modifiers: ASTNodeWithModifiers, documentation: string | undefined) {
        let identifier = this.expectAndSkipIdentifierAsToken();
        let methodNode = this.nodeFactory.buildMethodNode(undefined, true, modifiers, identifier, modifiers.range,
            this.collectedAnnotations, recordNode);
        methodNode.documentation = documentation;
        methodNode.isCompactConstructor = true;

        for (let component of recordNode.recordComponents ?? []) {
            let parameter = this.nodeFactory.buildParameterNode(component.range,
                { tt: TokenType.identifier, value: component.identifier, range: component.identifierRange },
                component.type, component.isEllipsis, false);
            parameter.trackMissingReadAccess = false;
            methodNode.parameters.push(parameter);
        }

        recordNode.methods.push(methodNode);

        let enclosingMethod = this.currentMethod;
        this.currentMethod = methodNode;
        this.firstStatementInsideMethodBodyNotYetCompiled = true;
        methodNode.statement = this.parseStatementOrExpression();
        this.currentMethod = enclosingMethod;

        this.setEndOfRange(methodNode);
    }

    private parseClassBody(classASTNode: ASTClassDefinitionNode) {
        if (this.expect(TokenType.leftCurlyBracket, true)) {
            let documentation: string | undefined;
            while (!this.comesToken([TokenType.rightCurlyBracket, TokenType.endofSourcecode], false)) {

                documentation = <string>this.cct.commentBefore?.value;
                let modifiers = this.parseModifiers();

                switch (this.tt) {
                    case TokenType.identifier:
                        if (this.isRecordDeclarationAhead()) {
                            this.parseClassOrInterfaceOrEnum(classASTNode, documentation, modifiers);
                            documentation = undefined;
                            break;
                        }
                    case TokenType.keywordVoid:
                    case TokenType.lower:
                        this.parseFieldOrMethodDeclaration(classASTNode, modifiers, documentation);
                        documentation = undefined;
                        break;
                    case TokenType.keywordClass:
                    case TokenType.keywordEnum:
                    case TokenType.keywordInterface:
                        this.parseClassOrInterfaceOrEnum(classASTNode, documentation, modifiers);
                        documentation = undefined;
                        break;
                    case TokenType.at:
                        this.maybeParseAndSkipAnnotation();
                        break;
                    case TokenType.leftCurlyBracket:
                        if (classASTNode.isRecord) this.pushError(JCM.recordCantHaveInstanceInitializer(), "error", this.cct.range);
                        this.parseInstanceInitializer(classASTNode);
                        documentation = undefined;
                        break;
                    case TokenType.keywordStatic:
                        this.nextToken(); // skip "static"
                        this.parseStaticInitializer(classASTNode);
                        documentation = undefined;
                        break;
                    default: this.pushErrorAndSkipToken();
                }

            }
            this.expect(TokenType.rightCurlyBracket, true);
        }

        this.setEndOfRange(classASTNode);
    }

    parseInstanceInitializer(classASTNode: ASTClassDefinitionNode | ASTEnumDefinitionNode) {
        let blockNode = this.nodeFactory.buildInstanceInitializerNode(this.cct);
        this.nextToken(); // skip {

        while (!this.isEnd() && this.tt != TokenType.rightCurlyBracket) {
            let pos = this.pos;
            let statement = this.parseStatementOrExpression();
            if (statement) blockNode.statements.push(statement);
            if (pos == this.pos) this.nextToken(); // prevent endless loop
        }

        this.expect(TokenType.rightCurlyBracket, true);
        this.setEndOfRange(blockNode);     // symbol table of the block's local variables has this range

        classASTNode.fieldsOrInstanceInitializers.push(blockNode);

    }

    parseStaticInitializer(classASTNode: ASTClassDefinitionNode | ASTEnumDefinitionNode | ASTInterfaceDefinitionNode) {
        let blockNode = this.nodeFactory.buildStaticInitializerNode(this.cct);
        this.nextToken(); // skip {

        let isInStaticContextBefore = this.isInStaticContext;
        this.isInStaticContext = true;

        while (!this.isEnd() && this.tt != TokenType.rightCurlyBracket) {
            let pos = this.pos;
            let statement = this.parseStatementOrExpression();
            if (statement) blockNode.statements.push(statement);
            if (pos == this.pos) this.nextToken(); // prevent endless loop
        }

        this.isInStaticContext = isInStaticContextBefore;

        this.expect(TokenType.rightCurlyBracket, true);
        this.setEndOfRange(blockNode);     // symbol table of the block's local variables has this range

        classASTNode.fieldsOrInstanceInitializers.push(blockNode);

    }

    parseFieldOrMethodDeclaration(classASTNode: ASTClassDefinitionNode | ASTEnumDefinitionNode | ASTInterfaceDefinitionNode, modifiers: ASTNodeWithModifiers,
        documentation: string | undefined) {

        // generic type parameters of the enclosing class are not accessible inside static fields and methods
        let isInStaticContextBefore = this.isInStaticContext;
        this.isInStaticContext = this.isInStaticContext || modifiers.isStatic;

        try {
            this.parseFieldOrMethodDeclarationIntern(classASTNode, modifiers, documentation);
        } finally {
            this.isInStaticContext = isInStaticContextBefore;
        }
    }

    private parseFieldOrMethodDeclarationIntern(classASTNode: ASTClassDefinitionNode | ASTEnumDefinitionNode | ASTInterfaceDefinitionNode, modifiers: ASTNodeWithModifiers,
        documentation: string | undefined) {
        /**
         * Problem:
         * class Test { Test a; Test(); Test getValue(); <E> Test<E> genericMethod()}
         */

        if (this.comesIdentifier(classASTNode.identifier) && this.lookahead(1).tt == TokenType.leftBracket) {
            this.parseMethodDeclaration(classASTNode, modifiers, true, undefined, [], documentation);     // Constructor
        } else if (classASTNode.kind == TokenType.keywordClass && classASTNode.isRecord && this.comesIdentifier(classASTNode.identifier)
            && this.lookahead(1).tt == TokenType.leftCurlyBracket) {
            this.parseCompactConstructor(classASTNode, modifiers, documentation);
        } else {
            let genericParameters = this.parseGenericParameterDefinition();

            // Method declaration without type?
            if (this.lookahead(1).tt == TokenType.leftBracket) {
                let identifier = this.cct.value + "";
                this.pushError(JCM.methodDeclarationWithoutReturnType(identifier));
                if (this.comesToken(TokenType.identifier, false)) {
                    this.parseMethodDeclaration(classASTNode, modifiers, false, this.nodeFactory.buildVoidTypeNode(this.cct.range), [], documentation);
                } else {
                    this.nextToken();
                }
                return;
            }

            let type = this.parseType(false);

            if (this.lookahead(1).tt == TokenType.leftBracket) {
                this.parseMethodDeclaration(classASTNode, modifiers, false, type, genericParameters, documentation);
            } else {
                if (genericParameters.length > 0) {
                    this.pushError(JCM.fieldDefinitionDoesntStartWithGenericParamter(), "error", genericParameters[0].range);
                }

                if (type != null && type.kind == TokenType.baseType && (<ASTBaseTypeNode>type).identifiers[0].identifier == "String") {
                    (<ASTBaseTypeNode>type).identifiers[0].identifier = "string";
                }

                // the only instance fields of a record are its components (JLS §8.10.3)
                if (classASTNode.kind == TokenType.keywordClass && classASTNode.isRecord && !modifiers.isStatic) {
                    this.pushError(JCM.recordCantHaveInstanceFields(), "error", this.cct.range);
                }

                let errorCount = this.module.errors.length;
                do {
                    this.parseFieldDeclaration(classASTNode, modifiers, type, documentation);
                } while (this.comesToken(TokenType.comma, true));

                this.expectSemicolon(true, this.module.errors.length == errorCount);

            }
        }


    }

    parseMethodDeclaration(parentNode: ASTClassDefinitionNode | ASTEnumDefinitionNode | ASTInterfaceDefinitionNode, modifiers: ASTNodeWithModifiers,
        isContructor: boolean, returnType: ASTTypeNode | undefined, genericParameters: ASTGenericParameterDeclarationNode[], documentation: string | undefined) {

        let rangeStart = modifiers.range;
        let identifier = this.expectAndSkipIdentifierAsToken();
        let methodNode = this.nodeFactory.buildMethodNode(returnType, isContructor, modifiers, identifier,
            rangeStart, this.collectedAnnotations, parentNode);
        methodNode.documentation = documentation;

        // methods of anonymous inner classes are declared inside other methods
        let enclosingMethod = this.currentMethod;
        this.currentMethod = methodNode;

        // Return type and bounds of generic parameters got parsed before the method node existed,
        // so their type nodes point to the enclosing class. Let them point to the method to make
        // the method's generic parameters visible inside them, e.g. <E extends Comparable<E>> List<E> sort(...)
        this.setParentTypeScopeRecursively(returnType, methodNode);
        for (let gp of genericParameters) {
            gp.extends?.forEach(ext => this.setParentTypeScopeRecursively(ext, methodNode));
            this.setParentTypeScopeRecursively(gp.super, methodNode);
        }

        methodNode.genericParameterDeclarations = genericParameters;

        parentNode.methods.push(methodNode);

        if (this.expect(TokenType.leftBracket, true)) {
            if (this.comesToken([TokenType.identifier, TokenType.keywordFinal], false)) {
                do {
                    this.parseParameter(methodNode, false);
                } while (this.comesToken(TokenType.comma, true));
            }
            this.expect(TokenType.rightBracket, true);
        }

        this.firstStatementInsideMethodBodyNotYetCompiled = true;

        if (this.comesToken(TokenType.leftCurlyBracket, false)) {
            let statement = this.parseStatementOrExpression();
            methodNode.statement = statement;
        } else {
            // static and default methods of interfaces need a body as well
            if (!methodNode.isAbstract && (parentNode.kind != TokenType.keywordInterface || methodNode.isStatic || methodNode.isDefault)) {
                if (this.comesToken(TokenType.semicolon, false)) {
                    this.pushError(JCM.noSemicolonAsMethodBody());
                }
                methodNode.statement = this.nodeFactory.buildBlockNode(this.cct);
                this.pushError(JCM.methodNeedsMethodBody(methodNode.identifier), "error", this.cct.range);
                this.comesToken(TokenType.semicolon, true);     // skip it, the error has been reported
            } else {
                if (parentNode.kind == TokenType.keywordClass && !parentNode.isAbstract) {
                    this.setEndOfRange(methodNode);
                    this.pushError(JCM.abstractMethodOnlyInAbstractClass(), "error", methodNode.range);
                }
                this.expectSemicolon(true, true);
            }
        }

        this.currentMethod = enclosingMethod;

        this.setEndOfRange(methodNode);
    }

    parseParameter(methodNode: ASTMethodDeclarationNode, replaceStringByPrimitiveString: boolean) {
        let startRange = this.cct.range;

        let isFinal = this.comesToken(TokenType.keywordFinal, true);

        let type = this.parseType(replaceStringByPrimitiveString);

        let isEllipsis = this.comesToken(TokenType.ellipsis, true);

        let identifier = this.expectAndSkipIdentifierAsToken();

        type = this.increaseArrayDimensionIfLeftRightSquareBracketsToCome(type);


        if (type != null && identifier.value != "") {
            let parameterNode = this.nodeFactory.buildParameterNode(startRange, identifier, type, isEllipsis, isFinal);
            this.setEndOfRange(parameterNode);
            methodNode.parameters.push(parameterNode);
        }
    }

    parseFieldDeclaration(classASTNode: ASTClassDefinitionNode | ASTEnumDefinitionNode | ASTInterfaceDefinitionNode, modifiers: ASTNodeWithModifiers,
        type: ASTTypeNode | undefined, documentation: string | undefined) {
        let rangeStart = this.cct.range;
        let identifier = this.expectAndSkipIdentifierAsToken();

        type = this.increaseArrayDimensionIfLeftRightSquareBracketsToCome(type);

        let initialization = this.comesToken(TokenType.assignment, true) ? this.parseTerm() : undefined;

        if (identifier.value != "" && type != null) {
            if (this.collectedAnnotations.some(a => a.identifier === "Inject")) {
                classASTNode.hasInjectedFields = true; // optimization to avoid iterating through all fields when there are none with @Inject annotation
            }

            let node = this.nodeFactory.buildFieldDeclarationNode(rangeStart, identifier, type, initialization,
                modifiers, this.collectedAnnotations);


            node.documentation = documentation;
            classASTNode.fieldsOrInstanceInitializers.push(node);
            this.setEndOfRange(node);
        }

    }

    parseModifiers(): ASTNodeWithModifiers {
        let visibilityModifiers: Token[] = []
        let foundModifier: boolean;
        let astNodeWithModifiers = this.nodeFactory.buildNodeWithModifiers(this.cct.range);
        do {
            foundModifier = true;
            switch (this.tt) {
                case TokenType.keywordPrivate:
                case TokenType.keywordProtected:
                case TokenType.keywordPublic:
                    visibilityModifiers.push(this.cct);
                    astNodeWithModifiers.visibility = this.tt;
                    astNodeWithModifiers.hasVisibilityModifier = true;
                    break;
                case TokenType.keywordStatic:
                    if (this.lookahead(1).tt == TokenType.leftCurlyBracket) {
                        foundModifier = false; // static initializer block
                    } else {
                        astNodeWithModifiers.isStatic = true;
                        astNodeWithModifiers.staticRange = this.cct.range;
                    }
                    break;
                case TokenType.keywordFinal:
                    astNodeWithModifiers.isFinal = true;
                    break;
                case TokenType.keywordAbstract:
                    astNodeWithModifiers.isAbstract = true;
                    astNodeWithModifiers.abstractRange = this.cct.range;
                    break;
                case TokenType.identifier:
                    // sealed and non-sealed are modifiers only in front of a type declaration (contextual keywords):
                    // sealed types aren't supported (yet), they are compiled as if the modifiers weren't there.
                    let sealedLength = this.sealedModifierLength();
                    if (sealedLength > 0 && this.isTypeDeclarationAhead()) {
                        let startRange = this.cct.range;
                        for (let i = 1; i < sealedLength; i++) this.nextToken();
                        this.pushError(JCM.sealedTypesNotSupported(), "error", Range.fromPositions(Range.getStartPosition(startRange), Range.getEndPosition(this.cct.range)));
                    } else {
                        foundModifier = false;
                    }
                    break;
                case TokenType.keywordDefault:
                    astNodeWithModifiers.isDefault = true;
                    break;
                case TokenType.keywordSynchronized:
                    astNodeWithModifiers.isSynchronized = true;
                    break;
                default:
                    foundModifier = false;
            }

            if (foundModifier) this.nextToken();

        } while (foundModifier);

        if (visibilityModifiers.length > 1) {
            this.pushError(JCM.multipleVisibilityModifiers(visibilityModifiers.map(vm => vm.value).join(", ")), "warning", Range.lift(visibilityModifiers[0].range).plusRange(visibilityModifiers.pop()!.range));
        }

        return astNodeWithModifiers;
    }

    parseEnumDeclaration(modifiers: ASTNodeWithModifiers, identifier: Token, parent: TypeScope, documentation: string | undefined) {
        let enumNode = this.nodeFactory.buildEnumNode(modifiers, identifier, parent, this.collectedAnnotations, this.javaCompiledModule);
        enumNode.documentation = documentation;
        this.currentClassOrInterface = enumNode;

        if (this.comesToken(TokenType.keywordImplements, true)) this.parseImplements(enumNode);

        if (this.expect(TokenType.leftCurlyBracket, true)) {

            // enum E { A, B, } and enum E { ; void m() {...} } are allowed
            while (this.tt == TokenType.identifier) {
                let enumValue: ASTEnumValueNode | undefined = this.parseEnumValue(<string>this.cct.commentBefore?.value, enumNode);
                if (enumValue) enumNode.valueNodes.push(enumValue);
                if (!this.comesToken(TokenType.comma, true)) break;
            }

            this.comesToken(TokenType.semicolon, true); // skip if present

            let documentation1: string | undefined;
            while (!this.comesToken([TokenType.rightCurlyBracket, TokenType.endofSourcecode], false)) {

                documentation1 = <string>this.cct.commentBefore?.value;
                let modifiers = this.parseModifiers();

                switch (this.tt) {
                    case TokenType.keywordClass:
                    case TokenType.keywordEnum:
                    case TokenType.keywordInterface:
                        this.parseClassOrInterfaceOrEnum(enumNode, documentation, modifiers);
                        documentation = undefined;
                        break;
                    case TokenType.identifier:
                        if (this.isRecordDeclarationAhead()) {
                            this.parseClassOrInterfaceOrEnum(enumNode, documentation, modifiers);
                            documentation = undefined;
                            break;
                        }
                    case TokenType.keywordVoid:
                    case TokenType.lower:
                        this.parseFieldOrMethodDeclaration(enumNode, modifiers, documentation);
                        documentation = undefined;
                        break;
                    case TokenType.at:
                        this.maybeParseAndSkipAnnotation();
                        break;
                    case TokenType.leftCurlyBracket:
                        this.parseInstanceInitializer(enumNode);
                        documentation = undefined;
                        break;
                    case TokenType.keywordStatic:
                        this.parseStaticInitializer(enumNode);
                        documentation = undefined;
                        break;

                    default: this.pushErrorAndSkipToken();
                }

            }
            this.expect(TokenType.rightCurlyBracket, true);
        }

        this.setEndOfRange(enumNode);
    }

    parseEnumValue(documentation: string | undefined, enumNode: ASTEnumDefinitionNode): ASTEnumValueNode | undefined {
        let identifier = this.expectAndSkipIdentifierAsToken();
        if (!identifier) return undefined;

        let node = this.nodeFactory.buildEnumValueNode(identifier);
        node.documentation = documentation;
        if (this.comesToken(TokenType.leftBracket, true)) {
            if (!this.comesToken(TokenType.rightBracket, false)) {
                do {
                    let term = this.parseTerm();
                    if (term) node.parameterValues.push(term);
                } while (this.comesToken(TokenType.comma, true))
            }
            this.expect(TokenType.rightBracket, true);
        }

        if (this.comesToken(TokenType.leftCurlyBracket, false)) {
            node.body = this.parseEnumConstantBody(node, enumNode);
        }

        return node;

    }

    /**
     * Class body of an enum constant, e.g. PLUS { int apply(int a, int b) { return a + b; } } (JLS §8.9.1): an
     * anonymous class whose base type is the enum. Like the enum constants themselves it is in a static context,
     * so it has no enclosing object. Current token is {.
     */
    private parseEnumConstantBody(valueNode: ASTEnumValueNode, enumNode: ASTEnumDefinitionNode): ASTClassDefinitionNode {
        let classNode = this.nodeFactory.buildClassNode(this.nodeFactory.buildNodeWithModifiers(this.cct.range), undefined, enumNode, [], this.javaCompiledModule);
        classNode.identifier = "$AnonymousInnerClass" + (this.anonymousInnerClassCounter++);
        classNode.identifierRange = valueNode.identifierRange;
        classNode.path = enumNode.path + "." + classNode.identifier;
        classNode.range = { ...valueNode.range };
        classNode.isAnonymousInnerType = true;
        classNode.enumConstantIdentifier = valueNode.identifier;
        classNode.isStatic = true;

        let enclosingClassOrInterface = this.currentClassOrInterface;
        let enclosingMethod = this.currentMethod;
        this.currentClassOrInterface = classNode;
        this.currentMethod = undefined;

        this.parseClassBody(classNode);

        this.currentClassOrInterface = enclosingClassOrInterface;
        this.currentMethod = enclosingMethod;

        return classNode;
    }

    parseInterfaceDeclaration(modifiers: ASTNodeWithModifiers, identifier: Token, parent: TypeScope, documentation: string | undefined) {
        let interfaceNode = this.nodeFactory.buildInterfaceNode(modifiers, identifier, parent, this.collectedAnnotations, this.javaCompiledModule);
        interfaceNode.documentation = documentation;

        this.currentClassOrInterface = interfaceNode;

        interfaceNode.genericParameterDeclarations = this.parseGenericParameterDefinition();

        if (this.comesToken(TokenType.keywordExtends, true)) this.parseImplements(interfaceNode);
        if (this.comesIdentifier("permits")) this.skipPermitsClause();

        if (this.expect(TokenType.leftCurlyBracket, true)) {
            let documentation1: string | undefined;
            while (!this.comesToken([TokenType.rightCurlyBracket, TokenType.endofSourcecode], false)) {

                documentation1 = <string>this.cct.commentBefore?.value;
                let modifiers = this.parseModifiers();

                switch (this.tt) {
                    case TokenType.keywordClass:
                    case TokenType.keywordEnum:
                    case TokenType.keywordInterface:
                        this.parseClassOrInterfaceOrEnum(interfaceNode, documentation1, modifiers);
                        documentation1 = undefined;
                        break;
                    case TokenType.identifier:
                        if (this.isRecordDeclarationAhead()) {
                            this.parseClassOrInterfaceOrEnum(interfaceNode, documentation1, modifiers);
                            documentation1 = undefined;
                            break;
                        }
                    case TokenType.keywordVoid:
                    case TokenType.lower:
                        this.parseFieldOrMethodDeclaration(interfaceNode, modifiers, documentation1);
                        documentation1 = undefined;
                        // let returnType = this.parseType();
                        // if (returnType) this.parseMethodDeclaration(interfaceNode, modifiers, false, returnType);
                        break;
                    case TokenType.at:
                        this.maybeParseAndSkipAnnotation();
                        break;
                    default:
                        this.pushErrorAndSkipToken();
                }

            }
            this.expect(TokenType.rightCurlyBracket, true);
        }

        this.setEndOfRange(interfaceNode);
    }

    parseImplements(node: ASTInterfaceDefinitionNode | ASTClassDefinitionNode | ASTEnumDefinitionNode) {
        do {
            let type = this.parseType(false);
            if (type) {
                node.implements.push(type);
            } else {
                this.pushError(JCM.typeExpected(this.cct.value + ""));
            }
        } while (this.comesToken(TokenType.comma, true));
    }

    parseExtends(node: ASTClassDefinitionNode) {

        this.nextToken(); // skip "extends"

        let type = this.parseType(false);
        if (type) {
            node.extends = type;
        } else {
            this.pushError(JCM.typeExpected(this.cct.value + ""));
        }
    }

    /**
     * Sets parentTypeScope of given type node and of all type nodes nested inside it,
     * e.g. Map<String, List<? extends E>>[]
     */
    setParentTypeScopeRecursively(typeNode: ASTTypeNode | undefined, scope: TypeScope) {
        if (!typeNode) return;
        typeNode.parentTypeScope = scope;
        switch (typeNode.kind) {
            case TokenType.genericTypeInstantiation:
                let genericTypeNode = <ASTGenericTypeInstantiationNode>typeNode;
                this.setParentTypeScopeRecursively(genericTypeNode.baseType, scope);
                genericTypeNode.actualTypeArguments.forEach(arg => this.setParentTypeScopeRecursively(arg, scope));
                break;
            case TokenType.arrayType:
                this.setParentTypeScopeRecursively((<ASTArrayTypeNode>typeNode).arrayOf, scope);
                break;
            case TokenType.wildcardType:
                let wildcardTypeNode = <ASTWildcardTypeNode>typeNode;
                wildcardTypeNode.extends.forEach(ext => this.setParentTypeScopeRecursively(ext, scope));
                this.setParentTypeScopeRecursively(wildcardTypeNode.super, scope);
                break;
        }
    }

    parseGenericParameterDefinition(): ASTGenericParameterDeclarationNode[] {
        // e.g. <E extends ArrayList<Integer> & Throwable, F super String>
        // in example above Definition of E is the first generic parameter definition, definition of F the second one
        let genericParameterDefinitions: ASTGenericParameterDeclarationNode[] = [];
        if (this.comesToken(TokenType.lower, true)) {
            do {

                let identifier = this.expectAndSkipIdentifierAsToken();
                if (identifier.value != "") {

                    let genericParameterDeclaration: ASTGenericParameterDeclarationNode = {
                        kind: TokenType.genericParameterDefinition,
                        range: identifier.range,
                        identifier: <string>identifier.value,
                        identifierRange: identifier.range
                    }

                    genericParameterDefinitions.push(genericParameterDeclaration);

                    if (this.comesToken(TokenType.keywordExtends, true)) {
                        genericParameterDeclaration.extends = [];

                        do {
                            let type = this.parseType(false);
                            if (type != null) genericParameterDeclaration.extends.push(type);
                        } while (this.comesToken(TokenType.ampersand, true));

                    } else if (this.comesToken(TokenType.keywordSuper, true)) {
                        let type = this.parseType(false);
                        if (type != null) genericParameterDeclaration.super = type;
                    }

                    this.setEndOfRange(genericParameterDeclaration)
                }

            } while (this.comesToken(TokenType.comma, true));

            if (this.comesToken([TokenType.shiftRight, TokenType.shiftRightUnsigned], false)) {
                this.exchangeShiftRightForTwoClosingGreater();
            }

            this.expect(TokenType.greater, true);
        }

        return genericParameterDefinitions;
    }

    maybeParseAndSkipAnnotation() {
        if (this.comesToken(TokenType.at, true)) {
            let identifier = this.expectAndSkipIdentifierAsToken();
            if (identifier) {
                let parameter: string | undefined;
                if (this.comesToken(TokenType.leftBracket, true)) {
                    if (this.comesToken(TokenType.stringLiteral, false)) {
                        parameter = String(this.cct.value);
                        this.nextToken();
                    }
                    this.expect(TokenType.rightBracket, true);
                }
                this.collectedAnnotations.push(this.nodeFactory.buildAnnotationNode(identifier, parameter));
                return identifier;
            }
        }
    }

    /**
     * The static initializer of an anonymous class and the types nested in it aren't compiled (see
     * CodeGenerator.collectTypeDeclarations). Static methods work, and so does everything in the bodies of enum constants.
     */
    private reportUnsupportedMembersOfAnonymousClass(classNode: ASTClassDefinitionNode) {
        for (let type of classNode.innerTypes) {
            if (!type.isAnonymousInnerType) this.pushError(JCM.nestedTypeInAnonymousClassNotSupported(type.identifier), "error", type.identifierRange);
        }
        for (let member of classNode.fieldsOrInstanceInitializers) {
            if (member.kind == TokenType.staticInitializerBlock) {
                this.pushError(JCM.staticInitializerInAnonymousClassNotSupported(), "error", member.range);
            } else if (member.kind == TokenType.fieldDeclaration && member.isStatic) {
                this.pushError(JCM.staticFieldInAnonymousClassNotSupported(member.identifier), "error", member.identifierRange);
            }
        }
    }

    anonymousInnerClassCounter: number = 0;
    parseAnonymousInnerClassBody(newObjectNode: ASTNewObjectNode): ASTAnonymousClassNode | undefined {

        // in the main program the enclosing class is the main class (there is none in the console)
        let parent: TypeScope = this.currentClassOrInterface || this.javaCompiledModule.mainClass || this.javaCompiledModule.ast!;

        let classNode = this.nodeFactory.buildClassNode(this.nodeFactory.buildNodeWithModifiers(this.cct.range), undefined, parent, [], this.javaCompiledModule);
        classNode.identifierRange = newObjectNode.range;
        classNode.identifier = "$AnonymousInnerClass" + (this.anonymousInnerClassCounter++);
        classNode.path = (parent.path != "" ? parent.path + "." : "") + classNode.identifier;
        classNode.range = newObjectNode.range;
        classNode.isAnonymousInnerType = true;

        // e.g. new Iterator<R>() {...} inside <R> Stream<R> map(...): R is visible inside the anonymous class
        let enclosingMethod = this.currentMethod;
        classNode.enclosingMethod = enclosingMethod;

        // Inside static methods, static initializers and initializers of static fields there is no object
        // of the enclosing class (JLS §15.9.2), so the anonymous class behaves like a static nested class.
        classNode.isStatic = this.isInStaticContext;

        // Types inside the body (e.g. of fields) are resolved starting with this class, and anonymous classes
        // declared inside the body are nested inside this class.
        let enclosingClassOrInterface = this.currentClassOrInterface;
        this.currentClassOrInterface = classNode;
        this.currentMethod = undefined;

        this.parseClassBody(classNode);
        this.reportUnsupportedMembersOfAnonymousClass(classNode);

        this.currentClassOrInterface = enclosingClassOrInterface;
        this.currentMethod = enclosingMethod;

        classNode.extends = newObjectNode.type;     // type maybe interface... we correct this later on in TypeResolver

        if (newObjectNode && classNode) {
            return this.nodeFactory.buildAnonymousInnerClassNode(newObjectNode, classNode);
        } else {
            return undefined;
        }

    }

}

