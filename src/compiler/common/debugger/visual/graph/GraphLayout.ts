import type { CellDirection, Direction, Point } from "./GraphGeometry";
import type { EdgeMeaning } from "./PropertyDirections";

/**
 * Layout of the object graph: a pure function without DOM, layout(graph) -> { objects with coordinates, edges with
 * anchors }, so that it can be unit-tested and several algorithms can be offered later. The renderer only draws what
 * the layout delivers. See documentation/claude-tasks/optimize_visual_debugger/optimize_visual_debugger.md.
 */
export interface GraphLayout {
    readonly id: string;
    layout(graph: LayoutGraph, options?: LayoutOptions): LayoutResult;
}

export type LayoutObject = { id: string };

/** reference from one object to another (a field, or an element of an array/list/set) */
export type LayoutEdge = {
    /** unique */
    id: string;
    from: string;
    to: string;
    /** field identifier; index of an element */
    property: string;
    /** preferred directions of a structural edge, the most preferred first; empty: the edge is not structural */
    preferred: Direction[];
    meaning?: EdgeMeaning;
    /** edge from an array/list/set to one of its elements: the elements are placed in a row below their container */
    element?: boolean;
};

/** reference (datasource) pointing to an object: rendered as text beside the object */
export type LayoutReference = { key: string, label: string, target: string };

export type LayoutGraph = {
    objects: LayoutObject[];
    edges: LayoutEdge[];
    /** the start object: placed first */
    start?: string;
    /** in the order of the configuration */
    references: LayoutReference[];
};

/**
 * Arrangement of the user (A15): the user dropped one of the objects at a position, so object "to" lies in direction
 * "direction" seen from object "from". The edge (from, to, property) is laid out as structural edge with this
 * direction.
 */
export type Pin = { from: string, to: string, property: string, direction: CellDirection };

export type LayoutOptions = {
    pins?: Pin[];
    /**
     * center of gravity of the previous rendering: the graph is translated by whole units so that its center of
     * gravity lies there (stability between renderings)
     */
    previousCenter?: Point;
};

/** one or more edges between the same two objects, merged into one line (A7) */
export type RoutedEdge = {
    id: string;
    /** ids of the merged edges */
    edgeIds: string[];
    from: string;
    to: string;
    fromAnchor: Direction;
    toAnchor: Direction;
    /** property names of all merged edges, comma separated */
    label: string;
    showLabel: boolean;
    arrows: "end" | "both" | "none";
    /** at least one of the merged edges is structural */
    structural: boolean;
    /**
     * curve around objects in the way: distance of the curve's apex from the straight line (positive: to the left of
     * the direction from -> to); 0: straight line
     */
    bend: number;
    /** edge of an object to itself: a small arc at a corner, from fromAnchor to toAnchor */
    loop: boolean;
};

export type ReferenceSide = "N" | "W" | "S" | "E";

/** the labels of the references to one object, stacked beside it */
export type RoutedReferenceGroup = {
    target: string;
    labels: { key: string, label: string }[];
    side: ReferenceSide;
    /** center of the block of labels, relative to the center of the target object */
    center: Point;
    width: number;
    height: number;
    /** dashed line from the labels to the object, relative to the center of the target object */
    lineFrom: Point;
    lineTo: Point;
};

export type Routing = {
    edges: RoutedEdge[];
    references: RoutedReferenceGroup[];
};

export type LayoutResult = Routing & {
    /** centers of the objects */
    positions: Map<string, Point>;
    /** center of grid cell (0, 0): objects lie at origin + (CELL_WIDTH * c, CELL_HEIGHT * r) */
    origin: Point;
    /**
     * anchors at the source of edges that placed their target in a preferred direction: they are preferred when the
     * edges are routed again (e.g. after the user dragged an object)
     */
    anchorHints: Map<string, Direction>;
};
