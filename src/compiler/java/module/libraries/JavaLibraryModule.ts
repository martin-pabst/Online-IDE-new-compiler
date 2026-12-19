import { Klass } from "../../../common/interpreter/StepFunction.ts";
import { CompilerFile } from "../../../common/module/CompilerFile";
import type { SystemModule } from "../../runtime/system/SystemModule.ts";
import { JavaType } from "../../types/JavaType";
import { JavaBaseModule } from "../JavaBaseModule";
import { LibraryDeclarations } from "./DeclareType.ts";

export type LibraryKlassType = {

    __javaDeclarations: LibraryDeclarations;

}

export type JavaTypeMap = { [identifier: string]: JavaType };

export abstract class JavaLibraryModule extends JavaBaseModule {
    
    
    classesInterfacesEnums: (Klass & LibraryKlassType)[] = [];

    /**
     * Packages of classes whose declaration has no field package (see setPackage)
     */
    #packages: Map<Klass, string> = new Map();

    constructor() {
        super(new CompilerFile("Library file"), true);
        this.setDirty(false);
    }

    /**
     * Packages whose types are in the global namespace if this module is active, i.e. usable by their simple names
     * without import statement.
     */
    getStandardImports(): string[][] {
        return [];
    }

    /**
     * Puts the given classes into the given package (dot-separated, e.g. "java.util"). Field package of a class
     * declaration takes precedence.
     */
    protected setPackage(packageName: string, ...klasses: Klass[]) {
        for (let klass of klasses) this.#packages.set(klass, packageName);
    }

    getPackage(klass: Klass): string | undefined {
        return this.#packages.get(klass);
    }

    /**
     * Names of all packages of this module (dot-separated)
     */
    getPackageNames(): string[] {
        let names = new Set<string>(this.#packages.values());
        for (let klass of this.classesInterfacesEnums) {
            let declaration = klass.__javaDeclarations?.find(d => d.type == "declaration");
            if (declaration?.type == "declaration" && declaration.package) names.add(declaration.package);
        }
        return Array.from(names);
    }

    /**
     * Standard imports of all packages of this module
     */
    protected importAllPackages(): string[][] {
        return this.getPackageNames().map(p => [...p.split("."), "*"]);
    }

    prepareSystemModule(systemModule: SystemModule) {
    }

    getName(klass: Klass & LibraryKlassType): string {
        let declaration = klass.__javaDeclarations.find(jd => jd.type == 'declaration');
        if(!declaration) return '';
        let signature = declaration.signature;
        let match = signature.match(/^(class|enum|interface)\s([\wöäüßÖÄÜ]*)[<\s].*$/);
        if(match && match[2]){
            return match[2];
        }

        return '';
    }

    clearAllBreakpoints(): void {
        // Nothing to do   
    }
}