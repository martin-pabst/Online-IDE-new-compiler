import { lm } from "../../../tools/language/LanguageManager";

type JavaAnnotationType = {
    identifier: string;

    /** Java programs import the annotation from this package. The import statement is allowed, but not necessary. */
    package?: string;

    description: string;

    /*
     * fields beforeClass, beforeMethod, ... describe where each annotation can occur. 
     * This information is used by JavaCompletionItemProvider to provide code assist.
     */
    beforeClass: boolean;
    beforeMethod: boolean;
    beforeMethodOfMainClass: boolean;
    beforeField: boolean;
}

class AnnotationDescriptions {
    static fullspeed = () => lm({
        'de': `Zeigt an, dass die annotierte Methode oder alle Methoden der annotierten Klasse mit voller Geschwindigkeit ausgeführt werden sollen.`,
        'en': `Indicates that the annotated method or all methods of the annotated class should be executed in full speed mode, ignoring any speed settings.`
    });

    static override = () => lm({
        'de': `Zeigt an, dass eine Methode eine Methode in einer Superklasse überschreiben soll.`,
        'en': `Indicates that a method is intended to override a method in a superclass.`
    });

    static test = () => lm({
        'de': `Zeigt an, dass eine Methode eine Testmethode ist oder eine Klasse Testmethoden enthält.`,
        'en': `Indicates that a method is a test method or that a class contains test methods.`
    });

    static beforeEach = () => lm({
        'de': `Die Methode wird vor jeder Testmethode der Klasse ausgeführt, z.B. um die Objekte für den Test zu erzeugen.`,
        'en': `The method is executed before each test method of the class, e.g. to create the objects for the test.`
    });

    static afterEach = () => lm({
        'de': `Die Methode wird nach jeder Testmethode der Klasse ausgeführt, auch wenn der Test fehlgeschlagen ist.`,
        'en': `The method is executed after each test method of the class, even if the test has failed.`
    });

    static beforeAll = () => lm({
        'de': `Die statische Methode wird einmal vor allen Testmethoden der Klasse ausgeführt.`,
        'en': `The static method is executed once before all test methods of the class.`
    });

    static afterAll = () => lm({
        'de': `Die statische Methode wird einmal nach allen Testmethoden der Klasse ausgeführt.`,
        'en': `The static method is executed once after all test methods of the class.`
    });

    static instance = () => lm({
        'de': `Erzeugt eine globale Singleton-Instanz dieser Klasse unter dem angegebenen Namen. Beispiel: @Instance("meinSpeicher")`,
        'en': `Creates a global singleton instance of this class under the given name. Example: @Instance("myStorage")`
    });

    static inject = () => lm({
        'de': `Injiziert die globale Instanz mit dem angegebenen Namen in dieses Feld. Beispiel: @Inject("meinSpeicher")`,
        'en': `Injects the global instance with the given name into this field. Example: @Inject("myStorage")`
    });

}

export var JavaAnnotations = {
    "Fullspeed": {
        identifier: "Fullspeed",
        description: AnnotationDescriptions.fullspeed(),
        beforeClass: true,
        beforeMethod: true,
        beforeMethodOfMainClass: true,
        beforeField: false
    },
    "Override": {
        identifier: "Override",
        description: AnnotationDescriptions.override(),
        beforeClass: false,
        beforeMethod: true,
        beforeMethodOfMainClass: false,
        beforeField: false
    },
    "Test": {
        identifier: "Test",
        package: "org.junit.jupiter.api",
        description: AnnotationDescriptions.test(),
        beforeClass: true,
        beforeMethod: true,
        beforeMethodOfMainClass: true,
        beforeField: false
    },
    "BeforeEach": {
        identifier: "BeforeEach",
        package: "org.junit.jupiter.api",
        description: AnnotationDescriptions.beforeEach(),
        beforeClass: false,
        beforeMethod: true,
        beforeMethodOfMainClass: true,
        beforeField: false
    },
    "AfterEach": {
        identifier: "AfterEach",
        package: "org.junit.jupiter.api",
        description: AnnotationDescriptions.afterEach(),
        beforeClass: false,
        beforeMethod: true,
        beforeMethodOfMainClass: true,
        beforeField: false
    },
    "BeforeAll": {
        identifier: "BeforeAll",
        package: "org.junit.jupiter.api",
        description: AnnotationDescriptions.beforeAll(),
        beforeClass: false,
        beforeMethod: true,
        beforeMethodOfMainClass: true,
        beforeField: false
    },
    "AfterAll": {
        identifier: "AfterAll",
        package: "org.junit.jupiter.api",
        description: AnnotationDescriptions.afterAll(),
        beforeClass: false,
        beforeMethod: true,
        beforeMethodOfMainClass: true,
        beforeField: false
    },
    "Instance": {
        identifier: "Instance",
        description: AnnotationDescriptions.instance(),
        beforeClass: true,
        beforeMethod: false,
        beforeMethodOfMainClass: false,
        beforeField: false
    },
    "Inject": {
        identifier: "Inject",
        description: AnnotationDescriptions.inject(),
        beforeClass: false,
        beforeMethod: false,
        beforeMethodOfMainClass: false,
        beforeField: true
    }
};

export var JavaAnnotationsArray: JavaAnnotationType[] = Object.values(JavaAnnotations) as JavaAnnotationType[];

