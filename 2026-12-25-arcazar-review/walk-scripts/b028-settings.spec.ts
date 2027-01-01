/** Pictures of B0.28 T4 (settings of a view) at the five sizes, light and dark. */
import { test } from "@playwright/test";
import { openPrepared } from "../canvas.js";
import { newTheme, toNewScreen } from "../workspace.js";
const OUT = "../../../2026-12-25-arcazar-review/B0.28";
for (const theme of ["Light", "Dark"] as const)
  test(`pictures ${theme}`, async ({ page }) => {
    test.setTimeout(240_000);
    await openPrepared(page, "block-three-floors");
    await toNewScreen(page);
    await newTheme(page, theme);
    const rail = page.getByRole("navigation", { name: "Panels" }).getByRole("button", { name: "Views" });
    const shelf = page.locator('[data-shelf="views"]');
    await rail.click();
    await page.screenshot({ path: `${OUT}/settings-closed-${theme}.png` });
    await shelf.getByRole("button", { name: /^Settings of / }).click();
    for (const [w, h] of [[1440, 900], [1280, 800], [1024, 768], [820, 1180], [390, 844]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(400);
      if (!(await shelf.isVisible())) {
        await page.getByRole("button", { name: "Panels", exact: true }).click();
        await page.locator('.menu [data-choice="views"]').or(page.getByRole("menuitem", { name: "Views" })).or(page.getByRole("menuitemradio", { name: "Views" })).first().click();
      }
      const shot = (n: string) => page.screenshot({ path: `${OUT}/${n}-${String(w)}-${theme}.png` });
      await shelf.getByRole("button", { name: "Level 1", exact: true }).click();
      await page.waitForTimeout(300);
      await shot("settings-top");
      await shelf.getByRole("textbox", { name: "Name of this view" }).scrollIntoViewIfNeeded();
      await shelf.getByRole("textbox", { name: "Height of the cut of this view" }).scrollIntoViewIfNeeded();
      await shot("settings");
    }
  });
