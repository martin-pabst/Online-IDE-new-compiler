import { AssemblyLanguageDebugger } from "../../../compiler/assembly/debugger/AssemblyLanguageDebugger.js";
import { Debugger } from "../../../compiler/common/debugger/Debugger.js";
import { DebuggerTabs } from "../../../compiler/common/debugger/visual/DebuggerTabs.js";
import { IMain } from "../../../compiler/common/IMain.js";
import { ProgrammingLanguage } from "../../../compiler/common/programminglanguage/ProgrammingLanguage.js";
import { JavaDebugger } from "../../../compiler/java/debugger/JavaDebugger.js";
import { JavaVisualDebuggerSupport } from "../../../compiler/java/debugger/visual/JavaVisualDebuggerSupport.js";
import { PythonDebugger } from "../../../compiler/python/debugger/PythonDebugger.js";
import { PythonVisualDebuggerSupport } from "../../../compiler/python/debugger/visual/PythonVisualDebuggerSupport.js";

/**
 * Creates the debugger view of the language (Main and MainEmbedded, switchProgrammingLanguage). Java and python get
 * the tabs "Symbolic" and "Visualized" (visual debugger), assembly and EOS have a view without tabs.
 */
export function createDebugger(main: IMain, debuggerDiv: HTMLDivElement, withFileTreeview: boolean,
    language: ProgrammingLanguage): { debugger: Debugger, tabs?: DebuggerTabs } {
    switch (language.getDebuggerType()) {
        case "java": {
            let tabs = new DebuggerTabs(debuggerDiv);
            let debugger_ = new JavaDebugger(tabs.symbolicDiv, withFileTreeview, main);
            let support = new JavaVisualDebuggerSupport(main);
            tabs.createVisualDebugger(main, debugger_, support, "java");
            debugger_.enableVisualizeMenu(support.getVisualizableValues());
            return { debugger: debugger_, tabs: tabs };
        }
        case "python": {
            let tabs = new DebuggerTabs(debuggerDiv);
            let debugger_ = new PythonDebugger(tabs.symbolicDiv, withFileTreeview, main);
            tabs.createVisualDebugger(main, debugger_, new PythonVisualDebuggerSupport(main), "python");
            return { debugger: debugger_, tabs: tabs };
        }
        case "eos":
            return { debugger: new JavaDebugger(debuggerDiv, withFileTreeview, main) };
        case "assembly":
        default:
            return { debugger: new AssemblyLanguageDebugger(debuggerDiv, withFileTreeview, main) };
    }
}
