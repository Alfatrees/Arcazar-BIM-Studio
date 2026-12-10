/**
 * B0.5: typed Properties values are sent one at a time, in the order entered, and each command
 * is built from the object as the core holds it when it is sent, not as it was when Enter was
 * pressed. Otherwise a depth entered straight after a width carried the old width and undid it
 * (found by the T26 run of V8).
 */
import { propertyCommand } from "../concept-canvas/properties.js";
import { shapeOf } from "../concept-canvas/gestures.js";
import type { ObjectAnswer, QueryName, RawCommand } from "../state/generated/core-api.js";

export interface CommitTools {
  apply: (command: RawCommand) => Promise<unknown>;
  query: <A>(name: QueryName, args: unknown) => Promise<A>;
}

/**
 * Returns `commit(id, name, read)`: `read` gives the value (the core's reading of the typed
 * text). The returned promise settles when this value is applied, or rejects with why it was not;
 * a refusal does not stop the values entered after it.
 */
export function committer(
  tools: CommitTools,
): (id: string, name: string, read: () => Promise<number>) => Promise<void> {
  let last: Promise<unknown> = Promise.resolve();
  return (id, name, read) => {
    const reading = read();
    const done = last.then(async () => {
      const value = await reading;
      const object = await tools.query<ObjectAnswer>("object", { id });
      await tools.apply(propertyCommand(id, shapeOf(object.parameters), name, value));
    });
    last = done.catch(() => undefined);
    return done;
  };
}
