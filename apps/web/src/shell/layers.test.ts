/**
 * B0.5 T20 (D-043): what the Layers panel shows. Showing and hiding changes the display only,
 * never the model. Solo shows the chosen layer alone, Set shows the ticked layers, All shows
 * everything.
 */
import { describe, expect, test } from "vitest";
import { layerOf, layerShown, type LayerChoice } from "./layers.js";

const choice = (c: Partial<LayerChoice>): LayerChoice => ({
  scope: "all",
  hidden: [],
  active: null,
  ...c,
});

describe("layers", () => {
  test("each drawn kind has its layer", () => {
    expect(layerOf("plot")).toBe("boundary");
    expect(layerOf("box")).toBe("boxes");
    expect(layerOf("bubble")).toBe("boxes");
    expect(layerOf("free")).toBe("free");
    expect(layerOf("block")).toBe("blocks");
  });

  test("All shows everything, even what is unticked", () => {
    expect(layerShown(choice({ hidden: ["boxes"] }), "boxes")).toBe(true);
  });

  test("Set shows the ticked layers; a layer under an unticked one is hidden", () => {
    const c = choice({ scope: "set", hidden: ["boxes"] });
    expect(layerShown(c, "boxes")).toBe(false);
    expect(layerShown(c, "free")).toBe(true);
    const parent = choice({ scope: "set", hidden: ["sketch"] });
    expect(layerShown(parent, "free")).toBe(false);
    expect(layerShown(parent, "blocks")).toBe(true);
  });

  test("Solo shows the chosen layer and what is under it", () => {
    expect(layerShown(choice({ scope: "solo", active: "free" }), "free")).toBe(true);
    expect(layerShown(choice({ scope: "solo", active: "free" }), "boxes")).toBe(false);
    expect(layerShown(choice({ scope: "solo", active: "sketch" }), "boxes")).toBe(true);
    expect(layerShown(choice({ scope: "solo", active: "sketch" }), "boundary")).toBe(false);
    // With nothing chosen, Solo shows everything rather than nothing.
    expect(layerShown(choice({ scope: "solo" }), "boundary")).toBe(true);
  });
});
