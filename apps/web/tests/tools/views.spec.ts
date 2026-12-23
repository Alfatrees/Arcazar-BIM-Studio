/**
 * B0.5 check V23 (R24): the Project browser opens a view as a tab in the status bar; closing the
 * tab closes the view. Also the rest of T20: the Layers tree shows and hides what is drawn
 * (display only, D-043), and the Figures panel shows the core's site figures (R10).
 */
import { expect, test, type Page } from "@playwright/test";
import {
  annotate,
  ask,
  blockOnScreen,
  clickAt,
  drawn,
  levelsOf,
  openPlan,
  openPrepared,
  pickBlock,
  property,
  selected,
  showFigures,
  showProperties,
  useTool,
} from "../canvas.js";
import { inStep } from "../session.js";
import { bothWindows, SCREENS, showPlanned } from "../workspace.js";

/** Types a value into a field of the tool options and confirms it. */
async function option(page: Page, name: string, value: string) {
  const field = page.locator("[data-tool-options]").getByLabel(name, { exact: true });
  await field.fill(value);
  await field.press("Enter");
}

test("V23: a view opened from the browser and its tab appear and disappear together", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await bothWindows(page);
  const bar = page.locator('[data-bar="status"]');
  const tabs = bar.getByRole("tablist", { name: "Open views" });
  const browser = page.locator('[data-panel="left"]');
  const three = page.locator('[data-window="3d"]');

  // Both views are open at first, each with its window and its drawing.
  await expect(tabs.getByRole("tab")).toHaveText(["Plan: Ground", "3D: South-east"]);
  await expect(three.locator("[data-view3d][data-ready]")).toBeVisible();

  // Closing the 3D tab closes its window.
  await bar.getByRole("button", { name: "Close 3D: South-east" }).click();
  await expect(tabs.getByRole("tab")).toHaveText(["Plan: Ground"]);
  await expect(three).toHaveCount(0);
  await expect(page.locator("[data-view3d]")).toHaveCount(0);

  // Opening it again from the Project browser brings back the tab and the window together.
  await browser.getByRole("button", { name: "South-east", exact: true }).click();
  await expect(tabs.getByRole("tab")).toHaveText(["Plan: Ground", "3D: South-east"]);
  await expect(three.locator("[data-view3d][data-ready]")).toBeVisible();
  await expect(browser.getByRole("button", { name: "South-east", exact: true })).toHaveAttribute(
    "aria-current",
    "true",
  );

  // The same for the plan.
  await bar.getByRole("button", { name: "Close Plan: Ground" }).click();
  await expect(page.locator('[data-window="plan"]')).toHaveCount(0);
  await expect(page.locator("[data-plan]")).toHaveCount(0);
  await browser.getByRole("button", { name: "Ground", exact: true }).click();
  await expect(tabs.getByRole("tab")).toHaveText(["3D: South-east", "Plan: Ground"]);
  await expect(page.locator("[data-plan][data-ready]")).toBeVisible();

  // Elevations and sections are listed greyed, with their phase.
  await showPlanned(page);
  const elevations = browser.getByRole("button", { name: /^Elevations/ });
  await expect(elevations).toHaveAttribute("aria-disabled", "true");
  await expect(elevations).toHaveAttribute("data-phase", "B3");
  const sections = browser.getByRole("button", { name: /^Sections/ });
  await expect(sections).toHaveAttribute("data-phase", "B3");
});

test("T20: Layers show and hide what the plan and 3D draw; solo, set and all", async ({ page }) => {
  await openPrepared(page, "plot");
  await bothWindows(page);
  await annotate(page);
  // A box 10 by 20 centred at (15, 20), placed on screen with Concept > Box, its size typed in
  // the tool options; its identity is read from the selection.
  await useTool(page, "Box");
  await option(page, "Width", "10");
  await option(page, "Depth", "20");
  await clickAt(page, [15, 20]);
  const box = await selected(page);
  // A free shape, the triangle (0, 0), (10, 0), (0, 10), drawn on screen and closed at its start.
  await useTool(page, "Free shape");
  for (const p of [
    [0, 0],
    [10, 0],
    [0, 10],
    [0, 0],
  ] as [number, number][]) {
    await clickAt(page, p);
  }
  await selected(page, box);
  await drawn(page);
  await inStep(page);
  await page.getByRole("tab", { name: "Layers", exact: true }).click();
  const layers = page.locator('[data-panel="left"]');
  const plan = page.locator("[data-plan]");
  const three = page.locator("[data-view3d]");
  const shownIn = async (where: typeof plan) =>
    JSON.parse((await where.getAttribute("data-shown")) ?? "[]") as string[];

  await expect.poll(() => shownIn(plan)).toEqual(["boundary", "boxes", "free"]);
  await expect.poll(() => shownIn(three)).toEqual(["boundary", "boxes", "free"]);

  // Hiding "Bubbles and boxes" hides the box in both windows; the model is not changed.
  const before = await ask<string>(page, "history", { from: 1, limit: 1000 });
  await layers.getByRole("button", { name: "Show Bubbles and boxes" }).click();
  await expect.poll(() => shownIn(plan)).toEqual(["boundary", "free"]);
  await expect.poll(() => shownIn(three)).toEqual(["boundary", "free"]);
  await expect(page.locator(`[data-label-for="${box}"]`)).toHaveCount(0);
  expect(await ask<string>(page, "history", { from: 1, limit: 1000 })).toEqual(before);

  // Solo shows only the chosen layer.
  await layers.getByRole("button", { name: "Free shapes", exact: true }).click();
  await layers.getByRole("radio", { name: "Solo" }).click();
  await expect.poll(() => shownIn(plan)).toEqual(["free"]);
  // All shows everything again; Set goes back to the ticks.
  await layers.getByRole("radio", { name: "All" }).click();
  await expect.poll(() => shownIn(plan)).toEqual(["boundary", "boxes", "free"]);
  await layers.getByRole("radio", { name: "Set" }).click();
  await expect.poll(() => shownIn(plan)).toEqual(["boundary", "free"]);

  // The map layer hides the map.
  await layers.getByRole("button", { name: "Show Map" }).click();
  await expect(page.locator("[data-map]")).toBeHidden();
  await layers.getByRole("button", { name: "Show Map" }).click();
  await expect(page.locator("[data-map]")).toBeVisible();

  // Later layers are greyed with their phase.
  await showPlanned(page);
  await expect(layers.getByRole("button", { name: /^Architecture/ })).toHaveAttribute(
    "data-phase",
    "B2",
  );
  await page.screenshot({ path: `${SCREENS}/panels-layers-dark.png` });
});

test("T20 (R10): Figures shows the core's five figures, live", async ({ page }) => {
  await openPrepared(page, "plot");
  // B0.18 (D-125 item 3): Figures opens from its button.
  await showFigures(page);
  const fig = (name: string) => page.locator(`[data-figure="${name}"]`);
  // F2 alone: 30 × 40 = 1200 m²; nothing built.
  await expect(fig("plot_area")).toHaveText("1,200.00 m²");
  await expect(fig("footprint_area")).toHaveText("0.00 m²");
  await expect(fig("built_up_area")).toHaveText("0.00 m²");
  await expect(fig("ground_coverage")).toHaveText("0.00");
  await expect(fig("far_achieved")).toHaveText("0.00");
  // A box of 10 × 12 = 120 m² with 5 floors: built-up 600 m², coverage 120 / 1200 = 0.10,
  // ratio 600 / 1200 = 0.50.
  // The box is placed on screen: Concept > Box with 10 by 12 and a floor height of 3 m typed in
  // its tool options, a click at (10, 10), then 5 typed as Floors in Properties.
  await useTool(page, "Box");
  await option(page, "Width", "10");
  await option(page, "Depth", "12");
  await option(page, "Floor height", "3");
  await clickAt(page, [10, 10]);
  await selected(page);
  await showProperties(page);
  const floors = property(page, "Floors");
  await floors.fill("5");
  await floors.press("Enter");
  await expect(fig("footprint_area")).toHaveText("120.00 m²");
  await expect(fig("built_up_area")).toHaveText("600.00 m²");
  await expect(fig("ground_coverage")).toHaveText("0.10");
  await expect(fig("far_achieved")).toHaveText("0.50");
  await page.screenshot({ path: `${SCREENS}/panels-figures-dark.png` });
});

/**
 * B0.18 T22, fault F18 of Claude's try-out: the view cube's Top looks straight down with north
 * up, like the plan, whatever the bearing before. Set up on screen only: Concept > Box, 10 m by
 * 20 m, clicked at (15, 20), Floors 2, Promote to > Block; the 3D window of Two windows. The
 * camera is read through the named read `view3d.camera`. North up from above is the camera on
 * the south side of its target, bearing 180° (the plan's "north up": the screen's up is +y), at
 * 90° above the ground. Before the repair Top kept the bearing it was given: 135° from the
 * opening south-east view, so the block was drawn turned 45°, and 90° after Right.
 */
test("F18: the view cube's Top looks straight down with north up, like the plan", async ({
  page,
}) => {
  await openPlan(page, false);
  await bothWindows(page);
  await blockOnScreen(page, [15, 20], 2, { width: "10", depth: "20" });
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-window="3d"] [data-view3d][data-ready]')).toBeVisible();
  const camera = () =>
    page.evaluate(() => window.arcazar?.view3d?.camera()) as Promise<{
      azimuth: number;
      elevation: number;
    }>;
  const cube = page.getByRole("group", { name: "View cube" });
  for (const before of ["South-east", "Right, from the east", "Back, from the north"]) {
    await cube.getByRole("button", { name: before, exact: true }).click();
    await cube.getByRole("button", { name: "Top, from above", exact: true }).click();
    const c = await camera();
    expect(c.elevation, `Top after ${before}: 90° above the ground`).toBeCloseTo(90, 6);
    expect(c.azimuth, `Top after ${before}: north up, bearing 180°`).toBeCloseTo(180, 6);
  }
  await page.screenshot({ path: `${SCREENS}/b0-18-t22-f18-top-north-up.png` });
  await inStep(page);
});

/**
 * B0.18 T22, fault F19 of Claude's try-out: with no plot, Figures says plainly why it has no
 * figure, not a bare dash. The prepared model `block` (D-131 item 5): no plot, Concept > Box
 * clicked at (15, 20), Floors 2, Promote to > Block; then Figures from its button. Each of the
 * five figures reads "No plot yet". Before the repair each read "–".
 */
test("F19: Figures says there is no plot yet, not a bare dash", async ({ page }) => {
  await openPrepared(page, "block");
  await pickBlock(page);
  await page.keyboard.press("Escape");
  await showFigures(page);
  for (const name of [
    "plot_area",
    "footprint_area",
    "built_up_area",
    "ground_coverage",
    "far_achieved",
  ])
    await expect(page.locator(`[data-figure="${name}"]`), name).toHaveText("No plot yet");
  await page.screenshot({ path: `${SCREENS}/b0-18-t22-f19-figures-no-plot.png` });
  await inStep(page);
});

/**
 * B0.18 T22 (R38): the plan window's title and the status bar name the level chosen in the Level
 * list, by the name the model gives it, not "Ground" whatever is chosen. The prepared model
 * `block-three-floors` (D-131 item 5): Concept > Box clicked at (15, 20), Floors 3 in Properties, Concept > Promote to > Block (the
 * block "Box", levels "Ground", "Level 1" and "Level 2", R1); then Architecture > Build > Rooms
 * and areas, and "Box, Level 1" chosen in its Level list.
 */
test("T22: the plan window and the status bar name the level chosen", async ({ page }) => {
  await openPrepared(page, "block-three-floors");
  const block = await pickBlock(page);
  const levels = await levelsOf(page, block);
  expect(levels.map((l) => l.name)).toEqual(["Ground", "Level 1", "Level 2"]);
  const plan = page.locator('[data-window="plan"]');
  const reading = plan.locator("[data-plan-level]");
  const bar = page.locator('[data-bar="status"]');

  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Architecture", exact: true }).click();
  const tool = page.locator(
    '[data-bar="tools"] [data-control="architecture.build.rooms-and-areas"]',
  );
  if ((await tool.count()) === 0) {
    await page.getByRole("button", { name: "All Build tools" }).click();
    await page
      .getByRole("dialog")
      .locator('[data-control="architecture.build.rooms-and-areas"]')
      .click();
  } else {
    await tool.click();
  }
  const list = page.locator("[data-plan] .plan-options").getByLabel("Level");
  await list.selectOption({ label: `Box, ${levels[1]?.name ?? ""}` });

  // The name of the level chosen, as the model gives it, in the window's title, its bar and the
  // status bar; "Ground" in none of them.
  const chosen = `Box, ${levels[1]?.name ?? ""}`;
  await expect(plan).toHaveAttribute("aria-label", `Plan, ${chosen}`);
  await expect(reading).toHaveText(chosen);
  await expect(bar).toContainText(`Level: ${chosen}`);
  await expect(bar).not.toContainText("Level: Ground");

  // Back to the lowest level: its name again.
  await list.selectOption({ label: `Box, ${levels[0]?.name ?? ""}` });
  await expect(plan).toHaveAttribute("aria-label", `Plan, Box, ${levels[0]?.name ?? ""}`);
  await expect(bar).toContainText(`Level: Box, ${levels[0]?.name ?? ""}`);
  await page.screenshot({ path: `${SCREENS}/b0-18-t22-level-label.png` });
  await inStep(page);
});
