/**
 * B0.27 check V12 (R21): the boundary of the plot by hand on the new screen: traced without a site
 * pin, corrected before Apply, and corrected again on the plot the project holds.
 *
 * Places are read back in metres by the core, which holds the pin. The map stands north up, so one
 * pixel to the right is the same step east everywhere on the screen; the test measures that step
 * from two corners of the plot itself and allows two pixels.
 */
import { expect, test, type Page } from "@playwright/test";
import type { PlotSides, SiteAnswer } from "../../src/state/generated/core-api.js";
import { ask, commandCount, drag, openPrepared } from "../canvas.js";
import { linkReady } from "../session.js";
import { openSite, preview } from "../site.js";
import { toNewScreen } from "../workspace.js";

const panel = (page: Page) => page.locator('[data-panel="left"]');
const corner = (page: Page, n: number) =>
  page.getByRole("button", { name: `Corner ${String(n)}`, exact: true });
const button = (page: Page, name: string) => panel(page).getByRole("button", { name, exact: true });
const applyButton = (page: Page) => button(page, "Apply");
const plotOf = async (page: Page) => (await ask<SiteAnswer>(page, "site")).plot;
const middle = async (page: Page, n: number) => {
  const box = await corner(page, n).boundingBox();
  if (box === null) throw new Error(`corner ${String(n)} is not on the screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** The prepared plot of 30 by 40 m, with a pin, its first side the front, on the new screen. */
async function heldPlot(page: Page, size = { width: 1440, height: 900 }) {
  await openPrepared(page, "plot");
  await page.setViewportSize(size);
  await toNewScreen(page);
  await linkReady(page);
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  await page.locator(".tools-row").getByRole("button", { name: "Coordinates" }).click();
  await panel(page).getByLabel("Latitude").fill("26.85");
  await panel(page).getByLabel("Longitude").fill("80.95");
  await button(page, "Set the pin").click();
  await button(page, "Leave Coordinates").click();
  await panel(page).locator('[data-side="A"]').getByRole("radio", { name: "Front" }).click();
  const road = panel(page).getByLabel("Side A: road width");
  await road.fill("9");
  await road.press("Enter");
  await expect(road).toHaveValue(/^9/);
}

test("V12: a plot traced by hand without a pin; its first corner becomes the pin", async ({
  page,
}) => {
  await openSite(page);
  await toNewScreen(page);
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  await page.locator(".tools-row").getByRole("button", { name: "Trace on the map" }).click();
  await expect(panel(page)).toContainText("the first corner becomes the pin");
  // The map shows the whole country: a click brings it closer, and places no corner.
  const map = page.locator("[data-map]");
  await expect(panel(page)).toContainText("too far out to place corners");
  for (const zoom of ["8", "12", "16"]) {
    await page.mouse.click(800, 400);
    await expect(map).toHaveAttribute("data-zoom", zoom);
  }
  await expect(panel(page)).not.toContainText("too far out to place corners");
  const points: [number, number][] = [
    [700, 300],
    [900, 300],
    [900, 500],
    [700, 500],
  ];
  const before = await commandCount(page);
  for (const [x, y] of points) await page.mouse.click(x, y);
  await expect(panel(page).locator("[data-trace-count]")).toHaveAttribute("data-trace-count", "4");
  // Nothing is in the project before Apply, the pin included.
  expect(await commandCount(page)).toBe(before);
  await button(page, "Remove the last corner").click();
  await expect(panel(page).locator("[data-trace-count]")).toHaveAttribute("data-trace-count", "3");
  await page.mouse.click(700, 500);
  await button(page, "Close the outline").click();
  expect((await preview(page)).outline).toHaveLength(4);
  await applyButton(page).click();
  await expect.poll(async () => (await plotOf(page))?.outline.length).toBe(4);
  const { location, plot } = await ask<SiteAnswer>(page, "site");
  expect(location).not.toBeNull();
  // The first corner is the pin itself.
  expect(Math.hypot(plot?.outline[0]?.[0] ?? NaN, plot?.outline[0]?.[1] ?? NaN)).toBeLessThan(1e-3);
  await expect.poll(() => commandCount(page)).toBe(before + 2);
});

test("V12: the held plot corrected: a corner dragged, one added, one removed, one undo", async ({
  page,
}) => {
  await heldPlot(page);
  const sides = await ask<PlotSides>(page, "site.sides");
  const old = (await plotOf(page))?.outline ?? [];
  const before = await commandCount(page);
  await button(page, "Correct its corners on the map").click();
  await expect(corner(page, 4)).toBeVisible();
  // Nothing is corrected yet, so there is nothing to apply.
  await expect(applyButton(page)).toHaveAttribute("aria-disabled", "true");

  const [one, two] = [await middle(page, 1), await middle(page, 2)];
  const ppm = (two.x - one.x) / 30;
  // The marks stand on the corners: 30 m to the right, 40 m up, and half of that for a new one.
  const four = await middle(page, 4);
  expect(Math.abs(four.x - one.x)).toBeLessThan(2);
  // The map draws a sphere, the core measures on WGS84: north is stretched against east by
  // (1 - e2 sin2 lat) / (1 - e2) = 0.99864 / 0.99331 = 1.0054 at 26.85 degrees.
  expect(Math.abs(one.y - four.y - 40 * ppm * 1.0054)).toBeLessThan(2);
  const plus = await page
    .getByRole("button", { name: "Add a corner after corner 3" })
    .boundingBox();
  expect(Math.abs((plus?.x ?? NaN) + (plus?.width ?? NaN) / 2 - (one.x + two.x) / 2)).toBeLessThan(
    2,
  );
  await drag(page, two, { x: two.x + 40, y: two.y });
  await expect.poll(async () => (await preview(page)).outline[1]?.[0]).toBeGreaterThan(30.5);
  const moved = (await preview(page)).outline;
  expect(Math.abs((moved[1]?.[0] ?? NaN) - (30 + 40 / ppm))).toBeLessThan(2 / ppm);
  // The corners that were not touched keep their exact numbers.
  for (const i of [0, 2, 3]) expect(moved[i]).toEqual(old[i]);

  await page.getByRole("button", { name: "Add a corner after corner 3" }).click();
  await expect(corner(page, 5)).toBeVisible();
  await button(page, "Remove corner 4").click();
  await expect(corner(page, 5)).toHaveCount(0);
  expect(await commandCount(page)).toBe(before);

  await applyButton(page).click();
  await expect.poll(async () => (await plotOf(page))?.outline[1]?.[0]).toBeGreaterThan(30.5);
  await expect.poll(() => commandCount(page)).toBe(before + 1);
  // The front and its road are carried over, so nothing has to be marked again.
  const after = await ask<PlotSides>(page, "site.sides");
  expect(after.sides.map((s) => s.role)).toEqual(sides.sides.map((s) => s.role));
  expect(after.sides[0]?.road_width).toBe(9);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(async () => (await plotOf(page))?.outline).toEqual(old);
});

test("V12: by the keys alone: a corner added, moved by arrows, removed", async ({ page }) => {
  await heldPlot(page);
  await button(page, "Correct its corners on the map").press("Enter");
  const add = page.getByRole("button", { name: "Add a corner after corner 1" });
  await add.focus();
  await page.keyboard.press("Enter");
  // The new corner has the focus, so the arrows move it at once.
  await expect(corner(page, 2)).toBeFocused();
  const from = await middle(page, 2);
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect.poll(async () => Math.round((await middle(page, 2)).y - from.y)).toBe(11);
  await expect(corner(page, 2)).toBeFocused();
  await page.keyboard.press("Delete");
  await expect(corner(page, 5)).toHaveCount(0);
  await expect(corner(page, 4)).toBeVisible();
});

test("V12: sides that cross are refused in words, and Escape twice leaves the plot as it was", async ({
  page,
}) => {
  await heldPlot(page);
  const old = (await plotOf(page))?.outline;
  await button(page, "Correct its corners on the map").click();
  const [one, two, three] = [await middle(page, 1), await middle(page, 2), await middle(page, 3)];
  await drag(page, two, { x: one.x - 60, y: (one.y + three.y) / 2 });
  await expect(panel(page).getByRole("alert")).toHaveText(
    "Two sides cross or touch. Move a corner so that they do not.",
  );
  await expect(applyButton(page)).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-status-message]")).toContainText("to discard 4 corners");
  await page.keyboard.press("Escape");
  await expect(corner(page, 2)).toHaveCount(0);
  expect((await plotOf(page))?.outline).toEqual(old);
});

const correct = (page: Page) => button(page, "Correct its corners on the map");
const add = (page: Page, n: number) =>
  page.getByRole("button", { name: `Add a corner after corner ${String(n)}`, exact: true });

test("V12: the front pulled out in its middle stays the front, with its road, on both halves", async ({
  page,
}) => {
  await heldPlot(page);
  await correct(page).click();
  await expect(corner(page, 4)).toBeVisible();
  const [one, two] = [await middle(page, 1), await middle(page, 2)];
  // Let go over the message at the foot of the screen, 40 px below: dropped there all the same.
  const from = { x: (one.x + two.x) / 2, y: one.y };
  await drag(page, from, { x: from.x, y: from.y + 40 });
  await expect(corner(page, 5)).toBeVisible();
  // Pressed twice in one breath, it is applied once.
  const before = await commandCount(page);
  await applyButton(page).dblclick();
  await expect.poll(async () => (await plotOf(page))?.outline.length).toBe(5);
  await expect.poll(() => commandCount(page)).toBe(before + 1);
  const edges = (await plotOf(page))?.edges ?? [];
  for (const e of edges.slice(0, 2)) expect(e).toMatchObject({ role: "front", road_width: 9 });
  await expect(panel(page).locator('[data-side="A"]')).toContainText("Front");
});

test("V12: an undo while correcting ends the correction, and says so", async ({ page }) => {
  await heldPlot(page);
  await correct(page).click();
  await expect(corner(page, 4)).toBeVisible();
  const two = await middle(page, 2);
  await drag(page, two, { x: two.x + 40, y: two.y });
  await applyButton(page).click();
  await expect.poll(async () => (await plotOf(page))?.outline[1]?.[0]).toBeGreaterThan(30.5);
  await expect(corner(page, 2)).toHaveCount(0);

  await button(page, "Correct the corners of the plot").click();
  await expect(corner(page, 4)).toBeVisible();
  const four = await middle(page, 4);
  await drag(page, four, { x: four.x - 30, y: four.y });
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(panel(page).getByRole("alert")).toContainText("The plot has changed meanwhile");
  await expect(corner(page, 4)).toHaveCount(0);
  await expect(applyButton(page)).toHaveAttribute("aria-disabled", "true");
  expect((await plotOf(page))?.outline[1]?.[0]).toBe(30);
});

test("V12: the keys stay with the corner in hand", async ({ page }) => {
  await heldPlot(page);
  await correct(page).click();
  await expect(corner(page, 4)).toBeVisible();
  // After a drag, Enter on a small mark still adds a corner.
  const top = await middle(page, 3);
  await drag(page, top, { x: top.x + 20, y: top.y });
  await add(page, 3).focus();
  await page.keyboard.press("Enter");
  await expect(corner(page, 4)).toBeFocused();
  await page.keyboard.press("Delete");
  await expect(corner(page, 5)).toHaveCount(0);
  // An arrow on the small mark adds the corner and goes on moving it.
  const start = await middle(page, 1);
  await add(page, 1).focus();
  await page.keyboard.press("Shift+ArrowDown");
  await expect(corner(page, 2)).toBeFocused();
  await page.keyboard.press("Shift+ArrowDown");
  await expect.poll(async () => Math.round((await middle(page, 2)).y - start.y)).toBe(20);
  // Removed, the corner before it is in hand; at three corners the last removal is refused.
  await page.keyboard.press("Delete");
  await expect(corner(page, 1)).toBeFocused();
  await page.keyboard.press("Delete");
  await expect(corner(page, 4)).toHaveCount(0);
  await expect(corner(page, 1)).toBeFocused();
  await corner(page, 3).click();
  await page.keyboard.press("Delete");
  await expect(panel(page)).toContainText("A plot keeps three corners at least");
  const from = await middle(page, 3);
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect.poll(async () => Math.round(from.x - (await middle(page, 3)).x)).toBe(20);
  await expect(corner(page, 3)).toBeFocused();
});

test("V12: a plot out of view comes into view to be corrected, with the map layer off too", async ({
  page,
}) => {
  await heldPlot(page);
  await page.mouse.move(900, 400);
  await page.keyboard.down("Space");
  await page.mouse.down();
  await page.mouse.move(200, 100, { steps: 5 });
  await page.mouse.up();
  await page.mouse.move(900, 400);
  await page.mouse.down();
  await page.mouse.move(200, 100, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up("Space");
  // The map is switched off among the layers; the tool that works on it shows it.
  await page.locator(".rail").getByRole("button", { name: "Layers" }).click();
  await panel(page).getByText("Set", { exact: true }).click();
  await panel(page).getByRole("button", { name: "Show Map" }).click();
  await expect(page.locator(".plan-map")).toHaveClass(/is-hidden/);
  await page.locator(".rail").getByRole("button", { name: "Site" }).click();
  await correct(page).click();
  await expect(page.locator(".plan-map")).not.toHaveClass(/is-hidden/);
  for (const n of [1, 2, 3, 4]) await expect(corner(page, n)).toBeInViewport({ ratio: 1 });
  // Another tool leaves nothing of it on the map.
  await button(page, "Leave Trace on the map").click();
  await expect(corner(page, 1)).toHaveCount(0);
});

test("V12: a corner carried away and back while tracing adds no corner", async ({ page }) => {
  await openSite(page);
  await toNewScreen(page);
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  await page.locator(".tools-row").getByRole("button", { name: "Trace on the map" }).click();
  for (const zoom of ["8", "12", "16"]) {
    await page.mouse.click(800, 400);
    await expect(page.locator("[data-map]")).toHaveAttribute("data-zoom", zoom);
  }
  await page.mouse.click(700, 300);
  await page.mouse.click(900, 300);
  await page.mouse.move(900, 300);
  await page.mouse.down();
  await page.mouse.move(950, 340, { steps: 4 });
  await page.mouse.move(901, 300, { steps: 4 });
  await page.mouse.up();
  await page.mouse.click(900, 500);
  await expect(panel(page).locator("[data-trace-count]")).toHaveAttribute("data-trace-count", "3");
});

test.describe("by touch", () => {
  test.use({ hasTouch: true, isMobile: true });
  test("V12: on a short side a finger takes the corner, not the mark beside it", async ({
    page,
  }) => {
    await heldPlot(page);
    await correct(page).click();
    await expect(corner(page, 4)).toBeVisible();
    // The new corner is brought near corner 1, so that the side between them is 30 px long.
    const one = await middle(page, 1);
    await add(page, 1).focus();
    await page.keyboard.press("ArrowDown");
    const at = await middle(page, 2);
    for (let left = Math.round(at.x - one.x) - 30; left > 0; left -= left >= 10 ? 10 : 1)
      await page.keyboard.press(left >= 10 ? "Shift+ArrowLeft" : "ArrowLeft");
    await expect.poll(async () => Math.round((await middle(page, 2)).x - one.x)).toBe(30);
    for (const n of [1, 2]) {
      const { x, y } = await middle(page, n);
      const label = await page.evaluate(
        ([px, py]) => document.elementFromPoint(px, py)?.getAttribute("aria-label"),
        [x, y] as const,
      );
      expect(label).toBe(`Corner ${String(n)}`);
    }
  });
});
