/** Pictures of B0.28 T3 at the five sizes, light and dark. Copied into tests/screens to run. */
import { test } from "@playwright/test";
import { ask, clickAt, openPrepared } from "../canvas.js";
import { toNewScreen } from "../workspace.js";
import type { View } from "../../src/state/generated/core-api.js";
const OUT = "../../../2026-12-25-arcazar-review/B0.28";
for (const theme of ["light", "dark"] as const)
  test(`pictures ${theme}`, async ({ page }) => {
    test.setTimeout(240_000);
    await openPrepared(page, "block-three-floors");
    await toNewScreen(page);
    const btn = page.getByRole("button", { name: /^View: / });
    const out = page.getByRole("button", { name: "Zoom out", exact: true });
    for (let i = 0; i < 4; i++) await out.click();
    await btn.click();
    await page.locator('.menu [data-choice="section"]').click();
    await page.locator('.menu [data-choice="draw-section"]').click();
    await clickAt(page, [2, 20]);
    await clickAt(page, [28, 20]);
    await page.getByRole("toolbar", { name: "Tools of Section A" }).waitFor();
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
    const all = await ask<View[]>(page, "views");
    const e = all.find((v) => v.kind === "elevation")?.key ?? "";
    for (const [w, h] of [[1440, 900], [1280, 800], [1024, 768], [820, 1180], [390, 844]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(500);
      const shot = (n: string) => page.screenshot({ path: `${OUT}/${n}-${String(w)}-${theme}.png` });
      await shot("plan-line");
      await btn.click(); await shot("menu");
      await page.locator('.menu [data-choice="elevation"]').click(); await shot("menu-elevations");
      await page.locator(`.menu [data-choice="${e}"]`).click(); await page.waitForTimeout(500); await shot("elevation");
      await btn.click(); await page.locator('.menu [data-choice="section"]').click();
      await page.locator('.menu [data-choice]').nth(1).click(); await page.waitForTimeout(500); await shot("section");
      await btn.click(); await page.locator('.menu [data-choice="plan"]').click();
    }
  });
