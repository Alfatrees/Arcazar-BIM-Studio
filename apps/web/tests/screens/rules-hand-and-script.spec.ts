/**
 * B0.6 check V31 (R23): each rule action done once by hand in the Rules panel, and once through
 * the core's command-line script (`core-cli run-script`, the command interface the agents use),
 * on copies of one project: the prepared plot F2. The panel's actions: use TEST-C, edge roles
 * and a road width, the site facts (area class, circle rate), confirm, correct, update to
 * version 2, and another sheet in its place. The page's history is then given, command by command, to the
 * command-line script on an empty model: the two model states hash equal, and both hold the
 * same commands. Starting research is a server job, not a model command (R23's "start
 * research" stores nothing in the model; `tests/server/test_research.py`).
 *
 * Not a try-out path (R32 allow-list): it runs the core's command line beside the page.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import type { Entry } from "../../src/state/generated/core-api.js";
import { ask, openPrepared } from "../canvas.js";

const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const TEST_C = `${ROOT}tests/rules/sheets/TEST-C.json`;
const panel = (page: Page) => page.locator('[data-panel="rules"]');

async function openRules(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  if ((await panel(page).count()) === 0) {
    await page.locator('[data-bar="tools"] [data-control="site.rules.rule-sheet"]').click();
  }
  await panel(page).waitFor();
}

test("V31: the rule actions by hand in the panel and through the command-line script give one state", async ({
  page,
}) => {
  // The first run may build the command line.
  test.setTimeout(900_000);
  await openPrepared(page, "plot");
  await openRules(page);

  // The first sheet.
  await panel(page).getByLabel("Add a sheet from a file").setInputFiles(TEST_C);
  await panel(page).getByRole("button", { name: "Use TEST-C" }).click();
  await expect(panel(page).locator('.rules-sheet[data-sheet="TEST-C"]')).toHaveCount(1);
  // Edge roles and a road width (the plot's edges).
  const edge = (i: number) => panel(page).locator(`[data-edge="${String(i)}"]`);
  await edge(0).getByRole("radio", { name: "Front" }).click();
  await expect(edge(0).getByRole("radio", { name: "Front" })).toBeChecked();
  const road = panel(page).getByLabel("Edge 1: road width");
  await road.fill("12");
  await road.press("Enter");
  await expect(road).toHaveValue(/12/);
  // Site facts.
  const facts = panel(page).getByRole("region", { name: "Site facts" });
  await facts.getByRole("radio", { name: "Built-up area", exact: true }).click();
  await expect(facts.getByRole("radio", { name: "Built-up area", exact: true })).toBeChecked();
  const rate = facts.getByLabel("Circle rate, rupees per m²");
  await rate.fill("25000");
  await rate.press("Enter");
  await expect(rate).toHaveValue("25000");
  // Confirm the unverified coverage; correct the front setback from 6 m to 7.5 m.
  const coverage = panel(page).locator('[data-value="coverage.max"]');
  await coverage.locator(".rules-value-head").click();
  await coverage.getByRole("button", { name: "Confirm as read in the source" }).click();
  await expect(coverage.locator(".rules-status")).toHaveText("Confirmed");
  const front = panel(page).locator('[data-value="setback.front"]');
  await front.locator(".rules-value-head").click();
  await front.getByRole("button", { name: "Correct" }).click();
  await front.getByLabel("Corrected value").fill("7.5");
  await front.getByRole("button", { name: "Save correction" }).click();
  await expect(front.locator("[data-correction]")).toHaveCount(1);
  // Update: version 2 of the same sheet is added to the library from a second project with no
  // sheet (the library is offered only there), then the first project is opened again from the
  // project menu and the update applied from its panel.
  const v2 = JSON.parse(readFileSync(TEST_C, "utf8")) as { header: { version: string } };
  v2.header.version = "2";
  await page.getByRole("button", { name: "Switch project" }).click();
  await page.getByRole("menuitem", { name: /All projects/ }).click();
  await page.getByLabel("New project name").fill("Library");
  await page.getByRole("button", { name: "Create project" }).click();
  await page.locator("[data-shell-ready]").waitFor();
  await openRules(page);
  await panel(page)
    .getByLabel("Add a sheet from a file")
    .setInputFiles({
      name: "TEST-C-v2.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(v2)),
    });
  await expect(panel(page).getByRole("button", { name: "Use TEST-C" })).toBeVisible();
  await page.getByRole("button", { name: "Switch project" }).click();
  // Back to the first project by its name, "Plot F2" (openPrepared's plot project).
  await page.getByRole("menuitem", { name: /Plot F2/ }).click();
  await page.locator("[data-plan][data-ready]").waitFor();
  await openRules(page);
  await panel(page).getByRole("button", { name: "See the update to version 2" }).click();
  await panel(page).getByRole("button", { name: "Apply the update" }).click();
  await expect(panel(page).locator(".rules-sheet")).toContainText("Version 2.");
  // Another sheet in its place (B0.20: no control detaches a sheet, D-164).
  await panel(page).getByRole("button", { name: "Change authority or use" }).click();
  await panel(page)
    .getByLabel("Add a sheet from a file")
    .setInputFiles(`${ROOT}tests/rules/sheets/TEST-A.json`);
  await panel(page).getByRole("button", { name: "Use TEST-A" }).click();
  await expect(panel(page).locator('.rules-sheet[data-sheet="TEST-A"]')).toHaveCount(1);

  // The page's state and history.
  const history = await ask<Entry[]>(page, "history", { from: 1, limit: 1000 });
  const commands = history.filter((e) => e.kind === "command").map((e) => e.command);
  const names = commands.map((c) => c?.name);
  for (const name of [
    "rules.attach",
    "site.set_edge",
    "rules.set_facts",
    "rules.confirm",
    "rules.correct",
    "rules.update",
    "rules.govern",
  ]) {
    expect(names, name).toContain(name);
  }
  const byHand = await page.evaluate(() => window.arcazar?.stateHash());

  // The same commands through the command-line script, on an empty model.
  const dir = `${ROOT}apps/web/test-results/v31`;
  mkdirSync(dir, { recursive: true });
  const script = `${dir}/script.json`;
  writeFileSync(
    script,
    JSON.stringify({
      source: "B0.6 V31: the history of the panel's actions on the prepared plot F2",
      author: { person: "0193d0000000700080000000000000ff" },
      time_start: 1798243200000,
      time_step: 1000,
      steps: commands.map((command) => ({ op: "apply", command })),
    }),
  );
  const out = execFileSync(
    "cargo",
    ["run", "--locked", "-q", "-p", "core-cli", "--", "run-script", script],
    { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 24 },
  );
  const answer = JSON.parse(out) as { ok?: { state_hash: string; steps: number } };
  expect(answer.ok?.steps).toBe(commands.length);
  expect(answer.ok?.state_hash).toBe(byHand);
});
