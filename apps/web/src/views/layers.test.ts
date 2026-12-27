import { describe, expect, it } from "vitest";
import { layerFaint, layerShown } from "../shell/layers.js";
import {
  choiceOf,
  hideAll,
  isFaint,
  lockOf,
  showAll,
  toggleAlone,
  toggleFaint,
  toggleShown,
} from "./layers.js";

const seen = (s: Parameters<typeof choiceOf>[0]) =>
  ["map", "boundary", "envelope", "boxes", "free", "blocks", "rooms", "grid"].filter((l) =>
    layerShown(choiceOf(s), l),
  );

describe("the layers of a view (B0.28 R11)", () => {
  it("hides a layer with all below it, and shows it again", () => {
    const off = toggleShown({}, "site");
    expect(off).toEqual({ hidden: ["site"] });
    expect(seen(off)).toEqual(["boxes", "free", "blocks", "rooms", "grid"]);
    expect(toggleShown(off, "site")).toEqual({});
  });
  it("shows one layer of a hidden group and none beside it", () => {
    expect(seen(toggleShown({ hidden: ["site"] }, "map"))).toEqual([
      "map",
      "boxes",
      "free",
      "blocks",
      "rooms",
      "grid",
    ]);
    // Three deep: only the free shapes come back.
    expect(seen(toggleShown(hideAll({}), "free"))).toEqual(["free"]);
  });
  it("shows one alone, which the eye and Show all end", () => {
    const alone = toggleAlone({ hidden: ["blocks"] }, "blocks");
    expect(seen(alone)).toEqual(["blocks"]);
    expect(toggleAlone(alone, "blocks")).toEqual({ hidden: ["blocks"] });
    expect(seen(showAll(alone))).toHaveLength(8);
    // The eye of what is seen hides it; that of what is not shows it.
    expect(seen(toggleShown(alone, "rooms"))).toContain("rooms");
    expect(seen(hideAll({}))).toEqual([]);
  });
  it("fades a group or one of it", () => {
    const faint = toggleFaint({}, "sketches");
    expect(isFaint(faint, "rooms")).toBe(true);
    const but = toggleFaint(faint, "rooms");
    expect([isFaint(but, "rooms"), isFaint(but, "free"), isFaint(but, "blocks")]).toEqual([
      false,
      true,
      true,
    ]);
    expect(layerFaint(choiceOf(but), "blocks")).toBe(true);
    // What is hidden is not faint.
    expect(layerFaint(choiceOf({ hidden: ["site"], faded: ["map"] }), "map")).toBe(false);
  });
  it("finds the lock that holds a layer", () => {
    expect(lockOf(["site"], "map")).toBe("site");
    expect(lockOf(["site"], "rooms")).toBeUndefined();
  });
});
