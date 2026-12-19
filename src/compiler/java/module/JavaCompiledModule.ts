import { BaseSymbol } from "../../common/BaseSymbolTable.ts";
import { Error } from "../../common/Error";
import { UsagePosition } from "../../common/UsagePosition.ts";
import { CodeFragment } from "../../common/disassembler/CodeFragment.ts";
import { Step } from "../../common/interpreter/Step.ts";
import { Klass } from "../../common/interpreter/StepFunction.ts";
import { Thread } from "../../common/interpreter/Thread.ts";
import { CompilerFile } from "../../common/module/CompilerFile";
import { Module } from "../../common/module/Module.ts";
import { Position } from "../../common/range/Position.ts";
import { IRange } from "../../common/range/Range.ts";
import { JavaCompilerStringConstants } from "../JavaCompilerStringConstants.ts";
import { TokenType } from "../TokenType.ts";
import { JavaSymbolTable } from "../codegenerator/JavaSymbolTable.ts";
import { JavaCompiledModuleMessages } from "../language/JavaCompiledModuleMessages.ts";
import { LexerOutput } from "../lexer/Lexer.ts";
import { TokenList } from "../lexer/Token";
import { Quickfix } from "../monacoproviders/quickfix/Quickfix.ts";
import { ASTBlockNode, ASTClassDefinitionNode, ASTGlobalNode } from "../parser/AST";
import type { JavaThread } from "../runtime/JavaThread.ts";
import { JavaArrayType } from "../types/JavaArrayType.ts";
import { JavaClass } from "../types/JavaClass.ts";
import { JavaMethod } from "../types/JavaMethod.ts";
import { JavaPackage } from "../types/JavaPackage.ts";
import { JavaType } from "../types/JavaType";
import { NonPrimitiveType } from "../types/NonPrimitiveType";
import { StaticNonPrimitiveType } from "../types/StaticNonPrimitiveType.ts";
import { JavaBaseModule } from "./JavaBaseModule";
import { JavaModuleManager } from "./JavaModuleManager";
import { TypePosition } from "./TypePosition.ts";
import type { CompilerUserLibrary } from "../../common/module/CompilerUserLibrary";
import * as monaco from 'monaco-editor'


export type JavaMethodCallPosition = {
    identifierRange: monaco.IRange,
    possibleMethods: JavaMethod[] | string, // string for print, println, ...
    commaPositions: monaco.IPosition[],
    rightBracketPosition: monaco.IPosition,
    bestMethod?: JavaMethod
}

/**
 * A JavaModule represents a compiled Java Sourcecode File.
 */
export class JavaCompiledModule extends JavaBaseModule {

    tokens?: TokenList;

    ast?: ASTGlobalNode;
    mainClass?: ASTClassDefinitionNode;

    errors: Error[] = [];

    symbolTables: JavaSymbolTable[] = [];  // contains one symbol table for main program and one for each class/interface/enum in global scope

    typePositions: { [line: number]: TypePosition[] } = {};

    methodCallPositions: { [line: number]: JavaMethodCallPosition[] } = {};

    methodDeclarationRanges: IRange[] = [];

    inlayHints: monaco.languages.InlayHint[] = [];

    hasDependencyInjectionAnnotations: boolean = false;

    /** types imported by single type imports (import a.b.X;), see TypeNameResolver */
    importedTypes: Map<string, NonPrimitiveType> = new Map<string, NonPrimitiveType>();

    /** types imported on demand (import a.b.*;) */
    importedTypesOnDemand: Map<string, NonPrimitiveType> = new Map<string, NonPrimitiveType>();

    /** set if this module is a file of a user library (hidden module, see TypeNameResolver) */
    userLibrary?: CompilerUserLibrary;

    /** package declared in the file (package a.b;) */
    packageName?: string;

    imports: string[][] = [];

    constructor(file: CompilerFile, public moduleManager?: JavaModuleManager) {
        super(file, false);
    }


    getCodeFragments(): CodeFragment[] {
        let fragments: CodeFragment[] = [];
        let mainClassType = this.mainClass?.resolvedType;
        if (mainClassType && this.types.indexOf(mainClassType) < 0) {
            this.getCodeFragmentsForType(mainClassType, fragments);
        }

        for (let type of this.types) {
            if (type instanceof NonPrimitiveType) this.getCodeFragmentsForType(type, fragments);
        }

        return fragments;
    }

    private getCodeFragmentsForType(type: NonPrimitiveType, fragments: CodeFragment[]) {

        if (type.staticInitializer && type.staticInitializer.stepsSingle.length > 0) {
            fragments.push({
                type: type,
                signature: JavaCompiledModuleMessages.staticInitializerComment(),
                program: type.staticInitializer,
                methodDeclarationRange: type.identifierRange
            })
        }

        // instance initializers are included in constructors, so we omit them here.

        for (let method of type.getOwnMethods()) {
            if (method.program) fragments.push({
                type: type,
                signature: method.getSignature(),
                program: method.program,
                methodDeclarationRange: method.identifierRange
            })
        }

    }

    isReplModule(): boolean {
        return false;
    }

    storeLexerOutput(lexerOutput: LexerOutput) {
        this.tokens = lexerOutput.tokens;
        this.errors = lexerOutput.errors;
        this.colorInformation = lexerOutput.colorInformation;
    }


    addTypePosition(position: Position, type: JavaType) {


        if (type instanceof NonPrimitiveType || type instanceof StaticNonPrimitiveType 
            || type instanceof JavaArrayType || type instanceof JavaPackage) {
            let list = this.typePositions[position.lineNumber];
            if (list == null) {
                list = [];
                this.typePositions[position.lineNumber] = list;
            }
            list.push({
                type: type,
                position: position
            })
        }
    }

    getTypeAtPosition(line: number, column: number): NonPrimitiveType | StaticNonPrimitiveType | JavaArrayType | JavaPackage | undefined {

        return this.typePositions[line]?.find(tp => tp.position.column == column)?.type;

    }

    findSteps(line: number): Step[] {

        let types = this.types;
        if (this.mainClass) {
            types = this.types.slice();
            types.push(this.mainClass.resolvedType!);
        }

        for (let type of types) {

            if (type instanceof NonPrimitiveType) {

                if (type.staticInitializer) {
                    let step = type.staticInitializer.findStep(line);
                    if (step) return [step];
                }

                // An instance initializer may have been copied to several constructors, so if
                // breakpoint in instance initializer is set there may be several steps to
                // consider setting a breakpoint in.
                let steps: Step[] = [];
                for (let method of type.getOwnMethods()) {
                    if (method.program) {
                        let step = method.program.findStep(line);
                        if (step) steps.push(step);
                    }
                }

                return steps;
            }

        }

        return [];

    }

    clearAllBreakpoints() {
        for (let program of this.programsToCompileToFunctions) {
            for (let step of program.stepsSingle) {
                step.clearBreakpoint(step.range?.startLineNumber!);
            }
        }

    }

    resetBeforeCompilation() {
        this.tokens = undefined;
        this.ast = undefined;
        this.types = [];
        this.errors = [];
        this.compiledSymbolsUsageTracker.clear();
        this.systemSymbolsUsageTracker.clear();
        this.typePositions = {};
        this.methodCallPositions = {};
        this.symbolTables = [];
        this.methodDeclarationRanges = [];
        this.quickfixes = [];
        this.inlayHints = [];
        this.importedTypes.clear();
        this.importedTypesOnDemand.clear();
        this.imports = [];
        this.packageName = undefined;
    }

    hasMainProgram(): boolean {
        return this.getClassWithStartableMainMethod() != null;

    }

    getClassWithStartableMainMethod(): JavaClass | undefined {
        // main programs of user libraries are ignored in workspaces which use them
        if (this.userLibrary) return undefined;

        if (this.mainClass) {
            let mainMethod = this.mainClass.methods.find(m => m.identifier == JavaCompilerStringConstants.mainMethodIdentifier)

            if (mainMethod) {
                let statements = mainMethod.statement as ASTBlockNode;
                if (statements.statements.length > 0) return this.mainClass.resolvedType;
            }

        }

        if (!this.ast) return undefined;

        for (let innerType of this.ast.innerTypes) {
            if (innerType.kind != TokenType.keywordClass || innerType.isMainClass || !innerType.resolvedType) continue;
            if (innerType.resolvedType.getMainMethod()) return innerType.resolvedType;
        }

        return undefined;
    }

    startMainProgram(thread: Thread, setOneTimeBreakpointAtFirstVisibleLine: boolean): boolean {
        let startableMainClass = this.getClassWithStartableMainMethod();
        if (!startableMainClass) return false;
        let mainRuntimeClass: Klass = startableMainClass.runtimeClass;
        if (!mainRuntimeClass) return false;

        let mainMethod = startableMainClass.getMainMethod();

        if (!mainMethod) return false;

        let args = mainMethod.parameters.map(() => []);      // String[] args
        let methodName = mainMethod.getRuntimeName("java");
        if (mainMethod.isStatic) {
            // public static void main(String[] args)
            if (!mainRuntimeClass[methodName]) return false;
            mainRuntimeClass[methodName](thread, ...args);
        } else {
            // statements outside of classes
            let mainObject = (<JavaThread>thread).mainObject(startableMainClass.pathAndIdentifierAsDotSeparatedString);
            if (!mainObject[methodName]) return false;
            mainObject[methodName](thread, undefined, ...args);
        }

        if (setOneTimeBreakpointAtFirstVisibleLine) {
            let firstVisibleStep = thread.currentFrame?.steps.find(s => s.range.startLineNumber >= 0);
            firstVisibleStep?.setBreakpoint(firstVisibleStep.range.startLineNumber, true);
        }

        return true;

    }

    dependsOnOtherDirtyModule(): boolean {
        return this.compiledSymbolsUsageTracker.existsDependencyToOtherDirtyModule();
    }

    dependsOnModuleWithErrors(): boolean {
        return this.compiledSymbolsUsageTracker.existsDependencyToOtherModuleWithErrors();
    }

    dependsOnModule(module: Module): boolean {
        return this.compiledSymbolsUsageTracker.existsDependencyToModule(module);
    }

    findSymbolTableAtPosition(position: Position): JavaSymbolTable | undefined {
        let tableWithSmallestNumberOfLines: JavaSymbolTable | undefined;
        let smallestNumberOfLines: number = Number.MAX_SAFE_INTEGER;
        for (let table of this.symbolTables) {
            let t1: JavaSymbolTable | undefined = table.findSymbolTableAtPosition(position) as JavaSymbolTable;
            if (t1) {
                let lineCount = t1.range.endLineNumber - t1.range.startLineNumber + 1;
                if (lineCount < smallestNumberOfLines) {
                    smallestNumberOfLines = lineCount;
                    tableWithSmallestNumberOfLines = t1;
                }
            }
        }

        return tableWithSmallestNumberOfLines;
    }

    getUsagePositionsForSymbol(symbol: BaseSymbol): UsagePosition[] | undefined {
        return this.compiledSymbolsUsageTracker.getUsagePositionsForSymbol(symbol) || this.systemSymbolsUsageTracker.getUsagePositionsForSymbol(symbol);
    }

    pushMethodCallPosition(identifierRange: monaco.IRange, commaPositions: monaco.IPosition[],
        possibleMethods: JavaMethod[] | string, rightBracketPosition: monaco.IPosition,
        bestMethod?: JavaMethod) {

        let lines: number[] = [];
        lines.push(identifierRange.startLineNumber);
        for (let cp of commaPositions) {
            if (lines.indexOf(cp.lineNumber) < 0) {
                lines.push(cp.lineNumber);
            }
        }

        let mcp: JavaMethodCallPosition = {
            identifierRange: identifierRange,
            commaPositions: commaPositions,
            possibleMethods: possibleMethods,
            rightBracketPosition: rightBracketPosition,
            bestMethod: bestMethod
        };

        for (let line of lines) {
            let mcpList = this.methodCallPositions[line];
            if (mcpList == null) {
                this.methodCallPositions[line] = [];
                mcpList = this.methodCallPositions[line];
            }
            mcpList.push(mcp);
        }

    }

    addInlayHint(kind: monaco.languages.InlayHintKind, positionOrRange: monaco.IPosition | monaco.IRange, label: string,
        paddingLeft: boolean, paddingRight: boolean, tooltip: string
    ) {
        let position1: monaco.IPosition = <any>positionOrRange;
        if (positionOrRange["startLineNumber"]) {
            position1 = {
                lineNumber: (<monaco.IRange>positionOrRange).startLineNumber,
                column: (<monaco.IRange>positionOrRange).startColumn
            }
        }

        this.inlayHints.push({
            kind: kind,
            position: position1,
            label: label,
            paddingLeft: paddingLeft,
            paddingRight: paddingRight,
            tooltip: {
                value: "```myJava\n" + tooltip + "\n```"
            }
        })


    }

}