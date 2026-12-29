import { TranslatedText } from "../../tools/language/LanguageManager";
import type { Main } from "../main/Main";
import { SettingsMessages } from "./SettingsMessages";
import hoverOverOperator from '/assets/graphics/settings/hover_over_operator.png';
import hoverOverMethod from '/assets/graphics/settings/hover_over_method.png';
import hoverOverClass from '/assets/graphics/settings/hover_over_class.png';
import scopeLines from '/assets/graphics/settings/scope_lines.png';
import classDiagram from '/assets/graphics/settings/class_diagram.png';
import explorer from '/assets/graphics/settings/explorer.png';
import parameterHints from '/assets/graphics/settings/parameter_hints.png';
import structureStatement from '/assets/graphics/settings/structure_statement_help.png';
import variableShadowingError from '/assets/graphics/settings/variable_shadowing_error.png';
import showHelpForKeywords from '/assets/graphics/settings/show_help_for_keywords.png';

import type * as monaco from 'monaco-editor'
import { SettingKey, SettingsScope, SettingValue } from "./SettingsStore";
import { ByArchitecture } from "../../compiler/assembly/byassembly/ByArchitecture";
import { JavaSystemLibraries } from "../../compiler/java/runtime/JavaSystemLibraries";


export type SettingValues = Partial<Record<SettingKey, SettingValue>>;

export type SettingsMetadataType = 'setting' | 'group' | 'caption';

export type SettingsAction = (main: Main, value: SettingValue) => void;

export type SettingMetadata = {
    key: SettingKey;
    settingType: 'setting',
    scopes?: SettingsScope[]; // Optional scopes for the setting
    name: TranslatedText;
    description: TranslatedText | undefined;
    /** checkboxlist: any number of optionValues can be checked, the setting's value is the array of the checked ones */
    type: 'enumeration' | 'string' | 'boolean' | 'checkboxlist';
    optionValues?: SettingValue[]; // For string settings with predefined options
    optionTexts?: TranslatedText[]; // For string settings with translated options
    /**
     * Values ordered from the most restrictive to the most generous one. If a student's classes have different
     * values, the most restrictive one wins (see ClassSettingsMerger). Required for settings whose class value is
     * binding (SettingPrecedenceValues 'classSchoolUserDefault').
     */
    restrictiveness?: SettingValue[];
    action?: SettingsAction; // Optional action to perform when the setting is changed
    image?: string;
    imageWidth?: string;
}

export type CaptionMetadata = {
    settingType: 'caption';
    identifier: TranslatedText;
}

export type GroupOfSettingMetadata = {
    settingType: 'group';
    scopes?: SettingsScope[]; // Optional scopes for the group
    name: TranslatedText;
    description: TranslatedText | undefined;
    settings: (SettingMetadata | GroupOfSettingMetadata | CaptionMetadata)[];
    image?: string;
    isSchooladminOnly?: boolean; // Optional flag to indicate if the group is only for schooladmin users
}

export var AllSettingsMetadata: GroupOfSettingMetadata[] = [
    {
        settingType: 'group',
        name: SettingsMessages.EditorSettingsName,
        description: SettingsMessages.EditorSettingsDescription,
        settings: [
            {
                settingType: 'group',
                name: SettingsMessages.HoverVerbosityName,
                description: SettingsMessages.HoverVerbosityDescription,
                settings: [
                    {
                        key: "editor.hoverVerbosity.showHelpOnKeywordsAndOperators",
                        restrictiveness: [false, true],
                        settingType: 'setting',
                        name: SettingsMessages.ShowHelpOnKeywordsAndOperators,
                        description: undefined,
                        type: 'boolean',
                        image: hoverOverOperator,
                    },
                    {
                        key: "editor.hoverVerbosity.showMethodDeclaration",
                        restrictiveness: ['none', 'declarations', 'declarationsAndComments'],
                        settingType: 'setting',
                        name: SettingsMessages.ShowMethodDeclaration,
                        description: undefined,
                        type: 'enumeration',
                        optionValues: ['none', 'declarations', 'declarationsAndComments'],
                        optionTexts: [
                            SettingsMessages.None,
                            SettingsMessages.Declarations,
                            SettingsMessages.DeclarationsAndComments
                        ],
                        image: hoverOverMethod,
                    },
                    {
                        key: "editor.hoverVerbosity.showClassDeclaration",
                        restrictiveness: ['none', 'declarations', 'declarationsAndComments'],
                        settingType: 'setting',
                        name: SettingsMessages.ShowClassDeclaration,
                        description: undefined,
                        type: 'enumeration',
                        optionValues: ['none', 'declarations', 'declarationsAndComments'],
                        optionTexts: [
                            SettingsMessages.None,
                            SettingsMessages.Declarations,
                            SettingsMessages.DeclarationsAndComments
                        ],
                        image: hoverOverClass
                    },

                ]
            },
            {
                settingType: 'group',
                name: SettingsMessages.ContextSensitiveHelpName,
                description: SettingsMessages.ContextSensitiveHelpDescription,
                settings: [
                    {
                        key: "editor.contextSensitiveHelp.StructureStatements",
                        restrictiveness: ['false', 'true'],
                        settingType: 'setting',
                        name: SettingsMessages.ShowStructureStatementHelp,
                        description: undefined,
                        type: 'enumeration',
                        optionValues: ['false', 'true'],
                        optionTexts: [
                            SettingsMessages.OptionFalse,
                            SettingsMessages.OptionTrue,
                        ],
                        image: structureStatement,
                        imageWidth: "400px",
                    },
                    {
                        key: "editor.contextSensitiveHelp.ParameterHints",
                        restrictiveness: ['false', 'true'],
                        settingType: 'setting',
                        name: SettingsMessages.ContextSensitiveHelpParameterHintsName,
                        description: SettingsMessages.ContextSensitiveHelpParameterHintsDescription,
                        type: 'enumeration',
                        optionValues: ['false', 'true'],
                        optionTexts: [
                            SettingsMessages.OptionFalse,
                            SettingsMessages.OptionTrue,
                        ],
                        image: parameterHints,
                        action: (main, value) => {
                            main.getMainEditor().updateOptions({
                                parameterHints: {
                                    enabled: (value === 'true'),
                                    cycle: true
                                }
                            })
                        }

                    },

                ]
            },
            {
                settingType: 'group',
                name: SettingsMessages.TypingAssistanceName,
                description: SettingsMessages.TypingAssistanceDescription,
                settings: [
                    {
                        key: "editor.autoClosingBrackets",
                        settingType: 'setting',
                        name: SettingsMessages.AutoClosingBracketsName,
                        description: SettingsMessages.AutoClosingBracketsDescription,
                        type: 'enumeration',
                        optionValues: ["always", "beforeWhitespace", "never"],
                        optionTexts: [SettingsMessages.AutoClosingBracketsAlways,
                        SettingsMessages.AutoClosingBracketsBeforeWhitespace,
                        SettingsMessages.AutoClosingBracketsNever],
                        action: (main, value) => {
                            main.getMainEditor().updateOptions({
                                autoClosingBrackets: value as monaco.editor.EditorAutoClosingStrategy
                            })
                        }
                    },
                    {
                        key: "editor.autoClosingQuotes",
                        settingType: 'setting',
                        name: SettingsMessages.AutoClosingQuotesName,
                        description: SettingsMessages.AutoClosingQuotesDescription,
                        type: 'enumeration',
                        optionValues: ["always", "beforeWhitespace", "never"],
                        optionTexts: [SettingsMessages.AutoClosingBracketsAlways,
                        SettingsMessages.AutoClosingBracketsBeforeWhitespace,
                        SettingsMessages.AutoClosingBracketsNever],
                        action: (main, value) => {
                            main.getMainEditor().updateOptions({
                                autoClosingQuotes: value as monaco.editor.EditorAutoClosingStrategy
                            })
                        }
                    },
                    {
                        key: "editor.autoSemicolons",
                        settingType: 'setting',
                        name: SettingsMessages.AutoSemicolonsName,
                        description: SettingsMessages.AutoSemicolonsDescription,
                        type: 'boolean',
                        optionTexts: [SettingsMessages.On, SettingsMessages.Off],
                    },

                ]
            },
            {
                settingType: 'group',
                name: SettingsMessages.EditorFormatterSettings,
                description: SettingsMessages.EditorFormatterSettingsDescription,
                settings: [
                    {
                        settingType: 'caption',
                        identifier: SettingsMessages.JavaName
                    },
                    {
                        key: "formatter.forceSpacesAfterIfForWhileDo",
                        settingType: 'setting',
                        name: SettingsMessages.ForceSpacesAfterIfForWhileDoName,
                        description: SettingsMessages.ForceSpacesAfterIfForWhileDoDescription,
                        type: 'enumeration',
                        optionValues: ["0", "1", "no"],
                        optionTexts: [SettingsMessages.zero, SettingsMessages.one, SettingsMessages.dontForce],
                        action: (main, value) => {
                            main.editor.editor.getAction("editor.action.formatDocument").run();
                        }
                    },
                    {
                        settingType: 'caption',
                        identifier: SettingsMessages.AssemblyName
                    },
                    {
                        key: "programmingLanguages.ByAssembly.autoIndentation",
                        settingType: 'setting',
                        name: SettingsMessages.AssemblyAutoIndentationName,
                        description: SettingsMessages.AssemblyAutoIndentationDescription,
                        type: 'boolean',
                        optionTexts: [SettingsMessages.On, SettingsMessages.Off],
                    },
                    {
                        key: "programmingLanguages.ByAssembly.maximumAutoIndentation",
                        settingType: 'setting',
                        name: SettingsMessages.AssemblyMaximumAutoIndentationName,
                        description: SettingsMessages.AssemblyMaximumAutoIndentationDescription,
                        type: 'enumeration',
                        optionValues: ["none", 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
                        optionTexts: [
                            SettingsMessages.None,
                            () => "1",
                            () => "2",
                            () => "3",
                            () => "4",
                            () => "5",
                            () => "6",
                            () => "7",
                            () => "8",
                            () => "9",
                            () => "10",
                        ],
                    }
                ]
            },
            {
                settingType: 'group',
                name: SettingsMessages.EditorViewSettings,
                description: SettingsMessages.EditorViewSettingsDescription,
                settings: [
                    {
                        key: "editor.bracketPairLines",
                        settingType: 'setting',
                        name: SettingsMessages.BracketPairLines,
                        description: SettingsMessages.BracketPairLinesDescription,
                        type: 'enumeration',
                        optionValues: ["off", "vertical", "verticalAndUnderlined"],
                        optionTexts: [SettingsMessages.BracketPairLinesOff,
                        SettingsMessages.BracketPairLinesVertical,
                        SettingsMessages.BracketPairLinesVerticalAndUnderlined],
                        action: (main, value) => {
                            main.getMainEditor().updateOptions({
                                guides: {
                                    bracketPairs: value !== 'off',
                                    highlightActiveBracketPair: value !== 'off',
                                    bracketPairsHorizontal: (value === 'verticalAndUnderlined')
                                } as monaco.editor.IGuidesOptions
                            })
                        },
                        image: scopeLines
                    },
                    {
                        key: "editor.stickyScroll",
                        settingType: 'setting',
                        name: SettingsMessages.StickyScroll,
                        description: SettingsMessages.StickyScrollDescription,
                        type: 'enumeration',
                        optionValues: ["off", "on"],
                        optionTexts: [SettingsMessages.Off, SettingsMessages.On],
                        action: (main, value) => {
                            main.getMainEditor().updateOptions({
                                stickyScroll: {
                                    enabled: value !== 'off'
                                } as monaco.editor.IEditorStickyScrollOptions
                            })
                        }
                    }

                ]
            },
            {
                settingType: 'group',
                name: SettingsMessages.EditorQuickFixSettingsName,
                description: SettingsMessages.EditorQuickFixSettingsDescription,
                settings: [
                    {
                        key: "editor.quickFix.getterAndSetter",
                        restrictiveness: ['dontOffer', 'offer'],
                        settingType: 'setting',
                        name: SettingsMessages.EditorQuickFixGetterSetterName,
                        description: SettingsMessages.EditorQuickFixGetterSetterDescription,
                        type: 'enumeration',
                        optionValues: ["offer", "dontOffer"],
                        optionTexts: [SettingsMessages.offer, SettingsMessages.dontOffer],
                        action: (main, value) => {
                            main.getCompiler().forceRecompilation();
                        },
                    },
                    {
                        key: "editor.quickFix.generateConstructor",
                        restrictiveness: ['dontOffer', 'offer'],
                        settingType: 'setting',
                        name: SettingsMessages.EditorQuickFixGenerateConstructorName,
                        description: SettingsMessages.EditorQuickFixGenerateConstructorDescription,
                        type: 'enumeration',
                        optionValues: ["offer", "dontOffer"],
                        optionTexts: [SettingsMessages.offer, SettingsMessages.dontOffer]
                    },
                ]
            },
            {
                settingType: 'group',
                name: SettingsMessages.EditorMiscellaneousName,
                description: SettingsMessages.EditorMiscellaneousDescription,
                settings: [
                    {
                        key: "editor.stopRunningProgramOnWhenEditingSourcecode",
                        settingType: 'setting',
                        name: SettingsMessages.EditorStopRunningProgramOnWhenEditingSourcecodeName,
                        description: SettingsMessages.EditorStopRunningProgramOnWhenEditingSourcecodeDescription,
                        type: 'enumeration',
                        optionValues: ["yes", "no"],
                        optionTexts: [SettingsMessages.yes, SettingsMessages.no]
                    }
                ]
            }

        ]
    },
    {
        settingType: 'group',
        name: SettingsMessages.ClassDiagramSettingsName,
        description: SettingsMessages.ClassDiagramSettingsDescription,
        image: classDiagram,
        settings: [
            {
                key: "classDiagram.typeConvention",
                settingType: 'setting',
                name: SettingsMessages.ClassDiagramTypeConventionName,
                description: SettingsMessages.ClassDiagramTypeConventionDescription,
                type: 'enumeration',
                optionValues: ["java", "pascal", "languageDependent"],
                optionTexts: [
                    SettingsMessages.ClassDiagramTypeConventionJava,
                    SettingsMessages.ClassDiagramTypeConventionPascal,
                    SettingsMessages.ClassDiagramTypeConventionLanguageDependent
                ],
                action: (main, value) => {
                    main.drawClassDiagrams(false);
                }
            },
            {
                key: "classDiagram.background",
                settingType: 'setting',
                name: SettingsMessages.ClassDiagramBackground,
                description: SettingsMessages.ClassDiagramBackgroundDescription,
                type: 'enumeration',
                optionValues: ["transparent", "white"],
                optionTexts: [
                    SettingsMessages.ClassDiagramBackgroundTransparent,
                    SettingsMessages.ClassDiagramBackgroundWhite
                ],
            },
            {
                key: "classDiagram.omitVoidReturnType",
                settingType: 'setting',
                name: SettingsMessages.classDiagramOmitVoidReturnType,
                description: SettingsMessages.ClassDiagramOmitVoidReturnTypeDescription,
                type: 'enumeration',
                optionValues: ["show", "omit"],
                optionTexts: [SettingsMessages.show, SettingsMessages.omit],
                action: (main, value) => {
                    main.drawClassDiagrams(false);
                }
            },
            {
                key: "classDiagram.drawCompositionDiamond",
                settingType: 'setting',
                name: SettingsMessages.ClassDiagramDrawCompositionDiamond,
                description: SettingsMessages.ClassDiagramDrawCompositionDiamondDescription,
                type: 'enumeration',
                optionValues: ["yes", "no"],
                optionTexts: [
                    SettingsMessages.CompositionDiamondYes,
                    SettingsMessages.CompositionDiamondNo
                ],
                action: (main, value) => {
                    main.drawClassDiagrams(false);
                }
            }
        ]
    },
    {
        settingType: 'group',
        name: SettingsMessages.ExplorerSettingsName,
        description: SettingsMessages.ExplorerSettingsDescription,
        image: explorer,
        settings: [
            {
                key: "explorer.fileOrder",
                settingType: 'setting',
                name: SettingsMessages.ExplorerFileOrderName,
                description: SettingsMessages.ExplorerFileOrderDescription,
                type: 'enumeration',
                optionValues: ["comparator", "user-defined"],
                optionTexts: [
                    SettingsMessages.ExplorerOrderComparator,
                    SettingsMessages.ExplorerOrderUserDefined
                ],
                action: (main, value) => {
                    let treeview = main.projectExplorer.fileTreeview;
                    treeview.config.orderBy = value as 'comparator' | 'user-defined';
                    treeview.sort();
                }
            },
            {
                key: "explorer.workspaceOrder",
                settingType: 'setting',
                name: SettingsMessages.ExplorerWorkspaceOrderName,
                description: SettingsMessages.ExplorerWorkspaceOrderDescription,
                type: 'enumeration',
                optionValues: ["comparator", "user-defined"],
                optionTexts: [
                    SettingsMessages.ExplorerOrderComparator,
                    SettingsMessages.ExplorerOrderUserDefined
                ],
                action: (main, value) => {
                    let treeview = main.projectExplorer.workspaceTreeview;
                    treeview.config.orderBy = value as 'comparator' | 'user-defined';
                    treeview.sort();
                }
            },
        ]
    },
    {
        settingType: 'group',
        name: SettingsMessages.CompilerSettingsName,
        description: SettingsMessages.CompilerSettingsDescription,
        settings: [
            {
                key: "compiler.shadowedSymbolErrorLevel",
                settingType: 'setting',
                name: SettingsMessages.CompilerShadowedSymbolErrorLevelName,
                description: SettingsMessages.CompilerShadowedSymbolErrorLevelDescription,
                type: 'enumeration',
                optionValues: ["ignore", "info", "warning", "error"],
                optionTexts: [
                    SettingsMessages.ErrorLevelIgnore,
                    SettingsMessages.ErrorLevelInfo,
                    SettingsMessages.ErrorLevelWarning,
                    SettingsMessages.ErrorLevelError,
                ],
                action: (main, value) => {
                    main.getCompiler().forceRecompilation();
                },
                image: variableShadowingError
            },
            {
                key: "compiler.equalityOperatorForStringsCompares",
                restrictiveness: ['references', 'values'],
                settingType: 'setting',
                name: SettingsMessages.EqualityOperatorForStringsComparesName,
                description: SettingsMessages.EqualityOperatorForStringsComparesDescription,
                type: 'enumeration',
                optionValues: ["values", "references"],
                optionTexts: [
                    SettingsMessages.EqualityOperatorForStringsComparesValues,
                    SettingsMessages.EqualityOperatorForStringsComparesReferences,
                ],
                action: (main, value) => {
                    main.getCompiler().forceRecompilation();
                }
            },
            {
                settingType: 'group',
                name: SettingsMessages.DefaultLibrariesGroupName,
                description: SettingsMessages.DefaultLibrariesGroupDescription,
                settings: [
                    {
                        key: "compiler.defaultLibraries",
                        settingType: 'setting',
                        name: SettingsMessages.DefaultLibrariesName,
                        description: SettingsMessages.DefaultLibrariesDescription,
                        type: 'checkboxlist',
                        optionValues: JavaSystemLibraries.map(library => library.id),
                        optionTexts: JavaSystemLibraries.map(library => () => library.identifier)
                    }
                ]
            },
            {
                settingType: 'group',
                name: SettingsMessages.CompilerOptimizeName,
                description: SettingsMessages.CompilerOptimizeDescription,
                settings: [
                    // the interpreter reads both settings whenever a program starts or continues
                    {
                        key: "compiler.optimize.fuseSteps",
                        settingType: 'setting',
                        name: SettingsMessages.CompilerFuseStepsName,
                        description: SettingsMessages.CompilerFuseStepsDescription,
                        type: 'enumeration',
                        optionValues: ["yes", "no"],
                        optionTexts: [SettingsMessages.yes, SettingsMessages.no]
                    },
                    {
                        key: "compiler.optimize.fuseStepsOnlyWithSingleThread",
                        settingType: 'setting',
                        name: SettingsMessages.CompilerFuseStepsOnlyWithSingleThreadName,
                        description: SettingsMessages.CompilerFuseStepsOnlyWithSingleThreadDescription,
                        type: 'enumeration',
                        optionValues: ["yes", "no"],
                        optionTexts: [SettingsMessages.yes, SettingsMessages.no]
                    }
                ]
            },
            {
                settingType: 'group',
                name: SettingsMessages.DebuggerSettingsName,
                description: SettingsMessages.DebuggerSettingsDescription,
                settings: [
                    // the interpreter reads it whenever a program starts or continues
                    {
                        key: "debugger.stepIntoLibraries",
                        settingType: 'setting',
                        name: SettingsMessages.DebuggerStepIntoLibrariesName,
                        description: SettingsMessages.DebuggerStepIntoLibrariesDescription,
                        type: 'enumeration',
                        optionValues: ["yes", "no"],
                        optionTexts: [SettingsMessages.yes, SettingsMessages.no]
                    }
                ]
            }
        ]
    },
    {
        settingType: 'group',
        name: SettingsMessages.OutputSettingsName,
        description: SettingsMessages.OutputSettingsDescription,
        settings: [
            {
                key: "output.clearOutputAfterWorkspaceChange",
                settingType: 'setting',
                name: SettingsMessages.clearOutputAfterWorkspaceChangeName,
                description: SettingsMessages.clearOutputAfterWorkspaceChangeDescription,
                type: 'enumeration',
                optionValues: ["yes", "no"],
                optionTexts: [
                    SettingsMessages.yes,
                    SettingsMessages.no,
                ]
            }
        ]
    },
    {
        settingType: 'group',
        name: SettingsMessages.ProgrammingLanguagesSettingsName,
        description: SettingsMessages.ProgrammingLanguagesSettingsDescription,
        settings: [
            {
                settingType: 'group',
                name: SettingsMessages.AssemblyName,
                description: SettingsMessages.AssemblyDescription,
                settings: [
                    {
                        key: "programmingLanguages.ByAssembly.enabled",
                        settingType: 'setting',
                        name: SettingsMessages.AssemblyEnabledName,
                        description: SettingsMessages.AssemblyEnabledDescription,
                        type: 'enumeration',
                        optionValues: ["yes", "no"],
                        optionTexts: [
                            SettingsMessages.yes,
                            SettingsMessages.no
                        ],
                        action: (main, value) => {
                            let treeview = main.projectExplorer.workspaceTreeview;
                            treeview.config.orderBy = value as 'comparator' | 'user-defined';
                            treeview.sort();
                        }
                    },
                    {
                        key: "programmingLanguages.ByAssembly.defaultArchitecture",
                        settingType: 'setting',
                        name: SettingsMessages.AssemblyDefaultArchitectureName,
                        description: SettingsMessages.AssemblyDefaultArchitectureDescription,
                        type: 'enumeration',
                        optionValues: ByArchitecture.getArchitectures().map(arch => arch.identifier),
                        optionTexts: ByArchitecture.getArchitectures().map(arch => arch.getLocalizedName()),

                    }

                ]
            },
            {
                settingType: 'group',
                name: SettingsMessages.PythonName,
                description: SettingsMessages.PythonDescription,
                settings: [
                    {
                        key: "programmingLanguages.Python.enabled",
                        settingType: 'setting',
                        name: SettingsMessages.PythonEnabledName,
                        description: SettingsMessages.PythonEnabledDescription,
                        type: 'enumeration',
                        optionValues: ["yes", "no"],
                        optionTexts: [
                            SettingsMessages.yes,
                            SettingsMessages.no
                        ]
                    }
                ]
            },
            {
                settingType: 'group',
                name: SettingsMessages.EosName,
                description: SettingsMessages.EosDescription,
                settings: [
                    {
                        key: "programmingLanguages.EOS.enabled",
                        settingType: 'setting',
                        name: SettingsMessages.EosEnabledName,
                        description: SettingsMessages.EosEnabledDescription,
                        type: 'enumeration',
                        optionValues: ["yes", "no"],
                        optionTexts: [
                            SettingsMessages.yes,
                            SettingsMessages.no
                        ]
                    },
                    {
                        key: "programmingLanguages.EOS.attributeAssignment",
                        settingType: 'setting',
                        name: SettingsMessages.EosAttributeAssignmentName,
                        description: SettingsMessages.EosAttributeAssignmentDescription,
                        type: 'enumeration',
                        optionValues: ["allow", "forbid"],
                        optionTexts: [
                            SettingsMessages.EosAttributeAssignmentAllow,
                            SettingsMessages.EosAttributeAssignmentForbid
                        ],
                        action: (main) => {
                            main.getCompiler()?.triggerCompile();
                        }
                    },
                    {
                        key: "programmingLanguages.EOS.attributeType",
                        settingType: 'setting',
                        name: SettingsMessages.EosAttributeTypeName,
                        description: SettingsMessages.EosAttributeTypeDescription,
                        type: 'enumeration',
                        optionValues: ["Integer", "Real"],
                        optionTexts: [() => "Integer", () => "Real"],
                        action: (main) => {
                            main.getCompiler()?.triggerCompile();
                        }
                    }
                ]
            }
        ]
    },
    {
        settingType: 'group',
        name: SettingsMessages.PruefungenSettingsName,
        description: SettingsMessages.PruefungenSettingsDescription,
        isSchooladminOnly: true, // This group is only for schooladmin users
        settings: [
            {
                key: "schooladmin.functionality.pruefungen",
                settingType: 'setting',
                name: SettingsMessages.EnablePruefungFunctionalityName,
                description: SettingsMessages.EnablePruefungFunctionalityDescription,
                type: 'enumeration',
                optionValues: ["enabled", "disabled"],
                optionTexts: [
                    SettingsMessages.enabled,
                    SettingsMessages.disabled
                ],
                action: (main, value) => {
                    main.teacherExplorer.initPruefungButtons();
                }
            },
        ]
    },
    {
        settingType: 'group',
        name: SettingsMessages.PruefungenSettingsDetailName,
        description: SettingsMessages.PruefungenSettingsDetailDescription,
        settings: [
            {
                key: "pruefung.showClassDiagram",
                restrictiveness: ['no', 'yes'],
                settingType: 'setting',
                name: SettingsMessages.ShowClassDiagramName,
                description: SettingsMessages.ShowClassDiagramDescription,
                type: 'enumeration',
                optionValues: ["yes", "no"],
                optionTexts: [
                    SettingsMessages.yes,
                    SettingsMessages.no
                ]
            }
        ]
    },

]