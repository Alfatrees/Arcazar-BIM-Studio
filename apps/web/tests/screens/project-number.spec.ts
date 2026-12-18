/**
 * B0.13 check V24 (R26): the projects page shows each project's number, P- and four digits,
 * beside its name. A new person's account numbers its projects from 1, in the order made
 * (R15, V13), so the first is P-0001 and the second P-0002.
 */
import { expect, test } from "@playwright/test";
import { signInByScreen, newPerson } from "../session.js";

test("V24: the projects page shows P-0001 and P-0002 beside the two names", async ({ page }) => {
  await signInByScreen(page, newPerson("num"));
  for (const name of ["First house", "Second house"]) {
    await page.getByLabel("New project name").fill(name);
    await page.getByRole("button", { name: "Create project" }).click();
    // Creating a project opens it (B0.18 R18); back on the projects page it is listed.
    await expect(page.locator("[data-shell-ready]")).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("link", { name: new RegExp(name) })).toBeVisible();
  }
  await page.goto("/");
  await expect(page.getByRole("link", { name: /First house/ })).toContainText("P-0001");
  await expect(page.getByRole("link", { name: /Second house/ })).toContainText("P-0002");
  // A screen reader reads the number and the name as two words (review of T12).
  await expect(page.getByRole("link", { name: /^P-0001 First house/ })).toBeVisible();
  await page.screenshot({ path: "test-results/screens/project-numbers.png" });
});
