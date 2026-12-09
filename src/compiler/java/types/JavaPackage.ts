import type { IRange } from "monaco-editor";
import { JavaType } from "./JavaType";
import type { JavaBaseModule } from "../module/JavaBaseModule";

export class JavaPackage extends JavaType {

    readonly kind = "package";

    childrenList: JavaType[] = [];
    childrenMap: Map<string, JavaType> = new Map();

    constructor(identifier: string, identifierRange: IRange, module: JavaBaseModule, public basePackage: JavaPackage | undefined) {
        super(identifier, identifierRange, module);
        if (basePackage) {
            basePackage.childrenList.push(this);
            basePackage.childrenMap.set(identifier, this);
        }
    }

    getDefaultValue() {
    }

    toString(): string {
        let name = "";
        if (this.basePackage) {
            name = this.basePackage.toString() + ".";
        }
        return name + this.identifier;
    }

    getCompletionItemDetail(): string {
        return "package " + this.toString();
    }

    getDeclaration(): string {
        return "package " + this.toString() + ";";
    }

    getChildTypeByIdentifier(identifier: string): JavaType | undefined {
        return this.childrenMap.get(identifier);
    }

    getPath(): string[] {
        if(this.basePackage){
            return [...this.basePackage.getPath(), this.identifier];
        } else return [this.identifier];
    }

}