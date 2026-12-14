/**
 * B0.18 script A (section 8), walked on screen (R33). This file starts with check V14 (R18,
 * fault 14): creating a project on the projects page opens it. Only the screen is used.
 */
import { expect, test } from "@playwright/test";
import { newPerson, signInByScreen } from "./session.js";

test("V14: creating a project on the projects page opens its workspace, with no other click", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInByScreen(page, newPerson("a1"));
  await page.getByLabel("New project name").fill("A1 house");
  await page.getByRole("button", { name: "Create project" }).click();
  // No other click: the workspace of the project just made, its name in the top bar.
  await expect(page).toHaveURL(/\/projects\/[0-9a-f]{32}$/);
  await expect(page.locator("[data-shell-ready]")).toBeVisible();
  await expect(page.getByRole("button", { name: "Switch project" })).toContainText("A1 house");
  await page.screenshot({ path: "../../docs/specs/B0/logs/evidence/B0.18/T16-V14-opened.png" });
});
