/**
 * B0.11 module D1 (`web.properties`, D-097): the Properties panel shows the selected element's
 * level and questions and an agent's proposed values; an answer and a Confirm become commands
 * (V28). The questions sit in their own error boundary: a planted fault there leaves the rest of
 * the panel editing (V29). A project made in feet shows the panel in feet (V21).
 *
 * The block is 10 × 12.5 m, 2 floors of 3 m. From the catalogue, a block needs its name, floors,
 * floor height and occupancy group for LOD 100; the first three come with the block made on
 * screen, so the one open question is the occupancy group, and answering it reaches LOD 100.
 */
import { expect, test, type Page } from "@playwright/test";
import {
  ask,
  blockOnScreen,
  clickAt,
  openPlan,
  openPrepared,
  pickBlock,
  property,
  selected,
  showProperties,
} from "../canvas.js";
import { createProject, inStep, linkReady, signIn, signInPage } from "../session.js";
import { SCREENS, showPlanned } from "../workspace.js";

/**
 * The block made on screen (B0.18 R32): Concept > Box with Width 10 m and Depth 12.5 m typed in
 * its options (in metres, whatever the project's units), a click on the plan at (15, 20), Floors 2
 * in Properties, Concept > Promote to > Block. The Box tool's floor height is 3 m. The block is
 * left selected with the Properties panel showing; its identity is returned.
 */
async function withBlock(page: Page): Promise<string> {
  await linkReady(page);
  await inStep(page);
  await page.locator("[data-plan][data-ready]").waitFor();
  const block = await blockOnScreen(page, [15, 20], 2, { width: "10 m", depth: "12.5 m" });
  await inStep(page);
  // B0.18 (D-121 item 4): the Properties panel is the left dock's third tab.
  await showProperties(page);
  return block;
}

const questions = (page: Page) => page.locator('[data-panel="properties"] [data-questions]');

async function commandNames(page: Page): Promise<string[]> {
  const history = await ask<{ kind: string; command?: { name: string } }[]>(page, "history", {
    from: 1,
    limit: 1000,
  });
  return history.filter((e) => e.kind === "command").map((e) => e.command?.name ?? "");
}

test("V28: answering a question raises the level; confirming an agent's value clears its mark", async ({
  page,
  request,
}) => {
  const who = await signIn(request);
  const project = await createProject(request, who, "Questions");
  await signInPage(page, who);
  await page.goto(`/projects/${project}`);
  const block = await withBlock(page);

  const q = questions(page);
  await expect(q.locator("[data-level-reached]")).toHaveText("Brief");
  await expect(q.locator("[data-level-target]")).toHaveText("LOD 100");
  await expect(q.locator("[data-question]")).toHaveCount(1);
  await expect(q.locator("[data-question]")).toContainText("What is the occupancy (NBC group)");

  // B0.18 R28: occupancy is chosen from a list, so a wrong answer cannot be given. The list
  // holds only the groups the core's refusal named (A, B, C, D, E, F, G, H or J), and choosing
  // its empty entry sends nothing.
  const before = await commandNames(page);
  const occupancy = q.getByLabel("Occupancy (NBC group)", { exact: true });
  const values = await occupancy
    .locator("option")
    .evaluateAll((all) => all.map((o) => (o as HTMLOptionElement).value).filter((v) => v !== ""));
  expect(values).toEqual(["A", "B", "C", "D", "E", "F", "G", "H", "J"]);
  await occupancy.selectOption("");
  expect(await commandNames(page)).toEqual(before);

  // Group B chosen: one command, and the level rises to LOD 100.
  await occupancy.selectOption({ label: "B Educational" });
  await expect(q.locator("[data-level-reached]")).toHaveText("LOD 100");
  await expect(q.locator("[data-question]")).toHaveCount(0);
  await inStep(page);
  expect(await commandNames(page)).toEqual([...before, "object.set_properties"]);

  // A stand-in agent run proposes a structural system through the server.
  // R32 exemption (allow-list): the agent-proposal request, until B0.7 gives proposals a screen.
  const agent = await request.post("/dev/agent-command", {
    headers: who.headers,
    data: {
      project,
      command: {
        name: "object.set_properties",
        version: 1,
        args: {
          lines: [
            {
              element: block,
              property: "arc.block.structural_system",
              value: "rcc_frame",
              seen_at: 0,
            },
          ],
        },
      },
    },
  });
  expect(agent.status(), await agent.text()).toBe(200);
  const proposed = q.locator('[data-proposed="arc.block.structural_system"]');
  await expect(proposed).toBeVisible({ timeout: 15_000 });
  await expect(proposed).toContainText("Structural system");
  await expect(proposed).toContainText("rcc_frame");
  // Evidence of the screen (design system, rule 7).
  await page
    .locator('[data-panel="properties"]')
    .screenshot({ path: `${SCREENS}/b0.11-d1-levels-and-questions.png` });
  await proposed.getByRole("button", { name: "Confirm Structural system" }).click();
  await expect(proposed).toHaveCount(0);
  await inStep(page);
  const names = await commandNames(page);
  expect(names.slice(-3)).toEqual([
    "object.set_properties",
    "object.set_properties",
    "property.confirm",
  ]);
});

test("V29: a fault in the questions shows its message with Report, and the panel still edits", async ({
  page,
  request,
}) => {
  const who = await signIn(request);
  const project = await createProject(request, who, "Planted fault");
  await signInPage(page, who);
  await page.addInitScript(() => {
    sessionStorage.setItem("arcazar.plant", "web.properties.questions");
  });
  await page.goto(`/projects/${project}`);
  await withBlock(page);

  const panel = page.locator('[data-panel="properties"]');
  const fault = panel.locator("[data-fault]");
  await expect(fault).toContainText("This part of the panel stopped working");
  await expect(fault).toHaveAttribute("data-fault", "web.properties.failed");
  await showPlanned(page);
  await expect(fault.getByRole("button", { name: "Report" })).toBeVisible();
  await expect(questions(page)).toHaveCount(0);
  // The rest of the panel still edits: 12 m wide, as the field shows a length.
  await property(page, "Width").fill("12");
  await property(page, "Width").press("Enter");
  await expect(property(page, "Width")).toHaveValue("12.000 m");
});

test("V21: a project made in feet shows the Properties panel in feet", async ({
  page,
  request,
}) => {
  const who = await signIn(request);
  await signInPage(page, who);
  await page.goto("/");
  await page.getByLabel("New project name").fill("In feet");
  // B0.18 R46: one unit system drop-down; Imperial is feet and inches ("Feet" is gone).
  await page.getByLabel("Unit system", { exact: true }).selectOption("Imperial");
  await page.getByRole("button", { name: "Create project" }).click();
  // Creating a project opens it (B0.18 R18); it is opened again from its link, as before.
  await expect(page.locator("[data-shell-ready]")).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: /In feet/ }).click();
  const id = await withBlock(page);
  // An Imperial project shows feet and inches, to the nearest 1/8 in (D-127 item 3, D-125
  // item 1, D-129 item 3; before, "32.808 ft" and "41.010 ft").
  // 10 m / 0.0254 = 393.7008 in = 32 ft 9.7008 in; 0.7008 × 8 = 5.6 → 6/8: 32′-9 3/4″.
  // 12.5 m / 0.0254 = 492.126 in = 41 ft 0.126 in; 0.126 × 8 = 1.008 → 1/8: 41′-0 1/8″.
  await expect(property(page, "Width")).toHaveValue("32′-9 3/4″");
  await expect(property(page, "Depth")).toHaveValue("41′-0 1/8″");
  // Areas follow too (review of the close): 10 × 12.5 = 125 m²; 1 ft² = 0.092 903 04 m²;
  // 125 / 0.092 903 04 = 1,345.489 ft², shown to two decimals.
  await expect(property(page, "Footprint")).toHaveValue("1,345.49 ft²");
  // A bare number typed is feet: 40 ft = 12.192 m, shown back as 40′-0″ (before, "40.000 ft").
  await property(page, "Width").fill("40");
  await property(page, "Width").press("Enter");
  await expect(property(page, "Width")).toHaveValue("40′-0″");
  const block = await ask<{ values: Record<string, number> }>(page, "object", { id });
  // Footprint 12.192 × 12.5 = 152.4 m².
  expect(Math.abs((block.values.footprint_area ?? 0) - 152.4)).toBeLessThan(1e-9);
  // The unit system question was answered at set-up.
  const shown = await ask<{ properties: { property: string; text: string }[] }>(
    page,
    "element_properties",
    { element: "project" },
  );
  expect(shown.properties.find((p) => p.property === "arc.project.unit_system")?.text).toBe(
    "imperial",
  );
});

test("V21: a project made in centimetres keeps its areas and its plot area in square metres", async ({
  page,
  request,
}) => {
  // R14 and section 3: metres, millimetres or centimetres. B0.18 R46 (D-122 item 3, D-125
  // item 1): areas and the plot area follow the system and are not chosen; no land unit such
  // as acres for now. So the area and plot area are read where the project shows them.
  const who = await signIn(request);
  await signInPage(page, who);
  await page.goto("/");
  await page.getByLabel("New project name").fill("In centimetres");
  await page.getByLabel("Unit system", { exact: true }).selectOption("Metric");
  await page.getByLabel("Length unit", { exact: true }).selectOption("Centimetres");
  await page.getByRole("button", { name: "Create project" }).click();
  // Creating a project opens it (B0.18 R18); it is opened again from its link, as before.
  await expect(page.locator("[data-shell-ready]")).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: /In centimetres/ }).click();
  await withBlock(page);
  // 10 m = 1,000 cm.
  await expect(property(page, "Width")).toHaveValue(/^1,000(\.\d+)? cm$/);
  await expect(property(page, "Footprint")).toHaveValue("125.00 m²");
  const shown = await ask<{ properties: { property: string; text: string }[] }>(
    page,
    "element_properties",
    { element: "project" },
  );
  const text = (id: string) => shown.properties.find((p) => p.property === id)?.text;
  expect(text("arc.project.unit_system")).toBe("metric");
  // The projects page stores no area unit of its own: areas follow the system (B0.18 R46).
  expect(
    shown.properties.some((p) => p.property === "arc.project.area_unit" && p.text !== ""),
  ).toBe(false);
  expect(
    shown.properties.some((p) => p.property === "arc.project.plot_area_unit" && p.text !== ""),
  ).toBe(false);
  // Manage > Project information and units shows the area units that follow Metric.
  await page.getByRole("tab", { name: "Manage", exact: true }).click();
  await page
    .locator('[data-bar="tools"] [data-control="manage.manage.project-information-and-units"]')
    .click();
  const info = page.locator('[data-panel="site"]');
  await expect(info.getByLabel("Area unit", { exact: true })).toHaveText("Square metres");
  await expect(info.getByLabel("Plot area unit", { exact: true })).toHaveText("Square metres");
});

test("a change never blanks the panel's values while the core answers", async ({
  page,
  request,
}) => {
  // Found while checking D2 (pipeline run 48690365237): after every change, each length and
  // area showed "–" until the core's texts came back, so the panel flickered and a selection
  // or half-typed text in a field was disturbed. The last texts now stay until the new ones
  // arrive.
  const who = await signIn(request);
  const project = await createProject(request, who, "No blanking");
  await signInPage(page, who);
  await page.goto(`/projects/${project}`);
  const block = await withBlock(page);
  const width = property(page, "Width");
  await expect(width).toHaveValue("10.000 m");
  // The block as last seen: the history's position after the set-up made on screen.
  const { position } = await ask<{ position: number }>(page, "element_properties", {
    element: block,
  });
  // Every frame, the width shown, from just before a change until well after it.
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    const each = () => {
      const inputs = [
        ...document.querySelectorAll<HTMLInputElement>('[data-panel="properties"] label.field'),
      ];
      const w = inputs.find((l) => l.textContent.startsWith("Width"))?.querySelector("input");
      seen.push(w?.value ?? "");
      if (seen.length < 120) requestAnimationFrame(each);
    };
    requestAnimationFrame(each);
  });
  // R32 exemption (allow-list, one `apply`): a change landing from elsewhere is the event under test.
  await page.evaluate(
    async ([id, seen]) => {
      await window.arcazar?.apply({
        name: "object.set_properties",
        version: 1,
        args: {
          lines: [{ element: id, property: "arc.comments", value: "a note", seen_at: seen }],
        },
      });
    },
    [block, position] as const,
  );
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen.length))
    .toBeGreaterThanOrEqual(120);
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(seen.filter((v) => v !== "10.000 m")).toEqual([]);
  // The change was taken, not refused: the note is stored.
  await expect.poll(() => stored(page, block, "arc.comments")).toBe("a note");
});

/** Uses an Architecture tool: from the tool bar, or from its group's pop-up when not shown. */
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

/** The occupancy groups of the National Building Code 2016 Part 4, by their names (R28, V9). */
const GROUPS = [
  "A Residential",
  "B Educational",
  "C Institutional",
  "D Assembly",
  "E Business",
  "F Mercantile",
  "G Industrial",
  "H Storage",
  "J Hazardous",
];

/** The stored value of one of the element's properties, as the core shows it. */
async function stored(page: Page, element: string, id: string): Promise<string | undefined> {
  const shown = await ask<{ properties: { property: string; text: string }[] }>(
    page,
    "element_properties",
    { element },
  );
  return shown.properties.find((p) => p.property === id)?.text;
}

/**
 * B0.18 V9, browser part (R9, R28): on a block made on screen (Concept > Box at (15, 20), Floors 3,
 * Promote to > Block), Floor-to-floor height typed as 3.0 m, then 4.6 m, then 2.6 m; then
 * Occupancy opened. The usual range is 2.7 m to 4.5 m (D-121 item 3): 3.0 m is inside it, 4.6 m
 * above and 2.6 m below, so each of these two is stored with a note, never refused (D-100).
 */
test("V9: floor-to-floor heights outside the usual range carry a note; occupancy is a named list", async ({
  page,
}) => {
  await openPrepared(page, "block-three-floors");
  const block = await pickBlock(page);
  const q = questions(page);
  const height = property(page, "Floor-to-floor height");
  const note = q.locator('[data-note="arc.block.floor_height"]');
  const metres = async () =>
    (await ask<{ parameters: { floor_height?: number } }>(page, "object", { id: block })).parameters
      .floor_height;

  for (const [typed, value, noted] of [
    ["3.0", 3.0, false],
    ["4.6", 4.6, true],
    ["2.6", 2.6, true],
  ] as const) {
    await height.fill(typed);
    await height.press("Enter");
    // Stored as typed, within 1 mm.
    await expect.poll(async () => Math.abs(((await metres()) ?? 0) - value) < 1e-3).toBe(true);
    if (noted) {
      await expect(note).toBeVisible();
      await expect(note).toContainText("A reference, not a limit.");
    } else await expect(note).toHaveCount(0);
  }

  // Occupancy is a list of the nine named groups; choosing "B Educational" stores "B".
  const occupancy = q.getByLabel("Occupancy (NBC group)", { exact: true });
  await expect(occupancy).toHaveJSProperty("tagName", "SELECT");
  const names = await occupancy
    .locator("option")
    .evaluateAll((all) =>
      all.filter((o) => (o as HTMLOptionElement).value !== "").map((o) => o.textContent),
    );
  expect(names).toEqual(GROUPS);
  await occupancy.selectOption({ label: "B Educational" });
  await expect.poll(() => stored(page, block, "arc.block.occupancy_group")).toBe("B");
  await page
    .locator('[data-panel="properties"]')
    .screenshot({ path: `${SCREENS}/b0-18-v9-occupancy.png` });
  await inStep(page);
});

/** Every text a person reads in `root`: its text, the values of its fields and lists, and the
 * names and titles of its parts. */
async function textsOf(page: Page, selector: string): Promise<string> {
  return page
    .locator(selector)
    .evaluateAll((roots) =>
      roots
        .flatMap((root) => [
          (root as HTMLElement).innerText,
          ...[...root.querySelectorAll("input, select, textarea")].map(
            (e) => (e as HTMLInputElement).value,
          ),
          ...[...root.querySelectorAll("option")].map((e) => e.textContent),
          ...[...root.querySelectorAll("[aria-label], [title]")].flatMap((e) => [
            e.getAttribute("aria-label") ?? "",
            e.getAttribute("title") ?? "",
          ]),
        ])
        .join("\n"),
    );
}

/** V20's test: no "None", "null", "undefined" or run of 8 or more hexadecimal characters. */
function expectPlain(text: string, where: string): void {
  for (const bad of [/None/, /null/, /undefined/, /[0-9a-fA-F]{8,}/]) {
    const found = bad.exec(text);
    expect(found?.[0], `${where}: ${String(found?.[0])} in\n${text}`).toBeUndefined();
  }
}

/**
 * B0.18 V20 (R29): a block, a grid and a room made on screen, each selected; then the Elements
 * tab and the history opened. The block is the box tool's 10 by 10 m at (15, 20), x 10 to 20 and
 * y 15 to 25, with 3 floors; the grid is drawn on it with the Grid tool; the room is a rectangle
 * from (11, 16) to (14, 19) on Level 1.
 */
test("V20: the Properties panel, the Elements tab and the history name nothing by a code", async ({
  page,
}) => {
  await openPlan(page, false);
  const block = await blockOnScreen(page, [15, 20], 3);
  const props = '[data-panel="properties"]';
  await expect(property(page, "Kind")).toHaveValue("Element");
  expectPlain(await textsOf(page, props), "the block's Properties");

  // A grid drawn on the block with the Grid tool, then selected on screen. The plan does not
  // pick a grid by its lines (yet), so it is selected the other way the screen offers: its entry
  // in the history (the command line), which selects the object an action touched.
  await architectureTool(page, "architecture.datum.grid", "Datum");
  await planOptions(page).getByLabel("Bays across").fill("4, 4");
  await planOptions(page).getByLabel("Bays along").fill("5");
  const before = await commandNames(page);
  await clickAt(page, [10, 15]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "grid.set"]);
  const grid = (await ask<{ id: string; kind: string }[]>(page, "children", { id: block })).find(
    (c) => c.kind === "grid",
  );
  expect(grid).toBeDefined();
  await page.keyboard.press("Escape");
  await page.keyboard.press("F2");
  await page
    .locator('[data-panel="commandLine"] .action-entry')
    .filter({ hasText: "Set the grid" })
    .click();
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(grid?.id);
  await showProperties(page);
  await expect(property(page, "Kind")).toHaveValue("Grid");
  // The core names a grid without a name by its kind and number: the block's grid is the first.
  await expect(property(page, "Name")).toHaveValue("Grid 1");
  expectPlain(await textsOf(page, props), "the grid's Properties");

  // A room drawn on Level 1 with Architecture > Build > Rooms and areas.
  await architectureTool(page, "architecture.build.rooms-and-areas", "Build");
  await planOptions(page).getByLabel("Level").selectOption({ label: "Box, Level 1" });
  await planOptions(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  const rooms = await commandNames(page);
  await clickAt(page, [11, 16]);
  await clickAt(page, [14, 19]);
  await expect.poll(() => commandNames(page)).toEqual([...rooms, "space.place"]);
  await selected(page, block);
  await showProperties(page);
  await expect(property(page, "Kind")).toHaveValue("Room");
  expectPlain(await textsOf(page, props), "the room's Properties");

  // The Elements tab: every element of the project, the block, its levels, grid and room.
  await inStep(page);
  await page.locator(props).getByRole("tab", { name: "Elements", exact: true }).click();
  const table = page.locator(`${props} [data-elements]`);
  await expect(table.locator("[data-element-row]").first()).toBeVisible();
  await expect(table.locator('[data-kind-group="grid"]')).toBeVisible();
  expectPlain(await textsOf(page, `${props} [data-elements]`), "the Elements tab");
  await page.screenshot({ path: `${SCREENS}/b0-18-v20-elements.png` });

  // The history: the command line (F2), opened when it is not already open, its "Exact form"
  // disclosures closed as a person first sees them.
  const history = page.locator('[data-panel="commandLine"]');
  if ((await history.count()) === 0) await page.keyboard.press("F2");
  await expect(history.locator(".action-details[open]")).toHaveCount(0);
  await expect(history.locator(".action-entry").first()).toBeVisible();
  expectPlain(await textsOf(page, '[data-panel="commandLine"]'), "the history");
});
