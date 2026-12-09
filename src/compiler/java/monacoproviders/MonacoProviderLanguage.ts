import { lm } from "../../../tools/language/LanguageManager";

export class MonacoProviderLanguage {

    static accessToFieldOrMethodOfThisClass = () => lm({
    "de": "Zugriff auf Attribut oder Methode dieser Klasse",
    "en": `Acces to a field or a method of this class`,
    })

    static useSuperToCallBaseClassMethod = () => lm({
    "de": `Benutze das Schlüsselwort 'super' um eine Methode der Oberklasse aufzurufen.`,
    "en": `Use keyword 'super' to call a base class method.`,
    })

    static numberOfElementsInThisArray = () => lm({
    "de": `Anzahl der Elemente in diesem Array`,
    "en": `number of elements in this array`,
    })

    static countingForLoop = () => lm({
    "de": `Zählende for-loop`,
    "en": `counting for-loop`,
    })

    static switchStatement = () => lm({
    "de": `switch-Anweisung`,
    "en": `switch statement`,
    })

    static ifClause = () => lm({
    "de": `Bedingung (if-clause)`,
    "en": `if clause`,
    })

    static doubleSidedIfClause = () => lm({
    "de": `Zweiseitige Bedingung (if-else-clause)`,
    "en": `if-else clause`,
    })

    static printStatement = () => lm({
    "de": "Ausgabe (ggf. mit Farbe \nals zweitem Parameter)",
    "en": `print statement (with color as optional second parameter)`,
    })

    static printlnStatement = () => lm({
    "de": "Ausgabe (ggf. mit Farbe \nals zweitem Parameter) gefolgt von einem Zeilenumbruch",
    "en": `print statement (with color as optional second parameter) followed by line break`,
    })

    static assertEquals = () => lm({
    "de": `Gibt in automatisierten Tests den Fehler (message) aus, wenn expected != actual.`,
    "en": `Used in automated tests. Prints error message if expected != actual.`,
    })

    static assertTrue = () => lm({
    "de": `Gibt in automatisierten Tests den Fehler (message) aus, wenn condition != true.`,
    "en": `Used in automated tests. Prints error message if condition != true.`,
    })

    static assertFalse = () => lm({
    "de": `Gibt in automatisierten Tests den Fehler (message) aus, wenn condition != false.`,
    "en": `Used in automated tests. Prints error message if condition != false.`,
    })

    static assertCodeReached = () => lm({
    "de": `Gibt in automatisierten Tests den Fehler (message) aus, wenn die Codeausführung nach Programmende nie an diesem Punkt angelangt war.`,
    "en": `Used in automated tests. Prints error message after program ended if program hadn't reach this point.`,
    })

    static fail = () => lm({
    "de": `Gibt in automatisierten Tests den Fehler (message) aus. Stellen Sie diese Methode an eine Stelle des Programms, die nie erreicht werden darf.`,
    "en": `Used in automated tests. Prints error message. Use this method in places that mustn't be reached.`,
    })

    static identifier = () => lm({
    "de": `Bezeichner`,
    "en": `identifier`,
    })

    static classDefinition = () => lm({
    "de": `Definition einer Klasse`,
    "en": `class definition`,
    })

    static parameter = () => lm({
    "de": `Parameter`,
    "en": `parameter`,
    })

    static methodDefinition = () => lm({
    "de": `Definition einer Methode`,
    "en": `method definition`,
    })

    static implementOverrideMethod = (isAbstract: boolean) => lm({
    "de": (isAbstract ? "Implementiere " : "Überschreibe ") + `die Methode`,
    "en": (isAbstract ? "implement " : "override ") + `method`,
    })

    static interfaceDefinition = () => lm({
    "de": `Definition eines Interfaces`,
    "en": `interface definition`,
    })

    static enumDefinition = () => lm({
    "de": `Definition eines Enums`,
    "en": `enum definition`,
    })

    static whileLabel = () => lm({
    "de": `while(Bedingung){Anweisungen}`,
    "en": `while(condition){statements}`,
    })

    static whileLoop = () => lm({
    "de": `while-Schleife (vorprüfende Schleife)`,
    "en": `while loop`,
    })

    static forLoop = () => lm({
    "de": `for-Schleife`,
    "en": `for loop`,
    })

    static forEachLoop = (collection: string) => lm({
    "de": `Wiederholung für jedes Element von ${collection}`,
    "en": `repetition for each element of ${collection}`,
    })

    static doWhileLabel = () => lm({
    "de": `do{Anweisungen}while(Bedingung);`,
    "en": `do{statements}while(condition);`,
    })

    static doWhileLoop = () => lm({
    "de": `do-while-Schleife (nachprüfende Schleife)`,
    "en": `do-while loop`,
    })

    static tryCatch = () => lm({
    "de": `Ausnahmebehandlung (try-catch)`,
    "en": `exception handling (try-catch)`,
    })

    static elseClause = () => lm({
    "de": `else-Zweig einer Bedingung`,
    "en": `else branch of if statement`,
    })

    static elseIfClause = () => lm({
    "de": `weitere Bedingung (else-if)`,
    "en": `further condition (else if)`,
    })

    static returnStatement = () => lm({
    "de": `Methode verlassen (ggf. mit Rückgabewert)`,
    "en": `leave method (with return value)`,
    })

    static breakStatement = () => lm({
    "de": `Schleife bzw. switch-Anweisung verlassen`,
    "en": `leave loop or switch statement`,
    })

    static continueStatement = () => lm({
    "de": `mit dem nächsten Schleifendurchlauf fortfahren`,
    "en": `continue with next iteration of the loop`,
    })

    static throwStatement = () => lm({
    "de": `Exception werfen`,
    "en": `throw exception`,
    })

    static caseLabel = () => lm({
    "de": `Fall einer switch-Anweisung`,
    "en": `case of switch statement`,
    })

    static defaultLabel = () => lm({
    "de": `Fall einer switch-Anweisung, der gilt, wenn kein anderer passt`,
    "en": `case of switch statement which applies if no other case matches`,
    })

    static booleanLiteral = () => lm({
    "de": `Wahrheitswert`,
    "en": `boolean value`,
    })

    static nullLiteral = () => lm({
    "de": `leere Referenz (kein Objekt)`,
    "en": `null reference (no object)`,
    })

    static newKeyword = () => lm({
    "de": `neues Objekt erzeugen`,
    "en": `create new object`,
    })

    static varKeyword = () => lm({
    "de": `lokale Variable, deren Datentyp sich aus dem Startwert ergibt`,
    "en": `local variable with type of its initial value`,
    })

    static finalKeyword = () => lm({
    "de": `unveränderlich`,
    "en": `unmodifiable`,
    })

    static instanceofOperator = () => lm({
    "de": `instanceof-Operator: Ist das Objekt eine Instanz der Klasse?`,
    "en": `instanceof operator: is the object an instance of the class?`,
    })

    static anonymousClass = () => lm({
    "de": `anonyme Klasse`,
    "en": `anonymous class`,
    })

    static todoImplementMethod = () => lm({
    "de": `// TODO: Methode implementieren`,
    "en": `// TODO: implement method`,
    })

    static addGetter = () => lm({
    "de": `Getter-Methode ergänzen`,
    "en": `add getter method`,
    })

    static addSetter = () => lm({
    "de": `Setter-Methode ergänzen`,
    "en": `add setter method`,
    })

    static addConstructor = () => lm({
    "de": `Konstruktor ergänzen`,
    "en": `add constructor`,
    })

    static addGetterFor = (field: string) => lm({
    "de": `Getter-Methode für ${field} ergänzen`,
    "en": `add getter method for ${field}`,
    })

    static addSetterFor = (field: string) => lm({
    "de": `Setter-Methode für ${field} ergänzen`,
    "en": `add setter method for ${field}`,
    })

    static addGetterAndSetterFor = (field: string) => lm({
    "de": `Getter- und Setter-Methode für ${field} ergänzen`,
    "en": `add getter and setter method for ${field}`,
    })

}