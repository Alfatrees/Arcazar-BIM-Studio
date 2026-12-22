/**
 * B0.5 module E: screenshots for the owner's review, in the three themes at 1440 by 900: the plan
 * with sketches, the 3D view, both side by side, and the panels. Each is compared by eye with
 * the approved screens in `docs/design/workspace-reference/`. The checks here only make sure
 * each view is drawn before its picture is taken.
 */
import { expect, test } from "@playwright/test";
import { apply, openPlan } from "../canvas.js";
import { inStep } from "../session.js";
import { bothWindows, chooseTheme, SCREENS } from "../workspace.js";

const BOX = "0193b500000070008000000000000ab1";

const add = (id: string, label: string, shape: unknown) => ({
  name: "sketch.add",
  version: 1,
  args: { id, parent: "site", label, shape },
});

for (const theme of ["Dark", "Light", "Wireframe"] as const) {
  test(`screens of the plan, the 3D view and the panels: ${theme}`, async ({ page }) => {
    await openPlan(page);
    await bothWindows(page);
    await chooseTheme(page, theme);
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
    await apply(
      page,
      add("0193b500000070008000000000000ab2", "Bubble", { bubble: { centre: [25, 35], area: 50 } }),
    );
    await apply(
      page,
      add("0193b500000070008000000000000ab3", "Free shape", {
        free: {
          outline: [
            [0, 0, 0],
            [10, 0, 0],
            [10, 5, 0],
            [6, 6, 0],
            [5, 10, 0],
            [0, 10, 0],
          ],
          floors: 2,
          floor_height: 3,
        },
      }),
    );
    await page.evaluate((id) => window.arcazar?.select(id), BOX);
    await inStep(page);
    await expect(page.locator(`[data-plan] [data-selection="${BOX}"]`)).toBeVisible();
    await expect(page.locator("[data-view3d][data-ready]")).toBeVisible();
    const name = theme.toLowerCase();
    await page.screenshot({ path: `${SCREENS}/module-e-side-by-side-${name}.png` });

    const bar = page.locator('[data-bar="status"]');
    await bar.getByRole("tab", { name: "Plan: Ground" }).click();
    await bar.getByRole("button", { name: "One window" }).click();
    await page
      .getByRole("toolbar", { name: "Plan view controls" })
      .getByRole("button", { name: "Fit" })
      .click();
    await page.screenshot({ path: `${SCREENS}/module-e-plan-${name}.png` });

    await bar.getByRole("tab", { name: "3D: South-east" }).click();
    await expect(page.locator("[data-view3d][data-ready]")).toBeVisible();
    await page.screenshot({ path: `${SCREENS}/module-e-3d-${name}.png` });

    await bar.getByRole("button", { name: "Two windows side by side" }).click();
    await page.getByRole("tab", { name: "Layers", exact: true }).click();
    await page.screenshot({ path: `${SCREENS}/module-e-panels-${name}.png` });
  });
}
