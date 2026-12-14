/**
 * B0.5 check V23 (R24): the Project browser opens a view as a tab in the status bar; closing the
 * tab closes the view. Also the rest of T20: the Layers tree shows and hides what is drawn
 * (display only, D-043), and the Figures panel shows the core's site figures (R10).
 */
import { expect, test } from "@playwright/test";
import { apply, ask, openPlan, showFigures } from "./canvas.js";
import { inStep } from "./session.js";
import { SCREENS } from "./workspace.js";

test("V23: a view opened from the browser and its tab appear and disappear together", async ({
  page,
}) => {
  await openPlan(page);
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
  const elevations = browser.getByRole("button", { name: /^Elevations/ });
  await expect(elevations).toHaveAttribute("aria-disabled", "true");
  await expect(elevations).toHaveAttribute("data-phase", "B3");
  const sections = browser.getByRole("button", { name: /^Sections/ });
  await expect(sections).toHaveAttribute("data-phase", "B3");
});

test("T20: Layers show and hide what the plan and 3D draw; solo, set and all", async ({ page }) => {
  await openPlan(page);
  await apply(page, {
    name: "sketch.add",
    version: 1,
    args: {
      id: "0193b5000000700080000000000008a1",
      parent: "site",
      label: "Box",
      shape: { box: { centre: [15, 20], width: 10, depth: 20, rotation: 0 } },
    },
  });
  await apply(page, {
    name: "sketch.add",
    version: 1,
    args: {
      id: "0193b5000000700080000000000008a2",
      parent: "site",
      label: "Free shape",
      shape: {
        free: {
          outline: [
            [0, 0, 0],
            [10, 0, 0],
            [0, 10, 0],
          ],
        },
      },
    },
  });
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
  await expect(page.locator('[data-label-for="0193b5000000700080000000000008a1"]')).toHaveCount(0);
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
  await expect(layers.getByRole("button", { name: /^Architecture/ })).toHaveAttribute(
    "data-phase",
    "B2",
  );
  await page.screenshot({ path: `${SCREENS}/panels-layers-dark.png` });
});

test("T20 (R10): Figures shows the core's five figures, live", async ({ page }) => {
  await openPlan(page);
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
  await apply(page, {
    name: "sketch.add",
    version: 1,
    args: {
      id: "0193b5000000700080000000000008b1",
      parent: "site",
      label: "Box",
      shape: {
        box: { centre: [10, 10], width: 10, depth: 12, rotation: 0, floors: 5, floor_height: 3 },
      },
    },
  });
  await expect(fig("footprint_area")).toHaveText("120.00 m²");
  await expect(fig("built_up_area")).toHaveText("600.00 m²");
  await expect(fig("ground_coverage")).toHaveText("0.10");
  await expect(fig("far_achieved")).toHaveText("0.50");
  await page.screenshot({ path: `${SCREENS}/panels-figures-dark.png` });
});
