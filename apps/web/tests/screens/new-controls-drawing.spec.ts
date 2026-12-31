/**
 * B0.24 V16, B0.26 part 7: what is done on the drawing itself on the new screen, and at its foot
 * and edges: moving the view, snapping, the typed values above the drawing, the handles, the
 * unfinished work, and the panel's cross and edge. Worked by hand from the prepared models:
 * `plot` is 30 by 40 m from (0, 0); `grid-rooms` has an element 10 by 10 m at (15, 20) with
 * bays 4, 4 by 5 m from its corner (10, 15) and a room from (10.5, 16) to (13, 18), 5 m².
 */
import { expect, test, type Page } from "@playwright/test";
import { ask, clickAt, drag, middleOf, pixelsPerMetre, screenOf, selected } from "../canvas.js";
import {
  area,
  box,
  button,
  gained,
  lastArgs,
  names,
  openNew,
  options,
  panel,
  parameters,
  pin,
  press,
  type,
  useOwnSheet,
} from "../new-screen.js";
import { inStep } from "../session.js";
import { SCREENS } from "../workspace.js";

const says = (page: Page) => page.locator("[data-status-message]");
const plan = (page: Page) => page.locator("[data-plan]");

test("the drawing is moved by a drag and by the arrow keys", async ({ page }) => {
  await openNew(page, "plot");
  const before = await screenOf(page, [0, 0]);
  // Empty ground: right of the plot and halfway up it.
  const start = await screenOf(page, [36, 20]);
  await drag(page, start, { x: start.x + 60, y: start.y + 40 });
  const after = await screenOf(page, [0, 0]);
  expect(after.x - before.x).toBeCloseTo(60, 0);
  expect(after.y - before.y).toBeCloseTo(40, 0);
  await plan(page).focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await screenOf(page, [0, 0])).x).not.toBeCloseTo(after.x, 0);
});

test("Snap: on, a box stands on the grid; off, where it was clicked", async ({ page }) => {
  await openNew(page, "plot");
  const placed = async () => {
    const before = await names(page);
    await press(page, "concept.sketch.box");
    await clickAt(page, [15.3, 20.6]);
    await gained(page, before, "sketch.add");
    const { shape } = (await lastArgs(page)) as { shape: { box: { centre: [number, number] } } };
    await page.keyboard.press("Escape");
    return shape.box.centre;
  };
  const off = 1 / (await pixelsPerMetre(page));
  // At this zoom a metre is 16 to 40 points of the screen, so the smallest round step of at least
  // 8 is half a metre.
  const [x, y] = await placed();
  expect([x * 2, y * 2].map(Number.isInteger)).toEqual([true, true]);
  await page.locator(".foot").getByRole("button", { name: /^Snap/ }).click();
  await button(page, "Undo").click();
  const [u, v] = await placed();
  expect(Math.abs(u - 15.3)).toBeLessThan(off);
  expect(Math.abs(v - 20.6)).toBeLessThan(off);
});

test("in 3D: a drag turns or moves the view, and the foot says All levels", async ({ page }) => {
  await openNew(page, "block-three-floors");
  await press(page, "view.views.3d-view");
  const level = page.locator(".foot [data-level]");
  await expect(level).toHaveAttribute("aria-label", "Level: All levels");
  const view = page.locator("[data-view3d][data-ready]");
  const modes = page.getByRole("group", { name: "Drag mode" });
  // The camera's marker is the box of the view; a turn turns it, a move leaves it as it is.
  const turned = () => page.locator(".view-box").innerHTML();
  const at = await view.boundingBox();
  if (at === null) throw new Error("no 3D view");
  const from = { x: at.x + at.width / 2, y: at.y + at.height * 0.6 };
  const to = { x: from.x + 120, y: from.y + 10 };
  await modes.getByRole("button", { name: "Pan" }).click();
  await expect(modes.getByRole("button", { name: "Pan" })).toHaveAttribute("aria-pressed", "true");
  const still = await turned();
  const picture = await view.screenshot();
  await drag(page, from, to);
  expect(await turned()).toBe(still);
  await expect.poll(async () => (await view.screenshot()).equals(picture)).toBe(false);
  await modes.getByRole("button", { name: "Orbit" }).click();
  await drag(page, from, to);
  await expect.poll(turned).not.toBe(still);
});

test("the north arrow turns with the project's north, and the map names its makers", async ({
  page,
}) => {
  await openNew(page, "plot");
  const arrow = page.getByRole("img", { name: "North", exact: true });
  await expect(arrow).toBeVisible();
  await pin(page);
  await press(page, "site.location.north");
  await panel(page).getByLabel("North angle").fill("30");
  await panel(page).getByRole("button", { name: "Apply" }).click();
  // Turned by 30° against the clock: cos 30° = 0.866, sin 30° = 0.5.
  await expect
    .poll(() =>
      arrow.evaluate((e) => {
        const m = [e, ...e.querySelectorAll("*")]
          .map((x) => getComputedStyle(x).transform)
          .find((x) => x.startsWith("matrix"));
        const [a = "", b = ""] = m?.slice(7).split(",") ?? [];
        return [Number(a).toFixed(3), Math.abs(Number(b)).toFixed(3)];
      }),
    )
    .toEqual(["0.866", "0.500"]);
  await expect(page.locator(".windows")).toContainText("OpenStreetMap");
});

test("the typed values of the box and the bubble are what is placed", async ({ page }) => {
  await openNew(page, "plot");
  const o = options(page);
  await press(page, "concept.sketch.box");
  await type(o.getByLabel("Width", { exact: true }), "12500 mm");
  await expect(o.getByLabel("Width", { exact: true })).toHaveValue("12.500 m");
  await type(o.getByLabel("Depth", { exact: true }), "8");
  await type(o.getByLabel("Floor height", { exact: true }), "3.6");
  let before = await names(page);
  await clickAt(page, [15, 30]);
  await gained(page, before, "sketch.add");
  // 12.5 × 8 = 100 m², with floors of 3.6 m.
  expect(await lastArgs(page)).toMatchObject({
    shape: { box: { width: 12.5, depth: 8, floor_height: 3.6 } },
  });
  await press(page, "concept.sketch.bubble");
  await type(o.getByLabel("Area", { exact: true }), "80");
  await expect(o.getByLabel("Area", { exact: true })).toHaveValue("80.00 m²");
  before = await names(page);
  await clickAt(page, [15, 10]);
  await gained(page, before, "sketch.add");
  const bubble = await selected(page);
  await expect.poll(async () => Math.abs((await area(page, bubble)) - 80)).toBeLessThan(1e-6);
});

test("a room by its type and outline; its side pulled; the grid taken by a bubble", async ({
  page,
}) => {
  await openNew(page, "grid-rooms");
  const o = options(page);
  await press(page, "architecture.build.rooms-and-areas");
  await expect(o.getByLabel("Level").locator("option:checked")).toHaveText(/Ground/);
  await o.getByLabel("Room type").selectOption({ label: "Kitchen" });
  await o.getByLabel("Shape").selectOption({ label: "Outline" });
  let before = await names(page);
  // An L in the upper half: 6 × 3 less 3 × 1 = 15 m².
  for (const p of [
    [11, 21],
    [17, 21],
    [17, 23],
    [14, 23],
    [14, 24],
    [11, 24],
  ] as [number, number][])
    await clickAt(page, p);
  await page.keyboard.press("Enter");
  await gained(page, before, "space.place");
  const room = (await lastArgs(page)).id as string;
  const info = () => ask<{ area: number; space_type: string }>(page, "space", { id: room });
  expect((await info()).space_type).toBe("kitchen");
  expect(Math.abs((await info()).area - 15)).toBeLessThan(1e-6);
  await page.keyboard.press("Escape");

  // The prepared room: 2.5 by 2 m. Its east side goes 1 m further: 3.5 × 2 = 7 m².
  await press(page, "home.select.select");
  await clickAt(page, [11, 16.4]);
  const living = await selected(page, room);
  before = await names(page);
  await drag(page, await screenOf(page, [13, 17]), await screenOf(page, [14, 17]));
  await gained(page, before, "space.reshape");
  const wide = await ask<{ area: number }>(page, "space", { id: living });
  expect(Math.abs(wide.area - 7)).toBeLessThan(0.01);

  // A press on a bubble takes the grid in hand; its bays then stand in Parameters.
  await page.locator('[data-grid-line="B"] [data-grid-bubble]').first().click();
  before = await names(page);
  await type(parameters(page).getByLabel("Bays across"), "5, 3");
  await gained(page, before, "grid.set");
  expect((await lastArgs(page)).across).toEqual([5, 3]);
});

test("a room goes on the storey chosen above the drawing", async ({ page }) => {
  await openNew(page, "block-three-floors");
  await press(page, "architecture.build.rooms-and-areas");
  const level = options(page).getByLabel("Level");
  const upper = level
    .locator("option")
    .filter({ hasText: /1|First/ })
    .first();
  const ground = await level.inputValue();
  await level.selectOption((await upper.getAttribute("value")) ?? "");
  const storey = await level.inputValue();
  expect(storey).not.toBe("");
  expect(storey, "another storey than the one it opens on").not.toBe(ground);
  const before = await names(page);
  await clickAt(page, [12, 17]);
  await clickAt(page, [16, 21]);
  await gained(page, before, "space.place");
  expect((await lastArgs(page)).level).toBe(storey);
});

/** The Free shape tool with three corners placed. */
async function threeCorners(page: Page) {
  await press(page, "concept.sketch.free-shape");
  for (const p of [
    [2, 5],
    [12, 5],
    [12, 12],
  ] as [number, number][])
    await clickAt(page, p);
}

test("unfinished corners: the queue cleared, the work discarded by its button", async ({
  page,
}) => {
  await openNew(page, "plot");
  const before = await names(page);
  await threeCorners(page);
  await press(page, "concept.sketch.box");
  await expect(says(page)).toHaveText("Next: Box. Finish the corners with Enter, or discard it.");
  await button(page, "Clear the queue").click();
  await expect(button(page, "Clear the queue")).toHaveCount(0);
  const discard = button(page, "Discard the unfinished work");
  await discard.click();
  await expect(says(page)).toHaveText("Press Escape again to discard 3 corners.");
  await discard.click();
  await expect(says(page)).toHaveText("Discarded 3 corners.");
  await expect(discard).toHaveCount(0);
  expect(await names(page)).toEqual(before);
});

test("the last corner of a plot traced on the map is taken back with Backspace", async ({
  page,
}) => {
  await openNew(page, "empty");
  await pin(page);
  await press(page, "site.plot.trace-on-the-map");
  await expect(page.locator("[data-map]")).toHaveAttribute("data-zoom", "19");
  const count = panel(page).locator("[data-trace-count]");
  for (const p of [
    [10, -10],
    [30, -10],
    [30, 10],
  ] as [number, number][])
    await clickAt(page, p);
  await expect(count).toHaveAttribute("data-trace-count", "3");
  await page.keyboard.press("Backspace");
  await expect(count).toHaveAttribute("data-trace-count", "2");
});

test("a panel is made wider at its edge and closed by its cross", async ({ page }) => {
  await openNew(page, "block");
  await box(page, "Layers").click();
  const width = async () => (await panel(page).boundingBox())?.width ?? 0;
  const was = await width();
  const edge = await middleOf(page, '[data-panel="left"] [role="separator"]');
  await drag(page, edge, { x: edge.x + 80, y: edge.y });
  await expect.poll(async () => Math.abs((await width()) - was - 80)).toBeLessThan(2);
  await panel(page).getByRole("button", { name: "Close Layers" }).click();
  await expect(panel(page)).toBeHidden();
  // Opened again it is as wide as it was left.
  await box(page, "Layers").click();
  expect(Math.abs((await width()) - was - 80)).toBeLessThan(2);
});

test("the figures with the limits of the bye-law, and without", async ({ page }) => {
  await openNew(page, "plot");
  await useOwnSheet(page, "TEST-A");
  const limits = panel(page).locator('[data-control="panels.figures.limits-from-the-rule-sheet"]');
  const list = panel(page).locator(".rules-figure-limits");
  await expect(list).toBeVisible();
  await page.screenshot({ path: `${SCREENS}/new-figures-limits.png` });
  await limits.click();
  await expect(list).toHaveCount(0);
  await limits.click();
  await expect(list).toBeVisible();
  await inStep(page);
});
