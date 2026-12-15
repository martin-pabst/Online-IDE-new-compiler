import type { IMain } from "../../../common/IMain";
import type { VisualDebuggerLanguageSupport } from "../../../common/debugger/visual/VisualDebugger";
import { configurationToPython } from "../../../common/debugger/visual/VisualDebuggerApi";
import type { VisualDebuggerConfiguration } from "../../../common/debugger/visual/VisualDebuggerConfiguration";
import { PythonDataFetcher } from "./PythonDataFetcher";

/**
 * Visual debugger for python programs (see VisualDebugger). Expressions are evaluated by python itself (errors are
 * shown after evaluation, there's no code completion in the expression editor).
 */
export class PythonVisualDebuggerSupport implements VisualDebuggerLanguageSupport {

    monacoLanguageId = "python";
    fetcher: PythonDataFetcher;
    thisExpression = "self";

    constructor(main: IMain) {
        this.fetcher = new PythonDataFetcher(main);
    }

    toSource(configuration: VisualDebuggerConfiguration): string {
        return configurationToPython(configuration);
    }
}
