/**
 * The open project's page link (D-045: whatever a person can do, an agent can do), held by
 * `web.state` (B0.13 R24). In-app code reads it with `pageLink()` in every build; B0.7's screen
 * tools will call the same functions. Only a test build also puts it on `window.arcazar`, where
 * the browser tests drive it (D-116 item 3); a production build never does.
 *
 * The plan and 3D windows add their own hooks while they are open (`plan`, `view3d`), through
 * `addHook`: where a point of the site's grid is on the page, and what the 3D scene holds, so
 * that a test can aim the mouse and measure the scene independently of the code that drew it.
 * A hook stays on whichever project's link is set while its window is open.
 */
import type { ApplyAnswer, QueryName, RawCommand } from "./generated/core-api.js";
import type { Held } from "./worker/protocol.js";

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
  /** Where the camera looks from: compass bearing and height angle in degrees, distance in m;
   * the point it looks at, in metres; and its vertical field of view in degrees. */
  camera(): {
    azimuth: number;
    elevation: number;
    distance: number;
    target: [number, number, number];
    fov: number;
  };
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
    /** The page link, in a test build only. */
    arcazar?: PageLink;
  }
}

/** True in the build the browser tests run against (`pnpm run build-dev`, mode `testbuild`).
 * A guard that must drop out of a production build writes the comparison itself, as
 * `setPageLink` and `planted` do: the minifier folds `"production" === "testbuild"` written in
 * place, but keeps a call to this function (B0.13 review, V22). */
export function isTestBuild(): boolean {
  return import.meta.env.MODE === "testbuild";
}

type HookName = "plan" | "view3d";

let current: PageLink | null = null;
const hooks: { plan?: PlanHook; view3d?: View3DHook } = {};
const listeners = new Set<(link: PageLink | null) => void>();

/** The open project's link, or null while no project is open. */
export function pageLink(): PageLink | null {
  return current;
}

/** Sets the open project's link, or null when the project closes. The open windows' hooks
 * move onto the new link. */
export function setPageLink(link: PageLink | null): void {
  if (current !== null) {
    delete current.plan;
    delete current.view3d;
  }
  current = link;
  if (link !== null) {
    if (hooks.plan !== undefined) link.plan = hooks.plan;
    if (hooks.view3d !== undefined) link.view3d = hooks.view3d;
  }
  if (import.meta.env.MODE === "testbuild" && typeof window !== "undefined") {
    if (link === null) delete window.arcazar;
    else window.arcazar = link;
  }
  for (const listener of listeners) listener(link);
}

/** Calls `listener` with every link set from now on. Returns how to stop. */
export function onPageLink(listener: (link: PageLink | null) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Adds a window's hook to the open project's link and to every later one, until the returned
 * function removes it. */
export function addHook<K extends HookName>(name: K, hook: NonNullable<PageLink[K]>): () => void {
  hooks[name] = hook;
  if (current !== null) current[name] = hook;
  return () => {
    if (hooks[name] !== hook) return;
    hooks[name] = undefined;
    if (current !== null && current[name] === hook) current[name] = undefined;
  };
}
