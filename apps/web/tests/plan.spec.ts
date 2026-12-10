/**
 * B0.5 T17 (R9): the plan window: pan, zoom, snap, select, measure, and zoom-to-fit clear of
 * the docked panels. Each control is shown to have its effect.
 */
import { expect, test } from "@playwright/test";
import { apply, clickAt, openPlan, pixelsPerMetre, screenOf, selected, useTool } from "./canvas.js";
import { typePin } from "./site.js";
import { SCREENS } from "./workspace.js";

const BOX = "0193b5000000700080000000000007a1";
const addBox = {
  name: "sketch.add",
  version: 1,
  args: {
    id: BOX,
    parent: "site",
    label: "Box",
    shape: { box: { centre: [15, 20], width: 10, depth: 20, rotation: 0 } },
  },
};

test("T17: the plot opens fitted clear of the docked panels", async ({ page }) => {
  await openPlan(page);
  const plan = await page.locator('[data-window="plan"]').boundingBox();
  const left = await page.locator('[data-panel="left"]').boundingBox();
  if (plan === null || left === null) throw new Error("no plan window or browser panel");
  // F2's corners are all inside the plan window and right of the left panels.
  for (const corner of [
    [0, 0],
    [30, 0],
    [30, 40],
    [0, 40],
  ] as [number, number][]) {
    const p = await screenOf(page, corner);
    expect(p.x).toBeGreaterThan(left.x + left.width);
    expect(p.x).toBeLessThan(plan.x + plan.width);
    expect(p.y).toBeGreaterThan(plan.y);
    expect(p.y).toBeLessThan(plan.y + plan.height);
  }
  await page.screenshot({ path: `${SCREENS}/plan-fitted-dark.png` });
});

test("T17: pan, zoom and fit", async ({ page }) => {
  await openPlan(page);
  const ppm = await pixelsPerMetre(page);
  const origin = await screenOf(page, [0, 0]);

  // The wheel zooms in about the pointer: the point under it stays put.
  const under = await screenOf(page, [15, 20]);
  await page.mouse.move(under.x, under.y);
  await page.mouse.wheel(0, -300);
  await expect.poll(() => pixelsPerMetre(page)).toBeGreaterThan(ppm);
  const still = await screenOf(page, [15, 20]);
  expect(Math.abs(still.x - under.x)).toBeLessThan(1);
  expect(Math.abs(still.y - under.y)).toBeLessThan(1);

  // Dragging empty ground with the Select tool pans: the drawing follows the pointer. The
  // drag starts near the window's lower right corner, clear of the panels.
  const win = await page.locator('[data-window="plan"]').boundingBox();
  if (win === null) throw new Error("no plan window");
  const start = { x: win.x + win.width * 0.8, y: win.y + win.height * 0.7 };
  const before = await screenOf(page, [0, 0]);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 60, start.y + 40, { steps: 6 });
  await page.mouse.up();
  const after = await screenOf(page, [0, 0]);
  expect(after.x - before.x).toBeCloseTo(60, 0);
  expect(after.y - before.y).toBeCloseTo(40, 0);

  // The keyboard pans and zooms too.
  await page.locator("[data-plan]").focus();
  const k = await screenOf(page, [0, 0]);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await screenOf(page, [0, 0])).x).not.toBeCloseTo(k.x, 0);
  const z = await pixelsPerMetre(page);
  await page.keyboard.press("-");
  await expect.poll(() => pixelsPerMetre(page)).toBeLessThan(z);

  // Fit, from the window's control bar, puts it back as it opened.
  await page
    .getByRole("toolbar", { name: "Plan view controls" })
    .getByRole("button", { name: "Fit" })
    .click();
  await expect.poll(() => pixelsPerMetre(page)).toBeCloseTo(ppm, 6);
  const back = await screenOf(page, [0, 0]);
  expect(back.x).toBeCloseTo(origin.x, 3);
  expect(back.y).toBeCloseTo(origin.y, 3);
});

test("T17: select by click, clear by Escape; snap on and off", async ({ page }) => {
  await openPlan(page);
  await apply(page, addBox);
  await clickAt(page, [15, 20]);
  expect(await selected(page)).toBe(BOX);
  await expect(page.locator(`[data-plan] [data-selection="${BOX}"]`)).toBeVisible();
  await expect(page.locator("[data-status-message]")).toContainText("Box");
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBeNull();
  await expect(page.locator("[data-plan] [data-selection]")).toHaveCount(0);

  // Snap off: a box placed between grid points stays where it was clicked.
  const snap = page
    .getByRole("toolbar", { name: "Plan view controls" })
    .getByRole("button", { name: "Snap" });
  await expect(snap).toHaveAttribute("aria-pressed", "true");
  await snap.click();
  await expect(snap).toHaveAttribute("aria-pressed", "false");
  await useTool(page, "Box");
  await clickAt(page, [7.3, 8.6]);
  const id = await selected(page);
  const answer = (await page.evaluate(
    async (x) => window.arcazar?.query("object", { id: x }),
    id,
  )) as { parameters: { shape: { box: { centre: [number, number] } } } };
  const [x, y] = answer.parameters.shape.box.centre;
  // Within one pixel's ground distance of the click: no rounding to the grid.
  const ppm = await pixelsPerMetre(page);
  expect(Math.abs(x - 7.3)).toBeLessThan(1 / ppm);
  expect(Math.abs(y - 8.6)).toBeLessThan(1 / ppm);
  expect(x).not.toBe(7);
});

test("T17: measure two points; the length is the core's", async ({ page }) => {
  await openPlan(page);
  await useTool(page, "Measure");
  // Corner to corner of F2: √(30² + 40²) = 50 m.
  await clickAt(page, [0, 0]);
  await clickAt(page, [30, 40]);
  await expect(page.locator("[data-plan] [data-measure]")).toHaveText("50.000 m");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-plan] [data-measure]")).toHaveCount(0);
});

test("T17: with a site pin, the map stays under the plan as it moves", async ({ page }) => {
  await openPlan(page);
  await typePin(page, "26.8467", "80.9462");
  await page.keyboard.press("Escape");
  await useTool(page, "Select");
  const pin = page.locator("[data-pin]");
  const at = async () => {
    const b = await pin.boundingBox();
    if (b === null) throw new Error("no pin");
    // The pin's point is the bottom centre of its box.
    return { x: b.x + b.width / 2, y: b.y + b.height };
  };
  // The pin is the grid's origin: it sits on the plan's (0, 0).
  const check = async () => {
    const p = await at();
    const o = await screenOf(page, [0, 0]);
    expect(Math.abs(p.x - o.x)).toBeLessThan(2);
    expect(Math.abs(p.y - o.y)).toBeLessThan(2);
  };
  await expect
    .poll(async () => {
      const p = await at();
      const o = await screenOf(page, [0, 0]);
      return Math.hypot(p.x - o.x, p.y - o.y);
    })
    .toBeLessThan(2);
  const s = await screenOf(page, [28, 38]);
  await page.mouse.move(s.x, s.y);
  await page.mouse.down();
  await page.mouse.move(s.x - 80, s.y + 30, { steps: 6 });
  await page.mouse.up();
  await check();
  await page.mouse.wheel(0, -300);
  await expect
    .poll(async () => {
      const p = await at();
      const o = await screenOf(page, [0, 0]);
      return Math.hypot(p.x - o.x, p.y - o.y);
    })
    .toBeLessThan(2);
});

test("T24: the plan bar shows the drawing scale of the plan camera, and follows the zoom", async ({
  page,
}) => {
  await openPlan(page);
  const reading = page.locator("[data-plan-scale]");
  // The scale is 1 : 96 / (0.0254 × ppm): one metre drawn as ppm CSS pixels of 0.0254 / 96 m.
  const expected = async () =>
    `1:${Math.round(96 / (0.0254 * (await pixelsPerMetre(page)))).toLocaleString("en-GB")}`;
  await expect.poll(async () => (await reading.textContent()) === (await expected())).toBe(true);
  const before = await reading.textContent();
  const box = await page.locator("[data-plan]").boundingBox();
  if (box === null) throw new Error("the plan is not on screen");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -300);
  await expect(reading).not.toHaveText(before ?? "");
  await expect.poll(async () => (await reading.textContent()) === (await expected())).toBe(true);
});
