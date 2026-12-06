import { CompilerFile } from "../../common/module/CompilerFile";
import { EmptyRange, IRange } from "../../common/range/Range";
import { TokenType, TokenTypeReadable } from "../TokenType.ts";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { JavaField } from "./JavaField";
import { TypeVariable } from "./TypeVariable";
import { JavaClass } from "./JavaClass";
import { JavaTypeWithInstanceInitializer } from "./JavaTypeWithInstanceInitializer.ts";
import { JavaInterface } from "./JavaInterface";
import { JavaType } from "./JavaType";
import { JavaMethod } from "./JavaMethod";
import { NonPrimitiveType } from "./NonPrimitiveType";
import { Visibility } from "./Visibility.ts";
import { Klass } from "../../common/interpreter/StepFunction.ts";
import { TypeFactory } from "./generics/TypeFactory.ts";
import { PrimitiveType } from "../runtime/system/primitiveTypes/PrimitiveType.ts";
import { JavaParameter } from "./JavaParameter.ts";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { ClassClass } from "../runtime/system/ClassClass.ts";


export class JavaEnum extends JavaTypeWithInstanceInitializer {

    readonly kind = "enum";

    fields: JavaField[] = [];
    methods: JavaMethod[] = [];

    /**
     * needed for user defined Sprites in SpriteLibraryEnum, see document user-defined-spritesheets.md
     */
    id: number;

    private implements: JavaInterface[] = [];



    constructor(identifier: string, identifierRange: IRange, path: string, module: JavaBaseModule, public baseEnumClass: JavaClass) {
        super(identifier, identifierRange, path, module);
        this.id = Math.trunc(Math.random() * Number.MAX_SAFE_INTEGER);
    }

    getCompletionItemDetail(): string {
        return JCM.enum();
    }

    getField(identifier: string, uptoVisibility: Visibility, forceStatic: boolean = false): JavaField | undefined {
        let field = this.getFields().find(f => f.identifier == identifier && f.visibility <= uptoVisibility && (f._isStatic || !forceStatic));
        if (field) return field;
        if (uptoVisibility == TokenType.keywordPrivate) uptoVisibility = TokenType.keywordProtected;

        return this.baseEnumClass.getField(identifier, uptoVisibility, forceStatic);

    }

    removeField(identifier: string){
        let index = this.fields.findIndex(field => field.identifier == identifier);
        if(index >= 0) this.fields.splice(index, 1);
    }

    initRuntimeClass(baseClass: Klass) {
        let that = this;
        this.runtimeClass = class extends baseClass {
            static type = that;
            constructor(name: string, ordinal: number){
                super(name, ordinal);
            }
         };
    }

    getExtends(): JavaClass {
        return this.baseEnumClass;
    }

    getFile(): CompilerFile {
        return this.module.file;
    }

    getImplements(): JavaInterface[] {
        return this.implements;
    }

    public getFields(): JavaField[] {

        return this.fields;

    }

    public getOwnMethods(): JavaMethod[] {
        return this.methods;
    }

    getAllMethods(): JavaMethod[] {
        return this.getOwnMethods().concat(this.baseEnumClass.getAllMethods());
    }


    toString(): string {
        return this.identifier;
    }

    getDeclaration(): string {
        let decl: string = TokenTypeReadable[this.visibility] + " ";
        if (this.isStatic) decl += "static ";
        decl += "enum " + this.identifier;
        return decl;
    }

    addValuesMethod(klass: Klass, stringType: PrimitiveType) {

        klass["_values"] = (klass["_mn$values$" + this.identifier + "_I$"] = () => {
            return klass.values;
        })

        let valuesMethod = new JavaMethod("values", EmptyRange.instance, this.module, TokenType.keywordPublic);
        valuesMethod.returnParameterType = TypeFactory.arrayOf(this, 1);
        valuesMethod.isStatic = true;
        valuesMethod.hasImplementationWithNativeCallingConvention = true;

        this.methods.push(valuesMethod);

        klass["_valueOf"] = (klass["_mn$valueOf$" + this.identifier + "$string"] = (name: string) => {
            let value = klass["$f_" + name];
            if (!value) return null;
            return value;
        })

        let valueOfMethod = new JavaMethod("valueOf", EmptyRange.instance, this.module, TokenType.keywordPublic);
        valueOfMethod.returnParameterType = this;
        valueOfMethod.parameters.push(new JavaParameter("name", EmptyRange.instance, this.module, stringType, true, false, false));
        valueOfMethod.isStatic = true;
        valueOfMethod.hasImplementationWithNativeCallingConvention = true;

        this.methods.push(valueOfMethod);
    }


}

