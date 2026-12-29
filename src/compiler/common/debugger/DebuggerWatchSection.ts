import { Treeview } from "../../../tools/components/treeview/Treeview.ts";
import { TreeviewNode } from "../../../tools/components/treeview/TreeviewNode.ts";
import type { InterpreterRepl } from "../repl/InterpreterRepl.ts";
import { Interpreter } from "../interpreter/Interpreter.ts";
import { JavaDebugger } from "../../java/debugger/JavaDebugger.ts";
import { DebuggerWatchEntry } from "./DebuggerWatchEntry.ts";
import { ValueRenderer } from "./ValueRenderer.ts";
import * as monaco from 'monaco-editor'


export class DebuggerWatchSection {

    private lastRepl?: InterpreterRepl;

    constructor(private treeview: Treeview<DebuggerWatchEntry, DebuggerWatchEntry>, private debugger_: JavaDebugger){

        treeview.newNodeCallback = async (text: string, node: TreeviewNode<DebuggerWatchEntry, DebuggerWatchEntry>) => {
            let dwe = new DebuggerWatchEntry(text);
            node.renderCaptionAsHtml = true;
            if(this.lastRepl) this.updateNode(node, dwe, this.lastRepl);
            return dwe;
        }

        treeview.deleteCallback = async (debuggerWatchEntry: DebuggerWatchEntry | null) => {
            return true;
        }

    }

    update(interpreter: Interpreter){
        let repl: InterpreterRepl | undefined = <InterpreterRepl> this.debugger_.main.getRepl();
        if(!repl){
            repl = this.lastRepl;
        }
        if(!repl) return;
        this.lastRepl = repl;

        for(let node of this.treeview.nodes){
            let we = node.externalObject;
            if(!we) continue;
            this.updateNode(node, we, repl);
        }
    }

    private updateNode(node: TreeviewNode<DebuggerWatchEntry, DebuggerWatchEntry>, debuggerWatchEntry: DebuggerWatchEntry, repl: InterpreterRepl){

        let valueAsString: string = "---"
        let value = repl.executeSynchronously(debuggerWatchEntry.term);
        debuggerWatchEntry.value = value;
        if(value?.text !== undefined){
            valueAsString = repl.returnValueToConsoleText(value) ?? valueAsString;
        } else if(value){
            valueAsString = ValueRenderer.renderValue(value.value, 20);
        }

        monaco.editor.colorize(debuggerWatchEntry.term + " = " + valueAsString, repl.monacoLanguageId, { tabSize: 3 }).then((formattedValue) => {
            node.caption = formattedValue;
        })


    }

}