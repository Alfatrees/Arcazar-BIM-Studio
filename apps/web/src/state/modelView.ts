/**
 * B0.5 T18 to T20: the model as the plan, the 3D view and the panels see it. When the link says
 * something changed and the core's state hash differs, the display data, the `object` answer of
 * each drawn object the changes named (every object after the model was opened; B0.14 R21) and
 * the site's totals are asked of the core once, and handed on as one snapshot. Nothing is
 * computed here; the screens draw what the core returned.
 */
import type {
  DisplayIndex,
  DisplayObjectAnswer,
  ObjectAnswer,
  ProjectInfo,
  QueryName,
  Units,
} from "./generated/core-api.js";
import { setGrouping } from "../format.js";
import type { ProjectLink } from "./link.js";
import { shownProject } from "./units.js";
import { CoreRefusal } from "./worker/client.js";
import type { DisplayPayload } from "./worker/protocol.js";

/** One drawn object: where its data lies in the arrays, and the core's answer about it. */
export interface DrawnObject extends DisplayObjectAnswer {
  /** The core's `object` answer; none for the plot. */
  answer?: ObjectAnswer;
}

export interface ModelSnapshot {
  hash: string;
  /** This picture of the model, never used twice. A question asked of the core belongs to it, not
   * to the hash: a change undone at once gives the old hash back, and an answer that came between
   * the two would stay on the screen. */
  revision: number;
  positions: Float32Array;
  indices: Uint32Array;
  lines: Float32Array;
  objects: DrawnObject[];
  /** The core's `site_totals`; empty before there is a plot. */
  totals: Record<string, number>;
  /** The project's name, units and number format (the core's `project` answer), its length
   * unit as the screens see it: a project saved in `ft` is feet and inches (R47). */
  project?: ProjectInfo;
  /** The project's length unit as saved. Only the command that stores the project's
   * information sends it back, so a unit is stored only when a person chooses one (R47). */
  savedUnits?: Units;
}

/** What the view asks of the open project. */
export interface ModelSource {
  stateHash(): Promise<string>;
  /** The state hash and the objects the changes since the last call named, `null` meaning
   * every object (B0.14 R21). Without it, every object is asked about each time. */
  stateAndChanged?(): Promise<{ hash: string; changed: string[] | null }>;
  display(): Promise<DisplayPayload>;
  query<T>(name: QueryName, args?: unknown): Promise<T>;
  subscribe(listener: () => void): () => void;
}

export function linkedModelSource(link: ProjectLink): ModelSource {
  return {
    stateHash: () => link.stateHash(),
    stateAndChanged: () => link.stateAndChanged(),
    display: () => link.display(),
    query: (name, args) => link.query(name, args),
    subscribe: (listener) => link.subscribe(listener),
  };
}

const closed = (e: unknown) => e instanceof CoreRefusal && e.code === "WorkerClosed";

/** Pictures made since the page opened, over every project: another project's is never the same. */
let pictures = 0;

export class ModelView {
  private snapshot: ModelSnapshot | null = null;
  private readonly listeners = new Set<() => void>();
  private running = false;
  private again = false;
  private stopped = false;
  /** Objects named by changes and not yet asked about in a snapshot that was handed on;
   * `null`: every object. Kept until a snapshot is handed on, so a read that fails loses none. */
  private owed: Set<string> | null = null;

  constructor(private readonly source: ModelSource) {}

  /** Follows the project from now on; returns the function that stops it. */
  start(): () => void {
    this.stopped = false;
    const stop = this.source.subscribe(() => void this.refresh());
    void this.refresh();
    return () => {
      this.stopped = true;
      stop();
    };
  }

  current(): ModelSnapshot | null {
    return this.snapshot;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Asks again if the model changed. One refresh at a time; a call meanwhile runs one more. */
  async refresh(): Promise<void> {
    if (this.running) {
      this.again = true;
      return;
    }
    this.running = true;
    try {
      do {
        this.again = false;
        const next = await this.read();
        if (next !== null && !this.stopped) {
          this.owed = new Set();
          // Numbers are shown as the project asks from this snapshot on (B0.5 review).
          if (next.project !== undefined) setGrouping(next.project.number_format.grouping);
          this.snapshot = next;
          for (const l of [...this.listeners]) l();
        }
      } while (this.loopAgain());
    } catch (e) {
      if (!closed(e)) throw e;
    } finally {
      this.running = false;
    }
  }

  /** Read through a method: a call made while this one waited sets it. */
  private loopAgain(): boolean {
    return this.again && !this.stopped;
  }

  private async read(): Promise<ModelSnapshot | null> {
    const { hash, changed } = this.source.stateAndChanged
      ? await this.source.stateAndChanged()
      : { hash: await this.source.stateHash(), changed: null };
    if (changed === null) this.owed = null;
    else for (const id of changed) this.owed?.add(id);
    const owed = this.snapshot === null ? null : this.owed;
    if (this.snapshot?.hash === hash && owed !== null && owed.size === 0) return null;
    const known = new Map((this.snapshot?.objects ?? []).map((o) => [o.id, o.answer]));
    const d = await this.source.display();
    const index = JSON.parse(d.index) as { ok?: DisplayIndex; error?: { message: string } };
    if (index.ok === undefined) throw new Error(`display: ${index.error?.message ?? d.index}`);
    const objects: DrawnObject[] = [];
    for (const o of index.ok.objects) {
      if (o.kind === "plot") {
        objects.push(o);
        continue;
      }
      // An object no change named keeps the core's answer from before (B0.14 R21).
      const kept = owed !== null && !owed.has(o.id) ? known.get(o.id) : undefined;
      const answer = kept ?? (await this.source.query<ObjectAnswer>("object", { id: o.id }));
      objects.push({ ...o, answer });
    }
    const hasPlot = objects.some((o) => o.kind === "plot");
    const totals = hasPlot ? await this.source.query<Record<string, number>>("site_totals") : {};
    const saved = await this.source.query<ProjectInfo>("project");
    pictures += 1;
    return {
      hash,
      revision: pictures,
      positions: d.positions,
      indices: d.indices,
      lines: d.lines,
      objects,
      totals,
      project: shownProject(saved),
      savedUnits: saved.units,
    };
  }
}
