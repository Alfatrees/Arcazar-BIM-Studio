/** B0.27 R2: a front chosen and its road typed at once. After 264 the road was at times sent with
 * the role that the screen still showed, and the front was lost. */
import { expect, test } from "vitest";
import { inTurn, withRoad } from "./sent.js";

const side = { letter: "A", role: "side", road_width: null, worked_out: false, by: null } as const;

test("a change waits for the one before it, and one that fails holds nothing up", async () => {
  let role = "side";
  const slow = inTurn(async () => {
    await new Promise((r) => setTimeout(r, 20));
    role = "front";
  });
  const seen = inTurn(() => Promise.resolve(role));
  await slow;
  expect(await seen).toBe("front");
  const failed = inTurn(() => Promise.reject(new Error("refused")));
  const after = inTurn(() => Promise.resolve("next"));
  await expect(failed).rejects.toThrow("refused");
  expect(await after).toBe("next");
});

test("a road keeps the role of its side", () => {
  expect(withRoad({ ...side, role: "front" }, 9)).toEqual({
    role: "front",
    road: 9,
    second: false,
  });
  expect(withRoad(side, 9)).toEqual({ role: "side", road: 9, second: false });
  expect(withRoad(side, null)).toBeNull();
});

test("a road at the rear makes a second front, and without it the rear is worked out again", () => {
  const rear = { ...side, letter: "C", role: "rear", worked_out: true } as const;
  expect(withRoad(rear, 6)).toEqual({ role: "front", road: 6, second: true });
  const by = "0193d000000070008000000000000001";
  const front = { ...rear, role: "front", road_width: 6, worked_out: false, by } as never;
  expect(withRoad(front, null)).toEqual({ role: null, road: null, second: true });
});
