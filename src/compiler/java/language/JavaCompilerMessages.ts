import { le, lm } from "../../../tools/language/LanguageManager";
import { IRange } from "../../common/range/Range";

/**
 * Java compiler's messages
 */
export class JCM {

    /**
     * Messages for class BinopCastCodeGenerator
     */

    static typeLeftOperandNotFound = () => le({
        "id": "typeLeftOperandNotFound",
        "de": "Der Typ des linken Operanden kann nicht bestimmt werden.",
        "en": "Couldn't compute type of left operand.",
        "fr": "Le type de l'opérande gauche ne peut pas être déterminé."
    });

    static typeRightOperandNotFound = () => le({
        "id": "typeRightOperandNotFound",
        "de": "Der Typ des rechten Operanden kann nicht bestimmt werden.",
        "en": "Couldn't compute type of right operand.",
        "fr": "Le type de l'opérande droite ne peut pas être déterminé."
    });

    static operatorNotFeasibleForOperands = (operatorIdentifier: string, lIdentifier: string, rIdentifier: string) => le({
        "id": "operatorNotFeasibleForOperands",
        "de": "Der Operator " + operatorIdentifier + " ist für die Typen " + lIdentifier + " und " + rIdentifier + " nicht geeignet.",
        "en": "Operator " + operatorIdentifier + " is not defined for operands of type " + lIdentifier + " and " + rIdentifier + ".",
        "fr": `L'opérateur ${operatorIdentifier} n'est pas défini pour les opérandes de type ${lIdentifier} et ${rIdentifier}.`,
    });

    static rightSideOfInstanceofError = () => le({
        "id": "rightSideOfInstanceofError",
        "de": "Rechts vom Operator instanceof muss eine Klasse/ein Interface/ein Enum-Typ stehen.",
        "en": "Class/interface/enum-type expected on right hand side of operator instanceof.",
        "fr": "Type classe/interface/enum attendu à droite de l'opérateur instanceof.",
    });

    static leftSideOfInstanceofError = () => le({
        "id": "leftSideOfInstanceofError",
        "de": "Links vom Operator instanceof muss ein Objekt stehen.",
        "en": "Object expected on right hand side of operator instanceof.",
        "fr": "Objet attendu à gauche de l'opérateur instanceof.",
    });

    static cantAssignValueToTerm = () => le({
        "id": "cantAssignValueToTerm",
        "de": "Dem Term auf der linken Seite des Zuweisungsoperators kann nichts zugewiesen werden.",
        "en": "Can't assign value to expression on left side of assignment operator.",
        "fr": "Impossible d'affecter une valeur à l'expression à gauche de l'opérateur d'affectation.",
    });

    static leftOperatorNotFitForAttribute = (operator: string) => le({
        "id": "leftOperatorNotFitForAttribute",
        "de": "Mit dem Attribut/der Variablen auf der linken Seite des Zuweisungsoperators kann die Berechnung " + operator + " nicht durchgeführt werden.",
        "en": "Field/variable on left side of operator " + operator + " is not usable for this operation.",
        "fr": `Le champ/la variable à gauche de l'opérateur ${operator} ne peut pas être utilisé(e) pour cette opération.`,
    })

    static cantUseOperatorForLeftRightTypes = (operator: string) => le({
        "id": "cantUseOperatorForLeftRightTypes",
        "de": "Der Wert des Datentyps auf der rechten Seite des Operators " + operator + " kann mit der Variablen/dem Attribut auf der linken Seite nicht verrechnet werden.",
        "en": "Can't use operator " + operator + " for types of given left/right side operands.",
        "fr": `Impossible d'utiliser l'opérateur ${operator} pour les types des opérandes gauche/droite donnés.`,
    })

    static cantCastType = (srcIdentifier: string, destIdentifier: string) => le({
        "id": "cantCastType",
        "de": "Der Typ " + srcIdentifier + " kann nicht in den Typ " + destIdentifier + " gecastet werden.",
        "en": `Can't cast ${srcIdentifier} to ${destIdentifier}.`,
        "fr": `Impossible de convertir ${srcIdentifier} en ${destIdentifier}.`,
    })

    static unneccessaryCast = () => le({
        "id": "unneccessaryCast",
        "de": `Unnötiges Casten`,
        "en": `Unneccessary cast`,
        "fr": `Cast inutile`,
    })

    static leftExpressionHasNoType = (operator: string) => le({
        "id": "leftExpressionHasNoType",
        "de": "Der Term auf der linken Seite des '" + operator + "' - Operators hat keinen Datentyp. ",
        "en": `Expression on left side of operator '${operator}' has no type.`,
        "fr": `L'expression à gauche de l'opérateur '${operator}' n'a pas de type.`,
    })

    static rightExpressionHasNoType = (operator: string) => le({
        "id": "rightExpressionHasNoType",
        "de": "Der Term auf der rechten Seite des '" + operator + "' - Operators hat keinen Datentyp. ",
        "en": `Expression on right side of operator '${operator}' has no type.`,
        "fr": `L'expression à droite de l'opérateur '${operator}' n'a pas de type.`,
    })

    static cantGetTypeOfExpression = () => le({
        "id": "cantGetTypeOfExpression",
        "de": "Der Typ des Terms kann nicht bestimmt werden.",
        "en": `Can't compute type of this expression.`,
        "fr": `Impossible de déterminer le type de cette expression.`,
    })

    static operatorNotUsableForOperands = (operator: string, type: string) => le({
        "id": "operatorNotUsableForOperands",
        "de": "Der Operator " + operator + " ist nicht für den Operanden des Typs " + type + "geeignet.",
        "en": `Operator ${operator} is not usable for operands of type ${type}.`,
        "fr": `L'opérateur ${operator} ne peut pas être utilisé pour les opérandes de type ${type}.`,
    })

    static notOperatorNeedsBooleanOperands = (type: string) => le({
        "id": "notOperatorNeedsBooleanOperands",
        "de": "Der Operator ! (not) ist nur für boolesche Operanden geeignet, nicht für Operanden des Typs " + type + ".",
        "en": `Operator ! (not) needs boolean operands, but given operands are of type ${type}.`,
        "fr": `L'opérateur ! (not) nécessite des opérandes booléens, mais les opérandes donnés sont de type ${type}.`,
    })

    static badOperandTypesForBinaryOperator = (operatorAsString: string, firstType: string, secondType: string) => le({
        "id": "badOperandTypesForBinaryOperator",
        "de": "Der Operator " + operatorAsString + " ist für Operanden der Typen " + firstType + " und " + secondType + " nicht definiert.",
        "en": `Operator ${operatorAsString} is not defined for operands of type ${firstType} and ${secondType}.`,
        "fr": `L'opérateur ${operatorAsString} n'est pas défini pour les opérandes de type ${firstType} et ${secondType}.`,
    })

    /**
     * Messages for Java CodeGenerator
     */

    static interfaceOnlyDefaultMethodsHaveBody = () => le({
        "id": "interfaceOnlyDefaultMethodsHaveBody",
        "de": `In Interfaces können nur default-Methoden und statische Methoden einen Methodenrumpf haben.`,
        "en": `In interfaces only default methods and static methods have a method body. `,
        "fr": `Dans les interfaces, seules les méthodes par défaut et les méthodes statiques peuvent avoir un corps de méthode.`
    })

    static enumConstructorsMustBePrivate = () => le({
        "id": "enumConstructorsMustBePrivate",
        "de": "Konstruktoren von enums haben die Sichtbarkeit private (auch ohne Modifier). public und protected sind nicht erlaubt.",
        "en": `Enum constructors are private (also without modifier): public and protected aren't allowed.`,
        "fr": `Les constructeurs d'enums sont privés (même sans modificateur) : public et protected ne sont pas autorisés.`,
    })

    static interfaceFieldsMustBeStatic = () => le({
        "id": "interfaceFieldsMustBeStatic",
        "de": "Interfaces können nur statische konstante (final) Attribute besitzen.",
        "en": "Interface fields must be static final.",
        "fr": "Les champs d'interface doivent être statiques et finaux.",
    })

    static cantFindConstructor = () => le({
        "id": "cantFindConstructor",
        "de":"Es konnte kein passender Konstruktor mit dieser Signatur gefunden werden.",
        "en": `Cant find constructor.`,
        "fr": `Impossible de trouver un constructeur correspondant à cette signature.`,
    })

    /**
     * Appended to cantInstantiateFromAbstractClass and (for interfaces) cantInstantiateFromType
     */
    private static anonymousClassHint = {
        "de": ` Aber Du könntest die Instanz einer anonymen Klasse einfügen mit der Syntax new Interface() { Klassenrumpf } oder new AbstrakteKlasse(Parameter) { Klassenrumpf }.`,
        "en": ` But you could create an instance of an anonymous class with the syntax new Interface() { class body } or new AbstractClass(parameters) { class body }.`,
        "fr": ` Mais vous pourriez créer une instance d'une classe anonyme avec la syntaxe new Interface() { corps de classe } ou new ClasseAbstraite(paramètres) { corps de classe }.`,
    }

    static cantInstantiateFromAbstractClass = () => le({
        "id": "cantInstantiateFromAbstractClass",
        "de":`Von einer abstrakten Klasse kann man keine Objekte instanzieren.${JCM.anonymousClassHint.de}`,
        "en": `You can't create objects of an abstract class.${JCM.anonymousClassHint.en}`,
        "fr": `Vous ne pouvez pas instancier d'objets à partir d'une classe abstraite.${JCM.anonymousClassHint.fr}`,
    })

    static cantInstantiateFromType = (type: string, isInterface: boolean) => le({
        "id": "cantInstantiateFromType",
        "de": `Vom Datentyp ${type} können keine Objekte instanziiert werden.${isInterface ? JCM.anonymousClassHint.de : ""}`,
        "en": `You can't create objects of type ${type}.${isInterface ? JCM.anonymousClassHint.en : ""}`,
        "fr": `Vous ne pouvez pas instancier d'objets à partir de ce type ${type}.${isInterface ? JCM.anonymousClassHint.fr : ""}`
    })

    static interfacesDontHaveConstructors = () => le({
        "id": "interfacesDontHaveConstructors",
        "de": `Interfaces haben keinen Konstruktor.`,
        "en": `Interfaces don't have construtctors.`,
        "fr": `Les interfaces n'ont pas de constructeurs.`,
    })

    static methodImitatesConstructor = (identifier: string) => le({
        "id": "methodImitatesConstructor",
        "de": "Die Methode " + identifier + " trägt denselben Bezeichner wie die Klasse, hat aber einen Rückgabewert und ist damit KEIN Konstruktor. Das ist irreführend.",
        "en": "Method " + identifier + " has same identifier as class and an return type. Therefore it is no constructor. This is irritating.",
        "fr": `La méthode ${identifier} a le même identifiant que la classe, mais elle a un type de retour. Ce n'est donc PAS un constructeur. C'est trompeur.`
    })

    static abstractMethodsDontHaveMethodBodies = () => le({
        "id": "abstractMethodsDontHaveMethodBodies",
        "de": "Eine abstrakte Methode kann keinen Methodenrumpf besitzen.",
        "en": `Abstract methods don't have method bodies.`,
        "fr": `Les méthodes abstraites ne peuvent pas avoir de corps de méthode.`,
    })

    static superCallInConstructorMissing = (baseClass: string) => le({
        "id": "superCallInConstructorMissing",
        "de": `Da die Oberklasse ${baseClass} keinen parameterlosen Konstruktor hat, muss in jedem Konstruktor einer Unterklasse gleich zu Beginn der Aufruf eines Konstruktors der Oberklasse erfolgen (super(...)).`,
        "en": `Base class ${baseClass} has no constructor without parameters, therefore every constructor of a subclass has to start with a call to a constructor of the base class (super(...)).`,
        "fr": `Puisque la super-classe ${baseClass} n'a pas de constructeur sans paramètres, chaque constructeur d'une sous-classe doit commencer par un appel au constructeur de la super-classe (super(...)).`,
    })

    static anonymousClassNotPossibleInConsole = () => le({
        "id": "anonymousClassNotPossibleInConsole",
        "de": "Anonyme Klassen können in der Konsole nicht verwendet werden. Lambda-Funktionen sind möglich.",
        "en": "Anonymous classes can't be used in the console. Lambda functions are possible.",
        "fr": "Les classes anonymes ne peuvent pas être utilisées dans la console. Les fonctions lambda sont possibles.",
    })

    static lambdaFunctionHereNotPossible = () => le({
        "id": "lambdaFunctionHereNotPossible",
        "de":"Eine Lambda-Funktion darf nur an einer Stelle im Code stehen, an der ein functional interface (d.h. ein Interface mit genau einer Methode) erwartet wird.",
        "en": `Lambda functions are only usable in places where a functional interface (that is: a interface with only one method) is expected.`,
        "fr": `Les fonctions lambda ne peuvent être utilisées qu'aux endroits où une interface fonctionnelle (c'est-à-dire une interface avec une seule méthode) est attendue.`,
    })

    static methodReferenceHereNotPossible = () => le({
        "id": "methodReferenceHereNotPossible",
        "de": "Eine Methodenreferenz (z.B. String::length) darf nur an einer Stelle im Code stehen, an der ein functional interface (d.h. ein Interface mit genau einer Methode) erwartet wird.",
        "en": `Method references (e.g. String::length) are only usable in places where a functional interface (that is: a interface with only one method) is expected.`,
        "fr": `Les références de méthode (p.ex. String::length) ne peuvent être utilisées qu'aux endroits où une interface fonctionnelle (c'est-à-dire une interface avec une seule méthode) est attendue.`,
    })

    static arrayConstructorReferenceNeedsOneParameter = (methodIdentifier: string, parameterCount: number) => le({
        "id": "arrayConstructorReferenceNeedsOneParameter",
        "de": `Eine Array-Konstruktor-Referenz (z.B. int[]::new) braucht ein functional interface, dessen Methode genau einen Parameter (die Länge des Arrays) hat. Die Methode ${methodIdentifier} hat ${parameterCount} Parameter.`,
        "en": `An array constructor reference (e.g. int[]::new) needs a functional interface whose method has exactly one parameter (the length of the array). Method ${methodIdentifier} has ${parameterCount} parameters.`,
        "fr": `Une référence de constructeur de tableau (p.ex. int[]::new) nécessite une interface fonctionnelle dont la méthode a exactement un paramètre (la longueur du tableau). La méthode ${methodIdentifier} a ${parameterCount} paramètres.`,
    })

    static methodReferenceReceiverDoesNotFit = (reference: string, receiverType: string, klass: string) => le({
        "id": "methodReferenceReceiverDoesNotFit",
        "de": `Die Methodenreferenz ${reference} passt hier nicht: ihr erster Parameter hat den Typ ${receiverType}, die Methode braucht aber ein Objekt der Klasse ${klass}.`,
        "en": `The method reference ${reference} doesn't fit here: its first parameter has type ${receiverType}, but the method needs an object of class ${klass}.`,
        "fr": `La référence de méthode ${reference} ne convient pas ici : son premier paramètre est de type ${receiverType}, mais la méthode a besoin d'un objet de la classe ${klass}.`,
    })

    static constructorReferenceNeedsClass = () => le({
        "id": "constructorReferenceNeedsClass",
        "de": "Vor ::new muss der Bezeichner einer Klasse stehen, z.B. ArrayList::new.",
        "en": `::new has to be preceded by the identifier of a class, e.g. ArrayList::new.`,
        "fr": `::new doit être précédé de l'identificateur d'une classe, p.ex. ArrayList::new.`,
    })

    static lambdaFunctionWrongParameterCount = (actualCount: number, expectedCount: number, functionalInterface: string) => le({
        "id": "lambdaFunctionWrongParameterCount",
        "de":`Die Anzahl der Parameter der Lambda-Funktion (${actualCount}) stimmt nicht mit der des functional interfaces ${functionalInterface} (${expectedCount}) überein.`,
        "en": `Number of parameters of lambda function (${actualCount}) doesn't match number of parameters of functional interfaces ${functionalInterface} (${expectedCount}).`,
        "fr": `Le nombre de paramètres de la fonction lambda (${actualCount}) ne correspond pas à celui de l'interface fonctionnelle ${functionalInterface} (${expectedCount}).`,
    })

    static lambdaFunctionWrongParameterType = (identifier: string, type: string) => le({
        "id": "lambdaFunctionWrongParameterType",
        "de":`Der Datentyp des Parameters ${identifier} passt nicht zum erwarteten Datentyp ${type}.`,
        "en": `Parameter ${identifier} has wrong type. Expected type: ${type}.`,
        "fr": `Le paramètre ${identifier} a un type incorrect. Type attendu : ${type}.`,
    })

    static arrayLiteralTypeUnknown = () => le({
        "id": "arrayLiteralTypeUnknown",
        "de": `Der erwartete Datentyp der Array-Elemente kann nicht ermittelt werden.\n Tipp: Versuchen Sie es mit der Syntax 'new int[]{1, 2, 3}'`,
        "en": `Can't figure out exptected type of array elements.\nHint: Try syntax 'new int[]{1, 2, 3}'.`,
        "fr": `Impossible de déterminer le type attendu des éléments du tableau.\nIndice : Essayez la syntaxe 'new int[]{1, 2, 3}'.`,
    })


    /**
     * Messages for class CodePrinter:
     */

    static missingProgram = () => le({
        "id": "missingProgram",
        "de": `//Kein Programm vorhanden.`,
        "en": `//Missing program.`,
        "fr": `//Programme manquant.`,
    })

    /**
     * Messages for class FlowAnalyzer
     */

    static variableNotInitialized = (identifier: string) => le({
        "id": "variableNotInitialized",
        "de": "Die Variable/der Parameter " + identifier + " ist vor diesem lesenden Zugriff noch nicht initialisiert worden.",
        "en": `Variable/field ${identifier} had not been initialized before first read access.`,
        "fr": `La variable/le champ ${identifier} n'a pas été initialisé(e) avant le premier accès en lecture.`,
    })

    static noReadAccessForVariable = (identifier: string) => le({
        "id": "noReadAccessForVariable",
        "de": "Auf die Variable/den Parameter " + identifier + " wird nie lesend zugegriffen.",
        "en": `No read access on variable/field ${identifier}.`,
        "fr": `Aucun accès en lecture sur la variable/le champ ${identifier}.`,
    })

    static returnStatementMissing = (identifier: string, type: string) => le({
        "id": "returnStatementMissing",
        "de":"Die Methode " + identifier + " muss einen Wert vom Typ " + type + " zurückliefern. In einem der Ausführungszweige fehlt ein entsprechendes return-statement.",
        "en": `Method ${identifier} must return value of type ${type}. Return statement is missing in at least one program branch.`,
        "fr": `La méthode ${identifier} doit retourner une valeur de type ${type}. Une instruction return est manquante dans au moins une branche du programme.`,
    })


    /**
     * Messages for class StatementCodeGenerator
     */

    static throwExpressionTypeMustBeThrowable = (actualType: string) => le({
        "id": "throwExpressionTypeMustBeThrowable",
        "de": `Der Wert des Terms hinter throw muss das Objekt einer Unterklasse von Throwable sein, hier ist aber ${actualType} angegeben.`,
        "en": `Expression after throw must be an object of a subclass of Throwable, but found type ${actualType}.`,
        "fr": `L'expression après throw doit être un objet d'une sous-classe de Throwable, mais le type ${actualType} a été trouvé.`,
    })

    static cantRedeclareVariableError = (identifier: string) => le({
        "id": "cantRedeclareVariableError",
        "de": "Die Variable " + identifier + " wurde zweifach deklariert.",
        "en": "Variable " + identifier + " had been declared twice.",
        "fr": `La variable ${identifier} a été déclarée deux fois.`,
    })

    static shadowedVariableError = (identifier: string, shadowedSymbolLine: number) => le({
        "id": "shadowedVariableError",
        "de": "Die Variable " + identifier + " überdeckt eine gleichnamige Variable in einem äußeren Sichtbarkeitsbereich (definiert in Zeile " + shadowedSymbolLine + ").",
        "en": "Variable " + identifier + " shadowes a variable with same identifier in outer scope (defined in line " + shadowedSymbolLine + ").",
        "fr": `La variable ${identifier} masque une variable du même identifiant dans une portée externe (définie à la ligne ${shadowedSymbolLine}).`,
    })

    static breakNotExpected = () => le({
        "id": "breakNotExpected",
        "de": "An dieser Stelle kann kein break stehen, da der Ausdruck nicht innerhalb einer Schleife (for, while, do) oder switch-case Anweisung steht.",
        "en": `break statement is only expected inside loops (for, while, do...while) and switch-statements.`,
        "fr": `L'instruction break n'est attendue qu'à l'intérieur des boucles (for, while, do...while) et des instructions switch.`,
    })

    static unreachableStatement = () => le({
        "id": "unreachableStatement",
        "de": "Diese Anweisung wird nie ausgeführt, da das Programm sie nicht erreichen kann (z.B. weil vor ihr eine return-, throw-, break- oder continue-Anweisung oder eine Endlosschleife steht).",
        "en": "This statement is never executed because it can't be reached (e.g. because it follows a return, throw, break or continue statement or an infinite loop).",
        "fr": "Cette instruction n'est jamais exécutée car elle ne peut pas être atteinte (p. ex. parce qu'elle suit une instruction return, throw, break ou continue ou une boucle infinie).",
    })

    static noVariableDeclarationWhileProgramIsRunning = () => le({
        "id": "noVariableDeclarationWhileProgramIsRunning",
        "de": "Während ein Programm läuft (oder pausiert ist) kann keine Variable in der Konsole deklariert werden.",
        "en": `You can't declare a variable while a program is running (or paused).`,
        "fr": `Vous ne pouvez pas déclarer de variable pendant qu'un programme est en cours d'exécution (ou en pause).`,
    })

    static emptyStatementAfterIf = () => le({
        "id": "emptyStatementAfterIf",
        "de": "Hinter if(...) steht eine leere Anweisung. Dies ist sicher nicht so gewollt.",
        "en": "There's an empty statement after if(...). This may be unintentional."
    })

    static continueNotExpected = () => le({
        "id": "continueNotExpected",
        "de": "An dieser Stelle kann kein continue stehen, da der Ausdruck nicht innerhalb einer Schleife (for, while, do) oder switch-case Anweisung steht.",
        "en": `continue statement is only expected inside loops (for, while, do...while) and switch-statements.`,
        "fr": `L'instruction continue n'est attendue qu'à l'intérieur des boucles (for, while, do...while) et des instructions switch.`,
    })

    static returnNotExpected = () => le({
        "id": "returnNotExpected",
        "de": "Eine return-Anweisung ist nur innerhalb einer Methode sinnvoll.",
        "en": `return statement outside method context`,
        "fr": `Instruction return en dehors du contexte de la méthode.`,
    })

    static returnValueNotExpected = () => le({
        "id": "returnValueNotExpected",
        "de":"Die Methode erwartet keinen Rückgabewert, hier ist aber einer angegeben.",
        "en": `Method doesn't expect return value.`,
        "fr": `La méthode n'attend pas de valeur de retour, mais une est spécifiée ici.`,
    })

    static returnValueExpected = (type: string) => le({
        "id": "returnValueExpected",
        "de": "Die Methode erwartet einen Rückgabewert vom Typ " + type + ", hier wird aber keiner übergeben.",
        "en": `Missing return value of type ${type}.`,
        "fr": `Valeur de retour de type ${type} attendue.`,
    })

    static wrongReturnValueType = (expected: string, actual: string) => le({
        "id": "wrongReturnValueType",
        "de":"Die Methode erwartet einen Rückgabewert vom Typ " + expected + ", der Wert des Terms hat aber den Datentyp " + actual + ".",
        "en": `Expression of type ${actual} found, but return value of type ${expected} expected.`,
        "fr": `Expression de type ${actual} trouvée, mais valeur de retour de type ${expected} attendue.`,
    })

    static wrongArrayElementType = (elementType: string, elementIdentifier: string, arrayElementType: string) => le({
        "id": "wrongArrayElementType",
        "de": `Der Typ ${elementType} des Elements ${elementIdentifier} muss mit dem Elementtyp des Arrays (${arrayElementType}) übereinstimmen. Tipp: Verwende das var-Schlüsselwort, also for(var element: array){...}`,
        "en": `Type ${elementType} of element ${elementIdentifier} doesn't fit to element type of array (${arrayElementType}). Hint: use var-keyword (for(var element: array)){...}`,
        "fr": `Le type ${elementType} de l'élément ${elementIdentifier} ne correspond pas au type d'élément du tableau (${arrayElementType}). Astuce : utilisez le mot-clé var, par exemple for(var element: array){...}`,
    })

    static wrongCollectionElementType = (elementType: string, elementIdentifier: string, collectionElementType: string) => le({
        "id": "wrongCollectionElementType",
        "de": `Der Typ ${elementType} des Elements ${elementIdentifier} muss mit dem Elementtyp des Collections (${collectionElementType}) übereinstimmen. Tipp: Verwende das var-Schlüsselwort, also for(var element: collection){...}`,
        "en": `Type ${elementType} of element ${elementIdentifier} doesn't fit to element type of collection (${collectionElementType}). Hint: use var-keyword (for(var element: collection)){...}`,
        "fr": `Le type ${elementType} de l'élément ${elementIdentifier} ne correspond pas au type d'élément de la collection (${collectionElementType}). Astuce : utilisez le mot-clé var, par exemple for(var element: collection){...}`,
    })

    static cantComputeArrayElementType = (collectionType: string) => le({
        "id": "cantComputeArrayElementType",
        "de": `Der Elementtyp des Arrays ${collectionType} kann nicht bestimmt werden.`,
        "en": `Can't compute element type of array ${collectionType}.`,
        "fr": `Impossible de déterminer le type d'élément du tableau ${collectionType}.`,
    })

    static cantComputeCollectionElementType = (collectionType: string) => le({
        "id": "cantComputeCollectionElementType",
        "de": `Der Elementtyp der Collection ${collectionType} kann nicht bestimmt werden.`,
        "en": `Can't compute element type of collection ${collectionType}.`,
        "fr": `Impossible de déterminer le type d'élément de la collection ${collectionType}.`,
    })

    static elementTypeDoesntFitToIterable = (elementType: string, elementIdentifier: string, collectionElementType: string) => le({
        "id": "elementTypeDoesntFitToIterable",
        "de": `Der Typ ${elementType} des Elements ${elementIdentifier} muss mit dem Elementtyp des Iterables(${collectionElementType}) übereinstimmen. Tipp: Verwende das var-Schlüsselwort, also for(var element: array){...}`,
        "en": `Type ${elementType} of element ${elementIdentifier} must be identical to type of Iterable (${collectionElementType}). Hint: use var keyword, for example: for(var element: iterable){...}`,
        "fr": `Le type ${elementType} de l'élément ${elementIdentifier} doit être identique au type de l'Itérable (${collectionElementType}). Astuce : utilisez le mot-clé var, par exemple : for(var element: iterable){...}`,
    })

    static enhancedForLoopOnlyForArraysCollectionsIterables = () => le({
        "id": "enhancedForLoopOnlyForArraysCollectionsIterables",
        "de": "Die vereinfachte for-loop kann nur über Arrays iterieren oder über Klassen, die das Interface Iterable implementieren.",
        "en": `Enhanced for-loops are only possible for arrays, collections and iterables.`,
        "fr": `Les boucles for améliorées ne sont possibles que pour les tableaux, les collections et les itérables.`,
    })

    static booleanTermExpected = (actualType: string) => le({
        "id": "booleanTermExpected",
        "de": "Hier wird eine Bedingung erwartet, deren Wert true oder false ergibt. Der Datentyp dieses Terms ist " + actualType,
        "en": `Boolean value expected, but expression of type ${actualType} found.`,
        "fr": `Valeur booléenne attendue, mais expression de type ${actualType} trouvée.`,
    })

    static assignmentInsteadOfComparisonOperator = () => le({
        "id": "assignmentInsteadOfComparisonOperator",
        "de": "Hier wird ein boolescher Wert erwartet. Du musst statt des Zuweisungsoperators = den Vergleichsoperator == benutzen.",
        "en": `Boolean value expected. Use comparison operator == instead of assignment operator =.`,
        "fr": `Valeur booléenne attendue. Utilisez l'opérateur de comparaison == au lieu de l'opérateur d'affectation =.`,
    })

    static comparisonOperatorInsteadOfAssignment = () => le({
        "id": "comparisonOperatorInsteadOfAssignment",
        "de": "Hier wird ein Zuweisungsoperator erwartet. Du musst statt des Vergleichsoperators == den Zuweisungsoperator = benutzen.",
        "en": `Assignment operator expected. Use assignment operator = instead of comparison operator =.`,
        "fr": `Opérateur d'affectation attendu. Utilisez l'opérateur d'affectation = au lieu de l'opérateur de comparaison ==.`,
    })

    static enumIdentifierUnknown = (enumType: string, elementIdentifier: string) => le({
        "id": "enumIdentifierUnknown",
        "de": `Der Enum-Typ ${enumType} hat kein Element mit dem Bezeichner ${elementIdentifier}.`,
        "en": `Enum-type ${enumType} has no element with identifier ${elementIdentifier}.`,
        "fr": `Le type enum ${enumType} n'a pas d'élément avec l'identifiant ${elementIdentifier}.`,
    })

    static valueNotComputable = () => le({
        "id": "valueNotComputable",
        "de": "Der Wert des Ausdrucks ist nicht ermittelbar.",
        "en": `Can't compute value.`,
        "fr": `Impossible de calculer la valeur.`,
    })

    static constantValueExpectedAfterCase = () => le({
        "id": "constantValueExpectedAfterCase",
        "de":"Nach case dürfen nur konstante Ausdrücke stehen, z.B. eine feste Zahl oder Zeichenkette. Wenn du an dieser Stelle etwas anderes (einen Term oder eine Variable) verwenden möchtest, informiere dich über sogenannten constant expressions in Java.",
        "en": `Constant value expected.`,
        "fr": `Valeur constante attendue.`,
    })

    static caseValueDoesntFitToSwitchValue = (expected: string, actual: string) => le({
        "id": "caseValueDoesntFitToSwitchValue",
        "de":`Ich erwarte hier einen Ausdruck vom Typ ${expected} - dem Datentyp des Switch-Ausdrucks - bekomme aber einen Ausdruck vom Typ ${actual}.`,
        "en": `Value of type ${expected} expected (this is type inside switch()-expression), but found value of type ${actual}.`,
        "fr": `Valeur de type ${expected} attendue (c'est le type de l'expression switch()), mais valeur de type ${actual} trouvée.`,
    })

    static switchOnlyFeasibleForTypes = () => le({
        "id": "switchOnlyFeasibleForTypes",
        "de":"switch(x) ist nur möglich, wenn x den Typ char, byte, short, int (oder deren Wrapper-Typen), String, einen enum-Typ oder einen anderen Objekt-Typ hat (letzteres für case-Zweige mit Pattern).",
        "en": `switch(x) is only feasible for expressions x of type char, byte, short, int (or their wrapper types), String, an enum type or another reference type (for case labels with patterns).`,
        "fr": `switch(x) n'est possible que si x est de type char, byte, short, int (ou leurs types enveloppes), String, un type enum ou un autre type référence (pour les étiquettes case avec motif).`,
    })

    static cantAssignArrayLiteralToNonArrayVariable = () => le({
        "id": "cantAssignArrayLiteralToNonArrayVariable",
        "de": `Der Typ der deklarierten Variable ist kein Array, daher kann ihr auch kein Array-Literal zugewiesen werden.`,
        "en": `Declared variable has no array type, therefore you can't assign a array literal.`,
        "fr": `La variable déclarée n'est pas de type tableau, vous ne pouvez donc pas lui affecter un littéral de tableau.`,
    })

    static localVariableDeclarationWrongInitializerType = (actual: string, expected: string) => le({
        "id": "cantAssignValueToLocalVariable",
        "de": "Der Term auf der rechten Seite des Zuweisungsoperators hat den Datentyp " + actual + " und kann daher der Variablen auf der linken Seite (Datentyp " + expected + ") nicht zugewiesen werden.",
        "en": `Can't assign value of type ${actual} to local variable of type ${expected}.`,
        "fr": `Impossible d'affecter une valeur de type ${actual} à la variable locale de type ${expected}.`,
    })

    /**
     * Error messages in class TermCodeGenerator
     */

    static libraryInternalMember = (identifier: string) => le({
        "id": "libraryInternalMember",
        "de": `${identifier} ist ohne Sichtbarkeitsmodifizierer (public/protected) deklariert und daher nur innerhalb der Bibliothek sichtbar.`,
        "en": `${identifier} is declared without visibility modifier (public/protected), so it's only visible inside of its library.`,
        "fr": `${identifier} est déclaré sans modificateur de visibilité (public/protected) et n'est donc visible qu'à l'intérieur de sa bibliothèque.`,
    })

    static typeNameAmbiguous = (identifier: string, candidates: string) => le({
        "id": "typeNameAmbiguous",
        "de": `Der Name ${identifier} ist mehrdeutig: Mehrere Bibliotheken enthalten eine Klasse mit diesem Namen: ${candidates}. Verwende den qualifizierten Namen (mit Package). Haben die Klassen kein Package, so kann nur eine der Bibliotheken verwendet werden.`,
        "en": `Name ${identifier} is ambiguous: several libraries contain a class with this name: ${candidates}. Use the qualified name (with package). If the classes have no package, only one of the libraries can be used.`,
        "fr": `Le nom ${identifier} est ambigu : plusieurs bibliothèques contiennent une classe portant ce nom : ${candidates}. Utilisez le nom qualifié (avec le package). Si les classes n'ont pas de package, une seule des bibliothèques peut être utilisée.`,
    })

    static withoutPackage = () => lm({
        "de": "ohne Package",
        "en": "without package",
        "fr": "sans package",
    })

    static reservedPackageName = (packageName: string) => le({
        "id": "reservedPackageName",
        "de": `Der Package-Name ${packageName} ist reserviert (Packages, die mit java beginnen, gehören zur Java-Klassenbibliothek).`,
        "en": `Package name ${packageName} is reserved (packages starting with java belong to the Java class library).`,
        "fr": `Le nom de package ${packageName} est réservé (les packages commençant par java appartiennent à la bibliothèque de classes Java).`,
    })

    static packageDeclarationExpected = () => le({
        "id": "packageDeclarationExpected",
        "de": `Nach package wird ein Package-Name erwartet, z.B. package graphen.util;`,
        "en": `Package name expected after package, e.g. package graphs.util;`,
        "fr": `Nom de package attendu après package, par ex. package graphes.util;`,
    })

    static packageCannotBeUsedAsType = (packageName: string) => le({
        "id": "packageCannotBeUsedAsType",
        "de": `Der Name ${packageName} ist ein Package-Name und kann daher nicht als Datentyp verwendet werden. Wahrscheinlich sollte nach dem Package-Namen noch ein Punkt und danach der Name einer Klasse stehen.`,
        "en": `Package name ${packageName} can't be used as type. Probably you forgot to write a dot and the name of a class after the package name.`,
        "fr": `Le nom de package ${packageName} ne peut pas être utilisé comme type. Vous avez probablement oublié d'écrire un point et le nom d'une classe après le nom du package.`,
    })

    static voidTypeNotAllowedAsParameterType = (methodIdentifier: string) => le({
        "id": "voidTypeNotAllowedAsParameterType",
        "de": `Der Datentyp void ist nicht als Typ eines Parameters der Methode ${methodIdentifier} erlaubt.`,
        "en": `Void type is not allowed as parameter type of method ${methodIdentifier}.`,
        "fr": `Le type void n'est pas autorisé comme type de paramètre de la méthode ${methodIdentifier}.`,
    });

    static localVariableUsedBeforeDeclaration = (variable: string) => le({
        "id": "localVariableUsedBeforeDeclaration",
        "de": `Die Variable ${variable} wurde vor ihrer Deklaration verwendet.`,
        "en": `Variable ${variable} is used before it's declaration.`,
        "fr": `La variable ${variable} est utilisée avant sa déclaration.`,
    })

    static superOnlyInClassesOrEnums = () => le({
        "id": "superOnlyInClassesOrEnums",
        "de": `Das Schlüsselwort super ist nur innerhalb einer Klasse oder eines Enum sinnvoll.`,
        "en": `Keyword super is only usable in classes and enums.`,
        "fr": `Le mot-clé super n'est utilisable que dans les classes et les enums.`,
    })

    static thisOnlyInClassesOrEnums = () => le({
        "id": "thisOnlyInClassesOrEnums",
        "de": `Das Schlüsselwort this ist nur innerhalb einer Klasse oder eines Enum sinnvoll.`,
        "en": `Keyword this is only usable in classes and enums.`,
        "fr": `Le mot-clé this n'est utilisable que dans les classes et les enums.`,
    })

    static qualifiedThisNeedsClassIdentifier = () => le({
        "id": "qualifiedThisNeedsClassIdentifier",
        "de": `Vor .this muss der Bezeichner einer Klasse stehen, z.B. Aussen.this.`,
        "en": `.this has to be preceded by the identifier of a class, e.g. Outer.this.`,
        "fr": `.this doit être précédé de l'identificateur d'une classe, p.ex. Outer.this.`,
    })

    static qualifiedThisNotEnclosingClass = (klass: string) => le({
        "id": "qualifiedThisNotEnclosingClass",
        "de": `${klass}.this ist hier nicht möglich, da sich diese Stelle nicht innerhalb der Klasse ${klass} befindet.`,
        "en": `${klass}.this is not possible here, as this position is not inside class ${klass}.`,
        "fr": `${klass}.this n'est pas possible ici, car cette position ne se trouve pas à l'intérieur de la classe ${klass}.`,
    })

    static qualifiedThisInStaticContext = (klass: string) => le({
        "id": "qualifiedThisInStaticContext",
        "de": `${klass}.this ist hier nicht möglich, da es in einem statischen Kontext (z.B. statische Methode oder statische innere Klasse) kein umschließendes Objekt der Klasse ${klass} gibt.`,
        "en": `${klass}.this is not possible here, as there is no enclosing object of class ${klass} in a static context (e.g. static method or static inner class).`,
        "fr": `${klass}.this n'est pas possible ici, car il n'y a pas d'objet englobant de la classe ${klass} dans un contexte statique (p.ex. méthode statique ou classe interne statique).`,
    })

    static cantCastFromTo = (from: string, to: string) => le({
        "id": "cantCastFromTo",
        "de": `Casten von ${from} nach ${to} ist nicht möglich.`,
        "en": `Can't cast from ${from} to ${to}.`,
        "fr": `Impossible de convertir de ${from} à ${to}.`,
    })

    static objectContextNeededForInstantiation = (klass: string, contextNeeded: string) => le({
        "id": "objectContextNeededForInstantiation",
        "de": `Zum Instanzieren eines Objekts der Klasse ${klass} wird ein Objektkontext der Klasse ${contextNeeded} benötigt.`,
        "en": `You need objectcontext ${contextNeeded} to instantiate a object of type ${klass}.`,
        "fr": `Vous avez besoin d'un contexte d'objet ${contextNeeded} pour instancier un objet de type ${klass}.`,
    })

    static noArrayBracketAfterType = (type: string) => le({
        "id": "noArrayBracketAfterType",
        "de": `Vor [ muss ein Array stehen. Dieser Term hat aber den Typ ${type}`,
        "en": `Type ${type} is no array type, therefore [ is not expected here.`,
        "fr": `Le type ${type} n'est pas un type tableau, par conséquent [ n'est pas attendu ici.`,
    })

    static wrongArrayDimensionCount = (expected: number, actual: number) => le({
        "id": "wrongArrayDimensionCount",
        "de": `Das Array hat die Dimension ${expected}, hier stehen aber ${actual} Längenangaben in den eckigen Klammern.`,
        "en": `Array has dimension ${expected}, but ${actual} length-values found inside square brackets ([...]).`,
        "fr": `Le tableau a la dimension ${expected}, mais ${actual} valeurs de longueur ont été trouvées entre crochets ([...]).`,
    })

    static indexMustHaveIntegerValue = () => le({
        "id": "indexMustHaveIntegerValue",
        "de": "Als Array-Index wird ein ganzzahliger Wert erwartet.",
        "en": `Array-Index must have integer value.`,
        "fr": `L'indice de tableau doit avoir une valeur entière.`,
    })

    static integerValueExpected = (foundType: string) => le({
        "id": "integerValueExpected",
        "de": "Hier wird eine Ganzzahl erwartet (Datentypen byte, short, int, long). Gefunden wurde " + foundType + ".",
        "en": `Integer value expected (type byte, short, int or long), but found: ${foundType}`,
        "fr": `Valeur entière attendue (types byte, short, int ou long), mais trouvé : ${foundType}.`,
    })

    static declaredArrayDimensionDoesNotFitArrayLiteral = (typeDimension: number, literalDimension: number) => le({
        "id": "declaredArrayDimensionDoesNotFitArrayLiteral",
        "de": `Die Dimension ${typeDimension} bei der Deklaration des Arrays stimmt nicht mit der des Array-Literals (${literalDimension} überein.)`,
        "en": `Dimension ${typeDimension} does not match dimension of array literal (${literalDimension}).`,
        "fr": `La dimension ${typeDimension} ne correspond pas à la dimension du littéral de tableau (${literalDimension}).`,
    })

    static arrayLiteralElementsNotSameDimension = () => le({
        "id": "arrayLiteralElementsNotSameDimension",
        "de": `Die Elemente des Array-Literals haben unterschiedliche Dimension.`,
        "en": `Elements of array literal don't have same dimension.`,
        "fr": `Les éléments du littéral de tableau n'ont pas la même dimension.`,
    })

    static arrayLiteralElementDimensionWrong = () => le({
        "id": "arrayLiteralElementDimensionWrong",
        "de": `Dieses Element des Array-Literals sollte kein Array sein.`,
        "en": `This particular element of the array literal must be no array itself.`,
        "fr": `Cet élément particulier du littéral de tableau ne doit pas être un tableau lui-même.`,
    })

    static cantCastTermTo = (destType: string) => le({
        "id": "cantCastTermTo",
        "de": `Der Term kann nicht in den Typ ${destType} umgewandelt werden.`,
        "en": `Can't cast expression to type ${destType}.`,
        "fr": `Impossible de convertir l'expression en type ${destType}.`,
    })

    static cantUseNonstaticFieldsToInitializeStaticOne = () => le({
        "id": "cantUseNonstaticFieldsToInitializeStaticOne",
        "de": "Zum Initialisieren eines statischen Attributs können keine nichtstatischen Attribute benutzt werden.",
        "en": `Can't use non-static fields to initialize static field.`,
        "fr": `Impossible d'utiliser des champs non statiques pour initialiser un champ statique.`,
    })

    static outerLocalVariableInStaticContext = (identifier: string) => le({
        "id": "outerLocalVariableInStaticContext",
        "de": `Die lokale Variable ${identifier} der umgebenden Methode kann in einer statischen Methode einer anonymen Klasse nicht verwendet werden.`,
        "en": `Local variable ${identifier} of the enclosing method can't be used in a static method of an anonymous class.`,
        "fr": `La variable locale ${identifier} de la méthode englobante ne peut pas être utilisée dans une méthode statique d'une classe anonyme.`,
    })

    static nonStaticFieldInStaticContext = (identifier: string) => le({
        "id": "nonStaticFieldInStaticContext",
        "de": `Das Attribut ${identifier} ist nicht statisch und kann daher in einem statischen Kontext (z.B. statische Methode oder statische innere Klasse) nicht ohne Objekt verwendet werden.`,
        "en": `Field ${identifier} is not static, so it can't be used without object in a static context (e.g. static method or static inner class).`,
        "fr": `Le champ ${identifier} n'est pas statique, il ne peut donc pas être utilisé sans objet dans un contexte statique (p.ex. méthode statique ou classe interne statique).`,
    })

    static attributeHasWrongVisibility = (identifier: string, visibility: string) => le({
        "id": "attributeHasWrongVisibility",
        "de": "Das Attribut " + identifier + " hat die Sichtbarkeit " + visibility + " und kann daher hier nicht verwendet werden.",
        "en": "Field " + identifier + " has Visibility " + visibility + ", therefore it is not visible here.",
        "fr": `Le champ ${identifier} a la visibilité ${visibility}, il n'est donc pas visible ici.`,
    })

    static identifierNotKnown = (identifier: string) => le({
        "id": "identifierNotKnown",
        "de": "Der Bezeichner " + identifier + " ist an dieser Stelle nicht definiert.",
        "en": "Identifier " + identifier + " unknown.",
        "fr": `L'identifiant ${identifier} est inconnu.`,
    })

    static plusPlusMinusMinusOnlyForVariables = () => le({
        "id": "plusPlusMinusMinusOnlyForVariables",
        "de": "Die Operatoren ++ und -- können nur bei Variablen benutzt werden, die veränderbar sind.",
        "en": `Operators ++ and -- can only operate on variables.`,
        "fr": `Les opérateurs ++ et -- ne peuvent s'appliquer qu'aux variables.`,
    })

    static colonExpectedAfterTernaryOperator = () => le({
        "id": "colonExpectedAfterTernaryOperator",
        "de": `Nach dem Fragezeichenoperator ? ('ternary operator') wird ein : erwartet. Beispiel: Der Term a < b ? 10 : 12 hat den Wert 10, wenn a < b ist und 12 andernfalls.`,
        "en": `Colon (:) expected after ternary operator (?). Example: The value of a < b ? 10 : 12 is 10 if a < b and 12 otherwise.`,
        "fr": `Deux-points (:) attendus après l'opérateur ternaire (?). Exemple : La valeur de a < b ? 10 : 12 est 10 si a < b et 12 sinon.`,
    })

    static booleanOperandOnTernaryOperatorLefthand = () => le({
        "id": "booleanOperandOnTernaryOperatorLefthand",
        "de": `Der Term links vom Fragezeichenoperator ? (ternary operator) muss einen booleschen Wert besitzen.`,
        "en": `Boolean value expected on left side of ternary operator (?).`,
        "fr": `Valeur booléenne attendue à gauche de l'opérateur ternaire (?).`,
    })

    static ternaryOperatorTypesNotCompatible = () => le({
        "id": "ternaryOperatorTypesNotCompatible",
        "de": `Die Typen der Operanden b und c beim Ausdruck a ? b : c sind im gegebenen Fall zu unterschiedlich.`,
        "en": `Types b and c in expression a ? b : c are not compatible to each other.`,
        "fr": `Les types b et c dans l'expression a ? b : c ne sont pas compatibles entre eux.`,
    })

    static plusPlusMinusMinusOnlyForTypes = () => le({
        "id": "plusPlusMinusMinusOnlyForTypes",
        "de": "Die Operatoren ++ und -- können nur bei Variablen mit den Datentypen byte, short, int, long, float und double benutzt werden.",
        "en": `Operators ++ and -- can only operate on types byte, short, int, long, float and double.`,
        "fr": `Les opérateurs ++ et -- ne peuvent s'appliquer qu'aux variables de types byte, short, int, long, float et double.`,
    })

    static arraysOnlyHaveLengthField = (fieldIdentifier: string) => le({
        "id": "arraysOnlyHaveLengthField",
        "de": "Arrays haben nur das Attribut length. Das Attribut " + fieldIdentifier + " ist bei Arrays nicht vorhanden.",
        "en": `Arrays don't have field ${fieldIdentifier}. They have field length ...`,
        "fr": `Les tableaux n'ont pas de champ ${fieldIdentifier}. Ils ont un champ length...`,
    })

    static typeHasNoFields = (type: string) => le({
        "id": "typeHasNoFields",
        "de": `Der Datentyp ${type} hat keine Attribute.`,
        "en": `Type ${type} has no fields.`,
        "fr": `Le type de données ${type} n'a pas de champs.`,
    })

    static fieldUnknown = (identifier: string) => le({
        "id": "fieldUnknown",
        "de": `Das Objekt hat kein Attribut mit dem Bezeichner ${identifier}.`,
        "en": `Object has no field ${identifier}.`,
        "fr": `L'objet n'a pas de champ avec l'identifiant ${identifier}.`,
    })

    static methodCallOutsideClassNeedsDotSyntax = () => le({
        "id": "methodCallOutsideClassNeedsDotSyntax",
        "de": "Außerhalb einer Klasse kann eine Methode nur mit Punktschreibweise (Object.Methode(...)) aufgerufen werden.",
        "en": `Method call outside class is only possible with dot syntax.`,
        "fr": `L'appel de méthode en dehors de la classe n'est possible qu'avec la syntaxe par points (Object.method(...)).`,
    })

    static methodHasWrongVisibility = (identifier: string, visibility: string) => le({
        "id": "methodHasWrongVisibility",
        "de": "Die Methode " + identifier + " hat die Sichtbarkeit " + visibility + " und kann daher hier nicht aufgerufen werden.",
        "en": "Method " + identifier + " has Visibility " + visibility + ", therefore it is not visible here.",
        "fr": `La méthode ${identifier} a la visibilité ${visibility}, elle n'est donc pas visible ici.`,
    })

    static cantFindMethod = () => le({
        "id": "cantFindMethod",
        "de": "Es konnte keine passende Methode mit diesem Bezeichner/mit dieser Signatur gefunden werden.",
        "en": `Can't find method with this identifier and signature.`,
        "fr": `Impossible de trouver une méthode correspondant à cet identifiant et à cette signature.`,
    })

    static ambiguousMethodCall = (candidates: string) => le({
        "id": "ambiguousMethodCall",
        "de": `Der Aufruf ist mehrdeutig: Keine der folgenden Methoden passt besser zu den Parametern als die anderen: ${candidates}. Mit einem Cast eines Parameters kann man eine von ihnen auswählen.`,
        "en": `The call is ambiguous: none of these methods fits better to the arguments than the others: ${candidates}. Cast an argument to choose one of them.`,
        "fr": `L'appel est ambigu : aucune de ces méthodes ne correspond mieux aux arguments que les autres : ${candidates}. Utilisez un cast d'un argument pour choisir l'une d'entre elles.`,
    })

    static cantCallAbstractMethodOfBaseClass = (identifier: string) => le({
        "id": "cantCallAbstractMethodOfBaseClass",
        "de": "Die abstrakte Methode " + identifier + " der Oberklasse kann nicht aufgerufen werden.",
        "en": `Can't call abstract method ${identifier} of base class.`,
        "fr": `Impossible d'appeler la méthode abstraite ${identifier} de la classe de base.`,
    })

    static qualifiedSuperCanOnlyCallDefaultMethods = (interfaceIdentifier: string, identifier: string) => le({
        "id": "qualifiedSuperCanOnlyCallDefaultMethods",
        "de": `Mit ${interfaceIdentifier}.super können nur default-Methoden aufgerufen werden, ${identifier} ist keine default-Methode von ${interfaceIdentifier}.`,
        "en": `${interfaceIdentifier}.super can only call default methods, ${identifier} is no default method of ${interfaceIdentifier}.`,
        "fr": `${interfaceIdentifier}.super ne peut appeler que des méthodes par défaut, ${identifier} n'est pas une méthode par défaut de ${interfaceIdentifier}.`,
    })

    static qualifiedSuperNeedsDirectSuperinterface = (identifier: string) => le({
        "id": "qualifiedSuperNeedsDirectSuperinterface",
        "de": `${identifier}.super: ${identifier} muss ein Interface sein, das die Klasse (bzw. das Interface) direkt implementiert (bzw. erweitert).`,
        "en": `${identifier}.super: ${identifier} has to be an interface which the class directly implements (or the interface directly extends).`,
        "fr": `${identifier}.super : ${identifier} doit être une interface que la classe implémente directement (ou que l'interface étend directement).`,
    })

    static qualifiedSuperInStaticContext = (identifier: string) => le({
        "id": "qualifiedSuperInStaticContext",
        "de": `${identifier}.super kann nicht in einem statischen Kontext verwendet werden.`,
        "en": `${identifier}.super can't be used in a static context.`,
        "fr": `${identifier}.super ne peut pas être utilisé dans un contexte statique.`,
    })

    static assertCodeReachedNeedsStringParameter = () => le({
        "id": "assertCodeReachedNeedsStringParameter",
        "de": "Die Methode assertCodeReached benötigt genau einen konstanten Parameter vom Typ String.",
        "en": `Method assertCodeReached needs parameter of type String.`,
        "fr": `La méthode assertCodeReached nécessite exactement un paramètre constant de type String.`,
    })

    /**
     * class Lexer
     */

    static expectingEndOfCharConstant = () => le({
        "id": "expectingEndOfCharConstant",
        "de": "Das Ende der char-Konstante wird erwartet (').",
        "en": `Expecting end of char literal (').`,
        "fr": `Fin du littéral de caractère (') attendue.`,
    })

    static endOfLineInsideStringLiteral = () => le({
        "id": "endOfLineInsideStringLiteral",
        "de": 'Innerhalb einer String-Konstante wurde das Zeilenende erreicht.',
        "en": `End of line inside String literal.`,
        "fr": `Fin de ligne atteinte à l'intérieur du littéral de chaîne.`,
    })

    static endOfTextInsideStringLiteral = () => le({
        "id": "endOfTextInsideStringLiteral",
        "de": 'Innerhalb einer String-Konstante wurde das Textende erreicht.',
        "en": `End of text inside String literal.`,
        "fr": `Fin du texte atteinte à l'intérieur du littéral de chaîne.`,
    })

    static endOfTextInsideJavadocComment = () => le({
        "id": "endOfTextInsideJavadocComment",
        "de": "Innerhalb eines Mehrzeilenkommentars (/*... */) wurde das Dateiende erreicht.",
        "en": `End of text inside JavaDoc comment (/*... */).`,
        "fr": `Fin du texte atteinte à l'intérieur du commentaire JavaDoc (/*... */).`,
    })

    static charactersAfterMultilineStringLiteralStart = () => le({
        "id": "charactersAfterMultilineStringLiteralStart",
        "de": 'Eine Java-Multiline-Stringkonstante beginnt immer mit """ und einem nachfolgenden Zeilenumbruch. Alle nach """ folgenden Zeichen werden überlesen!',
        "en": `A multiline String-literal starts with """ followed by a line braek. Characters in between """ and line break are discarded.`,
        "fr": `Un littéral de chaîne multiligne commence toujours par """ suivi d'un saut de ligne. Tous les caractères après """ et le saut de ligne sont ignorés !`,
    })

    static unknownEscapeSequence = (hex: string) => le({
        "id": "unknownEscapeSequence",
        "de": 'Die Escape-Sequenz \\' + hex + ' gibt es nicht.',
        "en": `Unknown escape sequence \\${hex}`,
        "fr": `Séquence d'échappement inconnue \\${hex}.`,
    })

    static wrongFloatConstantBegin = () => le({
        "id": "wrongFloatConstantBegin",
        "de": "Eine float/double-Konstante darf nicht mit 0b oder 0x beginnen.",
        "en": `Float literals must not start with 0b or 0x.`,
        "fr": `Les littéraux float ne doivent pas commencer par 0b ou 0x.`,
    })

    static integerLiteralTooLarge = (literal: string, type: string) => le({
        "id": "integerLiteralTooLarge",
        "de": `Die Zahl ${literal} ist zu groß für den Datentyp ${type}.` + (type == "int" ? " Für long-Konstanten hängt man ein L an (z.B. 3000000000L)." : ""),
        "en": `Integer number too large for type ${type}: ${literal}` + (type == "int" ? ". Append L for a long literal (e.g. 3000000000L)." : ""),
        "fr": `Le nombre ${literal} est trop grand pour le type ${type}.` + (type == "int" ? " Ajoutez L pour un littéral long (p. ex. 3000000000L)." : ""),
    })

    static longLiteralNotExact = (literal: string) => le({
        "id": "longLiteralNotExact",
        "de": `Die Zahl ${literal} kann nicht exakt gespeichert werden: long-Werte sind in der Online-IDE nur bis 2^53 (ca. 9 * 10^15) genau.`,
        "en": `The number ${literal} can't be stored exactly: in the Online-IDE long values are exact only up to 2^53 (about 9 * 10^15).`,
        "fr": `Le nombre ${literal} ne peut pas être stocké exactement : dans l'Online-IDE, les valeurs long ne sont exactes que jusqu'à 2^53 (environ 9 * 10^15).`,
    })

    static floatingPointLiteralOutOfRange = (literal: string, type: string, tooLarge: boolean) => le({
        "id": "floatingPointLiteralOutOfRange",
        "de": `Die Zahl ${literal} ist ${tooLarge ? "zu groß" : "zu nahe bei 0"} für den Datentyp ${type}.`,
        "en": `Floating-point number too ${tooLarge ? "large" : "small"} for type ${type}: ${literal}`,
        "fr": `Le nombre ${literal} est ${tooLarge ? "trop grand" : "trop proche de 0"} pour le type ${type}.`,
    })

    static illegalDigitInNumberLiteral = (digit: string, kind: "octal" | "binary") => le({
        "id": "illegalDigitInNumberLiteral",
        "de": kind == "octal" ? `Eine Zahl, die mit 0 beginnt, ist eine Oktalzahl und darf die Ziffer ${digit} nicht enthalten.` : `Eine Binärzahl (0b...) darf die Ziffer ${digit} nicht enthalten.`,
        "en": kind == "octal" ? `A number starting with 0 is an octal literal and must not contain the digit ${digit}.` : `A binary literal (0b...) must not contain the digit ${digit}.`,
        "fr": kind == "octal" ? `Un nombre commençant par 0 est un littéral octal et ne doit pas contenir le chiffre ${digit}.` : `Un littéral binaire (0b...) ne doit pas contenir le chiffre ${digit}.`,
    })

    static digitsExpectedInNumberLiteral = () => le({
        "id": "digitsExpectedInNumberLiteral",
        "de": "Hier fehlen Ziffern (z.B. nach 0x, 0b oder nach dem e des Exponenten).",
        "en": `Digits expected (e.g. after 0x, 0b or after the e of the exponent).`,
        "fr": `Chiffres attendus (p. ex. après 0x, 0b ou après le e de l'exposant).`,
    })

    static illegalUnderscoreInNumberLiteral = () => le({
        "id": "illegalUnderscoreInNumberLiteral",
        "de": "In Zahlen dürfen Unterstriche nur zwischen zwei Ziffern stehen (z.B. 1_000_000).",
        "en": `Underscores in numbers are only allowed between digits (e.g. 1_000_000).`,
        "fr": `Dans les nombres, les traits de soulignement ne sont autorisés qu'entre deux chiffres (p. ex. 1_000_000).`,
    })

    /**
     * class Parser
     */

    static importStatementMustStartWithIdentifier = () => le({
        "id": "importStatementMustStartWithIdentifier",
        "de": "Nach dem Schlüsselwort 'import' wird der Bezeichner eines packages erwartet.",
        "en": `Import statement must start with identifier.`,
        "fr": `L'instruction import doit commencer par un identifiant.`,
    })

    static importStatementCannotHaveMultipleWildcards = () => le({
        "id": "importStatementCannotHaveMultipleWildcards",
        "de": "In einer import-Anweisung darf höchstens ein Sternchen (*) vorkommen.",
        "en": `Import statement can't have multiple wildcards (*).`,
        "fr": `L'instruction import ne peut pas avoir plusieurs jokers (*).`,
    })

    static identifierOrAsteriskExpectedInImportStatement = () => le({
        "id": "identifierOrAsteriskExpectedInImportStatement",
        "de": "Nach dem Bezeichner des packages wird entweder ein Bezeichner (für eine Klasse oder ein Unterpackage) oder ein Sternchen (*) erwartet.",
        "en": `Identifier or asterisk expected in import statement.`,
        "fr": `Un identifiant ou un astérisque est attendu dans l'instruction import.`,
    })


    static unexpectedToken = (token: string) => le({
        "id": "unexpectedToken",
        "de": "Mit dem Token " + token + " kann der Compiler nichts anfangen.",
        "en": `Unexpected token: ${token}`,
        "fr": `Jeton inattendu : ${token}.`,
    })

    static superCallInsideConstructorAfterFirstStatement = () => le({
        "id": "superCallInsideConstructorAfterFirstStatement",
        "de":"Der Aufruf des Konstruktors der Oberklasse mit super(...) kann nur als erste Anweisung im Konstruktor erfolgen.",
        "en": "Call to constructors base class via super(...) must be first statement in constructor.",
        "fr": "L'appel au constructeur de la classe de base via super(...) doit être la première instruction du constructeur."
    })

    static thisCallInsideConstructorAfterFirstStatement = () => le({
        "id": "thisCallInsideConstructorAfterFirstStatement",
        "de":"Der Aufruf eines anderen Konstruktors mit this(...) kann nur als erste Anweisung im Konstruktor erfolgen.",
        "en": "Call to other constructors of this class via this(...) must be the first statement in a constructor.",
        "fr": "L'appel à d'autres constructeurs de cette classe via this(...) doit être la première instruction d'un constructeur."
    })

    static fieldDefinitionDoesntStartWithGenericParamter = () => le({
        "id": "fieldDefinitionDoesntStartWithGenericParamter",
        "de": "Vor Attributen kann keine Definition generischer Parameter stehen.",
        "en": `Field definition mustn't start with generic parameter definition.`,
        "fr": `La définition de champ ne doit pas commencer par une définition de paramètre générique.`,
    })

    static methodDeclarationWithoutReturnType = (identifier: string) => le({
        "id": "methodDeclarationWithoutReturnType",
        "de": `Bei der Deklaration der methode ${identifier} fehlt der Rückgabedatentyp. Falls die Methode keinen Wert zurückgibt, muss vor dem Bezeichner ${identifier} der Typ void stehen.`,
        "en": `Declaration of method ${identifier} is missing a return type. If this method doesn't return a value then precede ${identifier} with type void.`,
        "fr": `La déclaration de la méthode ${identifier} manque un type de retour. Si cette méthode ne retourne pas de valeur, le type void doit précéder l'identifiant ${identifier}.`,
    })

    static multipleVisibilityModifiers = (modifiers: string) => le({
        "id": "multipleVisibilityModifiers",
        "de": `Es ist nicht zulässig, mehrere visibility-modifiers gleichzeitig zu setzen (hier: ${modifiers}).`,
        "en": `More than one visibility modifier found: ${modifiers}`,
        "fr": `Plusieurs modificateurs de visibilité trouvés : ${modifiers}.`,
    })

    static noSemicolonAsMethodBody = () => le({
        "id": "noSemicolonAsMethodBody",
        "de": `Diese Methode ist nicht abstrakt, daher ist ein Strichpunkt hier nicht zulässig.`,
        "en": `This method is not abstract, therefore no semicolon is expected here.`,
        "fr": `Cette méthode n'est pas abstraite, par conséquent aucun point-virgule n'est attendu ici.`,
    })

    static abstractMethodOnlyInAbstractClass = () => le({
        "id": "abstractMethodOnlyInAbstractClass",
        "de": `Eine abstrakte Methode ist nur in einer abstrakten Klasse zulässig.`,
        "en": `You can't have abstract methods in non-abstract classes.`,
        "fr": `Vous ne pouvez pas avoir de méthodes abstraites dans des classes non abstraites.`,
    })

    static methodNeedsMethodBody = (methodidentifier: string) => le({
        "id": "methodNeedsMethodBody",
        'de': `Die Methode ${methodidentifier} braucht hier noch einen Methodenrumpf, d.h. sie braucht Anweisungen, die in { ... } eingeschlossen sind.`,
        'en': `Method ${methodidentifier} needs a body here, i.e. it needs statements enclosed in { ... }.`
    });
    

    /**
     * 
     * class TermParser
     */

    static useOfStringWithSmallLetterAsIdentifier = () => le({
        "id": "useOfStringWithSmallLetterAsIdentifier",
        "de": "Der Bezeichner String mit kleinem Anfangsbuchstaben ist nicht zulässig. Vermutlich wolltest du die Klasse \"String\" verwenden.",
        "en": `Identifier String with small letter is not allowed. Probably you wanted to use String-class "String".`,
        "fr": `L'identifiant String avec une petite lettre n'est pas autorisé. Vous vouliez probablement utiliser la classe String "String".`,
    })

    static upperCaseStringQuickfixMessage = () => lm({
        'de': `Ersetze string durch String`,
        'en': `Replace string with String`,
        'fr': `Remplacer string par String`,
    });
    

    /**
     * class StatementParser
     */

    static loopOverEmptyStatement = () => le({
        "id": "loopOverEmptyStatement",
        "de": "Hier wird eine leere Anweisung (; oder {  }) wiederholt.",
        "en": `Loop over empty statement (; or {  }).`,
        "fr": `Boucle sur une instruction vide (; ou {  }).`,
    })

    static noMethodDeclarationAllowedHere = () => le({
        "id": "noMethodDeclarationAllowedHere",
        "de": "Hier ist keine Methodendeklaration möglich.",
        "en": "No method declaration allowed here.",
        "fr": "Aucune déclaration de méthode n'est autorisée ici."
    })

    static constantMissingInCaseStatement = () => le({
        "id": "constantMissingInCaseStatement",
        "de": "In diesem Case-Block fehlt zwischen case und dem Doppelpunkt die Konstante.",
        "en": `Constant missing between case and colon.`,
        "fr": `Constante manquante entre case et le deux-points.`,
    })

    static caseKeywordMissing = () => le({
        "id": "caseKeywordMissing",
        "de": "Vor diesem Zweig der switch-Anweisung fehlt das Schlüsselwort case.",
        "en": `Keyword case is missing before this switch label.`,
        "fr": `Le mot-clé case manque devant cette étiquette switch.`,
    })

    static duplicateDefaultLabel = () => le({
        "id": "duplicateDefaultLabel",
        "de": "Eine switch-Anweisung darf höchstens einen default-Block enthalten.",
        "en": `A switch statement must not contain more than one default label.`,
        "fr": `Une instruction switch ne peut pas contenir plus d'une étiquette default.`,
    })

    static mixedSwitchLabelKinds = () => le({
        "id": "mixedSwitchLabelKinds",
        "de": "In einem switch dürfen nicht gleichzeitig Zweige der Form case ... : und case ... -> vorkommen.",
        "en": `A switch must not contain both case ... : and case ... -> labels.`,
        "fr": `Un switch ne peut pas contenir à la fois des étiquettes case ... : et case ... ->.`,
    })

    static yieldOutsideOfSwitchExpression = () => le({
        "id": "yieldOutsideOfSwitchExpression",
        "de": "yield darf nur innerhalb eines switch-Ausdrucks stehen (z.B. int x = switch(a) { case 1 -> { yield 10; } default -> 0; };).",
        "en": `yield is only allowed inside a switch expression (e.g. int x = switch(a) { case 1 -> { yield 10; } default -> 0; };).`,
        "fr": `yield n'est autorisé qu'à l'intérieur d'une expression switch (p. ex. int x = switch(a) { case 1 -> { yield 10; } default -> 0; };).`,
    })

    static jumpOutOfSwitchExpression = (keyword: string) => le({
        "id": "jumpOutOfSwitchExpression",
        "de": `${keyword} darf einen switch-Ausdruck nicht verlassen. Ein Zweig eines switch-Ausdrucks endet mit yield oder throw.`,
        "en": `${keyword} must not leave a switch expression. A branch of a switch expression ends with yield or throw.`,
        "fr": `${keyword} ne doit pas quitter une expression switch. Une branche d'une expression switch se termine par yield ou throw.`,
    })

    static switchExpressionBranchWithoutValue = () => le({
        "id": "switchExpressionBranchWithoutValue",
        "de": "Dieser Zweig des switch-Ausdrucks kann enden, ohne einen Wert zu liefern: Es fehlt yield (oder throw).",
        "en": `This branch of the switch expression may complete without providing a value: yield (or throw) is missing.`,
        "fr": `Cette branche de l'expression switch peut se terminer sans fournir de valeur : yield (ou throw) manque.`,
    })

    static switchExpressionValueExpected = () => le({
        "id": "switchExpressionValueExpected",
        "de": "Ein switch-Ausdruck muss hier einen Wert liefern, die Methode hat aber den Rückgabetyp void.",
        "en": `A switch expression has to provide a value here, but the method's return type is void.`,
        "fr": `Une expression switch doit fournir une valeur ici, mais le type de retour de la méthode est void.`,
    })

    static switchNotExhaustive = (isExpression: boolean) => le({
        "id": "switchNotExhaustive",
        "de": `${isExpression ? "Der switch-Ausdruck" : "Diese switch-Anweisung (mit Pattern oder case null)"} deckt nicht alle möglichen Werte ab. Ergänze einen default-Zweig${isExpression ? " (bei enums: oder Zweige für alle Konstanten)" : ""}.`,
        "en": `${isExpression ? "The switch expression" : "This switch statement (with patterns or case null)"} does not cover all possible values. Add a default label${isExpression ? " (for enums: or labels for all constants)" : ""}.`,
        "fr": `${isExpression ? "L'expression switch" : "Cette instruction switch (avec motifs ou case null)"} ne couvre pas toutes les valeurs possibles. Ajoutez une étiquette default${isExpression ? " (pour les enums : ou des étiquettes pour toutes les constantes)" : ""}.`,
    })

    static caseLabelDominated = (line: number) => le({
        "id": "caseLabelDominated",
        "de": `Dieser case-Zweig wird nie erreicht: Der Zweig in Zeile ${line} deckt schon alle seine Werte ab.`,
        "en": `This case label is never reached: the label in line ${line} already covers all of its values.`,
        "fr": `Cette étiquette case n'est jamais atteinte : l'étiquette de la ligne ${line} couvre déjà toutes ses valeurs.`,
    })

    static patternTypeNotCompatible = (selectorType: string, patternType: string) => le({
        "id": "patternTypeNotCompatible",
        "de": `Ein Wert vom Typ ${selectorType} kann nie vom Typ ${patternType} sein.` + (["int", "char", "byte", "short"].includes(selectorType) ? " Pattern (case Typ bezeichner) sind nur bei switch über Objekte möglich." : ""),
        "en": `A value of type ${selectorType} can never be of type ${patternType}.` + (["int", "char", "byte", "short"].includes(selectorType) ? " Patterns (case Type identifier) are only possible in switches over objects." : ""),
        "fr": `Une valeur de type ${selectorType} ne peut jamais être de type ${patternType}.` + (["int", "char", "byte", "short"].includes(selectorType) ? " Les motifs (case Type identifiant) ne sont possibles que dans un switch sur des objets." : ""),
    })

    static fallThroughIntoPattern = () => le({
        "id": "fallThroughIntoPattern",
        "de": "Der vorhergehende case-Zweig kann in diesen Zweig mit Pattern hineinlaufen (dann hätte die Pattern-Variable keinen Wert): Beende ihn mit break, return, yield oder throw.",
        "en": `The preceding case label can fall through into this label with a pattern (the pattern variable would have no value then): end it with break, return, yield or throw.`,
        "fr": `L'étiquette case précédente peut se poursuivre dans cette étiquette avec motif (la variable du motif n'aurait alors pas de valeur) : terminez-la par break, return, yield ou throw.`,
    })

    static varNotAllowedInPattern = () => le({
        "id": "varNotAllowedInPattern",
        "de": "In einem case-Pattern muss ein Datentyp stehen, var ist hier nicht erlaubt.",
        "en": `A case pattern needs a type, var is not allowed here.`,
        "fr": `Un motif case nécessite un type, var n'est pas autorisé ici.`,
    })

    static statementOrBlockExpected = () => le({
        "id": "statementOrBlockExpected",
        "de": "Hier wird eine Anweisung oder ein Anweisungsblock (in geschweiften Klammern) erwartet.",
        "en": `Statement or block-Statement in curly braces { ... } expected.`,
        "fr": `Instruction ou bloc d'instructions entre accolades { ... } attendu.`,
    })

    static wrongSyntaxAfterKeywordNew = () => le({
        "id": "wrongSyntaxAfterKeywordNew",
        "de": "Es wird die Syntax new Klasse(Parameter...), new Typ[ArrayLänge]..., new Klasse(Parameter...) { Klassenrumpf } oder new Interface() { Klassenrumpf } (anonyme Klasse) erwartet.",
        "en": `Keyword new has syntax new Class(parameters...), new ArrayType[length], new Class(parameters...) { class body } or new Interface() { class body } (anonymous class).`,
        "fr": `Le mot-clé new a la syntaxe new Classe(paramètres...), new TypeTableau[longueur], new Classe(paramètres...) { corps de classe } ou new Interface() { corps de classe } (classe anonyme).`,
    })

    static secondOperandExpected = (operator: string) => le({
        "id": "secondOperandExpected",
        "de": "Rechts vom binären Operator " + operator + " wird ein zweiter Operand erwartet.",
        "en": `Expecting second Operand on right side of binary operator ${operator}.`,
        "fr": `Deuxième opérande attendue à droite de l'opérateur binaire ${operator}.`,
    })

    static dotOperatorNotExpected = () => le({
        "id": "dotOperatorNotExpected",
        "de": "Der Punkt-Operator wird hier nicht erwartet.",
        "en": `Dot operator (.) not expected`,
        "fr": `Opérateur point (.) non attendu.`,
    })

    static squareBracketExpected = () => le({
        "id": "squareBracketExpected",
        "de": "[ oder [] erwartet.",
        "en": `[ or [] expected`,
        "fr": `[ ou [] attendu.`,
    })

    static firstArrayDimensionMustNotBeZero = () => le({
        "id": "firstArrayDimensionMustNotBeZero",
        "de": "Die Länge der ersten Array-Dimension darf nicht 0 sein.",
        "en": `Length of first array dimension must not be 0.`,
        "fr": `La longueur de la première dimension du tableau ne doit pas être 0.`,
    })

    static arrayLengthAfterDimensionWithoutLength = () => le({
        "id": "arrayLengthAfterDimensionWithoutLength",
        "de": "Nach einer Array-Dimension ohne Länge ([]) darf keine Dimension mit Länge mehr folgen.",
        "en": `An array dimension with length can't follow a dimension without length ([]).`,
        "fr": `Une dimension de tableau avec longueur ne peut pas suivre une dimension sans longueur ([]).`,
    })

    /**
     * class TokenIterator
     */

    static expectedOtherToken = (expected: string, actual: string) => le({
        "id": "expectedOtherToken",
        "de": `Erwartet wird: ${expected} - Gefunden wurde: ${actual}`,
        "en": `Expected token: ${expected} - Found: ${actual}`,
        "fr": `Jeton attendu : ${expected} - Trouvé : ${actual}`,
    })

    static expectedOtherTokens = (expected: string, actual: string) => le({
        "id": "expectedOtherTokens",
        "de": `Erwartet wird eines der Token: ${expected} - Gefunden wurde: ${actual}`,
        "en": `Expected tokens: ${expected} - Found: ${actual}`,
        "fr": `Jetons attendus : ${expected} - Trouvé : ${actual}`,
    })

    static insertSemicolonHere = () => lm({
        "de": `Strichpunkt hier einfügen`,
        "en": `Insert semicolon here`,
        "fr": `Insérer un point-virgule ici`,
    })

    static semicolonExpected = (found: string) => le({
        "id": "semicolonExpected",
        "de": `Erwartet wird ein Strichpunkt (Semicolon). Gefunden wurde: ${found}`,
        "en": `Semicolon (;) expected. Found: ${found}`,
        "fr": `Point-virgule (;) attendu. Trouvé : ${found}.`,
    })

    static typeExpected = (found: string) => le({
        "id": "typeExpected",
        "de": `Erwartet wird ein Datentyp. Gefunden wurde: ${found}`,
        "en": `Data type expected. Found: ${found}`,
        "fr": `Type de données attendu. Trouvé : ${found}.`,
    })

    static identifierExpected = (found: string) => le({
        "id": "identifierExpected",
        "de": `Erwartet wird ein Bezeichner (engl.: 'identifier'), d.h. der Name einer Klasse, Variable, ... . Gefunden wurde: ${found}`,
        "en": `Identifier (that is: name of variable, class, ...) expected. Found: ${found}`,
        "fr": `Identifiant (c'est-à-dire : nom de variable, de classe, ...) attendu. Trouvé : ${found}.`,
    })

    /**
     * TypeResolver
    */

    static importedTypesNotFound = (importedTypes: string) => le({
        "id": "importedTypesNotFound",
        "de": `Die importierten Typen ${importedTypes} konnten nicht gefunden werden.`,
        "en": `Imported types ${importedTypes} not found.`,
        "fr": `Les types importés ${importedTypes} n'ont pas été trouvés.`,
    })

    static multipleFieldsWithSameIdentifier = (signature: string, otherLineNumber: number) => le({
        "id": "multipleFieldsWithSameIdentifier",
        "de": `Es gibt in dieser Klasse/diesem enum ein weiteres Attribut mit dem Bezeichner ${signature} in Zeile ${otherLineNumber}.`,
        "en": `There's another field with signature ${signature} in this class/this enum (line ${otherLineNumber}).`,
        "fr": `Il existe un autre champ avec la signature ${signature} dans cette classe/cet enum (ligne ${otherLineNumber}).`,
    })

    static multipleMethodsWithSameSignature = (signature: string, otherLineNumber: number) => le({
        "id": "multipleMethodsWithSameSignature",
        "de": `Es gibt in dieser Klasse/diesem Interface/diesem enum eine weitere Methode mit der Signatur ${signature} in Zeile ${otherLineNumber}.`,
        "en": `There's another method for this class/interface/enum with signature ${signature} in line ${otherLineNumber}.`,
        "fr": `Il existe une autre méthode pour cette classe/interface/enum avec la signature ${signature} à la ligne ${otherLineNumber}.`,
    })

    static typenameAlreadyInUse = (name: string, otherPosition: IRange, otherFilename: string) => le({
        "id": "typenameAlreadyInUse",
        "de": `Es gibt einen weiteren Datentyp mit Bezeichner ${name}. Er findet sich in der Datei ${otherFilename} in Zeile ${otherPosition.startLineNumber}.`,
        "en": `Identifier ${name} for this type is already in use. See File ${otherFilename}, line ${otherPosition.startLineNumber}.`,
        "fr": `L'identifiant ${name} pour ce type est déjà utilisé. Voir le fichier ${otherFilename}, ligne ${otherPosition.startLineNumber}.`,
    })

    static typenameUsedInLibrary = (name: string) => le({
        "id": "typenameUsedInLibrary",
        "de":`Es gibt in der API bereits einen Typ (Klasse/Interface/Enum) mit dem Bezeichner ${name}.`,
        "en": `Identifier ${name} is already used in the API.`,
        "fr": `L'identifiant ${name} est déjà utilisé dans l'API.`,
    })

    static typeIsNotGeneric = (type: string) => le({
        "id": "typeIsNotGeneric",
        "de": `Der Datentyp ${type} ist nicht generisch, daher können keine Typparameter in <...> angegeben werden.`,
        "en": `Type ${type} is not generic, therefore type parameters in <...> are not possible.`,
        "fr": `Le type de données ${type} n'est pas générique, par conséquent, les paramètres de type entre <...> ne sont pas possibles.`,
    })

    static genericTypeWithNonGenericReference = (type: string) => le({
        "id": "genericTypeWithNonGenericReference",
        "de": `Der Datentyp ${type} ist generisch, wird hier aber in nicht-generischer Art gebraucht. Es sollten die Werte der generischen Typparameter in <...> angegeben werden.`,
        "en": `Type ${type} is generic, but used in a non-generic way here. You should add type parameter values in <...>.`,
        "fr": `Le type ${type} est générique, mais il est utilisé de manière non générique ici. Vous devriez ajouter les valeurs des paramètres de type entre <...>.`,
    })

    static wrongNumberOfGenericParameters = (type: string, expected: number, actual: number) => le({
        "id": "wrongNumberOfGenericParameters",
        "de": `Der Datentyp ${type} hat ${expected} generische Parameter, hier werden aber ${actual} konkrete Datentypen dafür angegeben.`,
        "en": `Type ${type} has ${expected} generic parameters. Found: ${actual} types.`,
        "fr": `Le type ${type} a ${expected} paramètres génériques, mais ${actual} types concrets sont spécifiés ici.`,
    })

    static noPrimitiveTypeForGenericParameter = (type: string) => le({
        "id": "noPrimitiveTypeForGenericParameter",
        "de": `Als konkreter Typ für einen generischen Typparameter kann kein primitiver Datentyp (hier: ${type}) verwendet werden.`
        ,
        "en": `Can't use primitive Type ${type} for generic parameter.`,
        "fr": `Un type de données primitif (ici : ${type}) ne peut pas être utilisé comme type concret pour un paramètre de type générique.`,
    })

    static actualGenericParameterNotSpecified = (typeIdentifier: string, genericParameterIdentifier: string) => le({
        "id": "actualGenericParameterNotSpecified",
        "de": `Für den generischen Parameter ${genericParameterIdentifier} der Klasse/des Interfaces ${typeIdentifier} muss ein konkreter Typ angegeben werden.`,
        "en": `Actual Type missing for generic Parameter ${genericParameterIdentifier} of class/interface ${typeIdentifier}.`,
        "fr": `Le type réel est manquant pour le paramètre générique ${genericParameterIdentifier} de la classe/interface ${typeIdentifier}.`,
    })

    static cantReplaceGenericParamterBy = (genericParameter: string, replacedBy: string) => le({
        "id": "cantReplaceGenericParamterBy",
        "de": `Der generische Typparameter ${genericParameter} kann nicht durch den Typ ${replacedBy} ersetzt werden.`,
        "en": `Can't replace generic typeparameter ${genericParameter} with type ${replacedBy}.`,
        "fr": `Impossible de remplacer le paramètre de type générique ${genericParameter} par le type ${replacedBy}.`,
    })


    static onlyClassesOrInterfacesAsUpperBounds = () => le({
        "id": "onlyClassesOrInterfacesAsUpperBounds",
        "de": `Nur Klassen und Interfaces können als upper bound für einen generischen Typparameter verwendet werden.`,
        "en": `Only classes and interfaces can be used as upper bound for generic parameter.`,
        "fr": `Seules les classes et les interfaces peuvent être utilisées comme borne supérieure pour un paramètre générique.`,
    })

    static onlyClassesOrInterfacesAsLowerBounds = () => le({
        "id": "onlyClassesOrInterfacesAsLowerBounds",
        "de": `Nur Klassen, Interfaces, Enums und generische Typparameter können als lower bound für einen generischen Typparameter verwendet werden.`
        ,
        "en": `Only classes, interfaces, enums and generic type parameters can be used as lower bound for generic parameter.`,
        "fr": `Seules les classes, les interfaces, les énumérations et les paramètres de type génériques peuvent être utilisés comme borne inférieure pour un paramètre générique.`,
    })

    static cyclicTypeParameterBounds = (identifier: string) => le({
        "id": "cyclicTypeParameterBounds",
        "de": `Der Typparameter ${identifier} darf nicht (auch nicht indirekt) durch sich selbst beschränkt sein.`,
        "en": `Type parameter ${identifier} must not be bounded by itself (not even indirectly).`,
        "fr": `Le paramètre de type ${identifier} ne peut pas être borné par lui-même (même indirectement).`,
    })

    static typeParameterWithSuperBound = () => le({
        "id": "typeParameterWithSuperBound",
        "de": `Ein Typparameter kann nur mit extends beschränkt werden. super ist nur bei Wildcards möglich (z. B. List<? super Integer>).`,
        "en": `A type parameter can only be bounded with extends. super is only possible for wildcards (e.g. List<? super Integer>).`,
        "fr": `Un paramètre de type ne peut être borné qu'avec extends. super n'est possible que pour les jokers (p. ex. List<? super Integer>).`,
    })

    static wildcardWithSeveralBounds = () => le({
        "id": "wildcardWithSeveralBounds",
        "de": `Eine Wildcard kann nur eine Schranke haben (? extends X oder ? super X).`,
        "en": `A wildcard can only have one bound (? extends X or ? super X).`,
        "fr": `Un joker ne peut avoir qu'une seule borne (? extends X ou ? super X).`,
    })

    static wildcardAsTypeArgumentOfMethod = () => le({
        "id": "wildcardAsTypeArgumentOfMethod",
        "de": `Die Typargumente eines Methodenaufrufs (z. B. Util.<String>methode()) können keine Wildcards (?) sein.`,
        "en": `The type arguments of a method call (e.g. Util.<String>method()) can't be wildcards (?).`,
        "fr": `Les arguments de type d'un appel de méthode (p. ex. Util.<String>methode()) ne peuvent pas être des jokers (?).`,
    })

    static wrongNumberOfTypeArgumentsOfMethod = (method: string, expected: number, actual: number) => le({
        "id": "wrongNumberOfTypeArgumentsOfMethod",
        "de": `Die Methode ${method} hat ${expected} Typparameter, angegeben sind aber ${actual} Typargumente.`,
        "en": `Method ${method} has ${expected} type parameters, but ${actual} type arguments are given.`,
        "fr": `La méthode ${method} a ${expected} paramètres de type, mais ${actual} arguments de type sont donnés.`,
    })

    static wildcardOnlyAsTypeArgument = () => le({
        "id": "wildcardOnlyAsTypeArgument",
        "de": `Eine Wildcard (?) ist nur als Typargument möglich, z. B. List<?>.`,
        "en": `A wildcard (?) is only possible as type argument, e.g. List<?>.`,
        "fr": `Un joker (?) n'est possible que comme argument de type, p. ex. List<?>.`,
    })

    static wildcardParameterOnlyAcceptsNull = (type: string, method: string) => le({
        "id": "wildcardParameterOnlyAcceptsNull",
        "de": `Bei einem Objekt vom Typ ${type} kann der Methode ${method} nur null übergeben werden, denn der genaue Typ hinter der Wildcard (?) ist nicht bekannt.`,
        "en": `On an object of type ${type} only null can be passed to method ${method}, because the exact type behind the wildcard (?) is unknown.`,
        "fr": `Sur un objet de type ${type}, seul null peut être passé à la méthode ${method}, car le type exact derrière le joker (?) est inconnu.`,
    })

    static afterExtendsClassNeeded = () => le({
        "id": "afterExtendsClassNeeded",
        "de": `Hinter extends muss eine Klasse stehen.`,
        "en": `After extends a class identifier is needed.`,
        "fr": `Un identifiant de classe est nécessaire après extends.`,
    })

    static onlyInterfacesAfterImplements = () => le({
        "id": "onlyInterfacesAfterImplements",
        "de": `Hinter implements können nur Interfaces stehen.`,
        "en": `Only interface identifiers are allowed after implements.`,
        "fr": `Seuls les identifiants d'interface sont autorisés après implements.`,
    })

    static onlyInterfacesAfterExtends = () => le({
        "id": "onlyInterfacesAfterExtends",
        "de": `Hinter extends können nur Interfaces stehen.`,
        "en": `Only interface identifiers are allowed after extends.`,
        "fr": `Seuls les identifiants d'interface sont autorisés après extends.`,
    })

    static typeParameterInStaticContext = (identifier: string) => le({
        "id": "typeParameterInStaticContext",
        "de": `Der generische Typparameter ${identifier} kann nicht in einem statischen Kontext (statisches Attribut, statische Methode, statischer Initialisierungsblock, statische innere Klasse) verwendet werden.`,
        "en": `Generic type parameter ${identifier} cannot be referenced from a static context (static field, static method, static initializer, static nested class).`,
        "fr": `Le paramètre de type générique ${identifier} ne peut pas être utilisé dans un contexte statique (attribut statique, méthode statique, bloc d'initialisation statique, classe imbriquée statique).`,
    })

    static typeNotDefined = (type: string) => le({
        "id": "typeNotDefined",
        "de": `Der Datentyp ${type} ist hier nicht definiert.`,
        "en": `Type ${type} is not defined here.`,
        "fr": `Le type de données ${type} n'est pas défini ici.`,
    })

    static typeHasNoSubtype = (type: string, subtype: string) => le({
        "id": "typeHasNoSubtype",
        "de": `Der Datentyp ${type} hat keinen Unterdatentyp ${subtype}.`,
        "en": `Type ${type} has no subtype ${subtype}.`,
        "fr": `Le type ${type} n'a pas de sous-type ${subtype}.`,
    })

    static staticTypeOfParameterizedType = (parameterizedType: string, type: string, declaration: string) => le({
        "id": "staticTypeOfParameterizedType",
        "de": `${type} ist keine nicht-statische innere Klasse und kann daher nicht über den parametrisierten Typ ${parameterizedType} angesprochen werden. Schreibe ${declaration}.${type}.`,
        "en": `${type} is no non-static inner class, so it can't be selected from the parameterized type ${parameterizedType}. Write ${declaration}.${type}.`,
        "fr": `${type} n'est pas une classe interne non statique et ne peut donc pas être sélectionné à partir du type paramétré ${parameterizedType}. Écris ${declaration}.${type}.`,
    })

    static typeIsNotVisible = (type: string) => le({
        "id": "typeIsNotVisible",
        "de": `Der Datentyp ${type} ist an dieser Stelle nicht sichtbar, da er nicht die Sichtbarkeit public besitzt.`,
        "en": `Type ${type} is not visible here.`,
        "fr": `Le type ${type} n'est pas visible ici.`,
    })

    static cantExtendFinalClass = () => le({
        "id": "cantExtendFinalClass",
        "de":`Von einer final class können keine Unterklassen gebildet werden.`,
        "en": `You can't subclass a final class.`,
        "fr": `Vous ne pouvez pas créer de sous-classe à partir d'une classe finale.`,
    })

    /**
     * class JavaClass
     */
    static abstractMethodsNotImplemented = (identifier: string, methods: string) => le({
        "id": "abstractMethodsNotImplemented",
        "de":"Die Klasse " + identifier + " muss noch folgende Methoden ihrer abstrakten Oberklassen implementieren: " + methods,
        "en": "Class " + identifier + " has to implement methods of it's abstract base class: " + methods,
        "fr": `La classe ${identifier} doit encore implémenter les méthodes suivantes de ses classes de base abstraites : ${methods}.`,
    })

    static enumConstantMustImplementAbstractMethods = (constant: string, methods: string) => le({
        "id": "enumConstantMustImplementAbstractMethods",
        "de": `Die Enum-Konstante ${constant} muss in ihrem Rumpf { ... } folgende abstrakte Methoden implementieren: ${methods}`,
        "en": `Enum constant ${constant} has to implement these abstract methods in its body { ... }: ${methods}`,
        "fr": `La constante d'énumération ${constant} doit implémenter les méthodes abstraites suivantes dans son corps { ... } : ${methods}`,
    })

    static interfaceMethodsNotImplemented = (identifier: string, interf: string, methods: string) => le({
        "id": "interfaceMethodsNotImplemented",
        "de": "Die Klasse " + identifier + " muss noch folgende Methoden des Interfaces " + interf + "implementieren: " + methods,
        "en": "Class " + identifier + " has to implement methods of interface " + interf + ": " + methods,
        "fr": `La classe ${identifier} doit encore implémenter les méthodes suivantes de l'interface ${interf} : ${methods}.`,
    })

    static methodOverridesFinalMethod = (identifier: string, baseClass: string) => le({
        "id": "methodOverridesFinalMethod",
        "de": `Die Methode ${identifier} überschreibt eine als final gekennzeichnete Methode der Oberklasse ${baseClass}.`,
        "en": `Method ${identifier} overrides final method of base class ${baseClass}.`,
        "fr": `La méthode ${identifier} surcharge une méthode marquée comme finale de la classe de base ${baseClass}.`,
    })

    static overridingMethodHasIncompatibleReturnType = (signature: string, baseClass: string, returnType: string, baseReturnType: string) => le({
        "id": "overridingMethodHasIncompatibleReturnType",
        "de": `Die Methode ${signature} kann die Methode mit gleicher Signatur der Oberklasse ${baseClass} nicht überschreiben, da ihr Rückgabetyp ${returnType} nicht zum Rückgabetyp ${baseReturnType} der Methode in ${baseClass} passt. Der Rückgabetyp muss gleich sein oder - bei Objekttypen - ein Untertyp davon.`,
        "en": `Method ${signature} can't override the method with identical signature of base class ${baseClass} because its return type ${returnType} is not compatible with return type ${baseReturnType} of the method in ${baseClass}. The return type has to be identical or - for reference types - a subtype of it.`,
        "fr": `La méthode ${signature} ne peut pas redéfinir la méthode de même signature de la classe de base ${baseClass}, car son type de retour ${returnType} n'est pas compatible avec le type de retour ${baseReturnType} de la méthode dans ${baseClass}. Le type de retour doit être identique ou - pour les types référence - un sous-type de celui-ci.`,
    })

    static overrideAnnotationNotNecessary = (identifier: string) => le({
        "id": "overrideAnnotationNotNecessary",
        "de": `Die Methode ${identifier} überschreibt keine Methode mit gleicher Signatur einer Oberklasse, daher ist die @Override-Annotation unnötig.`,
        "en": `Method ${identifier} doesn't override a method with identical signature in base class, therefore @Override is not necessary here.`,
        "fr": `La méthode ${identifier} ne surcharge aucune méthode avec une signature identique dans une classe de base, par conséquent l'annotation @Override est inutile ici.`,
    })

    /**
     * class TypeVariable
     */
    static parameterNotDefined = (identifier: string) => le({
        "id": "parameterNotDefined",
        "de": `Der generische Parameter ${identifier} ist bei diesem Methodenaufruf unbestimmt.`,
        "en": `Generic parameter ${identifier} is not bound in this method invocation.`,
        "fr": `Le paramètre générique ${identifier} n'est pas lié dans cet appel de méthode.`,
    })

    static parameterContradictoryBound = (identifier: string, bounds: string) => le({
        "id": "parameterContradictoryBound",
        "de": `Der generische Parameter ${identifier} hat bei diesem Methodenaufruf widersprüchliche Ausprägungen: ${bounds}`,
        "en": `Generic parameter ${identifier} is bound in a contradictory way in this method call: ${bounds}`,
        "fr": `Le paramètre générique ${identifier} est lié de manière contradictoire dans cet appel de méthode : ${bounds}`,
    })

    static typeArgumentDoesNotFitBound = (type: string, typeParameterDeclaration: string) => le({
        "id": "typeArgumentDoesNotFitBound",
        "de": `Der Typ ${type} passt nicht zur Schranke ${typeParameterDeclaration}.`,
        "en": `Type ${type} does not fit the bound ${typeParameterDeclaration}.`,
        "fr": `Le type ${type} ne respecte pas la borne ${typeParameterDeclaration}.`,
    })

    /**
     * class CycleFinder
     */
    static cycleInInheritenceHierarchy = (cycle: string) => le({
        "id": "cycleInInheritenceHierarchy",
        "de": `In der Vererbungshierarchie gibt es einen Zyklus: ${cycle}. Daher kann leider nicht weiterkompiliert werden.`,
        "en": `There's a inheritence-cycle: ${cycle}   ... => compilation had to be cancelled.`,
        "fr": `Il y a un cycle d'héritage : ${cycle} ... => la compilation a dû être annulée.`,
    })

    /**
     * Program
     */
    static internalError = () => le({
        "id": "internalError",
        "de": `Interner Fehler, siehe Konsolenausgabe des Browsers`,
        "en": `Internal error, see browser console output`,
        "fr": `Erreur interne, voir la sortie de la console du navigateur`,
    })



    /**
     * class Executable
     */

    static cyclicReferencesAmongStaticVariables = (variables: string) => le({
        "id": "cyclicReferencesAmongStaticVariables",
        "de": `Die Initialisierung mehrerer statischer Attribute aus verschiedenen Klassen ist zyklisch: ${variables}`,
        "en": `Initialization of several static fields is cyclic: ${variables}`,
        "fr": `L'initialisation de plusieurs champs statiques est cyclique : ${variables}.`,
    })

    /**
     * Exceptions
     */

    static charIndexOutOfBounds = () => lm({
        "de": `Zugriff auf Zeichen außerhalb des zulässingen Bereichs`,
        "en": `char index out of bounds`,
        "fr": `Index de caractère hors limites`,
    })

    static divideByZero = () => lm({
        "de": `Teilen durch 0 nicht möglich`,
        "en": `division by zero not allowed`,
        "fr": `Division par zéro non autorisée`,
    })

    static threadWantsToWaitAndHasNoLockOnObject = () => lm({
        "de": `Es wurde wait für ein Objekt aufgerufen, für das der aktuelle Thread kein Lock besitzt.`,
        "en": `Wait called on Object for which thread holds no lock.`,
        "fr": `Wait a été appelé sur un objet pour lequel le thread actuel ne possède aucun verrou.`,
    })

    static threadWantsToNotifyAndHasNoLockOnObject = () => lm({
        "de": `Es wurde notify für ein Objekt aufgerufen, für das der aktuelle Thread kein Lock besitzt.`,
        "en": `Notify called on Object for which thread holds no lock.`,
        "fr": `Notify a été appelé sur un objet pour lequel le thread actuel ne possède aucun verrou.`,
    })
    /**
     * TokenType
     */

    static identifier = () => lm({
        "de": `Bezeichner (engl.: identifier)`,
        "en": `identifier`,
        "fr": `identifiant`,
    })

    static floatingPointLiteral = () => lm({
        "de": `Fließkomma-Konstante`,
        "en": `floating point literal`,
        "fr": `littéral à virgule flottante`,
    })

    static booleanLiteral = () => lm({
        "de": `boolesche Konstante (d.h. true oder false)`,
        "en": `boolean literal (that is: true or false)`,
        "fr": `littéral booléen (c'est-à-dire : true ou false)`,
    })

    static stringLiteral = () => lm({
        "de": `Zeichenketten-Konstante`,
        "en": `String literal`,
        "fr": `littéral de chaîne`,
    })

    static charLiteral = () => lm({
        "de": `Char-Konstante`,
        "en": `char literal`,
        "fr": `littéral de caractère`,
    })

    static space = () => lm({
        "de": `ein Leerzeichen`,
        "en": `space character`,
        "fr": `un caractère d'espace`,
    })

    static tab = () => lm({
        "de": `ein Tabulatorzeichen`,
        "en": `tab character`,
        "fr": `un caractère de tabulation`,
    })

    static linebreak = () => lm({
        "de": `ein Zeilenumbruch`,
        "en": `line break`,
        "fr": `un saut de ligne`,
    })

    static aToZ = () => lm({
        "de": `eines der Zeichen a..z, A..Z, _`,
        "en": `one of a..z, A..Z, _`,
        "fr": `un des caractères a..z, A..Z, _`,
    })

    static comment = () => lm({
        "de": `eine Kommentar`,
        "en": `a comment`,
        "fr": `un commentaire`,
    })

    static endOfText = () => lm({
        "de": `das Ende des Programms`,
        "en": `end of sourcecode`,
        "fr": `fin du code source`,
    })

    static dd = () => lm({
        "de": ``,
        "en": ``,
        "fr": ``, // Leaving empty as per original
    })

    /**
     * JavaTypeStore
     */
    static primitiveType = () => lm({
        "de": "Primitiver Datentyp",
        "en": "primitive type",
        "fr": "type primitif"
    })

    static genericType = () => lm({
        "de": "Generischer Datentyp",
        "en": "generic type",
        "fr": "type générique"
    })

    static class = () => lm({
        "de": "Klass", // Original DE has typo "Klass" instead of "Klasse"
        "en": "class",
        "fr": "classe",
    })

    static enum = () => lm({
        "de": "Enum",
        "en": "enum",
        "fr": "enum",
    })

    static record = () => lm({
        "de": "Record",
        "en": "record",
        "fr": "record",
    })

    static interface = () => lm({
        "de": "Interface",
        "en": "interface",
        "fr": "interface",
    })

    static nullType = () => lm({
        "de": "Der Wert null",
        "en": "null value",
        "fr": "valeur nulle",
    })

/**
 * Quickfixes
 */
    static ReplaceTokenQuickfixDefaultMessage = (toReplace: string, replaceBy: string) => lm({
        "de": `Ersetze ${toReplace} durch ${replaceBy}.`,
        "en": `Replace ${toReplace} by ${replaceBy}.`,
        "fr": `Remplacez ${toReplace} par ${replaceBy}.`,
    })

    /**
     * Dependency Injection (@Instance / @Inject)
     */
    static diAnnotationRequiresParameter = (identifier: string) => le({
        "id": "diAnnotationRequiresParameter",
        "de": `Die Annotation @${identifier} benötigt einen Parameter (z.B. @${identifier}("meinName")).`,
        "en": `Annotation @${identifier} requires a parameter (e.g. @${identifier}("myName")).`,
        "fr": `L'annotation @${identifier} nécessite un paramètre (ex. @${identifier}("monNom")).`,
    })

    static diInstanceOnNonClass = () => le({
        "id": "diInstanceOnNonClass",
        "de": `@Instance darf nur auf Klassen angewendet werden, nicht auf Interfaces oder Enums.`,
        "en": `@Instance can only be applied to classes, not to interfaces or enums.`,
        "fr": `@Instance ne peut être appliqué qu'aux classes, pas aux interfaces ou aux enums.`,
    })

    static diInstanceOnAbstractClass = (name: string) => le({
        "id": "diInstanceOnAbstractClass",
        "de": `@Instance kann nicht auf die abstrakte Klasse '${name}' angewendet werden, da sie nicht instanziiert werden kann.`,
        "en": `@Instance cannot be applied to abstract class '${name}' because it cannot be instantiated.`,
        "fr": `@Instance ne peut pas être appliqué à la classe abstraite '${name}' car elle ne peut pas être instanciée.`,
    })

    static diInstanceOnMainClass = () => le({
        "id": "diInstanceOnMainClass",
        "de": `@Instance kann nicht auf die Hauptklasse angewendet werden.`,
        "en": `@Instance cannot be applied to the main class.`,
        "fr": `@Instance ne peut pas être appliqué à la classe principale.`,
    })

    static diDuplicateInstanceName = (name: string) => le({
        "id": "diDuplicateInstanceName",
        "de": `Der Instanzname '${name}' wird bereits von einer anderen Klasse verwendet.`,
        "en": `The instance name '${name}' is already used by another class.`,
        "fr": `Le nom d'instance '${name}' est déjà utilisé par une autre classe.`,
    })

    static diInstanceNoDefaultConstructor = (className: string) => le({
        "id": "diInstanceNoDefaultConstructor",
        "de": `Die Klasse '${className}' hat keinen zugänglichen parameterlosen Konstruktor und kann daher nicht als @Instance verwendet werden.`,
        "en": `Class '${className}' has no accessible no-argument constructor and therefore cannot be used as @Instance.`,
        "fr": `La classe '${className}' n'a pas de constructeur sans paramètres accessible et ne peut donc pas être utilisée comme @Instance.`,
    })

    static diInjectOnStaticField = () => le({
        "id": "diInjectOnStaticField",
        "de": `@Inject darf nicht auf statischen Feldern verwendet werden.`,
        "en": `@Inject must not be used on static fields.`,
        "fr": `@Inject ne doit pas être utilisé sur des champs statiques.`,
    })

    static diInjectUnknownName = (name: string) => le({
        "id": "diInjectUnknownName",
        "de": `Es gibt keine @Instance("${name}")-Klasse. Bitte überprüfe den Namen oder füge @Instance("${name}") zu einer Klasse hinzu.`,
        "en": `There is no @Instance("${name}") class. Please check the name or add @Instance("${name}") to a class.`,
        "fr": `Il n'y a pas de classe @Instance("${name}"). Vérifiez le nom ou ajoutez @Instance("${name}") à une classe.`,
    })

    static diCircularDependency = (cycle: string) => le({
        "id": "diCircularDependency",
        "de": `Zirkuläre @Inject-Abhängigkeit erkannt: ${cycle}. Bitte entferne die zirkuläre Abhängigkeit.`,
        "en": `Circular @Inject dependency detected: ${cycle}. Please remove the circular dependency.`,
        "fr": `Dépendance circulaire @Inject détectée: ${cycle}. Veuillez supprimer la dépendance circulaire.`,
    })

    /**
     * Test annotations (@Test, @BeforeEach, ...)
     */
    static lifecycleMethodSignature = (annotation: string, method: string) => le({
        "id": "lifecycleMethodSignature",
        "de": `Die mit @${annotation} annotierte Methode ${method} muss den Rückgabetyp void haben, darf keine Parameter besitzen und darf nicht abstrakt sein.`,
        "en": `Method ${method} annotated with @${annotation} must have return type void, must not have parameters and must not be abstract.`,
        "fr": `La méthode ${method} annotée avec @${annotation} doit avoir le type de retour void, ne doit pas avoir de paramètres et ne doit pas être abstraite.`,
    })

    static lifecycleMethodMustBeStatic = (annotation: string, method: string) => le({
        "id": "lifecycleMethodMustBeStatic",
        "de": `Die mit @${annotation} annotierte Methode ${method} muss static sein, denn für jeden Test wird ein eigenes Objekt der Testklasse erzeugt.`,
        "en": `Method ${method} annotated with @${annotation} must be static because each test gets an object of the test class of its own.`,
        "fr": `La méthode ${method} annotée avec @${annotation} doit être static, car un objet distinct de la classe de test est créé pour chaque test.`,
    })

    static lifecycleMethodMustNotBeStatic = (annotation: string, method: string) => le({
        "id": "lifecycleMethodMustNotBeStatic",
        "de": `Die mit @${annotation} annotierte Methode ${method} darf nicht static sein.`,
        "en": `Method ${method} annotated with @${annotation} must not be static.`,
        "fr": `La méthode ${method} annotée avec @${annotation} ne doit pas être static.`,
    })

    static testMethodSignature = (method: string) => le({
        "id": "testMethodSignature",
        "de": `Die Methode ${method} wird nicht als Test ausgeführt: Eine Testmethode muss den Rückgabetyp void haben, darf keine Parameter besitzen und darf nicht abstrakt sein.`,
        "en": `Method ${method} isn't executed as a test: a test method must have return type void, must not have parameters and must not be abstract.`,
        "fr": `La méthode ${method} n'est pas exécutée comme test : une méthode de test doit avoir le type de retour void, ne doit pas avoir de paramètres et ne doit pas être abstraite.`,
    })

    /**
     * Records, record patterns, exhaustive switch (see documentation/claude-tasks/records.md)
     */

    static staticTopLevelType = () => le({
        "id": "staticTopLevelType",
        "de": "Eine Klasse, die nicht innerhalb einer anderen Klasse deklariert ist, kann nicht static sein.",
        "en": "A class which isn't declared inside of another class can't be static.",
        "fr": "Une classe qui n'est pas déclarée à l'intérieur d'une autre classe ne peut pas être static.",
    })

    static sealedTypesNotSupported = () => le({
        "id": "sealedTypesNotSupported",
        "de": "sealed, non-sealed und permits (versiegelte Klassen und Interfaces) werden von der Online-IDE noch nicht unterstützt. Lass sie einfach weg; eine switch-Anweisung über eine solche Klasse braucht dann einen default-Zweig.",
        "en": "sealed, non-sealed and permits (sealed classes and interfaces) aren't supported by the Online-IDE yet. Just leave them out; a switch over such a type then needs a default label.",
        "fr": "sealed, non-sealed et permits (classes et interfaces scellées) ne sont pas encore pris en charge par l'Online-IDE. Omettez-les simplement ; un switch sur un tel type nécessite alors une étiquette default.",
    })

    static localRecordNotSupported = () => le({
        "id": "localRecordNotSupported",
        "de": "Records innerhalb von Methoden (lokale Records) werden nicht unterstützt. Deklariere den Record außerhalb der Methode.",
        "en": "Records inside of methods (local records) aren't supported. Declare the record outside of the method.",
        "fr": "Les records à l'intérieur des méthodes (records locaux) ne sont pas pris en charge. Déclarez le record en dehors de la méthode.",
    })

    static localClassNotSupported = () => le({
        "id": "localClassNotSupported",
        "de": "Klassen, Interfaces und Enums innerhalb von Methoden (lokale Klassen) werden nicht unterstützt. Deklariere sie außerhalb der Methode.",
        "en": "Classes, interfaces and enums inside of methods (local classes) aren't supported. Declare them outside of the method.",
        "fr": "Les classes, interfaces et enums à l'intérieur des méthodes (classes locales) ne sont pas pris en charge. Déclarez-les en dehors de la méthode.",
    })

    static nestedTypeInAnonymousClassNotSupported = (identifier: string) => le({
        "id": "nestedTypeInAnonymousClassNotSupported",
        "de": `Die Deklaration von ${identifier} innerhalb einer anonymen Klasse ist korrektes Java, der Compiler der Online-IDE unterstützt sie aber noch nicht. Deklariere ${identifier} außerhalb der anonymen Klasse.`,
        "en": `Declaring ${identifier} inside of an anonymous class is correct Java, but the compiler of the Online-IDE doesn't support it yet. Declare ${identifier} outside of the anonymous class.`,
        "fr": `La déclaration de ${identifier} dans une classe anonyme est du Java correct, mais le compilateur de l'Online-IDE ne la prend pas encore en charge. Déclarez ${identifier} en dehors de la classe anonyme.`,
    })

    static staticFieldInAnonymousClassNotSupported = (identifier: string) => le({
        "id": "staticFieldInAnonymousClassNotSupported",
        "de": `Das statische Attribut ${identifier} innerhalb einer anonymen Klasse ist korrektes Java, der Compiler der Online-IDE unterstützt es aber noch nicht. Lass static weg oder deklariere ${identifier} außerhalb der anonymen Klasse.`,
        "en": `The static field ${identifier} inside of an anonymous class is correct Java, but the compiler of the Online-IDE doesn't support it yet. Leave out static or declare ${identifier} outside of the anonymous class.`,
        "fr": `Le champ statique ${identifier} dans une classe anonyme est du Java correct, mais le compilateur de l'Online-IDE ne le prend pas encore en charge. Omettez static ou déclarez ${identifier} en dehors de la classe anonyme.`,
    })

    static staticInitializerInAnonymousClassNotSupported = () => le({
        "id": "staticInitializerInAnonymousClassNotSupported",
        "de": `Ein statischer Initialisierungsblock (static { ... }) innerhalb einer anonymen Klasse ist korrektes Java, der Compiler der Online-IDE unterstützt ihn aber noch nicht.`,
        "en": `A static initializer block (static { ... }) inside of an anonymous class is correct Java, but the compiler of the Online-IDE doesn't support it yet.`,
        "fr": `Un bloc d'initialisation statique (static { ... }) dans une classe anonyme est du Java correct, mais le compilateur de l'Online-IDE ne le prend pas encore en charge.`,
    })

    static recordCantBeAbstract = () => le({
        "id": "recordCantBeAbstract",
        "de": "Ein Record kann nicht abstract sein.",
        "en": "A record can't be abstract.",
        "fr": "Un record ne peut pas être abstract.",
    })

    static recordCantExtend = () => le({
        "id": "recordCantExtend",
        "de": "Ein Record kann keine Klasse erweitern (extends). Seine Basisklasse ist immer java.lang.Record. Er kann aber Interfaces implementieren (implements).",
        "en": "A record can't extend a class. Its base class is always java.lang.Record. It may implement interfaces, though.",
        "fr": "Un record ne peut pas étendre une classe (extends). Sa classe de base est toujours java.lang.Record. Il peut cependant implémenter des interfaces.",
    })

    static recordVarargsNotLast = () => le({
        "id": "recordVarargsNotLast",
        "de": "Nur die letzte Komponente eines Records kann eine variable Anzahl von Werten haben (...).",
        "en": "Only the last component of a record may be a variable arity component (...).",
        "fr": "Seule la dernière composante d'un record peut avoir un nombre variable de valeurs (...).",
    })

    static duplicateRecordComponent = (identifier: string) => le({
        "id": "duplicateRecordComponent",
        "de": `Der Record hat schon eine Komponente mit dem Bezeichner ${identifier}.`,
        "en": `The record already has a component with identifier ${identifier}.`,
        "fr": `Le record a déjà une composante avec l'identifiant ${identifier}.`,
    })

    static recordComponentNameNotAllowed = (identifier: string) => le({
        "id": "recordComponentNameNotAllowed",
        "de": `Eine Record-Komponente kann nicht ${identifier} heißen, weil die Klasse Object schon eine Methode ${identifier}() hat.`,
        "en": `A record component can't be named ${identifier}, because class Object already has a method ${identifier}().`,
        "fr": `Une composante de record ne peut pas s'appeler ${identifier}, car la classe Object a déjà une méthode ${identifier}().`,
    })

    static recordComponentCantBeFinal = () => le({
        "id": "recordComponentCantBeFinal",
        "de": "Vor einer Record-Komponente darf final nicht stehen: Die Komponenten eines Records sind immer final.",
        "en": "final isn't allowed in front of a record component: the components of a record are always final.",
        "fr": "final n'est pas autorisé devant une composante de record : les composantes d'un record sont toujours final.",
    })

    static recordCantHaveInstanceFields = () => le({
        "id": "recordCantHaveInstanceFields",
        "de": "Ein Record kann keine Instanzattribute haben, nur seine Komponenten (in den Klammern nach dem Bezeichner). Statische Attribute (static) sind erlaubt.",
        "en": "A record can't have instance fields besides its components (in brackets after its identifier). Static fields are allowed.",
        "fr": "Un record ne peut pas avoir d'attributs d'instance, seulement ses composantes (entre parenthèses après l'identifiant). Les attributs statiques sont autorisés.",
    })

    static recordCantHaveInstanceInitializer = () => le({
        "id": "recordCantHaveInstanceInitializer",
        "de": "Ein Record kann keinen Instanz-Initialisierungsblock haben. Verwende stattdessen einen kompakten Konstruktor.",
        "en": "A record can't have an instance initializer. Use a compact constructor instead.",
        "fr": "Un record ne peut pas avoir de bloc d'initialisation d'instance. Utilisez plutôt un constructeur compact.",
    })

    static recordCanonicalConstructorParameterNames = (expected: string) => le({
        "id": "recordCanonicalConstructorParameterNames",
        "de": `Die Parameter des kanonischen Konstruktors eines Records müssen wie seine Komponenten heißen: ${expected}.`,
        "en": `The parameters of the canonical constructor of a record have to be named like its components: ${expected}.`,
        "fr": `Les paramètres du constructeur canonique d'un record doivent porter les noms de ses composantes : ${expected}.`,
    })

    static recordCanonicalConstructorVisibility = () => le({
        "id": "recordCanonicalConstructorVisibility",
        "de": "Der kanonische Konstruktor eines Records muss mindestens so sichtbar sein wie der Record selbst.",
        "en": "The canonical constructor of a record has to be at least as visible as the record itself.",
        "fr": "Le constructeur canonique d'un record doit être au moins aussi visible que le record lui-même.",
    })

    static recordCanonicalConstructorCallsConstructor = () => le({
        "id": "recordCanonicalConstructorCallsConstructor",
        "de": "Der kanonische Konstruktor eines Records kann keinen anderen Konstruktor aufrufen (this(...) oder super(...)).",
        "en": "The canonical constructor of a record can't call another constructor (this(...) or super(...)).",
        "fr": "Le constructeur canonique d'un record ne peut pas appeler un autre constructeur (this(...) ou super(...)).",
    })

    static recordConstructorMustCallThis = () => le({
        "id": "recordConstructorMustCallThis",
        "de": "Ein Konstruktor eines Records, der nicht der kanonische Konstruktor ist, muss als erste Anweisung einen anderen Konstruktor mit this(...) aufrufen.",
        "en": "A constructor of a record which isn't the canonical constructor has to call another constructor with this(...) as its first statement.",
        "fr": "Un constructeur d'un record qui n'est pas le constructeur canonique doit appeler un autre constructeur avec this(...) comme première instruction.",
    })

    static recordCompactConstructorAssignsField = (identifier: string) => le({
        "id": "recordCompactConstructorAssignsField",
        "de": `Ein kompakter Konstruktor kann dem Attribut ${identifier} nichts zuweisen: Das geschieht automatisch am Ende des Konstruktors. Du kannst aber dem Parameter einen neuen Wert geben (${identifier} = ...;).`,
        "en": `A compact constructor can't assign field ${identifier}: this happens automatically at its end. You may assign a new value to the parameter, though (${identifier} = ...;).`,
        "fr": `Un constructeur compact ne peut pas affecter l'attribut ${identifier} : cela se fait automatiquement à la fin du constructeur. Vous pouvez cependant donner une nouvelle valeur au paramètre (${identifier} = ...;).`,
    })

    static recordCompactConstructorReturn = () => le({
        "id": "recordCompactConstructorReturn",
        "de": "Ein kompakter Konstruktor kann keine return-Anweisung enthalten.",
        "en": "A compact constructor can't contain a return statement.",
        "fr": "Un constructeur compact ne peut pas contenir d'instruction return.",
    })

    static recordAccessorMustBePublic = (identifier: string) => le({
        "id": "recordAccessorMustBePublic",
        "de": `Die Zugriffsmethode ${identifier}() eines Records muss public sein.`,
        "en": `The accessor method ${identifier}() of a record has to be public.`,
        "fr": `La méthode d'accès ${identifier}() d'un record doit être public.`,
    })

    static recordAccessorReturnType = (identifier: string, type: string) => le({
        "id": "recordAccessorReturnType",
        "de": `Die Zugriffsmethode ${identifier}() muss den Datentyp der Record-Komponente haben: ${type}.`,
        "en": `The accessor method ${identifier}() has to have the type of the record component: ${type}.`,
        "fr": `La méthode d'accès ${identifier}() doit avoir le type de la composante du record : ${type}.`,
    })

    static recordAccessorNotStaticOrGeneric = (identifier: string) => le({
        "id": "recordAccessorNotStaticOrGeneric",
        "de": `Die Zugriffsmethode ${identifier}() eines Records kann weder static noch generisch sein.`,
        "en": `The accessor method ${identifier}() of a record can be neither static nor generic.`,
        "fr": `La méthode d'accès ${identifier}() d'un record ne peut être ni static ni générique.`,
    })

    static recordFieldNotInitialized = (identifier: string) => le({
        "id": "recordFieldNotInitialized",
        "de": `Der kanonische Konstruktor muss dem Attribut ${identifier} einen Wert zuweisen (this.${identifier} = ${identifier};).`,
        "en": `The canonical constructor has to assign a value to field ${identifier} (this.${identifier} = ${identifier};).`,
        "fr": `Le constructeur canonique doit affecter une valeur à l'attribut ${identifier} (this.${identifier} = ${identifier};).`,
    })

    static recordPatternNeedsRecord = (type: string) => le({
        "id": "recordPatternNeedsRecord",
        "de": `${type} ist kein Record. Nur bei Records kann ein Pattern die Komponenten in Klammern zerlegen.`,
        "en": `${type} isn't a record. Only patterns of records can take apart components in brackets.`,
        "fr": `${type} n'est pas un record. Seuls les motifs de records peuvent décomposer des composantes entre parenthèses.`,
    })

    static recordPatternWrongComponentCount = (record: string, expected: number, found: number) => le({
        "id": "recordPatternWrongComponentCount",
        "de": `Der Record ${record} hat ${expected} Komponente${expected == 1 ? "" : "n"}, das Pattern aber ${found}.`,
        "en": `Record ${record} has ${expected} component${expected == 1 ? "" : "s"}, but the pattern has ${found}.`,
        "fr": `Le record ${record} a ${expected} composante${expected == 1 ? "" : "s"}, mais le motif en a ${found}.`,
    })

    static instanceofTypeNotReifiable = (type: string) => le({
        "id": "instanceofTypeNotReifiable",
        "de": `Mit instanceof kann nicht auf den Typ ${type} geprüft werden, weil die Typargumente zur Laufzeit nicht bekannt sind. Verwende ? als Typargument (z.B. ArrayList<?>).`,
        "en": `instanceof can't test for type ${type}, because its type arguments aren't known at runtime. Use ? as type argument (e.g. ArrayList<?>).`,
        "fr": `instanceof ne peut pas tester le type ${type}, car ses arguments de type ne sont pas connus à l'exécution. Utilisez ? comme argument de type (p.ex. ArrayList<?>).`,
    })

    static switchNotExhaustiveMissing = (isExpression: boolean, missingConstants: string[]) => le({
        "id": "switchNotExhaustiveMissing",
        "de": `${isExpression ? "Der switch-Ausdruck" : "Diese switch-Anweisung"} deckt nicht alle möglichen Werte ab: Es fehlt ${missingConstants.length == 1 ? "der Zweig" : "z.B. der Zweig"} case ${missingConstants[0]}. Ergänze die fehlenden Zweige oder einen default-Zweig.`,
        "en": `${isExpression ? "The switch expression" : "This switch statement"} does not cover all possible values: ${missingConstants.length == 1 ? "" : "e.g. "}case ${missingConstants[0]} is missing. Add the missing labels or a default label.`,
        "fr": `${isExpression ? "L'expression switch" : "Cette instruction switch"} ne couvre pas toutes les valeurs possibles : ${missingConstants.length == 1 ? "" : "p.ex. "}case ${missingConstants[0]} manque. Ajoutez les étiquettes manquantes ou une étiquette default.`,
    })

    static recordAccessorDocumentation = (identifier: string) => lm({
        "de": `Gibt den Wert der Record-Komponente ${identifier} zurück.`,
        "en": `Returns the value of record component ${identifier}.`,
        "fr": `Renvoie la valeur de la composante ${identifier} du record.`,
    })

    static recordCanonicalConstructorDocumentation = () => lm({
        "de": "Kanonischer Konstruktor des Records: Er erhält für jede Komponente einen Wert.",
        "en": "Canonical constructor of the record: it gets a value for each component.",
        "fr": "Constructeur canonique du record : il reçoit une valeur pour chaque composante.",
    })

    static missingCasesQuickfix = () => lm({
        "de": "Fehlende case-Zweige ergänzen",
        "en": "Add missing case labels",
        "fr": "Ajouter les étiquettes case manquantes",
    })

    static addDefaultQuickfix = () => lm({
        "de": "default-Zweig ergänzen",
        "en": "Add default label",
        "fr": "Ajouter l'étiquette default",
    })

}
