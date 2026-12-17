import { RequiredResources } from "../interpreter/RequiredResources";
import { Slider } from "../../../tools/components/Slider";
import { Treeview } from "../../../tools/components/treeview/Treeview";
import { TreeviewNode } from '../../../tools/components/treeview/TreeviewNode';
import { DOM } from "../../../tools/DOM";
import { GUIFile } from "../../../client/workspace/File";
import { Executable } from "../Executable";
import { IMain } from "../IMain";
import { TestRunnerMessages } from "../language/TestRunnerMessages";
import { Module } from "../module/Module";
import { TestFramework, TestNode } from "./TestFramework";
import { TestProgress } from "./TestProgress";
import { TestProgressbar } from './TestProgressbar';
import { TestTreeviewEntry } from "./TestTreeviewEntry";
import '/assets/css/junit.css';
import * as monaco from 'monaco-editor';

// see https://vite.dev/guide/assets
import compileGifUrl from '/assets/graphics/compile.gif'


type MouseDownHandler = () => void;

type DecorationInfo = {
    model: monaco.editor.ITextModel,
    decorations: string[]
}


/**
 * Language-agnostic part of the test runner, shown in the bottom panel's test runner tab: tree of the tests,
 * output and progress bar of the last test run, buttons in the editor's margin which start tests and the action
 * "interpreter.startTests". There is one per IDE instance (IMain.getTestRunner).
 *
 * Finding and running tests is the job of the current programming language's TestFramework
 * (ProgrammingLanguage.getTestFramework). Languages without TestFramework have no tests.
 */
export class TestRunner {
    #decorationInfoList: DecorationInfo[] = [];

    #mouseDownHandler: Map<Module, Map<number, MouseDownHandler>> = new Map();

    /**
     * incremented whenever the tests shown get outdated, so that tests found too late are discarded
     */
    #testSearchCounter: number = 0;

    /**
     * incremented whenever a test run starts or the tests shown get outdated: results of older runs are ignored
     */
    #testRunCounter: number = 0;

    /**
     * framework which found the tests shown
     */
    #testFramework?: TestFramework;

    mainDiv?: HTMLDivElement;
    outputDiv!: HTMLDivElement;
    rightDiv!: HTMLDivElement;

    testTreeview!: Treeview<TestTreeviewEntry, TestTreeviewEntry>;

    executingTestDiv?: HTMLDivElement;

    progressbar!: TestProgressbar;
    private rootEntry?: TestTreeviewEntry;

    constructor(public main: IMain, parentElement: HTMLElement) {
        this.registerHandler();
        this.initGUI(parentElement);
    }

    initGUI(parentElement: HTMLElement) {

        if (this.mainDiv) return; // someone came along here ...

        this.mainDiv = DOM.makeDiv(parentElement, "jo_junitTestrunnerMain");

        let leftDiv = DOM.makeDiv(this.mainDiv, "jo_junitTestrunnerLeft");
        this.rightDiv = DOM.makeDiv(this.mainDiv, "jo_junitTestrunnerRight");

        this.progressbar = new TestProgressbar(this.rightDiv);
        this.outputDiv = DOM.makeDiv(this.rightDiv, "jo_junitTestrunnerOutput", "jo_scrollable");

        this.testTreeview = new Treeview(leftDiv, {
            captionLine: {
                enabled: false
            },
            initialExpandCollapseState: 'expanded',
            buttonAddFolders: false,
            buttonAddElements: false,
            withDeleteButtons: false,
            isDragAndDropSource: false,
            contextMenu: {

            },
            withSelection: true,
            orderBy: "comparator"
        })

        this.testTreeview.contextMenuProvider = (element: TestTreeviewEntry, node: TreeviewNode<TestTreeviewEntry, TestTreeviewEntry>) => {
            return [
                {
                    caption: element.children.length > 0 ? TestRunnerMessages.startTests() : TestRunnerMessages.startTest(),
                    callback: (element, node) => {
                        this.executeTests(element);
                    }
                }
            ]
        }

        new Slider(leftDiv, false, false, () => { });

    }

    registerHandler() {
        this.main.getActionManager().registerAction("interpreter.startTests", [], TestRunnerMessages.ExecuteAllTestsInWorkspace(), (name) => {
            this.executeAllTests();
        });

        let editor = this.main.getMainEditor();

        editor.onMouseDown((e: monaco.editor.IEditorMouseEvent) => {
            if (e.target.type != monaco.editor.MouseTargetType.GUTTER_LINE_DECORATIONS) {
                return;
            }

            let model = editor.getModel();
            let module = this.main.getCurrentWorkspace()?.getModuleForMonacoModel(model);
            if (!module) return;

            if (this.onMarginMouseDown(module, e.target.position.lineNumber)) {
                // The start button lies where monaco shows its folding icon. In python the button's line (def, class)
                // starts a folding region, which monaco would toggle on mouse up, so its folding controller forgets
                // the mouse down. Its mouse listeners are registered anew whenever the editor gets another model, i.e.
                // after this one: the microtask runs after all of them. Not public API: if monaco renames the field,
                // the region is toggled again, nothing else happens.
                let foldingController = <any>editor.getContribution("editor.contrib.folding");
                queueMicrotask(() => {
                    if (foldingController && "mouseDownInfo" in foldingController) foldingController.mouseDownInfo = null;
                });
            }
            return;
        });

        this.main.getInterpreter().eventManager.on("afterExcecutableInitialized", this.onAfterExecutableInitialized, this);
    }

    /**
     * @returns true if the line has a start button (whose tests have been started)
     */
    onMarginMouseDown(module: Module, lineNumber: number): boolean {
        let handler = this.#mouseDownHandler.get(module)?.get(lineNumber);
        if (!handler) return false;
        handler();
        return true;
    }

    async onAfterExecutableInitialized(executable: Executable) {
        let testSearch = ++this.#testSearchCounter;

        let testFramework = this.main.getCurrentProgrammingLanguage()?.getTestFramework(this.main);
        let tests: TestNode[] = testFramework ? await testFramework.findTests(executable) : [];

        if (testSearch != this.#testSearchCounter) return;  // outdated meanwhile

        this.#showTests(tests, testFramework);
    }

    #showTests(tests: TestNode[], testFramework: TestFramework | undefined) {
        this.#removeStartButtons();
        this.testTreeview.clear();
        this.rootEntry = undefined;
        this.#testFramework = testFramework;
        this.#testRunCounter++;

        if (!testFramework) {
            this.clearOutput();
            return;
        }

        let testCount = TestRunner.#countTests(tests);
        if (testCount == 0) {
            testFramework.getNoTestsAvailableHtml().then((html) => {
                this.outputDiv.setHTMLUnsafe(html);
            });
        } else {
            this.outputDiv.setHTMLUnsafe(TestRunnerMessages.testsFound(testCount));
        }

        this.#addStartButtons(tests);

        this.rootEntry = new TestTreeviewEntry(this, undefined, undefined, tests);
    }

    static #countTests(nodes: TestNode[]): number {
        return nodes.reduce((sum, node) => sum + (node.kind == "test" ? 1 : TestRunner.#countTests(node.children)), 0);
    }

    #removeStartButtons() {
        this.#decorationInfoList.forEach(decorationInfo => {
            if (!decorationInfo.model.isDisposed()) decorationInfo.model.deltaDecorations(decorationInfo.decorations, []);
        });
        this.#decorationInfoList = [];

        this.#mouseDownHandler.clear();
    }

    #addStartButtons(tests: TestNode[]) {
        let decorationsByModel: Map<monaco.editor.ITextModel, monaco.editor.IModelDeltaDecoration[]> = new Map();

        let addStartButtons = (node: TestNode) => {
            if (node.position && node.startButtonLine !== undefined) {
                let module = node.position.module;
                let model = module.file instanceof GUIFile ? module.file.getMonacoModel() : undefined;
                if (model) {
                    let decorations = decorationsByModel.get(model);
                    if (!decorations) {
                        decorations = [];
                        decorationsByModel.set(model, decorations);
                    }
                    decorations.push(this.#getDecoration(module, node.startButtonLine, () => {
                        this.executeTests(this.#findTreeviewEntry(node));
                    }));
                }
            }

            if (node.kind == "group") node.children.forEach(addStartButtons);
        }

        tests.forEach(addStartButtons);

        decorationsByModel.forEach((decorations, model) => {
            this.#decorationInfoList.push({
                model: model,
                decorations: model.deltaDecorations([], decorations)
            });
        });
    }

    #getDecoration(module: Module, lineNumber: number, mouseDownHandler: MouseDownHandler): monaco.editor.IModelDeltaDecoration {
        let map = this.#mouseDownHandler.get(module);
        if (!map) {
            map = new Map<number, MouseDownHandler>();
            this.#mouseDownHandler.set(module, map);
        }

        map.set(lineNumber, mouseDownHandler);

        return {
            range: { startLineNumber: lineNumber, endLineNumber: lineNumber, startColumn: 1, endColumn: 1 },
            options: {
                marginClassName: "jo_margin_start_test",
                stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,

            }
        }
    }

    printLine(caption: string, cssClass?: string): HTMLDivElement {
        let captionLine = DOM.makeDiv(this.outputDiv, cssClass);
        captionLine.innerHTML = caption;
        return captionLine;
    }

    printFailure(failure: HTMLElement) {
        this.outputDiv.appendChild(failure);
    }

    printExecutingTestCaption(testHtml: string) {
        this.executingTestDiv = DOM.makeDiv(this.outputDiv);
        this.executingTestDiv.style.marginTop = '5px';
        this.executingTestDiv.innerHTML = TestRunnerMessages.executingTest(testHtml) +
            `<img src="${compileGifUrl}" />`;
        // this.executingTestDiv.scrollIntoView();
    }

    eraseExecutingTestCaption() {
        this.executingTestDiv?.remove();
    }

    clearOutput() {
        this.outputDiv.innerHTML = '';
    }

    /**
     * Removes the tests (tree, buttons in the editor's margin) and the output, e.g. before the workspace changes.
     */
    clear() {
        this.#testSearchCounter++;
        this.#testRunCounter++;
        this.#testFramework = undefined;
        this.#removeStartButtons();
        this.testTreeview?.clear();
        this.rootEntry = undefined;
        this.clearOutput();
    }

    #findTreeviewEntry(node: TestNode): TestTreeviewEntry | undefined {
        return this.testTreeview.nodes.find(entry => entry.externalObject?.node == node)?.externalObject ?? undefined;
    }

    async executeAllTests() {
        await this.executeTests(this.rootEntry);
    }

    async executeTests(treeviewEntry: TestTreeviewEntry | undefined) {
        let testRun = ++this.#testRunCounter;
        this.main.getInterpreter().printManager.clear();
        this.main.showJUnitDiv();
        if (treeviewEntry) {
            treeviewEntry.treeviewNode.setSelected(true);
            this.clearOutput();
            const resources = RequiredResources.whenLoaded();
            if (resources) await resources;
            if (testRun != this.#testRunCounter) return;
            await treeviewEntry.runTests(this.#testFramework, () => testRun == this.#testRunCounter);
        }
        // a newer run reports its own end
        if (testRun != this.#testRunCounter) return;
        // e.g. the run has been stopped while a test was running
        this.eraseExecutingTestCaption();
        this.main.getInterpreter().eventManager.fire("done");
    }

    /**
     * Results of the last test run, undefined if the current language has no tests
     */
    getProgress(): TestProgress | undefined {
        return this.rootEntry?.testProgress;
    }

}
