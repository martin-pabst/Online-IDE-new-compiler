import { CompilerFile } from "../../common/module/CompilerFile";
import { JavaTypeStore } from "./JavaTypeStore";
import { JavaCompiledModule as JavaCompiledModule } from "./JavaCompiledModule";
import { CompilerWorkspace } from "../../common/module/CompilerWorkspace";
import { ModuleManager } from "../../common/module/ModuleManager";
import { TypeNameResolver } from "./TypeNameResolver";
import type { CompilerUserLibrary } from "../../common/module/CompilerUserLibrary";


/**
 * A JavaModuleManager includes all Modules of a Java Workspace together with all library
 * Modules and thus represents a "Java Program".
 */
export class JavaModuleManager extends ModuleManager {

    #modules: JavaCompiledModule[] = [];
    typestore: JavaTypeStore;

    overriddenOrImplementedMethodPaths: Record<string, boolean> = {};

    typeNameResolver: TypeNameResolver;

    /** user library of each library file (see setUserLibraries) */
    #userLibraryOfFile: Map<CompilerFile, CompilerUserLibrary> = new Map();

    constructor(public workspace?: CompilerWorkspace){
        super();
        this.typestore = new JavaTypeStore();
        this.typeNameResolver = new TypeNameResolver(this);
    }

    /**
     * Files of these user library versions are compiled as hidden modules together with the workspace's files.
     * Returns the library files, which have to be part of the files given to setupModulesBeforeCompiliation.
     */
    setUserLibraries(libraries: CompilerUserLibrary[]): CompilerFile[] {
        this.#userLibraryOfFile = new Map();
        let files: CompilerFile[] = [];
        for (let library of libraries) {
            for (let file of library.files) {
                this.#userLibraryOfFile.set(file, library);
                files.push(file);
            }
        }
        return files;
    }

    getUserLibraryOfFile(file: CompilerFile): CompilerUserLibrary | undefined {
        return this.#userLibraryOfFile.get(file);
    }

    /**
     * Modules of the workspace (without the hidden modules of user libraries)
     */
    getWorkspaceModules(): JavaCompiledModule[] {
        return this.#modules.filter(m => !m.userLibrary);
    }

    getModules(): JavaCompiledModule[] {
        return this.#modules;
    }

    // copy(excludeTypesOfModule?: JavaCompiledModule): JavaModuleManager {
    //     let mm = new JavaModuleManager(this.workspace);
    //     mm.#modules = this.#modules.slice();
    //     mm.typestore = this.typestore.copy(excludeTypesOfModule);

    //     return mm;
    // }

    addModule(module: JavaCompiledModule){
        this.#modules.push(module);
    }

    getModuleFromFile(file: CompilerFile){
        return this.#modules.find(m => m.file == file);
    }

    setupModulesBeforeCompiliation(files: CompilerFile[]){
        this.removeUnusedModulesAndMarkDependentModulesDirty(files);
        this.createNewModules(files);
    }

    emptyTypeStore() {
        this.typestore.empty();
    }

    setDependsOnModuleWithErrorsFlag(){
        this.#modules.forEach(m => m.dependsOnModuleWithErrorsFlag = m.hasErrors());

        let done: boolean = false;
        while(!done){
            done = true;
            for(let module of this.#modules){
                if(module.dependsOnModuleWithErrorsFlag) continue;
                // does module depend on dirty other module?
                if(module.dependsOnModuleWithErrors()){
                    module.dependsOnModuleWithErrorsFlag = true;
                    done = false;
                    break;
                }
            }
        }

    }

    iterativelySetDirtyFlags(){

        for(let module of this.#modules){
            if(module.hasErrors()) module.setDirty(true);
        }

        let done: boolean = false;
        while(!done){
            done = true;
            for(let module of this.#modules){
                if(module.isDirty()) continue;
                // does module depend on dirty other module?
                if(module.dependsOnOtherDirtyModule()){
                    module.setDirty(true);
                    done = false;
                    break;
                }
            }
        }

        for(let module of this.#modules){
            if(module.isDirty()){
                module.resetBeforeCompilation();
            }
        }

    }

    createNewModules(files: CompilerFile[]){
        for(let file of files){
            if(!this.getModuleFromFile(file)){
                let newModule = new JavaCompiledModule(file, this);
                newModule.userLibrary = this.#userLibraryOfFile.get(file);
                this.addModule(newModule);
            }
        }
    }

    removeUnusedModulesAndMarkDependentModulesDirty(files: CompilerFile[]){
        let unusedModules = this.#modules.filter(m => files.indexOf(m.file) < 0);
        this.#modules = this.#modules.filter(m => files.indexOf(m.file) >= 0);

        for(let unusedModule of unusedModules){
            for(let usedModule of this.#modules){
                if(usedModule.dependsOnModule(unusedModule)){
                    usedModule.setDirty(true);
                }
            }
        }
    }

    getNewOrDirtyModules(log: boolean = false): JavaCompiledModule[] {
//        if(log) console.log("Module-versions: " + this.#modules.map(m => m.file.name + ": " + m.getLastCompiledMonacoVersion()).join(", "));

        return this.#modules.filter(
            m => m.isDirty()
        );
    }

    getUnChangedModules(): JavaCompiledModule[] {
        return this.#modules.filter(m => !m.isDirty());
    }

    findModuleByFile(file: CompilerFile){
        return this.#modules.find(m => m.file == file);
    }

    correctUsagePositionsOfAbstractAndInterfaceMethods(){
        for(let m of this.#modules){
            m.getUsagePositionsForSymbol
        }
    }

}