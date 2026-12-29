import type { ErrormessageWithId } from "../../../tools/language/LanguageManager";
import { BaseStackframe } from "../../common/BaseSymbolTable";
import type { ErrorLevel } from "../../common/Error";
import { Range, type IRange } from "../../common/range/Range";
import type { EosModule } from "../EosModule";
import { findSimilarName, libraryKey, nameKey } from "../EosNames";
import { EosCompilerMessages as ECM } from "../language/EosCompilerMessages";
import type {
    ASTAssignment, ASTBinary, ASTCall, ASTDeclaration, ASTIdentifier, ASTMember, ASTMethod, ASTProgram, ASTReturn, ASTStatement,
    ASTTerm, ASTTypeName, ASTUnary
} from "../parser/EosAST";
import { EosClasses, findType, getAllTypes } from "../types/EosClassTable";
import { findConstant, findFunction, getAllConstants, getAllFunctions } from "../types/EosConstants";
import { EosClassType, EosConstant, EosLibraryMethod, EosTypes, setMeasureType, type EosType, type MeasureTypeName } from "../types/EosTypes";
import { EosMethod, EosSymbolTable, EosVariable } from "./EosSymbols";

export type EosCheckerOptions = {
    /** r.breite := 5 */
    attributeAssignmentAllowed: boolean,
    /** type of positions and lengths (r.breite) */
    measureType: MeasureTypeName
};

export const DEFAULT_CHECKER_OPTIONS: EosCheckerOptions = { attributeAssignmentAllowed: true, measureType: "Real" };

const MAX_INTEGER = 2147483647;

/**
 * Finds out what the names in the syntax tree mean and which types the terms have, and stores the results in the tree.
 * Errors and usage positions go to the module.
 */
export class EosChecker {

    /** variables of the program, methods */
    #globals: EosSymbolTable;
    /** the innermost table; its parents are visible, too */
    #scope: EosSymbolTable;

    #currentMethod?: EosMethod;
    #isConsole: boolean = false;

    /** Global variables whose declarations are above the current position. (Methods may use all of them.) */
    #declaredGlobals: Set<EosVariable> = new Set();

    /** Objects of the statements für ... *für around the current position, innermost first */
    #withObjects: { term: ASTTerm, type: EosClassType }[] = [];

    private constructor(private module: EosModule, private options: EosCheckerOptions, globals: EosSymbolTable) {
        this.#globals = globals;
        this.#scope = globals;
        setMeasureType(options.measureType);
    }

    static checkProgram(program: ASTProgram, module: EosModule, options: EosCheckerOptions): EosSymbolTable {
        const globals = new EosSymbolTable(program.range);
        globals.stackframe = new BaseStackframe(1);
        new EosChecker(module, options, globals).#checkProgram(program);
        return globals;
    }

    /**
     * Statement of the console
     * @param globals variables and methods of the program
     * @param scope innermost table which is visible. If canDeclare: gets the new variables
     */
    static checkConsoleStatement(program: ASTProgram, module: EosModule, options: EosCheckerOptions,
        globals: EosSymbolTable, scope: EosSymbolTable, canDeclare: boolean) {
        const checker = new EosChecker(module, options, globals);
        checker.#isConsole = true;
        checker.#scope = scope;
        globals.getVariables().forEach(v => checker.#declaredGlobals.add(v));
        checker.#checkStatements(program.statements, canDeclare ? "allowed" : "paused");
    }

    // ----------------- errors, usage positions --------------------------------------------

    #error(message: ErrormessageWithId, range: IRange, level: ErrorLevel = "error") {
        this.module.errors.push({ message: message.message, id: message.id, level, range });
    }

    #registerUsage(symbol: Parameters<EosModule["registerUsage"]>[0], range: IRange) {
        this.module.registerUsage(symbol, range);
    }

    // ----------------- program, methods ---------------------------------------------------

    #checkProgram(program: ASTProgram) {
        // Methods and global variables may be used in methods which are further up.
        for (const method of program.methods) this.#declareMethod(method);
        for (const statement of program.statements) {
            if (statement.kind == "declaration") this.#declareVariables(statement, this.#globals, "global");
        }

        for (const method of program.methods) this.#checkMethod(method);
        this.#checkStatements(program.statements, "allowed");
    }

    #declareMethod(method: ASTMethod) {
        const returnType = method.returnTypeName ? this.#resolveType(method.returnTypeName) : EosTypes.void;
        const symbol = new EosMethod(method.name.name, method.name.range, this.module, returnType, this.#globals.methods.size);
        method.symbol = symbol;

        const table = new EosSymbolTable(method.range, this.#globals);
        table.stackframe = new BaseStackframe(1);
        table.method = symbol;
        this.module.methodTables.set(symbol, table);

        for (const group of method.parameters) {
            const type = this.#resolveType(group.typeName);
            for (const { name, range } of group.names) {
                const variable = new EosVariable(name, range, this.module, type, group.isVar ? "varParameter" : "parameter");
                if (type.kind == "object" && !group.isVar) this.#error(ECM.objectParameterWithoutVar(name, type.identifier), range);
                if (table.getVariable(name)) this.#error(ECM.alreadyDeclared(name), range);
                table.addVariable(variable);
                table.stackframe.addSymbol(variable, "parameter");
                symbol.parameters.push(variable);
                this.#registerUsage(variable, range);
            }
        }

        if (method.name.name == "") return;
        if (this.#globals.methods.has(nameKey(method.name.name))) this.#error(ECM.alreadyDeclared(method.name.name), method.name.range);
        this.#globals.methods.set(nameKey(method.name.name), symbol);
        this.#registerUsage(symbol, method.name.range);
    }

    #checkMethod(method: ASTMethod) {
        const symbol = method.symbol!;
        this.#currentMethod = symbol;
        this.#scope = this.module.methodTables.get(symbol)!;

        const canReachEnd = this.#checkStatements(method.body, "allowed");
        if (canReachEnd && symbol.returnType.kind != "void" && symbol.returnType.kind != "error") {
            this.#error(ECM.missingReturn(symbol.identifier, symbol.returnType.identifier), method.name.range);
        }

        this.#scope = this.#globals;
        this.#currentMethod = undefined;
    }

    #resolveType(typeName: ASTTypeName): EosType {
        if (typeName.name == "") return typeName.type = EosTypes.error;     // reported by the parser
        const type = findType(typeName.name);
        if (type && type !== EosClasses.GefuellteFigur) {
            this.#registerUsage(type, typeName.range);
            return typeName.type = type;
        }
        this.#error(ECM.unknownType(typeName.name, findSimilarName(typeName.name, getAllTypes().map(t => t.identifier))), typeName.range);
        return typeName.type = EosTypes.error;
    }

    #declareVariables(declaration: ASTDeclaration, table: EosSymbolTable, kind: "global" | "local" | "console") {
        const type = this.#resolveType(declaration.typeName);
        if (type instanceof EosClassType) {
            if (type.isAbstract) this.#error(ECM.abstractClass(type.identifier), declaration.typeName.range);
            if (type === EosClasses.Fenster) {
                if (this.#isConsole) this.#error(ECM.windowInConsole(), declaration.range);
                if (this.module.declaresWindow || declaration.names.length > 1) this.#error(ECM.onlyOneWindow(), declaration.range);
                this.module.declaresWindow = true;
            }
        }

        declaration.variables = [];
        for (const { name, range } of declaration.names) {
            if (table.getVariable(name)) {
                this.#error(ECM.alreadyDeclared(name), range);
                continue;
            }
            const variable = new EosVariable(name, range, this.module, type, kind);
            table.addVariable(variable);
            if (kind != "global") table.stackframe!.addSymbol(variable, "localVariable");
            declaration.variables.push(variable);
            this.#registerUsage(variable, range);
        }
    }

    // ----------------- statements ---------------------------------------------------------

    /**
     * @returns Can the program reach the end of the statements?
     */
    #checkStatements(statements: ASTStatement[], declarations: "allowed" | "insideBlock" | "paused"): boolean {
        let isReachable = true;
        let isReported = false;
        for (const statement of statements) {
            if (!isReachable && !isReported) {
                this.#error(ECM.statementNotReached(), statement.range, "warning");
                isReported = true;
            }
            if (!this.#checkStatement(statement, declarations)) isReachable = false;
        }
        return isReachable;
    }

    /**
     * @returns Can the program reach the end of the statement?
     */
    #checkStatement(statement: ASTStatement, declarations: "allowed" | "insideBlock" | "paused"): boolean {
        switch (statement.kind) {
            case "declaration":
                if (declarations == "insideBlock") {
                    this.#error(ECM.declarationInsideBlock(), statement.range);
                    // (the symbol table of a paused program mustn't change, not even while the user is typing "... x :=")
                    if (!this.#isConsole) this.#declareVariables(statement, this.#scope, this.#scope === this.#globals ? "global" : "local");
                } else if (declarations == "paused") {
                    this.#error(ECM.declarationInPausedProgram(), statement.range);
                } else if (this.#isConsole) {
                    this.#declareVariables(statement, this.#scope, "console");
                } else if (this.#currentMethod) {
                    this.#declareVariables(statement, this.#scope, "local");
                }
                statement.variables?.forEach(v => this.#declaredGlobals.add(v));
                return true;

            case "assignment":
                this.#checkAssignment(statement);
                return true;

            case "termStatement": {
                if (!this.#isConsole && statement.term.kind == "member") {
                    const attributeType = this.#checkTerm(statement.term);
                    if (attributeType.kind != "error") this.#error(ECM.attributeIsNoStatement(statement.term.member.name), statement.range);
                    return true;
                }
                const type = this.#checkTerm(statement.term);
                if (!this.#isConsole && type.kind != "void" && type.kind != "error" && statement.term.kind == "call") {
                    this.#error(ECM.valueNotUsed(), statement.range, "warning");
                }
                return true;
            }

            case "if": {
                this.#checkCondition(statement.condition);
                const thenReachesEnd = this.#checkStatements(statement.thenBlock, "insideBlock");
                const elseReachesEnd = !statement.elseBlock || this.#checkStatements(statement.elseBlock, "insideBlock");
                return thenReachesEnd || elseReachesEnd;
            }

            case "loop": {
                if (statement.count) this.#checkAndConvert(statement.count, EosTypes.Integer);
                if (statement.whileCondition) this.#checkCondition(statement.whileCondition);
                const bodyReachesEnd = this.#checkStatements(statement.body, "insideBlock");
                if (statement.endCondition) {
                    this.#checkCondition(statement.endCondition);
                    return bodyReachesEnd;
                }
                return !statement.isEndless;
            }

            case "with": {
                const type = this.#checkTerm(statement.object);
                if (!(type instanceof EosClassType)) {
                    if (type.kind != "error") this.#error(ECM.objectExpected(), statement.object.range);
                    return this.#checkStatements(statement.body, "insideBlock");
                }
                this.module.withBlocks.push({ range: statement.range, type });
                this.#withObjects.unshift({ term: statement.object, type });
                const reachesEnd = this.#checkStatements(statement.body, "insideBlock");
                this.#withObjects.shift();
                return reachesEnd;
            }

            case "return":
                this.#checkReturn(statement);
                return false;
        }
    }

    #checkReturn(statement: ASTReturn) {
        const method = this.#currentMethod;
        if (!method) {
            this.#error(ECM.returnOutsideOfMethod(), statement.range);
            if (statement.value) this.#checkTerm(statement.value);
        } else if (method.returnType.kind == "void") {
            if (statement.value) {
                this.#checkTerm(statement.value);
                this.#error(ECM.returnValueNotExpected(method.identifier), statement.range);
            }
        } else if (statement.value) {
            this.#checkAndConvert(statement.value, method.returnType);
        } else {
            this.#error(ECM.returnValueMissing(method.returnType.identifier), statement.range);
        }
    }

    #checkCondition(condition: ASTTerm) {
        const type = this.#checkTerm(condition, EosTypes.Boolean);
        if (type.kind != "Boolean" && type.kind != "error") this.#error(ECM.conditionExpected(this.#typeName(type)), condition.range);
    }

    #checkAssignment({ target, value }: ASTAssignment) {
        const type = this.#checkTerm(target);
        const attribute = target.kind == "identifier" || target.kind == "member" ? target.attribute : undefined;

        if (type.kind != "error") {
            if (target.kind == "identifier" && target.symbol instanceof EosConstant || this.#belongsToConstant(target)) {
                this.#error(ECM.constantNotAssignable(this.#textOf(target)), target.range);
            } else if (target.kind != "identifier" && target.kind != "member") {
                this.#error(ECM.notAssignable(), target.range);
            } else if (type === EosClasses.Fenster) {
                this.#error(ECM.windowNotAssignable(), target.range);
            } else if (attribute && !this.options.attributeAssignmentAllowed) {
                this.#error(ECM.attributeAssignmentForbidden(attribute.identifier), target.range);
            } else if (type instanceof EosClassType && type.isAbstract) {
                this.#error(ECM.notAssignable(), target.range);
            }
        }

        this.#checkAndConvert(value, type.kind == "void" ? EosTypes.error : type);
    }

    /** e.g. gelb.rot */
    #belongsToConstant(term: ASTTerm): boolean {
        while (term.kind == "member") term = term.object;
        return term.kind == "identifier" && term.symbol instanceof EosConstant;
    }

    #textOf(term: ASTTerm): string {
        const lines = this.module.file.getText().split("\n");
        const { startLineNumber, startColumn, endLineNumber, endColumn } = term.range;
        return startLineNumber == endLineNumber ? lines[startLineNumber - 1]?.substring(startColumn - 1, endColumn - 1) ?? "" : "";
    }

    // ----------------- conversions --------------------------------------------------------

    #typeName(type: EosType): string {
        return type.identifier;
    }

    /** Checks a term whose value is used as a value of the given type. */
    #checkAndConvert(term: ASTTerm, target: EosType) {
        const type = this.#checkTerm(term, target);
        this.#convert(term, type, target);
    }

    #convert(term: ASTTerm, type: EosType, target: EosType) {
        if (type === target || type.kind == "error" || target.kind == "error") return;

        const isSubclass = type instanceof EosClassType && type.isSubclassOf(target);
        const isSingleCharacter = target.kind == "Char" && term.kind == "literal" && typeof term.value == "string" && [...term.value].length == 1;

        if (isSubclass || isSingleCharacter) return;

        if (target.kind == "Real" && type.kind == "Integer" || target.kind == "String" && type.kind != "object" && type.kind != "void") {
            term.convertTo = target;
        } else if (type.kind == "void" && term.kind == "call") {
            this.#error(ECM.noValue(term.method.name), term.range);
        } else if (target.kind == "Integer" && type.kind == "Real") {
            this.#error(ECM.realToInteger(), term.range);
        } else {
            this.#error(ECM.typeMismatch(this.#typeName(type), this.#typeName(target)), term.range);
        }
    }

    // ----------------- terms --------------------------------------------------------------

    /**
     * @param expected type which is needed at this place: only a hint, e.g. for the type of an input
     */
    #checkTerm(term: ASTTerm, expected?: EosType): EosType {
        return term.type = this.#findType(term, expected);
    }

    #findType(term: ASTTerm, expected?: EosType): EosType {
        switch (term.kind) {
            case "literal":
                if (term.literalType == "Integer" && Math.abs(<number>term.value) > MAX_INTEGER) this.#error(ECM.integerTooLarge(), term.range);
                return EosTypes[term.literalType];
            case "identifier": return this.#checkIdentifier(term, expected);
            case "member": return this.#checkMember(term);
            case "call": return this.#checkCall(term, expected);
            case "unary": return this.#checkUnary(term, expected);
            case "binary": return this.#checkBinary(term, expected);
            case "error": return EosTypes.error;
        }
    }

    #checkIdentifier(term: ASTIdentifier, expected: EosType | undefined): EosType {
        const constant = findConstant(term.name);

        for (const { term: object, type } of this.#withObjects) {
            const attribute = type.findAttribute(libraryKey(term.name));
            if (!attribute) continue;
            // durchsichtig is an attribute of text fields and a constant
            if (constant && expected && attribute.getType() !== expected && constant.getType() === expected) break;
            term.attribute = attribute;
            term.withObject = object;
            this.#registerUsage(attribute, term.range);
            return attribute.getType();
        }

        const variable = this.#findVariable(term.name);
        if (variable) {
            term.symbol = variable;
            this.#registerUsage(variable, term.range);
            if (variable.kind == "global" && !this.#currentMethod && !this.#declaredGlobals.has(variable)) {
                this.#error(ECM.usedBeforeDeclaration(term.name), term.range);
            }
            return variable.type;
        }

        if (constant) {
            term.symbol = constant;
            this.#registerUsage(constant, term.range);
            return constant.getType();
        }

        if (this.#findMethod(term.name)) {
            this.#error(ECM.parenthesesMissing(term.name), term.range);
        } else {
            const candidates = [...this.#visibleVariables().map(v => v.identifier), ...getAllConstants().map(c => c.identifier),
            ...this.#withObjects.flatMap(o => o.type.getAllAttributes().map(a => a.identifier))];
            this.#error(ECM.unknownName(term.name, findSimilarName(term.name, candidates)), term.range);
        }
        return EosTypes.error;
    }

    #findVariable(name: string): EosVariable | undefined {
        for (let table: EosSymbolTable | undefined = this.#scope; table; table = <EosSymbolTable | undefined>table.parent) {
            const variable = table.getVariable(name);
            if (variable) return variable;
        }
        return undefined;
    }

    #visibleVariables(): EosVariable[] {
        const variables: EosVariable[] = [];
        for (let table: EosSymbolTable | undefined = this.#scope; table; table = <EosSymbolTable | undefined>table.parent) {
            variables.push(...table.getVariables());
        }
        return variables;
    }

    #findMethod(name: string): EosMethod | EosLibraryMethod | undefined {
        return this.#globals.methods.get(nameKey(name)) ?? findFunction(name);
    }

    /** object.attribute */
    #checkMember(term: ASTMember): EosType {
        const objectType = this.#checkTerm(term.object);
        const { name, range } = term.member;
        this.module.memberAccesses.push({ range, objectType });

        if (objectType.kind == "error" || name == "") return EosTypes.error;
        if (!(objectType instanceof EosClassType)) {
            this.#error(ECM.noMembers(this.#typeName(objectType)), range);
            return EosTypes.error;
        }

        const attribute = objectType.findAttribute(libraryKey(name));
        if (attribute) {
            term.attribute = attribute;
            this.#registerUsage(attribute, range);
            return attribute.getType();
        }
        if (objectType.findMethod(libraryKey(name))) {
            this.#error(ECM.parenthesesMissing(name), range);
        } else {
            this.#unknownMember(objectType, name, range);
        }
        return EosTypes.error;
    }

    #unknownMember(type: EosClassType, name: string, range: IRange) {
        const similar = findSimilarName(name, [...type.getAllAttributes(), ...type.getAllMethods()].map(m => m.identifier));
        this.#error(ECM.unknownMember(type.identifier, name, similar), range);
    }

    #checkUnary(term: ASTUnary, expected: EosType | undefined): EosType {
        const type = this.#checkTerm(term.operand, term.operator == "nicht" ? EosTypes.Boolean : expected?.isNumeric ? expected : EosTypes.Real);
        if (type.kind == "error") return term.operator == "nicht" ? EosTypes.Boolean : type;
        if (term.operator == "nicht" ? type.kind == "Boolean" : type.isNumeric) return type;
        this.#error(ECM.unaryOperatorNotFeasible(term.operator, this.#typeName(type)), term.range);
        return EosTypes.error;
    }

    /** eingabe(...): its type depends on where the value is needed */
    #isInput(term: ASTTerm): boolean {
        return term.kind == "call" && !term.object && libraryKey(term.method.name) == "eingabe" && !this.#globals.methods.has("eingabe");
    }

    #checkBinary(term: ASTBinary, expected: EosType | undefined): EosType {
        const { operator, left, right } = term;
        const isLogical = operator == "und" || operator == "oder";
        const isArithmetic = operator == "+" || operator == "-" || operator == "*" || operator == "/";
        const hint = isLogical ? EosTypes.Boolean : isArithmetic ? expected : undefined;

        // An input takes its type from the other operand.
        const hintForInput = (other: EosType | undefined): EosType => {
            if (isLogical) return EosTypes.Boolean;
            const otherIsText = !other || other.isText;
            if (operator == "+") return !otherIsText && expected?.isNumeric ? expected : other ?? expected ?? EosTypes.String;
            if (isArithmetic) return expected?.isNumeric ? expected : other ?? EosTypes.Real;
            return other ?? EosTypes.String;
        };

        let leftType: EosType, rightType: EosType;
        if (this.#isInput(left)) {
            rightType = this.#checkTerm(right, this.#isInput(right) ? hintForInput(undefined) : hint);
            leftType = this.#checkTerm(left, hintForInput(this.#isInput(right) ? undefined : rightType));
        } else {
            leftType = this.#checkTerm(left, hint);
            rightType = this.#checkTerm(right, this.#isInput(right) ? hintForInput(leftType) : hint);
        }

        if (leftType.kind == "error" || rightType.kind == "error") {
            return isArithmetic ? (leftType.isText || rightType.isText ? EosTypes.String : EosTypes.error) : EosTypes.Boolean;
        }

        const bothNumeric = leftType.isNumeric && rightType.isNumeric;
        if (isLogical) {
            if (leftType.kind == "Boolean" && rightType.kind == "Boolean") return EosTypes.Boolean;
        } else if (isArithmetic) {
            if (bothNumeric) return leftType.kind == "Integer" && rightType.kind == "Integer" ? EosTypes.Integer : EosTypes.Real;
            if (operator == "+" && (leftType.isText || rightType.isText) && leftType.kind != "void" && rightType.kind != "void") {
                return EosTypes.String;
            }
        } else {
            if (bothNumeric || leftType.isText && rightType.isText) return EosTypes.Boolean;
            const isEquality = operator == "=" || operator == "<>";
            if (isEquality && leftType === rightType && (leftType.kind == "Boolean" || leftType === EosClasses.Farbe)) return EosTypes.Boolean;
        }

        this.#error(ECM.operatorNotFeasible(operator, this.#typeName(leftType), this.#typeName(rightType)), term.operatorRange);
        return isArithmetic ? EosTypes.error : EosTypes.Boolean;
    }

    // ----------------- calls --------------------------------------------------------------

    #checkCall(term: ASTCall, expected: EosType | undefined): EosType {
        const target = this.#findTarget(term);
        term.target = target;
        this.module.calls.push({
            argumentsRange: term.argumentsRange, commaRanges: term.commaRanges, target, range: term.range
        });

        if (!target) {
            term.args.forEach(arg => this.#checkTerm(arg));
            return EosTypes.error;
        }
        this.#registerUsage(target, term.method.range);

        if (target instanceof EosLibraryMethod && !target.owner) {
            if (target.key == "ausgabe") return this.#checkOutput(term);
            if (target.key == "eingabe") return this.#checkInput(term, expected);
        }

        if (target.parameters.length != term.args.length) {
            term.args.forEach(arg => this.#checkTerm(arg));
            const range = term.args.length > target.parameters.length
                ? Range.plusRange(term.args[target.parameters.length].range, term.args[term.args.length - 1].range) : term.argumentsRange;
            this.#error(ECM.wrongNumberOfArguments(target.getDeclaration(), target.parameters.length, term.args.length), range);
            return target.returnType;
        }

        term.args.forEach((arg, i) => {
            const parameter = target.parameters[i];
            if (parameter instanceof EosVariable && parameter.kind == "varParameter") {
                this.#checkVarArgument(arg, parameter);
            } else {
                this.#checkAndConvert(arg, parameter.type);
            }
        });
        return target.returnType;
    }

    #findTarget(term: ASTCall): EosMethod | EosLibraryMethod | undefined {
        const { name, range } = term.method;
        const key = libraryKey(name);

        if (term.object) {
            const type = this.#checkTerm(term.object);
            this.module.memberAccesses.push({ range, objectType: type });
            if (type.kind == "error") return undefined;
            if (!(type instanceof EosClassType)) {
                this.#error(ECM.noMembers(this.#typeName(type)), range);
                return undefined;
            }
            const method = type.findMethod(key);
            if (method) {
                if (this.#belongsToConstant(term.object)) this.#error(ECM.constantNotAssignable(this.#textOf(term.object)), term.object.range);
                return method;
            }

            if (this.#reportOldTurtleMethod(type, name, range)) return undefined;
            const attribute = type.findAttribute(key);
            if (attribute) {
                this.#error(ECM.isAttribute(attribute.identifier), range);
            } else {
                this.#unknownMember(type, name, range);
            }
            return undefined;
        }

        for (const { term: object, type } of this.#withObjects) {
            const method = type.findMethod(key);
            if (!method) continue;
            term.withObject = object;
            return method;
        }

        const method = this.#findMethod(name);
        if (method) return method;

        if (this.#withObjects.some(o => this.#reportOldTurtleMethod(o.type, name, range))) return undefined;
        if (this.#findVariable(name)) {
            this.#error(ECM.isVariable(name), range);
        } else {
            const candidates = [...[...this.#globals.methods.values()], ...getAllFunctions(), ...this.#withObjects.flatMap(o => o.type.getAllMethods())];
            this.#error(ECM.unknownMethod(name, findSimilarName(name, candidates.map(c => c.identifier))), range);
        }
        return undefined;
    }

    /** Old versions of EOS had methods links and rechts (class Turtle). */
    #reportOldTurtleMethod(type: EosClassType, name: string, range: IRange): boolean {
        const key = nameKey(name);
        if (type.identifier != "Turtle" || key != "links" && key != "rechts") return false;
        this.#error(ECM.turtleTurn(name, key + "drehen"), range);
        return true;
    }

    /** Argument for a var parameter: a variable or an attribute */
    #checkVarArgument(arg: ASTTerm, parameter: EosVariable) {
        const type = this.#checkTerm(arg);
        if (type.kind == "error" || parameter.type.kind == "error") return;

        const isVariable = (arg.kind == "identifier" || arg.kind == "member") && !this.#belongsToConstant(arg);
        if (!isVariable) {
            this.#error(ECM.variableExpected(parameter.identifier), arg.range);
        } else if (type !== parameter.type && !(type instanceof EosClassType && type.isSubclassOf(parameter.type))) {
            this.#error(ECM.typeMismatch(this.#typeName(type), this.#typeName(parameter.type)), arg.range);
        } else if (arg.kind == "identifier" && arg.symbol instanceof EosVariable && !this.#isConsole
            && type.kind != "object" && arg.symbol.kind != "global") {
            arg.symbol.isBoxed = true;
        }
    }

    /** ausgabe() or ausgabe(value) */
    #checkOutput(term: ASTCall): EosType {
        if (term.args.length > 1) {
            this.#error(ECM.wrongNumberOfArguments("ausgabe", 1, term.args.length), term.args[1].range);
        }
        term.args.forEach(arg => {
            const type = this.#checkTerm(arg);
            if (type.kind == "void") this.#convert(arg, type, EosTypes.String);
        });
        return EosTypes.void;
    }

    /** eingabe() or eingabe(question) */
    #checkInput(term: ASTCall, expected: EosType | undefined): EosType {
        if (term.args.length > 1) {
            this.#error(ECM.wrongNumberOfArguments("eingabe", 1, term.args.length), term.args[1].range);
        }
        term.args.forEach(arg => this.#checkAndConvert(arg, EosTypes.String));
        const isPossible = expected && (expected.kind != "object" || expected === EosClasses.Farbe) && expected.kind != "void";
        return isPossible ? expected : EosTypes.String;
    }
}
