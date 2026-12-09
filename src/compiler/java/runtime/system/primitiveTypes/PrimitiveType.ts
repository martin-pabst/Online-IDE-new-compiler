import { CompilerFile } from "../../../../common/module/CompilerFile";
import { EmptyRange, IRange } from "../../../../common/range/Range";
import { JCM } from "../../../language/JavaCompilerMessages";
import { JavaBaseModule } from "../../../module/JavaBaseModule";
import { JavaType } from "../../../types/JavaType";

export abstract class PrimitiveType extends JavaType {

    readonly kind = "primitive";

    /**
     * Numeric types in the order of widening primitive conversions (JLS 5.1.2):
     * byte < short < char < int < long < float < double. char is no exception to the order of binary numeric
     * promotion (char + char is int), but it can't be widened from or to byte and short
     * (see BinopCastCodeGenerator.isWidening). undefined for boolean, string and void.
     */
    readonly numericRank: number | undefined;

    static readonly numericRanks: { [identifier: string]: number } = { byte: 1, short: 2, char: 3, int: 4, long: 5, float: 6, double: 7 };
    static readonly intRank = 4;
    static readonly longRank = 5;

    defaultValueAsString: string = "0";
    defaultValue: any = 0;


    public identifierRange: IRange = { startLineNumber: 0, startColumn: 0, endLineNumber: 0, endColumn: 0 };

    constructor(identifier: string, module: JavaBaseModule) {
        super(identifier, EmptyRange.instance, module)
        this.isPrimitive = true;
        this.numericRank = PrimitiveType.numericRanks[identifier];
    }

    isNumeric(): boolean {
        return this.numericRank !== undefined;
    }

    /** byte, short, char, int, long */
    isIntegral(): boolean {
        return this.numericRank !== undefined && this.numericRank <= PrimitiveType.longRank;
    }

    abstract isUsableAsIndex(): boolean;

    getCompletionItemDetail(): string {
        return JCM.primitiveType();
    }


    getFile(): CompilerFile {
        return this.module.file;
    }

    abstract getDefaultValue(): any;

   toString(): string {
        return this.identifier;
    }

    getDeclaration(): string {
        return this.identifier;
    }

}