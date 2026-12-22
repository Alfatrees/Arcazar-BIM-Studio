/**
 * B0.6 check V30 (R29), the operator's switch: Rules switched off for the signed-in account
 * through the server's settings (`ARCAZAR_MODULES_OFF_ACCOUNTS`, set here by the harness's
 * `/dev/modules-off`, which no screen offers), read by the page when the project opens
 * (`GET /switches`). With Rules off: no panel, no envelope, no Rules controls; drawing, editing
 * and the planning checks work. Switched on again, both return. Not a try-out path: the switch
 * is the operator's, never a person's on screen (R32 allow-list).
 *
 * The switch for everyone takes the same path in the page (one list from `GET /switches`); the
 * server's part of it is `tests/server/test_switches.py`. It is not switched here, because the
 * browser tests share one server and other tests run beside this one.
 *
 * Set-up through the screen: the prepared plot F2; a box at (15, 20), Floors 4, promoted to a
 * block; TEST-C added from its file and attached; edge 1 front (road 12 m), edge 3 rear.
 */
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { ask, blockOnScreen, levelsOf, openPrepared, property } from "../canvas.js";
import { bothWindows } from "../workspace.js";

const TEST_C = fileURLToPath(
  new URL("../../../../tests/rules/sheets/TEST-C.json", import.meta.url),
);
const panel = (page: Page) => page.locator('[data-panel="rules"]');

async function useTestC(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  await page.locator('[data-bar="tools"] [data-control="site.rules.rule-sheet"]').click();
  await panel(page).getByLabel("Add a sheet from a file").setInputFiles(TEST_C);
  await panel(page).getByRole("button", { name: "Use TEST-C" }).click();
  const edge = (i: number) => panel(page).locator(`[data-edge="${String(i)}"]`);
  await edge(0).getByRole("radio", { name: "Front" }).click();
  await expect(edge(0).getByRole("radio", { name: "Front" })).toBeChecked();
  const road = panel(page).getByLabel("Edge 1: road width");
  await road.fill("12");
  await road.press("Enter");
  await expect(road).toHaveValue(/12/);
  await edge(2).getByRole("radio", { name: "Rear" }).click();
  await expect(page.locator("[data-plan] [data-envelope]")).toHaveCount(1);
}

async function reopen(page: Page): Promise<void> {
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
  await page.getByRole("tab", { name: "Site", exact: true }).click();
}

test("V30: Rules switched off for the account by the operator, and on again", async ({ page }) => {
  const who = await openPrepared(page, "plot");
  await bothWindows(page);
  const block = await blockOnScreen(page, [15, 20], 4);
  await useTestC(page);
  const envelope = page.locator("[data-plan] [data-envelope]");
  const control = page.locator('[data-control="site.rules.rule-sheet"]');

  const off = await page.request.post("/dev/modules-off", { headers: who.headers });
  expect(off.status(), await off.text()).toBe(200);
  await reopen(page);
  await bothWindows(page);
  await expect(control).toHaveCount(0);
  await expect(panel(page)).toHaveCount(0);
  await expect(envelope).toHaveCount(0);
  await expect(page.locator('[data-window="3d"] [data-view3d]')).toHaveAttribute(
    "data-overlays",
    "",
  );
  // Drawing works: a second box.
  await blockOnScreen(page, [15, 32], 1, { width: "4 m", depth: "4 m" });
  // Editing works: the new box's width typed in Properties.
  await property(page, "Width").fill("5");
  await property(page, "Width").press("Enter");
  await expect(property(page, "Width")).toHaveValue(/5/);
  // The planning checks work: the core answers them for the first block's ground level.
  const ground = (await levelsOf(page, block))[0];
  expect(ground?.name).toBe("Ground");
  const findings = await ask<unknown[]>(page, "layout.check", { layout: ground?.id });
  expect(Array.isArray(findings)).toBe(true);

  const on = await page.request.post("/dev/modules-on", { headers: who.headers });
  expect(on.status(), await on.text()).toBe(200);
  await reopen(page);
  await bothWindows(page);
  await expect(control).toHaveCount(1);
  await expect(envelope).toHaveCount(1);
});
