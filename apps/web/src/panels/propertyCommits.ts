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

/** Sends typed values one at a time, in the order entered: `commit(id, name, read)` for a
 * parameter, `commit.command(build)` for any other command, such as a name (B0.18). */
export interface Commit {
  (id: string, name: string, read: () => Promise<number>): Promise<void>;
  command: (build: () => Promise<RawCommand>) => Promise<void>;
}

/**
 * Returns `commit(id, name, read)`: `read` gives the value (the core's reading of the typed
 * text). The returned promise settles when this value is applied, or rejects with why it was not;
 * a refusal does not stop the values entered after it. `commit.command(build)` puts any other
 * command in the same queue; `build` runs when its turn comes.
 */
export function committer(tools: CommitTools): Commit {
  let last: Promise<unknown> = Promise.resolve();
  const queue = (step: () => Promise<void>): Promise<void> => {
    const done = last.then(step);
    last = done.catch(() => undefined);
    return done;
  };
  const commit = (id: string, name: string, read: () => Promise<number>) => {
    const reading = read();
    return queue(async () => {
      const value = await reading;
      const object = await tools.query<ObjectAnswer>("object", { id });
      await tools.apply(propertyCommand(id, shapeOf(object.parameters), name, value));
    });
  };
  return Object.assign(commit, {
    command: (build: () => Promise<RawCommand>) =>
      queue(async () => {
        await tools.apply(await build());
      }),
  });
}
