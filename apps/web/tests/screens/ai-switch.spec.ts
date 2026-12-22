/**
 * B0.7 check V21, the screen's half (R25, D-076): Arcazar AI switched off for the signed-in
 * account, and Arcazar AI broken by a planted fault. Either way its place says so in plain words
 * and editing goes on. Not a try-out path: the switch is the operator's and the fault is planted
 * (R32 allow-list).
 */
import { expect, test, type Page } from "@playwright/test";
import { blockOnScreen, openPrepared, property } from "../canvas.js";

const panel = (page: Page) => page.locator('[data-panel="ai"]');

async function editingGoesOn(page: Page): Promise<void> {
  await blockOnScreen(page, [15, 20], 4);
  await property(page, "Width").fill("5");
  await property(page, "Width").press("Enter");
  await expect(property(page, "Width")).toHaveValue(/5/);
}

test("V21: Arcazar AI switched off for the account says so, and editing goes on", async ({
  page,
}) => {
  const who = await openPrepared(page, "plot");
  const off = await page.request.post("/dev/modules-off?module=web.chat", { headers: who.headers });
  expect(off.status(), await off.text()).toBe(200);
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
  await expect(panel(page).locator("[data-ai-off]")).toHaveText(
    "Arcazar AI is switched off for this account.",
  );
  await expect(panel(page).getByLabel("Ask Arcazar AI")).toHaveCount(0);
  await editingGoesOn(page);
});

test("V21: a fault in the panel stays in the panel, and editing goes on", async ({ page }) => {
  await openPrepared(page, "plot");
  await page.evaluate(() => {
    sessionStorage.setItem("arcazar.plant", "web.chat.panel");
  });
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
  await expect(panel(page)).toContainText("This panel stopped working.");
  await editingGoesOn(page);
});
