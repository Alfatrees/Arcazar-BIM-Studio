/**
 * B0.5 T26 defect: a width typed and entered, then a depth typed at once, lost the width. Each
 * command was built from the box's sizes as they were when Enter was pressed, so the depth's
 * command carried the old width. Typed values are now sent one at a time, each built from the
 * object as the core holds it when it is sent.
 */
import { expect, test } from "vitest";
import type { RawCommand } from "../state/generated/core-api.js";
import { committer } from "./propertyCommits.js";

/** A stand-in core holding one box of 10 by 10 m. */
function fakeCore() {
  const box = { width: 10, depth: 10 };
  const applied: RawCommand[] = [];
  return {
    box,
    applied,
    tools: {
      apply: async (command: RawCommand) => {
        await Promise.resolve();
        applied.push(command);
        const size = (command.args as { size?: { width: number; depth: number } }).size;
        if (size !== undefined) Object.assign(box, size);
        return {};
      },
      query: <A>(): Promise<A> =>
        Promise.resolve({
          parameters: {
            shape: { box: { centre: [0, 0], width: box.width, depth: box.depth, rotation: 0 } },
          },
        } as A),
    },
  };
}

test("a depth entered straight after a width keeps the width", async () => {
  const core = fakeCore();
  const commit = committer(core.tools);
  // The width's reading arrives after the depth has been entered.
  let readWidth: (v: number) => void = () => undefined;
  const width = commit("b", "width", () => new Promise<number>((r) => (readWidth = r)));
  const depth = commit("b", "depth", () => Promise.resolve(8));
  await Promise.resolve();
  readWidth(12.5);
  await Promise.all([width, depth]);
  // 12.5 × 8 = 100 m²: both values kept, in the order typed.
  expect(core.box).toEqual({ width: 12.5, depth: 8 });
  expect(core.applied).toHaveLength(2);
});

test("a refused value is reported and the next value is still sent", async () => {
  const core = fakeCore();
  const commit = committer(core.tools);
  const bad = commit("b", "width", () => Promise.reject(new Error("Width: type a number.")));
  const good = commit("b", "depth", () => Promise.resolve(8));
  await expect(bad).rejects.toThrow("Width: type a number.");
  await good;
  expect(core.box).toEqual({ width: 10, depth: 8 });
});

test("a name entered after a width is sent after it, in the same queue (review of PR 102)", async () => {
  const core = fakeCore();
  const commit = committer(core.tools);
  let readWidth: (v: number) => void = () => undefined;
  const width = commit("b", "width", () => new Promise<number>((r) => (readWidth = r)));
  const name = commit.command(() =>
    Promise.resolve({
      name: "object.set_properties",
      version: 1,
      args: { lines: [{ element: "b", property: "arc.name", value: "Tower A", seen_at: 0 }] },
    }),
  );
  await Promise.resolve();
  readWidth(12.5);
  await Promise.all([width, name]);
  expect(core.applied.map((c) => c.name)).toEqual(["object.transform", "object.set_properties"]);
});
