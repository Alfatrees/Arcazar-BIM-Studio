/**
 * B0.8 check V22, the screen's half (R22): reports switched off for the signed-in account
 * through the server's settings (`ARCAZAR_MODULES_OFF_ACCOUNTS`, set here by the harness's
 * `/dev/modules-off?module=web.reports`, which no screen offers), read by the page when the
 * project opens (`GET /switches`). The panel says reports are off in place of its button, and
 * editing goes on; switched on again, the button returns. Not a try-out path: the switch is the
 * operator's (R32 allow-list). The server's half, for one account and for everyone, is
 * `tests/reports/test_service.py`.
 *
 * Set-up through the screen: the prepared plot F2, a box at (15, 20), Floors 4, promoted to a
 * block.
 */
import { expect, test, type Page } from "@playwright/test";
import { blockOnScreen, openPrepared, property } from "../canvas.js";

const panel = (page: Page) => page.locator('[data-panel="reports"]');

/** Analyze > Report: opens the Reports panel. */
async function openReports(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Analyze", exact: true }).click();
  await page.locator('[data-bar="tools"] [data-control="analyze.analyze.report"]').click();
  await expect(panel(page)).toBeVisible();
}

async function reopen(page: Page): Promise<void> {
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
}

test("V22: reports switched off for the account say so in place of the button, and on again", async ({
  page,
}) => {
  const who = await openPrepared(page, "plot");
  await blockOnScreen(page, [15, 20], 4);
  const off = await page.request.post("/dev/modules-off?module=web.reports", {
    headers: who.headers,
  });
  expect(off.status(), await off.text()).toBe(200);
  await reopen(page);
  await openReports(page);
  await expect(panel(page).locator("[data-reports-off]")).toHaveText(
    "Reports are switched off for this account.",
  );
  await expect(panel(page).getByRole("button", { name: "Make report" })).toHaveCount(0);
  // Editing goes on.
  await page.keyboard.press("Escape");
  await blockOnScreen(page, [15, 32], 1, { width: "4 m", depth: "4 m" });
  await property(page, "Width").fill("5");
  await property(page, "Width").press("Enter");
  await expect(property(page, "Width")).toHaveValue(/5/);
  await page.screenshot({ path: "test-results/reports-v22-off.png" });

  const on = await page.request.post("/dev/modules-on?module=web.reports", {
    headers: who.headers,
  });
  expect(on.status(), await on.text()).toBe(200);
  await reopen(page);
  await openReports(page);
  await expect(panel(page).getByRole("button", { name: "Make report" })).toBeVisible();
});
