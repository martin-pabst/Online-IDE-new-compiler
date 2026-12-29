import { ByArchitecture } from "../../compiler/assembly/byassembly/ByArchitecture";

export type SettingsScope = 'user' | 'class' | 'school' | 'default';

export type SettingPrecedence = 'userClassSchoolDefault' | 'classSchoolUserDefault' |
                            'schoolDefault';
export var SettingsPrecedenceArrays: { [key in SettingPrecedence]: SettingsScope[] } = {
    'userClassSchoolDefault': ['user', 'class', 'school', 'default'],
    'classSchoolUserDefault': ['class', 'school', 'user', 'default'],
    'schoolDefault': ['school', 'default']
}

export type SettingsType = {
    "editor.hoverVerbosity.showHelpOnKeywordsAndOperators": true | false,
    "editor.hoverVerbosity.showMethodDeclaration": 'none' | 'declarations' | 'declarationsAndComments',
    "editor.hoverVerbosity.showClassDeclaration": 'none' | 'declarations' | 'declarationsAndComments',
    "editor.contextSensitiveHelp.StructureStatements": "true" | "false",
    "editor.contextSensitiveHelp.ParameterHints": "true" | "false",
    "editor.autoClosingBrackets": "always" | "beforeWhitespace" | "never",
    "editor.autoClosingQuotes": "always" | "beforeWhitespace" | "never",
    "editor.autoSemicolons": true | false,
    "editor.bracketPairLines": "off" | "vertical" | "verticalAndUnderlined",
    "editor.stickyScroll": "off" | "on",
    "editor.quickFix.getterAndSetter": "offer" | "dontOffer",
    "editor.quickFix.generateConstructor": "offer" | "dontOffer",
    "editor.stopRunningProgramOnWhenEditingSourcecode": "yes" | "no",

    "formatter.forceSpacesAfterIfForWhileDo": "0" | "1" | "no",

    /** languageDependent: the ClassDiagramProvider of the current language says (ClassDiagramProvider.typeConvention) */
    "classDiagram.typeConvention": "java" | "pascal" | "languageDependent",
    "classDiagram.background": "transparent" | "white",
    "classDiagram.omitVoidReturnType": "omit" | "show",
    "classDiagram.drawCompositionDiamond": "yes" | "no",

    "explorer.fileOrder": "user-defined" | "comparator",
    "explorer.workspaceOrder": "user-defined" | "comparator",
    "programmingLanguages.java.enabled": "yes" | "no",
    "programmingLanguages.ByAssembly.enabled": "yes" | "no",
    "programmingLanguages.ByAssembly.autoIndentation": true | false,
    "programmingLanguages.ByAssembly.maximumAutoIndentation": "none" | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10,
    "programmingLanguages.Python.enabled": "yes" | "no",
    "programmingLanguages.EOS.enabled": "yes" | "no",
    /** "forbid": attributes can only be changed with methods (kreis1.radiusSetzen(20)) */
    "programmingLanguages.EOS.attributeAssignment": "allow" | "forbid",
    /** type of the attributes which describe position and size of a figure (breite, radius, ...) */
    "programmingLanguages.EOS.attributeType": "Integer" | "Real",

    "compiler.shadowedSymbolErrorLevel": "ignore" | "info" | "warning" | "error",
    "compiler.equalityOperatorForStringsCompares": "values" | "references",
    /** see StepFuser */
    "compiler.optimize.fuseSteps": "yes" | "no",
    /** "no": code of user libraries runs at full speed and single steps don't stop in it */
    "debugger.stepIntoLibraries": "yes" | "no",
    "compiler.optimize.fuseStepsOnlyWithSingleThread": "yes" | "no",
    /** ids of the system libraries (JavaSystemLibraries) a new Java workspace uses */
    "compiler.defaultLibraries": string[],

    "output.clearOutputAfterWorkspaceChange": "yes" | "no",

    "programmingLanguages.ByAssembly.defaultArchitecture": string,
    "schooladmin.functionality.pruefungen": "enabled" | "disabled",

    "pruefung.showClassDiagram": "yes" | "no",

}

export type SettingKey = keyof SettingsType;

export var SettingDefaultValues: SettingsType = {
    "editor.hoverVerbosity.showHelpOnKeywordsAndOperators": true,
    "editor.hoverVerbosity.showMethodDeclaration": 'declarationsAndComments',
    "editor.hoverVerbosity.showClassDeclaration": 'declarationsAndComments',
    "editor.contextSensitiveHelp.StructureStatements": "true",
    "editor.contextSensitiveHelp.ParameterHints": "true",
    "editor.autoClosingBrackets": "beforeWhitespace",
    "editor.autoClosingQuotes": "beforeWhitespace",
    "editor.autoSemicolons": true,
    "editor.bracketPairLines": "vertical",
    "editor.stickyScroll": "on",
    "editor.quickFix.getterAndSetter": "offer",
    "editor.quickFix.generateConstructor": "offer",
    "editor.stopRunningProgramOnWhenEditingSourcecode": "yes",

    "formatter.forceSpacesAfterIfForWhileDo": "1",
    "classDiagram.typeConvention": "languageDependent",
    "classDiagram.background": "transparent",
    "classDiagram.omitVoidReturnType": "omit",
    "classDiagram.drawCompositionDiamond": "yes",

    "explorer.fileOrder": "user-defined",
    "explorer.workspaceOrder": "user-defined",

    "compiler.equalityOperatorForStringsCompares": "values",
    "compiler.shadowedSymbolErrorLevel": "warning",
    "compiler.optimize.fuseSteps": "yes",
    "debugger.stepIntoLibraries": "no",
    "compiler.optimize.fuseStepsOnlyWithSingleThread": "yes",
    "compiler.defaultLibraries": [],

    "output.clearOutputAfterWorkspaceChange": "no",

    "programmingLanguages.java.enabled": "yes",
    "programmingLanguages.ByAssembly.enabled": "yes",
    "programmingLanguages.ByAssembly.autoIndentation": true,
    "programmingLanguages.ByAssembly.maximumAutoIndentation": 8,
    "programmingLanguages.Python.enabled": "yes",
    "programmingLanguages.EOS.enabled": "yes",
    "programmingLanguages.EOS.attributeAssignment": "allow",
    "programmingLanguages.EOS.attributeType": "Real",
    "programmingLanguages.ByAssembly.defaultArchitecture": ByArchitecture.getArchitectures()[0].identifier,
    
    "schooladmin.functionality.pruefungen": "enabled",

    "pruefung.showClassDiagram": "yes",

};

export var SettingPrecedenceValues: Partial<{ [key in SettingKey]: SettingPrecedence }> = {
    "editor.quickFix.getterAndSetter": "classSchoolUserDefault",
    "editor.quickFix.generateConstructor": "classSchoolUserDefault",
    "editor.hoverVerbosity.showHelpOnKeywordsAndOperators": "classSchoolUserDefault",
    "editor.hoverVerbosity.showMethodDeclaration": "classSchoolUserDefault",
    "editor.hoverVerbosity.showClassDeclaration": "classSchoolUserDefault",
    "editor.contextSensitiveHelp.StructureStatements": "classSchoolUserDefault",
    "editor.contextSensitiveHelp.ParameterHints": "classSchoolUserDefault",
    "schooladmin.functionality.pruefungen": "schoolDefault",
    "compiler.equalityOperatorForStringsCompares": "classSchoolUserDefault",
    "pruefung.showClassDiagram": "classSchoolUserDefault",

}

/** string[]: values of the checked options of a setting of type 'checkboxlist' */
export type SettingValue = string | number | boolean | string[] | undefined;



export interface SettingsStore {
    getValue(key: SettingKey, scope?: SettingsScope): SettingValue | undefined;
}

export class DefaultValueSettingsStore implements SettingsStore {
    getValue(key: SettingKey, scope?: SettingsScope): SettingValue | undefined {
        return SettingDefaultValues[key];
    }
}