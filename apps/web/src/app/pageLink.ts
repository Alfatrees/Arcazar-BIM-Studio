/**
 * The open project's link as the page offers it on `window.arcazar` (D-045: whatever a person
 * can do, an agent can do). Browser tests drive it, and B0.7's screen tools will call the same
 * functions.
 *
 * The plan and 3D windows add their own hooks while they are open (`plan`, `view3d`): where a
 * point of the site's grid is on the page, and what the 3D scene holds, so that a test can aim
 * the mouse and measure the scene independently of the code that drew it.
 */
import type { ApplyAnswer, QueryName, RawCommand } from "../state/generated/core-api.js";
import type { Held } from "../state/worker/protocol.js";

/** The plan window, while it is open. */
export interface PlanHook {
  /** Where the point (x, y) of the site's grid, in metres, is on the page, in CSS pixels. */
  toScreen(x: number, y: number): { x: number; y: number };
  /** The plan's camera: the grid point at the window's centre and the pixels per metre. */
  camera(): { cx: number; cy: number; ppm: number };
  /** Bytes of drawing data the plan gave the graphics library (check V19). */
  drawingBytes(): number;
}

/** One object of the 3D scene as drawn: corners of its triangles and ends of its lines. */
export interface SceneObjectReport {
  id: string;
  kind: string;
  /** x, y, z of the three corners of every triangle, metres. */
  triangles: number[];
  /** x, y, z of the two ends of every line, metres. */
  lines: number[];
}

/** The 3D window, while it is open. */
export interface View3DHook {
  objects(): SceneObjectReport[];
  /** Where the camera looks from: compass bearing and height angle in degrees, distance in m. */
  camera(): { azimuth: number; elevation: number; distance: number };
  /** How many objects the scene draws, without reading them all out. */
  objectCount(): number;
  /** Bytes of drawing data the 3D view gave the graphics library (check V19). */
  drawingBytes(): number;
}

export interface PageLink {
  /** The open project's identity. */
  project: string;
  apply(command: RawCommand): Promise<ApplyAnswer>;
  undo(): Promise<ApplyAnswer>;
  redo(): Promise<ApplyAnswer>;
  /** A named question of the core, after every change made before it. */
  query(name: QueryName, args?: unknown): Promise<unknown>;
  stateHash(): Promise<string>;
  /** Which project and option the core's worker holds. */
  worker(): Promise<Held | null>;
  /** The selected object's identity, from the shell's store. */
  selection(): string | null;
  /** Selects an object by its identity, or nothing. */
  select(id: string | null): void;
  plan?: PlanHook;
  view3d?: View3DHook;
}

declare global {
  interface Window {
    arcazar?: PageLink;
  }
}
