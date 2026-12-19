import { Klass } from "../../../common/interpreter/StepFunction";
import { SystemModule } from "../../runtime/system/SystemModule";
import { TokenType } from "../../TokenType.ts";
import { TypeVariable } from "../../types/TypeVariable";
import { JavaType } from "../../types/JavaType";
import type { JavaCompiledModule } from "../JavaCompiledModule.ts";
import { JavaTypeStore } from "../JavaTypeStore";
import { JavaLibraryModule } from "./JavaLibraryModule";
import { LibraryDeclarationParser } from "./LibraryDeclarationParser";
import { InheritanceChecker } from "../../TypeResolver/InheritanceChecker.ts";
import { TypeFactory } from "../../types/generics/TypeFactory.ts";
import type { NonPrimitiveType } from "../../types/NonPrimitiveType.ts";


export class JavaLibraryModuleManager {

    libraryModules: JavaLibraryModule[] = [];
    javaTypes: JavaType[] = [];
    typestore: JavaTypeStore;
    systemModule: SystemModule;

    /**
     * Types of the packages which are imported by default (getStandardImports of the modules), by simple name: the
     * global namespace of system types. If two modules export the same simple name, the later module wins (e.g.
     * nrw.List hides java.util.List if library nrw is active).
     */
    globalTypes: Map<string, NonPrimitiveType> = new Map();

    constructor(...additionalModules: JavaLibraryModule[]){
        this.systemModule = new SystemModule();
        this.libraryModules.push(this.systemModule)
        if(additionalModules){
            this.libraryModules.push(...additionalModules);
        }

        for(let additionalModule of additionalModules){
            additionalModule.prepareSystemModule(this.systemModule);
        }

        this.typestore = new JavaTypeStore(true);
        this.compileClassesToTypes();
        TypeFactory.objectType ??= <NonPrimitiveType>this.typestore.getType("Object");

        let ldp: LibraryDeclarationParser = new LibraryDeclarationParser(this.systemModule);
        ldp.parseClassOrEnumOrInterfaceDeclarationWithoutGenerics(this.systemModule.primitiveStringClass, this.systemModule);
        ldp.parseClassOrInterfaceDeclarationGenericsAndExtendsImplements(this.systemModule.primitiveStringClass, this.typestore, this.systemModule);
        ldp.parseFieldsAndMethods(this.systemModule.primitiveStringClass, this.typestore, this.systemModule);

        this.typestore.initFastExtendsImplementsLookup();

        this.initGlobalTypes();
    }

    private initGlobalTypes() {
        for (let module of this.libraryModules) {
            for (let standardImport of module.getStandardImports()) {
                for (let type of this.typestore.getTypesMatchingImportPath(standardImport)) {
                    if (type.kind != "package" && type.kind != "primitive" && !(<NonPrimitiveType>type).outerType) {
                        this.globalTypes.set(type.identifier, <NonPrimitiveType>type);
                    }
                }
            }
        }
    }

    compileClassesToTypes(){
        let ldp: LibraryDeclarationParser = new LibraryDeclarationParser(this.systemModule);
        this.typestore.empty;
        this.javaTypes = [];

        ldp.currentTypeStore = this.typestore;

        for(let module of this.libraryModules){
            for (let klass of module.classesInterfacesEnums) {
                let npt = ldp.parseClassOrEnumOrInterfaceDeclarationWithoutGenerics(klass, module);
                if(npt.visibility != TokenType.keywordPrivate && !npt.outerType){
                    this.typestore.addType(npt);
                }
                this.javaTypes.push(npt);
            }

            // This is only for primitive types in System Module:
            for(let type of module.types){
                this.typestore.addType(type);
                this.javaTypes.push(type);
            }

        }

        let classToGenericTypeParameterMap: Map<Klass, Record<string, TypeVariable>> = new Map();

        for(let module of this.libraryModules){
            for(let klass of module.classesInterfacesEnums){
                let genericTypeParameterMap: Record<string, TypeVariable> = {};
                classToGenericTypeParameterMap.set(klass, genericTypeParameterMap);
                ldp.genericParameterMapStack.push(genericTypeParameterMap);
                ldp.parseClassOrInterfaceDeclarationGenericsAndExtendsImplements(klass, this.typestore, module);
                ldp.genericParameterMapStack.pop();
            }
        }

        for(let module of this.libraryModules){
            for(let klass of module.classesInterfacesEnums){
                ldp.genericParameterMapStack.push(classToGenericTypeParameterMap.get(klass)!);
                ldp.parseFieldsAndMethods(klass, this.typestore, module);
                ldp.genericParameterMapStack.pop();
            }
        }

        let inheritanceChecker = new InheritanceChecker();
        for(let javaClass of this.typestore.getClasses()){
            inheritanceChecker.checkIfInterfacesAreImplementedAndSupplementDefaultMethods(javaClass);
        }
    }

    getImports(module: JavaCompiledModule): string[][] {
        let standardImports: string[][] = [];
        for(let module of this.getLibraryModulesAndSystemModule()){
            standardImports.push(...module.getStandardImports());
        }
        standardImports.push(...module.imports);
        return standardImports;
    }

    getLibraryModulesAndSystemModule(): (JavaLibraryModule | SystemModule)[] {
        return this.libraryModules;
    }

}