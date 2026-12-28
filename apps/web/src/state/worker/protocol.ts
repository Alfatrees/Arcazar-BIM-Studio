/**
 * The messages between the page and the core's worker (B0.5 T10, R13). The worker only carries
 * them: each request's JSON text goes to the core unchanged, and each answer is the core's own
 * JSON text, `{"ok": …}` or `{"error": {code, message}}`. Nothing is computed on either side.
 */

/** The core's free functions that take one JSON request (B0.5 T5, T13). */
export const FREE_FUNCTIONS = [
  "readCoordinate",
  "northAngle",
  "measure",
  "angle",
  "readQuantity",
  "toLocal",
  "toGeo",
  "traverseSidesAngles",
  "traverseBearings",
  "closeTraverse",
  "translateOutline",
  // The engine version, for the handshake with the server (B0.14 R18); takes no request.
  "engine",
] as const;
export type FreeFunction = (typeof FREE_FUNCTIONS)[number];

/** What the page asks the worker. Every `request` is JSON text in the core's shapes. */
export type WorkerRequest =
  /** Opens a project option, replacing any open one (`OpenRequest`). */
  | { op: "open"; request: string }
  /** One command (`ApplyRequest`). */
  | { op: "apply"; request: string }
  /** Undo or redo (`StepRequest`). */
  | { op: "undo" | "redo"; request: string }
  /** A named question (`QueryRequest`). */
  | { op: "query"; request: string }
  /** The display data of the open model. */
  | { op: "display" }
  /** The state hash of the open model. */
  | { op: "stateHash" }
  /** A saved state of the open model. */
  | { op: "saveState" }
  /** Which project and option the worker holds, if any. */
  | { op: "describe" }
  /** Closes the open model, keeping nothing of it. */
  | { op: "close" }
  /** A free function of the core. */
  | { op: "call"; fn: FreeFunction; request: string }
  /** The DXF reader, on the file's bytes (`DxfRequest`). */
  | { op: "readDxf"; bytes: Uint8Array; request: string }
  /** The DXF reader, on the file's text (`DxfRequest`). */
  | { op: "readDxfText"; text: string; request: string }
  /** The table reader, on a file's bytes or pasted text (`TableRequest`, B0.15). */
  | { op: "readTable"; bytes: Uint8Array; request: string }
  /** A file of the programme (`WriteTableRequest`, B0.15). */
  | { op: "writeTable"; request: string };

/** Display data: flat arrays for the graphics card, and their index as JSON text. */
export interface DisplayPayload {
  positions: Float32Array;
  indices: Uint32Array;
  lines: Float32Array;
  /** `{"ok": DisplayIndex}` or the error JSON text. */
  index: string;
}

/** The worker's answer to one request: the core's JSON text, display data, or a file. */
export type WorkerAnswer = { text: string } | { display: DisplayPayload } | { bytes: Uint8Array };

/** A request on its way, numbered so its answer can be matched. */
export type WorkerMessage = WorkerRequest & { id: number };

/** An answer on its way back, with the number of its request; `stopped` when the core did not
 * refuse the request but stopped on it. */
export type WorkerReply = (WorkerAnswer | { stopped: string }) & { id: number };

/** What the worker holds, as `describe` answers it. */
export interface Held {
  project: string;
  option: string;
}
