import type { BaseSymbol } from "../../common/BaseSymbolTable.ts";
import type { UsagePosition } from "../../common/UsagePosition.ts";
import type { JavaCompiledModule } from "../module/JavaCompiledModule.ts";
import { JavaClass } from "../types/JavaClass.ts";
import { JavaField } from "../types/JavaField.ts";
import { JavaMethod } from "../types/JavaMethod.ts";
import { JavaParameter } from "../types/JavaParameter.ts";
import type { NonPrimitiveType } from "../types/NonPrimitiveType.ts";

/**
 * A record component (record Point(int x, int y)) is several symbols: its field, its accessor x() (implicit or
 * explicit; for parameterized records also copies of it) and the parameter of the canonical constructor (implicit,
 * compact or explicit). Rename and "find references" treat them as one symbol.
 */
export class RecordComponentSymbols {

    /**
     * Usage positions of all symbols of the record component which symbol belongs to, or undefined if symbol isn't
     * part of a record component
     */
    static usagePositions(symbol: BaseSymbol, modules: JavaCompiledModule[]): UsagePosition[] | undefined {
        let matches = RecordComponentSymbols.matcher(symbol, modules);
        if (!matches) return undefined;
        // the component's position is registered for several of its symbols
        let seen: Set<string> = new Set();
        return modules.flatMap(module => module.compiledSymbolsUsageTracker.getAllUsagePositions().filter(up => {
            if (!matches!(up.symbol)) return false;
            let key = up.file.name + ":" + up.range.startLineNumber + ":" + up.range.startColumn;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        }));
    }

    /**
     * Predicate which tells whether a symbol belongs to the same record component as symbol
     */
    static matcher(symbol: BaseSymbol, modules: JavaCompiledModule[]): ((s: BaseSymbol) => boolean) | undefined {
        let field = RecordComponentSymbols.componentField(symbol, modules);
        if (!field) return undefined;
        let record = <JavaClass>field.classEnum;
        let index = record.getRecordComponents().indexOf(field);
        let accessor = field.recordAccessor?.declaration;
        let parameter = record.methods.find(m => m.isCanonicalConstructor)?.parameters[index];

        return (s: BaseSymbol) => s === field || s === parameter
            || s instanceof JavaField && s.isRecordComponent && s.classEnum === record && s.identifier == field.identifier
            || !!accessor && s instanceof JavaMethod && s.declaration === accessor;
    }

    /**
     * Field (of the record's declaration) of the record component which symbol belongs to
     */
    private static componentField(symbol: BaseSymbol, modules: JavaCompiledModule[]): JavaField | undefined {
        if (symbol instanceof JavaField) {
            if (!symbol.isRecordComponent || !(symbol.classEnum instanceof JavaClass)) return undefined;
            return symbol.classEnum.getRecordComponents().find(f => f.identifier == symbol.identifier);
        }

        if (symbol instanceof JavaMethod) {
            let method = symbol.declaration;
            if (method.recordComponent) return method.recordComponent;
            let record = method.classEnumInterface;
            if (method.isConstructor || method.parameters.length > 0 || !(record instanceof JavaClass) || !record.isRecord()) return undefined;
            return record.getRecordComponents().find(f => f.recordAccessor?.declaration === method);
        }

        if (symbol instanceof JavaParameter) {
            for (let record of RecordComponentSymbols.records(modules)) {
                let index = record.methods.find(m => m.isCanonicalConstructor)?.parameters.indexOf(symbol) ?? -1;
                if (index >= 0) return record.getRecordComponents()[index];
            }
        }

        return undefined;
    }

    /** records declared in the modules (also nested ones) */
    private static records(modules: JavaCompiledModule[]): JavaClass[] {
        let records: JavaClass[] = [];
        let visit = (type: NonPrimitiveType) => {
            if (type instanceof JavaClass && type.isRecord()) records.push(type);
            type.innerTypes.forEach(visit);
        }
        modules.forEach(module => module.types.forEach(type => { if (type.kind != "primitive") visit(<NonPrimitiveType>type); }));
        return records;
    }

}
