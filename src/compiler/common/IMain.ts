import { BottomDiv } from "../../client/main/gui/BottomDiv.ts";
import { Settings } from "../../client/settings/Settings.ts";
import { GUIFile } from "../../client/workspace/File.ts";
import { Workspace } from "../../client/workspace/Workspace.ts";
import { Compiler } from "../common/Compiler.ts";
import { Disassembler } from "./disassembler/Disassembler.ts";
import { ActionManager } from "./interpreter/ActionManager.ts";
import { Interpreter } from "./interpreter/Interpreter.ts";
import { ProgrammingLanguage } from "./programminglanguage/ProgrammingLanguage.ts";
import { CompilerFile } from "./module/CompilerFile.ts";
import { IPosition } from "./range/Position.ts";
import { IRange } from "./range/Range.ts";
import type * as monaco from 'monaco-editor'
import { RightDiv } from "../../client/main/gui/RightDiv.ts";
import { Repl } from "./repl/Repl.ts";
import type { Debugger } from "./debugger/Debugger.ts";
import type { TestRunner } from "./testrunner/TestRunner.ts";


export interface IMain {

    isEmbedded(): boolean;

    getInterpreter(): Interpreter;

    getCurrentProgrammingLanguage(): ProgrammingLanguage;

    switchProgrammingLanguage(languageName: string): void;

    getCompiler(): Compiler;

    getRepl(): Repl;


    getMainEditor(): monaco.editor.IStandaloneCodeEditor;

    getReplEditor(): monaco.editor.IStandaloneCodeEditor;


    getCurrentWorkspace(): Workspace | undefined;

    /**
     * The URL a relative asset path (an image or sound a program loads by path)
     * starts from, standing in for the project folder. Only an embedding page
     * can say what that is; see ScratchAssetUrls.
     */
    getAssetBaseUrl?(): string | undefined;

    /** Files next to the page a program may load by path, see MainEmbedded's `assetFiles`. */
    getAssetFiles?(): string[];

    adjustWidthToWorld(): void;

    showFile(file?: CompilerFile): void;

    /**
     * Shows the file and reveals the position. With setCursor (default) the cursor is placed there and the editor
     * gets the keyboard focus (user clicked a link), otherwise the focus stays where it is (e.g. program pointer).
     */
    showProgramPosition(file?: CompilerFile, positionOrRange?: IPosition | IRange, setCursor?: boolean): void;

    getDisassembler(): Disassembler | undefined;

    getActionManager(): ActionManager;

    showJUnitDiv(): void;

    /**
     * undefined if the IDE has no test runner tab
     */
    getTestRunner(): TestRunner | undefined;

    getBottomDiv(): BottomDiv;
    getRightDiv(): RightDiv;

    markFilesAsStartable(files: GUIFile[], active: boolean);

    onStartFileClicked(file: GUIFile);

    getDebugger(): Debugger;
    hideDebugger(): void;
    showDebugger(): void;

    getSettings(): Settings;

    setHorizontalSliderPosition(fraction: number): void;

    /**
     * Updates error list and error counts of the current workspace (e.g. after errors have been reported
     * asynchronously by a language server)
     */
    refreshErrorDisplay(): void;


}