/**
 * Names of types at runtime.
 *
 * Every class, interface and enum has two names:
 *  - its runtime key (NonPrimitiveType.pathAndIdentifierAsDotSeparatedString): key of the class registry
 *    (__t.classes[...]), of extendsImplements (instanceof, casts, catch clauses) and of the type store. Generated code
 *    derives it from the types; TypeScript code uses the constants of SystemClassKeys below.
 *  - its Java name (NonPrimitiveType.javaName): the qualified name as in Java, e.g. java.util.ArrayList. Used for
 *    Class.getName(), exception messages and other output.
 *
 * Both are the same except for the types of user libraries: their runtime keys start with a prefix per library
 * version (libraryKeyPrefix), so that types of different libraries (and of the workspace) can't collide even if they
 * have the same name.
 */

const LIBRARY_KEY_PREFIX = "#lib";

/**
 * Prefix of the runtime keys of all types of the given user library version. "#" can't be part of a Java
 * identifier, so programs can't use it.
 */
export function libraryKeyPrefix(libraryVersionId: number): string {
    return LIBRARY_KEY_PREFIX + libraryVersionId;
}

export function stripLibraryKeyPrefix(runtimeKey: string): string {
    if (!runtimeKey.startsWith(LIBRARY_KEY_PREFIX)) return runtimeKey;
    let dotIndex = runtimeKey.indexOf(".");
    return dotIndex < 0 ? runtimeKey : runtimeKey.substring(dotIndex + 1);
}

/**
 * Runtime keys of system classes which TypeScript code refers to (class registry, instanceof checks).
 * src/test/RuntimeNames.test.ts checks that every one of them exists.
 */
export const SystemClassKeys = {
    Object: "java.lang.Object",
    String: "java.lang.String",
    Record: "java.lang.Record",
    MatchException: "java.lang.MatchException",
    NullPointerException: "java.lang.NullPointerException",
    IllegalMonitorStateException: "java.lang.IllegalMonitorStateException",
    World: "graphics2d.World",
    Actor: "graphics2d.Actor",
    PerspectiveCamera3d: "graphics3d.PerspectiveCamera3d",
    DirectionalLight3d: "graphics3d.DirectionalLight3d",
    AmbientLight3d: "graphics3d.AmbientLight3d",
} as const;

/**
 * Types the compiler uses implicitly (string concatenation, enhanced for loop, enums, exceptions, boxing, ...).
 * Classes of the workspace or of user libraries must not have these names; all other system classes can be
 * shadowed.
 */
export const NotShadowableTypeNames: Set<string> = new Set([
    "Object", "String", "Class", "Enum", "Iterable", "Throwable", "Exception", "RuntimeException", "Number",
    "Integer", "Long", "Float", "Double", "Short", "Byte", "Boolean", "Character"
]);
