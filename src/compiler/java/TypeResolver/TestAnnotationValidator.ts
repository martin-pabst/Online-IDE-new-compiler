import type { ErrorLevel } from "../../common/Error";
import type { IRange } from "../../common/range/Range";
import type { ErrormessageWithId } from "../../../tools/language/LanguageManager.ts";
import { JCM } from "../language/JavaCompilerMessages.ts";
import type { JavaBaseModule } from "../module/JavaBaseModule";
import type { ASTClassDefinitionNode } from "../parser/AST";
import { isCallableByTestRunner, lifecycleAnnotations } from "../testrunner/JUnitTestClass";

type PushErrorFn = (msg: ErrormessageWithId, range: IRange, module: JavaBaseModule, level?: ErrorLevel) => void;

/**
 * Checks the declarations of methods annotated with @Test, @BeforeEach, @AfterEach, @BeforeAll or @AfterAll. The test
 * runner doesn't call methods which don't fit (see JUnitTestClass).
 */
export class TestAnnotationValidator {

    static validate(classNodes: ASTClassDefinitionNode[], pushError: PushErrorFn) {
        for (const classNode of classNodes) {
            // tests of user libraries don't run in workspaces which use them
            if (classNode.module.userLibrary) continue;

            for (const methodNode of classNode.methods) {
                const method = methodNode.method;
                if (!method) continue;

                for (const annotation of methodNode.annotations) {
                    if (annotation.identifier == "Test" && !isCallableByTestRunner(method)) {
                        // only a warning: the program can be started nevertheless
                        pushError(JCM.testMethodSignature(method.identifier), annotation.range, classNode.module, "warning");
                    }

                    const lifecycleAnnotation = lifecycleAnnotations.find(a => a == annotation.identifier);
                    if (!lifecycleAnnotation) continue;

                    const hasToBeStatic = lifecycleAnnotation == "BeforeAll" || lifecycleAnnotation == "AfterAll";
                    if (!isCallableByTestRunner(method)) {
                        pushError(JCM.lifecycleMethodSignature(lifecycleAnnotation, method.identifier), annotation.range, classNode.module);
                    } else if (hasToBeStatic && !method.isStatic && !classNode.isMainClass) {
                        // (methods of the main program can't be static)
                        pushError(JCM.lifecycleMethodMustBeStatic(lifecycleAnnotation, method.identifier), annotation.range, classNode.module);
                    } else if (!hasToBeStatic && method.isStatic) {
                        pushError(JCM.lifecycleMethodMustNotBeStatic(lifecycleAnnotation, method.identifier), annotation.range, classNode.module);
                    }
                }
            }
        }
    }

}
