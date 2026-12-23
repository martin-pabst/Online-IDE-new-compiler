import { SettingsStore } from "../../../client/settings/SettingsStore.ts";
import type { BaseStackframe } from "../../common/BaseSymbolTable.ts";
import { StepParams } from "../../common/interpreter/StepFunction";
import { IRange } from "../../common/range/Range";
import { TokenType } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule";
import { JavaTypeStore } from "../module/JavaTypeStore";
import { ASTInstanceofNode, ASTPattern, ASTRecordPatternNode, ASTTypePatternNode } from "../parser/AST";
import { IJavaClass } from "../types/JavaClass.ts";
import { JavaField } from "../types/JavaField.ts";
import { JavaType } from "../types/JavaType";
import { NonPrimitiveType } from "../types/NonPrimitiveType.ts";
import { TypeFactory } from "../types/generics/TypeFactory.ts";
import { TypeRelations } from "../types/generics/TypeRelations.ts";
import { Code, jump, Label, STEP } from "./Code";
import { Expr, isPure, isVariableReadOrStable, javaCall, map, statement, term } from "./Expr";
import type { PatternSummary } from "./Exhaustiveness.ts";
import { Helpers } from "./Helpers.ts";
import { JavaLocalVariable } from "./JavaLocalVariable";
import { TermCodeGenerator } from "./TermCodeGenerator";

/**
 * Part of the test of a pattern: a javascript boolean expression (false: the pattern doesn't match) or code which
 * has to run before the next part, e.g. the call of an explicitly declared accessor of a record component (which may
 * contain step boundaries).
 */
type PatternPart = { condition: string } | { code: Code };

/**
 * Compiled pattern (see compilePatternTest)
 */
export type CompiledPattern = {
    parts: PatternPart[],
    /** the pattern variables in source code order; they are on the current stack frame, but not yet visible */
    variables: JavaLocalVariable[],
    /** for the checks of exhaustiveness and dominance */
    summary: PatternSummary
}

/**
 * Compiles patterns (JLS §14.30) of case labels and of instanceof: type patterns (case Circle c) and record patterns
 * (case Point(int x, var y), nested: case Line(Point(var x1, var y1), Point p2)). One pattern compiler serves switch
 * and instanceof. Exhaustiveness and dominance: see Exhaustiveness.ts.
 */
export abstract class PatternCodeGenerator extends TermCodeGenerator {

    /**
     * Stack frame of a console statement in a paused program (see JavaReplCodeGenerator): it runs with the stack base
     * of the paused method, but its positions start at 0, so it can't have local variables (hidden ones are put
     * elsewhere, see hiddenLocalVariable).
     */
    replStackframeInPausedProgram?: BaseStackframe;
    private replTemporaryCount: number = 0;

    constructor(module: JavaCompiledModule, libraryTypestore: JavaTypeStore, compiledTypesTypestore: JavaTypeStore,
        settingsStore: SettingsStore | undefined) {
        super(module, libraryTypestore, compiledTypesTypestore, settingsStore);
    }

    /**
     * javascript expression for a local variable which isn't visible in the source code
     */
    protected hiddenLocalVariable(stackframe: BaseStackframe): string {
        if (stackframe === this.replStackframeInPausedProgram) return `${Helpers.replTemporaries}[${this.replTemporaryCount++}]`;
        return Helpers.elementRelativeToStackbase(stackframe.insertInvisibleLocalVariableAndGetItsIndex());
    }

    /**
     * Test whether the value in input matches pattern. Declares the pattern's variables on the current stack frame
     * (the caller makes them visible where they are in scope) and assigns them while testing.
     * @param input stable javascript expression holding the value (hidden local variable or variable slot), which
     *        isn't null if isTopLevel
     * @param inputType static type of the value
     * @param isTopLevel pattern of a case label or of instanceof: null never matches (switch tests null before);
     *        nested unconditional type patterns match null (JLS §14.30.2)
     * @returns undefined if there were errors (they are reported)
     */
    compilePatternTest(pattern: ASTPattern, input: string, inputType: JavaType, isTopLevel: boolean,
        lenientTopLevelTypePattern: boolean = false): CompiledPattern | undefined {
        let compiled: CompiledPattern = { parts: [], variables: [], summary: { kind: "any" } };
        let summary = pattern.kind == TokenType.recordPattern
            ? this.compileRecordPattern(pattern, input, inputType, isTopLevel, compiled)
            : this.compileTypePattern(pattern, input, inputType, isTopLevel, compiled, lenientTopLevelTypePattern);
        if (!summary) return undefined;
        compiled.summary = summary;
        return compiled;
    }

    /**
     * The parts as code which jumps to fail if the pattern doesn't match
     */
    protected patternTestCode(compiled: CompiledPattern, fail: Label): Code {
        let code: Code = [];
        for (let part of compiled.parts) {
            if ("condition" in part) {
                code.push(`if(!(${part.condition})){\n`, jump(fail), "}\n");
            } else {
                code.push(...part.code);
            }
        }
        return code;
    }

    /**
     * The test as one javascript boolean expression, if no part needs code of its own (no explicitly declared accessor
     * is called)
     */
    private patternTestCondition(compiled: CompiledPattern): string | undefined {
        if (compiled.parts.some(part => !("condition" in part))) return undefined;
        let conditions = compiled.parts.map(part => (<{ condition: string }>part).condition);
        return conditions.length == 0 ? "true" : conditions.join(" && ");
    }

    private declarePatternVariable(pattern: ASTTypePatternNode, type: JavaType, compiled: CompiledPattern): JavaLocalVariable {
        let stackframe = this.currentSymbolTable.getStackFrame()!;
        if (stackframe === this.replStackframeInPausedProgram) {
            this.pushError(JCM.noVariableDeclarationWhileProgramIsRunning(), "error", pattern.identifierRange);
        }
        let variable = new JavaLocalVariable(pattern.identifier, pattern.identifierRange, type, this.currentSymbolTable);
        variable.isFinal = pattern.isFinal;
        stackframe.addSymbol(variable, "localVariable");
        this.registerUsagePosition(variable, pattern.identifierRange);
        compiled.variables.push(variable);
        return variable;
    }

    /**
     * Type pattern T v: matches if the value is an instance of T. If T is unconditional for the input type (JLS
     * §14.30.3: the input type is a subtype of T), there's no test (nested: it matches null, too). var takes the
     * input type, a primitive type only fits a component of exactly this type (Java 21).
     * @param lenient as before records were supported, o instanceof T t doesn't check whether a value of the input
     *        type can be of type T at all (unlike Java)
     */
    private compileTypePattern(pattern: ASTTypePatternNode, input: string, inputType: JavaType, isTopLevel: boolean,
        compiled: CompiledPattern, lenient: boolean = false): PatternSummary | undefined {

        let type: JavaType | undefined;
        if (pattern.type.kind == TokenType.varType) {
            if (isTopLevel) {
                this.pushError(JCM.varNotAllowedInPattern(), "error", pattern.type.range);
                return undefined;
            }
            type = inputType == this.stringType ? this.stringNonPrimitiveType : inputType;
        } else {
            type = pattern.type.resolvedType;
            if (!type) return undefined;       // error has been reported by TypeNodeResolver
        }

        let isUnconditional = false;
        if (type.isPrimitive || inputType.isPrimitive) {
            if (type !== inputType || isTopLevel) {
                this.pushError(JCM.patternTypeNotCompatible(inputType.toString(), type.toString()), "error", pattern.type.range);
                return undefined;
            }
            isUnconditional = true;
        } else {
            if (!lenient && !this.canCastTo(inputType, type, "explicit")) {
                this.pushError(JCM.patternTypeNotCompatible(inputType.toString(), type.toString()), "error", pattern.type.range);
                return undefined;
            }
            isUnconditional = this.canCastTo(inputType, type, "implicit");
            if (!isUnconditional && !this.checkTestableType(type, pattern.type.range)) return undefined;
        }

        let variable = Helpers.elementRelativeToStackbase(this.declarePatternVariable(pattern, type, compiled).stackframePosition!);
        if (isUnconditional) {
            compiled.parts.push({ condition: `((${variable} = ${input}), true)` });
            return { kind: "any" };
        }

        let key = TypeRelations.declarationOf(<NonPrimitiveType>type).pathAndIdentifierAsDotSeparatedString;
        compiled.parts.push({ condition: `((${variable} = ${Helpers.objectIfInstanceof}(${input}, "${key}")) !== null)` });
        return { kind: "type", type: type };
    }

    /**
     * Can instanceof (or a type pattern which isn't unconditional) test for type at runtime? Only classes, interfaces
     * and enums, which have to be reifiable (simplification of JLS §15.20.2: type arguments have to be ?).
     */
    protected checkTestableType(type: JavaType, range: IRange): boolean {
        if (!(type instanceof NonPrimitiveType) || type.kind == "typeVariable" || type.kind == "array") {
            this.pushError(type.kind == "typeVariable" ? JCM.instanceofTypeNotReifiable(type.toString()) : JCM.rightSideOfInstanceofError(), "error", range);
            return false;
        }
        if (TypeRelations.isParameterized(type) && (<any>type).typeArguments.some((a: any) => a.kind != "wildcard" || a.boundKind != "unbounded")) {
            this.pushError(JCM.instanceofTypeNotReifiable(type.toString()), "error", range);
            return false;
        }
        return true;
    }

    /**
     * Record pattern R(p1, ..., pn): matches if the value is an instance of R (never null) and each component matches
     * its pattern. Components are read directly from the fields, explicitly declared accessors are called (JLS
     * §14.30.2).
     */
    private compileRecordPattern(pattern: ASTRecordPatternNode, input: string, inputType: JavaType, isTopLevel: boolean,
        compiled: CompiledPattern): PatternSummary | undefined {

        let type = pattern.type.resolvedType;
        if (!type) {
            if (pattern.type.kind == TokenType.varType) this.pushError(JCM.recordPatternNeedsRecord("var"), "error", pattern.type.range);
            return undefined;
        }
        if (!(type instanceof IJavaClass) || !type.isRecord()) {
            this.pushError(JCM.recordPatternNeedsRecord(type.toString()), "error", pattern.type.range);
            return undefined;
        }
        if (inputType.isPrimitive || !this.canCastTo(inputType, type, "explicit")) {
            this.pushError(JCM.patternTypeNotCompatible(inputType.toString(), type.toString()), "error", pattern.type.range);
            return undefined;
        }

        // generic record without type arguments (case Box(var v)): its parameterization is taken from the input type
        // if it is the record, otherwise the raw type (simplification of JLS §18.5.5)
        let recordType: IJavaClass = type;
        let declaration = TypeRelations.declarationOf(type);
        if ((type.kind == "parameterizedClass" && (<any>type).isRaw) || (type.kind == "class" && type.genericTypeParameters?.length > 0)) {
            recordType = inputType instanceof NonPrimitiveType && TypeRelations.declarationOf(inputType) === declaration && TypeRelations.isParameterized(inputType)
                ? <IJavaClass>inputType : <IJavaClass>TypeFactory.rawOf(type.kind == "class" ? <IJavaClass>TypeFactory.raw(<any>type) : type);
        }

        let components = recordType.getRecordComponents();
        if (components.length != pattern.components.length) {
            this.pushError(JCM.recordPatternWrongComponentCount(declaration.identifier, components.length, pattern.components.length), "error", pattern.range);
            return undefined;
        }

        let coversType = inputType instanceof NonPrimitiveType && TypeRelations.declarationOf(inputType) === declaration;
        let stackframe = this.currentSymbolTable.getStackFrame()!;

        // the record object
        let record: string;
        if (coversType) {
            record = input;
            if (!isTopLevel) compiled.parts.push({ condition: `(${input} !== null)` });
        } else {
            record = this.hiddenLocalVariable(stackframe);
            let key = declaration.pathAndIdentifierAsDotSeparatedString;
            compiled.parts.push({ condition: `((${record} = ${Helpers.objectIfInstanceof}(${input}, "${key}")) !== null)` });
        }

        // the components
        let summaries: PatternSummary[] = [];
        let errors = false;
        pattern.components.forEach((componentPattern, i) => {
            let field = components[i];
            let value = this.componentValue(record, field, recordType, componentPattern.range);
            let componentType = value.type!;

            let componentInput: string;
            if (isPure(value) && isVariableReadOrStable(value)) {
                componentInput = value.value;
            } else {
                componentInput = this.hiddenLocalVariable(stackframe);
                if (isPure(value)) {
                    compiled.parts.push({ condition: `((${componentInput} = ${value.value}), true)` });
                } else {
                    compiled.parts.push({ code: [...statement(value, v => `${componentInput} = ${v};\n`, componentPattern.range), STEP] });
                }
            }

            let summary = componentPattern.kind == TokenType.recordPattern
                ? this.compileRecordPattern(componentPattern, componentInput, componentType, false, compiled)
                : this.compileTypePattern(componentPattern, componentInput, componentType, false, compiled);
            if (!summary) errors = true;
            summaries.push(summary ?? { kind: "any" });
        });

        if (errors) return undefined;
        return { kind: "record", record: recordType, coversType: coversType, components: summaries };
    }

    /**
     * Value of a record component: the field if the accessor is implicit (records are final, so nobody can override
     * it), otherwise a call of the accessor. Components of type String are String objects (their fields hold
     * javascript strings).
     */
    private componentValue(record: string, field: JavaField, recordType: IJavaClass, range: IRange): Expr {
        let accessor = field.recordAccessor;
        if (accessor && !accessor.isImplicit) {
            // the accessor as seen from the (parameterized) record type
            let method = recordType.getOwnMethods().find(m => m.identifier == field.identifier && m.parameters.length == 0 && !m.isConstructor) ?? accessor;
            let returnType = method.returnParameterType ?? field.type;
            let call = term(`${record}.${method.getRuntimeName("java")}(${StepParams.thread}, undefined)`, returnType, range);
            return javaCall(call, true);
        }

        let value: Expr = { ...term(`${record}.${field.getInternalName()}`, field.type, range), variableRead: true };
        if (field.type == this.stringType) value = this.compileCast(value, this.stringNonPrimitiveType, "implicit");
        return value;
    }

    /**
     * term instanceof Type, term instanceof Type t, term instanceof R(p1, ..., pn) (JLS §15.20.2). The pattern
     * variables go to node.instanceofVariables (see their scope in compileBinaryOperator, compileIfStatement, ...).
     */
    compileInstanceof(node: ASTInstanceofNode): Expr | undefined {
        let left = this.compileTerm(node.term);
        if (!left?.type) return undefined;
        if (left.type == this.stringType) left = this.box(left);
        let leftType = left.type!;

        if (leftType.isPrimitive) {
            this.pushError(JCM.leftSideOfInstanceofError(), "error", node.operatorRange);
            return undefined;
        }

        if (!node.pattern) {
            let type = node.type.resolvedType;
            if (!type) {
                if (node.type.kind == TokenType.varType) this.pushError(JCM.rightSideOfInstanceofError(), "error", node.type.range);
                return undefined;
            }
            // unlike Java (and record patterns), it isn't checked whether a value of the left type can be of this type
            if (type.isPrimitive) {
                this.pushError(JCM.rightSideOfInstanceofError(), "error", node.type.range);
                return undefined;
            }
            if (!this.canCastTo(leftType, type, "implicit") && !this.checkTestableType(type, node.type.range)) return undefined;
            let key = TypeRelations.declarationOf(<NonPrimitiveType>type).pathAndIdentifierAsDotSeparatedString;
            return map(left, v => `${Helpers.instanceof}(${v}, "${key}")`, this.booleanType, node.range);
        }

        // The value is read more than once. A variable read may be repeated if no other code runs in between, which is
        // the case for type patterns; otherwise the value is stored in a hidden local variable.
        let stackframe = this.currentSymbolTable.getStackFrame()!;
        let useLeftDirectly = isPure(left) && (left.stable || isVariableReadOrStable(left) && node.pattern.kind == TokenType.typePattern);
        let input = useLeftDirectly ? left.value : this.hiddenLocalVariable(stackframe);

        let compiled = this.compilePatternTest(node.pattern, input, leftType, true, true);
        if (!compiled) return undefined;

        // like the old instanceof patterns: the variable of a top level type pattern is final
        if (node.pattern.kind == TokenType.typePattern) compiled.variables.forEach(v => v.isFinal = true);
        node.instanceofVariables = compiled.variables;

        // a null value never matches
        let nullTest = `${input} !== null`;
        let condition = this.patternTestCondition(compiled);
        if (condition !== undefined) {
            let fullCondition = `(${nullTest} && ${condition})`;
            if (!useLeftDirectly) fullCondition = `((${input} = ${left.value}), ${fullCondition})`;
            return { pre: left.pre, value: fullCondition, type: this.booleanType, range: node.range };
        }

        // general case (explicitly declared accessors are called): result on the stack, like the lazy && in
        // compileConditional
        let S = StepParams.stack;
        let fail = new Label();
        let end = new Label();
        let pre: Code = [...left.pre];
        if (!useLeftDirectly) pre.push(`${input} = ${left.value};\n`);
        pre.push(`if(!(${nullTest})){\n`, jump(fail), "}\n", ...this.patternTestCode(compiled, fail),
            `${S}.push(true);\n`, jump(end), STEP,
            fail, `${S}.push(false);\n`, STEP,
            end);
        return { pre, value: `${S}.pop()`, type: this.booleanType, range: node.range };
    }

}
