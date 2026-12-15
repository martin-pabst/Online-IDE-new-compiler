/**
 * Configuration of the visual debugger (see documentation/claude-tasks/done/visual_debugger/visual_debugger.md and
 * documentation/claude-tasks/optimize_visual_debugger/optimize_visual_debugger.md): the visualizer type and its
 * datasources. The GUI edits it (and stores it as JSON in the workspace), programs set it by method chaining (see
 * VisualDebuggerApi.ts).
 *
 * This module has no dependencies on the GUI or on LanguageManager: the python engine (web worker) uses it, too.
 * Error messages are therefore returned in both languages.
 */

export type VisualDebuggerConfiguration = ArrayWithIndicesConfiguration | ObjectGraphWithPointersConfiguration | AdjacencyMatrixConfiguration;

export type ArrayIndexConfiguration = { expression: string, dimension?: 1 | 2 };
export type TemporaryValueConfiguration = { expression: string, caption?: string };

export type ArrayWithIndicesConfiguration = {
    type: "array";
    expression: string;
    /**
     * lock of the array expression (omitted = true): the value of the expression is kept from one rendering to the
     * next (its identity, the content is fetched fresh); the expression is only evaluated while no value (or null)
     * is stored. See isLocked.
     */
    lock?: boolean;
    /** field identifier for elements that are objects */
    caption?: string;
    /** dimension omitted = 1. A program may give indices and temporary values as strings (their expressions);
     *  validateConfiguration turns them into objects. */
    indices: ArrayIndexConfiguration[];
    temporaryValues: TemporaryValueConfiguration[];
};

export type StartObjectConfiguration = {
    expression: string;
    /** omitted = true, see ArrayWithIndicesConfiguration.lock */
    lock?: boolean;
};

export type ReferenceConfiguration = {
    expression: string;
};

export type ObjectGraphWithPointersConfiguration = {
    type: "objects";
    /** field identifier used for every object's caption */
    captionFieldIdentifier?: string;
    /** omitted = unlimited */
    maxDepth?: number;
    /**
     * A program may give the start object and references as strings (their expressions); validateConfiguration turns
     * them into objects. It still reads the former list "startObjects" (the first one is used) and ignores the former
     * options "defaultColor", "color" and "caption".
     */
    startObject: StartObjectConfiguration;
    /** references (pointers) to objects of the graph */
    pointers: ReferenceConfiguration[];
};

/** omitted lock = true, see ArrayWithIndicesConfiguration.lock */
export type NodeNamesConfiguration = { expression: string, lock?: boolean };

/**
 * Graph given by its adjacency matrix (see documentation/claude-tasks/optimize_visual_debugger/adjacency_matrix_visualizer.md):
 * node i -> node j iff matrix[i][j] is an edge weight (see AdjacencyMatrixExtractor).
 */
export type AdjacencyMatrixConfiguration = {
    type: "adjacencyMatrix";
    /** the matrix (two-dimensional array or list of numbers or booleans) */
    expression: string;
    /** omitted = true, see ArrayWithIndicesConfiguration.lock */
    lock?: boolean;
    /**
     * optional: array or list whose element i is the name of node i (shown instead of the index). A program may give it
     * as string (its expression); validateConfiguration turns it into an object.
     */
    nodeNames?: NodeNamesConfiguration;
};

export type VisualizerType = VisualDebuggerConfiguration["type"];

/** all visualizer types, in the order of the GUI's type selection */
export const VISUALIZER_TYPES: VisualizerType[] = ["array", "objects", "adjacencyMatrix"];

/** text in both languages of the IDE (the python engine can't use LanguageManager) */
export type BilingualText = { de: string, en: string };

export type ValidationResult = { configuration: VisualDebuggerConfiguration, error?: undefined }
    | { configuration?: undefined, error: BilingualText };

export function emptyConfiguration(type: VisualizerType): VisualDebuggerConfiguration {
    switch (type) {
        case "array": return { type: "array", expression: "", indices: [], temporaryValues: [] };
        case "objects": return { type: "objects", startObject: { expression: "" }, pointers: [] };
        case "adjacencyMatrix": return { type: "adjacencyMatrix", expression: "" };
    }
}

/** lock of the array expression or of the start object (default: true) */
export function isLocked(datasource: { lock?: boolean } | undefined): boolean {
    return datasource?.lock !== false;
}

function isNonEmptyString(value: any): value is string {
    return typeof value == "string" && value.trim() != "";
}

/**
 * Copy of the configuration without optional fields that are not set (empty strings, dimension 1, lock true) and with
 * a fixed order of keys, so that configurations can be compared structurally (JSON.stringify) and copied into source
 * code. Configurations in the former format (list "startObjects") are converted.
 */
export function normalizeConfiguration(configuration: VisualDebuggerConfiguration): VisualDebuggerConfiguration {
    if (configuration.type == "array") {
        let result: ArrayWithIndicesConfiguration = { type: "array", expression: configuration.expression ?? "" } as ArrayWithIndicesConfiguration;
        if (!isLocked(configuration)) result.lock = false;
        if (isNonEmptyString(configuration.caption)) result.caption = configuration.caption.trim();
        result.indices = (configuration.indices ?? []).map(index => {
            let i: ArrayIndexConfiguration = { expression: index.expression ?? "" };
            if (index.dimension == 2) i.dimension = 2;
            return i;
        });
        result.temporaryValues = (configuration.temporaryValues ?? []).map(t => {
            let tv: TemporaryValueConfiguration = { expression: t.expression ?? "" };
            if (isNonEmptyString(t.caption)) tv.caption = t.caption.trim();
            return tv;
        });
        return result;
    }

    if (configuration.type == "adjacencyMatrix") {
        let result: AdjacencyMatrixConfiguration = { type: "adjacencyMatrix", expression: configuration.expression ?? "" };
        if (!isLocked(configuration)) result.lock = false;
        // an empty line for the node names in the GUI is kept
        let names = configuration.nodeNames;
        if (names) {
            result.nodeNames = { expression: names.expression ?? "" };
            if (!isLocked(names)) result.nodeNames.lock = false;
        }
        return result;
    }

    let result: ObjectGraphWithPointersConfiguration = { type: "objects" } as ObjectGraphWithPointersConfiguration;
    if (isNonEmptyString(configuration.captionFieldIdentifier)) result.captionFieldIdentifier = configuration.captionFieldIdentifier.trim();
    if (typeof configuration.maxDepth == "number" && Number.isFinite(configuration.maxDepth)) result.maxDepth = configuration.maxDepth;
    // former format: list of start objects
    let start: StartObjectConfiguration | undefined = configuration.startObject ?? (<any>configuration).startObjects?.[0];
    result.startObject = { expression: start?.expression ?? "" };
    if (!isLocked(start)) result.startObject.lock = false;
    result.pointers = (configuration.pointers ?? []).map(d => ({ expression: d.expression ?? "" }));
    return result;
}

export function configurationsEqual(a: VisualDebuggerConfiguration | undefined, b: VisualDebuggerConfiguration | undefined): boolean {
    if (!a || !b) return a == b;
    return JSON.stringify(normalizeConfiguration(a)) == JSON.stringify(normalizeConfiguration(b));
}

export function cloneConfiguration(configuration: VisualDebuggerConfiguration): VisualDebuggerConfiguration {
    return JSON.parse(JSON.stringify(configuration));
}

// ------------------------------- validation ----------------------------------------------

class ValidationError {
    constructor(public text: BilingualText) { }
}

function fail(de: string, en: string): never {
    throw new ValidationError({ de: de, en: en });
}

const IDENTIFIER = /^[A-Za-z_$][A-Za-z_$0-9]*$/;

function checkKeys(object: any, allowed: string[], where: BilingualText) {
    for (let key of Object.keys(object)) {
        if (allowed.indexOf(key) < 0) {
            fail(`Unbekanntes Attribut "${key}" in ${where.de}. Erlaubt sind: ${allowed.join(", ")}.`,
                `Unknown attribute "${key}" in ${where.en}. Allowed are: ${allowed.join(", ")}.`);
        }
    }
}

function checkObject(value: any, where: BilingualText) {
    if (value === null || typeof value != "object" || Array.isArray(value)) {
        fail(`${where.de} muss ein Objekt ({...}) sein.`, `${where.en} has to be an object ({...}).`);
    }
}

/** element of a list of datasources which isn't given in short form (string = expression) */
function checkDatasourceObject(value: any, where: BilingualText) {
    if (value === null || typeof value != "object" || Array.isArray(value)) {
        fail(`${where.de} muss eine Zeichenkette (Ausdruck) oder ein Objekt ({...}) sein.`,
            `${where.en} has to be a string (expression) or an object ({...}).`);
    }
}

function checkString(object: any, key: string, where: BilingualText, required: boolean) {
    let value = object[key];
    if (value === undefined && !required) return;
    if (typeof value != "string") {
        if (value === undefined) fail(`In ${where.de} fehlt das Attribut "${key}".`, `Attribute "${key}" is missing in ${where.en}.`);
        fail(`Das Attribut "${key}" in ${where.de} muss eine Zeichenkette sein.`, `Attribute "${key}" in ${where.en} has to be a string.`);
    }
}

function checkFieldIdentifier(object: any, key: string, where: BilingualText) {
    checkString(object, key, where, false);
    let value: string | undefined = object[key];
    if (value !== undefined && value.trim() != "" && !IDENTIFIER.test(value.trim())) {
        fail(`Das Attribut "${key}" in ${where.de} muss ein Attributbezeichner sein (kein Ausdruck), z. B. "name".`,
            `Attribute "${key}" in ${where.en} has to be a field identifier (no expression), e.g. "name".`);
    }
}

function checkBoolean(object: any, key: string, where: BilingualText) {
    let value = object[key];
    if (value !== undefined && typeof value != "boolean") {
        fail(`Das Attribut "${key}" in ${where.de} muss true oder false sein.`, `Attribute "${key}" in ${where.en} has to be true or false.`);
    }
}

function checkArray(object: any, key: string, where: BilingualText): any[] {
    let value = object[key];
    if (value === undefined) return [];
    if (!Array.isArray(value)) {
        fail(`Das Attribut "${key}" in ${where.de} muss ein Array ([...]) sein.`, `Attribute "${key}" in ${where.en} has to be an array ([...]).`);
    }
    return value;
}

const CONFIGURATION: BilingualText = { de: "der Konfiguration", en: "the configuration" };

function validateArrayConfiguration(object: any): ArrayWithIndicesConfiguration {
    checkKeys(object, ["type", "expression", "lock", "caption", "indices", "temporaryValues"], CONFIGURATION);
    checkString(object, "expression", CONFIGURATION, true);
    checkBoolean(object, "lock", CONFIGURATION);
    checkFieldIdentifier(object, "caption", CONFIGURATION);
    let indices = checkArray(object, "indices", CONFIGURATION).map((index, i) => {
        // short form: the expression alone
        if (typeof index == "string") return { expression: index };
        let where: BilingualText = { de: `indices[${i}]`, en: `indices[${i}]` };
        checkDatasourceObject(index, where);
        checkKeys(index, ["expression", "dimension"], where);
        checkString(index, "expression", where, true);
        if (index.dimension !== undefined && index.dimension !== 1 && index.dimension !== 2) {
            fail(`"dimension" in ${where.de} muss 1 oder 2 sein.`, `"dimension" in ${where.en} has to be 1 or 2.`);
        }
        return index;
    });
    let temporaryValues = checkArray(object, "temporaryValues", CONFIGURATION).map((tv, i) => {
        if (typeof tv == "string") return { expression: tv };
        let where: BilingualText = { de: `temporaryValues[${i}]`, en: `temporaryValues[${i}]` };
        checkDatasourceObject(tv, where);
        checkKeys(tv, ["expression", "caption"], where);
        checkString(tv, "expression", where, true);
        checkFieldIdentifier(tv, "caption", where);
        return tv;
    });
    return normalizeConfiguration({ ...object, indices: indices, temporaryValues: temporaryValues }) as ArrayWithIndicesConfiguration;
}

/**
 * "color" and "caption" of start objects and references and "defaultColor" are options of the former object graph
 * visualizer: they are still accepted (so that existing programs keep running), but ignored.
 */
const FORMER_DATASOURCE_OPTIONS = ["color", "caption"];

function validateGraphConfiguration(object: any): ObjectGraphWithPointersConfiguration {
    checkKeys(object, ["type", "captionFieldIdentifier", "maxDepth", "startObject", "pointers", "startObjects", "defaultColor"], CONFIGURATION);
    checkFieldIdentifier(object, "captionFieldIdentifier", CONFIGURATION);
    if (object.maxDepth !== undefined && (typeof object.maxDepth != "number" || !Number.isInteger(object.maxDepth) || object.maxDepth < 0)) {
        fail(`"maxDepth" muss eine ganze Zahl >= 0 sein.`, `"maxDepth" has to be an integer >= 0.`);
    }

    let startObject = (d: any, where: BilingualText): StartObjectConfiguration => {
        // short form: the expression alone
        if (typeof d == "string") return { expression: d };
        checkDatasourceObject(d, where);
        checkKeys(d, ["expression", "lock", ...FORMER_DATASOURCE_OPTIONS], where);
        checkString(d, "expression", where, true);
        checkBoolean(d, "lock", where);
        return d;
    };

    let start: StartObjectConfiguration | undefined;
    if (object.startObject !== undefined) {
        start = startObject(object.startObject, { de: "startObject", en: "startObject" });
    }
    // former format: list of start objects, the first one is used
    let formerStartObjects = checkArray(object, "startObjects", CONFIGURATION)
        .map((d, i) => startObject(d, { de: `startObjects[${i}]`, en: `startObjects[${i}]` }));
    start ??= formerStartObjects[0] ?? { expression: "" };

    let pointers = checkArray(object, "pointers", CONFIGURATION).map((d, i): ReferenceConfiguration => {
        if (typeof d == "string") return { expression: d };
        let where: BilingualText = { de: `pointers[${i}]`, en: `pointers[${i}]` };
        checkDatasourceObject(d, where);
        checkKeys(d, ["expression", ...FORMER_DATASOURCE_OPTIONS], where);
        checkString(d, "expression", where, true);
        return d;
    });
    return normalizeConfiguration({
        type: "objects", captionFieldIdentifier: object.captionFieldIdentifier, maxDepth: object.maxDepth,
        startObject: start, pointers: pointers
    }) as ObjectGraphWithPointersConfiguration;
}

function validateAdjacencyMatrixConfiguration(object: any): AdjacencyMatrixConfiguration {
    checkKeys(object, ["type", "expression", "lock", "nodeNames"], CONFIGURATION);
    checkString(object, "expression", CONFIGURATION, true);
    checkBoolean(object, "lock", CONFIGURATION);
    let names: NodeNamesConfiguration | undefined = object.nodeNames;
    if (typeof names == "string") {
        // short form: the expression alone
        names = { expression: names };
    } else if (names !== undefined) {
        let where: BilingualText = { de: "nodeNames", en: "nodeNames" };
        checkDatasourceObject(names, where);
        checkKeys(names, ["expression", "lock"], where);
        checkString(names, "expression", where, true);
        checkBoolean(names, "lock", where);
    }
    return normalizeConfiguration({ ...object, nodeNames: names }) as AdjacencyMatrixConfiguration;
}

/**
 * Checks a configuration given as javascript object (e.g. parsed JSON) and returns it normalized.
 */
export function validateConfiguration(object: any): ValidationResult {
    try {
        checkObject(object, { de: "Die Konfiguration", en: "The configuration" });
        let allowed = VISUALIZER_TYPES.map(type => `"${type}"`);
        switch (object.type) {
            case "array": return { configuration: validateArrayConfiguration(object) };
            case "objects": return { configuration: validateGraphConfiguration(object) };
            case "adjacencyMatrix": return { configuration: validateAdjacencyMatrixConfiguration(object) };
            case undefined:
                fail(`In der Konfiguration fehlt das Attribut "type" (${allowed.join(", ")}).`,
                    `Attribute "type" (${allowed.join(", ")}) is missing in the configuration.`);
            default:
                fail(`Unbekannter Visualisierungstyp "${object.type}". Erlaubt sind ${allowed.join(", ")}.`,
                    `Unknown visualizer type "${object.type}". Allowed are ${allowed.join(", ")}.`);
        }
    } catch (error) {
        if (error instanceof ValidationError) return { error: error.text };
        throw error;
    }
}

/**
 * Parses and checks a configuration given as JSON text (strict JSON).
 */
export function parseConfiguration(json: string): ValidationResult {
    let object: any;
    try {
        object = JSON.parse(json);
    } catch (error) {
        let message = (error as Error)?.message ?? String(error);
        return {
            error: {
                de: `Die Konfiguration ist kein gültiges JSON: ${message}`,
                en: `The configuration is no valid JSON: ${message}`
            }
        };
    }
    return validateConfiguration(object);
}

// ------------------------------- source code ---------------------------------------------

/** compact JSON with spaces: {"expression": "i"} */
function compactJson(value: any): string {
    if (Array.isArray(value)) {
        if (value.length == 0) return "[]";
        return "[ " + value.map(compactJson).join(", ") + " ]";
    }
    if (value !== null && typeof value == "object") {
        return "{" + Object.keys(value).map(key => JSON.stringify(key) + ": " + compactJson(value[key])).join(", ") + "}";
    }
    return JSON.stringify(value);
}

/**
 * Pretty printed JSON: one line per attribute of the configuration, datasources on one line each.
 */
export function configurationToJson(configuration: VisualDebuggerConfiguration): string {
    let normalized: any = normalizeConfiguration(configuration);
    let lines = Object.keys(normalized).map(key => `  ${JSON.stringify(key)}: ${compactJson(normalized[key])}`);
    return "{\n" + lines.join(",\n") + "\n}";
}

