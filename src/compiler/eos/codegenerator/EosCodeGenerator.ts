import { at, jump, Label, link, returnOp, STEP, type Code } from "../../common/codegenerator/Code";
import { apply, combine, isPure, javaCall, map, statement, term as newTerm, toStack, toStatement, type Expr } from "../../common/codegenerator/Expr";
import type { BaseStackframe } from "../../common/BaseSymbolTable";
import { Program } from "../../common/interpreter/Program";
import { Marker } from "../../common/interpreter/StepCode";
import { StepParams } from "../../common/interpreter/StepFunction";
import type { IRange } from "../../common/range/Range";
import { EosMethod, EosVariable, type EosSymbolTable } from "../checker/EosSymbols";
import type { EosModule } from "../EosModule";
import type { ASTAssignment, ASTBinary, ASTCall, ASTIdentifier, ASTIf, ASTLoop, ASTStatement, ASTTerm } from "../parser/EosAST";
import type { EosThread } from "../runtime/EosThread";
import { EosClasses } from "../types/EosClassTable";
import { EosClassType, EosTypes, type EosConstant, type EosLibraryMethod, type EosType } from "../types/EosTypes";

type EosExpr = Expr<EosType>;

/** Recognized by ExceptionPrinter and DebuggerCallstackEntry */
export const MAIN_PROGRAM_IDENTIFIER = ".$main";

const S = StepParams.stack;

/** program object: this of the main program and of all methods */
const PROGRAM_OBJECT = Marker.stackElement(0);

/** e.g. __t.add (type check: the method exists) */
function thread(name: keyof EosThread): string {
    return StepParams.thread + "." + name;
}

const integerOperations: Partial<Record<ASTBinary["operator"], string>> = {
    "+": thread("add"), "-": thread("subtract"), "*": thread("multiply"), "/": thread("divideIntegers")
};

/** Initial values of variables, as javascript code */
const defaultValues: Partial<Record<EosType["kind"], string>> = {
    Integer: "0", Real: "0", Boolean: "false", Char: `" "`, String: `""`
};

/**
 * Checked syntax tree => programs, which consist of steps (see common/codegenerator/Code.ts). It is only called for
 * programs without errors.
 */
export class EosCodeGenerator {

    /** hidden variables of a console statement in a paused program */
    #consoleCounters: number = 0;

    /**
     * @param stackframe for hidden variables; undefined: a statement of the console in a paused program. It shares the stack
     *        frame of the paused method, which can't get any larger.
     */
    private constructor(private module: EosModule, private stackframe: BaseStackframe | undefined) {
    }

    static compileProgram(module: EosModule) {
        const { methods, statements } = module.program!;

        for (const method of methods) {
            const table = module.methodTables.get(method.symbol!)!;
            const code = new EosCodeGenerator(module, table.stackframe!).#block(method.body);
            const program = EosCodeGenerator.#link(module, table, method.name.name, [...code, STEP, returnOp(), ...at(method.endRange)]);
            method.symbol!.program = program;
            module.methodPrograms[method.symbol!.index] = program;
        }

        const code = new EosCodeGenerator(module, module.globals!.stackframe!).#block(statements);
        module.mainProgram = EosCodeGenerator.#link(module, module.globals!, MAIN_PROGRAM_IDENTIFIER, [...code, STEP, returnOp()]);
    }

    /** (The program needs to know how many hidden variables there are, so it is created after its code.) */
    static #link(module: EosModule, table: EosSymbolTable, identifier: string, code: Code): Program {
        const program = new Program(module, table, identifier);
        link(code, program, identifier);
        return program;
    }

    /**
     * Statements of the console. The value of the last term and its text are left on the stack (see
     * Thread.returnFromREPLProgram).
     * @param isPaused The statement is executed in the stack frame of a paused program.
     */
    static compileConsoleStatement(module: EosModule, table: EosSymbolTable, isPaused: boolean): { program: Program, type: EosType | undefined } {
        const generator = new EosCodeGenerator(module, isPaused ? undefined : table.stackframe!);
        const statements = module.program!.statements;
        const last = statements[statements.length - 1];
        const type = last?.kind == "termStatement" && last.term.type!.kind != "void" ? last.term.type : undefined;

        const code: Code = [`${thread("startREPLProgram")}();\n`, ...generator.#block(type ? statements.slice(0, -1) : statements)];
        if (type && last.kind == "termStatement") {
            code.push(STEP, ...toStack(generator.#term(last.term)).pre, STEP, `${S}.push(${thread("text")}(${S}[${S}.length - 1]));\n`);
        }
        code.push(STEP, `${thread("returnFromREPLProgram")}();\n`);
        return { program: EosCodeGenerator.#link(module, table, "Repl.method", code), type };
    }

    // ----------------- statements ---------------------------------------------------------

    /** Each statement begins with a new step. */
    #block(statements: ASTStatement[]): Code {
        return statements.flatMap(s => [STEP, ...this.#statement(s)]);
    }

    #statement(node: ASTStatement): Code {
        switch (node.kind) {
            case "declaration":
                return [...(node.variables ?? []).map(v => this.#initialization(v)), ...at(node.range)];
            case "assignment":
                return [...toStatement(this.#assignment(node)), ...at(node.range)];
            case "termStatement":
                return [...at(node.range), ...toStatement(this.#term(node.term))];
            case "if":
                return this.#if(node);
            case "loop":
                return this.#loop(node);
            case "with":
                return this.#block(node.body);
            case "return":
                if (!node.value) return [returnOp(), ...at(node.range)];
                return statement(this.#value(node.value), value => returnOp(value), node.range);
        }
    }

    #initialization(variable: EosVariable): string {
        const value = variable.type.kind == "object" ? `${thread("createObject")}("${variable.type.identifier}")` : defaultValues[variable.type.kind]!;
        return `${this.#storage(variable)} = ${variable.isBoxed ? `{ v: ${value} }` : value};\n`;
    }

    /** if(!condition) => else */
    #unless(condition: ASTTerm, label: Label, range: IRange): Code {
        return [...statement(this.#value(condition), value => `if(!(${value})){\n`, range), jump(label), "}"];
    }

    #if(node: ASTIf): Code {
        const elseLabel = new Label();
        const code = [...this.#unless(node.condition, elseLabel, node.headerRange), ...this.#block(node.thenBlock)];
        if (!node.elseBlock) return [...code, STEP, elseLabel];

        const endLabel = new Label();
        return [...code, STEP, jump(endLabel), STEP, elseLabel, ...this.#block(node.elseBlock), STEP, endLabel];
    }

    #hiddenVariable(): string {
        if (!this.stackframe) return `${PROGRAM_OBJECT}.$counter${this.#consoleCounters++}`;
        return Marker.stackElement(this.stackframe.insertInvisibleLocalVariableAndGetItsIndex());
    }

    #loop(node: ASTLoop): Code {
        const begin = new Label();
        const end = new Label();
        const code: Code = [];

        if (node.count) {
            const counter = this.#hiddenVariable();
            code.push(...statement(this.#value(node.count), value => `${counter} = ${value};\n`, node.headerRange), STEP, begin,
                `if(${counter}-- <= 0){\n`, jump(end), "}", ...at(node.headerRange));
        } else {
            code.push(begin);
            if (node.whileCondition) code.push(...this.#unless(node.whileCondition, end, node.headerRange));
        }

        code.push(...this.#block(node.body), STEP);

        if (node.endCondition) {
            const condition = this.#value(node.endCondition);
            code.push(...statement(condition, value => node.isUntil ? `if(!(${value})){\n` : `if(${value}){\n`, node.footerRange), jump(begin), "}");
        } else {
            code.push(jump(begin, node.footerRange));
        }
        return [...code, STEP, end];
    }

    #assignment({ target, value }: ASTAssignment): EosExpr {
        const place = this.#term(target);
        const newValue = this.#value(value);
        if (target.type instanceof EosClassType && !this.#isAttribute(target)) {
            return apply(EosTypes.void, undefined, "§1.assign(§2)", place, newValue);
        }
        if (place.place) {
            const { parts, build } = place.place;
            return combine(EosTypes.void, undefined, [...parts, newValue], (...v) => `${build(...v.slice(0, -1))} = ${v[v.length - 1]}`);
        }
        return map(newValue, v => `${place.value} = ${v}`, EosTypes.void);
    }

    /** Attributes have setters, also those which hold an object of class Farbe. */
    #isAttribute(term: ASTTerm): boolean {
        return (term.kind == "identifier" || term.kind == "member") && !!term.attribute;
    }

    // ----------------- terms --------------------------------------------------------------

    /** Value of a term, converted if necessary */
    #value(node: ASTTerm): EosExpr {
        const expr = this.#term(node);
        if (!node.convertTo || node.convertTo.kind != "String") return expr;       // Integer and Real are both numbers
        return this.#toText(expr, node);
    }

    #toText(expr: EosExpr, node: ASTTerm): EosExpr {
        if (node.type!.isText) return expr;
        return map(expr, v => node.type!.kind == "Integer" ? `String(${v})` : `${thread("text")}(${v})`, EosTypes.String);
    }

    #term(node: ASTTerm): EosExpr {
        switch (node.kind) {
            case "literal":
                const code = typeof node.value == "number" && node.value < 0 ? `(${node.value})` : JSON.stringify(node.value);
                return newTerm(code, node.type, node.range, node.value);
            case "identifier":
                return this.#identifier(node);
            case "member":
                return this.#attribute(this.#term(node.object), node.attribute!.propertyName, node);
            case "unary":
                if (node.operator == "nicht") return map(this.#term(node.operand), v => `!(${v})`, EosTypes.Boolean, node.range);
                return map(this.#term(node.operand), v => node.type!.kind == "Integer" ? `${thread("subtract")}(0, ${v})` : `(-(${v}))`, node.type, node.range);
            case "binary":
                return this.#binary(node);
            case "call":
                return this.#call(node);
            case "error":
                throw new Error("EosCodeGenerator: the program has errors");
        }
    }

    #attribute(object: EosExpr, propertyName: string, node: ASTTerm): EosExpr {
        const build = (o: string) => `${o}.${propertyName}`;
        return { ...map(object, build, node.type, node.range), stable: false, constant: undefined, place: { parts: [object], build } };
    }

    /** Place where the variable (or the reference to it) is stored */
    #storage(variable: EosVariable): string {
        return variable.kind == "global" ? `${PROGRAM_OBJECT}.${variable.fieldName}` : Marker.stackElement(variable.stackframePosition!);
    }

    #identifier(node: ASTIdentifier): EosExpr {
        if (node.attribute) return this.#attribute(this.#term(node.withObject!), node.attribute.propertyName, node);

        if (!(node.symbol instanceof EosVariable)) {
            const { value } = <EosConstant>node.symbol;
            return Array.isArray(value) ? newTerm(`${thread("color")}(${value.join(", ")})`, node.type, node.range)
                : newTerm(String(value), node.type, node.range, value);
        }

        const variable = node.symbol;
        const storage = this.#storage(variable);
        if (variable.type.kind == "object") {
            // An object never changes its place, only its state.
            const code = variable.kind == "global" ? `(${storage} ?? ${thread("notDeclaredYet")}(${JSON.stringify(variable.identifier)}))` : storage;
            return { ...newTerm(code, node.type, node.range), stable: true };
        }
        if (variable.isBoxed) return { ...newTerm(storage + ".v", node.type, node.range), variableRead: true };
        if (variable.kind == "global") {
            return {
                ...newTerm(`(${storage} ?? ${defaultValues[variable.type.kind]})`, node.type, node.range), variableRead: true,
                place: { parts: [], build: () => storage }
            };
        }
        return { ...newTerm(storage, node.type, node.range), variableRead: true };
    }

    #binary(node: ASTBinary): EosExpr {
        const { operator, left, right } = node;
        const build = (template: string, l = this.#value(left), r = this.#value(right)) => apply(node.type, node.range, template, l, r);

        switch (operator) {
            case "und": case "oder":
                return this.#logical(node);
            case "+": case "-": case "*": case "/":
                if (node.type!.kind == "String") return build("(§1 + §2)", this.#toText(this.#term(left), left), this.#toText(this.#term(right), right));
                if (node.type!.kind == "Integer") return build(`${integerOperations[operator]}(§1, §2)`);
                return build(operator == "/" ? `${thread("divide")}(§1, §2)` : `(§1 ${operator} §2)`);
            case "=": case "<>": {
                const isColor = left.type === EosClasses.Farbe;
                if (operator == "=") return build(isColor ? "§1.equals(§2)" : "(§1 === §2)");
                return build(isColor ? "(!§1.equals(§2))" : "(§1 !== §2)");
            }
            default:
                return build(`(§1 ${operator} §2)`);
        }
    }

    /** The right operand is only evaluated if it is needed. */
    #logical(node: ASTBinary): EosExpr {
        const left = this.#value(node.left);
        const right = this.#value(node.right);
        const isAnd = node.operator == "und";
        if (isPure(right)) return apply(node.type, node.range, isAnd ? "(§1 && §2)" : "(§1 || §2)", left, right);

        const label = new Label();
        const shortCut = isAnd ? `if(!${S}.pop()){${S}.push(false);` : `if(${S}.pop()){${S}.push(true);`;
        return {
            pre: [...toStack(left).pre, shortCut, jump(label), "};", STEP, ...toStack(right).pre, STEP, label],
            value: `${S}.pop()`, type: node.type, range: node.range
        };
    }

    // ----------------- calls --------------------------------------------------------------

    #call(node: ASTCall): EosExpr {
        const target = node.target!;
        if (target instanceof EosMethod) return this.#methodCall(node, target);
        if (target.owner) return this.#libraryMethodCall(node, target, this.#term(node.object ?? node.withObject!));

        if (target.key == "ausgabe") {
            const text = node.args.length > 0 ? this.#toText(this.#term(node.args[0]), node.args[0]) : newTerm(`""`, EosTypes.String);
            return map(text, v => `${thread("println")}(${v}, undefined)`, EosTypes.void, node.range);
        }
        if (target.key == "eingabe") {
            const question = node.args.length > 0 ? this.#value(node.args[0]) : newTerm("undefined", EosTypes.String);
            return javaCall(map(question, v => `${thread("eingabe")}(${v}, "${node.type!.kind}")`, node.type, node.range), true);
        }
        return combine(node.type, node.range, node.args.map(arg => this.#value(arg)),
            (...values) => `${StepParams.thread}.${target.functionName}(${values.join(", ")})`);
    }

    #libraryMethodCall(node: ASTCall, method: EosLibraryMethod, object: EosExpr): EosExpr {
        return combine(node.type, node.range, [object, ...node.args.map(arg => this.#value(arg))], (o, ...values) =>
            method.attribute ? `${o}.${method.attribute.propertyName} = ${values[0]}` : `${o}.${method.functionName}(${values.join(", ")})`);
    }

    /** The arguments are pushed onto the stack: [program object, parameters]. */
    #methodCall(node: ASTCall, method: EosMethod): EosExpr {
        const args = node.args.map((arg, i) => {
            const parameter = method.parameters[i];
            if (parameter.kind == "varParameter") return parameter.type.kind == "object" ? this.#term(arg) : this.#reference(arg);
            const value = this.#value(arg);
            return parameter.isBoxed ? map(value, v => `{ v: ${v} }`) : value;
        });
        // (void: the registers of combine are assigned in statements)
        const call = combine(EosTypes.void, node.range, args, (...values) =>
            `${S}.push(${[PROGRAM_OBJECT, ...values].join(", ")});\n${thread("pushProgram")}(${PROGRAM_OBJECT}.$methods[${method.index}])`);
        return { ...javaCall(call, node.type!.kind != "void"), type: node.type };
    }

    /** Argument for a var parameter of a simple type: EosReference */
    #reference(node: ASTTerm): EosExpr {
        const defaultValue = defaultValues[node.type!.kind]!;
        if (node.kind == "identifier" && node.symbol instanceof EosVariable) {
            const variable = node.symbol;
            if (variable.kind == "global") {
                return newTerm(`${thread("fieldReference")}(${PROGRAM_OBJECT}, "${variable.fieldName}", ${defaultValue})`, node.type, node.range);
            }
            if (variable.isBoxed) return { ...newTerm(this.#storage(variable), node.type, node.range), stable: true };
            return newTerm(`${thread("stackReference")}(${StepParams.stackBase} + ${variable.stackframePosition})`, node.type, node.range);
        }

        const attribute = (node.kind == "identifier" || node.kind == "member") && node.attribute;
        if (!attribute) throw new Error("EosCodeGenerator: no variable");
        const object = this.#term(node.kind == "member" ? node.object : node.withObject!);
        return map(object, o => `${thread("fieldReference")}(${o}, "${attribute.propertyName}", ${defaultValue})`, node.type, node.range);
    }
}
