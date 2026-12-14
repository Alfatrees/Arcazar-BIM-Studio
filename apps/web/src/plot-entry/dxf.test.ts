/**
 * B0.5 T15: DXF import through the core (R7). The areas are the core's; the expected values are
 * table 8.3's, and the survey's known edge is from `tests/dxf/README.md` (92.6174 m, worked out
 * by `tests/dxf/derive_public_survey.py` from the registry's coordinates).
 */
import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, test } from "vitest";
import { loadCore } from "../core.js";
import { loadUnits, projectUnits } from "../state/units.js";
import { dxfPlotCommand, edgeLabel, loadedOnce, readDrawing, UNIT_NAMES } from "./dxf.js";
import { testPlotCore } from "./test-link.js";
import type { PlotCore } from "./plot-core.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);
const fixture = async (name: string) =>
  new Uint8Array(await readFile(new URL(`../../../../tests/dxf/${name}`, import.meta.url)));

let core: PlotCore;
beforeAll(async () => {
  const bytes = await readFile(wasm);
  core = testPlotCore(await loadCore(bytes));
  await loadUnits(bytes);
});

describe("reading a drawing", () => {
  test("two outlines are listed with their layers and areas, 100 and 75 m²", async () => {
    const r = await readDrawing(core, await fixture("two-outlines.dxf"), null, 0);
    if (r.kind !== "outlines") throw new Error(r.kind);
    const listed = r.answer.outlines.map((o) => [o.layer, Math.round(o.area * 100) / 100]);
    expect(listed).toEqual([
      ["PLOT-A", 100],
      ["PLOT-B", 75],
    ]);
  });

  test("a drawing without units asks for them and does not guess", async () => {
    const asked = await readDrawing(core, await fixture("no-units.dxf"), null, 0);
    expect(asked.kind).toBe("needs-units");
    const chosen = await readDrawing(core, await fixture("no-units.dxf"), "m", 0);
    if (chosen.kind !== "outlines") throw new Error(chosen.kind);
    expect(chosen.answer.file_units).toBeNull();
    expect(chosen.answer.units).toBe("m");
  });

  test("text in a drawing has no effect: one outline of 100 m²", async () => {
    const r = await readDrawing(core, await fixture("hostile-text.dxf"), null, 0);
    if (r.kind !== "outlines") throw new Error(r.kind);
    expect(r.answer.outlines).toHaveLength(1);
    expect(Math.abs((r.answer.outlines[0]?.area ?? 0) - 100)).toBeLessThan(1e-6);
  });

  test("the public survey's known edge, 92.6174 m, within 1 mm", async () => {
    const r = await readDrawing(core, await fixture("public-survey.dxf"), "m", 0);
    if (r.kind !== "outlines") throw new Error(r.kind);
    const edge = r.answer.outlines[0]?.edge_lengths[4] ?? NaN;
    expect(Math.abs(edge - 92.6174)).toBeLessThan(0.001);
  });

  test("something that is not a drawing is refused in plain words", async () => {
    const r = await readDrawing(core, new TextEncoder().encode("not a drawing"), "m", 0);
    expect(r.kind).toBe("unreadable");
  });

  test("a rotation in degrees turns the outline about the pin", async () => {
    // F5 in metres, its bounding box centred on the pin: the first corner (−18, −16) turned a
    // quarter turn counter-clockwise lies at (16, −18).
    const r = await readDrawing(core, await fixture("f5-metres.dxf"), null, 90);
    if (r.kind !== "outlines") throw new Error(r.kind);
    const [x, y] = r.answer.outlines[0]?.outline[0] ?? [NaN, NaN];
    expect(Math.abs(x - 16)).toBeLessThan(1e-9);
    expect(Math.abs(y + 18)).toBeLessThan(1e-9);
  });
});

describe("the command", () => {
  test("records the method, the units and the rotation in radians", async () => {
    const r = await readDrawing(core, await fixture("f5-millimetres.dxf"), null, 90);
    if (r.kind !== "outlines") throw new Error(r.kind);
    const outline = r.answer.outlines[0];
    if (outline === undefined) throw new Error("no outline");
    const c = dxfPlotCommand(outline, r.answer);
    expect(c.outline).toEqual(outline.outline);
    expect(c.edges).toHaveLength(outline.outline.length);
    expect(c.entry).toEqual({
      method: "dxf",
      misclosure: 0,
      closing: "none",
      source_units: "mm",
      rotation: Math.PI / 2,
    });
  });

  test("every unit has a name for the person", () => {
    expect(UNIT_NAMES.mm).toBe("millimetres");
    expect(UNIT_NAMES.us_ft).toBe("US survey feet");
  });
});

describe("Known dimension (B0.18 R24)", () => {
  const units = (length: "m" | "ft_in") =>
    projectUnits({
      name: "P",
      units: length,
      number_format: { decimals: 2, grouping: "international" },
    });

  test("each edge of the list is written in the project's units by the shared function", () => {
    // Metres, two decimals in a drawing: 0.03 m.
    expect(edgeLabel(0, 0.03, units("m"))).toBe("Edge 1, 0.03 m");
    // Feet and inches to 1/8″: 0.03 m = 0.03 / 0.0254 = 1.181″, nearest eighth 1 1/8″.
    expect(edgeLabel(0, 0.03, units("ft_in"))).toBe("Edge 1, 0′-1 1/8″");
    // 3.8227 m = 150.5″ = 12′ 6 1/2″.
    expect(edgeLabel(3, 3.8227, units("ft_in"))).toBe("Edge 4, 12′-6 1/2″");
  });

  test("a load that fails is tried again the next time, and its problem is given", async () => {
    let calls = 0;
    const ready = loadedOnce(() => {
      calls += 1;
      return calls === 1 ? Promise.reject(new Error("network down")) : Promise.resolve();
    });
    await expect(ready()).rejects.toThrow("network down");
    await expect(ready()).resolves.toBeUndefined();
    await expect(ready()).resolves.toBeUndefined();
    expect(calls).toBe(2);
  });
});
