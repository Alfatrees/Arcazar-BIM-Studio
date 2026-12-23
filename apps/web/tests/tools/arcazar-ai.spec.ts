/**
 * B0.7 check V12 (R11, R12, R29): the Arcazar AI panel, through the screen alone, on the scripted
 * test model of the harness (`tests/web/server/model.json`), which the panel names as such.
 *
 * Set-up: the prepared plot F2 (30 by 40 m) with TEST-A attached and edge 1 marked as the front, on
 * a 12 m road, in the Rules panel. TEST-A allows a floor area ratio of 1.5: 1.5 x 1,200 m2 = 1,800 m2.
 */
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { ask, blockOnScreen, openPrepared, property } from "../canvas.js";
import { inStep } from "../session.js";
import { SCREENS } from "../workspace.js";

const SHEET = fileURLToPath(new URL("../../../../tests/rules/sheets/TEST-A.json", import.meta.url));
const panel = (page: Page) => page.locator('[data-panel="ai"]');
const run = (page: Page) => panel(page).locator("[data-run]");
const cards = (page: Page) => panel(page).locator("[data-option-of]");
const count = async (page: Page) => (await ask<unknown[]>(page, "children", { id: "site" })).length;

async function attachSheet(page: Page): Promise<void> {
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

test("V12: massing options are made side by side, compared, and one is kept", async ({ page }) => {
  test.setTimeout(180_000);
  await openPrepared(page, "plot");
  await attachSheet(page);
  const before = await count(page);
  await expect(panel(page)).toContainText("Test model.");
  await panel(page).getByRole("button", { name: "Massing options" }).click();
  await panel(page).getByRole("button", { name: "Make the options" }).click();
  await expect(run(page)).toHaveAttribute("data-state", "running");
  await expect(run(page)).toHaveAttribute("data-state", "waiting", { timeout: 120_000 });
  await expect(cards(page)).toHaveCount(2);
  // Each option: its picture, and figures that keep what the sheet allows.
  for (const [i, elements] of ["1", "2"].entries()) {
    const card = cards(page).nth(i);
    await expect(card.locator("svg polygon").first()).toBeVisible();
    await expect(card.locator("dl div", { hasText: "Elements" }).locator("dd")).toHaveText(
      elements,
    );
  }
  // Nothing on the screen changed: every agent works on an option of its own.
  expect(await count(page)).toBe(before);
  await page.screenshot({ path: `${SCREENS}/arcazar-ai-options.png` });

  await cards(page)
    .nth(1)
    .getByRole("button", { name: /^Keep / })
    .click();
  const confirm = panel(page).getByRole("button", { name: "Keep it all the same" });
  // Kept at once, the project opens again and the panel lists the run as kept.
  const kept = panel(page).getByRole("list", { name: "Earlier work" }).getByText(/Kept/);
  await expect(confirm.or(kept)).toBeVisible();
  if (await confirm.isVisible()) await confirm.click();
  // The page opens again on the option that was kept, with its two elements.
  await expect.poll(() => count(page).catch(() => -1), { timeout: 30_000 }).toBe(before + 2);
  await expect(kept).toBeVisible();
  await page.screenshot({ path: `${SCREENS}/arcazar-ai-kept.png` });

  // Keep is taken back: the earlier design stands again, and the options wait as before.
  await panel(page).getByRole("button", { name: "Go back to the earlier option" }).click();
  await expect.poll(() => count(page).catch(() => -1), { timeout: 30_000 }).toBe(before);
  await expect(run(page)).toHaveAttribute("data-state", "waiting");
  await expect(cards(page).getByRole("button", { name: /^Keep / })).toHaveCount(2);
  await page.screenshot({ path: `${SCREENS}/arcazar-ai-back.png` });
});

test("a start that cannot work says at once what is missing", async ({ page }) => {
  await openPrepared(page, "plot");
  await panel(page).getByRole("button", { name: "Massing options" }).click();
  await panel(page).getByRole("button", { name: "Make the options" }).click();
  await expect(panel(page).getByRole("alert")).toHaveText("No bye-law governs this project yet");
  await expect(run(page)).toHaveCount(0);
  await attachSheet(page);
  await blockOnScreen(page, [15, 20], 2);
  await inStep(page);
  await panel(page).getByRole("button", { name: "Make the options" }).click();
  await expect(panel(page).getByRole("alert")).toHaveText(
    "The site already has elements. Delete them first: this work needs an empty site.",
  );
  await expect(run(page)).toHaveCount(0);
});

test("broken rules are listed with their figures, and an odd design is pointed out", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await attachSheet(page);
  await blockOnScreen(page, [15, 20], 2, { width: "20", depth: "20" });
  for (const [name, value, taken] of [
    ["Floors", "7", "7"],
    ["Floor-to-floor height", "2.4", "2.400 m"],
  ] as const) {
    await property(page, name).fill(value);
    await property(page, name).press("Enter");
    await expect(property(page, name)).toHaveValue(taken);
  }
  await expect(page.locator('[data-panel="rules"]')).toContainText("16.80 m of 15.00 m");
  await inStep(page);
  // 7 floors of 2.40 m are 16.80 m, over the 15 m of TEST-A; 7 x 400 = 2,800 m2 of 1,800.
  await panel(page).getByRole("button", { name: "Broken rules" }).click();
  await expect(run(page)).toHaveAttribute("data-state", "finished", { timeout: 60_000 });
  await expect(run(page).locator("[data-finding]")).toHaveText([
    "Floor area ratio is over the limit: 2,800.00 m², and 1,800.00 m² is allowed (clause T-far.base)",
    "Height is over the limit: 16.80 m, and 15.00 m is allowed (clause T-height.max)",
  ]);
  await expect(run(page).locator("[data-odd]")).toHaveText(
    "Look at this: Box has floors 2.40 m high; below 2.75 m is unusually low.",
  );
  await page.screenshot({ path: `${SCREENS}/arcazar-ai-findings.png` });
});

test("V12: a request in words goes to the supervisor; discarding leaves the model as it was", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openPrepared(page, "plot");
  await attachSheet(page);
  const before = await count(page);
  await panel(page).getByLabel("Ask Arcazar AI").fill("Show me two massings");
  await panel(page).getByRole("button", { name: "Send" }).click();
  await expect(run(page)).toHaveAttribute("data-state", "waiting", { timeout: 120_000 });
  await expect(run(page)).toContainText("Show me two massings");
  await expect(cards(page).first()).toContainText("Recommended");
  await panel(page).getByRole("button", { name: "Discard all" }).click();
  await expect(run(page)).toHaveAttribute("data-state", "discarded");
  await expect(cards(page).getByRole("button", { name: /^Keep / })).toHaveCount(0);
  expect(await count(page)).toBe(before);

  // What each agent did, and when, is in its log.
  await panel(page).getByRole("tab", { name: "Log" }).click();
  await expect(panel(page).locator('[data-tool="team.assign"]')).toHaveCount(1);
  await panel(page).getByLabel("Agent").selectOption({ label: "Massing designer" });
  await expect(panel(page).locator('[data-tool="massing.apply"]')).toHaveCount(2);
});

test("V12: a run can be stopped", async ({ page }) => {
  await openPrepared(page, "plot");
  await attachSheet(page);
  await panel(page).getByRole("button", { name: "Massing options" }).click();
  await panel(page).getByRole("button", { name: "Make the options" }).click();
  await panel(page).getByRole("button", { name: "Stop", exact: true }).click();
  await expect(run(page)).toHaveAttribute("data-state", "stopped", { timeout: 60_000 });
});

test("V12: a person adds an agent, switches it off, and changes it", async ({ page }) => {
  await openPrepared(page, "plot");
  await panel(page).getByRole("tab", { name: "Team" }).click();
  const agents = panel(page).getByRole("list", { name: "Agents" });
  for (const name of ["Supervisor", "Massing designer", "Rule verifier", "Quality checker"]) {
    await expect(agents).toContainText(name);
  }
  await panel(page).getByRole("button", { name: "Add an agent" }).click();
  await panel(page).getByRole("button", { name: "Save agent" }).click();
  await expect(panel(page).getByRole("alert")).toHaveText(
    "Give a name, what it is for, and at least one tool.",
  );
  await panel(page).getByLabel("Name").fill("Floor counter");
  await panel(page).getByLabel("What it is for").fill("Tells how many floors each element has.");
  await panel(page)
    .getByRole("checkbox", { name: /^children/ })
    .check();
  await panel(page).getByRole("button", { name: "Save agent" }).click();
  const made = agents.locator("li", { hasText: "Floor counter" });
  await expect(made).toHaveAttribute("data-enabled", "true");
  await made.getByRole("button", { name: /Floor counter/ }).click();
  await expect(made.locator("[data-method]")).toContainText("How it works: Read what you need");
  await made.getByRole("button", { name: "Switch off" }).click();
  await expect(made).toHaveAttribute("data-enabled", "false");
  await made.getByRole("button", { name: "Change", exact: true }).click();
  await panel(page).getByLabel("Name").fill("Floor teller");
  await panel(page).getByRole("button", { name: "Save agent" }).click();
  await expect(agents).toContainText("Floor teller");
  await page.screenshot({ path: `${SCREENS}/arcazar-ai-team.png` });
});
