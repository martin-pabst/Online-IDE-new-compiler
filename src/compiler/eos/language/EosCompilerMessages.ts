import { le, type ErrormessageWithId } from "../../../tools/language/LanguageManager";

const m = (id: string, de: string, en: string): ErrormessageWithId => le({ id, de, en });

/**
 * Error messages for pupils aged 10 and up: short sentences, with a hint how to correct the error where possible.
 */
export class EosCompilerMessages {

    // ----------------- lexer --------------------------------------------------------------

    static unexpectedCharacter = (c: string) => m("unexpectedCharacter",
        `Das Zeichen ${c} hat in EOS keine Bedeutung.`,
        `The character ${c} has no meaning in EOS.`);

    static stringNotClosed = (quote: string) => m("stringNotClosed",
        `Der Text ist nicht zu Ende: Am Schluss fehlt ${quote}.`,
        `The text doesn't end: ${quote} is missing at its end.`);

    static commentNotClosed = () => m("commentNotClosed",
        "Der Kommentar ist nicht zu Ende: Es fehlt }.",
        "The comment doesn't end: } is missing.");

    // ----------------- parser -------------------------------------------------------------

    static expected = (expected: string, found: string) => m("expected",
        `Hier wird ${expected} erwartet, nicht ${found}.`,
        `Expected ${expected}, found ${found}.`);

    static statementExpected = (found: string) => m("statementExpected",
        `Hier wird eine Anweisung erwartet, nicht ${found}.`,
        `Expected a statement, found ${found}.`);

    static termExpected = (found: string) => m("termExpected",
        `Hier fehlt ein Wert. Gefunden wurde ${found}.`,
        `A value is missing here. Found ${found}.`);

    static blockNotClosed = (begin: string, end: string) => m("blockNotClosed",
        `Zu ${begin} fehlt das passende ${end}.`,
        `${begin} has no matching ${end}.`);

    static endWithoutBegin = (end: string, begin: string) => m("endWithoutBegin",
        `Zu ${end} fehlt das passende ${begin}.`,
        `${end} has no matching ${begin}.`);

    static equalsInsteadOfAssignment = () => m("equalsInsteadOfAssignment",
        "Eine Zuweisung schreibt man mit := (das Zeichen = vergleicht zwei Werte).",
        "Assignments are written with := (the character = compares two values).");

    static assignmentInsteadOfEquals = () => m("assignmentInsteadOfEquals",
        "Zwei Werte vergleicht man mit = (das Zeichen := weist einen Wert zu).",
        "Two values are compared with = (the characters := assign a value).");

    static attributeIsNoStatement = (name: string) => m("attributeIsNoStatement",
        `${name} ist ein Attribut. Mit := kannst du ihm einen Wert zuweisen.`,
        `${name} is an attribute. Assign a value to it with :=`);

    static parenthesesMissing = (name: string) => m("parenthesesMissing",
        `Nach dem Namen einer Methode müssen runde Klammern stehen: ${name}()`,
        `The name of a method has to be followed by parentheses: ${name}()`);

    static wordIsNoStatement = (name: string) => m("wordIsNoStatement",
        `${name} allein ist keine Anweisung. Fehlt danach := oder ein Punkt?`,
        `${name} alone is no statement. Is := or a dot missing after it?`);

    static declarationInsideBlock = () => m("declarationInsideBlock",
        "Variablen dürfen nicht in Wiederholungen und Bedingungen deklariert werden. Verschiebe die Deklaration davor.",
        "Variables must not be declared inside of loops and conditions. Move the declaration in front of it.");

    static repeatWithoutCondition = () => m("repeatWithoutCondition",
        "Wie oft soll wiederholt werden? Schreibe z.B. wiederhole 10 mal, wiederhole immer, wiederhole solange ... oder nach *wiederhole eine Bedingung (bis ...).",
        "How often shall this be repeated? Write e.g. wiederhole 10 mal, wiederhole immer, wiederhole solange ... or a condition after *wiederhole (bis ...).");

    static repeatWithTwoConditions = () => m("repeatWithTwoConditions",
        "Diese Wiederholung hat schon am Anfang eine Bedingung. Die zweite nach *wiederhole ist nicht erlaubt.",
        "This loop already has a condition at its beginning. A second one after *wiederhole isn't allowed.");

    // ----------------- names --------------------------------------------------------------

    static unknownName = (name: string, suggestion: string | undefined) => m("unknownName",
        `Der Name ${name} ist nicht bekannt.` + (suggestion ? ` Meinst du ${suggestion}?` : ""),
        `The name ${name} is unknown.` + (suggestion ? ` Did you mean ${suggestion}?` : ""));

    static unknownType = (name: string, suggestion: string | undefined) => m("unknownType",
        `Die Klasse ${name} gibt es nicht.` + (suggestion ? ` Meinst du ${suggestion}?` : ""),
        `There's no class ${name}.` + (suggestion ? ` Did you mean ${suggestion}?` : ""));

    static unknownMethod = (name: string, suggestion: string | undefined) => m("unknownMethod",
        `Eine Methode ${name} gibt es nicht.` + (suggestion ? ` Meinst du ${suggestion}?` : ""),
        `There's no method ${name}.` + (suggestion ? ` Did you mean ${suggestion}?` : ""));

    static unknownMember = (type: string, name: string, suggestion: string | undefined) => m("unknownMember",
        `Objekte der Klasse ${type} haben kein Attribut und keine Methode ${name}.` + (suggestion ? ` Meinst du ${suggestion}?` : ""),
        `Objects of class ${type} have no attribute and no method ${name}.` + (suggestion ? ` Did you mean ${suggestion}?` : ""));

    static noMembers = (type: string) => m("noMembers",
        `Nach dem Punkt kann hier nichts stehen: Werte vom Typ ${type} haben keine Attribute und Methoden.`,
        `Values of type ${type} have neither attributes nor methods.`);

    static usedBeforeDeclaration = (name: string) => m("usedBeforeDeclaration",
        `${name} wird erst weiter unten deklariert. Verschiebe die Deklaration nach oben.`,
        `${name} is declared further down. Move its declaration up.`);

    static alreadyDeclared = (name: string) => m("alreadyDeclared",
        `Den Namen ${name} gibt es schon.`,
        `The name ${name} already exists.`);

    static abstractClass = (name: string) => m("abstractClass",
        `Von der Klasse ${name} kann man keine Objekte erzeugen. Verwende z.B. Kreis oder Rechteck.`,
        `There can't be objects of class ${name}. Use e.g. Kreis or Rechteck.`);

    static onlyOneWindow = () => m("onlyOneWindow",
        "Ein Programm kann nur ein Zeichenfenster haben.",
        "A program can only have one drawing window.");

    static isVariable = (name: string) => m("isVariable",
        `${name} ist eine Variable und keine Methode.`,
        `${name} is a variable and no method.`);

    static isAttribute = (name: string) => m("isAttribute",
        `${name} ist ein Attribut und keine Methode. Einen neuen Wert setzt man mit ${name}Setzen(...) oder ${name} := ...`,
        `${name} is an attribute and no method. Set a new value with ${name}Setzen(...) or ${name} := ...`);

    static turtleTurn = (name: string, correct: string) => m("turtleTurn",
        `Die Methode ${name} heißt jetzt ${correct}.`,
        `The method ${name} is now called ${correct}.`);

    // ----------------- types --------------------------------------------------------------

    static typeMismatch = (found: string, expected: string) => m("typeMismatch",
        `Hier wird ein Wert vom Typ ${expected} gebraucht, nicht ${found}.`,
        `A value of type ${expected} is needed here, not ${found}.`);

    static realToInteger = () => m("realToInteger",
        "Hier wird eine ganze Zahl (Integer) gebraucht. Mit round(...) kannst du die Kommazahl runden.",
        "A whole number (Integer) is needed here. Use round(...) to round the decimal number.");

    static integerTooLarge = () => m("integerTooLarge",
        "Diese Zahl ist zu groß für den Datentyp Integer (erlaubt: bis 2147483647).",
        "This number is too large for type Integer (allowed: up to 2147483647).");

    static operatorNotFeasible = (operator: string, left: string, right: string) => m("operatorNotFeasible",
        `Der Operator ${operator} passt nicht zu Werten vom Typ ${left} und ${right}.`,
        `Operator ${operator} can't be applied to values of type ${left} and ${right}.`);

    static unaryOperatorNotFeasible = (operator: string, type: string) => m("operatorNotFeasible",
        `Der Operator ${operator} passt nicht zu einem Wert vom Typ ${type}.`,
        `Operator ${operator} can't be applied to a value of type ${type}.`);

    static conditionExpected = (type: string) => m("conditionExpected",
        `Hier wird eine Bedingung gebraucht (z.B. x < 10), kein Wert vom Typ ${type}.`,
        `A condition is needed here (e.g. x < 10), not a value of type ${type}.`);

    static noValue = (name: string) => m("noValue",
        `Die Methode ${name} gibt keinen Wert zurück.`,
        `Method ${name} doesn't return a value.`);

    static notAssignable = () => m("notAssignable",
        "Links von := muss eine Variable oder ein Attribut stehen.",
        "The left side of := has to be a variable or an attribute.");

    static constantNotAssignable = (name: string) => m("constantNotAssignable",
        `${name} hat einen festen Wert, den man nicht ändern kann.`,
        `${name} has a fixed value which can't be changed.`);

    static attributeAssignmentForbidden = (attribute: string) => m("attributeAssignmentForbidden",
        `Attribute dürfen hier nur mit Methoden geändert werden: ${attribute}Setzen(...)`,
        `Attributes may only be changed with methods here: ${attribute}Setzen(...)`);

    static windowNotAssignable = () => m("windowNotAssignable",
        "Ein Fenster kann man nicht zuweisen.",
        "A window can't be assigned.");

    static wrongNumberOfArguments = (declaration: string, expected: number, found: number) => m("wrongNumberOfArguments",
        `${declaration} braucht ${expected == 0 ? "keine Werte" : expected == 1 ? "einen Wert" : expected + " Werte"} in den Klammern, nicht ${found}.`,
        `${declaration} needs ${expected == 0 ? "no values" : expected == 1 ? "one value" : expected + " values"} in the parentheses, not ${found}.`);

    static variableExpected = (parameter: string) => m("variableExpected",
        `Für den var-Parameter ${parameter} muss man eine Variable angeben.`,
        `The var parameter ${parameter} needs a variable.`);

    static objectExpected = () => m("objectExpected",
        "Nach für muss ein Objekt stehen.",
        "für has to be followed by an object.");

    static objectParameterWithoutVar = (name: string, type: string) => m("objectParameterWithoutVar",
        `Objekte kann man nur mit var übergeben: var ${name}: ${type}`,
        `Objects can only be passed with var: var ${name}: ${type}`);

    // ----------------- methods ------------------------------------------------------------

    static returnOutsideOfMethod = () => m("returnOutsideOfMethod",
        "return darf nur in einer Methode stehen.",
        "return may only be used inside of a method.");

    static returnValueMissing = (type: string) => m("returnValueMissing",
        `Nach return fehlt der Wert vom Typ ${type}, den die Methode zurückgeben soll.`,
        `return has to be followed by the value of type ${type} which the method returns.`);

    static returnValueNotExpected = (name: string) => m("returnValueNotExpected",
        `Die Methode ${name} gibt keinen Wert zurück. Falls sie es soll, schreibe den Typ hinter die Klammern, z.B. ${name}(): Integer`,
        `Method ${name} doesn't return a value. If it should, write the type after the parentheses, e.g. ${name}(): Integer`);

    static missingReturn = (name: string, type: string) => m("missingReturn",
        `Die Methode ${name} muss in jedem Fall einen Wert vom Typ ${type} zurückgeben: Am Ende fehlt return.`,
        `Method ${name} has to return a value of type ${type} in any case: return is missing at its end.`);

    static statementNotReached = () => m("statementNotReached",
        "Diese Anweisung wird nie erreicht.",
        "This statement is never reached.");

    static valueNotUsed = () => m("valueNotUsed",
        "Der Rückgabewert wird nicht verwendet.",
        "The return value isn't used.");

    static onlyStatementsInConsole = () => m("onlyStatementsInConsole",
        "In der Konsole kann man keine Methoden deklarieren.",
        "Methods can't be declared in the console.");

    static declarationInPausedProgram = () => m("declarationInPausedProgram",
        "Solange das Programm angehalten ist, kann man in der Konsole keine Variablen deklarieren.",
        "Variables can't be declared in the console while the program is paused.");

    static windowInConsole = () => m("windowInConsole",
        "In der Konsole kann man kein Fenster erzeugen. Figuren, die du hier deklarierst, werden automatisch angezeigt.",
        "The console can't create a window. Figures which are declared here are shown automatically.");
}
