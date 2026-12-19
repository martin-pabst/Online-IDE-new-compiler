import { KlassObjectRegistry } from "../../common/interpreter/StepFunction";
import type { IRange } from "../../common/range/Range";
import type { ASTImportStatementNode, ASTNodeWithIdentifier } from "../parser/AST";
import { JavaClass } from "../types/JavaClass";
import { JavaPackage } from "../types/JavaPackage";
import { JavaType } from "../types/JavaType";
import { NonPrimitiveType } from "../types/NonPrimitiveType";
import type { JavaBaseModule } from "./JavaBaseModule";
import { JavaCompiledModule } from "./JavaCompiledModule";


export class JavaTypeStore {

    /**
     * Type java.lang.A.B is stored in typeMap.get("java").children.get("lang").children.get("A").children.get("B").type
     * Type java.lang.A is stored in typeMap.get("java").children.get("lang").children.get("A").type
     */

    private typeMap: Map<string, JavaType> = new Map();
    private mainClasses: JavaClass[] = [];

    /**
     * Top level types by simple name (the first type added wins), see getTypeBySimpleName
     */
    private simpleNameIndex: Map<string, JavaType> = new Map();

    /**
     * @param simpleNameFallback if true, getType("X") also finds types in packages by their simple name X (e.g.
     * getType("ArrayList") finds java.util.ArrayList). The type store of the system library uses this: TypeScript
     * code and the declarations of library classes refer to system types by their simple names.
     */
    constructor(private simpleNameFallback: boolean = false) {

    }

    // copy(excludeTypesOfModule?: JavaCompiledModule): JavaTypeStore {
    //     let jts = new JavaTypeStore();
    //     if (excludeTypesOfModule) {
    //         this.typeMap.forEach((value, key) => { if (value.module !== excludeTypesOfModule) jts.typeMap.set(key, value) });
    //     } else {
    //         this.typeMap.forEach((value, key) => { jts.typeMap.set(key, value) });
    //     }
    //     return jts;
    // }

    empty() {
        this.typeMap = new Map();
        this.mainClasses = [];
        this.simpleNameIndex = new Map();
    }

    /**
     * @param pathParts path under which the type is stored, default: its runtime key
     */
    addType(type: JavaType, pathParts?: string[]) {
        if (type instanceof NonPrimitiveType) {
            let typeMap = this.typeMap;
            let currentPackage: JavaPackage | undefined = undefined;

            pathParts ??= type.pathAndIdentifierAsArray;
            for (let i = 0; i < pathParts.length; i++) {
                let part = pathParts[i];

                if (i < pathParts.length - 1) {
                    let package1 = typeMap.get(part);
                    if (!package1) {
                        package1 = new JavaPackage(part, type.identifierRange, type.module, currentPackage);
                        typeMap.set(part, package1);
                    } else if (!(package1 instanceof JavaPackage)) {
                        continue;  // inner class!
                    }
                    currentPackage = package1 as JavaPackage;
                    typeMap = currentPackage.childrenMap;
                } else {
                    if(currentPackage) currentPackage.childrenList.push(type);
                    typeMap.set(part, type);
                }

            }
            if (type.isMainClass) this.mainClasses.push(<JavaClass>type);
            if (!type.outerType && !this.simpleNameIndex.has(type.identifier)) this.simpleNameIndex.set(type.identifier, type);
        } else {
            this.typeMap.set(type.identifier, type);
        }
    }

    /**
     * Top level type with the given simple name, regardless of its package. If there are several, the first one
     * added.
     */
    getTypeBySimpleName(identifier: string): JavaType | undefined {
        let type = this.typeMap.get(identifier);
        if (type && !(type instanceof JavaPackage)) return type;
        return this.simpleNameIndex.get(identifier);
    }

    getMainClasses(): JavaClass[] {
        return this.mainClasses;
    }

    /**
     * Type (no package) at the top level of the store, i.e. without package
     */
    getTopLevelType(identifier: string): JavaType | undefined {
        let type = this.typeMap.get(identifier);
        return type instanceof JavaPackage ? undefined : type;
    }

    getTopLevelPackages(): JavaPackage[] {
        let packages: JavaPackage[] = [];
        this.typeMap.forEach(value => { if (value instanceof JavaPackage) packages.push(value) });
        return packages;
    }

    /**
     * Type below the given top level package (e.g. "#lib12") with the given identifier, directly or in the
     * simple name index
     */
    getTypeBelowPackage(packageName: string, identifier: string): JavaType | undefined {
        let start = this.typeMap.get(packageName);
        if (!(start instanceof JavaPackage)) return undefined;
        let type = start.childrenMap.get(identifier);
        return type instanceof JavaPackage ? undefined : type;
    }

    getType(pathWithIdentifier: string | string[]): JavaType | undefined {
        if (!Array.isArray(pathWithIdentifier)) {
            pathWithIdentifier = pathWithIdentifier.split(".");
        }

        if (pathWithIdentifier.length == 0) return undefined;

        let type: JavaType | undefined = this.typeMap.get(pathWithIdentifier[0]);
        if (this.simpleNameFallback && (!type || (type instanceof JavaPackage && pathWithIdentifier.length == 1))) {
            // e.g. "ArrayList" or "Thread.State"
            type = this.simpleNameIndex.get(pathWithIdentifier[0]) ?? type;
        }
        if (!type) return undefined;

        for (let i = 1; i < pathWithIdentifier.length; i++) {
            let part = pathWithIdentifier[i];
            type = type.getChildTypeByIdentifier(part);
            if (!type) return undefined;
        }
        return type;

    }

    /**
     * @param startPackage if given, the path is searched below this top level package (used for the types of user
     * libraries, which are stored below the prefix of their runtime keys)
     */
    getFirstTypeWhichisNoPackage(pathWithIdentifier: ASTNodeWithIdentifier[], module: JavaBaseModule, startPackage?: string): { type: JavaType, nextIndex: number } | undefined {
        let typeMap = this.typeMap;
        if (startPackage) {
            let start = typeMap.get(startPackage);
            if (!(start instanceof JavaPackage)) return undefined;
            typeMap = start.childrenMap;
        }
        for (let i = 0; i < pathWithIdentifier.length; i++) {
            let part = pathWithIdentifier[i];
            let packageOrType = typeMap.get(part.identifier);
            if (!packageOrType) return undefined;
            if (packageOrType instanceof JavaPackage) {
                typeMap = packageOrType.childrenMap;
                if (part.identifierRange) module.registerTypeUsage(packageOrType, part.identifierRange);
            } else {
                return { type: packageOrType, nextIndex: i + 1 };
            }
        }
        return undefined;
    }

    getTypesMatchingImportPath(importedPath: string[], module: JavaCompiledModule = undefined, pathRanges: IRange[] = undefined, startPackage?: string): JavaType[] {
        let typeMap = this.typeMap;
        if (startPackage) {
            let start = typeMap.get(startPackage);
            if (!(start instanceof JavaPackage)) return [];
            typeMap = start.childrenMap;
        }
        let packageOrType: JavaType | undefined = undefined;
        for (let i = 0; i < importedPath.length - 1; i++) {
            let part = importedPath[i];
            packageOrType = typeMap.get(part);
            if (!packageOrType) return [];
            if(pathRanges) module.registerTypeUsage(packageOrType, pathRanges[i]);
            if (packageOrType instanceof JavaPackage) {
                typeMap = packageOrType.childrenMap;
            } else {
                return [];
            }
        }

        let lastPart = importedPath[importedPath.length - 1];
        if (lastPart == "*") {
            return packageOrType instanceof JavaPackage ? packageOrType.childrenList.filter(c => !(c instanceof JavaPackage)) : [];
        }

        let type = typeMap.get(lastPart);
        if (!type) return [];

        if(pathRanges) module.registerTypeUsage(type, pathRanges[pathRanges.length - 1]);

        return [type];
    }

    populateClassObjectRegistry(klassObjectRegistry: KlassObjectRegistry) {
        this.typeMap.forEach((value, key) => {
            this.populateClassObjectRegistryRecursive(value, klassObjectRegistry);
        });
    }

    private populateClassObjectRegistryRecursive(type: JavaType, klassObjectRegistry: KlassObjectRegistry) {
        if (type instanceof JavaPackage) {
            type.childrenList.forEach(childType => {
                this.populateClassObjectRegistryRecursive(childType, klassObjectRegistry);
            });
        } else if (type instanceof NonPrimitiveType && type.runtimeClass) {
            klassObjectRegistry[type.pathAndIdentifierAsDotSeparatedString] = type.runtimeClass;
            type.innerTypes.forEach(innerType => {
                this.populateClassObjectRegistryRecursive(innerType, klassObjectRegistry);
            });
        }
    }


    initFastExtendsImplementsLookup() {
        this.typeMap.forEach((value, key) => {
            this.initFastExtendsImplementsLookupRecursive(value);
        });
    }

    private initFastExtendsImplementsLookupRecursive(type: JavaType) {
        if (type instanceof NonPrimitiveType) {
            type.registerExtendsImplementsOnAncestors();
            type.innerTypes.forEach(innerType => this.initFastExtendsImplementsLookupRecursive(innerType));
        } else if (type instanceof JavaPackage) {
            type.childrenList.forEach(childType => {
                this.initFastExtendsImplementsLookupRecursive(childType);
            });
        }
    }

    getClasses(): JavaClass[] {
        let classes: JavaClass[] = [];

        this.typeMap.forEach((value, key) => {
            this.getClassesRecursive(value, classes);
        });

        return classes;
    }

    private getClassesRecursive(type: JavaType, classes: JavaClass[]) {
        if (type instanceof JavaClass) {
            classes.push(type);
        }
        if (type instanceof JavaPackage) {
            type.childrenList.forEach(childType => {
                this.getClassesRecursive(childType, classes);
            });
        }
    }

    getNonPrimitiveTypes(): NonPrimitiveType[] {
        let npts: NonPrimitiveType[] = [];

        this.typeMap.forEach((value, key) => {

            this.getNonPrimitiveTypesRecursive(value, npts);
        });

        return npts;
    }


    private getNonPrimitiveTypesRecursive(type: JavaType, npts: NonPrimitiveType[]) {
        if (type instanceof JavaPackage) {
            type.childrenList.forEach(childType => {
                this.getNonPrimitiveTypesRecursive(childType, npts);
            });
        } else if (type instanceof NonPrimitiveType) {
            npts.push(type);
        }
    }

    getAllTypes(): JavaType[] {
        let types: JavaType[] = [];
        this.typeMap.forEach((value, key) => {
            this.getAllTypesRecursive(value, types);
        }
        );
        return types;
    }

    private getAllTypesRecursive(type: JavaType, types: JavaType[]) {
        types.push(type);
        if (type instanceof NonPrimitiveType) {
            type.innerTypes.forEach(innerType => {
                this.getAllTypesRecursive(innerType, types);
            });
        } else if (type instanceof JavaPackage) {
            type.childrenList.forEach(childType => {
                this.getAllTypesRecursive(childType, types);
            });
        } 
    }




}