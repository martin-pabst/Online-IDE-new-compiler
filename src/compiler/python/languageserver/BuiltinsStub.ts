import { lm } from "../../../tools/language/LanguageManager";

/**
 * Path of the stub with the IDE's additional builtin functions in the language server's virtual file system: pyright
 * adds the symbols of a file __builtins__.pyi in the root of the execution environment to the builtins.
 */
export const BUILTINS_STUB_PATH = "/__builtins__.pyi";

/**
 * Builtins the IDE adds to python (see ide_runner.py): class VisualDebugger, configured by method chaining
 * (see ide_visual.py, VisualDebuggerApi.ts)
 */
export function getBuiltinsStub(): string {
    const chaining = lm({
        "de": " Gibt die Klasse zurück, damit weitere Methoden angehängt werden können.",
        "en": " Returns the class so that further methods can be chained."
    });
    const arrayOnly = lm({
        "de": " Nur beim Visualisierungstyp VisualDebugger.ARRAY_TYPE möglich, sonst ValueError.",
        "en": " Only possible with visualizer type VisualDebugger.ARRAY_TYPE, otherwise ValueError."
    }) + chaining;
    const arrayOrMatrixOnly = lm({
        "de": " Nur bei den Visualisierungstypen VisualDebugger.ARRAY_TYPE und VisualDebugger.ADJACENCY_MATRIX_TYPE möglich, sonst ValueError.",
        "en": " Only possible with visualizer types VisualDebugger.ARRAY_TYPE and VisualDebugger.ADJACENCY_MATRIX_TYPE, otherwise ValueError."
    }) + chaining;
    const matrixOnly = lm({
        "de": " Nur beim Visualisierungstyp VisualDebugger.ADJACENCY_MATRIX_TYPE möglich, sonst ValueError.",
        "en": " Only possible with visualizer type VisualDebugger.ADJACENCY_MATRIX_TYPE, otherwise ValueError."
    }) + chaining;
    const objectsOnly = lm({
        "de": " Nur beim Visualisierungstyp VisualDebugger.OBJECT_TYPE möglich, sonst ValueError.",
        "en": " Only possible with visualizer type VisualDebugger.OBJECT_TYPE, otherwise ValueError."
    }) + chaining;

    const markStays = lm({
        "de": " Die Markierung bleibt, bis sie entfernt wird oder das nächste Programm startet.",
        "en": " The mark stays until it is removed or the next program starts."
    });
    const objectMark = lm({ "de": " Bei None geschieht nichts.", "en": " Nothing happens with None." }) + chaining;
    const elementRange = lm({
        "de": " mit den Indizes von index_from bis index_to (jeweils einschließlich). Indizes außerhalb der Liste werden ignoriert. " +
            "Bei einer Liste von Listen sind die Elemente ganze Zeilen, bei einer Adjazenzmatrix die Knoten.",
        "en": " with indices from index_from to index_to (both inclusive). Indices outside of the list are ignored. " +
            "The elements of a list of lists are whole rows, those of an adjacency matrix the nodes."
    });

    const cell = lm({
        "de": " in Zeile index1 und Spalte index2 der dargestellten Liste von Listen. Indizes außerhalb der Liste werden ignoriert. " +
            "Bei einer Adjazenzmatrix ist das Element die Kante von Knoten index1 zu Knoten index2: Der Rand färbt ihre Linie, die Hintergrundfarbe ihr Gewicht.",
        "en": " in row index1 and column index2 of the list of lists shown. Indices outside of the list are ignored. " +
            "With an adjacency matrix the element is the edge from node index1 to node index2: the border colors its line, the background color its weight."
    });

    const classDoc = lm({
        "de": 'Konfiguriert den visuellen Debugger (Reiter "Visualisiert" im Debugger) durch Verkettung von Methodenaufrufen, z. B. ' +
            'VisualDebugger.set_type(VisualDebugger.ARRAY_TYPE).set_array_expression("zahlen").add_index_expressions("i", "j") oder ' +
            'VisualDebugger.set_type(VisualDebugger.OBJECT_TYPE).set_start_object_expression("liste").add_reference_expression("aktuell") oder ' +
            'VisualDebugger.set_type(VisualDebugger.ADJACENCY_MATRIX_TYPE).set_array_expression("adjazenz").set_node_names(staedte). ' +
            'Den Aufruf für die aktuelle Konfiguration kopiert der Button "copy" des visuellen Debuggers in die Zwischenablage. ' +
            'Die Aufrufe halten das Programm nicht an.',
        "en": 'Configures the visual debugger (tab "Visualized" of the debugger) by method chaining, e.g. ' +
            'VisualDebugger.set_type(VisualDebugger.ARRAY_TYPE).set_array_expression("numbers").add_index_expressions("i", "j") or ' +
            'VisualDebugger.set_type(VisualDebugger.OBJECT_TYPE).set_start_object_expression("list").add_reference_expression("current") or ' +
            'VisualDebugger.set_type(VisualDebugger.ADJACENCY_MATRIX_TYPE).set_array_expression("adjacency").set_node_names(cities). ' +
            'Button "copy" of the visual debugger copies the calls for the current configuration to the clipboard. ' +
            "The calls don't pause the program."
    });
    const methods: { signature: string, doc: string }[] = [
        {
            signature: "set_type(cls, visualizer_type: str)",
            doc: lm({
                "de": "Beginnt eine neue Konfiguration (ohne Datenquellen) mit dem Visualisierungstyp VisualDebugger.ARRAY_TYPE, VisualDebugger.OBJECT_TYPE oder VisualDebugger.ADJACENCY_MATRIX_TYPE.",
                "en": "Starts a new configuration (without datasources) with visualizer type VisualDebugger.ARRAY_TYPE, VisualDebugger.OBJECT_TYPE or VisualDebugger.ADJACENCY_MATRIX_TYPE."
            }) + chaining
        },
        {
            signature: "set_array_expression(cls, expression: str)",
            doc: lm({
                "de": 'Legt den Ausdruck fest, dessen Wert (Liste, bei einer Adjazenzmatrix eine Liste von Listen) dargestellt wird, z. B. "zahlen".',
                "en": 'Sets the expression whose value (list, with an adjacency matrix a list of lists) is shown, e.g. "numbers".'
            }) + arrayOrMatrixOnly
        },
        {
            signature: "set_array(cls, array: list[Any] | tuple[Any, ...])",
            doc: lm({
                "de": "Legt die dargestellte Liste (bzw. die Adjazenzmatrix) direkt fest (statt durch einen Ausdruck). Ist der Wert keine Liste und kein Tupel, gibt es einen TypeError.",
                "en": "Sets the list (resp. the adjacency matrix) that is shown directly (instead of by an expression). If the value is no list and no tuple, a TypeError is raised."
            }) + arrayOrMatrixOnly
        },
        {
            signature: "add_index_expressions(cls, *expressions: str)",
            doc: lm({
                "de": 'Fügt Indizes hinzu, die an der Liste angezeigt werden, z. B. add_index_expressions("i", "j").',
                "en": 'Adds indices which are shown at the list, e.g. add_index_expressions("i", "j").'
            }) + arrayOnly
        },
        {
            signature: "add_index_expression(cls, expression: str, dimension: int)",
            doc: lm({
                "de": "Fügt einen Index hinzu (oder ändert seine Dimension). Dimension 1: erster Index (Zeile), 2: zweiter Index (Spalte) einer Liste von Listen.",
                "en": "Adds an index (or changes its dimension). Dimension 1: first index (row), 2: second index (column) of a list of lists."
            }) + arrayOnly
        },
        {
            signature: "add_temp_value_expressions(cls, *expressions: str)",
            doc: lm({
                "de": 'Fügt Zwischenwerte hinzu, die neben der Liste angezeigt werden, z. B. add_temp_value_expressions("temp").',
                "en": 'Adds temporary values which are shown next to the list, e.g. add_temp_value_expressions("temp").'
            }) + arrayOnly
        },
        {
            signature: "set_start_object_expression(cls, expression: str)",
            doc: lm({
                "de": 'Legt den Ausdruck des Startobjekts fest, z. B. "liste": Der Objektgraph zeigt die Objekte, die von ihm aus erreichbar sind.',
                "en": 'Sets the expression of the start object, e.g. "list": the object graph shows the objects that are reachable from it.'
            }) + objectsOnly
        },
        {
            signature: "set_start_object(cls, start_object: object)",
            doc: lm({
                "de": "Legt das Startobjekt direkt fest (statt durch einen Ausdruck). None führt zu einem ValueError, eine Liste oder ein Tupel zu einem TypeError.",
                "en": "Sets the start object directly (instead of by an expression). None raises a ValueError, a list or tuple a TypeError."
            }) + objectsOnly
        },
        {
            signature: "add_reference_expression(cls, expression: str)",
            doc: lm({
                "de": 'Fügt eine Referenz hinzu, z. B. "aktuell": Sie wird als Pfeil auf das Objekt dargestellt, auf das der Ausdruck verweist.',
                "en": 'Adds a reference, e.g. "current": it is shown as arrow to the object which the expression refers to.'
            }) + objectsOnly
        },
        {
            signature: "set_node_names(cls, names: list[str] | tuple[str, ...])",
            doc: lm({
                "de": "Legt die Namen der Knoten der Adjazenzmatrix fest: names[i] ist der Name von Knoten i (statt seines Index). Ist der Wert keine Liste und kein Tupel von Strings, gibt es einen TypeError.",
                "en": "Sets the names of the nodes of the adjacency matrix: names[i] is the name of node i (instead of its index). If the value is no list or tuple of strings, a TypeError is raised."
            }) + matrixOnly
        },
        {
            signature: "set_max_depth(cls, max_depth: int)",
            doc: lm({
                "de": "Legt fest, wie weit der Objektgraph vom Startobjekt und den Referenzen aus verfolgt wird (0: nur diese Objekte selbst; Standard: unbegrenzt). Ein Wert < 0 führt zu einem ValueError.",
                "en": "Sets how far the object graph is followed from the start object and the references (0: only these objects themselves; default: unlimited). A value < 0 raises a ValueError."
            }) + objectsOnly
        },
        {
            signature: "set_object_border(cls, obj: object, color: int)",
            doc: lm({
                "de": "Zeichnet das Objekt im Objektgraphen mit einem dicken Rand in der angegebenen Farbe, z. B. set_object_border(knoten, 0xff0000).",
                "en": "Draws the object in the object graph with a thick border in the given color, e.g. set_object_border(node, 0xff0000)."
            }) + markStays + objectMark
        },
        {
            signature: "add_object_ribbon(cls, obj: object, color: int, corner: str)",
            doc: lm({
                "de": "Zeichnet im Objektgraphen einen schrägen farbigen Streifen über eine Ecke des Objekts, z. B. add_object_ribbon(knoten, 0xff0000, VisualDebugger.TOP_LEFT). " +
                    "Mögliche Ecken: VisualDebugger.TOP_LEFT, TOP_RIGHT, BOTTOM_LEFT und BOTTOM_RIGHT. Jede Ecke kann einen Streifen haben.",
                "en": "Draws a diagonal colored ribbon across a corner of the object in the object graph, e.g. add_object_ribbon(node, 0xff0000, VisualDebugger.TOP_LEFT). " +
                    "Possible corners: VisualDebugger.TOP_LEFT, TOP_RIGHT, BOTTOM_LEFT and BOTTOM_RIGHT. Each corner may have one ribbon."
            }) + markStays + objectMark
        },
        {
            signature: "remove_object_border(cls, obj: object)",
            doc: lm({
                "de": "Entfernt den mit set_object_border gesetzten Rand des Objekts.",
                "en": "Removes the border of the object set by set_object_border."
            }) + objectMark
        },
        {
            signature: "remove_object_ribbon(cls, obj: object, corner: str)",
            doc: lm({
                "de": "Entfernt den mit add_object_ribbon gesetzten Streifen an der angegebenen Ecke des Objekts.",
                "en": "Removes the ribbon set by add_object_ribbon from the given corner of the object."
            }) + objectMark
        },
        {
            signature: "set_array_elements_border(cls, index_from: int, index_to: int, color: int)",
            doc: lm({
                "de": "Zeichnet einen dicken farbigen Rand um die Elemente der dargestellten Liste",
                "en": "Draws a thick colored border around the elements of the list shown"
            }) + elementRange + markStays + chaining
        },
        {
            signature: "fill_array_elements(cls, index_from: int, index_to: int, color: int)",
            doc: lm({
                "de": "Setzt die Hintergrundfarbe der Elemente der dargestellten Liste",
                "en": "Sets the background color of the elements of the list shown"
            }) + elementRange + markStays + chaining
        },
        {
            signature: "set_array_elements_border_2d(cls, index1: int, index2: int, color: int)",
            doc: lm({
                "de": "Zeichnet einen dicken farbigen Rand um das Element",
                "en": "Draws a thick colored border around the element"
            }) + cell + markStays + chaining
        },
        {
            signature: "fill_array_elements_2d(cls, index1: int, index2: int, color: int)",
            doc: lm({
                "de": "Setzt die Hintergrundfarbe des Elements",
                "en": "Sets the background color of the element"
            }) + cell + markStays + chaining
        },
        {
            signature: "remove_border_from_array_elements(cls, index_from: int, index_to: int)",
            doc: lm({
                "de": "Entfernt den mit set_array_elements_border gesetzten Rand der Elemente",
                "en": "Removes the border set by set_array_elements_border from the elements"
            }) + elementRange + chaining
        },
        {
            signature: "remove_fill_from_array_elements(cls, index_from: int, index_to: int)",
            doc: lm({
                "de": "Entfernt die mit fill_array_elements gesetzte Hintergrundfarbe der Elemente",
                "en": "Removes the background color set by fill_array_elements from the elements"
            }) + elementRange + chaining
        },
        {
            signature: "remove_border_from_array_elements_2d(cls, index1: int, index2: int)",
            doc: lm({
                "de": "Entfernt den mit set_array_elements_border_2d oder set_array_elements_border gesetzten Rand des Elements",
                "en": "Removes the border set by set_array_elements_border_2d or set_array_elements_border from the element"
            }) + cell + chaining
        },
        {
            signature: "remove_fill_from_array_elements_2d(cls, index1: int, index2: int)",
            doc: lm({
                "de": "Entfernt die mit fill_array_elements_2d oder fill_array_elements gesetzte Hintergrundfarbe des Elements",
                "en": "Removes the background color set by fill_array_elements_2d or fill_array_elements from the element"
            }) + cell + chaining
        }
    ];
    const cornerDoc = lm({
        "de": "Ecke eines Objekts, siehe VisualDebugger.add_object_ribbon",
        "en": "Corner of an object, see VisualDebugger.add_object_ribbon"
    });
    const docstring = (text: string) => `"""${text.replace(/"""/g, "'''")}"""`;
    return `from typing import Any

class VisualDebugger:
    ${docstring(classDoc)}

    ARRAY_TYPE: str = "array"
    ${docstring(lm({ "de": 'Visualisierungstyp "Array" (Liste mit Indizes und Zwischenwerten)', "en": 'Visualizer type "array" (list with indices and temporary values)' }))}
    OBJECT_TYPE: str = "objectGraph"
    ${docstring(lm({ "de": 'Visualisierungstyp "Objektgraph" (Objekte ab einem Startobjekt, Referenzen darauf)', "en": 'Visualizer type "object graph" (objects reachable from a start object, references to them)' }))}
    ADJACENCY_MATRIX_TYPE: str = "adjacencyMatrix"
    ${docstring(lm({
        "de": 'Visualisierungstyp "Adjazenzmatrix" (Graph, gegeben durch seine Adjazenzmatrix, siehe set_array_expression): Eine Kante von Knoten i zu Knoten j gibt es, wenn matrix[i][j] nicht 0, False, None, unendlich, NaN, sys.maxsize (= 2**31 - 1) oder 2**63 - 1 ist; der Wert ist das Gewicht der Kante.',
        "en": 'Visualizer type "adjacency matrix" (graph given by its adjacency matrix, see set_array_expression): there is an edge from node i to node j if matrix[i][j] is not 0, False, None, infinity, NaN, sys.maxsize (= 2**31 - 1) or 2**63 - 1; the value is the weight of the edge.'
    }))}
${["top-left", "top-right", "bottom-left", "bottom-right"].map(corner =>
        `    ${corner.replace("-", "_").toUpperCase()}: str = "${corner}"\n    ${docstring(cornerDoc)}`).join("\n")}
${methods.map(m => `
    @classmethod
    def ${m.signature} -> type[VisualDebugger]:
        ${docstring(m.doc)}
        ...
`).join("")}`;
}
