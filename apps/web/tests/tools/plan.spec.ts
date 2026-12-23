/**
 * B0.5 T17 (R9): the plan window: pan, zoom, snap, select, measure, and zoom-to-fit clear of
 * the docked panels. Each control is shown to have its effect.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Entry } from "../../src/state/generated/core-api.js";
import {
  ask,
  blockOnScreen,
  clickAt,
  drawn,
  openPlan,
  openPrepared,
  pixelsPerMetre,
  property,
  screenOf,
  selected,
  showProperties,
  useTool,
} from "../canvas.js";
import { inStep, newPerson, signInByScreen } from "../session.js";
import { typePin } from "../site.js";
import { bothWindows, SCREENS } from "../workspace.js";

/** Types a value into a field of the tool options and confirms it. */
async function option(page: Page, name: string, value: string) {
  const field = page.locator("[data-tool-options]").getByLabel(name, { exact: true });
  await field.fill(value);
  await field.press("Enter");
}

test("T17: the plot opens fitted clear of the docked panels", async ({ page }) => {
  await openPrepared(page, "plot");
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
  await openPrepared(page, "plot");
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
  await openPrepared(page, "plot");
  // A box 10 by 20 centred at (15, 20), placed on screen with Concept > Box, its size typed in
  // the tool options. Its identity is read from the selection; the selection is then cleared
  // with Escape, so that the click below is what selects it.
  await useTool(page, "Box");
  await option(page, "Width", "10");
  await option(page, "Depth", "20");
  await clickAt(page, [15, 20]);
  const box = await selected(page);
  await useTool(page, "Select");
  await page.locator("[data-plan]").focus();
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => window.arcazar?.selection() === null);
  await clickAt(page, [15, 20]);
  expect(await selected(page)).toBe(box);
  await expect(page.locator(`[data-plan] [data-selection="${box}"]`)).toBeVisible();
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
  // Depth back to 10 m, so that this is the 10 by 10 box the test placed before.
  await option(page, "Depth", "10");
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
  await openPrepared(page, "plot");
  await useTool(page, "Measure");
  // Corner to corner of F2: √(30² + 40²) = 50 m.
  await clickAt(page, [0, 0]);
  await clickAt(page, [30, 40]);
  await expect(page.locator("[data-plan] [data-measure]")).toHaveText("50.000 m");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-plan] [data-measure]")).toHaveCount(0);
});

test("T17: with a site pin, the map stays under the plan as it moves", async ({ page }) => {
  await openPrepared(page, "plot");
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
  await openPrepared(page, "plot");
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

/*
 * B0.18 R50 (fault F1 and note N1 of B0.13's try-out): every tool's options bar stands clear of
 * the docked panels, and a project with objects and no plot opens framed on them, clear of the
 * panels. Set up on screen only: a new person signed in on the sign-in screen, a project made on
 * the projects page; the page link is used for named reads only.
 */

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The area two rectangles share, px². */
function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

async function newProjectOnScreen(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await signInByScreen(page, newPerson("frame"));
  await page.getByLabel("New project name").fill("Frame");
  await page.getByRole("button", { name: "Create project" }).click();
  const ready = page.locator("[data-shell-ready]");
  const link = page.getByRole("link", { name: /Frame/ });
  await expect(ready.or(link).first()).toBeVisible();
  if (!(await ready.isVisible())) await link.click();
  await page.locator("[data-plan][data-ready]").waitFor();
}

/** Uses a ribbon control: from the tool bar, or from its group's pop-up when not shown there. */
async function useControl(page: Page, tab: string, group: string, id: string): Promise<void> {
  await page.getByRole("tab", { name: tab, exact: true }).click();
  const button = page.locator(`[data-bar="tools"] [data-control="${id}"]`);
  if ((await button.count()) > 0) {
    await button.first().click();
    return;
  }
  await page.getByRole("button", { name: `All ${group} tools` }).click();
  await page.getByRole("dialog").locator(`[data-control="${id}"]`).click();
}

/** The points of an element, its centre and its corners moved 2 px inwards, where
 * `elementFromPoint` finds something other than the element or one of its parts. */
async function coveredPoints(target: Locator): Promise<string[]> {
  return target.evaluate((el) => {
    const b = el.getBoundingClientRect();
    const points: [string, number, number][] = [
      ["centre", b.left + b.width / 2, b.top + b.height / 2],
      ["top left", b.left + 2, b.top + 2],
      ["top right", b.right - 2, b.top + 2],
      ["bottom left", b.left + 2, b.bottom - 2],
      ["bottom right", b.right - 2, b.bottom - 2],
    ];
    return points
      .filter(([, x, y]) => {
        const hit = document.elementFromPoint(x, y);
        return hit === null || !el.contains(hit);
      })
      .map(([name]) => name);
  });
}

/** A point of the plan window clear of the left dock, `across` of the way to its right edge. */
async function freePoint(page: Page, across: number): Promise<{ x: number; y: number }> {
  const plan = await page.locator('[data-window="plan"]').boundingBox();
  const left = await page.locator('section[data-panel="left"]').boundingBox();
  if (plan === null) throw new Error("the plan window is not on screen");
  const from = left === null ? plan.x : left.x + left.width;
  return { x: from + (plan.x + plan.width - from) * across, y: plan.y + plan.height / 2 };
}

async function selectedId(page: Page, other?: string): Promise<string> {
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection() ?? null)).not.toBeNull();
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).not.toBe(other);
  return (await page.evaluate(() => window.arcazar?.selection())) as string;
}

/** Tools with an options bar in a new project: their tab, group and control. Rooms and areas
 * shows its message there until a block has a level. */
const OPTION_TOOLS: [string, string, string][] = [
  ["Concept", "Sketch", "concept.sketch.box"],
  ["Concept", "Sketch", "concept.sketch.bubble"],
  ["Architecture", "Datum", "architecture.datum.grid"],
  ["Architecture", "Build", "architecture.build.rooms-and-areas"],
];

for (const [width, height] of [
  [1366, 768],
  [1440, 900],
] as const) {
  test(`R50: the options bars, and the frame after a reload, are clear of panels at ${String(width)} by ${String(height)}`, async ({
    page,
  }) => {
    await newProjectOnScreen(page, width, height);

    for (const [tab, group, id] of OPTION_TOOLS) {
      await useControl(page, tab, group, id);
      const bar = page.locator("[data-tool-options]");
      await expect(bar).toBeVisible();
      // A field drawn as cells of the bar's grid (`display: contents`) has no box of its own:
      // its label and its input are found as parts.
      // Each of its fields, buttons and messages.
      const all = await bar.locator("label.field, .field-label, button, select, input, p").all();
      const parts: Locator[] = [];
      for (const part of all) {
        if ((await part.evaluate((e) => getComputedStyle(e).display)) !== "contents") {
          parts.push(part);
        }
      }
      expect(parts.length, id).toBeGreaterThan(0);
      for (const part of parts) {
        const name = (await part.textContent()) ?? (await part.getAttribute("aria-label"));
        expect(await coveredPoints(part), `${id}: ${String(name)}`).toEqual([]);
      }
      await page.keyboard.press("Escape");
    }

    // The plan dragged 400 px right, then two boxes placed, then the page reloaded.
    const from = await freePoint(page, 0.1);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 400, from.y, { steps: 10 });
    await page.mouse.up();
    await useControl(page, "Concept", "Sketch", "concept.sketch.box");
    const a = await freePoint(page, 0.3);
    await page.mouse.click(a.x, a.y);
    const first = await selectedId(page);
    const b = await freePoint(page, 0.8);
    await page.mouse.click(b.x, b.y);
    const second = await selectedId(page, first);
    await inStep(page);
    await page.reload();
    await page.locator("[data-plan][data-ready]").waitFor();
    // The plan's link is back once its named read `plan.camera` answers.
    await expect
      .poll(() => page.evaluate(() => window.arcazar?.plan?.camera() !== undefined))
      .toBe(true);

    const rectOf = async (id: string): Promise<Rect> => {
      const o = (await page.evaluate(
        async (i) => window.arcazar?.query("object", { id: i }),
        id,
      )) as {
        parameters: { shape: { box: { centre: [number, number]; width: number; depth: number } } };
      };
      const { centre, width: w, depth: d } = o.parameters.shape.box;
      const p = await screenOf(page, [centre[0] - w / 2, centre[1] - d / 2]);
      const q = await screenOf(page, [centre[0] + w / 2, centre[1] + d / 2]);
      return {
        x: Math.min(p.x, q.x),
        y: Math.min(p.y, q.y),
        width: Math.abs(q.x - p.x),
        height: Math.abs(q.y - p.y),
      };
    };
    const problems = async (): Promise<string[]> => {
      const win = await page.locator('[data-window="plan"]').boundingBox();
      if (win === null) return ["the plan window is not on screen"];
      const panels = await page.locator("section[data-panel]").evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect();
          return {
            id: e.getAttribute("data-panel") ?? "",
            x: r.x,
            y: r.y,
            width: r.width,
            height: r.height,
          };
        }),
      );
      const out: string[] = [];
      for (const id of [first, second]) {
        const r = await rectOf(id);
        const inside =
          r.x >= win.x - 0.5 &&
          r.y >= win.y - 0.5 &&
          r.x + r.width <= win.x + win.width + 0.5 &&
          r.y + r.height <= win.y + win.height + 0.5;
        if (!inside) out.push(`${id} not inside the main window`);
        for (const p of panels) if (overlap(r, p) > 0) out.push(`${id} under ${p.id}`);
      }
      return out;
    };
    await expect.poll(problems).toEqual([]);
    await page.screenshot({
      path: `${SCREENS}/b0-18-frame-${String(width)}x${String(height)}.png`,
    });
  });
}

test("R50: the options bar moves clear of a dock opened while its tool is armed", async ({
  page,
}) => {
  await newProjectOnScreen(page, 1366, 768);
  // The left dock closed, and Figures below it, Box armed: nothing covers the plan's left side,
  // and the bar may use the whole plan window.
  await page.getByRole("button", { name: "Project browser panel" }).click();
  await expect(page.locator('section[data-panel="left"]')).toHaveCount(0);
  const figures = page.getByRole("button", { name: "Figures panel" });
  if ((await figures.getAttribute("aria-pressed")) === "true") await figures.click();
  await expect(page.locator('section[data-panel="figures"]')).toHaveCount(0);
  await useControl(page, "Concept", "Sketch", "concept.sketch.box");
  const width = page.locator("[data-tool-options]").getByLabel("Width", { exact: true });
  await expect(width).toBeVisible();
  // The dock opened again from its button, by the keyboard so that nothing else moves, the
  // tool still armed: Width is clear of it.
  await page.getByRole("button", { name: "Project browser panel" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('section[data-panel="left"]')).toBeVisible();
  await expect(page.locator("[data-tool-options]")).toBeVisible();
  const parts = await page
    .locator("[data-tool-options]")
    .locator("label.field, button, select, input")
    .all();
  expect(parts.length).toBeGreaterThan(0);
  await expect
    .poll(async () => {
      const out: string[] = [];
      for (const part of parts) out.push(...(await coveredPoints(part)));
      return out;
    })
    .toEqual([]);
});

/**
 * B0.18 T22 (R38): a refusal the plan says stays no longer than the next change that succeeds.
 * Set up on screen only: Concept > Box clicked at (15, 20) (the box tool's 10 by 10 m, x 10 to
 * 20, y 15 to 25), Floors 2 in Properties, Concept > Promote to > Block; then Architecture >
 * Datum > Grid. Refused twice by the plan: a click at (40, 40), outside every block, and bays
 * written "4,200", with a comma in a width; each time a click at (12, 17), inside the block, then
 * places the grid, and the refusal's words are gone from the status bar.
 */
test("T22: a refusal on the plan is gone once a later change succeeds", async ({ page }) => {
  await openPlan(page, false);
  await blockOnScreen(page, [15, 20], 2);
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Architecture", exact: true }).click();
  const tool = page.locator('[data-bar="tools"] [data-control="architecture.datum.grid"]');
  if ((await tool.count()) === 0) {
    await page.getByRole("button", { name: "All Datum tools" }).click();
    await page.getByRole("dialog").locator('[data-control="architecture.datum.grid"]').click();
  } else {
    await tool.click();
  }
  const options = page.locator("[data-plan] .plan-options");
  const status = page.locator("[data-status-message]");
  const commands = async () =>
    (await ask<Entry[]>(page, "history", { from: 1, limit: 1000 }))
      .filter((e) => e.kind === "command")
      .map((e) => e.command?.name ?? "");

  // Refused: a click outside every block. Then a click inside it places the grid.
  await options.getByLabel("Bays across").fill("4, 4");
  await options.getByLabel("Bays along").fill("5");
  await clickAt(page, [40, 40]);
  await expect(status).toHaveText("Grid: click inside an element.");
  let before = await commands();
  await clickAt(page, [12, 17]);
  await expect.poll(commands).toEqual([...before, "grid.set"]);
  await drawn(page);
  await expect(status).not.toHaveText("Grid: click inside an element.");

  // Refused: a width with a comma in it. Then the bays written plainly, and the grid placed.
  await options.getByLabel("Bays across").fill("4,200");
  await clickAt(page, [12, 17]);
  await expect(status).toContainText("A width has a comma in it");
  await options.getByLabel("Bays across").fill("4, 4");
  before = await commands();
  await clickAt(page, [12, 17]);
  await expect.poll(commands).toEqual([...before, "grid.set"]);
  await drawn(page);
  await expect(status).not.toContainText("A width has a comma in it");
  await page.screenshot({ path: `${SCREENS}/b0-18-t22-plan-messages.png` });
  await inStep(page);
});

// B0.18 T22, fault F1 of Claude's try-out: after the window layout changes, the plan's dashed plot
// outline is drawn where the map draws the plot, not where it stood in the old window.
test("F1: after One window and Two windows again, the plan's plot lies on the map's", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await bothWindows(page);
  await typePin(page, "26.8467", "80.9462");
  await page.keyboard.press("Escape");
  const pin = page.locator("[data-pin]");
  // The pin, drawn by the map, is the grid's origin; the plan draws F2 from that origin. The gap
  // between the pin's point (the bottom centre of its box) and the plan's (0, 0), in px.
  const gap = async () => {
    const b = await pin.boundingBox();
    if (b === null) throw new Error("no pin");
    const o = await screenOf(page, [0, 0]);
    return Math.hypot(b.x + b.width / 2 - o.x, b.y + b.height - o.y);
  };
  const bar = page.locator('[data-bar="status"]');
  await expect.poll(gap).toBeLessThan(2);
  const plan = page.locator('[data-window="plan"]');
  const twoWide = (await plan.boundingBox())?.width ?? 0;

  await bar.getByRole("button", { name: "One window" }).click();
  await expect(page.locator("[data-window]")).toHaveCount(1);
  // The plan window is wider now; the plan has been told its new size.
  await expect.poll(async () => (await plan.boundingBox())?.width ?? 0).toBeGreaterThan(twoWide);
  await expect.poll(gap, { timeout: 3000 }).toBeLessThan(2);
  await page.screenshot({ path: `${SCREENS}/T22-F1-one-window.png` });

  await bar.getByRole("button", { name: "Two windows side by side" }).click();
  await expect(page.locator("[data-window]")).toHaveCount(2);
  await expect.poll(gap, { timeout: 3000 }).toBeLessThan(2);
});

/**
 * B0.18 T22, fault F6 of Claude's try-out: in One window, a plan opened from its tab after the 3D
 * view opens at the project, as in Two windows, not at the map's whole country. Set up on screen:
 * F2 typed (x 0 to 30 m, y 0 to 40 m), the pin typed; the 3D tab chosen in Two windows; One
 * window (it shows the 3D); then the "Plan: Ground" tab. Expected: the plot's four corners lie
 * inside the plan window, and the plot is drawn large enough to read: its 40 m side at least a
 * quarter of the window's height. Before the repair the plan opened at about 1:16,500,000, where
 * 40 m is a small fraction of a pixel.
 */
test("F6: in One window, the plan opened after the 3D view shows the plot", async ({ page }) => {
  await openPrepared(page, "plot");
  await typePin(page, "26.8467", "80.9462");
  await page.keyboard.press("Escape");
  const bar = page.locator('[data-bar="status"]');
  await bar.getByRole("tab", { name: "3D: South-east" }).click();
  await bar.getByRole("button", { name: "One window" }).click();
  await expect(page.locator("[data-window]")).toHaveCount(1);
  await expect(page.locator('[data-window="3d"] [data-view3d][data-ready]')).toBeVisible();

  await bar.getByRole("tab", { name: "Plan: Ground" }).click();
  const plan = page.locator('[data-window="plan"]');
  await expect(plan.locator("[data-plan][data-ready]")).toBeVisible();
  const inside = async () => {
    const box = await plan.boundingBox();
    if (box === null) throw new Error("the plan window is not on screen");
    const corners: [number, number][] = [
      [0, 0],
      [30, 0],
      [30, 40],
      [0, 40],
    ];
    const out: string[] = [];
    for (const c of corners) {
      const p = await screenOf(page, c);
      const ok =
        p.x >= box.x && p.x <= box.x + box.width && p.y >= box.y && p.y <= box.y + box.height;
      if (!ok) out.push(`(${String(c)}) at (${p.x.toFixed(0)}, ${p.y.toFixed(0)})`);
    }
    const tall = 40 * (await pixelsPerMetre(page));
    if (tall < box.height / 4)
      out.push(`the 40 m side is ${tall.toFixed(3)} px, under ${(box.height / 4).toFixed(0)}`);
    return out;
  };
  await expect.poll(inside, { timeout: 5000 }).toEqual([]);
  await page.screenshot({ path: `${SCREENS}/b0-18-t22-f6-one-window-plan.png` });
  await inStep(page);
});

/**
 * B0.18 T22, the owner's fault O1: "when the block is moving, the grid should move with the
 * block, locked in place". Only the screen is used; the page's link only for its named reads.
 *
 * Hand calculation (metres). A block made on screen, Width 20 and Depth 15 clicked at (15, 20):
 * x 5 to 25, y 12.5 to 27.5. Its grid from 0.2 m inside the south-west corner starts on the
 * corner: line 1 lies at x = 5 (as `tryout-c.spec.ts`); it starts at (5, s), drawn a little past the
 * block's south edge, s read before the move. A living room clicked at
 * (5.05, 12.55) and (12.95, 17.45) has corners x 5.115 to 12.885, y 12.615 to 17.385 (the same
 * file's snap to the wall faces of lines 1, 3, A and B).
 * - Dragged with Select from (19, 25) to (22, 21): the block moves by (dx, dy), about (3, −4),
 *   read from the block's centre; line 1's start and the room's corners move by the same, within
 *   1 mm. One Undo puts all three back. In the middle of the drag (pressed and moved, not yet
 *   let go) line 1 and the room are already drawn moved by the same (dx, dy) as the block's
 *   preview, within 1 mm on screen (the review's M1 of PR 133).
 * - An arrow key on the selected block moves it one plan step east: line 1 and the room move by
 *   the block's move, within 1 mm. Undo puts it back.
 * - Rotation typed 90 in Properties: a quarter turn counter-clockwise about the block's centre
 *   (15, 20), so (x, y) becomes (15 − (y − 20), 20 + (x − 15)) = (35 − y, 5 + x). Line 1's start
 *   (5, s) becomes (35 − s, 10); the room spans x 35 − 17.385 to 35 − 12.615 = 17.615 to
 *   22.385, y 5 + 5.115 to 5 + 12.885 = 10.115 to 17.885.
 */
test("O1: a block dragged or turned on screen carries its grid and its rooms", async ({ page }) => {
  test.setTimeout(120_000);
  const MM = 1e-3;
  await openPrepared(page, "plot");
  const block = await blockOnScreen(page, [15, 20], 2, { width: "20", depth: "15" });
  const options = page.locator("[data-plan] .plan-options");
  const history = () => ask<Entry[]>(page, "history", { from: 1, limit: 1000 });
  const commands = async () =>
    (await history()).filter((e) => e.kind === "command").map((e) => e.command?.name ?? "");

  // Architecture > Datum > Grid, clicked just inside the block's south-west corner.
  await useControl(page, "Architecture", "Datum", "architecture.datum.grid");
  await options.getByLabel("Bays across").fill("4, 4, 4, 4, 4");
  await options.getByLabel("Bays along").fill("5, 5, 5");
  let before = await commands();
  await clickAt(page, [5.2, 12.7]);
  await expect.poll(commands).toEqual([...before, "grid.set"]);
  const gridId = (await ask<{ id: string; kind: string }[]>(page, "children", { id: block })).find(
    (c) => c.kind === "grid",
  )?.id;
  const lineOne = async (): Promise<[number, number]> => {
    const g = await ask<{ lines: { label: string; start: [number, number] }[] }>(page, "grid", {
      id: gridId,
    });
    const line = g.lines.find((l) => l.label === "1");
    if (line === undefined) throw new Error("no grid line 1");
    return line.start;
  };

  // Architecture > Build > Rooms and areas, a living room on the block's Ground.
  await useControl(page, "Architecture", "Build", "architecture.build.rooms-and-areas");
  await options.getByLabel("Level").selectOption({ label: "Box, Ground" });
  await options.getByLabel("Shape").selectOption({ label: "Rectangle" });
  await options.getByLabel("Room type").selectOption("living_room");
  before = await commands();
  await clickAt(page, [5.05, 12.55]);
  await clickAt(page, [12.95, 17.45]);
  await expect.poll(commands).toEqual([...before, "space.place"]);
  const room = await selected(page, block);
  /** The room's outline as the core holds it: smallest and largest x and y. */
  const roomBox = async (): Promise<[number, number, number, number]> => {
    const outline = (await ask<{ outline?: [number, number][] }>(page, "space", { id: room }))
      .outline;
    const xs = (outline ?? []).map((v) => v[0]);
    const ys = (outline ?? []).map((v) => v[1]);
    return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  };
  const centre = async (): Promise<[number, number]> => {
    const o = await ask<{ parameters: { footprint?: { box?: { centre: [number, number] } } } }>(
      page,
      "object",
      { id: block },
    );
    const c = o.parameters.footprint?.box?.centre;
    if (c === undefined) throw new Error("the block is not a box");
    return c;
  };
  const near = (actual: number[], expected: number[], what: string) => {
    for (const [i, e] of expected.entries())
      expect(
        Math.abs((actual[i] ?? NaN) - e),
        `${what}: expected ${String(expected)}, got ${String(actual)}`,
      ).toBeLessThan(MM);
  };
  const [x1, s] = await lineOne();
  expect(Math.abs(x1 - 5), `line 1 at x ${String(x1)}`).toBeLessThan(MM);
  near(await roomBox(), [5.115, 12.885, 12.615, 17.385], "the room before the move");
  near(await centre(), [15, 20], "the block before the move");

  // Select, a click on the block's body clear of the room and the grid lines, and a drag.
  await useTool(page, "Select");
  await page.keyboard.press("Escape");
  await clickAt(page, [19, 25]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(block);
  before = await commands();
  // Where line 1 and the room are drawn on the plan, in the plan layer's pixels.
  const lineDrawn = page.locator('[data-grid-line="1"] line');
  const roomDrawn = page.locator(`[data-space="${room}"]`);
  const drawnLine = async () => [
    Number(await lineDrawn.getAttribute("x1")),
    Number(await lineDrawn.getAttribute("y1")),
  ];
  const drawnRoom = async () =>
    ((await roomDrawn.getAttribute("points")) ?? "")
      .split(" ")
      .map((p) => p.split(",").map(Number));
  const restLine = await drawnLine();
  const restRoom = await drawnRoom();
  const press = await screenOf(page, [19, 25]);
  const to = await screenOf(page, [22, 21]);
  await page.mouse.move(press.x, press.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  // In the middle of the drag: where line 1 and the room are drawn, before the mouse is let go,
  // read again until both have moved from where they rest and two reads agree (a slow machine
  // may not have drawn the last move yet).
  let midLine = restLine;
  let midRoom = restRoom;
  let last = "";
  await expect
    .poll(
      async () => {
        midLine = await drawnLine();
        midRoom = await drawnRoom();
        const now = JSON.stringify([midLine, midRoom]);
        const settled =
          now === last && midLine[0] !== restLine[0] && midRoom[0]?.[0] !== restRoom[0]?.[0];
        last = now;
        return settled;
      },
      { message: "line 1 and the room are drawn moved in the middle of the drag" },
    )
    .toBe(true);
  await page.mouse.up();
  await expect.poll(commands).toEqual([...before, "object.transform"]);
  const [cx, cy] = await centre();
  const [dx, dy] = [cx - 15, cy - 20];
  expect(Math.abs(dx - 3), `the block moved by ${String([dx, dy])}`).toBeLessThan(0.1);
  expect(Math.abs(dy + 4), `the block moved by ${String([dx, dy])}`).toBeLessThan(0.1);
  near(await lineOne(), [5 + dx, s + dy], "line 1 after the move");
  near(
    await roomBox(),
    [5.115 + dx, 12.885 + dx, 12.615 + dy, 17.385 + dy],
    "the room after the move",
  );
  // In the middle of the drag, each point is drawn where it was at rest plus the block's move on
  // the screen, (dx, dy) m at the plan's scale, y down (the camera has not moved): within 1 mm.
  const ppm = await pixelsPerMetre(page);
  const moved = (rest: number[], got: number[], what: string) => {
    const want = [(rest[0] ?? NaN) + dx * ppm, (rest[1] ?? NaN) - dy * ppm];
    for (const [i, e] of want.entries())
      expect(
        Math.abs((got[i] ?? NaN) - e) / ppm,
        `${what} mid-drag: drawn at ${String(got)} px, expected ${String(want)} px`,
      ).toBeLessThan(MM);
  };
  moved(restLine, midLine, "line 1's start");
  for (const [i, rest] of restRoom.entries())
    moved(rest, midRoom[i] ?? [], `room corner ${String(i + 1)}`);
  await page.screenshot({ path: `${SCREENS}/b0-18-t22-o1-block-carries.png` });

  // One Undo puts the block, its grid and its room back.
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect
    .poll(async () => {
      const [x, y] = await centre();
      return Math.hypot(x - 15, y - 20);
    })
    .toBeLessThan(MM);
  near(await lineOne(), [5, s], "line 1 after Undo");
  near(await roomBox(), [5.115, 12.885, 12.615, 17.385], "the room after Undo");

  // An arrow key on the selected block moves it one plan step east; its grid and room follow.
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(block);
  await page.locator("[data-plan]").focus();
  before = await commands();
  await page.keyboard.press("ArrowRight");
  await expect.poll(commands).toEqual([...before, "object.transform"]);
  const [kx, ky] = await centre();
  expect(kx - 15, "the block moved east by an arrow key").toBeGreaterThan(0);
  near([ky], [20], "the block's y after an arrow key");
  near(await lineOne(), [5 + kx - 15, s], "line 1 after an arrow key");
  near(
    await roomBox(),
    [5.115 + kx - 15, 12.885 + kx - 15, 12.615, 17.385],
    "the room after an arrow key",
  );
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect
    .poll(async () => {
      const [x, y] = await centre();
      return Math.hypot(x - 15, y - 20);
    })
    .toBeLessThan(MM);

  // A quarter turn typed in Properties turns the grid and the room about the block's centre.
  await page.keyboard.press("Escape");
  await clickAt(page, [19, 25]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(block);
  await showProperties(page);
  before = await commands();
  await property(page, "Rotation").fill("90");
  await property(page, "Rotation").press("Enter");
  await expect.poll(commands).toEqual([...before, "object.transform"]);
  near(await lineOne(), [35 - s, 10], "line 1 after the quarter turn");
  near(await roomBox(), [17.615, 22.385, 10.115, 17.885], "the room after the quarter turn");
  await inStep(page);
});

/** D-171: the plot stands clear of the panels and of the plan's own bars, in one window and in
 * two, and a plan that a person has moved stays where they left it. F2 is x 0 to 30, y 0 to 40. */
test("the fitted plan keeps the whole plot in sight when the windows change", async ({ page }) => {
  await openPrepared(page, "plot");
  const clear = async () => {
    for (const p of [
      [0, 0],
      [30, 0],
      [30, 40],
      [0, 40],
    ] as [number, number][]) {
      const at = await screenOf(page, p);
      const on = await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.className ?? "",
        at,
      );
      if (on !== "plan-canvas") return `${p.join(", ")} is under ${on}`;
    }
    return "clear";
  };
  await expect.poll(clear).toBe("clear");
  await bothWindows(page);
  await expect.poll(clear).toBe("clear");
  await page.getByRole("button", { name: "One window" }).click();
  await expect.poll(clear).toBe("clear");

  const middle = await screenOf(page, [15, 20]);
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.wheel(0, -400);
  const zoom = () => page.evaluate(() => window.arcazar?.plan?.camera().ppm ?? 0);
  await expect.poll(zoom).toBeGreaterThan(16);
  const mine = await zoom();
  await bothWindows(page);
  await drawn(page);
  expect(await zoom()).toBe(mine);
});
