/**
 * B0.6 module J, `web.rules`: the Rules panel, the envelope on the plan and in 3D, the limits on
 * the figures card (checks V16, V29 and V30). V30's switch for one account and for everyone is
 * the server's (`tests/server/test_switches.py`) and is read by `shell/switches.ts`
 * (`switches.test.ts`); here the module's session switch shows the screen without it.
 *
 * Every set-up is made through the screen (B0.18 R32): the plot F2 (30 by 40 m, corners (0, 0),
 * (30, 0), (30, 40), (0, 40), edge 1 along y = 0) is the prepared model `plot`, typed on screen
 * by `record-fixtures.ts`; the block is Concept > Box clicked at (15, 20), 10 by 10 m, Floors 4,
 * promoted to a block with 3 m floors (`blockOnScreen`): x 10 to 20, y 15 to 25, 12 m high.
 * The sheet is `tests/rules/sheets/TEST-C.json`, added with "Add a sheet from a file" and
 * attached in the panel. TEST-C (specification 8.1) is TEST-A with its coverage value
 * unverified: front setback 6 m, rear 3 m, sides 3 m, floor area ratio 1.5, coverage 0.4,
 * height 15 m.
 *
 * Worked by hand (specification table 8.4, test site F2): edge 1 front (road 12 m) and edge 3
 * rear, so the envelope runs x 3 to 27 and y 6 to 37: 24 × 31 = 744 m². Coverage limit 0.4 ×
 * 1200 = 480 m², used 10 × 10 = 100 m². Built-up limit 1.5 × 1200 = 1800 m², used 100 × 4 =
 * 400 m². Height limit 15 m, used 4 × 3 = 12 m. Coverage is the only result that used the
 * unverified value, so it alone carries the mark, on the plan, in the panel and on the figures
 * card (V16).
 *
 * Dragged with Select from (15, 20) to (15, 8), the block runs y 3 to 13: 10 × 3 = 30 m² lie
 * below y 6, outside the envelope. It is kept as drawn (R5).
 */
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { ask, blockOnScreen, drag, openPrepared, screenOf, useTool } from "../canvas.js";

const TEST_C = fileURLToPath(
  new URL("../../../../tests/rules/sheets/TEST-C.json", import.meta.url),
);
const TOLERANCE = 0.01;

const panel = (page: Page) => page.locator('[data-panel="rules"]');

/** Site > Rules > Rule sheet: opens the Rules panel. */
async function openRules(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  await page.locator('[data-bar="tools"] [data-control="site.rules.rule-sheet"]').click();
  await expect(panel(page)).toBeVisible();
}

/** Adds TEST-C from its file, attaches it, and sets edge 1 front (road 12 m) and edge 3 rear. */
async function attachTestC(page: Page): Promise<void> {
  await openRules(page);
  await panel(page).getByLabel("Add a sheet from a file").setInputFiles(TEST_C);
  await panel(page).getByRole("button", { name: "Attach TEST-C" }).click();
  await expect(panel(page).locator('[data-sheet="TEST-C"]')).toBeVisible();
  const edge = (i: number) => panel(page).locator(`[data-edge="${String(i)}"]`);
  await edge(0).getByRole("radio", { name: "Front" }).click();
  await expect(edge(0).getByRole("radio", { name: "Front" })).toBeChecked();
  const road = panel(page).getByLabel("Edge 1: road width");
  await road.fill("12");
  await road.press("Enter");
  await expect(road).toHaveValue(/12/);
  await edge(2).getByRole("radio", { name: "Rear" }).click();
  await expect(edge(2).getByRole("radio", { name: "Rear" })).toBeChecked();
  await expect
    .poll(async () =>
      Number(await panel(page).locator("[data-envelope-area]").getAttribute("data-envelope-area")),
    )
    .toBeCloseTo(744, 2);
}

test("V16: the sheet attached, the edges set, the marks on the plan, the panel and the figures card", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await blockOnScreen(page, [15, 20], 4);
  await attachTestC(page);

  // The limits in the panel, as the core gave them (hand values above).
  const limit = (name: string) => panel(page).locator(`[data-limit="${name}"]`);
  await expect(limit("coverage")).toHaveAttribute("data-outcome", "pass");
  await expect(limit("coverage").locator(".rules-mark")).toHaveText("unverified");
  for (const name of ["far", "height"]) {
    await expect(limit(name)).toHaveAttribute("data-outcome", "pass");
    await expect(limit(name).locator(".rules-mark")).toHaveCount(0);
  }
  const results = await ask<{
    check: { coverage: { used: number; limit: number }; far: { used: number; base: number } };
  }>(page, "rules.results", {});
  expect(Math.abs(results.check.coverage.used - 100)).toBeLessThan(TOLERANCE);
  expect(Math.abs(results.check.coverage.limit - 480)).toBeLessThan(TOLERANCE);
  expect(Math.abs(results.check.far.used - 400)).toBeLessThan(TOLERANCE);
  expect(Math.abs(results.check.far.base - 1800)).toBeLessThan(TOLERANCE);

  // The value list: coverage unverified, with its source and how sure it is.
  await expect(panel(page).locator("[data-unverified-count]")).toHaveAttribute(
    "data-unverified-count",
    "1",
  );
  const coverage = panel(page).locator('[data-value="coverage.max"]');
  await expect(coverage).toHaveAttribute("data-unverified", "true");

  // The plan: the envelope drawn, and its label names the unverified result.
  const label = page.locator("[data-plan] [data-envelope-label]");
  await expect(page.locator("[data-plan] [data-envelope]")).toHaveCount(1);
  await expect(label).toContainText("Unverified: Ground coverage");

  // The figures card: the limits under the figures, coverage marked.
  await page.getByRole("tab", { name: "Analyze", exact: true }).click();
  await page.locator('[data-bar="tools"] [data-control="analyze.analyze.figures"]').click();
  const card = page.locator('[data-panel="figures"]');
  await expect(card.locator('[data-limit="coverage"] .rules-mark')).toHaveText(/unverified/);
  await expect(card.locator('[data-limit="height"] .rules-mark')).toHaveCount(0);
  // The card stays whole above the status bar with the Rules panel open.
  const cardBox = await card.boundingBox();
  const barBox = await page.locator('[data-bar="status"]').boundingBox();
  expect((cardBox?.y ?? 0) + (cardBox?.height ?? 0)).toBeLessThanOrEqual(barBox?.y ?? 0);
  await card.screenshot({ path: "test-results/rules-v16-figures-card.png" });

  // The 3D window draws the envelope over the model.
  await expect(page.locator('[data-window="3d"] [data-view3d]')).toHaveAttribute(
    "data-overlays",
    "envelope",
  );

  await page.screenshot({ path: "test-results/rules-v16-marks.png" });

  // Confirmed as read in the source (R8): the mark goes; undone, it comes back.
  await coverage.locator(".rules-value-head").click();
  await expect(coverage).toContainText("Source and clause recorded, not yet checked by a person");
  await coverage.getByRole("button", { name: "Confirm as read in the source" }).click();
  await expect(coverage).not.toHaveAttribute("data-unverified", "true");
  await expect(label).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(coverage).toHaveAttribute("data-unverified", "true");
  await expect(label).toContainText("Unverified: Ground coverage");
});

test("R5 and R13: a block dragged outside the envelope is marked and kept as drawn", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  const block = await blockOnScreen(page, [15, 20], 4);
  await attachTestC(page);
  await useTool(page, "Select");
  await drag(page, await screenOf(page, [15, 20]), await screenOf(page, [15, 8]));
  await expect(page.locator("[data-plan] [data-envelope-label]")).toContainText(
    "A block reaches outside",
  );
  // 10 × 3 = 30 m² below y 6 (hand value above).
  await expect
    .poll(async () =>
      Number(await panel(page).locator("[data-outside]").getAttribute("data-outside")),
    )
    .toBeCloseTo(30, 2);
  // Kept as drawn: the block is where it was dropped, nothing refused.
  const o = await ask<{ id: string }>(page, "object", { id: block });
  expect(o.id).toBe(block);
});

test("V29: the panel made to throw shows the fault, and the rest of the screen works", async ({
  page,
}) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("arcazar.plant", "web.rules.panel");
  });
  await openPrepared(page, "plot");
  await openRules(page);
  const fault = panel(page).locator('[data-fault="web.rules.failed"]');
  await expect(fault).toContainText("This panel stopped working");
  await expect(fault).toContainText("A fault planted by a test.");
  await expect(fault.getByRole("button", { name: /Report/ })).toBeVisible();
  // A box can still be drawn, and Properties still shows it.
  await blockOnScreen(page, [15, 20], 2);
  await expect(page.locator('[data-panel="properties"]')).toBeVisible();
});

test("V30: Rules switched off for the session, and on again", async ({ page }) => {
  await page.addInitScript(() => {
    // Only on the first load: the test sets the switch itself, then reloads.
    if (sessionStorage.getItem("arcazar.off") === null) sessionStorage.setItem("arcazar.off", "");
  });
  await openPrepared(page, "plot");
  await blockOnScreen(page, [15, 20], 4);
  await attachTestC(page);
  const envelope = page.locator("[data-plan] [data-envelope]");
  await expect(envelope).toHaveCount(1);
  const control = page.locator('[data-control="site.rules.rule-sheet"]');

  await page.evaluate(() => {
    sessionStorage.setItem("arcazar.off", "web.rules");
  });
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  await expect(control).toHaveCount(0);
  await expect(panel(page)).toHaveCount(0);
  await expect(envelope).toHaveCount(0);
  await expect(page.locator('[data-window="3d"] [data-view3d]')).toHaveAttribute(
    "data-overlays",
    "",
  );
  // Drawing still works.
  await blockOnScreen(page, [15, 32], 1, { width: "4 m", depth: "4 m" });

  await page.evaluate(() => {
    sessionStorage.setItem("arcazar.off", "");
  });
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
  await expect(envelope).toHaveCount(1);
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  await expect(control).toHaveCount(1);
});
