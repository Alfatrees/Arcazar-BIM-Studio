/**
 * The link to the Rust core. This is the only module that imports the WebAssembly build.
 * The rest of the web application calls the core through what is exported here. Every call
 * takes and returns JSON text; the shapes are in `state/generated/core-api.ts`.
 */
import init, {
  angle,
  closeTraverse,
  engine,
  formatQuantity,
  inUnits,
  measure,
  northAngle,
  parseQuantity,
  Project,
  readCoordinate,
  readQuantity,
  readDxf,
  readDxfText,
  readTable,
  rules,
  runScript,
  toGeo,
  toLocal,
  translateOutline,
  traverseBearings,
  traverseSidesAngles,
  writeTable,
} from "./wasm/core_wasm.js";

type Wasm = typeof import("./wasm/core_wasm.js");

/**
 * The names a control may bind to with `{ core: name }` (D-045): the free functions of the core's
 * browser build, and undo and redo of the open project. Taken from the generated build, so a
 * name the core does not have fails the type check.
 */
export type CoreFunctionName =
  Exclude<keyof Wasm, "default" | "initSync" | "Project"> | Extract<keyof Project, "undo" | "redo">;

/** One open project option, as the core's entry point offers it. */
export type CoreProject = Project;

/** The functions of the core that the web application may call. */
export interface Core {
  /** Opens a project option. Throws the error JSON text if it cannot be opened. */
  openProject(request: string): CoreProject;
  /** Runs a command script on an empty model; answers with the step count and state hash. */
  runScript(request: string): string;
  /** A rule question asked without a project, the sheet and site given (B0.6 module D). */
  rules(request: string): string;
  /** The engine version and every command version it writes (B0.14 R18): `{"ok": EngineAnswer}`. */
  engine(): string;
  /** A typed latitude or longitude, read as degrees. */
  readCoordinate(request: string): string;
  /** A north angle typed in degrees, as the radians `site.set_location` stores. */
  northAngle(request: string): string;
  /** The lengths between measured points, and their total (Measure tool). */
  measure(request: string): string;
  /** An angle in degrees or radians, answered in both. */
  angle(request: string): string;
  /** A length or an area as typed in a field, in metres or square metres. */
  readQuantity(request: string): string;
  /** A length or an area as text in the project's units (`units` the JSON of its `UnitChoice`). */
  formatQuantity(value: number, quantity: string, units: string, context: string): string;
  /** Text typed in a field, read in the project's units, in metres or square metres. */
  parseQuantity(text: string, quantity: string, units: string): string;
  /** A sentence of the core with its lengths and areas in the project's units. */
  inUnits(text: string, units: string): string;
  /** Places to local coordinates at a site pin. */
  toLocal(request: string): string;
  /** Local coordinates back to places. */
  toGeo(request: string): string;
  /** A traverse from sides and interior angles. */
  traverseSidesAngles(request: string): string;
  /** A traverse from bearings and distances. */
  traverseBearings(request: string): string;
  /** A traverse made into an outline: as typed, by a straight edge, or by the compass rule. */
  closeTraverse(request: string): string;
  /** An outline moved by distances east and north, its arcs kept (Move plot). */
  translateOutline(request: string): string;
  /** The closed outlines of a DXF drawing given as bytes. */
  readDxf(bytes: Uint8Array, request: string): string;
  /** The closed outlines of a DXF drawing given as text. */
  readDxfText(text: string, request: string): string;
  /** The cells of a CSV or XLSX file, or of pasted text, given as bytes (B0.15). */
  readTable(bytes: Uint8Array, request: string): string;
  /** The bytes of a CSV or XLSX file of the programme (B0.15). Throws the core's words. */
  writeTable(request: string): Uint8Array;
}

/**
 * Loads the core. In the browser the WebAssembly file is fetched from the server.
 * A test passes the bytes of the file instead.
 */
export async function loadCore(bytes?: BufferSource): Promise<Core> {
  await init(bytes === undefined ? undefined : { module_or_path: bytes });
  return {
    openProject: (request) => Project.open(request),
    runScript,
    rules,
    engine,
    readCoordinate,
    northAngle,
    measure,
    angle,
    readQuantity,
    formatQuantity,
    parseQuantity,
    inUnits,
    toLocal,
    toGeo,
    traverseSidesAngles,
    traverseBearings,
    closeTraverse,
    translateOutline,
    readDxf,
    readDxfText,
    readTable,
    writeTable,
  };
}
