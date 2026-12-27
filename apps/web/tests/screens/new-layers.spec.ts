/**
 * B0.28 V8 (R11): the panel Layers of the new screen. What a view shows, shows faint or shows
 * alone is kept by the core in that view; a lock is the project's; a set is called back in
 * another view.
 */
import { expect, test, type Page } from "@playwright/test";
import type { Layers, View } from "../../src/state/generated/core-api.js";
import { ask, clickAt, commandCount, drag, openPrepared, screenOf } from "../canvas.js";
import { newTheme, SCREENS, toNewScreen } from "../workspace.js";

const panel = (page: Page) => page.locator('[data-shelf="layers"]');
const press = (page: Page, name: string) =>
  panel(page).getByRole("button", { name, exact: true }).click();
/** The name of a layer: opens or closes what can be done with it. */
const layer = (page: Page, name: string) => press(page, name);
const plan = (page: Page) => page.locator("[data-plan]");
const kept = async (page: Page, kind: string) => {
  const all = await ask<View[]>(page, "views");
  return all.filter((v) => v.kind === kind && v.settings?.layers != null);
};
const states = async (page: Page, kind: string) =>
  (await kept(page, kind)).map((v) => v.settings?.layers);
async function open(page: Page, name: "grid-rooms" | "block" = "grid-rooms") {
  await openPrepared(page, name);
  await toNewScreen(page);
  await page
    .getByRole("navigation", { name: "Panels" })
    .getByRole("button", { name: "Layers" })
    .click();
  await expect(panel(page).getByRole("button", { name: "Show Elements" })).toBeVisible();
}
async function elevation(page: Page) {
  const first = (await ask<View[]>(page, "views")).find((v) => v.kind === "elevation");
  await page.getByRole("button", { name: /^View: / }).click();
  await page.locator('.menu [data-choice="elevation"]').click();
  await page.locator(`.menu [data-choice="${first?.key ?? ""}"]`).click();
  await expect(page.locator('[data-window="elevation"] [data-ready]')).toBeVisible();
}

test("V8: show, faint, only this, show all and hide all belong to the view", async ({ page }) => {
  await open(page);
  const rooms = page.locator(".planning-room");
  await expect(rooms.first()).toBeVisible();
  await press(page, "Show Rooms");
  await expect(rooms).toHaveCount(0);
  await expect.poll(() => states(page, "plan")).toEqual([{ hidden: ["rooms"] }]);
  await press(page, "Show Rooms");
  await expect(rooms.first()).toBeVisible();
  await expect.poll(() => states(page, "plan")).toEqual([]);

  await layer(page, "Rooms");
  await press(page, "Faint");
  await expect(rooms.first()).toHaveClass(/is-faint/);
  await expect(panel(page).getByText("faint", { exact: true })).toHaveCount(1);
  await press(page, "Faint");
  await expect(rooms.first()).not.toHaveClass(/is-faint/);

  await press(page, "Only this");
  await expect(plan(page)).toHaveAttribute("data-shown", "[]");
  await expect(rooms.first()).toBeVisible();
  await press(page, "Show all");
  await expect(plan(page)).toHaveAttribute("data-shown", /"blocks"/);
  await press(page, "Hide all");
  await expect(plan(page)).toHaveAttribute("data-shown", "[]");
  await expect(rooms).toHaveCount(0);

  // The elevation keeps its own: all of it is there, and faint only where it is asked for.
  await elevation(page);
  const areas = page.locator('[data-window="elevation"] .drawn-area');
  await expect(areas.first()).toBeVisible();
  await layer(page, "Elements");
  await press(page, "Faint");
  await expect(areas.first()).toHaveClass(/is-faint/);
  await expect.poll(() => states(page, "elevation")).toEqual([{ faded: ["blocks"] }]);
  await press(page, "Show Elements");
  await expect(areas).toHaveCount(0);
  expect(await states(page, "plan")).toEqual([{ hidden: ["site", "sketches"] }]);
});

test("V8: a set is kept under a name, used in another view, and deleted", async ({ page }) => {
  await open(page);
  await press(page, "Show Rooms");
  await expect.poll(() => states(page, "plan")).toEqual([{ hidden: ["rooms"] }]);
  const name = panel(page).getByLabel("Name of a new set of layers");
  await name.fill("Without rooms");
  await name.press("Enter");
  await expect
    .poll(async () => (await ask<Layers>(page, "layers")).sets)
    .toEqual([{ name: "Without rooms", states: { hidden: ["rooms"] } }]);
  await elevation(page);
  await press(page, "Use the set Without rooms");
  await expect.poll(() => states(page, "elevation")).toEqual([{ hidden: ["rooms"] }]);
  await press(page, "Delete the set Without rooms");
  await expect.poll(async () => (await ask<Layers>(page, "layers")).sets).toEqual([]);
  await expect(panel(page).getByText("Without rooms")).toHaveCount(0);
});

test("V8: what is on a locked layer is neither chosen nor moved, until it is unlocked", async ({
  page,
}) => {
  await open(page, "block");
  await layer(page, "Elements");
  await press(page, "Lock");
  await expect.poll(async () => (await ask<Layers>(page, "layers")).locked).toEqual(["blocks"]);
  const before = await commandCount(page);
  await clickAt(page, [15, 20]);
  await expect(page.locator(".status-message").first()).toContainText(
    "The layer Elements is locked. Unlock it in Layers",
  );
  const selection = () => page.evaluate(() => window.arcazar?.selection() ?? null);
  expect(await selection()).toBeNull();
  await drag(page, await screenOf(page, [15, 20]), await screenOf(page, [18, 20]));
  expect(await commandCount(page)).toBe(before);
  expect(await selection()).toBeNull();
  await press(page, "Unlock");
  await expect.poll(async () => (await ask<Layers>(page, "layers")).locked).toEqual([]);
  await expect(panel(page).getByRole("button", { name: "Lock", exact: true })).toBeVisible();
  await clickAt(page, [15, 20]);
  await expect.poll(selection).not.toBeNull();
  // A layer above it holds it too, and says so.
  await layer(page, "Elements");
  await layer(page, "Annotation and sketches");
  await press(page, "Lock");
  await layer(page, "Elements");
  await expect(panel(page).getByText("Locked with Annotation and sketches")).toBeVisible();
});

test("V8: a room on a locked layer is not picked up", async ({ page }) => {
  await open(page);
  await layer(page, "Rooms");
  await press(page, "Lock");
  await expect(panel(page).getByRole("button", { name: "Unlock" })).toBeVisible();
  const room = page.locator(".planning-room").first();
  const points = await room.getAttribute("points");
  // The room is from 10.5 to 13 m across and 16 to 18 m up.
  const [from, to] = [await screenOf(page, [11, 16.4]), await screenOf(page, [14, 20])];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  expect(await room.getAttribute("points")).toBe(points);
  await page.mouse.up();
  await expect(page.locator(".status-message").first()).toContainText("The layer Rooms is locked");
});

test("V8: the search finds a layer with those it stands in", async ({ page }) => {
  await open(page);
  await panel(page).getByLabel("Search layers").fill("free");
  const shown = panel(page).locator(".tree-row .tree-text");
  await expect(shown.first()).toHaveText("Annotation and sketches");
  expect(await shown.count()).toBeLessThan(5);
  await panel(page).getByLabel("Search layers").fill("zzz");
  await expect(panel(page).getByText("No layer has this name.")).toBeVisible();
});

for (const [w, h] of [
  [1440, 900],
  [1280, 800],
  [1024, 768],
  [820, 1180],
  [390, 844],
] as const)
  test.describe(`at ${String(w)} by ${String(h)}`, () => {
    test.use({ hasTouch: w < 1000 });
    test("V8: the panel fits, light and dark", async ({ page }) => {
      await open(page);
      await page.setViewportSize({ width: w, height: h });
      await layer(page, "Rooms");
      await press(page, "Faint");
      for (const theme of ["Light", "Dark"] as const) {
        await newTheme(page, theme);
        await expect(panel(page).getByRole("group", { name: "Rooms" })).toBeVisible();
        const wide = await panel(page).evaluate((e) => e.scrollWidth - e.clientWidth);
        expect(wide).toBeLessThanOrEqual(0);
        await page.screenshot({
          path: `${SCREENS}/layers-${String(w)}-${theme.toLowerCase()}.png`,
        });
      }
    });
  });
