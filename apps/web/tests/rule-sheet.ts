/**
 * A prepared plot with a bye-law and a front, set up in the Rules panel through the screen: what
 * Arcazar AI needs before it starts (B0.7 R33).
 */
import { fileURLToPath } from "node:url";
import { expect, type Page } from "@playwright/test";
import { inStep } from "./session.js";

const SHEET = fileURLToPath(new URL("../../../tests/rules/sheets/TEST-A.json", import.meta.url));

/** Attaches TEST-A and marks edge 1 as the front, on a 12 m road. */
export async function attachSheet(page: Page): Promise<void> {
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  await page.locator('[data-bar="tools"] [data-control="site.rules.rule-sheet"]').click();
  const rules = page.locator('[data-panel="rules"]');
  await rules.getByLabel("Add a sheet from a file").setInputFiles(SHEET);
  await rules.getByRole("button", { name: "Use TEST-A" }).click();
  await expect(rules.locator('.rules-sheet[data-sheet="TEST-A"]')).toHaveCount(1);
  // B0.22 R1: no agent designs before an edge is marked as facing the road.
  const road = rules.getByLabel("Edge 1: road width");
  await road.fill("12");
  await road.press("Enter");
  await expect(road).toHaveValue(/12/);
  await rules.locator('[data-edge="0"]').getByRole("radio", { name: "Front" }).click();
  await expect(rules.locator("[data-envelope-area]")).toBeVisible();
  await inStep(page);
}

/** The two massings of the test model made and the first of them kept, on a plot with its sheet:
 * the open design then holds an agent's change. */
export async function keepAnOption(page: Page): Promise<void> {
  const ai = page.locator('[data-panel="ai"]');
  await ai.getByRole("button", { name: "Massing options" }).click();
  await ai.getByRole("button", { name: "Make the options" }).click();
  const run = ai.locator("[data-run]");
  await expect(run).toHaveAttribute("data-state", "waiting", { timeout: 120_000 });
  await ai
    .getByRole("button", { name: /^Keep / })
    .first()
    .click();
  const confirm = ai.getByRole("button", { name: "Keep it all the same" });
  const kept = ai.getByRole("list", { name: "Earlier work" }).getByText(/Kept/);
  await expect(confirm.or(kept)).toBeVisible();
  if (await confirm.isVisible()) await confirm.click();
  await expect(kept).toBeVisible({ timeout: 30_000 });
  await inStep(page);
}
