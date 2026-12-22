import { TokenType } from "../TokenType";
import { ParameterizedClassType, IJavaClass, JavaClass } from "./JavaClass";
import { NonPrimitiveType } from "./NonPrimitiveType";
import { StaticNonPrimitiveType } from "./StaticNonPrimitiveType";
import { Visibility } from "./Visibility";

/**
 * The top level type whose body contains the declaration of type (type itself if it isn't nested), as generic
 * declaration. Types declared in a main program are top level types (they have no outer type), lambda functions and
 * anonymous classes declared in the main program belong to its main class.
 */
export function topLevelType(type: NonPrimitiveType | StaticNonPrimitiveType): NonPrimitiveType {
    let t: NonPrimitiveType = type instanceof StaticNonPrimitiveType ? type.nonPrimitiveType : type;
    while (true) {
        // parameterized types (List<String>, Outer<String>.Inner) have the outer type of their generic declaration
        let genericDeclaration = (<{ genericDeclaration?: NonPrimitiveType }><unknown>t).genericDeclaration;
        if (genericDeclaration && genericDeclaration !== t) t = genericDeclaration;
        let outer = t.outerType;
        if (!outer || outer === t) return t;
        t = outer instanceof StaticNonPrimitiveType ? outer.nonPrimitiveType : outer;
    }
}

/**
 * JLS 6.6.1: a private member (or constructor) of a type is accessible anywhere inside the body of the top level type
 * which encloses its declaration, e.g. an inner class may call private methods of its outer class and vice versa,
 * nested classes of the same top level class may access each other's private members.
 */
export function isPrivateMemberAccessible(declaringType: NonPrimitiveType | StaticNonPrimitiveType | undefined,
    currentClassContext: NonPrimitiveType | StaticNonPrimitiveType | undefined): boolean {
    if (!declaringType || !currentClassContext) return false;
    return topLevelType(declaringType) === topLevelType(currentClassContext);
}

/**
 * What fields/methods of objectType are visible inside currentClassContext?
 */
export function getVisibilityUpTo(objectType: NonPrimitiveType | StaticNonPrimitiveType, currentClassContext: NonPrimitiveType | StaticNonPrimitiveType | undefined): Visibility {

    if (currentClassContext == null) {
        return TokenType.keywordPublic;
    }

    if (isPrivateMemberAccessible(objectType, currentClassContext)) {
        return TokenType.keywordPrivate;
    }

    if (objectType instanceof StaticNonPrimitiveType) objectType = objectType.nonPrimitiveType;
    if (currentClassContext instanceof StaticNonPrimitiveType) currentClassContext = currentClassContext.nonPrimitiveType;

    if(objectType instanceof ParameterizedClassType) objectType = objectType.genericDeclaration;
    if(currentClassContext instanceof ParameterizedClassType) currentClassContext = currentClassContext.genericDeclaration;

    if (objectType == currentClassContext) {
        return TokenType.keywordPrivate;
    }

    if(!(currentClassContext instanceof JavaClass)){
        return TokenType.keywordPublic;
    }

    if (currentClassContext.hasAncestorOrIs(objectType)) {
        return TokenType.keywordProtected;
    }

    return TokenType.keywordPublic;

}
