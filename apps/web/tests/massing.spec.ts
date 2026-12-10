/**
 * B0.5 check V9 (R11): the 3D massing matches the model: footprint, floors and height.
 *
 * The 3D scene is read through its test hook (`window.arcazar.view3d.objects()`): for each drawn
 * object, the corners of every triangle and every line as the scene holds them, in metres. This
 * test measures them itself and compares the measures with the model, as the core answers its
 * `object` question, and with the formulas written beside each case. It never compares with a
 * saved result (plan rule 12). A screenshot of plan and 3D side by side is saved.
 *
 * Tolerance: display data is 32-bit, each position within 0.1 mm (`DISPLAY_POSITION`); an
 * area measured from it is then within perimeter × 0.1 mm, under 0.01 m² for these shapes.
 */
import { expect, test } from "@playwright/test";
import type { RawCommand } from "../src/state/generated/core-api.js";
import { apply, ask, openPlan } from "./canvas.js";
import { inStep } from "./session.js";
import { SCREENS } from "./workspace.js";

const BOX = "0193b5000000700080000000000009b1";
const FREE = "0193b5000000700080000000000009b2";
const BUBBLE = "0193b5000000700080000000000009b3";
const BLOCK = "0193b5000000700080000000000009b4";

const add = (id: string, label: string, shape: unknown): RawCommand => ({
  name: "sketch.add",
  version: 1,
  args: { id, parent: "site", label, shape },
});

interface SceneObject {
  id: string;
  kind: string;
  /** x, y, z of the three corners of every triangle, in order. */
  triangles: number[];
  /** x, y, z of the two ends of every line. */
  lines: number[];
}

/** Area of the triangles lying flat at height `z`, by the shoelace formula on each. */
function flatArea(o: SceneObject, z: number): number {
  let area = 0;
  const t = (i: number) => o.triangles[i] ?? NaN;
  for (let i = 0; i < o.triangles.length; i += 9) {
    const zs = [t(i + 2), t(i + 5), t(i + 8)];
    if (zs.some((v) => Math.abs(v - z) > 1e-4)) continue;
    const [x0, y0, x1, y1, x2, y2] = [t(i), t(i + 1), t(i + 3), t(i + 4), t(i + 6), t(i + 7)];
    area += Math.abs((x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)) / 2;
  }
  return area;
}

/** The heights at which the object has horizontal lines: one ring per floor level. */
function levels(o: SceneObject): number[] {
  const found: number[] = [];
  const l = o.lines;
  for (let i = 0; i < l.length; i += 6) {
    const za = l[i + 2] as number;
    const zb = l[i + 5] as number;
    if (Math.abs(za - zb) > 1e-4) continue;
    if (!found.some((z) => Math.abs(z - za) < 1e-4)) found.push(za);
  }
  return found.sort((a, b) => a - b);
}

const zRange = (o: SceneObject) => {
  const zs = o.triangles.filter((_, i) => i % 3 === 2);
  return { min: Math.min(...zs), max: Math.max(...zs) };
};

test("V9: the 3D boxes have the model's footprint, floors and height", async ({ page }) => {
  await openPlan(page);
  // A box 12 × 20 turned 30°, 4 floors of 3 m: footprint 240 m², height 12 m, 5 floor rings.
  await apply(
    page,
    add(BOX, "Box", {
      box: {
        centre: [16, 20],
        width: 12,
        depth: 20,
        rotation: Math.PI / 6,
        floors: 4,
        floor_height: 3,
      },
    }),
  );
  // F3, 2 floors of 3.5 m: footprint 75 m², height 7 m, 3 rings.
  await apply(
    page,
    add(FREE, "Free shape", {
      free: {
        outline: [
          [0, 0, 0],
          [10, 0, 0],
          [10, 5, 0],
          [5, 5, 0],
          [5, 10, 0],
          [0, 10, 0],
        ],
        floors: 2,
        floor_height: 3.5,
      },
    }),
  );
  // A bubble of 50 m²: flat.
  await apply(page, add(BUBBLE, "Bubble", { bubble: { centre: [25, 35], area: 50 } }));
  // A box 6 × 5 promoted to a block, 3 floors of 3 m: footprint 30 m², height 9 m, 4 rings.
  await apply(
    page,
    add(BLOCK, "Block", {
      box: { centre: [24, 8], width: 6, depth: 5, rotation: 0, floors: 3, floor_height: 3 },
    }),
  );
  await apply(page, { name: "sketch.promote", version: 1, args: { id: BLOCK, kind: "block" } });
  await inStep(page);

  const three = page.locator("[data-view3d][data-ready]");
  await expect(three).toBeVisible();
  await expect
    .poll(async () =>
      page.evaluate(() =>
        window.arcazar?.view3d
          ?.objects()
          .map((o) => o.id)
          .sort(),
      ),
    )
    .toEqual([BOX, FREE, BUBBLE, BLOCK, "site"].sort());
  const scene = (await page.evaluate(() => window.arcazar?.view3d?.objects())) as SceneObject[];
  const of = (id: string) => {
    const o = scene.find((s) => s.id === id);
    if (o === undefined) throw new Error(`${id} is not in the 3D scene`);
    return o;
  };

  const expected = [
    { id: BOX, footprint: 12 * 20, floors: 4, height: 4 * 3 },
    { id: FREE, footprint: 75, floors: 2, height: 2 * 3.5 },
    { id: BLOCK, footprint: 6 * 5, floors: 3, height: 3 * 3 },
  ];
  for (const e of expected) {
    const o = of(e.id);
    const model = await ask<{ values: Record<string, number>; kind: string }>(page, "object", {
      id: e.id,
    });
    const modelFootprint = model.values.area ?? model.values.footprint_area ?? NaN;
    const { min, max } = zRange(o);
    const top = flatArea(o, max);
    console.log(
      `${e.id}: footprint 3D ${top.toFixed(4)} m², model ${modelFootprint.toFixed(4)}, formula ${String(e.footprint)}; ` +
        `height 3D ${(max - min).toFixed(4)} m, formula ${String(e.height)}; ` +
        `floor rings ${String(levels(o).length)}, formula ${String(e.floors + 1)}`,
    );
    expect(Math.abs(top - modelFootprint), `${e.id} footprint against the model`).toBeLessThan(
      0.01,
    );
    expect(Math.abs(top - e.footprint), `${e.id} footprint against the formula`).toBeLessThan(0.01);
    expect(Math.abs(min - 0), `${e.id} stands on the ground`).toBeLessThan(1e-4);
    expect(Math.abs(max - min - e.height), `${e.id} height`).toBeLessThan(1e-4);
    // One ring of lines at the ground and one at each floor's top: floors + 1 levels, 3 m apart
    // (3.5 m for the free shape).
    const rings = levels(o);
    expect(rings.length, `${e.id} floor rings`).toBe(e.floors + 1);
    rings.forEach((z, i) => {
      expect(Math.abs(z - (i * e.height) / e.floors)).toBeLessThan(1e-4);
    });
    if (e.id === BLOCK) expect(model.kind).toBe("block");
  }

  // The bubble is flat: 50 m² within the display's arc tolerance, no height.
  const b = of(BUBBLE);
  expect(zRange(b).max - zRange(b).min).toBeLessThan(1e-4);
  expect(Math.abs(flatArea(b, 0) - 50) / 50).toBeLessThan(1e-2);

  // The turned box's corners lie where the model's rotation puts them: half-sizes (6, 10) turned
  // 30° about (16, 20). Corner (+6, +10): x = 16 + 6 cos 30° − 10 sin 30° = 16.196,
  // y = 20 + 6 sin 30° + 10 cos 30° = 31.660.
  const tops = of(BOX).triangles;
  const cx = 16 + 6 * Math.cos(Math.PI / 6) - 10 * Math.sin(Math.PI / 6);
  const cy = 20 + 6 * Math.sin(Math.PI / 6) + 10 * Math.cos(Math.PI / 6);
  let nearest = Infinity;
  for (let i = 0; i < tops.length; i += 3) {
    nearest = Math.min(nearest, Math.hypot((tops[i] as number) - cx, (tops[i + 1] as number) - cy));
  }
  expect(nearest).toBeLessThan(1e-4);

  // Plan and 3D side by side, in step: the same selection is outlined in both.
  await page.evaluate((id) => window.arcazar?.select(id), BOX);
  await expect(page.locator(`[data-plan] [data-selection="${BOX}"]`)).toBeVisible();
  await expect(three).toHaveAttribute("data-selected", BOX);
  await page.screenshot({ path: `${SCREENS}/massing-plan-and-3d-dark.png` });
});

test("V9: the 3D view turns, zooms and goes to the view cube's faces; styles switch", async ({
  page,
}) => {
  await openPlan(page);
  await apply(
    page,
    add(BOX, "Box", {
      box: { centre: [15, 20], width: 10, depth: 20, rotation: 0, floors: 4, floor_height: 3 },
    }),
  );
  const three = page.locator("[data-view3d][data-ready]");
  await expect(three).toBeVisible();
  const view = () =>
    page.evaluate(() => window.arcazar?.view3d?.camera()) as Promise<{
      azimuth: number;
      elevation: number;
      distance: number;
    }>;
  // It opens from the south-east: azimuth 135°, as its name says.
  expect((await view()).azimuth).toBeCloseTo(135, 6);

  // The view cube's faces.
  const cube = page.getByRole("group", { name: "View cube" });
  await cube.getByRole("button", { name: "Top", exact: true }).click();
  expect((await view()).elevation).toBeCloseTo(90, 6);
  await cube.getByRole("button", { name: "South", exact: true }).click();
  expect((await view()).azimuth).toBeCloseTo(180, 6);
  expect((await view()).elevation).toBeCloseTo(0, 6);
  await cube.getByRole("button", { name: "East", exact: true }).click();
  expect((await view()).azimuth).toBeCloseTo(90, 6);
  await cube.getByRole("button", { name: "South-east", exact: true }).click();
  expect((await view()).azimuth).toBeCloseTo(135, 6);

  // Dragging turns it; the wheel zooms; the keyboard does both.
  const box = await three.boundingBox();
  if (box === null) throw new Error("no 3D window");
  const before = await view();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  expect((await view()).azimuth).not.toBeCloseTo(before.azimuth, 3);
  const turned = await view();
  await page.mouse.wheel(0, -400);
  await expect.poll(async () => (await view()).distance).toBeLessThan(turned.distance);
  await three.focus();
  const k = await view();
  await page.keyboard.press("ArrowLeft");
  expect((await view()).azimuth).not.toBeCloseTo(k.azimuth, 3);

  // The camera is marked on the plan, inside the plan window.
  await expect(page.locator("[data-plan] [data-camera-marker]")).toBeVisible();
  const mark = await page.locator("[data-plan] [data-camera-marker]").boundingBox();
  const planBox = await page.locator('[data-window="plan"]').boundingBox();
  if (mark === null || planBox === null) throw new Error("no marker or plan window");
  expect(mark.x).toBeGreaterThan(planBox.x);
  expect(mark.x + mark.width).toBeLessThan(planBox.x + planBox.width);
  expect(mark.y).toBeGreaterThan(planBox.y);
  expect(mark.y + mark.height).toBeLessThan(planBox.y + planBox.height);

  // Shaded and wireframe, from the window's own control bar.
  const bar = page.getByRole("toolbar", { name: "3D view controls" });
  await bar.getByRole("button", { name: "Visual style: Shaded" }).click();
  await expect(three).toHaveAttribute("data-style", "wireframe");
  await page.screenshot({ path: `${SCREENS}/massing-3d-wireframe-dark.png` });
  await bar.getByRole("button", { name: "Visual style: Wireframe" }).click();
  await expect(three).toHaveAttribute("data-style", "shaded");
});
