/**
 * B0.18 V39, `web.planning` (R48, D-122 item 4): rooms drawn by hand on any floor of a block, with
 * no programme, then moved, reshaped and renamed, all with on-screen controls.
 *
 * Set up through the screen only: Concept > Box with Width 40 and Depth 50 typed in its options,
 * clicked at (15, 20), the middle of the plan as it opens, so the box runs from (-5, -5) to
 * (35, 45) and holds every room below; Floors 3 in Properties; Concept > Promote to > Block; then
 * the plan's Fit button, so the whole block is in view. Its levels are Ground, Level 1 and
 * Level 2 (R1).
 *
 * Hand calculation of the expected values:
 * - the rectangle (0, 0) to (4, 3): 4 × 3 = 12 m²;
 * - the L (0, 5), (6, 5), (6, 8), (3, 8), (3, 10), (0, 10): 6 × 3 + 3 × 2 = 24 m²;
 * - the rectangle moved 1 m east: x from 1 to 5, still 4 × 3 = 12 m²;
 * - its east side dragged 1 m further east: x from 1 to 6, 5 × 3 = 15 m².
 * Areas are compared within 0.01 m² (areas against a hand calculation) and corners within 1 mm.
 */
import { expect, test, type Page } from "@playwright/test";
import type { Entry, SpaceInfo } from "../src/state/generated/core-api.js";
import {
  ask,
  blockOnScreen,
  clickAt,
  drag,
  levelsOf,
  openPlan,
  property,
  screenOf,
  selected,
  showProperties,
  useTool,
} from "./canvas.js";
import { inStep } from "./session.js";
import { SCREENS } from "./workspace.js";

const AREA = 0.01;
const LENGTH = 1e-3;

async function commandNames(page: Page): Promise<string[]> {
  const history = await ask<Entry[]>(page, "history", { from: 1, limit: 1000 });
  return history.filter((e) => e.kind === "command").map((e) => e.command?.name ?? "");
}

const space = (page: Page, id: string) => ask<SpaceInfo>(page, "space", { id });
const options = (page: Page) => page.locator("[data-plan] .plan-options");

/** The smallest and largest x of a room's outline, as the core holds it. */
async function across(page: Page, id: string): Promise<[number, number]> {
  const xs = ((await space(page, id)).outline ?? []).map((v) => v[0]);
  return [Math.min(...xs), Math.max(...xs)];
}

test("V39: rooms drawn by hand on Level 1, moved, reshaped, renamed and undone", async ({
  page,
}) => {
  await openPlan(page, false);
  const block = await blockOnScreen(page, [15, 20], 3, { width: "40", depth: "50" });
  await page
    .getByRole("toolbar", { name: "Plan view controls" })
    .getByRole("button", { name: "Fit", exact: true })
    .click();
  const level1 = (await levelsOf(page, block))[1];
  expect(level1?.name).toBe("Level 1");

  // Architecture > Build > Rooms and areas, Level 1 chosen; no programme is set.
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Architecture", exact: true }).click();
  const onBar = page.locator(
    '[data-bar="tools"] [data-control="architecture.build.rooms-and-areas"]',
  );
  if ((await onBar.count()) === 0) {
    await page.getByRole("button", { name: "All Build tools" }).click();
    await page
      .getByRole("dialog")
      .locator('[data-control="architecture.build.rooms-and-areas"]')
      .click();
  } else {
    await onBar.click();
  }
  await options(page).getByLabel("Level").selectOption({ label: "Box, Level 1" });

  // A rectangle by two corners: one command.
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  let before = await commandNames(page);
  await clickAt(page, [0, 0]);
  await clickAt(page, [4, 3]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  const rect = await selected(page, block);
  let info = await space(page, rect);
  expect(info.level).toBe(level1?.id);
  expect(Math.abs(info.area - 12)).toBeLessThan(AREA);
  const drawnName = info.name;

  // An L by its corners, closed with Enter: one command.
  await options(page).getByLabel("Shape").selectOption({ label: "Outline" });
  before = await commandNames(page);
  for (const p of [
    [0, 5],
    [6, 5],
    [6, 8],
    [3, 8],
    [3, 10],
    [0, 10],
  ] as [number, number][])
    await clickAt(page, p);
  await page.keyboard.press("Enter");
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  const ell = await selected(page, rect);
  info = await space(page, ell);
  expect(info.level).toBe(level1?.id);
  expect(Math.abs(info.area - 24)).toBeLessThan(AREA);
  await page.screenshot({ path: `${SCREENS}/b0-18-v39-drawn.png` });

  // The rectangle moved 1 m east by dragging it: one command.
  await useTool(page, "Select");
  before = await commandNames(page);
  await drag(page, await screenOf(page, [1, 0.5]), await screenOf(page, [2, 0.5]));
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.reshape"]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(rect);
  const [west, east] = await across(page, rect);
  expect(Math.abs(west - 1)).toBeLessThan(LENGTH);
  expect(Math.abs(east - 5)).toBeLessThan(LENGTH);
  expect(Math.abs((await space(page, rect)).area - 12)).toBeLessThan(AREA);

  // Its east side dragged 1 m further east: one command.
  before = await commandNames(page);
  await drag(page, await screenOf(page, [5, 1.5]), await screenOf(page, [6, 1.5]));
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.reshape"]);
  expect(Math.abs((await space(page, rect)).area - 15)).toBeLessThan(AREA);
  await page.screenshot({ path: `${SCREENS}/b0-18-v39-reshaped.png` });

  // Renamed "Study" in Properties: one command.
  await showProperties(page);
  const name = property(page, "Name");
  await expect(name).toHaveValue(drawnName);
  before = await commandNames(page);
  await name.fill("Study");
  await name.press("Enter");
  await expect.poll(() => commandNames(page)).toEqual([...before, "object.set_properties"]);
  expect((await space(page, rect)).name).toBe("Study");

  // One Undo: the name is back, the area stays 15 m², and no command is added.
  before = await commandNames(page);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(async () => (await space(page, rect)).name).toBe(drawnName);
  expect(Math.abs((await space(page, rect)).area - 15)).toBeLessThan(AREA);
  expect(await commandNames(page)).toEqual(before);
  await inStep(page);
});
