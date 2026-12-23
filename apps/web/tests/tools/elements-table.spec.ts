/**
 * B0.11 module D2 (`web.elements`, D-098): the Elements table, a heading tab of the Properties
 * panel. It lists the open option's elements from the stored register, grouped by kind, with the
 * level reached and the target and a "Needs input" filter; questions and entered values are fields
 * (Enter sends through the register's route), computed values are read-only. The model, the
 * Properties panel and the table agree after an answer, an edit and an undo (V12). A planted
 * fault shows "This panel stopped working" with Report while the rest works; switched off, the
 * table is hidden and editing goes on (V27).
 *
 * The block is 10 × 12.5 m, 2 floors of 3 m: footprint 125 m². Its one open question for LOD 100
 * is the occupancy group (catalogue, as in `element-questions.spec.ts`).
 */
import { expect, test, type Page } from "@playwright/test";
import type { RawCommand } from "../../src/state/generated/core-api.js";
import {
  ask,
  blockOnScreen,
  clickAt,
  openPlan,
  openPrepared,
  pickBlock,
  property,
  selected,
  showFigures,
  showProperties,
} from "../canvas.js";
import {
  createProject,
  inStep,
  linkReady,
  newPerson,
  signIn,
  signInByScreen,
  signInPage,
} from "../session.js";
import { SCREENS, showPlanned } from "../workspace.js";

/**
 * The block made on screen (B0.18 R32): Concept > Box with Width 10 m and Depth 12.5 m typed in
 * its options, a click on the plan at (15, 20), Floors 2 in Properties, Concept > Promote to >
 * Block, and its Name typed in Properties as "Block A". The Box tool's floor height is 3 m. The
 * block is left selected with the Properties panel showing; its identity is returned.
 */
async function withBlock(page: Page): Promise<string> {
  await linkReady(page);
  await inStep(page);
  await page.locator("[data-plan][data-ready]").waitFor();
  const block = await blockOnScreen(page, [15, 20], 2, { width: "10 m", depth: "12.5 m" });
  // B0.18 (D-121 item 4): the Properties panel is the left dock's third tab.
  await showProperties(page);
  await property(page, "Name").fill("Block A");
  await property(page, "Name").press("Enter");
  await inStep(page);
  return block;
}

const panel = (page: Page) => page.locator('[data-panel="properties"]');
const table = (page: Page) => panel(page).locator("[data-elements]");
const row = (page: Page, block: string) => table(page).locator(`[data-element-row="${block}"]`);
const cell = (page: Page, block: string, name: string) =>
  row(page, block).getByLabel(`Block A: ${name}`, { exact: true });

async function openTab(page: Page, name: "Elements" | "Properties"): Promise<void> {
  await panel(page).getByRole("tab", { name, exact: true }).click();
}

/** Arms a tool of the Architecture tab, through its group's pop-up when the group is folded. */
async function architectureTool(page: Page, id: string, group: string): Promise<void> {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Architecture", exact: true }).click();
  const onBar = page.locator(`[data-bar="tools"] [data-control="${id}"]`);
  if ((await onBar.count()) === 0) {
    await page.getByRole("button", { name: `All ${group} tools` }).click();
    await page.getByRole("dialog").locator(`[data-control="${id}"]`).click();
  } else {
    await onBar.click();
  }
}

const planOptions = (page: Page) => page.locator("[data-plan] .plan-options");

/** The kinds of an object's children, as the core holds them. */
async function kindsBelow(page: Page, id: string): Promise<string[]> {
  return (await ask<{ kind: string }[]>(page, "children", { id })).map((c) => c.kind);
}

async function width(page: Page, block: string): Promise<number> {
  const o = await ask<{ parameters: { footprint: { box: { width: number } } } }>(page, "object", {
    id: block,
  });
  return o.parameters.footprint.box.width;
}

test("V12: answer, edit and undo in the table; the model, Properties and the table agree", async ({
  page,
  request,
}) => {
  const who = await signIn(request);
  const project = await createProject(request, who, "Elements table");
  await signInPage(page, who);
  await page.goto(`/projects/${project}`);
  const block = await withBlock(page);
  await openTab(page, "Elements");

  await expect(table(page).locator('[data-kind-group="block"]')).toBeVisible();
  await expect(row(page, block).locator("[data-level-reached]")).toHaveText("Brief");
  await expect(row(page, block).locator("[data-level-target]")).toHaveText("LOD 100");
  await expect(cell(page, block, "Width")).toHaveValue("10.000 m");
  // Computed by the core: shown, not editable.
  await expect(cell(page, block, "Footprint area")).toHaveValue("125.00 m²");
  await expect(cell(page, block, "Footprint area")).toHaveAttribute("readonly", "");
  // "Needs input" keeps the block, which has a question open.
  await table(page).getByLabel("Needs input").check();
  await expect(row(page, block)).toBeVisible();

  // The question answered in the table: group C chosen from the list of named groups (B0.18
  // R28; before, "c" was typed); the level rises to LOD 100.
  const groups = await cell(page, block, "Occupancy (NBC group)")
    .locator("option")
    .evaluateAll((all) =>
      all.filter((o) => (o as HTMLOptionElement).value !== "").map((o) => o.textContent),
    );
  expect(groups).toEqual([
    "A Residential",
    "B Educational",
    "C Institutional",
    "D Assembly",
    "E Business",
    "F Mercantile",
    "G Industrial",
    "H Storage",
    "J Hazardous",
  ]);
  await cell(page, block, "Occupancy (NBC group)").selectOption({ label: "C Institutional" });
  await inStep(page);
  // With no question left, "Needs input" hides the block; without the filter it shows again.
  await expect(row(page, block)).toHaveCount(0);
  await table(page).getByLabel("Needs input").uncheck();
  await expect(row(page, block).locator("[data-level-reached]")).toHaveText("LOD 100");
  await expect(cell(page, block, "Occupancy (NBC group)")).toHaveValue("C");

  // A cell edited: 12 m wide. 12 × 12.5 = 150 m².
  await cell(page, block, "Width").fill("12");
  await cell(page, block, "Width").press("Enter");
  await inStep(page);
  await expect(cell(page, block, "Width")).toHaveValue("12.000 m");
  await expect(cell(page, block, "Footprint area")).toHaveValue("150.00 m²");
  expect(await width(page, block)).toBe(12);
  await page.screenshot({ path: `${SCREENS}/b0.11-d2-elements-table.png` });
  await openTab(page, "Properties");
  await expect(property(page, "Width")).toHaveValue("12.000 m");
  await expect(panel(page).locator("[data-level-reached]")).toHaveText("LOD 100");

  // Undo the width: all three agree on 10 m again.
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await inStep(page);
  expect(await width(page, block)).toBe(10);
  await expect(property(page, "Width")).toHaveValue("10.000 m");
  await openTab(page, "Elements");
  await expect(cell(page, block, "Width")).toHaveValue("10.000 m");
  await expect(cell(page, block, "Footprint area")).toHaveValue("125.00 m²");
});

test("R21, V17: the project's units read in plain words in the table; areas follow the system", async ({
  page,
}) => {
  // B0.18 T22, fault F4 of Claude's try-out (step B4): the project row showed "imperial" and
  // "ft_in", and empty area units. The names are those of the projects page and Manage > Project
  // information and units; areas follow the system, as in the core's unit choice (D-127 item 3).
  // Only the screen is used (R32): a person signs in and creates an Imperial project.
  await signInByScreen(page, newPerson("elements-units"));
  await page.getByLabel("New project name").fill("Elements in feet");
  await page.getByLabel("Unit system", { exact: true }).selectOption("Imperial");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.locator("[data-shell-ready]")).toBeVisible();
  await inStep(page);
  await showProperties(page);
  await openTab(page, "Elements");
  const project = table(page).locator('[data-element-row="project"]');
  const unit = (label: string) => project.getByLabel(new RegExp(`: ${label}$`));
  await expect(unit("Unit system")).toHaveValue("Imperial");
  await expect(unit("Length unit")).toHaveValue("Feet and inches");
  await expect(unit("Area unit")).toHaveValue("Square feet");
  await expect(unit("Plot area unit")).toHaveValue("Square feet");
  // Shown, not chosen here: the units are changed in Manage > Project information and units.
  for (const label of ["Unit system", "Length unit", "Area unit", "Plot area unit"])
    await expect(unit(label)).toHaveAttribute("readonly", "");
  await expect(project).not.toContainText(/\b(imperial|metric|ft_in|m2|ft2|yd2)\b/);
  await project.evaluate((e) => {
    e.scrollIntoView({ block: "center" });
  });
  await page.screenshot({ path: `${SCREENS}/b0.18-t22-elements-units.png` });
});

/** A cell of the table, by its kind's group and the property's label. */
const cellOf = (page: Page, kind: string, label: string) =>
  table(page)
    .locator(`[data-kind-group="${kind}"]`)
    .getByLabel(new RegExp(`: ${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`))
    .first();

/** What a person reads in a cell: the name chosen in a list, or a field's text. */
const chosen = (page: Page, kind: string, label: string) =>
  cellOf(page, kind, label).evaluate((e) =>
    e instanceof HTMLSelectElement
      ? e.selectedOptions[0]?.textContent
      : (e as HTMLInputElement).value,
  );

/** The list's "not set" entry: offered only while nothing is set (it would do nothing after). */
const notSet = (page: Page, kind: string, label: string) =>
  cellOf(page, kind, label).locator('option[value=""]');

test("F10: plain names for a room's type, a grid's form and a block's structural system", async ({
  page,
}) => {
  // B0.18 T22, fault F10 of Claude's try-out (step D9): the table showed the codes
  // "living_room" and "rectangular". The names come from the core: the space-type library and
  // the catalogue's names of a choice's values (every choice has them, D-130); the value stored
  // stays the code.
  // Only the screen is used (R32): the block is the Box tool's 10 by 10 m at (15, 20), so x 10
  // to 20 and y 15 to 25, with 2 floors; a grid drawn on it with the Grid tool at (10, 15); a
  // Living room drawn as a rectangle from (11, 16) to (14, 19) on Level 1.
  await openPlan(page, false);
  const block = await blockOnScreen(page, [15, 20], 2);
  await architectureTool(page, "architecture.datum.grid", "Datum");
  await planOptions(page).getByLabel("Bays across").fill("4, 4");
  await planOptions(page).getByLabel("Bays along").fill("5");
  await clickAt(page, [10, 15]);
  await expect.poll(() => kindsBelow(page, block)).toContain("grid");
  await architectureTool(page, "architecture.build.rooms-and-areas", "Build");
  await planOptions(page).getByLabel("Level").selectOption({ label: "Box, Level 1" });
  await planOptions(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  await planOptions(page).getByLabel("Room type").selectOption("living_room");
  await clickAt(page, [11, 16]);
  await clickAt(page, [14, 19]);
  await selected(page, block);
  await inStep(page);
  await showProperties(page);
  await openTab(page, "Elements");

  // The room's type, chosen from the library's names; the code is stored.
  await expect(cellOf(page, "space", "Space type")).toHaveValue("living_room");
  expect(await chosen(page, "space", "Space type")).toBe("Living room");
  // The grid's form, by the catalogue's names.
  await expect(cellOf(page, "grid", "Grid form")).toHaveValue("rectangular");
  expect(await chosen(page, "grid", "Grid form")).toBe("Rectangular");
  await expect(cellOf(page, "grid", "Grid form").locator("option")).toHaveText([
    "not set",
    "Rectangular",
    "Radial",
    "Skewed",
    "Irregular",
  ]);
  // The form is set, so "not set" would do nothing: it is not offered.
  await expect(notSet(page, "grid", "Grid form")).toBeDisabled();
  // A choice with no value yet, chosen by its name: the block's structural system, asked once
  // the design phase is D2 (the block's target becomes LOD 200, catalogue.json milestones). Its
  // "not set" is offered until then, and not after.
  await cellOf(page, "project", "Design phase (milestone)").selectOption({ label: "D2 Concept" });
  await inStep(page);
  const system = cellOf(page, "block", "Structural system");
  await expect(notSet(page, "block", "Structural system")).toBeEnabled();
  await system.selectOption({ label: "RCC frame" });
  await inStep(page);
  await expect(system).toHaveValue("rcc_frame");
  expect(await chosen(page, "block", "Structural system")).toBe("RCC frame");
  await expect(notSet(page, "block", "Structural system")).toBeDisabled();
  const project = table(page).locator('[data-element-row="project"]');
  await expect(project).not.toContainText(/\b(living_room|rectangular)\b/);
  await expect(table(page)).not.toContainText(
    /\b(living_room|common_toilet|rectangular|rcc_frame)\b/,
  );

  await cellOf(page, "space", "Space type").evaluate((e) => {
    e.scrollIntoView({ block: "center" });
  });
  await page.screenshot({ path: `${SCREENS}/b0.18-t22-elements-names.png` });
});

test("F20: Design phase is a list; a refusal is said on the row", async ({ page }) => {
  // B0.18 T22, fault F20 of Claude's try-out (step R38): "Concept" typed in Design phase was
  // cleared with no word on the row, and there was no list. The prepared model `block` (D-131 item 5):
  // the Box tool's 10 by 10 m at (15, 20), with 2 floors, picked with Select.
  await openPrepared(page, "block");
  const block = await pickBlock(page);
  await inStep(page);
  await showProperties(page);
  await openTab(page, "Elements");

  // Design phase: a list of the catalogue's phases (catalogue.json milestones), not a field.
  const phase = cellOf(page, "project", "Design phase (milestone)");
  await expect(phase.locator("option")).toHaveText([
    "not set",
    "D1 Brief and feasibility",
    "D2 Concept",
    "D3 Schematic design and approval drawings",
    "D4 Design development",
    "D5 Technical coordination",
    "D6 Documentation and tender",
  ]);
  await phase.selectOption({ label: "D2 Concept" });
  await inStep(page);
  await expect(phase).toHaveValue("D2");
  expect(
    (
      await ask<{ properties: { property: string; text: string }[] }>(page, "element_properties", {
        element: "project",
      })
    ).properties.find((p) => p.property === "arc.project.milestone")?.text,
  ).toBe("D2");

  // A refused value says why on its row and does not vanish without a word.
  const width = table(page)
    .locator(`[data-element-row="${block}"]`)
    .getByLabel(/: Width$/);
  await width.fill("twelve");
  await width.press("Enter");
  const why = table(page).locator(`[data-element-row="${block}"] [data-refusal="arc.width"]`);
  await expect(why).toContainText("twelve is not a length I can read");
  await expect(width).toHaveValue("10.000 m");
  await why.evaluate((e) => {
    e.scrollIntoView({ block: "center" });
  });
  await page.screenshot({ path: `${SCREENS}/b0.18-t22-elements-refusal.png` });
  // Taken the next time: the word goes.
  await width.fill("11");
  await width.press("Enter");
  await expect(width).toHaveValue("11.000 m");
  await expect(why).toHaveCount(0);

  // Once a phase is set, "not set" would do nothing: it is not offered.
  await expect(notSet(page, "project", "Design phase (milestone)")).toBeDisabled();
});

test("F25: the site's coverage and floor area ratio read as Figures shows them", async ({
  page,
}) => {
  // B0.18 T22, fault F25 of the R38 third sitting: Elements showed the site's coverage as
  // "0.150900358123…", cut off at the box edge. Only the screen is used (R32): plot F2 typed in
  // Site > Bearings and distances (30 × 40 = 1200 m²), and the Box tool's 10 by 10 m block at
  // (15, 20) with 2 floors. Coverage 100 ÷ 1200 = 0.0833… shows 0.08; floor area ratio
  // 2 × 100 ÷ 1200 = 0.1666… shows 0.17, to two decimals as in Figures.
  await openPlan(page);
  await blockOnScreen(page, [15, 20], 2);
  await inStep(page);
  await showFigures(page);
  await expect(page.locator('[data-figure="ground_coverage"]')).toHaveText("0.08");
  await expect(page.locator('[data-figure="far_achieved"]')).toHaveText("0.17");
  await showProperties(page);
  await openTab(page, "Elements");
  await expect(cellOf(page, "site", "Ground coverage achieved")).toHaveValue("0.08");
  await expect(cellOf(page, "site", "Floor area ratio achieved")).toHaveValue("0.17");
  await cellOf(page, "site", "Ground coverage achieved").evaluate((e) => {
    e.scrollIntoView({ block: "center" });
  });
  await page.screenshot({ path: `${SCREENS}/b0.18-t22-elements-ratios.png` });
});

test("a table edit shows at once, and a second edit right after it is taken", async ({
  page,
  request,
}) => {
  // Review of the close: an edit through the register's route reached the open model only at
  // the link's next check of the server (every 3 s). Meanwhile the cell showed the old value,
  // and a second edit carried the old reading and was refused as out of date.
  const who = await signIn(request);
  const project = await createProject(request, who, "Quick edits");
  await signInPage(page, who);
  await page.goto(`/projects/${project}`);
  const block = await withBlock(page);
  await openTab(page, "Elements");
  await expect(cell(page, block, "Width")).toHaveValue("10.000 m");
  await cell(page, block, "Width").fill("12");
  await cell(page, block, "Width").press("Enter");
  // Well inside the link's 3-second check.
  await expect(cell(page, block, "Width")).toHaveValue("12.000 m", { timeout: 2000 });
  await cell(page, block, "Width").fill("11");
  await cell(page, block, "Width").press("Enter");
  await expect(cell(page, block, "Width")).toHaveValue("11.000 m", { timeout: 2000 });
  // 11 × 12.5 = 137.5 m².
  await expect(cell(page, block, "Footprint area")).toHaveValue("137.50 m²");
  expect(await width(page, block)).toBe(11);
  await expect(page.locator("[data-status-message]")).not.toContainText(/out of date|changed/i);
});

test("V27: a fault in the table shows its message with Report; switched off, it is hidden", async ({
  page,
  request,
}) => {
  const who = await signIn(request);
  const project = await createProject(request, who, "Elements fault");
  await signInPage(page, who);
  await page.addInitScript(() => {
    sessionStorage.setItem("arcazar.plant", "web.elements.table");
  });
  await page.goto(`/projects/${project}`);
  await withBlock(page);
  await openTab(page, "Elements");

  const fault = panel(page).locator('[data-fault="web.elements.failed"]');
  await expect(fault).toContainText("This panel stopped working");
  await expect(fault).toContainText("A fault planted by a test.");
  await showPlanned(page);
  await expect(fault.getByRole("button", { name: "Report" })).toBeVisible();
  await expect(table(page).locator("[data-element-row]")).toHaveCount(0);
  // The canvas and the Properties panel still work, and editing goes on.
  await expect(page.locator("[data-plan][data-ready]")).toBeVisible();
  await openTab(page, "Properties");
  await property(page, "Width").fill("11");
  await property(page, "Width").press("Enter");
  await expect(property(page, "Width")).toHaveValue("11.000 m");
  await inStep(page);

  // Switched off for this account: the table is hidden, and says editing goes on.
  const off = await request.post("/dev/register-off", { headers: who.headers });
  expect(off.status(), await off.text()).toBe(200);
  await openTab(page, "Elements");
  await expect(panel(page).locator("[data-elements-off]")).toContainText(
    "The elements table is off. Editing goes on.",
  );
  await expect(fault).toHaveCount(0);
  await expect(table(page)).toHaveCount(0);
  await openTab(page, "Properties");
  await property(page, "Width").fill("13");
  await property(page, "Width").press("Enter");
  await expect(property(page, "Width")).toHaveValue("13.000 m");
});

test("D-100: a value outside its usual range is kept and noted, in the table and in Properties", async ({
  page,
  request,
}) => {
  // The owner's review: checks are references. Fire resistance is usually 0 to 480 minutes
  // (properties.json); 600 is kept, with a note, and nothing is refused.
  const who = await signIn(request);
  const project = await createProject(request, who, "Unusual values");
  await signInPage(page, who);
  await page.goto(`/projects/${project}`);
  const block = await withBlock(page);
  const { position } = await ask<{ position: number }>(page, "element_properties", {
    element: block,
  });
  // Not yet on screen (B0.18 T13, still reported by the scan of R32): no screen sets a block's
  // fire resistance today (required from LOD 350; the target is LOD 100 and has no field).
  await page.evaluate(
    async ([element, seen]) => {
      await window.arcazar?.apply({
        name: "object.set_properties",
        version: 1,
        args: { lines: [{ element, property: "arc.fire_rating", value: 600, seen_at: seen }] },
      });
    },
    [block, position] as const,
  );
  await inStep(page);
  const note = "Outside the usual range, 0 to 480 min. A reference, not a limit.";
  const where = '[data-note="arc.fire_rating"]';
  await expect(panel(page).locator(where)).toHaveText(`Fire resistance: 600 min. ${note}`);
  await page.screenshot({ path: "test-results/d100-unusual-value-panel.png" });
  await openTab(page, "Elements");
  await expect(cell(page, block, "Fire resistance")).toHaveValue("600 min");
  await expect(table(page).locator(where)).toHaveText(note);
  await table(page)
    .locator(where)
    .evaluate((e) => {
      e.scrollIntoView({ block: "center" });
    });
  await page.screenshot({ path: "test-results/d100-unusual-value-table.png" });
});

/**
 * Not yet on screen (B0.18 T13, still reported by the scan of R32): the long list's set-up of a
 * zone and a block of no levels through the page link. No screen adds a zone today, and a block
 * made on screen comes with one level per floor, so the screen cannot make this test's four rows
 * (site, zone, block, project). Kept as it was until the owner decides.
 */
const ZONE = "0193c000000070008000000000000e01";
const BLOCK = "0193c000000070008000000000000e02";

const commands: RawCommand[] = [
  {
    name: "zone.add",
    version: 1,
    args: { id: ZONE, parent: "site", name: "Z", use: "residential" },
  },
  {
    name: "block.add",
    version: 1,
    args: {
      id: BLOCK,
      parent: ZONE,
      name: "Block A",
      footprint: { box: { centre: [10, 10], width: 10, depth: 12.5, rotation: 0 } },
      floors: 2,
      floor_height: 3,
      base_level: 0,
    },
  },
];

async function withBlockByLink(page: Page): Promise<void> {
  await linkReady(page);
  await inStep(page);
  for (const c of commands) {
    await page.evaluate(async (x) => {
      await window.arcazar?.apply(x);
    }, c);
  }
  await page.evaluate((id) => {
    window.arcazar?.select(id);
  }, BLOCK);
  await inStep(page);
  // B0.18 (D-121 item 4): the Properties panel is the left dock's third tab.
  await showProperties(page);
}

test("a long Elements list scrolls inside the panel; the panel stays within the window", async ({
  page,
  request,
}) => {
  // Found at module G (D-100): with the site, a zone, a block and the project listed, the Properties
  // panel grew past the window's foot and the whole page scrolled.
  const who = await signIn(request);
  const project = await createProject(request, who, "Long list");
  await signInPage(page, who);
  await page.goto(`/projects/${project}`);
  await withBlockByLink(page);
  await openTab(page, "Elements");
  await expect(table(page).locator("[data-element-row]")).toHaveCount(4);
  const screen = page.viewportSize()?.height ?? 0;
  // B0.18 (D-121 item 4): the panel is the left dock's third tab, so the dock that holds it is
  // measured, and its body scrolls.
  const dock = page.locator("section[data-panel]").filter({ has: panel(page) });
  const box = await dock.boundingBox();
  expect(box).not.toBeNull();
  expect((box?.y ?? Infinity) + (box?.height ?? 0)).toBeLessThanOrEqual(screen);
  const body = dock.locator("[data-panel-body]");
  const [scroll, shown] = await body.evaluate((e) => [e.scrollHeight, e.clientHeight] as const);
  expect(scroll).toBeGreaterThan(shown);
  expect(await page.evaluate(() => document.scrollingElement?.scrollTop ?? 0)).toBe(0);
});
