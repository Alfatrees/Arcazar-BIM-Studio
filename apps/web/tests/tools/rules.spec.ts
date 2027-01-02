/**
 * B0.6 module J, `web.rules`: the Rules panel, the envelope on the plan and in 3D, the limits on
 * the figures card (checks V16, V29 and V30). V30's operator switch for one account is
 * `tests/screens/rules-switch.spec.ts`; here the module's session switch.
 *
 * Every set-up is made through the screen (B0.18 R32): the plot F2 (30 by 40 m, corners (0, 0),
 * (30, 0), (30, 40), (0, 40), edge 1 along y = 0) is the prepared model `plot`, typed on screen
 * by `record-fixtures.ts`; the block is Concept > Box clicked at (15, 20), 10 by 10 m, Floors 4,
 * promoted to a block with 3 m floors (`blockOnScreen`): x 10 to 20, y 15 to 25, 12 m high.
 * The sheet is `tests/rules/sheets/TEST-C.json`, a sheet of the person's own, added with "Add a
 * sheet from a file" and used in the panel (the plot has no pin; B0.20 module D). TEST-C (specification 8.1) is TEST-A with its coverage value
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
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import type { Entry } from "../../src/state/generated/core-api.js";
import { ask, blockOnScreen, drag, openPrepared, property, screenOf, useTool } from "../canvas.js";
import { inStep } from "../session.js";
import { typePin } from "../site.js";
import { bothWindows, showPlanned } from "../workspace.js";

const UP_SINGLE_UNIT = fileURLToPath(
  new URL(
    "../../../../packs/rule-sheets/up/da-residential-plotted-single-unit.json",
    import.meta.url,
  ),
);
const TEST_C = fileURLToPath(
  new URL("../../../../tests/rules/sheets/TEST-C.json", import.meta.url),
);
const UP_OFFICE = fileURLToPath(
  new URL("../../../../packs/rule-sheets/up/da-commercial-office.json", import.meta.url),
);
/** The version of the office sheet that ships, as the bye-laws page lists it. */
const SHIPPED = (JSON.parse(readFileSync(UP_OFFICE, "utf8")) as { header: { version: string } })
  .header.version;
const OFFICE_LISTED = `Commercial office, version ${SHIPPED}`;
const LUCKNOW = ["26.85", "80.95"] as const;
const LDA = "Lucknow Development Authority";
const TOLERANCE = 0.01;

/** A sheet as a file to choose. */
const file = (name: string, sheet: unknown) => ({
  name,
  mimeType: "application/json",
  buffer: Buffer.from(JSON.stringify(sheet)),
});

const panel = (page: Page) => page.locator('[data-panel="rules"]');

/** Site > Rules > Rule sheet: opens the Rules panel. */
async function openRules(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  await page.locator('[data-bar="tools"] [data-control="site.rules.rule-sheet"]').click();
  await expect(panel(page)).toBeVisible();
}

/** The panel's choices, once they are of the project as it now is. */
const settled = async (page: Page) => {
  await expect(panel(page).getByRole("region", { name: "Choose the bye-law" })).toHaveAttribute(
    "aria-busy",
    "false",
  );
};

/** Applies the bye-laws of a building use, with the authority proposed. */
async function govern(page: Page, use: string): Promise<void> {
  await settled(page);
  await panel(page).getByLabel("Building use").selectOption({ label: use });
  await panel(page).getByRole("button", { name: "Apply these bye-laws" }).click();
  await expect(panel(page).locator(".rules-sheet")).toContainText(use);
}

/** Edge 1 front on a road of 12 m, edge 3 rear. */
async function setEdges(page: Page): Promise<void> {
  const edge = (i: number) => panel(page).locator(`[data-edge="${String(i)}"]`);
  await edge(0).getByRole("radio", { name: "Front" }).click();
  await expect(edge(0).getByRole("radio", { name: "Front" })).toBeChecked();
  const road = panel(page).getByLabel("Edge 1: road width");
  await road.fill("12");
  await road.press("Enter");
  await expect(road).toHaveValue(/12/);
  await edge(2).getByRole("radio", { name: "Rear" }).click();
  await expect(edge(2).getByRole("radio", { name: "Rear" })).toBeChecked();
}

/** The envelope's area as the panel gives it. */
const envelope = async (page: Page) =>
  Number(await panel(page).locator("[data-envelope-area]").getAttribute("data-envelope-area"));

/** Adds TEST-C from its file, uses it, and sets edge 1 front (road 12 m) and edge 3 rear. */
async function useTestC(page: Page): Promise<void> {
  await openRules(page);
  await panel(page).getByLabel("Add a sheet from a file").setInputFiles(TEST_C);
  await panel(page).getByRole("button", { name: "Use TEST-C" }).click();
  await expect(panel(page).locator('[data-sheet="TEST-C"]')).toBeVisible();
  await setEdges(page);
  await expect.poll(() => envelope(page)).toBeCloseTo(744, 2);
}

test("V16: the sheet attached, the edges set, the marks on the plan, the panel and the figures card", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await bothWindows(page);
  await blockOnScreen(page, [15, 20], 4);
  await useTestC(page);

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

test("B0.22 V1 and V2: no buildable area until a road edge is marked; the rest is proposed and accepted", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await openRules(page);
  await panel(page).getByLabel("Add a sheet from a file").setInputFiles(TEST_C);
  await panel(page).getByRole("button", { name: "Use TEST-C" }).click();
  const plan = page.locator("[data-plan]");
  // Every edge is a side: no figure, and the plan asks.
  await expect(panel(page).locator('[data-rules-none="envelope"]')).toContainText(
    "Mark the edge that faces the road",
  );
  await expect(panel(page).locator("[data-envelope-area]")).toHaveCount(0);
  await expect(plan.locator("[data-envelope]")).toHaveCount(0);
  await expect(plan).toContainText("Which edge faces the road?");
  await page.screenshot({ path: "test-results/b022-which-edge.png" });
  // The question covers no number (try-out of B0.22: on 10 × 20 m it hid those of the sides).
  const question = plan.getByText("Which edge faces the road?");
  const asked = await question.boundingBox();
  for (const i of [1, 2, 3, 4]) {
    const number = plan.getByRole("button", { name: `Edge ${String(i)} faces the road` });
    const box = await number.boundingBox();
    if (asked === null || box === null) throw new Error("the question or a number is not shown");
    const apart = asked.y + asked.height <= box.y || box.y + box.height <= asked.y;
    expect(apart, `the question and number ${String(i)}`).toBe(true);
  }
  // With a drawing tool the numbers take no press; with Select they do.
  await useTool(page, "Box");
  await expect(plan.getByRole("button", { name: "Edge 1 faces the road" })).toHaveCount(0);
  await useTool(page, "Select");
  // A road width typed and the number pressed at once: the width is kept.
  const first = panel(page).getByLabel("Edge 1: road width");
  await first.fill("12");
  // One press on the plan marks the front. The envelope then has front 6 and 3 m elsewhere;
  // TEST-C has rear 3, so it is 24 × 31 = 744 m² already.
  await plan.getByRole("button", { name: "Edge 1 faces the road" }).click();
  await expect.poll(() => envelope(page)).toBeCloseTo(744, 2);
  await expect(first).toHaveValue(/12/);
  await expect(plan).not.toContainText("Which edge faces the road?");
  // The opposite edge is proposed as the rear, and nothing changes until it is accepted.
  const proposal = panel(page).getByRole("group", { name: "Proposed roles" });
  await expect(proposal).toContainText("Edge 3 looks like the rear.");
  const edge = (i: number) => panel(page).locator(`[data-edge="${String(i)}"]`);
  await expect(edge(2).getByRole("radio", { name: "Side" })).toBeChecked();
  await page.screenshot({ path: "test-results/b022-proposal.png" });
  await proposal.getByRole("button", { name: "Use these roles" }).click();
  await expect(edge(2).getByRole("radio", { name: "Rear" })).toBeChecked();
  await expect(proposal).toHaveCount(0);
  // A corner plot: a road width on edge 2 proposes it as a front, 27 - 6 = 21 m wide.
  const road = panel(page).getByLabel("Edge 2: road width");
  await road.fill("9");
  await road.press("Enter");
  await expect(proposal).toContainText("Edge 2 looks like the front, since it has a road.");
  await proposal.getByRole("button", { name: "Use these roles" }).click();
  await expect(edge(1).getByRole("radio", { name: "Front" })).toBeChecked();
  await expect.poll(() => envelope(page)).toBeCloseTo(21 * 31, 2);
  // One step of undo gives the side back.
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(() => envelope(page)).toBeCloseTo(744, 2);
});

test("B0.22 V3, V4 and V9: permitted or not comes first, with the condition and what is not checked", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await typePin(page, ...LUCKNOW);
  await openRules(page);
  await govern(page, "Commercial retail shop");
  await setEdges(page);
  const said = panel(page).locator("[data-permission]");
  // Clause 3.2.1 asks for a road of 6 m in a built-up area and 9 m outside it, and a plot below
  // 100 m² in both. The plot is 1,200 m².
  await expect(said).toHaveAttribute("data-permission", "not_permitted");
  await expect(said).toContainText(
    "Not permitted here: the plot is 1,200.00 m² and must be below 100.00 m². Clause 3.2.1.",
  );
  // The other figures stay, and so does the list of what nobody checked.
  await expect(panel(page).locator("[data-envelope-area]")).toBeVisible();
  await expect(panel(page).locator("[data-not-checked]")).toHaveText(
    "Not checked by this application: parking, basement, distance between buildings, fire safety certificate.",
  );
  // Nothing is built: the setbacks are those of a low building, and the panel says so.
  await expect(panel(page).locator("[data-condition]").first()).toContainText(
    "for a building below 15 m",
  );
  await page.screenshot({ path: "test-results/b022-not-permitted.png" });
  // Group housing has a fifth subject.
  await panel(page).getByRole("button", { name: "Change authority or use" }).click();
  await govern(page, "Residential group housing");
  await expect(panel(page).locator("[data-not-checked]")).toContainText(
    "open space of group housing",
  );
  // An office needs a road of 12 m, which this plot has, and no least plot.
  await panel(page).getByRole("button", { name: "Change authority or use" }).click();
  await govern(page, "Commercial office");
  await expect(said).toHaveAttribute("data-permission", "permitted");
  await expect(said).toContainText("Permitted on this plot and road.");
  await page.screenshot({ path: "test-results/b022-permitted.png" });
});

test("B0.22 V11: a newer sheet says what the one in use has wrong, and waits", async ({ page }) => {
  await openPrepared(page, "plot");
  await typePin(page, ...LUCKNOW);
  await openRules(page);
  await govern(page, "Commercial office");
  const newer = office("10", 7);
  await store(page, newer);
  await page.reload();
  await openRules(page);
  const wrong = panel(page).locator('[data-corrects="10"]');
  await expect(wrong).toContainText(`This project keeps version ${SHIPPED} until you apply`);
  await expect(wrong.getByRole("listitem")).toHaveCount(newer.header.corrects.length);
  await expect(panel(page).locator(".rules-sheet")).toContainText(`Version ${SHIPPED}.`);
  await page.screenshot({ path: "test-results/b022-corrects.png" });
});

test("V9: a value confirmed and a value corrected in the panel, each in the history and undone", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await blockOnScreen(page, [15, 20], 4);
  await useTestC(page);
  const today = new Date().toISOString().slice(0, 10);
  const names = async () =>
    (await ask<Entry[]>(page, "history", { from: 1, limit: 1000 }))
      .filter((e) => e.kind === "command")
      .map((e) => e.command?.name ?? "");
  const limit = async () =>
    (await ask<{ check: { coverage: { limit: number } } }>(page, "rules.results", {})).check
      .coverage.limit;
  const coverage = panel(page).locator('[data-value="coverage.max"]');
  await coverage.locator(".rules-value-head").click();

  // Confirmed: the status, the person's name and today's date are set; one rules.confirm.
  await coverage.getByRole("button", { name: "Confirm as read in the source" }).click();
  await expect(coverage.locator(".rules-status")).toHaveText("Confirmed");
  await expect(coverage).toContainText(new RegExp(`Confirmed by.+, ${today}`));
  expect((await names()).at(-1)).toBe("rules.confirm");

  // Corrected from 0.4 to 0.35: the coverage limit becomes 0.35 × 1,200 m² = 420 m² (was
  // 0.4 × 1,200 = 480 m²); the correction is shown with its name and date; one rules.correct.
  await coverage.getByRole("button", { name: "Correct" }).click();
  await coverage.getByLabel("Corrected value").fill("0.35");
  await coverage.getByLabel("Note").fill("Checked against the gazette");
  await coverage.getByRole("button", { name: "Save correction" }).click();
  await expect(coverage.locator("[data-correction]")).toContainText(today);
  await expect.poll(limit).toBeCloseTo(420, 6);
  expect((await names()).slice(-2)).toEqual(["rules.confirm", "rules.correct"]);

  // Undo restores: first the correction (480 m² again), then the confirmation.
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(limit).toBeCloseTo(480, 6);
  await expect(coverage.locator("[data-correction]")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(coverage).toHaveAttribute("data-unverified", "true");
});

test("a state-wide sheet of one's own asks for the project's development authority, and is used for it", async ({
  page,
}) => {
  // Found in Claude's try-out of B0.6 (T14): a sheet written for "every development authority"
  // is refused by the core without the project's authority. The shipped sheets no longer go this
  // way (B0.20), so the sheet here is a copy under a name of the person's own.
  const own = JSON.parse(readFileSync(UP_SINGLE_UNIT, "utf8")) as { header: { id: string } };
  own.header.id = "MY-HOUSE";
  await openPrepared(page, "plot");
  await openRules(page);
  await panel(page).getByLabel("Add a sheet from a file").setInputFiles(file("my-house.json", own));
  await panel(page).getByRole("button", { name: "Use MY-HOUSE" }).click();
  const authority = panel(page).getByLabel("The project's development authority");
  await authority.fill(LDA);
  await panel(page).getByRole("button", { name: "Use for this authority" }).click();
  await expect(panel(page).locator(".rules-sheet")).toContainText(LDA);
  // The refusal that asked for the authority does not stay in the status bar once it governs.
  const status = page.locator('[data-bar="status"]');
  await expect(status).not.toContainText("name the project's authority");
  await expect(status).toContainText("governs this project now");
});

test("what the sheet does not check, and where the bye-law disagrees with itself, are shown", async ({
  page,
}) => {
  // Found in Claude's try-out of B0.6 (T14, step 9): the sheet's "not expressed" notes (shown as
  // "not checked", D-147 item 5) and its notes on the instrument were not shown anywhere.
  await openPrepared(page, "plot");
  await typePin(page, ...LUCKNOW);
  await openRules(page);
  await govern(page, "Residential plotted single unit");
  const unchecked = panel(page).getByRole("region", { name: "Not checked by this sheet" });
  await unchecked.getByText("Not checked by this sheet").click();
  await expect(unchecked.getByText("3.2.4.1 Note-2")).toBeVisible();
  await expect(unchecked.getByText("Corner plot side setback").first()).toBeVisible();
  const notes = panel(page).getByRole("region", {
    name: "Where the bye-law disagrees with itself",
  });
  await notes.getByText("Where the bye-law disagrees with itself").click();
  await expect(notes.getByText("9.2.3 Note-3").first()).toBeVisible();
  // B0.26: a value still open says so and why, in the list and beside the rule.
  const ratio = panel(page).locator('[data-value="far.base"]');
  await ratio.locator(".rules-value-head").click();
  await expect(ratio.locator(".rules-status")).toHaveText("Unverified");
  await expect(ratio.locator("[data-note]")).toHaveText(/^Not verified\. /);
  await expect(
    panel(page)
      .getByRole("region", { name: "Rules that govern" })
      .locator('[data-rule="far.base"] [data-review]'),
  ).toHaveText(/^Not verified\. /);
});

test("B0.20 V5: Lucknow is proposed and applies only once confirmed; for Noida nothing is held", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await openRules(page);
  await expect(panel(page).locator('[data-place="unset"]')).toContainText(
    "Set the site's pin first",
  );
  await typePin(page, ...LUCKNOW);
  const authority = panel(page).getByRole("combobox", { name: "Authority", exact: true });
  await expect(authority.locator("option:checked")).toHaveText(`${LDA} (nearest)`);
  await expect(panel(page)).toContainText("Proposed from the site's pin. Check that it is yours.");
  // Only proposed: no limit and no envelope yet.
  await expect(panel(page).locator("[data-limit], [data-envelope-area]")).toHaveCount(0);
  // Without a use nothing is applied, and the panel says what is missing.
  await panel(page).getByRole("button", { name: "Apply these bye-laws" }).click();
  await expect(page.locator('[data-bar="status"]')).toContainText("Choose the building use first");
  await expect(panel(page).locator(".rules-sheet")).toHaveCount(0);
  // Noida, by its pin.
  await typePin(page, "28.57", "77.33");
  await expect(page.locator("[data-site-location]")).toHaveAttribute("data-latitude", "28.57");
  await settled(page);
  // The pin is near the state's edge, so the person is first asked for the state; the question is
  // reached and answered by the keyboard (review of module D, finding 5).
  const state = panel(page).getByRole("radio", { name: "Uttar Pradesh" });
  await expect(state).toHaveAttribute("tabindex", "0");
  await expect(authority).toHaveCount(0);
  await state.focus();
  await page.keyboard.press("Space");
  await expect(authority.locator("option:checked")).toContainText("(nearest)");
  await expect(panel(page).locator("[data-no-rules]")).toContainText(
    "No bye-laws are held yet for",
  );
  await expect(panel(page).getByRole("button", { name: "Apply these bye-laws" })).toHaveCount(0);
  await expect(panel(page).locator("[data-limit], [data-envelope-area]")).toHaveCount(0);
  await panel(page).screenshot({ path: "test-results/b020-v5-noida.png" });
});

test("B0.20 V6 and V9: from a new project to the envelope with no attach, then an update seen before it applies", async ({
  page,
}) => {
  // A new project, its plot typed (30 by 40 m), its pin, and an office of 4 floors of 3 m.
  await openPrepared(page, "plot");
  await blockOnScreen(page, [15, 20], 4);
  await typePin(page, ...LUCKNOW);
  await openRules(page);
  await govern(page, "Commercial office");
  await setEdges(page);
  // By hand, § 3.2.4.3 as the orders send offices to it, plots of 1,000 to 3,000 m²: front 6,
  // rear 3, sides 3 m, so the envelope is (30 - 6) × (40 - 9) = 744 m².
  await expect.poll(() => envelope(page)).toBeCloseTo(744, 2);
  await expect(panel(page).getByRole("button", { name: /attach/i })).toHaveCount(0);
  // The rules of the chosen element, or the plot, each with its clause and order.
  const front = panel(page).getByRole("region", { name: "Rules that govern" });
  await expect(front.locator('[data-rule="setback.front"]')).toContainText("6.00 m");
  await expect(front.locator('[data-rule="setback.front"]')).toContainText(
    "plot from 1,000 to below 3,000 m²",
  );
  await expect(front.locator('[data-rule="setback.front"]')).toContainText("I/1150135/2025");
  // B0.26: who reviewed a value, in the list and beside the rule. Every value of an office is
  // read since D-211; one still open is looked at below, and in the test of a house's sheet.
  const review = "Second review by Claude, 25 Dec 2026";
  const governed = front.locator('[data-rule="setback.front"] [data-review]');
  await expect(governed).toHaveText("Second review by Claude, 31 Dec 2026");
  const coverage = panel(page).locator('[data-value="coverage.max"]');
  await coverage.locator(".rules-value-head").click();
  await expect(coverage.locator(".rules-status")).toHaveText("Reviewed by Claude");
  await expect(coverage.locator("[data-reviewed]")).toHaveText(review);
  // A person may still confirm it, and it is theirs then; undone, it is Claude's review again.
  await coverage.getByRole("button", { name: "Confirm as read in the source" }).click();
  await expect(coverage.locator(".rules-status")).toHaveText("Confirmed");
  await expect(coverage.locator("[data-reviewed]")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(coverage.locator(".rules-status")).toHaveText("Reviewed by Claude");
  const least = panel(page).locator('[data-value="road.min_width"]');
  await least.locator(".rules-value-head").click();
  await expect(least.locator(".rules-status")).toHaveText("Reviewed by Claude");
  await expect(least.locator("[data-note]")).toHaveText(/^In a residential zone 24 m/);
  await page.screenshot({ path: "test-results/b020-v6-envelope.png" });

  // The library page, its own page: the state, the use, the values with clauses, the orders.
  await panel(page).getByRole("button", { name: "Open the bye-law database" }).click();
  const database = page.locator('[data-page="byelaws"]');
  await expect(database.getByLabel("State")).toHaveValue("Uttar Pradesh");
  await database.getByLabel("Building use").selectOption({ label: OFFICE_LISTED });
  await expect(database.locator('[data-rule="far.base"]')).toContainText(
    "road from 12 to below 24 m, built-up area",
  );
  await expect(database.locator('[data-rule="far.base"]')).toContainText(
    "amended by I/1368225/2026",
  );
  await expect(database.locator('[data-rule="coverage.max"] [data-review]')).toHaveText(review);
  await expect(database.locator('[data-rule="road.min_width"] [data-review]')).toHaveText(
    "Second review by Claude, 31 Dec 2026",
  );
  const listed = database.getByLabel("Building use");
  const house = listed.locator("option", { hasText: /^Residential plotted single unit,/ });
  await listed.selectOption((await house.getAttribute("value")) ?? "");
  await expect(database.locator('[data-rule="far.base"] [data-review]')).toHaveText(
    /^Not verified\. /,
  );
  await listed.selectOption({ label: OFFICE_LISTED });
  await expect(
    database.getByRole("region", { name: "Orders and sources" }).getByRole("link").first(),
  ).toHaveAttribute("href", /^https?:/);
  await expect(database).toContainText("Noida");
  await page.screenshot({ path: "test-results/b020-library.png", fullPage: true });
  // A newer version from a file: the front setback of this plot's row 6 m becomes 9 m, a test
  // value.
  const next = JSON.parse(readFileSync(UP_OFFICE, "utf8")) as {
    header: { version: string };
    values: { key: string; rows?: { value: number }[] }[];
  };
  next.header.version = "10";
  const row = next.values.find((v) => v.key === "setback.front")?.rows?.[3];
  expect(row?.value).toBe(6);
  if (row !== undefined) row.value = 9;
  await database
    .getByLabel("Add a newer version from a file")
    .setInputFiles(file("office-10.json", next));
  await expect(database.getByRole("status")).toContainText("is offered the update");
  await database.getByRole("link", { name: "Back" }).click();
  await page.locator("[data-plan][data-ready]").waitFor();
  if ((await panel(page).count()) === 0) await openRules(page);

  // Nothing changed yet; the change is shown first, then approved: 24 × (40 - 12) = 672 m².
  await expect.poll(() => envelope(page)).toBeCloseTo(744, 2);
  await panel(page).getByRole("button", { name: "See the update to version 10" }).click();
  const changes = panel(page).getByRole("region", { name: "What the update changes" });
  await expect(changes.locator("[data-change]")).toHaveCount(1);
  await expect(changes).toContainText("plot from 1,000 to below 3,000 m²: 6.00 m to 9.00 m");
  await expect.poll(() => envelope(page)).toBeCloseTo(744, 2);
  await panel(page).screenshot({ path: "test-results/b020-v9-update.png" });
  await changes.getByRole("button", { name: "Apply the update" }).click();
  await expect(panel(page).locator(".rules-sheet")).toContainText("Version 10.");
  await expect.poll(() => envelope(page)).toBeCloseTo(672, 2);
});

/** The shipped office sheet as version `version`, its front setback for this plot `front`, m. */
function office(version: string, front: number) {
  const sheet = JSON.parse(readFileSync(UP_OFFICE, "utf8")) as {
    header: { id: string; version: string; corrects: string[] };
    values: { key: string; rows?: { value: number }[] }[];
  };
  sheet.header.version = version;
  const row = sheet.values.find((v) => v.key === "setback.front")?.rows?.[3];
  if (row === undefined) throw new Error("no row 4 of setback.front");
  row.value = front;
  return sheet;
}

/** Adds a sheet to the person's bye-law database in a second tab, and closes it. */
async function store(page: Page, sheet: unknown): Promise<void> {
  const tab = await page.context().newPage();
  await tab.goto("/bye-laws");
  const database = tab.locator('[data-page="byelaws"]');
  await database
    .getByLabel("Add a newer version from a file")
    .setInputFiles(file("sheet.json", sheet));
  await expect(database.getByRole("status")).toContainText(/is in your database|is kept with/);
  await tab.close();
}

/** Loads the page again and opens the panel, so it reads what the library now holds. */
async function again(page: Page): Promise<void> {
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
  await inStep(page);
  if ((await panel(page).count()) === 0) await openRules(page);
}

test("review of B0.20 module D: only the version shown is applied, and only for the project as shown", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await typePin(page, ...LUCKNOW);
  await openRules(page);
  await govern(page, "Commercial office");
  await store(page, office("11", 9.5));
  await again(page);
  const see = panel(page).getByRole("button", { name: "See the update to version 11" });
  const changes = panel(page).getByRole("region", { name: "What the update changes" });
  const apply = changes.getByRole("button", { name: "Apply the update" });
  const inForce = panel(page).locator(".rules-sheet");
  await see.click();
  await expect(changes).toContainText("6.00 m to 9.50 m");
  // A value confirmed while the update is shown: what is shown no longer says all that would go,
  // so it is taken away, and shown again with the confirmation that is lost.
  const road = panel(page).locator('[data-value="road.min_width"]');
  await road.locator(".rules-value-head").click();
  await road.getByRole("button", { name: "Confirm as read in the source" }).click();
  await expect(road.locator(".rules-status")).toHaveText("Confirmed");
  await expect(changes).toHaveCount(0);
  await expect(panel(page)).toContainText("has changed since you saw the update");
  await see.click();
  await expect(changes).toContainText("your confirmation is lost");
  // Version 12 is stored elsewhere while version 11 is shown: neither is applied.
  await store(page, office("12", 1));
  await apply.click();
  await expect(page.locator('[data-bar="status"]')).toContainText("Version 12 is held now, not 11");
  await expect(inForce).toContainText(`Version ${SHIPPED}.`);
  await expect(road.locator(".rules-status")).toHaveText("Confirmed");
  await panel(page).getByRole("button", { name: "See the update to version 12" }).click();
  await expect(changes).toContainText("6.00 m to 1.00 m");
  await apply.click();
  await expect(inForce).toContainText("Version 12.");
});

test("review of B0.20 module D: an authority not in the list stays the project's through an update and another use", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await typePin(page, ...LUCKNOW);
  await openRules(page);
  await settled(page);
  const authority = panel(page).getByRole("combobox", { name: "Authority", exact: true });
  await authority.selectOption("other");
  await panel(page)
    .getByLabel("Name of the development authority")
    .fill("Sitapur Development Authority");
  await govern(page, "Commercial office");
  await store(page, office("10", 9));
  await again(page);
  await panel(page).getByRole("button", { name: "See the update to version 10" }).click();
  await panel(page).getByRole("button", { name: "Apply the update" }).click();
  const inForce = panel(page).locator(".rules-sheet");
  await expect(inForce).toContainText("Version 10.");
  await expect(inForce).toContainText("Sitapur Development Authority");
  // Another use: the authority is not touched, so it is not changed.
  await panel(page).getByRole("button", { name: "Change authority or use" }).click();
  await settled(page);
  await expect(authority.locator("option:checked")).toHaveText("Another development authority");
  await govern(page, "Residential plotted single unit");
  await expect(inForce).toContainText("Sitapur Development Authority");
});

test("review of B0.20 module D: a sheet of one's own keeps the project's authority, and the state's comes back", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await typePin(page, ...LUCKNOW);
  const own = office("2", 7);
  own.header.id = "MY-OFFICE";
  await store(page, own);
  await openRules(page);
  await govern(page, "Commercial office");
  const change = panel(page).getByRole("button", { name: "Change authority or use" });
  await change.click();
  await panel(page).getByText("Use a sheet of your own").click();
  await panel(page).getByRole("button", { name: "Use MY-OFFICE" }).click();
  const inForce = panel(page).locator(".rules-sheet");
  await expect(inForce).toHaveAttribute("data-sheet", "MY-OFFICE");
  await expect(inForce).toContainText(LDA);
  await expect(inForce).not.toContainText(/every development authority/i);
  await inStep(page);
  await change.click();
  await settled(page);
  await panel(page).getByLabel("Use the state's own bye-law in place of your sheet").check();
  await panel(page).getByRole("button", { name: "Apply these bye-laws" }).click();
  await expect(inForce).toHaveAttribute("data-sheet", /commercial-office/i);
  await expect(inForce).toContainText(LDA);
});

test("review of B0.20 module D: a state-wide sheet in place of one with no authority asks for the name", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await useTestC(page);
  const own = office("2", 7);
  own.header.id = "MY-OFFICE";
  await panel(page).getByRole("button", { name: "Change authority or use" }).click();
  await panel(page).getByLabel("Add a sheet from a file").setInputFiles(file("own.json", own));
  await panel(page).getByRole("button", { name: "Use MY-OFFICE" }).click();
  await panel(page).getByLabel("The project's development authority").fill(LDA);
  await panel(page).getByRole("button", { name: "Use for this authority" }).click();
  await expect(panel(page).locator('.rules-sheet[data-sheet="MY-OFFICE"]')).toContainText(LDA);
});

test("review of B0.20 module D: a read that fails is tried again from the panel", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await typePin(page, ...LUCKNOW);
  await inStep(page);
  // The server is out of reach until the person presses Try again. The page asks by itself too,
  // after each change that is stored: an answer before the press would take the button away
  // under the pointer (B1.31 R25, the failure of 2026-12-25).
  let reach = false;
  await page.exposeFunction("pressed", () => {
    reach = true;
  });
  await page.route("**/governing*", (r) => (reach ? r.continue() : r.abort()));
  await openRules(page);
  const retry = panel(page).getByRole("button", { name: "Try again" });
  await expect(retry).toBeVisible();
  await retry.evaluate((b) => {
    b.addEventListener("pointerdown", () => {
      (window as unknown as { pressed: () => void }).pressed();
    });
  });
  await retry.click();
  await settled(page);
  await expect(retry).toHaveCount(0);
  await expect(panel(page).getByLabel("Building use")).toBeVisible();
});

test("review of B0.20 module D: the bye-laws page says what became of a file", async ({ page }) => {
  await openPrepared(page, "plot");
  await page.goto("/bye-laws");
  const database = page.locator('[data-page="byelaws"]');
  const add = database.getByLabel("Add a newer version from a file");
  const said = database.getByRole("status");
  await add.setInputFiles(file("note.json", "not a sheet"));
  await expect(said).toBeVisible();
  // The sentence goes once the person does something else.
  await database.getByLabel("Building use").selectOption({ label: OFFICE_LISTED });
  await expect(said).toHaveCount(0);
  await add.setInputFiles(file("office-1.json", office("1", 5)));
  await expect(said).toContainText(`version ${SHIPPED} is newer and stays in use`);
  await add.setInputFiles(TEST_C);
  await expect(said).toContainText("kept with your own sheets");
});

test("B0.20: another use asks before it drops a confirmed value; another authority keeps it", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await typePin(page, ...LUCKNOW);
  await openRules(page);
  await govern(page, "Commercial office");
  const road = panel(page).locator('[data-value="road.min_width"]');
  await road.locator(".rules-value-head").click();
  await road.getByRole("button", { name: "Confirm as read in the source" }).click();
  await expect(road.locator(".rules-status")).toHaveText("Confirmed");
  const change = panel(page).getByRole("button", { name: "Change authority or use" });
  // Another authority: the sheet and the confirmation stay.
  await change.click();
  await settled(page);
  await panel(page)
    .getByRole("combobox", { name: "Authority", exact: true })
    .selectOption("Kanpur Development Authority");
  await panel(page).getByRole("button", { name: "Apply these bye-laws" }).click();
  await expect(panel(page).locator(".rules-sheet")).toContainText("Kanpur Development Authority");
  await expect(road.locator(".rules-status")).toHaveText("Confirmed");
  // Another use: told what goes, and only then.
  await change.click();
  await settled(page);
  await panel(page)
    .getByLabel("Building use")
    .selectOption({ label: "Residential plotted single unit" });
  await panel(page).getByRole("button", { name: "Apply these bye-laws" }).click();
  await expect(panel(page).getByRole("alert")).toContainText("so these would go");
  await expect(panel(page).locator(".rules-sheet")).toContainText("Commercial office");
  await panel(page).getByRole("button", { name: "Drop them and apply" }).click();
  await expect(panel(page).locator(".rules-sheet")).toContainText(
    "Residential plotted single unit",
  );
});

test("with Sides and angles open in a small window, the Rules panel stays usable", async ({
  page,
}) => {
  // Found in Claude's try-out of B0.6 (T14), in a 987 × 686 window: the Rules panel shrank to its
  // title below Sides and angles, and its controls could not be reached.
  await openPrepared(page, "plot");
  await page.setViewportSize({ width: 987, height: 686 });
  await useTestC(page);
  await page.locator('[data-bar="tools"] [data-control="site.plot.sides-and-angles"]').click();
  await expect(page.getByRole("region", { name: "Sides and angles" })).toBeVisible();
  // At this width one side is open at a time (D-176 item 3, D-180): the site tool brought the left
  // side forward, and the Rules panel comes back from its button.
  await page.getByRole("button", { name: "Rules panel" }).click();
  // Usable: at least five rows of the panel's 32 px row height, 5 × 32 = 160 px, for the Rules
  // panel; the other open panel gives up its room first and scrolls.
  const box = await panel(page).boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(160);
  const facts = panel(page).getByRole("region", { name: "Site facts" });
  await facts.getByRole("radio", { name: "Built-up area", exact: true }).click();
  await expect(facts.getByRole("radio", { name: "Built-up area", exact: true })).toBeChecked();
  // T13's promise holds too: with the Figures card also open, it stays whole above the status
  // bar (closing review of B0.6, 2026-12-21).
  await page.getByRole("tab", { name: "Analyze", exact: true }).click();
  await page.locator('[data-bar="tools"] [data-control="analyze.analyze.figures"]').click();
  const card = page.locator('[data-panel="figures"]');
  await expect(card).toBeVisible();
  const cardBox = await card.boundingBox();
  const barBox = await page.locator('[data-bar="status"]').boundingBox();
  expect((cardBox?.y ?? 0) + (cardBox?.height ?? 0)).toBeLessThanOrEqual(barBox?.y ?? 0);
  await page.screenshot({ path: "test-results/rules-small-window.png" });
  // Put away while Figures shows at the left, the Rules panel comes back as usable as it was.
  await page.getByRole("button", { name: "Rules panel" }).click();
  await expect(panel(page)).toBeVisible();
  expect((await panel(page).boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(160);
});

test("R5 and R13: a block dragged outside the envelope is marked and kept as drawn", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  const block = await blockOnScreen(page, [15, 20], 4);
  await useTestC(page);
  await useTool(page, "Select");
  await drag(page, await screenOf(page, [15, 20]), await screenOf(page, [15, 8]));
  await expect(page.locator("[data-plan] [data-envelope-label]")).toContainText(
    "An element reaches outside",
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

test("R13: while the block is held, the plan and the panel follow it; let go, the change's own results stay", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await blockOnScreen(page, [15, 20], 4);
  await useTestC(page);
  await useTool(page, "Select");
  // Held at (15, 8): 30 m² outside (10 × 3 below y 6), before the mouse is let go.
  const from = await screenOf(page, [15, 20]);
  const to = await screenOf(page, [15, 8]);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  const outside = panel(page).locator("[data-outside]");
  await expect
    .poll(async () => Number(await outside.getAttribute("data-outside")))
    .toBeCloseTo(30, 2);
  await expect(page.locator("[data-plan] [data-envelope-label]")).toContainText(
    "An element reaches outside",
  );
  // Nothing is saved while the block is held: the history has not grown.
  const held = await ask<unknown[]>(page, "history", { from: 1, limit: 1000 });
  await page.mouse.up();
  await expect
    .poll(async () => (await ask<unknown[]>(page, "history", { from: 1, limit: 1000 })).length)
    .toBe(held.length + 1);
  await expect
    .poll(async () => Number(await outside.getAttribute("data-outside")))
    .toBeCloseTo(30, 2);
});

test("a road width typed and then a role chosen keeps both", async ({ page }) => {
  await openPrepared(page, "plot");
  await openRules(page);
  await panel(page).getByLabel("Add a sheet from a file").setInputFiles(TEST_C);
  await panel(page).getByRole("button", { name: "Use TEST-C" }).click();
  const edge = panel(page).locator('[data-edge="0"]');
  // Typed without Enter, then Front clicked: the click leaves the box, which sends the width.
  await panel(page).getByLabel("Edge 1: road width").fill("12");
  await edge.getByRole("radio", { name: "Front" }).click();
  await expect(edge.getByRole("radio", { name: "Front" })).toBeChecked();
  await expect
    .poll(async () => {
      const site = await ask<{ plot?: { edges: { role: string; road_width?: number | null }[] } }>(
        page,
        "site",
        {},
      );
      return site.plot?.edges[0];
    })
    .toEqual({ role: "front", road_width: 12 });
});

test("a road width the core refuses does not block choosing a role afterwards", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await openRules(page);
  await panel(page).getByLabel("Add a sheet from a file").setInputFiles(TEST_C);
  await panel(page).getByRole("button", { name: "Use TEST-C" }).click();
  const edge = panel(page).locator('[data-edge="0"]');
  const road = panel(page).getByLabel("Edge 1: road width");
  // A width below zero is refused by the core; the box shows the drawn width again.
  await road.fill("-5");
  await road.press("Enter");
  await expect(road).toHaveValue("");
  await edge.getByRole("radio", { name: "Front" }).click();
  await expect
    .poll(async () => {
      const site = await ask<{ plot?: { edges: { role: string }[] } }>(page, "site", {});
      return site.plot?.edges[0]?.role;
    })
    .toBe("front");
});

test("switching project leaves nothing of the first project's rules on screen", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await blockOnScreen(page, [15, 20], 4);
  await useTestC(page);
  await expect(page.locator("[data-plan] [data-envelope]")).toHaveCount(1);
  // Switch project > All projects, then a new project, as a person does.
  await page.getByRole("button", { name: "Switch project" }).click();
  await page.getByRole("menuitem", { name: /All projects/ }).click();
  await page.getByLabel("New project name").fill("Second");
  await page.getByRole("button", { name: "Create project" }).click();
  await page.locator("[data-shell-ready]").waitFor();
  // At once, before the new project has been read: no sheet, no envelope of the first one.
  expect(await page.locator('[data-panel="rules"] .rules-sheet[data-sheet="TEST-C"]').count()).toBe(
    0,
  );
  expect(await page.locator("[data-plan] [data-envelope]").count()).toBe(0);
  await page.locator("[data-plan][data-ready]").waitFor();
  await expect(page.locator('[data-panel="rules"] .rules-sheet[data-sheet="TEST-C"]')).toHaveCount(
    0,
  );
  await expect(page.locator("[data-plan] [data-envelope]")).toHaveCount(0);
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
  await showPlanned(page);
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
  await bothWindows(page);
  await blockOnScreen(page, [15, 20], 4);
  await useTestC(page);
  const envelope = page.locator("[data-plan] [data-envelope]");
  await expect(envelope).toHaveCount(1);
  const control = page.locator('[data-control="site.rules.rule-sheet"]');

  await page.evaluate(() => {
    sessionStorage.setItem("arcazar.off", "web.rules");
  });
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
  await bothWindows(page);
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  await expect(control).toHaveCount(0);
  await expect(panel(page)).toHaveCount(0);
  await expect(envelope).toHaveCount(0);
  await expect(page.locator('[data-window="3d"] [data-view3d]')).toHaveAttribute(
    "data-overlays",
    "",
  );
  // Drawing and editing still work: a second box, its width typed in Properties.
  await blockOnScreen(page, [15, 32], 1, { width: "4 m", depth: "4 m" });
  await property(page, "Width").fill("5");
  await property(page, "Width").press("Enter");
  await expect(property(page, "Width")).toHaveValue(/5/);

  await page.evaluate(() => {
    sessionStorage.setItem("arcazar.off", "");
  });
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
  await expect(envelope).toHaveCount(1);
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  await expect(control).toHaveCount(1);
});
