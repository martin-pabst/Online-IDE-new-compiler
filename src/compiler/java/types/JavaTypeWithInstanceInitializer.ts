import { IRange } from "../../common/range/Range.ts";
import type { Program } from "../../common/interpreter/Program.ts";
import { JavaBaseModule } from "../module/JavaBaseModule.ts";
import { ClassClass } from "../runtime/system/ClassClass.ts";
import { NonPrimitiveType } from "./NonPrimitiveType.ts";

export abstract class JavaTypeWithInstanceInitializer extends NonPrimitiveType {

    /**
     * Initializers of the instance fields and instance initializer blocks, compiled into a program which the
     * constructors call (see MemberCodeGenerator.compileInstanceInitializer). Undefined if there is nothing to
     * initialize.
     */
    instanceInitializer?: Program;

    private classObject: ClassClass;


    constructor(identifier: string, identifierRange: IRange, path: string, module: JavaBaseModule) {

        super(identifier, identifierRange, path, module);
        this.initClassObject();
    }

    initClassObject() {
        this.classObject = new ClassClass(this);
    }

    getClassObject(): ClassClass {
        return this.classObject;
    }



}
