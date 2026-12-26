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
  expect(await commandCount(page)).toBe(before + 2);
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
  expect(await commandCount(page)).toBe(before + 1);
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
