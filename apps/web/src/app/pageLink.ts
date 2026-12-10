/**
 * The open project's link as the page offers it on `window.arcazar` (D-045: whatever a person
 * can do, an agent can do). The browser tests drive commands through it until the sketch tools
 * arrive (module E); B0.7's screen tools will call the same functions.
 */
import type { ApplyAnswer, RawCommand } from "../state/generated/core-api.js";
import type { Held } from "../state/worker/protocol.js";

export interface PageLink {
  /** The open project's identity. */
  project: string;
  apply(command: RawCommand): Promise<ApplyAnswer>;
  undo(): Promise<ApplyAnswer>;
  redo(): Promise<ApplyAnswer>;
  stateHash(): Promise<string>;
  /** Which project and option the core's worker holds. */
  worker(): Promise<Held | null>;
  /** The selected object's identity, from the shell's store. */
  selection(): string | null;
}

declare global {
  interface Window {
    arcazar?: PageLink;
  }
}
