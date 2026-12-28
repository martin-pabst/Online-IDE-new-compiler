/**::
 * Correct lifecycle methods, imports of the annotations
 * { "expectedWarnings": [], "expectedOutput": "ok" }
 */
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Assertions;

class T {
    @BeforeAll static void all() { }
    @AfterAll public static void end() { }
    @BeforeEach void each() { }
    @AfterEach private void after() { }
    @Test void test() { }
}

@BeforeAll void mainAll() { }
@BeforeEach void mainEach() { }

print("ok");

/**::
 * Import of an unknown annotation
 * { "expectedCompilationError": {"id": "importedTypesNotFound", "line": 5} }
 */
import org.junit.jupiter.api.BeforeEech;

/**::
 * Lifecycle method with parameter
 * { "expectedCompilationError": {"id": "lifecycleMethodSignature", "line": 6} }
 */
class T {
    @BeforeEach void each(int a) { println(a); }
}

/**::
 * Lifecycle method with return value
 * { "expectedCompilationError": {"id": "lifecycleMethodSignature", "line": 6} }
 */
class T {
    @AfterAll static int end() { return 1; }
}

/**::
 * Abstract lifecycle method
 * { "expectedCompilationError": {"id": "lifecycleMethodSignature", "line": 6} }
 */
abstract class T {
    @BeforeEach abstract void each();
}

/**::
 * BeforeAll without static
 * { "expectedCompilationError": {"id": "lifecycleMethodMustBeStatic", "line": 6} }
 */
class T {
    @BeforeAll void all() { }
}

/**::
 * BeforeEach with static
 * { "expectedCompilationError": {"id": "lifecycleMethodMustNotBeStatic", "line": 6} }
 */
class T {
    @BeforeEach static void each() { }
}

/**::
 * Test methods which the test runner ignores
 * { "expectedWarnings": [{"id": "testMethodSignature", "line": 6}, {"id": "testMethodSignature", "line": 7}] }
 */
class T {
    @Test int a() { return 1; }
    @Test void b(int x) { println(x); }
    @Test void c() { }
}
