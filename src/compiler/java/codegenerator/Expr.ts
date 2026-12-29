import * as Common from "../../common/codegenerator/Expr";
import type { JavaType } from "../types/JavaType";

/** Compiled terms with java types, see common/codegenerator/Expr.ts */
export type Expr = Common.Expr<JavaType>;
export type Place = Common.Place<JavaType>;
export type { Build, ConstantValue } from "../../common/codegenerator/Expr";

export { isConstant, isPure, isVariableReadOrStable, resetRegisterCounter, statement, template, toStatement } from "../../common/codegenerator/Expr";

export const term = Common.term<JavaType>;
export const combine = Common.combine<JavaType>;
export const compoundAssignment = Common.compoundAssignment<JavaType>;
export const apply = Common.apply<JavaType>;
export const joined = Common.joined<JavaType>;
export const map = Common.map<JavaType>;
export const frame = Common.frame<JavaType>;
export const parenthesize = Common.parenthesize<JavaType>;
export const toStack = Common.toStack<JavaType>;
export const javaCall = Common.javaCall<JavaType>;
