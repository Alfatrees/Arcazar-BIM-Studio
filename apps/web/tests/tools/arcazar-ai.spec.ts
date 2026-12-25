/**
 * B0.7 check V12 (R11, R12, R29): the Arcazar AI panel, through the screen alone, on the scripted
 * test model of the harness (`tests/web/server/model.json`), which the panel names as such.
 *
 * Set-up: the prepared plot F2 (30 by 40 m) with TEST-A attached and edge 1 marked as the front, on
 * a 12 m road, in the Rules panel. TEST-A allows a floor area ratio of 1.5: 1.5 x 1,200 m2 = 1,800 m2.
 */
import { expect, test, type Page } from "@playwright/test";
import {
  ask,
  blockOnScreen,
  clickAt,
  drag,
  openPrepared,
  property,
  screenOf,
  selected,
  useTool,
} from "../canvas.js";
import { attachSheet } from "../rule-sheet.js";
import { inStep } from "../session.js";
import { SCREENS } from "../workspace.js";

const panel = (page: Page) => page.locator('[data-panel="ai"]');
const run = (page: Page) => panel(page).locator("[data-run]");
const cards = (page: Page) => panel(page).locator("[data-option-of]");
const count = async (page: Page) => (await ask<unknown[]>(page, "children", { id: "site" })).length;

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

  // Kept again and worked on by hand, then taken back: Discard asks before that work is lost.
  await cards(page)
    .nth(1)
    .getByRole("button", { name: /^Keep / })
    .click();
  await expect(confirm.or(kept)).toBeVisible();
  if (await confirm.isVisible()) await confirm.click();
  await expect.poll(() => count(page).catch(() => -1), { timeout: 30_000 }).toBe(before + 2);
  await blockOnScreen(page, [4, 4], 1);
  await inStep(page);
  await panel(page).getByRole("button", { name: "Go back to the earlier option" }).click();
  await expect(run(page)).toHaveAttribute("data-state", "waiting", { timeout: 30_000 });
  await panel(page).getByRole("button", { name: "Discard all" }).click();
  const discard = panel(page).getByRole("alertdialog", { name: "Discard all?" });
  await expect(discard).toContainText("yourself. Discarded, it cannot be opened again");
  await page.screenshot({ path: `${SCREENS}/arcazar-ai-discard-asks.png` });
  await discard.getByRole("button", { name: "Cancel" }).click();
  await expect(cards(page).getByRole("button", { name: /^Keep / })).toHaveCount(2);
  await panel(page).getByRole("button", { name: "Discard all" }).click();
  await discard.getByRole("button", { name: "Discard all the same" }).click();
  await expect(run(page)).toHaveAttribute("data-state", "discarded");
});

/**
 * B0.26, review S2: Keep opens another option. A room dragged just before is stored on the option
 * it was dragged on first, and stands there when Keep is taken back. The room (12, 17) to (16, 20)
 * is dragged 1 m east, so its west side ends at x 13.
 */
test("a room dragged just before Keep stays moved on its own option (B0.26)", async ({ page }) => {
  test.setTimeout(180_000);
  await openPrepared(page, "plot");
  await attachSheet(page);
  // The options are made on an empty site; the room is drawn while they wait.
  await panel(page).getByRole("button", { name: "Massing options" }).click();
  await panel(page).getByRole("button", { name: "Make the options" }).click();
  await expect(run(page)).toHaveAttribute("data-state", "waiting", { timeout: 120_000 });
  const block = await blockOnScreen(page, [15, 20], 1);
  // Drawn as a person draws it: the Room tool, two corners.
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Architecture", exact: true }).click();
  await page
    .locator('[data-bar="tools"] [data-control="architecture.build.rooms-and-areas"]')
    .click();
  await page
    .locator("[data-plan] .plan-options")
    .getByLabel("Shape")
    .selectOption({ label: "Rectangle" });
  await clickAt(page, [12, 17]);
  await clickAt(page, [16, 20]);
  const room = await selected(page, block);
  await inStep(page);
  const west = async () => {
    const at = await ask<{ outline?: number[][] }>(page, "space", { id: room });
    return Math.min(...(at.outline ?? []).map((v) => v[0] ?? NaN));
  };
  expect(await west()).toBeCloseTo(12, 3);

  await useTool(page, "Select");
  await drag(page, await screenOf(page, [13, 17.6]), await screenOf(page, [14, 17.6]));
  const confirm = panel(page).getByRole("button", { name: "Keep it all the same" });
  const back = panel(page).getByRole("button", { name: "Go back to the earlier option" });
  // Pressed at once, Keep may say that the drag is still being saved: then it is pressed again.
  await expect(async () => {
    await cards(page)
      .first()
      .getByRole("button", { name: /^Keep / })
      .click({ timeout: 2000 });
    await expect(confirm.or(back)).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 30_000 });
  if (await confirm.isVisible()) await confirm.click();
  await back.click({ timeout: 30_000 });
  await expect(run(page)).toHaveAttribute("data-state", "waiting", { timeout: 30_000 });
  await expect.poll(() => west().catch(() => NaN), { timeout: 30_000 }).toBeCloseTo(13, 3);
});

test("a start that cannot work says at once what is missing", async ({ page }) => {
  test.setTimeout(180_000);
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
  // What stood in the way is gone, and so are the words about it once the work begins.
  // Three steps: drawn, its floors typed, made an element.
  for (let i = 0; i < 3; i += 1) {
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await inStep(page);
  }
  await expect.poll(() => count(page)).toBe(0);
  await inStep(page);
  await panel(page).getByRole("button", { name: "Make the options" }).click();
  await expect(run(page)).toHaveAttribute("data-state", "waiting", { timeout: 120_000 });
  await expect(panel(page).getByRole("alert")).toHaveCount(0);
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
    .getByRole("checkbox", { name: /^Looking at the elements/ })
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

/** B0.23 V15 (R15): the options side by side, with equal rows, the core's figures, and Keep. */
test("V15: options are compared side by side, and one is kept from there", async ({ page }) => {
  test.setTimeout(240_000);
  await openPrepared(page, "plot");
  await attachSheet(page);
  const before = await count(page);
  await panel(page).getByRole("button", { name: "Massing options" }).click();
  await panel(page).getByRole("button", { name: "Make the options" }).click();
  await expect(run(page)).toHaveAttribute("data-state", "waiting", { timeout: 120_000 });

  const compare = page.locator('[data-panel="compare"]');
  const open = panel(page).getByRole("button", { name: "Compare side by side" });
  await open.click();
  await expect(compare.locator("svg polygon").first()).toBeVisible();
  // The same rows for both, each at one height; nothing covers Arcazar AI, nor the page's edge.
  const rows = await compare.locator("tbody tr").evaluateAll((all) =>
    all.map((r) => ({
      name: r.getAttribute("data-row"),
      cells: [...r.querySelectorAll("td")].map((c) => c.getBoundingClientRect().top),
      words: [...r.querySelectorAll("td")].map((c) => c.textContent),
    })),
  );
  expect(rows.map((r) => r.name)).toEqual([
    "Rules",
    "Asked for",
    "Ground coverage",
    "Built-up area",
    "Height",
    "Elements",
    "Floors",
    "Look at this",
    "Keep",
  ]);
  for (const r of rows.slice(0, -1)) {
    expect(r.cells, r.name ?? "").toHaveLength(2);
    expect(new Set(r.cells).size, r.name ?? "").toBe(1);
    for (const w of r.words) expect(w, r.name ?? "").not.toBe("");
  }
  const words = (name: string) => rows.find((r) => r.name === name)?.words;
  expect(words("Elements")).toEqual(["1", "2"]);
  expect(words("Rules")).toEqual(Array(2).fill("Keeps every rule that was checked"));
  // Four floors were asked for, of 3 m: 12 m of the 15 m of TEST-A.
  expect(words("Floors")).toEqual(Array(2).fill("4, each 3.00 m"));
  expect(words("Height")).toEqual(Array(2).fill("12.00 m of 15.00 m"));
  for (const [width, height] of [
    [1440, 900],
    [1024, 700],
  ] as const) {
    await page.setViewportSize({ width, height });
    const [c, a] = [await compare.boundingBox(), await panel(page).boundingBox()];
    expect((c?.x ?? 0) + (c?.width ?? 0)).toBeLessThanOrEqual(a?.x ?? 0);
    await page.screenshot({ path: `${SCREENS}/arcazar-ai-compare-${String(width)}.png` });
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  // Closed from its own button, the keyboard goes back to the button that opened it.
  await compare.getByRole("button", { name: "Close" }).click();
  await expect(compare).toHaveCount(0);
  await expect(open).toBeFocused();
  await open.click();

  // The plan comes back when it is asked for, and so does a panel whose place is taken.
  await panel(page).getByRole("button", { name: "Show on the plan" }).click();
  await expect(compare).toHaveCount(0);
  await expect(page.locator('[data-panel="left"]')).toBeVisible();
  await open.click();
  await page.getByRole("button", { name: "Project browser panel" }).click();
  await expect(compare).toHaveCount(0);
  await expect(page.locator('[data-panel="left"]')).toBeVisible();

  // Each option kept from the comparison: its figures there are the core's for that design.
  const figures = async (task: number) =>
    Object.fromEntries(
      await compare
        .locator("[data-used]")
        .evaluateAll(
          (all, nth) =>
            all
              .filter((_, i) => i % 2 === nth)
              .map((e, i) => [
                ["coverage", "far", "height"][i] ?? "",
                [Number(e.getAttribute("data-used")), Number(e.getAttribute("data-limit"))],
              ]),
          task,
        ),
    ) as Record<string, [number, number]>;
  for (const nth of [0, 1]) {
    await open.click();
    const shown = await figures(nth);
    await compare
      .getByRole("button", { name: /^Keep / })
      .nth(nth)
      .click();
    const confirm = panel(page).getByRole("button", { name: "Keep it all the same" });
    const kept = panel(page).getByRole("list", { name: "Earlier work" }).getByText(/Kept/);
    await expect(confirm.or(kept)).toBeVisible();
    if (await confirm.isVisible()) await confirm.click();
    await expect
      .poll(() => count(page).catch(() => -1), { timeout: 30_000 })
      .toBe(before + nth + 1);
    await expect(compare).toHaveCount(0);
    await inStep(page);
    const { check } = await ask<{
      check: {
        coverage: { used: number; limit: number };
        far: { used: number; base: number };
        height: { used: number; limit: number };
      };
    }>(page, "rules.results", {});
    // Areas to 0.01 m2, lengths to 1 mm.
    const near = (a: number | undefined, b: number, by: number) => {
      expect(Math.abs((a ?? NaN) - b)).toBeLessThanOrEqual(by);
    };
    near(shown.coverage?.[0], check.coverage.used, 0.01);
    near(shown.coverage?.[1], check.coverage.limit, 0.01);
    near(shown.far?.[0], check.far.used, 0.01);
    near(shown.far?.[1], check.far.base, 0.01);
    near(shown.height?.[0], check.height.used, 0.001);
    near(shown.height?.[1], check.height.limit, 0.001);
    if (nth === 1) break;
    await panel(page).getByRole("button", { name: "Go back to the earlier option" }).click();
    await expect.poll(() => count(page).catch(() => -1), { timeout: 30_000 }).toBe(before);
    await expect(run(page)).toHaveAttribute("data-state", "waiting", { timeout: 30_000 });
  }
});
