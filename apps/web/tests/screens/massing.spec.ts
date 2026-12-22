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
import { expect, test, type Page } from "@playwright/test";
import { control, RIBBON_TABS } from "../../src/shell/commands.js";
import type { RawCommand } from "../../src/state/generated/core-api.js";
import {
  apply,
  ask,
  clickAt,
  openPlan,
  property,
  selected,
  showProperties,
  useTool,
} from "../canvas.js";
import { inStep } from "../session.js";
import { bothWindows, SCREENS } from "../workspace.js";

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
  await bothWindows(page);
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
  await bothWindows(page);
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

  // The view cube's faces (named as B0.18 and D-125 item 2 name them: Front from the south,
  // Right from the east).
  const cube = page.getByRole("group", { name: "View cube" });
  await cube.getByRole("button", { name: "Top, from above", exact: true }).click();
  expect((await view()).elevation).toBeCloseTo(90, 6);
  await cube.getByRole("button", { name: "Front, from the south", exact: true }).click();
  expect((await view()).azimuth).toBeCloseTo(180, 6);
  expect((await view()).elevation).toBeCloseTo(0, 6);
  await cube.getByRole("button", { name: "Right, from the east", exact: true }).click();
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

// ---------------------------------------------------------------------------------------------
// B0.18 checks V21, V33, V34 and V40 (R30, R41, R42, R43, R49). Each sets up its block only
// through the screen: Concept > Box, a click on the plan, Floors 3 in Properties, Concept >
// Promote to > Block, then View > Windows > One window and View > Views > 3D view. The test
// reads the screen and the named reads `view3d.objects` and `view3d.camera`, nothing else.
// ---------------------------------------------------------------------------------------------

/** What `view3d.camera` reads: bearing and height angle in degrees, distance and target in
 * metres, and the camera's vertical field of view in degrees. */
interface Camera3D {
  azimuth: number;
  elevation: number;
  distance: number;
  target: [number, number, number];
  fov: number;
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const readCamera = (page: Page) =>
  page.evaluate(() => window.arcazar?.view3d?.camera()) as Promise<Camera3D>;

/** Clicks a ribbon control by its id, opening its tab and, if needed, its group's pop-up. */
async function ribbon(page: Page, id: string): Promise<void> {
  const c = control(id);
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: c.tab, exact: true }).click();
  if (c.shown) {
    await page.locator(`[data-bar="tools"] [data-control="${c.id}"]`).click();
    return;
  }
  const group = RIBBON_TABS.find((t) => t.name === c.tab)?.groups.find((g) => g.name === c.group);
  await page.getByRole("button", { name: `All ${group?.label ?? ""} tools` }).click();
  await page.getByRole("dialog").locator(`[data-control="${c.id}"]`).click();
}

/** A new project at `size`, a block of 3 floors made on screen at (15, 20), and the 3D view
 * alone in one window. */
async function blockOnScreen(page: Page, size: { width: number; height: number }) {
  await openPlan(page, false);
  await page.setViewportSize(size);
  await useTool(page, "Box");
  await clickAt(page, [15, 20]);
  const box = await selected(page);
  // B0.18 (D-121 item 4): the Properties panel is the left dock's third tab.
  await showProperties(page);
  const floors = property(page, "Floors");
  await floors.fill("3");
  await floors.press("Enter");
  await expect(property(page, "Floors")).toHaveValue("3");
  await ribbon(page, "concept.promote-to.block");
  await ribbon(page, "view.windows.one");
  await ribbon(page, "view.views.3d-view");
  const three = page.locator("[data-view3d][data-ready]");
  await expect(three).toBeVisible();
  await expect
    .poll(async () =>
      page.evaluate((id) => window.arcazar?.view3d?.objects().find((o) => o.id === id)?.kind, box),
    )
    .toBe("block");
  await inStep(page);
  return { box, three };
}

/** The view cube's rectangle: the union of the boxes of the cube and all its descendants. */
async function cubeRect(page: Page): Promise<Rect> {
  return page.evaluate(() => {
    const cube = document.querySelector('[role="group"][aria-label="View cube"]');
    if (cube === null) throw new Error("no view cube");
    const r = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    for (const el of [cube, ...cube.querySelectorAll("*")]) {
      const b = el.getBoundingClientRect();
      if (b.width === 0 && b.height === 0) continue;
      r.left = Math.min(r.left, b.left);
      r.top = Math.min(r.top, b.top);
      r.right = Math.max(r.right, b.right);
      r.bottom = Math.max(r.bottom, b.bottom);
    }
    return r;
  });
}

type V3 = [number, number, number];
const sub = (p: V3, q: V3): V3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const dot = (p: V3, q: V3) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const cross = (p: V3, q: V3): V3 => [
  p[1] * q[2] - p[2] * q[1],
  p[2] * q[0] - p[0] * q[2],
  p[0] * q[1] - p[1] * q[0],
];
const unit = (p: V3): V3 => {
  const n = Math.hypot(...p);
  return [p[0] / n, p[1] / n, p[2] / n];
};

/** Every corner of an object's triangles and every end of its lines. */
function vertices(o: SceneObject): V3[] {
  const all = [...o.triangles, ...o.lines];
  const out: V3[] = [];
  for (let i = 0; i + 2 < all.length; i += 3) {
    out.push([all[i] as number, all[i + 1] as number, all[i + 2] as number]);
  }
  return out;
}

/** Where the camera stands: bearing a clockwise from north, height angle e, x east, y north. */
function eyeOf(c: Camera3D): V3 {
  const a = (c.azimuth * Math.PI) / 180;
  const e = (c.elevation * Math.PI) / 180;
  return [
    c.target[0] + c.distance * Math.cos(e) * Math.sin(a),
    c.target[1] + c.distance * Math.cos(e) * Math.cos(a),
    c.target[2] + c.distance * Math.sin(e),
  ];
}

/**
 * The model's drawn area: every vertex of every drawn object projected through a pinhole camera
 * at the eye, looking at the target, z up, with the vertical field of view read from the camera;
 * the screen rectangle enclosing them, in page pixels. Written here from the camera's reading,
 * independently of the drawing code.
 */
async function modelRect(page: Page, view: Rect): Promise<Rect> {
  const c = await readCamera(page);
  const objects = (await page.evaluate(() => window.arcazar?.view3d?.objects())) as SceneObject[];
  const eye = eyeOf(c);
  const forward = unit(sub(c.target, eye));
  const right = unit(cross(forward, [0, 0, 1]));
  const up = cross(right, forward);
  const width = view.right - view.left;
  const height = view.bottom - view.top;
  // Pixels per unit of tan(angle): half the height over tan(half the field of view).
  const focal = height / 2 / Math.tan((c.fov * Math.PI) / 360);
  const r = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const o of objects) {
    for (const p of vertices(o)) {
      const v = sub(p, eye);
      const z = dot(v, forward);
      const x = view.left + width / 2 + (dot(v, right) / z) * focal;
      const y = view.top + height / 2 - (dot(v, up) / z) * focal;
      r.left = Math.min(r.left, x);
      r.top = Math.min(r.top, y);
      r.right = Math.max(r.right, x);
      r.bottom = Math.max(r.bottom, y);
    }
  }
  return r;
}

const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** The six faces: the name each gives (D-125 item 2) and its outward direction (x east, y
 * north, z up). */
const FACES_6 = [
  { name: "Top, from above", out: [0, 0, 1] },
  { name: "Bottom, from below", out: [0, 0, -1] },
  { name: "Front, from the south", out: [0, -1, 0] },
  { name: "Back, from the north", out: [0, 1, 0] },
  { name: "Left, from the west", out: [-1, 0, 0] },
  { name: "Right, from the east", out: [1, 0, 0] },
] as const;

const EVIDENCE = `${SCREENS}/b0-18-t17`;

test("V33: the view cube fits 72 by 72 px inside the 3D window and the model keeps clear of it", async ({
  page,
}) => {
  test.setTimeout(120_000);
  for (const size of [
    { width: 1366, height: 768 },
    { width: 1920, height: 1080 },
  ]) {
    const { three } = await blockOnScreen(page, size);
    const tag = `${String(size.width)}x${String(size.height)}`;
    const view = await three.evaluate((el) => {
      const b = el.getBoundingClientRect();
      return { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    });
    const cube = await cubeRect(page);
    const w = cube.right - cube.left;
    const h = cube.bottom - cube.top;
    console.log(`V33 ${tag}: cube ${w.toFixed(1)} × ${h.toFixed(1)} px`);
    expect(w, `cube width at ${tag}`).toBeLessThanOrEqual(72);
    expect(h, `cube height at ${tag}`).toBeLessThanOrEqual(72);
    expect(cube.left).toBeGreaterThanOrEqual(view.left);
    expect(cube.top).toBeGreaterThanOrEqual(view.top);
    expect(cube.right).toBeLessThanOrEqual(view.right);
    expect(cube.bottom).toBeLessThanOrEqual(view.bottom);
    // Nothing covers it: at its centre and each corner 2 px in, the cube or a part of it is on top.
    const hits = await page.evaluate((r) => {
      const cubeEl = document.querySelector('[role="group"][aria-label="View cube"]');
      const points = [
        [(r.left + r.right) / 2, (r.top + r.bottom) / 2],
        [r.left + 2, r.top + 2],
        [r.right - 2, r.top + 2],
        [r.left + 2, r.bottom - 2],
        [r.right - 2, r.bottom - 2],
      ];
      return points.map(([x, y]) => {
        const at = document.elementFromPoint(x as number, y as number);
        return at !== null && cubeEl !== null && cubeEl.contains(at);
      });
    }, cube);
    expect(hits, `the cube is on top at its centre and corners at ${tag}`).toEqual([
      true,
      true,
      true,
      true,
      true,
    ]);

    const atDefault = await modelRect(page, view);
    console.log(
      `V33 ${tag} default view: model ${JSON.stringify(atDefault)}, cube ${JSON.stringify(cube)}, overlap ${String(overlap(atDefault, cube))} px²`,
    );
    expect(overlap(atDefault, cube), `overlap at the default view, ${tag}`).toBe(0);
    await page.screenshot({ path: `${EVIDENCE}-cube-${tag}-default.png` });

    await page
      .getByRole("toolbar", { name: "3D view controls" })
      .getByRole("button", { name: "Fit" })
      .click();
    await expect.poll(async () => (await readCamera(page)).target[2]).toBeGreaterThan(0);
    const cubeAfter = await cubeRect(page);
    const fitted = await modelRect(page, view);
    console.log(
      `V33 ${tag} after Fit: model ${JSON.stringify(fitted)}, cube ${JSON.stringify(cubeAfter)}, overlap ${String(overlap(fitted, cubeAfter))} px²`,
    );
    expect(overlap(fitted, cubeAfter), `overlap after Zoom to fit, ${tag}`).toBe(0);
    await page.screenshot({ path: `${EVIDENCE}-cube-${tag}-fit.png` });
    await page.locator('[role="group"][aria-label="View cube"]').screenshot({
      path: `${EVIDENCE}-cube-${tag}.png`,
    });
  }
});

/** WCAG relative luminance of an sRGB colour, 0 to 255 a channel. */
function luminance([r, g, b]: V3): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** A face's computed fill laid over the 3D window's ground, as the eye sees it. */
async function seenFill(page: Page, name: string): Promise<V3> {
  return page.evaluate((n) => {
    const parse = (s: string) => {
      const m = /rgba?\(([^)]+)\)/.exec(s);
      const v = (m?.[1] ?? "0, 0, 0, 0").split(",").map((x) => Number(x.trim()));
      return [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 1];
    };
    const face = document.querySelector(`[aria-label="${n}"]`);
    const ground = document.querySelector("[data-view3d]");
    if (face === null || ground === null) throw new Error(`no face ${n}`);
    const f = parse(getComputedStyle(face).backgroundColor);
    const g = parse(getComputedStyle(ground).backgroundColor);
    const a = f[3] as number;
    const mix = (i: number) => (f[i] as number) * a + (g[i] as number) * (1 - a);
    return [mix(0), mix(1), mix(2)] as [number, number, number];
  }, name);
}

/** The 2D determinant of the drawn letter's whole transform, from it up to the page. */
async function letterDeterminant(page: Page, name: string): Promise<number> {
  return page.evaluate((n) => {
    const face = document.querySelector(`[aria-label="${n}"]`);
    const letter = face?.querySelector("[data-letter]");
    if (letter === null || letter === undefined) throw new Error(`no letter on ${n}`);
    let m = new DOMMatrix();
    for (let el: Element | null = letter; el !== null; el = el.parentElement) {
      const t = getComputedStyle(el).transform;
      if (t !== "none") m = new DOMMatrix(t).multiply(m);
    }
    return m.a * m.d - m.b * m.c;
  }, name);
}

/** The faces marked current, by name. */
const marked = (page: Page) =>
  page
    .getByRole("group", { name: "View cube" })
    .locator('[aria-current="true"]')
    .evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));

test("V21 and V34: six faces chosen by pointer and keyboard, the current one marked, letters read right", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const { three } = await blockOnScreen(page, { width: 1366, height: 768 });
  const cube = page.getByRole("group", { name: "View cube" });

  // By pointer: each face clicked, then exactly that face is marked, with the highlight.
  for (const f of FACES_6) {
    const face = cube.getByRole("button", { name: f.name, exact: true });
    await face.click();
    await expect.poll(() => marked(page)).toEqual([f.name]);
    // The face's tooltip gives its name and the side it looks from (D-125 item 2).
    await expect(face).toHaveAttribute("aria-description", f.name);
    const other = FACES_6.find((g) => g.name !== f.name)?.name as string;
    const on = luminance(await seenFill(page, f.name));
    const off = luminance(await seenFill(page, other));
    const ratio = (Math.max(on, off) + 0.05) / (Math.min(on, off) + 0.05);
    console.log(`V34 ${f.name}: highlight contrast ${ratio.toFixed(2)} : 1`);
    expect(ratio, `highlight contrast on ${f.name}`).toBeGreaterThanOrEqual(3);
    // V21: the letter is not mirrored.
    const det = await letterDeterminant(page, f.name);
    console.log(`V21 ${f.name}: letter determinant ${det.toFixed(4)}`);
    expect(det, `${f.name} letter reads the right way round`).toBeGreaterThan(0);
    const slug = (f.name.split(",")[0] ?? f.name).toLowerCase();
    await cube.screenshot({ path: `${EVIDENCE}-face-${slug}.png` });
  }

  // By keyboard: Tab to the cube, arrow keys to the face, Enter.
  for (const f of FACES_6) {
    await three.focus();
    await page.keyboard.press("Tab");
    await expect.poll(() => cube.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    for (let i = 0; i < 6; i++) {
      const at = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
      if (at === f.name) break;
      await page.keyboard.press("ArrowRight");
    }
    expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe(
      f.name,
    );
    await page.keyboard.press("Enter");
    await expect.poll(() => marked(page)).toEqual([f.name]);
  }

  // A pan 200 px to the left, so the target moves east of the model's centre, then a
  // right-button drag to an oblique view: the face marked is the one whose outward direction is
  // nearest the direction from the model's centre to the camera (not from the target). Here the
  // two differ: about 80 m from a bearing of 140°, 20° up, the camera is (48.3, −57.6) m from the
  // target across the ground, and about (67, −58) m from the model's centre, nearer east.
  await cube.getByRole("button", { name: "Front, from the south", exact: true }).click();
  const box = await three.boundingBox();
  if (box === null) throw new Error("no 3D window");
  const from = { x: box.x + box.width * 0.4, y: box.y + box.height * 0.6 };
  await page.getByRole("button", { name: "Pan", exact: true }).click();
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 200, from.y, { steps: 10 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Orbit", exact: true }).click();
  await page.mouse.move(from.x, from.y);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(from.x + 100, from.y + 50, { steps: 8 });
  await page.mouse.up({ button: "right" });
  await expect.poll(async () => (await readCamera(page)).elevation).toBeGreaterThan(1);
  const c = await readCamera(page);
  expect(c.elevation).not.toBeCloseTo(0, 1);
  const objects = (await page.evaluate(() => window.arcazar?.view3d?.objects())) as SceneObject[];
  const all = objects.flatMap(vertices);
  const mid = (k: 0 | 1 | 2) =>
    (Math.min(...all.map((p) => p[k])) + Math.max(...all.map((p) => p[k]))) / 2;
  // The model's centre: the middle of the box enclosing every drawn vertex.
  const d = unit(sub(eyeOf(c), [mid(0), mid(1), mid(2)]));
  const angle = (out: readonly number[]) =>
    Math.acos(dot([out[0] ?? 0, out[1] ?? 0, out[2] ?? 0], d));
  const nearest = [...FACES_6].sort((a, b) => angle(a.out) - angle(b.out))[0]?.name ?? "";
  console.log(`V34 after the drag: camera ${JSON.stringify(c)}, nearest face ${nearest}`);
  await expect.poll(() => marked(page)).toEqual([nearest]);
  await cube.screenshot({ path: `${EVIDENCE}-oblique.png` });
});

test("V40: Pan moves the view sideways; Orbit turns it about the target", async ({ page }) => {
  const { three } = await blockOnScreen(page, { width: 1366, height: 768 });
  const box = await three.boundingBox();
  if (box === null) throw new Error("no 3D window");
  const from = { x: box.x + box.width * 0.4, y: box.y + box.height * 0.6 };
  const dragRight = async () => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 200, from.y, { steps: 10 });
    await page.mouse.up();
  };
  const moved = (a: Camera3D, b: Camera3D) =>
    Math.hypot(a.target[0] - b.target[0], a.target[1] - b.target[1], a.target[2] - b.target[2]);

  const start = await readCamera(page);
  await page.getByRole("button", { name: "Pan", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pan", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await dragRight();
  await expect.poll(async () => moved(await readCamera(page), start)).toBeGreaterThan(0.1);
  const panned = await readCamera(page);
  console.log(`V40 pan: ${JSON.stringify(start)} -> ${JSON.stringify(panned)}`);
  expect(Math.abs(panned.azimuth - start.azimuth)).toBeLessThan(0.01);
  expect(Math.abs(panned.elevation - start.elevation)).toBeLessThan(0.01);
  expect(moved(panned, start)).toBeGreaterThan(0.1);

  await page.getByRole("button", { name: "Orbit", exact: true }).click();
  await dragRight();
  await expect
    .poll(async () => Math.abs((await readCamera(page)).azimuth - panned.azimuth))
    .toBeGreaterThan(0.01);
  const orbited = await readCamera(page);
  console.log(`V40 orbit: ${JSON.stringify(panned)} -> ${JSON.stringify(orbited)}`);
  expect(Math.abs(orbited.azimuth - panned.azimuth)).toBeGreaterThan(0.01);
  expect(moved(orbited, panned)).toBeLessThan(0.001);

  // By keyboard: Tab from the 3D window to Pan, Enter, then an arrow key.
  await three.focus();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    const at = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
    if (at === "Pan") break;
  }
  expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("Pan");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Pan", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const before = await readCamera(page);
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => moved(await readCamera(page), before)).toBeGreaterThan(0.1);
  const after = await readCamera(page);
  console.log(`V40 keyboard pan: ${JSON.stringify(before)} -> ${JSON.stringify(after)}`);
  expect(Math.abs(after.azimuth - before.azimuth)).toBeLessThan(0.01);
  expect(moved(after, before)).toBeGreaterThan(0.1);
  await page.screenshot({ path: `${EVIDENCE}-pan-orbit.png` });
});
