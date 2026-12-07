import { TreeviewNode } from "../../../tools/components/treeview/TreeviewNode";
import { TestRunnerMessages } from "../language/TestRunnerMessages";
import { TestFailureHtml } from "./TestFailureHtml";
import { TestCase, TestNode, TestResult } from "./TestFramework";
import { TestProgress } from "./TestProgress";
import type { TestRunner } from "./TestRunner";

/**
 * Entry of the TestRunner's tree: the root entry ("All tests"), a TestGroup or a TestCase.
 */
export class TestTreeviewEntry {

    children: TestTreeviewEntry[] = [];
    treeviewNode: TreeviewNode<TestTreeviewEntry, TestTreeviewEntry>;

    readonly testProgress: TestProgress = { overall: 0, passed: 0, failed: 0, classIdentifier: "", methodIdentifier: "", children: [] };

    failures: HTMLElement[] = [];   // failures of last run (only of a TestCase)

    /**
     * @param node undefined for the root entry
     * @param rootChildren children of the root entry
     */
    constructor(private testrunner: TestRunner, private parent: TestTreeviewEntry | undefined,
        public node: TestNode | undefined, rootChildren: TestNode[] = []) {

        this.testProgress.classIdentifier = node?.kind == "group" ? node.identifier : "";
        this.testProgress.methodIdentifier = node?.kind == "test" ? node.identifier : "";

        this.treeviewNode = new TreeviewNode(testrunner.testTreeview, node?.kind != "test", "", "img_test-start", this, parent);
        this.treeviewNode.onIconClicked = (element) => {
            testrunner.executeTests(element);
        }

        this.treeviewNode.onClickHandler = () => {
            this.showPosition();
        }

        this.addChildren(node ? (node.kind == "group" ? node.children : []) : rootChildren);

        this.setCaption();

    }

    showPosition() {
        let position = this.node?.position;
        if (position) {
            this.testrunner.main.showProgramPosition(position.module.file, position.range);
        }
    }

    private addChildren(childNodes: TestNode[]) {
        for (let childNode of childNodes) {
            let childEntry = new TestTreeviewEntry(this.testrunner, this, childNode);
            this.testProgress.children.push(childEntry.testProgress);
            this.children.push(childEntry);
        }
    }

    private setCaption() {
        let name: string = '';
        if (this.node?.kind == "test") {
            name = `<span class="jo_junitMethodIdentifier">${this.node.identifier}</span>`;
        } else if (this.node?.kind == "group") {
            name = `<span class="jo_junitClassIdentifier">${this.node.identifier}</span>`;
        } else {
            name = TestRunnerMessages.allTests()
        }

        this.treeviewNode.renderCaptionAsHtml = true;
        this.treeviewNode.caption = `<span class="jo_junitCaption">${name}</span>`;

        this.calculateTestProgress();

        let rightSideHtml = `<span class="jo_junit_captionRightside">${this.testProgress.passed}<span class="img_junit-passed"></span>` +
            `${this.testProgress.overall - this.testProgress.passed - this.testProgress.failed}<span class="img_junit-todo" style="left: -4px; width: 12px"></span>` +
            `${this.testProgress.failed}<span class="img_junit-failed"></span></span>`;

        this.treeviewNode.setRightPartOfCaptionHtml(rightSideHtml);
    }

    public async runTests(notifyProgressChange?: (passed: boolean) => void) {
        let thisIsGlobalTestScope: boolean = !notifyProgressChange;
        if (thisIsGlobalTestScope) {
            this.reset();
            this.calculateTestProgress();
            this.testrunner.progressbar.showProgress(this.testProgress.overall, this.testProgress.passed, this.testProgress.failed);
        }

        if (this.node?.kind == "test") {
            this.treeviewNode.setSelected(true);
            this.treeviewNode.scrollIntoView();

            await this.runSingleTest(this.node);
            if (notifyProgressChange) notifyProgressChange(this.testProgress.passed > 0);
            this.setCaption();
            if (thisIsGlobalTestScope) {
                this.testrunner.progressbar.showProgress(this.testProgress.overall, this.testProgress.passed, this.testProgress.failed);
            }
        } else {
            for (let child of this.children) {
                await child.runTests((passed: boolean) => {
                    this.setCaption();
                    if (thisIsGlobalTestScope) {
                        this.testrunner.progressbar.showProgress(this.testProgress.overall, this.testProgress.passed, this.testProgress.failed);
                    } else {
                        if (notifyProgressChange) notifyProgressChange(passed);
                    }
                });
            }


        }

        let parent = this.parent;
        while(parent != null){
            parent.setCaption();
            parent = parent.parent;
        }

    }

    private async runSingleTest(test: TestCase): Promise<void> {
        this.testrunner.printExecutingTestCaption(this.getTestHtml());

        let result: TestResult;
        try {
            result = await test.run();
        } catch (e) {
            console.error(e);
            result = { failures: [TestFailureHtml.error("" + e)] };
        }

        this.testrunner.eraseExecutingTestCaption();
        this.evaluateTestResult(result);
    }

    /**
     * identifier of the test, preceded by the identifier of its group (Java: Class.method)
     */
    private getTestHtml(): string {
        let html = `<span class="jo_junitMethodIdentifier">${this.node?.identifier}</span>`;
        let parentNode = this.parent?.node;
        if (parentNode) {
            html = `<span class="jo_junitClassIdentifier">${parentNode.identifier}</span>.` + html;
        }
        return html;
    }

    evaluateTestResult(result: TestResult) {
        this.failures = result.failures;
        if (this.failures.length == 0) {
            this.testProgress.passed++;
        } else {
            this.testProgress.failed++;
        }
        this.printResult();
        this.setCaption();
    }

    printResult() {
        let html: string = TestRunnerMessages.executingTest(this.getTestHtml());
        if (this.failures.length == 0) {
            html += `<span class="img_junit-passed jo_junitImageInline"></span>`;
        } else {
            html += `<span class="img_junit-failed jo_junitImageInline"></span>`;
        }
        let line = this.testrunner.printLine(html, 'jo_junitReportFirstLine');

        let linkSpan = <HTMLSpanElement>line.getElementsByClassName("jo_junitLink")[0];
        linkSpan.addEventListener("click", () => {
            this.showPosition();
        })

        for (let failure of this.failures) {
            this.testrunner.printFailure(failure);
        }
    }

    calculateTestProgress() {
        if (this.node?.kind == "test"){
            this.testProgress.overall = 1;
        } else {
            this.testProgress.passed = 0;
            this.testProgress.failed = 0;
            this.testProgress.overall = 0;

            this.children.forEach(c => {
                c.calculateTestProgress();
                this.testProgress.overall += c.testProgress.overall;
                this.testProgress.passed += c.testProgress.passed;
                this.testProgress.failed += c.testProgress.failed;
            });
        }
    }

    reset() {
        this.testProgress.overall = 0;
        this.testProgress.passed = 0;
        this.testProgress.failed = 0;

        this.children.forEach(c => c.reset());
    }

}
