/**
 * The link to the Rust core. This is the only module that imports the WebAssembly build.
 * The rest of the web application calls the core through what is exported here. Every call
 * takes and returns JSON text; the shapes are in `state/generated/core-api.ts`.
 */
import init, {
  closeTraverse,
  northAngle,
  Project,
  readCoordinate,
  readDxf,
  runScript,
  toGeo,
  toLocal,
  traverseBearings,
  traverseSidesAngles,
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
  /**
   * The site and plot arithmetic (B0.5 T5): typed coordinates and north angle, local
   * coordinates, traverses, closing, DXF.
   */
  plot: PlotFunctions;
}

/** The core's free functions for finding the site and entering the plot. JSON text in and out. */
export interface PlotFunctions {
  readCoordinate(request: string): string;
  northAngle(request: string): string;
  toLocal(request: string): string;
  toGeo(request: string): string;
  traverseSidesAngles(request: string): string;
  traverseBearings(request: string): string;
  closeTraverse(request: string): string;
  /** The drawing's bytes, and the person's choices as JSON text. */
  readDxf(bytes: Uint8Array, request: string): string;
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
    plot: {
      readCoordinate,
      northAngle,
      toLocal,
      toGeo,
      traverseSidesAngles,
      traverseBearings,
      closeTraverse,
      readDxf,
    },
  };
}
