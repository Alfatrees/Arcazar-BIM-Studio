/**
 * B0.24 V16, B0.26 part 7: what stands in the panels, the window of the rooms and the chat of the
 * new screen, each used as a person uses it: the bye-law and its database, the elements table and
 * the questions, the rooms wanted, the reports, Activity and the works of Arcazar AI.
 */
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { ask, clickAt, pixelsPerMetre, screenOf, selected } from "../canvas.js";
import {
  box,
  button,
  drawBox,
  fixture,
  front,
  gained,
  names,
  openNew,
  panel,
  parameters,
  pin,
  press,
  program,
  rooms,
  type,
  useOwnSheet,
} from "../new-screen.js";
import { inStep, linkReady } from "../session.js";
import { SCREENS } from "../workspace.js";

const LUCKNOW = ["26.85", "80.95"] as const;
const says = (page: Page) => page.locator("[data-status-message]");
const chat = (page: Page) => page.locator('[data-panel="ai"]');
const run = (page: Page) => chat(page).locator("[data-run]");
/** The chat, by its button in the top row. */
async function openChat(page: Page) {
  await press(page, "top-bar.top-bar.arcazar-ai");
  await expect(chat(page)).toHaveAttribute("data-open", "true");
}
const undo = (page: Page) => button(page, "Undo").click();
const programme = async (page: Page) =>
  (
    await ask<{ programme?: { rows: Record<string, unknown>[]; circulation: number } }>(
      page,
      "project",
    )
  ).programme;
const office = fixture("../packs/rule-sheets/up/da-commercial-office.json");
const given = (name: string, content: string) => ({
  name,
  mimeType: "application/octet-stream",
  buffer: Buffer.from(content),
});

/** The bye-laws of a building use, with the authority proposed from the pin. */
async function govern(page: Page, use: string) {
  const form = panel(page).getByRole("region", { name: "Choose the bye-law" });
  await expect(form).toHaveAttribute("aria-busy", "false");
  await panel(page).getByLabel("Building use").selectOption({ label: use });
  await panel(page).getByRole("button", { name: "Apply these bye-laws" }).click();
  await expect(panel(page).locator(".rules-sheet")).toContainText(use);
}
async function byeLaw(page: Page, use: string) {
  await openNew(page, "plot");
  await pin(page, undefined, LUCKNOW);
  await front(page);
  await box(page, "Rules").click();
  await govern(page, use);
}

test("the bye-law: each rule with its clause, what it does not check, and another use", async ({
  page,
}) => {
  await byeLaw(page, "Commercial office");
  // § 3.2.4.3 as the orders send offices to it, plots of 1,000 to 3,000 m²: front 6 m.
  const rule = panel(page)
    .getByRole("region", { name: "Rules that govern" })
    .locator('[data-rule="setback.front"]');
  await expect(rule).toContainText("6.00 m");
  await expect(rule).toContainText("plot from 1,000 to below 3,000 m²");
  await expect(rule).toContainText("3.2.4.3");
  // Another use is looked at and left: the one in force stays.
  await panel(page).getByRole("button", { name: "Change authority or use" }).click();
  await panel(page).getByRole("button", { name: /^Keep/ }).click();
  await expect(panel(page).locator(".rules-sheet")).toContainText("Commercial office");
  // And then taken.
  await panel(page).getByRole("button", { name: "Change authority or use" }).click();
  await govern(page, "Residential plotted single unit");
  const unchecked = panel(page).getByRole("region", { name: "Not checked by this sheet" });
  await unchecked.getByText("Not checked by this sheet").click();
  await expect(unchecked.getByText("Corner plot side setback").first()).toBeVisible();
  const notes = panel(page).getByRole("region", {
    name: "Where the bye-law disagrees with itself",
  });
  await notes.getByText("Where the bye-law disagrees with itself").click();
  await expect(notes.getByText("9.2.3 Note-3").first()).toBeVisible();
});

test("the bye-law database: read there, a newer version added, looked at and approved", async ({
  page,
}) => {
  await byeLaw(page, "Commercial office");
  const area = async () =>
    Number(await panel(page).locator("[data-envelope-area]").getAttribute("data-envelope-area"));
  // Front 6, rear and sides 3 m: (30 - 6) × (40 - 9) = 744 m², once the rear side is named.
  await box(page, "Site").click();
  await panel(page).locator('[data-side="C"]').getByRole("radio", { name: "Rear" }).click();
  await box(page, "Rules").click();
  await expect.poll(area).toBeCloseTo(744, 2);
  const next = JSON.parse(await readFile(office, "utf8")) as {
    header: { version: string };
    values: { key: string; rows?: { value: number }[] }[];
  };
  const listed = `Commercial office, version ${next.header.version}`;
  next.header.version = "10";
  const row = next.values.find((v) => v.key === "setback.front")?.rows?.[3];
  if (row === undefined) throw new Error("no fourth row of setback.front");
  // A test value in the row of this plot: 9 m in place of 6.
  row.value = 9;
  await press(page, "site.rules.bye-law-database");
  const database = page.locator('[data-page="byelaws"]');
  await expect(database.getByLabel("State")).toHaveValue("Uttar Pradesh");
  await database.getByLabel("Building use").selectOption({ label: listed });
  await expect(database.locator('[data-rule="far.base"]')).toContainText(
    "road from 12 to below 24 m, built-up area",
  );
  await database
    .getByLabel("Add a newer version from a file")
    .setInputFiles(given("office-10.json", JSON.stringify(next)));
  await expect(database.getByRole("status")).toContainText("is offered the update");
  await database.getByRole("link", { name: "Back" }).click();
  await page.locator(".new-frame[data-shell-ready]").waitFor();
  if (!(await panel(page).isVisible())) await box(page, "Rules").click();
  // Shown before it is taken; approved, 24 × (40 - 12) = 672 m².
  const see = panel(page).getByRole("button", { name: "See the update to version 10" });
  await see.click();
  const changes = panel(page).getByRole("region", { name: "What the update changes" });
  await expect(changes).toContainText("plot from 1,000 to below 3,000 m²: 6.00 m to 9.00 m");
  await expect.poll(area).toBeCloseTo(744, 2);
  // Kept: the version in force stays, and the update can be seen again.
  await changes.getByRole("button", { name: "Keep this version" }).click();
  await expect(changes).toHaveCount(0);
  await expect.poll(area).toBeCloseTo(744, 2);
  await see.click();
  await changes.getByRole("button", { name: "Apply the update" }).click();
  await expect.poll(area).toBeCloseTo(672, 2);
});

test("the elements table: what needs input, answered and edited in its row", async ({ page }) => {
  await openNew(page, "block");
  await box(page, "Elements").click();
  const table = panel(page).locator("[data-elements]");
  const row = table.locator('[data-kind-group="block"] [data-element-row]');
  await expect(row.locator("[data-level-reached]")).toHaveText("Brief");
  await table.getByLabel("Needs input").check();
  await expect(row).toBeVisible();
  let before = await names(page);
  await row.getByLabel(/: Occupancy \(NBC group\)$/).selectOption({ label: "C Institutional" });
  await gained(page, before, "object.set_properties");
  // Nothing is asked about it any more; its levels stay in the list.
  await expect(row).toHaveCount(0);
  await table.getByLabel("Needs input").uncheck();
  await expect(row.locator("[data-level-reached]")).toHaveText("LOD 100");
  before = await names(page);
  await type(row.getByLabel(/: Width$/), "12");
  await gained(page, before, "object.set_properties");
  await expect(row.getByLabel(/: Width$/)).toHaveValue("12.000 m");
});

test("the questions about an element: its level, answered in Parameters", async ({ page }) => {
  await openNew(page, "block");
  await clickAt(page, [15, 20]);
  const fold = parameters(page).getByRole("button", { name: /^Questions about it/ });
  if ((await fold.getAttribute("aria-expanded")) === "false") await fold.click();
  const q = parameters(page).locator("[data-questions]");
  await expect(q.locator("[data-level-reached]")).toHaveText("Brief");
  await expect(q.locator("[data-level-target]")).toHaveText("LOD 100");
  await expect(q.locator("[data-question]")).toHaveCount(1);
  const before = await names(page);
  await q.getByLabel("Occupancy (NBC group)", { exact: true }).selectOption("B");
  await gained(page, before, "object.set_properties");
  await expect(q.locator("[data-level-reached]")).toHaveText("LOD 100");
  await expect(q.locator("[data-question]")).toHaveCount(0);
});

test("the rooms wanted: a template, its totals, a relation, an empty start and own rooms", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await openNew(page, "empty");
  const r = rooms(page);
  await program(page, "area-schedule");
  await r.getByLabel("Template").selectOption("house-3bed");
  let before = await names(page);
  await r.getByRole("button", { name: "Use template" }).click();
  await gained(page, before, "programme.set");
  // The house of the library: 169.20 m² and 10% of it to walk in, 186.12 m².
  await expect(r.locator('[data-total="carpet"]')).toHaveText("169.20 m²");
  await expect(r.locator('[data-total="circulation"]')).toHaveText("16.92 m²");
  await expect(r.locator('[data-total="gross"]')).toHaveText("186.12 m²");
  await inStep(page);

  await program(page, "adjacency-matrix");
  const pair = r.getByLabel("Dining and Kitchen");
  await expect(pair).toHaveValue("adjacent");
  before = await names(page);
  await pair.selectOption("apart");
  await gained(page, before, "adjacency.set");
  await expect(pair).toHaveValue("apart");
  await undo(page);
  await expect(pair).toHaveValue("adjacent");
  await inStep(page);

  await program(page, "area-schedule");
  before = await names(page);
  await r.getByRole("button", { name: "Start empty", exact: true }).click();
  await gained(page, before, "programme.set");
  await inStep(page);
  await program(page, "room-list");
  await r.getByLabel("New room: name").fill("Study");
  await r.getByLabel("New room: space type").selectOption("study");
  await r.getByLabel("New room: area").fill("12");
  await r.getByLabel("New room: count").fill("2");
  before = await names(page);
  await r.getByRole("button", { name: "Add room", exact: true }).click();
  await gained(page, before, "programme.set");
  await expect(r.locator('[data-own-row="Study"] [data-required]')).toHaveText("24.00 m²");
  await inStep(page);

  await r.getByRole("button", { name: "Details of Study" }).click();
  const row = async () => (await programme(page))?.rows[0];
  for (const [field, text, want] of [
    ["department", "Private", { unit: "Private" }],
    ["clear height wanted", "3.6", { height: 3.6 }],
    ["notes", "Faces the garden", { notes: "Faces the garden" }],
  ] as const) {
    await type(r.getByLabel(`Study: ${field}`, { exact: true }), text);
    await expect.poll(row).toMatchObject(want);
    await inStep(page);
  }
  await r.getByLabel("Study: storey", { exact: true }).selectOption("first");
  await expect.poll(row).toMatchObject({ level: "first" });
  await inStep(page);
  await r.getByLabel("Study: new tag", { exact: true }).fill("Phase");
  await r.getByLabel("Study: new tag's value", { exact: true }).fill("1");
  await r.getByRole("button", { name: "Add tag" }).click();
  await expect.poll(row).toMatchObject({ tags: [{ category: "Phase", value: "1" }] });
  await inStep(page);
  await r.getByRole("button", { name: "Remove Study", exact: true }).click();
  await expect(r.locator("[data-own-row]")).toHaveCount(0);
});

test("a list of rooms pasted, its open answers given, and saved as Excel and CSV", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await openNew(page, "empty");
  const r = rooms(page);
  await program(page, "room-list");
  await r.getByRole("button", { name: "Import a list" }).click();
  await r
    .getByLabel("Paste cells here")
    .fill(
      "Room,Space type,Nos,Area (sqm)\nKitchen,Kitchen,1,9\nZzyzx,,1,6\nStore,Store,,4\nTotal,,,99",
    );
  await r.getByRole("button", { name: "Read these cells" }).click();
  // No type for the second row and no count for the third: both wait for the person.
  await expect(r.locator("[data-waiting]")).toHaveCount(2);
  await r.getByRole("button", { name: "Leave out row 3" }).click();
  await type(r.getByLabel("Row 4: count"), "1");
  const before = await names(page);
  await r.getByRole("button", { name: "Apply 2 rows" }).click();
  await gained(page, before, "programme.set");
  expect((await programme(page))?.rows).toMatchObject([
    { name: "Kitchen", type: "kitchen", count: 1, size: { area: 9 } },
    { name: "Store", type: "store", count: 1, size: { area: 4 } },
  ]);
  await inStep(page);
  // A file whose headings nobody knows: its columns are matched by hand.
  await r.getByRole("button", { name: "Import a list" }).click();
  await r
    .locator('input[type="file"]')
    .setInputFiles(given("rooms.csv", "Alpha,Beta,Gamma\nKitchen,2,9\n"));
  await r.getByLabel("Headings are in").selectOption("0");
  for (const [i, what] of ["name", "count", "area"].entries())
    await r.locator(`[data-import-column="${String(i)}"]`).selectOption(what);
  await expect(r.getByRole("button", { name: "Apply 1 row" })).toBeVisible();
  await r.getByRole("button", { name: "Cancel" }).click();
  for (const [name, file] of [
    ["Save as Excel", "programme.xlsx"],
    ["Save as CSV", "programme.csv"],
  ] as const) {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      r.getByRole("button", { name }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(file);
    const bytes = await readFile(await download.path());
    // A spreadsheet is a zip, which begins with PK; the other is plain text with the rooms.
    if (file.endsWith("xlsx")) expect(bytes.subarray(0, 2).toString("latin1")).toBe("PK");
    else expect(bytes.toString("utf8")).toContain("Kitchen");
  }
});

test("the targets: by room, department and storey, filtered, within a tolerance", async ({
  page,
}) => {
  await openNew(page, "programme");
  const r = rooms(page);
  await program(page, "area-targets");
  // The prepared model asks for 4 + 5 + 6 = 15 m², 10 of them in Service and 5 upstairs.
  const all = r.locator("[data-target-all] [data-target]");
  await expect(all).toHaveText("15.00 m²");
  for (const [label, value, sum] of [
    ["Storey", "first", "5.00 m²"],
    ["Department", "Service", "10.00 m²"],
    ["Counts as", "gross", "6.00 m²"],
  ] as const) {
    await r.getByLabel(label, { exact: true }).selectOption(value);
    await expect(all).toHaveText(sum);
    await r.getByLabel(label, { exact: true }).selectOption("");
  }
  const rows = r.locator("table").first();
  for (const [by, has, not] of [
    ["Departments", "Service", "Larder"],
    ["Storeys", "first", "Larder"],
    ["Rooms", "Larder", undefined],
  ] as const) {
    const choice = r.getByRole("radio", { name: by }).or(r.getByRole("button", { name: by }));
    await choice.first().click();
    await expect(rows).toContainText(new RegExp(has, "i"));
    if (not !== undefined) await expect(rows).not.toContainText(not);
    await expect(all).toHaveText("15.00 m²");
  }
  const within = r.getByLabel("Met within, %");
  await type(within, "150");
  await expect(r.getByRole("alert")).toBeVisible();
  await expect(within).toHaveValue("5");
  await type(within, "4");
  await expect(within).toHaveValue("4");
});

test("the targets judged: a tolerance that decides, and rooms by their tag", async ({ page }) => {
  await openNew(page, "programme-linked");
  const r = rooms(page);
  // Guest is drawn with 9 m². Asked for 8, that is 12.5% over.
  await program(page, "room-list");
  let before = await names(page);
  await type(r.getByLabel("Guest: area"), "8");
  await gained(page, before, "programme.set");
  await inStep(page);
  await r.getByRole("button", { name: "Details of Guest" }).click();
  before = await names(page);
  await r.getByLabel("Guest: new tag", { exact: true }).fill("Phase");
  await r.getByLabel("Guest: new tag's value", { exact: true }).fill("1");
  await r.getByRole("button", { name: "Add tag" }).click();
  await gained(page, before, "programme.set");
  await inStep(page);
  await program(page, "area-targets");
  await r.getByLabel("Tag", { exact: true }).selectOption({ label: "Phase: 1" });
  // Guest alone: 8 of the 12 m² asked for.
  const all = r.locator("[data-target-all]");
  await expect(all.locator("[data-target]")).toHaveText("8.00 m²");
  await expect(all.locator("[data-stands]")).toHaveText("Over");
  await type(r.getByLabel("Met within, %"), "20");
  await expect(all.locator("[data-stands]")).toHaveText("Met");
});

test("a value an agent proposes is confirmed in the elements table", async ({ page }) => {
  await openNew(page, "block");
  await clickAt(page, [15, 20]);
  const element = await selected(page);
  const session = await page.evaluate(
    () => JSON.parse(sessionStorage.getItem("arcazar.session") ?? "{}") as { token: string },
  );
  const answer = await page.request.post("/dev/agent-command", {
    headers: { Authorization: `Bearer ${session.token}` },
    data: {
      project: page.url().split("/").at(-1),
      command: {
        name: "object.set_properties",
        version: 1,
        args: {
          lines: [
            { element, property: "arc.block.structural_system", value: "rcc_frame", seen_at: 0 },
          ],
        },
      },
    },
  });
  expect(answer.status(), await answer.text()).toBe(200);
  await box(page, "Elements").click();
  const confirm = panel(page).getByRole("button", { name: /^Confirm / });
  await expect(confirm).toBeVisible({ timeout: 15_000 });
  const before = await names(page);
  await confirm.click();
  await gained(page, before, "property.confirm");
  await expect(confirm).toHaveCount(0);
});

test("the checks of the rooms stand in Issues, and lead to the room", async ({ page }) => {
  await openNew(page, "grid-rooms");
  await box(page, "Issues").click();
  await expect(panel(page).getByRole("button", { name: /^Checks of the rooms/ })).toBeVisible();
  // 2.5 by 2 m is 5 m², too small for a living room.
  const checks = panel(page).locator('[data-panel="planning"], .planning-checks').first();
  await expect(checks).toContainText("Living room");
  // The drawing moves until the room stands in the middle of what the panel leaves free.
  const middle = async () => {
    const plan = await page.locator("[data-plan]").boundingBox();
    const at = await screenOf(page, [11.75, 17]);
    const left = await panel(page).boundingBox();
    if (plan === null || left === null) throw new Error("no plan");
    const x = (left.x + left.width + plan.x + plan.width) / 2;
    return Math.hypot(at.x - x, at.y - plan.y - plan.height / 2);
  };
  const metre = await pixelsPerMetre(page);
  expect(await middle()).toBeGreaterThan(2 * metre);
  await checks.getByRole("button").filter({ hasText: "Living room" }).first().click();
  await expect.poll(middle).toBeLessThan(metre);
});

test("Activity: whose changes, the exact form, the element, and the issues of a run", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await openNew(page, "plot");
  await useOwnSheet(page, "TEST-A");
  await box(page, "Activity").click();
  const entries = panel(page).locator(".action-entry");
  const people = (await names(page)).length;
  await expect(entries).toHaveCount(people);
  const by = (who: string) =>
    panel(page)
      .getByRole("radiogroup", { name: "Show actions by" })
      .or(panel(page).getByRole("group", { name: "Show actions by" }))
      .getByText(who, { exact: true })
      .click();
  await by("Agents");
  await expect(entries).toHaveCount(0);
  await by("People");
  await expect(entries).toHaveCount(people);
  await by("Everyone");
  await panel(page).getByText("Exact form").first().click();
  await expect(panel(page).locator(".action-exact").first()).toContainText("{");

  // The first of two options made by the test model is kept: its change is an agent's.
  await openChat(page);
  await chat(page).getByRole("button", { name: "Massing options" }).click();
  await chat(page).getByRole("button", { name: "Make the options" }).click();
  await expect(run(page)).toHaveAttribute("data-state", "waiting", { timeout: 120_000 });
  await chat(page)
    .getByRole("button", { name: /^Keep / })
    .first()
    .click();
  const sure = chat(page).getByRole("button", { name: "Keep it all the same" });
  const kept = chat(page).getByRole("button", { name: "Go back to the earlier option" });
  await expect(sure.or(kept)).toBeVisible({ timeout: 30_000 });
  if (await sure.isVisible()) await sure.click();
  await linkReady(page);
  await inStep(page);
  if (!(await entries.first().isVisible())) await box(page, "Activity").click();
  await by("Agents");
  await expect.poll(() => entries.count()).toBeGreaterThan(0);
  // The kept option has a history of its own, which begins with the agent's change.
  await by("People");
  await expect(entries).toHaveCount(0);
  await by("Agents");
  await entries.first().click();
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBeTruthy();
  await panel(page).getByRole("button", { name: "Issues of this run" }).first().click();
  await expect(panel(page)).toHaveAttribute("aria-label", "Issues");
  await expect(panel(page)).toContainText("Issues of one agent run");
});

test("an assistant connected: its address, token and line copied", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openNew(page, "block");
  await openChat(page);
  await button(page, "AI settings").first().click();
  const connect = page.locator(".settings-body");
  await page.locator(".settings-nav").getByText("Outside assistants", { exact: true }).click();
  await button(page, "Connect an assistant").click();
  await connect.getByLabel("What you call it").fill("My Claude");
  await connect.getByRole("button", { name: "Connect", exact: true }).click();
  const address = await connect.getByLabel("Address").inputValue();
  const token = await connect.getByLabel("Token").inputValue();
  const copied = () => page.evaluate(() => navigator.clipboard.readText());
  await connect.getByRole("button", { name: "Copy address" }).click();
  await expect.poll(copied).toBe(address);
  await connect.getByRole("button", { name: "Copy token" }).click();
  await expect.poll(copied).toBe(token);
  await connect.getByRole("button", { name: "Copy line for Claude Code" }).click();
  await expect.poll(copied).toContain("claude mcp add");
  expect(await copied()).toContain(address);
});

test("a report made in the panel, its PDF and its spreadsheet, and by Arcazar AI", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openNew(page, "plot");
  await useOwnSheet(page, "TEST-A");
  const id = await drawBox(page);
  await type(parameters(page).getByLabel("Floors", { exact: true }), "2");
  await inStep(page);
  await press(page, "concept.promote-to.block");
  await expect
    .poll(async () => (await ask<{ kind: string }>(page, "object", { id })).kind)
    .toBe("block");
  await inStep(page);
  await box(page, "Reports").click();
  await panel(page).getByRole("button", { name: "Make report" }).click();
  const report = panel(page).locator("[data-report]");
  await expect(report.first()).toHaveAttribute("data-state", "done", { timeout: 60_000 });
  for (const [name, file, begins] of [
    ["Download the PDF", "feasibility-report.pdf", "%PDF-"],
    ["Download the spreadsheet", "feasibility-report.xlsx", "PK"],
  ] as const) {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      report.first().getByRole("button", { name }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(file);
    const bytes = await readFile(await download.path());
    expect(bytes.subarray(0, begins.length).toString("latin1")).toBe(begins);
  }
  await openChat(page);
  await chat(page).getByRole("button", { name: "Report", exact: true }).click();
  await expect(run(page)).toHaveAttribute("data-state", "finished", { timeout: 120_000 });
  // F56: in the list at once, with the panel left open.
  await expect(report).toHaveCount(2);
  await page.screenshot({ path: `${SCREENS}/new-chat-report.png` });
});

test("Arcazar AI: the broken rules said with their figures, and a run stopped", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await openNew(page, "plot");
  await useOwnSheet(page, "TEST-A");
  await openChat(page);
  // The site is still empty: the options begin, and are stopped.
  await chat(page).getByRole("button", { name: "Massing options" }).click();
  await chat(page).getByRole("button", { name: "Make the options" }).click();
  await chat(page).getByRole("button", { name: "Stop", exact: true }).click();
  await expect(run(page)).toHaveAttribute("data-state", "stopped", { timeout: 60_000 });
  await button(page, "Fold the chat").click();

  const id = await drawBox(page);
  await type(parameters(page).getByLabel("Floors", { exact: true }), "7");
  await inStep(page);
  await press(page, "concept.promote-to.block");
  await expect
    .poll(async () => (await ask<{ kind: string }>(page, "object", { id })).kind)
    .toBe("block");
  await inStep(page);
  await openChat(page);
  await button(page, "Ask for something else").click();
  await chat(page).getByRole("button", { name: "Broken rules" }).click();
  await expect(run(page)).toHaveAttribute("data-state", "finished", { timeout: 60_000 });
  // 7 floors of 3 m are 21 m, over the 15 m of TEST-A; 7 × 100 = 700 m² is within its 1,800.
  await expect(run(page).locator("[data-finding]")).toHaveText([
    "Height is over the limit: 21.00 m, and 15.00 m is allowed (clause T-height.max)",
  ]);
});

test("Arcazar AI: a brief becomes rows of rooms, which the person keeps", async ({ page }) => {
  test.setTimeout(120_000);
  await openNew(page, "empty");
  await openChat(page);
  await chat(page).getByRole("button", { name: "Programme from a brief" }).click();
  const job = chat(page).getByRole("group", { name: "Programme from a brief" });
  await job
    .getByRole("textbox")
    .fill("We need three bedrooms, about 150 sq ft each, and a kitchen. Keep 20% circulation.");
  await job.getByRole("button", { name: "Read the brief" }).click();
  await expect(run(page)).toHaveAttribute("data-state", "waiting", { timeout: 60_000 });
  // 3 × 150 sq ft = 450 × 0.09290304 = 41.81 m².
  await expect(run(page).locator("[data-brief-row]").nth(0)).toContainText("41.81 m²");
  expect((await names(page)).includes("programme.set")).toBe(false);
  await run(page)
    .getByRole("button", { name: /^Keep / })
    .click();
  await linkReady(page);
  // The project opens again on what was kept.
  await expect
    .poll(async () => (await programme(page).catch(() => undefined))?.rows.length)
    .toBe(2);
  await program(page, "room-list");
  await expect(rooms(page)).toContainText("Bedroom");
  await expect(says(page)).toBeAttached();
});
