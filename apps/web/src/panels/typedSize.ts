/**
 * A typed size of an element, as the one command that sets it (B0.5 T18; B0.27 R16). Parameters
 * and the sizes at the model send through the same queue, so each command is built from the
 * element as the one before left it.
 */
import type { QuantityAnswer, TypedAs } from "../state/generated/core-api.js";
import type { useModelTools } from "../state/modelContext.js";
import { committer, type Commit } from "./propertyCommits.js";

type Tools = NonNullable<ReturnType<typeof useModelTools>>;

/** Which command parameter each editable label sets. */
const NAMES: Record<string, string> = {
  Width: "width",
  Depth: "depth",
  Rotation: "rotation",
  Floors: "floors",
  "Floor-to-floor height": "floor_height",
  Area: "area",
};

/** What the typed text of each label is, for the core to read (B0.5 review). */
const QUANTITIES: Record<string, TypedAs> = {
  Width: "length",
  Depth: "length",
  "Floor-to-floor height": "length",
  Area: "area",
  Floors: "count",
  Rotation: "angle",
};

const queues = new WeakMap<Tools, Commit>();

/** Typed values go to the core one at a time, each built from the object as it then is. */
export function queueOf(tools: Tools): Commit {
  const queue = queues.get(tools) ?? committer(tools);
  queues.set(tools, queue);
  return queue;
}

/** Sends what was typed as `label` of the object `id`; rejects with why it was not taken. */
export async function sendSize(
  tools: Tools,
  id: string,
  label: string,
  text: string,
): Promise<void> {
  const name = NAMES[label];
  const kind = QUANTITIES[label];
  if (name === undefined || kind === undefined) return;
  const read = async (): Promise<number> => {
    // The core reads it as the field shows it (units, commas).
    try {
      return (await tools.query<QuantityAnswer>("read", { text, quantity: kind })).value;
    } catch (e) {
      throw new Error(`${label}: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
    }
  };
  await queueOf(tools)(id, name, read);
}
