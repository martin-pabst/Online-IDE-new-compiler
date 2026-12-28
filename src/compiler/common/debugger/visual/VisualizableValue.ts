import type { TreeviewContextMenuItem } from "../../../../tools/components/treeview/Treeview";
import type { VisualDebugger } from "./VisualDebugger";
import type { VisualizerType } from "./VisualDebuggerConfiguration";
import { VDM } from "./VisualDebuggerMessages";

/**
 * A value of the debugger view (tab "Symbolic") which the visual debugger can show
 */
export type VisualizableValue = {
    /** evaluates to the value in the frame selected in the call stack */
    expression: string;
    /** visualizers which fit to the value */
    visualizers: VisualizerType[];
};

function menuCaption(type: VisualizerType): string {
    switch (type) {
        case "array": return VDM.visualizeAsArray();
        case "objects": return VDM.visualizeAsGraph();
        case "adjacencyMatrix": return VDM.visualizeAsAdjacencyMatrix();
    }
}

/**
 * Context menu of variables and watch expressions: one entry for each visualizer which fits to the value. It shows the
 * value in the tab "Visualized" (see VisualDebugger.visualize).
 */
export function visualizeMenuItems(visualDebugger: VisualDebugger | undefined, value: VisualizableValue | undefined): TreeviewContextMenuItem<any, any>[] {
    if (!visualDebugger || !value) return [];
    return value.visualizers.map(type => ({
        caption: menuCaption(type),
        callback: () => visualDebugger.visualize(type, value.expression)
    }));
}
