/**
 * B0.5 check V22: the three themes and the two visual styles switch at once, survive a reload,
 * and pass a text contrast of 4.5 to 1 (R23, R15).
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { bothWindows, chooseTheme, openWorkspace, SCREENS } from "../workspace.js";

// Ground colours of the approved screens (docs/design/workspace-reference/, palettes dark,
// light and wire): dark #1A1A1A, light #E3E3E0; wireframe keeps the dark interface.
const THEMES = [
  { name: "Dark", id: "dark", ground: "rgb(26, 26, 26)", accent: "rgb(60, 203, 143)" },
  { name: "Light", id: "light", ground: "rgb(227, 227, 224)", accent: "rgb(26, 127, 86)" },
  { name: "Wireframe", id: "wireframe", ground: "rgb(26, 26, 26)", accent: "rgb(60, 203, 143)" },
] as const;

for (const theme of THEMES) {
  test(`the ${theme.name} theme switches at once, survives a reload and passes contrast`, async ({
    page,
  }) => {
    await openWorkspace(page);
    await chooseTheme(page, theme.name);
    const ground = () =>
      page.locator("[data-shell-ready]").evaluate((e) => getComputedStyle(e).backgroundColor);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme.id);
    expect(await ground()).toBe(theme.ground);
    await page.reload();
    await page.locator("[data-shell-ready]").waitFor();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme.id);
    expect(await ground()).toBe(theme.ground);
    // B0.18 (D-125 item 3): Figures starts closed; its button opens it and is lit.
    await page.getByRole("button", { name: "Figures panel" }).click();
    await page.mouse.move(700, 500);
    const accent = await page
      .getByRole("button", { name: "Figures panel" })
      .locator("[data-underline]")
      .evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(accent).toBe(theme.accent);
    const result = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(result.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" ")))).toEqual([]);
    await page.screenshot({ path: `${SCREENS}/workspace-${theme.id}.png` });
  });
}

test("each window's visual style switches between shaded and wireframe and is remembered", async ({
  page,
}) => {
  await openWorkspace(page);
  await bothWindows(page);
  const plan = page.locator('[data-window="plan"]');
  const threeD = page.locator('[data-window="3d"]');
  await expect(plan).toHaveAttribute("data-style", "shaded");
  await plan.getByRole("button", { name: "Visual style: Shaded" }).click();
  await expect(plan).toHaveAttribute("data-style", "wireframe");
  await expect(threeD).toHaveAttribute("data-style", "shaded");
  await page.reload();
  await page.locator("[data-shell-ready]").waitFor();
  await bothWindows(page);
  await expect(page.locator('[data-window="plan"]')).toHaveAttribute("data-style", "wireframe");
  await expect(page.locator('[data-window="3d"]')).toHaveAttribute("data-style", "shaded");
});

test("the theme can also be chosen on the settings page, with density and reduced motion", async ({
  page,
}) => {
  await openWorkspace(page, "/settings");
  await page.getByRole("radio", { name: "Light" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("radio", { name: "Comfortable" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-density", "comfortable");
  await page.getByRole("checkbox", { name: "Reduce motion" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-reduced-motion", "true");
  await page.screenshot({ path: `${SCREENS}/settings-light.png` });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-density", "comfortable");
});
