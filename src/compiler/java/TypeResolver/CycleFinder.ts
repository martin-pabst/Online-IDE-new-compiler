import { JCM } from "../language/JavaCompilerMessages";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { JavaModuleManager } from "../module/JavaModuleManager";
import { JavaClass } from "../types/JavaClass";
import { JavaInterface } from "../types/JavaInterface";
import { NonPrimitiveType } from "../types/NonPrimitiveType";
import { TypeRelations } from "../types/generics/TypeRelations";

type ClassOrInterface = JavaClass | JavaInterface;

export class CycleFinder {

    static findCycle(moduleManager: JavaModuleManager): boolean {
        for(let npt of CycleFinder.withInnerTypes(moduleManager.typestore.getNonPrimitiveTypes())){

            if(npt instanceof JavaClass){
                let cycle = CycleFinder.classHelper(npt, []);
                if(cycle){
                    CycleFinder.reportError(cycle, "extends");
                    return true;
                }
            }

            if(npt instanceof JavaInterface){
                let cycle = CycleFinder.interfaceHelper(npt, []);
                if(cycle){
                    CycleFinder.reportError(cycle, "implements");
                    return true;
                }
            }

        }
        return false;
    }

    /** the typestore only lists top level types */
    private static withInnerTypes(types: NonPrimitiveType[]): NonPrimitiveType[] {
        return types.flatMap(type => [type, ...CycleFinder.withInnerTypes(
            type.innerTypes.filter(innerType => innerType instanceof NonPrimitiveType))]);
    }

    /**
     * The helpers follow the generic declarations, not the parameterized types: with class A<T> extends B<List<T>> and
     * class B<T> extends A<T> each round would give a new type.
     */
    private static declarationOf<T extends ClassOrInterface>(type: NonPrimitiveType): T {
        return <T>TypeRelations.declarationOf(type);
    }

    private static reportError(cycle: ClassOrInterface[], extendsImplements: "extends" | "implements"){
        cycle.push(cycle[0]);

        let error = JCM.cycleInInheritenceHierarchy(cycle.map(type => type.identifier).join(" " + extendsImplements + " "));
        for(let type of cycle){
            let module = type.module;
            if(module instanceof JavaBaseModule){
                module.errors.push({
                    message: error.message,
                    id: error.id,
                    level: "error",
                    range: type.identifierRange
                })
            }
        }
    }

    private static classHelper(klass: JavaClass, alreadyVisited: ClassOrInterface[]): ClassOrInterface[] | undefined {

        // cycle? -> return it!
        if (alreadyVisited.includes(klass)) {
            return alreadyVisited.slice(alreadyVisited.indexOf(klass));
        }

        alreadyVisited.push(klass);

        let baseClass = klass.getExtends();
        if (baseClass) {
            let ret = this.classHelper(CycleFinder.declarationOf<JavaClass>(baseClass), alreadyVisited);
            if (ret) return ret; // cycle found!
        }

        alreadyVisited.pop();
    }

    private static interfaceHelper(intf: JavaInterface, alreadyVisited: ClassOrInterface[]): ClassOrInterface[] | undefined {

        // cycle? -> return it!
        if (alreadyVisited.includes(intf)) {
            return alreadyVisited.slice(alreadyVisited.indexOf(intf));
        }

        alreadyVisited.push(intf);

        for (let extendedIntf of intf.getExtends()) {
            let ret = this.interfaceHelper(CycleFinder.declarationOf<JavaInterface>(extendedIntf), alreadyVisited);
            if (ret) return ret; // cycle found!
        }

        alreadyVisited.pop();
    }



}