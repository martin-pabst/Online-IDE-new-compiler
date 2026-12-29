import { lm } from "../../../tools/language/LanguageManager";

type PLData = {
    name: string,
    monacoLanguageSelector: string,
    fileEndingWithOutDot: string,
    translatedName: () => string,
    workspaceCssClass: (withRepository: boolean) => string
}

export var ProgrammingLanguageData: Record<"Java" | "ByAssembly" | "Python" | "EOS", PLData> = {
    Java: {
        name: "Java",
        monacoLanguageSelector: "myJava",
        fileEndingWithOutDot: "java",
        translatedName: () => "Java",
        workspaceCssClass: (withRepository: boolean) => withRepository ? "img_workspace-java-repository" : "img_workspace-java"
    },
    ByAssembly: {
        name: "ByAssembly",
        monacoLanguageSelector: "ByAssembly",
        fileEndingWithOutDot: "asm",
        translatedName: () => lm({
            //"de": "Einfache Maschinensprache (Assembler, wie im Bayern-ABI)",
            "de": "Einfache Maschinensprache (Assembler)",
            "en": "Simple Machine language (Assembler)",
            "fr": "Langage machine simple (assembleur)"
        }),
        workspaceCssClass: (withRepository: boolean) => withRepository ? "img_workspace-assembly-repository" : "img_workspace-assembly"
    },
    Python: {
        name: "Python",
        // monaco's built-in python language (Monarch tokenizer, indentation rules)
        monacoLanguageSelector: "python",
        fileEndingWithOutDot: "py",
        translatedName: () => "Python",
        workspaceCssClass: (withRepository: boolean) => withRepository ? "img_workspace-python-repository" : "img_workspace-python"
    },
    EOS: {
        name: "EOS",
        monacoLanguageSelector: "myEos",
        fileEndingWithOutDot: "eos",
        translatedName: () => lm({
            "de": "EOS (Einfache Objektorientierte Sprache)",
            "en": "EOS (simple object-oriented language with German keywords)",
            "fr": "EOS (langage orienté objet simple avec mots-clés allemands)"
        }),
        workspaceCssClass: (withRepository: boolean) => withRepository ? "img_workspace-eos-repository" : "img_workspace-eos"
    }
};

