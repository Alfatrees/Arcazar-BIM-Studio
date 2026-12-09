/**
 * Shared steps for the workspace browser tests (B0.5 module B).
 * Screenshots go to `test-results/screens/`, the folder the repository already ignores.
 */
import type { Page } from "@playwright/test";

export const SCREENS = "test-results/screens";

/** Opens the workspace at the reference size, 1440 by 900, with nothing remembered. */
export async function openWorkspace(page: Page, path = "/"): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(path);
  await page.evaluate(() => {
    localStorage.clear();
  });
  await page.reload();
  await page.locator("[data-shell-ready]").waitFor();
}

/** The height of an element in CSS pixels. */
export async function heightOf(page: Page, selector: string): Promise<number> {
  const box = await page.locator(selector).first().boundingBox();
  if (box === null) throw new Error(`${selector} is not on screen`);
  return box.height;
}

/** Chooses a theme from the top bar's theme menu. */
export async function chooseTheme(page: Page, name: "Dark" | "Light" | "Wireframe") {
  await page.locator('[data-control="top-bar.top-bar.theme"]').click();
  await page.getByRole("menuitemradio", { name }).click();
}
