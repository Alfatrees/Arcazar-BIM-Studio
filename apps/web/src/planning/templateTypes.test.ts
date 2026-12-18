/**
 * Review of pull request 98: the room types of the standard templates are read once per core, and
 * a read that fails is not kept, so the next change of the model asks again.
 */
import { expect, test } from "vitest";
import type { ModelTools } from "../state/modelContext.js";
import { templateTypes } from "./templateTypes.js";

/** A core whose `templates` answer fails while `fail` is set; it counts the questions asked. */
function fakeCore() {
  const state = { fail: true, asked: 0 };
  const tools = {
    query: (name: string) => {
      state.asked += 1;
      if (name === "templates")
        return state.fail
          ? Promise.reject(new Error("the core could not answer"))
          : Promise.resolve([{ template: "house-3bed" }]);
      return Promise.resolve({
        totals: {
          rows: [
            { type: "bedroom", label: "Bedroom" },
            { type: "bedroom", label: "Bedroom" },
            { type: "kitchen", label: "Kitchen" },
          ],
        },
      });
    },
  } as unknown as ModelTools;
  return { state, tools };
}

test("a failed read gives no types and is not kept: the next read asks again", async () => {
  const { state, tools } = fakeCore();
  expect(await templateTypes(tools)).toEqual([]);
  state.fail = false;
  const types = [
    { type: "bedroom", label: "Bedroom" },
    { type: "kitchen", label: "Kitchen" },
  ];
  expect(await templateTypes(tools)).toEqual(types);
  // Read once, then kept: a third read asks nothing.
  const asked = state.asked;
  expect(await templateTypes(tools)).toEqual(types);
  expect(state.asked).toBe(asked);
});
