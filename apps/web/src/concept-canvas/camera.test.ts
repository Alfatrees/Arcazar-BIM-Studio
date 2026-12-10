/**
 * B0.5 T17: the plan window's flat camera. These are screen transforms only (plan rule: the
 * screen may move and scale what it draws, never compute the model). Expected values are worked
 * out by hand beside each case.
 */
import { describe, expect, test } from "vitest";
import {
  drawingScale,
  fitTo,
  panBy,
  toScreen,
  toWorld,
  zoomAt,
  type PlanCamera,
} from "./camera.js";

// A window 800 × 600 px looking at (15, 20) m at 10 px per metre.
const C: PlanCamera = { cx: 15, cy: 20, ppm: 10, width: 800, height: 600 };

describe("plan camera", () => {
  test("the camera's centre is the window's centre; north is up", () => {
    expect(toScreen(C, [15, 20])).toEqual([400, 300]);
    // 1 m east is 10 px right; 1 m north is 10 px up (screen y grows downwards).
    expect(toScreen(C, [16, 21])).toEqual([410, 290]);
    expect(toWorld(C, [410, 290])).toEqual([16, 21]);
  });

  test("panning moves the drawing with the pointer", () => {
    // Dragging 50 px right and 20 px down moves the view 5 m west and 2 m north.
    const p = panBy(C, 50, 20);
    expect(p.cx).toBeCloseTo(10, 12);
    expect(p.cy).toBeCloseTo(22, 12);
    expect(toScreen(p, [15, 20])).toEqual([450, 320]);
  });

  test("zooming keeps the point under the pointer still", () => {
    const at: [number, number] = [600, 150];
    const before = toWorld(C, at);
    const z = zoomAt(C, at, 2);
    expect(z.ppm).toBe(20);
    const after = toWorld(z, at);
    expect(after[0]).toBeCloseTo(before[0], 9);
    expect(after[1]).toBeCloseTo(before[1], 9);
  });

  test("zoom stays between its limits", () => {
    expect(zoomAt(C, [0, 0], 1e9).ppm).toBe(400);
    expect(zoomAt(C, [0, 0], 1e-9).ppm).toBe(0.01);
  });

  test("fit puts the drawing in the part of the window clear of the panels", () => {
    // F2, 30 × 40 m. Panels cover 268 px on the left and 0 on the right; 24 px margin.
    // Free area: 800 − 268 = 532 px wide, 600 px high; inside the margin 484 × 552 px.
    // Scale: min(484 / 30, 552 / 40) = min(16.13, 13.8) = 13.8 px per metre.
    const f = fitTo(
      C,
      { minX: 0, minY: 0, maxX: 30, maxY: 40 },
      { left: 268, right: 0, top: 0, bottom: 0 },
      24,
    );
    expect(f.ppm).toBeCloseTo(13.8, 9);
    // The drawing's centre (15, 20) sits at the centre of the free area: x = 268 + 532 / 2.
    const [x, y] = toScreen(f, [15, 20]);
    expect(x).toBeCloseTo(534, 9);
    expect(y).toBeCloseTo(300, 9);
    // Its west edge is right of the panel.
    expect(toScreen(f, [0, 20])[0]).toBeGreaterThan(268);
  });

  test("fitting nothing, or a single point, leaves a usable scale", () => {
    const f = fitTo(
      C,
      { minX: 5, minY: 5, maxX: 5, maxY: 5 },
      { left: 0, right: 0, top: 0, bottom: 0 },
      24,
    );
    expect(toScreen(f, [5, 5])).toEqual([400, 300]);
    expect(f.ppm).toBe(C.ppm);
  });
});

test("the drawing scale: one metre drawn as ppm CSS pixels of 0.0254 / 96 m each", () => {
  // 1 : 96 / (0.0254 × ppm). At 10 px per metre: 96 / 0.254 = 377.952…
  expect(Math.abs(drawingScale(C) - 96 / 0.254)).toBeLessThan(1e-9);
  // 1:200 needs ppm = 96 / (0.0254 × 200) = 18.8976… px per metre.
  expect(Math.abs(drawingScale({ ...C, ppm: 96 / (0.0254 * 200) }) - 200)).toBeLessThan(1e-9);
});
