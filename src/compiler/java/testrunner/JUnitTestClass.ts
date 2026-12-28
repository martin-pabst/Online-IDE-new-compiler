import type { IJavaClass, JavaClass } from "../types/JavaClass";
import type { JavaMethod } from "../types/JavaMethod";

export type LifecycleAnnotation = "BeforeAll" | "BeforeEach" | "AfterEach" | "AfterAll";

export const lifecycleAnnotations: LifecycleAnnotation[] = ["BeforeAll", "BeforeEach", "AfterEach", "AfterAll"];

/**
 * Can the test runner call the method? (The TestAnnotationValidator reports annotated methods which don't fit.)
 */
export function isCallableByTestRunner(method: JavaMethod): boolean {
    return !method.isConstructor && !method.isAbstract && method.returnParameterType?.identifier == "void" && method.parameters.length == 0;
}

/**
 * A class with test methods (or the main class of a file with test methods outside of classes) and the methods which
 * JUnit calls before and after them.
 */
export class JUnitTestClass {

    /** own methods annotated with @Test in the order of declaration */
    readonly tests: JavaMethod[];

    constructor(readonly klass: JavaClass) {
        this.tests = klass.getOwnMethods().filter(method => method.hasAnnotation("Test") && isCallableByTestRunner(method));
    }

    /**
     * Own and inherited methods with the given annotation in the order of execution: "before" methods of base classes
     * run before those of subclasses, "after" methods of base classes after those of subclasses. Methods of the same
     * class run in the order of declaration.
     */
    getLifecycleMethods(annotation: LifecycleAnnotation): JavaMethod[] {
        const baseClassesFirst: IJavaClass[] = [];
        for (let klass: IJavaClass | undefined = this.klass; klass; klass = klass.getExtends()) baseClassesFirst.unshift(klass);

        let methodsOfClasses: JavaMethod[][] = [];
        for (const klass of baseClassesFirst) {
            const ownMethods = klass.getOwnMethods();
            // an overridden method doesn't run any more, even if the method which overrides it has no annotation
            methodsOfClasses = methodsOfClasses.map(methods =>
                methods.filter(method => !ownMethods.some(own => JUnitTestClass.#overrides(own, method))));
            methodsOfClasses.push(ownMethods.filter(method => method.hasAnnotation(annotation) && isCallableByTestRunner(method)));
        }

        if (annotation == "AfterEach" || annotation == "AfterAll") methodsOfClasses.reverse();
        return methodsOfClasses.flat();
    }

    /**
     * Do the tests of this class have to share one program run? Otherwise each test gets a run of its own, i.e. fresh
     * static variables.
     */
    hasSharedRun(): boolean {
        return this.getLifecycleMethods("BeforeAll").length > 0 || this.getLifecycleMethods("AfterAll").length > 0;
    }

    /** (private methods have a runtime name which is unique per class) */
    static #overrides(method: JavaMethod, inheritedMethod: JavaMethod): boolean {
        return !method.isStatic && !inheritedMethod.isStatic && !method.isConstructor
            && method.getRuntimeName("java") == inheritedMethod.getRuntimeName("java");
    }

}
