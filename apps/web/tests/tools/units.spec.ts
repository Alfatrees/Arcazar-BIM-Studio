/**
 * B0.18 units on screen (D-122 item 3, D-125 item 1). T7 (`web.shell`, `web.plot`): one unit
 * system drop-down on the projects page and in Manage > Project information and units, areas
 * that follow it, plain unit names, and the status bar in the project's units (R16, R21, R23,
 * R46; checks V37, V17 and the status-bar and Project-information part of V11). T8 (`web.canvas`,
 * `web.planning`, `web.programme`): the box tool, the block's area label, the grid's bay fields,
 * a room's sides and area, and the Programme panel in the project's units (R11, R14, R15, R51;
 * the rest of V11 and V37's room part).
 *
 * Hand calculation (1 ft = 0.3048 m, 1 ft² = 0.09290304 m², exact):
 * - the V11 box, 20 by 30 ft typed in feet: 6.096 by 9.144 m, 600 ft² = 55.741824 m², shown
 *   55.74 m²; centred on the click at (15, 20), its south-west corner is (11.952, 15.428);
 * - the grid's bays, 10 ft each: 3.048 m;
 * - the V11 room, 10 by 10 ft, from 5 ft to 15 ft east and north of that corner, so that each
 *   side is 5 ft (1.524 m) from the nearest grid line, beyond the core's 0.3 m snap:
 *   3.048 by 3.048 m, 100 ft² = 9.290304 m², shown 9.29 m²;
 * - the Programme's own row, 100 ft² × 1: 100.00 ft², 9.29 m²;
 * - the V37 block, 10 by 12 ft centred at (15, 20): x 13.476 to 16.524, y 18.1712 to 21.8288;
 *   the room drawn on its corners is 3.048 by 3.6576 m, 120 ft² = 11.14836 m², shown 11.15 m².
 *
 * Only the screen is used (R32): a person signs in and creates projects on the projects page.
 */
import { expect, test, type Page } from "@playwright/test";
import type { Entry, GridAnswer, SpaceInfo } from "../../src/state/generated/core-api.js";
import {
  annotate,
  screenOf,
  ask,
  blockOnScreen,
  clickAt,
  label,
  property,
  selected,
  showProperties,
  useTool,
} from "../canvas.js";
import { inStep, linkReady, newPerson, signInByScreen } from "../session.js";
import { keepInside } from "../site.js";
import { bothWindows, SCREENS } from "../workspace.js";

/** The code words a person must never see (V17). Case matters: "Metric" is a plain name. */
const CODE_WORDS = /\b(imperial|metric|ft_in|m2|ft2|yd2)\b/;

/** The entries of a drop-down, as a person reads them. */
async function entries(page: Page, label: string): Promise<string[]> {
  // The form's drop-downs appear once the project's units have arrived.
  const list = page.getByLabel(label, { exact: true });
  await expect(list).toBeVisible();
  return list.locator("option").allTextContents();
}

/** The entry a drop-down shows. */
function chosen(page: Page, label: string) {
  return page.getByLabel(label, { exact: true }).locator("option:checked");
}

/** Signs in on screen and creates a project from the projects page, with the system given and,
 * for Metric, the length unit; the project opens (R18). */
async function newProject(
  page: Page,
  name: string,
  system?: "Metric" | "Imperial",
  length?: "Metres" | "Centimetres" | "Millimetres",
): Promise<void> {
  await page.getByLabel("New project name").fill(name);
  if (system !== undefined)
    await page.getByLabel("Unit system", { exact: true }).selectOption(system);
  if (length !== undefined)
    await page.getByLabel("Length unit", { exact: true }).selectOption(length);
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.locator("[data-shell-ready]")).toBeVisible();
}

/** Opens Manage > Project information and units. */
async function projectInformation(page: Page) {
  await page.getByRole("tab", { name: "Manage", exact: true }).click();
  await page
    .locator('[data-bar="tools"] [data-control="manage.manage.project-information-and-units"]')
    .click();
  const panel = page.locator('[data-panel="site"]');
  await expect(panel.getByLabel("Project name")).toBeVisible();
  return panel;
}

/** The project's `arc.project.unit_system`, as the core shows it. */
async function unitSystemProperty(page: Page): Promise<string | undefined> {
  const shown = await ask<{ properties: { property: string; text: string }[] }>(
    page,
    "element_properties",
    { element: "project" },
  );
  return shown.properties.find((p) => p.property === "arc.project.unit_system")?.text;
}

/** No control chooses an area or a plot area unit (R46). */
async function noAreaChoice(page: Page): Promise<void> {
  await expect(page.getByRole("combobox", { name: /area/i })).toHaveCount(0);
  await expect(page.getByRole("radio", { name: /square|acre|hectare/i })).toHaveCount(0);
  await expect(page.getByRole("option", { name: /square|acre|hectare/i })).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // No test reaches the internet (D-044): the map's outside requests are answered locally.
  await keepInside(page);
  await signInByScreen(page, newPerson("units"));
});

test("V37: one unit system drop-down on both screens; areas and the plot area follow it", async ({
  page,
}) => {
  // The projects page: exactly Metric and Imperial; Metric first, with its three lengths.
  expect(await entries(page, "Unit system")).toEqual(["Metric", "Imperial"]);
  await expect(chosen(page, "Unit system")).toHaveText("Metric");
  expect(await entries(page, "Length unit")).toEqual(["Metres", "Centimetres", "Millimetres"]);
  await expect(page.getByLabel("Plot area unit", { exact: true })).toHaveText("Square metres");
  await noAreaChoice(page);
  // Imperial: no second drop-down; lengths are feet and inches, areas square feet.
  await page.getByLabel("Unit system", { exact: true }).selectOption("Imperial");
  await expect(page.getByLabel("Length unit", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Lengths", { exact: true })).toHaveText("Feet and inches");
  await expect(page.getByLabel("Area unit", { exact: true })).toHaveText("Square feet");
  await expect(page.getByLabel("Plot area unit", { exact: true })).toHaveText("Square feet");
  await noAreaChoice(page);
  await page.screenshot({ path: `${SCREENS}/T7-V37-projects.png` });
  await page.getByLabel("New project name").fill("Imperial house");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.locator("[data-shell-ready]")).toBeVisible();

  // Manage > Project information and units: the same drop-downs, the project's own choice shown.
  const panel = await projectInformation(page);
  expect(await entries(page, "Unit system")).toEqual(["Metric", "Imperial"]);
  await expect(chosen(page, "Unit system")).toHaveText("Imperial");
  await expect(panel.getByLabel("Length unit", { exact: true })).toHaveCount(0);
  await expect(panel.getByLabel("Plot area unit", { exact: true })).toHaveText("Square feet");
  await noAreaChoice(page);
  // Metric, Centimetres chosen and applied: the plot area unit follows.
  await panel.getByLabel("Unit system", { exact: true }).selectOption("Metric");
  expect(await entries(page, "Length unit")).toEqual(["Metres", "Centimetres", "Millimetres"]);
  await panel.getByLabel("Length unit", { exact: true }).selectOption("Centimetres");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect(panel.getByText("Stored with the project.")).toBeVisible();
  await expect(panel.getByLabel("Plot area unit", { exact: true })).toHaveText("Square metres");
  await expect(chosen(page, "Length unit")).toHaveText("Centimetres");
  // The choice is stored: it is still there after a reload.
  await page.reload();
  await expect(page.locator("[data-shell-ready]")).toBeVisible();
  await projectInformation(page);
  await expect(chosen(page, "Unit system")).toHaveText("Metric");
  await expect(chosen(page, "Length unit")).toHaveText("Centimetres");
  await page.screenshot({ path: `${SCREENS}/T7-V37-info.png` });
});

test("V17: every unit is shown in a plain name, and the area units are never empty", async ({
  page,
}) => {
  // The projects page, each system in turn.
  const card = page.locator('[data-page="projects"]');
  for (const system of ["Metric", "Imperial"]) {
    await page.getByLabel("Unit system", { exact: true }).selectOption(system);
    await expect(card).not.toContainText(CODE_WORDS);
    for (const label of ["Area unit", "Plot area unit"]) {
      await expect(page.getByLabel(label, { exact: true })).toHaveText(/^Square (metres|feet)$/);
    }
  }
  // A feet project: Project information and the status bar.
  await page.getByLabel("Unit system", { exact: true }).selectOption("Imperial");
  await newProject(page, "Feet project");
  const panel = await projectInformation(page);
  await expect(panel).not.toContainText(CODE_WORDS);
  await expect(panel.getByLabel("Area unit", { exact: true })).toHaveText("Square feet");
  await expect(panel.getByLabel("Plot area unit", { exact: true })).toHaveText("Square feet");
  const bar = page.locator('[data-bar="status"]');
  await expect(bar).toContainText("Feet and inches");
  await expect(bar).not.toContainText(CODE_WORDS);
  // A project created with every default.
  await page.goto("/");
  await newProject(page, "Default project");
  const plain = await projectInformation(page);
  await expect(plain).not.toContainText(CODE_WORDS);
  await expect(plain.getByLabel("Lengths", { exact: true })).toHaveCount(0);
  await expect(chosen(page, "Length unit")).toHaveText("Metres");
  await expect(plain.getByLabel("Area unit", { exact: true })).toHaveText("Square metres");
  await expect(plain.getByLabel("Plot area unit", { exact: true })).toHaveText("Square metres");
  await expect(bar).toContainText("Metres");
  await expect(bar).not.toContainText(CODE_WORDS);
});

test("V11 (status bar and Project information): the status bar follows the project's units", async ({
  page,
}) => {
  await newProject(page, "Status bar", "Imperial");
  const bar = page.locator('[data-bar="status"]');
  await expect(bar).toContainText("Feet and inches");
  await expect(bar).toContainText("Square feet");
  // No metric unit in an Imperial project.
  await expect(bar).not.toContainText(/Metres|metres|\bm²|\bm\b/);
  // The unit system property (IFC Arcazar_Project.UnitSystem) as the projects page stored it.
  expect(await unitSystemProperty(page)).toBe("imperial");
  // Manage > Project information and units: Metric, Metres; areas follow (R46).
  const panel = await projectInformation(page);
  await panel.getByLabel("Unit system", { exact: true }).selectOption("Metric");
  await panel.getByLabel("Length unit", { exact: true }).selectOption("Metres");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect(bar).toContainText("Metres");
  await expect(bar).toContainText("Square metres");
  await expect(bar).not.toContainText(/feet|Feet|ft/);
  // The property follows the system chosen (review of PR 97, M1).
  await expect.poll(() => unitSystemProperty(page)).toBe("metric");
});

test("the units are loaded before a project's screens; a failed load says so and can be tried again", async ({
  page,
}) => {
  // A lost network takes the core's file the first time it is asked for (R32 (f): an abort).
  let lost = true;
  await page.route(/core_wasm_bg.*\.wasm$/, async (route) => {
    if (lost) {
      lost = false;
      await route.abort("internetdisconnected");
    } else {
      await route.continue();
    }
  });
  await page.reload();
  await page.getByLabel("New project name").fill("Units gate");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("alert")).toHaveText("The units could not be loaded.");
  await expect(page.locator("[data-shell-ready]")).toHaveCount(0);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.locator("[data-shell-ready]")).toBeVisible();
  await expect(page.locator('[data-bar="status"]')).toContainText("Metres");
});

/** Lengths and areas compared with a hand calculation: 1e-6 m and 1e-6 m². */
const EXACT = 1e-6;
/** A room drawn by clicking: its corners are where the pointer lands, a fraction of a CSS pixel
 * off the point aimed at, so its area is a few mm² off (measured 2.6e-6 and 5.7e-6 m², beyond
 * EXACT). Compared within 1e-4 m², well inside the 0.005 ft² (4.6e-4 m²) that would change the
 * 120.00 ft² or 100.00 ft² shown, which is compared exactly. */
const CLICKED_AREA = 1e-4;
/** Any metric unit written after a number. */
const METRIC = /\d\s?(m|m²|cm|mm)(\b|$)/;
/** Any feet or inches written after a number. */
const IMPERIAL = /ft²|′|″/;

/** The plan, drawn and ready, once the project has opened. */
async function planReady(page: Page): Promise<void> {
  await linkReady(page);
  await page.locator("[data-plan][data-ready]").waitFor();
}

const options = (page: Page) => page.locator("[data-plan] .plan-options");
const programme = (page: Page) => page.locator('[data-panel="programme"]');
/** A room's label in it, or in the key when the room is too small for it (B0.21). */
const roomLabel = (page: Page, id: string) =>
  page.locator(`[data-plan] [data-space-label="${id}"], [data-plan] [data-annotation-key="${id}"]`);
const roomSides = (page: Page, id: string) =>
  page.locator(`[data-plan] [data-room-side^="${id}:"]`);

async function commandNames(page: Page): Promise<string[]> {
  const history = await ask<Entry[]>(page, "history", { from: 1, limit: 1000 });
  return history.filter((e) => e.kind === "command").map((e) => e.command?.name ?? "");
}

/** Arms an Architecture tool, through its group's pop-up when the group is folded. */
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

/** Opens a Program tool of the Concept tab, through its group's pop-up when it is folded. */
async function programTool(page: Page, name: string): Promise<void> {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  const id = `concept.program.${name.toLowerCase().replaceAll(" ", "-")}`;
  const onBar = page.locator(`[data-bar="tools"] [data-control="${id}"]`);
  if ((await onBar.count()) === 0) {
    await page.getByRole("button", { name: "All Program tools" }).click();
    await page.getByRole("dialog").locator(`[data-control="${id}"]`).click();
  } else {
    await onBar.click();
  }
}

/** A rectangular room by two corners with Architecture > Build > Rooms and areas: one
 * `space.place`; the room's identity (it is selected when placed). */
async function drawRoom(
  page: Page,
  a: [number, number],
  b: [number, number],
  other: string,
): Promise<string> {
  await architectureTool(page, "architecture.build.rooms-and-areas", "Build");
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  const before = await commandNames(page);
  await clickAt(page, a);
  await clickAt(page, b);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  return selected(page, other);
}

/** Changes the unit system in Manage > Project information and units, and applies it. */
async function changeUnits(
  page: Page,
  system: "Metric" | "Imperial",
  length?: "Metres" | "Centimetres" | "Millimetres",
) {
  const panel = await projectInformation(page);
  await panel.getByLabel("Unit system", { exact: true }).selectOption(system);
  if (length !== undefined)
    await panel.getByLabel("Length unit", { exact: true }).selectOption(length);
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect(panel.getByText("Stored with the project.")).toBeVisible();
  return panel;
}

/** The box tool's three size fields, read with the tool armed. */
async function boxFields(page: Page): Promise<string[]> {
  await page.keyboard.press("Escape");
  await useTool(page, "Box");
  const out: string[] = [];
  for (const name of ["Width", "Depth", "Floor height"])
    out.push(await options(page).getByLabel(name, { exact: true }).inputValue());
  await page.keyboard.press("Escape");
  return out;
}

/** The Grid tool's two bay fields, read with the tool armed. */
async function bayFields(page: Page): Promise<string[]> {
  await architectureTool(page, "architecture.datum.grid", "Datum");
  const out = [
    await options(page).getByLabel("Bays across").inputValue(),
    await options(page).getByLabel("Bays along").inputValue(),
  ];
  await page.keyboard.press("Escape");
  return out;
}

test("V11 (box tool, block label, grid, room and Programme): every place in the project's units", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await newProject(page, "Units on screens", "Imperial");
  await planReady(page);
  await bothWindows(page);
  await annotate(page);

  // The box tool: 20 by 30 ft typed in feet; the core holds 6.096 by 9.144 m.
  const block = await blockOnScreen(page, [15, 20], 1, { width: "20'", depth: "30'" });
  const box = await ask<{ values: Record<string, number> }>(page, "object", { id: block });
  expect(Math.abs((box.values.footprint_area ?? 0) - 55.741824)).toBeLessThan(EXACT);
  // The box's sizes: in Properties and in the box tool's own fields.
  await showProperties(page);
  await expect(property(page, "Width")).toHaveValue("20′-0″");
  await expect(property(page, "Depth")).toHaveValue("30′-0″");
  const [width, depth, floor] = await boxFields(page);
  expect([width, depth]).toEqual(["20′-0″", "30′-0″"]);
  expect(floor).toMatch(/^\d+′-\d+( \d\/\d)?″$/);
  // The block's area label: 20 × 30 = 600 ft².
  await expect(label(page, block)).toHaveText("600.00 ft²");

  // The grid: bays of 10 ft typed in feet, started on the block's south-west corner.
  const [x0, y0] = [11.952, 15.428];
  await architectureTool(page, "architecture.datum.grid", "Datum");
  await options(page).getByLabel("Bays across").fill("10', 10'");
  await options(page).getByLabel("Bays along").fill("10', 10', 10'");
  let before = await commandNames(page);
  await clickAt(page, [x0 + 0.1, y0 + 0.1]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "grid.set"]);
  const gridId = (await ask<{ id: string; kind: string }[]>(page, "children", { id: block })).find(
    (c) => c.kind === "grid",
  )?.id;
  const grid = await ask<GridAnswer>(page, "grid", { id: gridId });
  for (const bay of [...grid.across, ...grid.along])
    expect(Math.abs(bay - 3.048)).toBeLessThan(EXACT);
  expect(await bayFields(page)).toEqual(["10′-0″, 10′-0″", "10′-0″, 10′-0″, 10′-0″"]);

  // A room 10 by 10 ft: its label 100.00 ft², its four sides 10′-0″.
  const room = await drawRoom(page, [x0 + 1.524, y0 + 1.524], [x0 + 4.572, y0 + 4.572], block);
  const space = await ask<SpaceInfo>(page, "space", { id: room });
  expect(Math.abs(space.area - 9.290304)).toBeLessThan(CLICKED_AREA);
  await expect(roomLabel(page, room)).toContainText("100.00 ft²");
  await expect(roomSides(page, room)).toHaveText(["10′-0″", "10′-0″", "10′-0″", "10′-0″"]);

  // The Programme: start empty, one own row of 100 ft²; the Room list and the totals.
  const p = programme(page);
  await programTool(page, "Area schedule");
  before = await commandNames(page);
  await p.getByRole("button", { name: "Start empty", exact: true }).click();
  await expect.poll(() => commandNames(page)).toEqual([...before, "programme.set"]);
  await programTool(page, "Room list");
  await p.getByLabel("New room: name").fill("Study");
  await p.getByLabel("New room: space type").selectOption("study");
  await p.getByLabel("New room: area").fill("100");
  await p.getByLabel("New room: count").fill("1");
  before = await commandNames(page);
  await p.getByRole("button", { name: "Add room", exact: true }).click();
  await expect.poll(() => commandNames(page)).toEqual([...before, "programme.set"]);
  await expect(p.locator('[data-own-row="Study"] [data-required]')).toHaveText("100.00 ft²");
  await programTool(page, "Area schedule");
  await expect(p.locator('[data-schedule-row="Study"] [data-row-area]')).toHaveText("100.00 ft²");
  await expect(p.locator('[data-total="carpet"]')).toHaveText("100.00 ft²");
  for (const total of ["circulation", "gross", "outdoor"])
    await expect(p.locator(`[data-total="${total}"]`)).toHaveText(/^[\d,]+\.\d\d ft²$/);
  await programTool(page, "Area targets");
  await expect(p.locator("[data-target]").first()).toHaveText("100.00 ft²");
  await expect(p.locator("[data-drawn]").first()).toHaveText(/^[\d,]+\.\d\d ft²$/);
  // No place shows metres or square metres.
  await expect(p).not.toContainText(METRIC);
  await expect(page.locator("[data-plan] .plan-labels")).not.toContainText(METRIC);
  await expect(page.locator("[data-plan] .planning-layer")).not.toContainText(METRIC);
  await page.screenshot({ path: `${SCREENS}/T8-V11-imperial.png` });

  // Manage > Project information and units: Metric, Metres; every place read again.
  await changeUnits(page, "Metric", "Metres");
  await expect(label(page, block)).toHaveText("55.74 m²");
  expect((await boxFields(page)).slice(0, 2)).toEqual(["6.096 m", "9.144 m"]);
  expect(await bayFields(page)).toEqual(["3.048 m, 3.048 m", "3.048 m, 3.048 m, 3.048 m"]);
  // Zoomed in on it, so that a room of 3 m has space for its label and the marker of its check.
  const at = await screenOf(page, [x0 + 3, y0 + 3]);
  await page.mouse.move(at.x, at.y);
  await page.mouse.wheel(0, -500);
  await expect(roomLabel(page, room)).toContainText("9.29 m²");
  await useTool(page, "Select");
  await clickAt(page, [x0 + 3, y0 + 3]);
  await expect(roomSides(page, room)).toHaveText(["3.05 m", "3.05 m", "3.05 m", "3.05 m"]);
  await programTool(page, "Area schedule");
  await expect(p.locator('[data-total="carpet"]')).toHaveText("9.29 m²");
  await programTool(page, "Room list");
  await expect(p.locator('[data-own-row="Study"] [data-required]')).toHaveText("9.29 m²");
  await expect(p.getByLabel("Study: area")).toHaveValue(/^9\.29\d* m²$/);
  await expect(p).not.toContainText(IMPERIAL);
  await expect(page.locator("[data-plan] .plan-labels")).not.toContainText(IMPERIAL);
  await expect(page.locator("[data-plan] .planning-layer")).not.toContainText(IMPERIAL);
  await page.screenshot({ path: `${SCREENS}/T8-V11-metric.png` });
});

test("V37 (room): a 10 by 12 ft room shows 10′-0″, 12′-0″ and 120.00 ft², then 11.15 m²", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await newProject(page, "Room in feet", "Imperial");
  await planReady(page);
  await annotate(page);
  const block = await blockOnScreen(page, [15, 20], 1, { width: "10'", depth: "12'" });
  const room = await drawRoom(page, [13.476, 18.1712], [16.524, 21.8288], block);
  const space = await ask<SpaceInfo>(page, "space", { id: room });
  expect(Math.abs(space.area - 11.14836)).toBeLessThan(CLICKED_AREA);
  // The room's sides, south, east, north and west, and its area 10 × 12 = 120 ft².
  await expect(roomSides(page, room)).toHaveText(["10′-0″", "12′-0″", "10′-0″", "12′-0″"]);
  await expect(roomLabel(page, room)).toContainText("120.00 ft²");
  await expect(roomLabel(page, room)).not.toContainText(METRIC);
  await page.screenshot({ path: `${SCREENS}/T8-V37-room-feet.png` });

  // Metric, Centimetres: the area follows, 120 × 0.09290304 = 11.148 m².
  const panel = await projectInformation(page);
  await expect(panel.getByLabel("Plot area unit", { exact: true })).toHaveText("Square feet");
  await changeUnits(page, "Metric", "Centimetres");
  await expect(panel.getByLabel("Plot area unit", { exact: true })).toHaveText("Square metres");
  await expect(roomLabel(page, room)).toContainText("11.15 m²");
  await expect(roomLabel(page, room)).not.toContainText(IMPERIAL);
  await useTool(page, "Select");
  await clickAt(page, [15, 20]);
  await expect(roomSides(page, room)).toHaveCount(4);
  for (const side of await roomSides(page, room).allTextContents()) expect(side).toMatch(/ cm$/);
  await page.screenshot({ path: `${SCREENS}/T8-V37-room-metric.png` });
});

test("V11 (grid): bay widths kept through unit changes are those typed, never the rounded text", async ({
  page,
}) => {
  test.setTimeout(120_000);
  // Review of PR 101: Metric 4.2 m, shown in Imperial as 13′-9 3/8″, then Metric again, must
  // place bays of 4.2 m exactly (not 4.200525 m, the 1/8″-rounded text read back).
  await newProject(page, "Bays kept");
  await planReady(page);
  // The box tool's 10 by 10 m at (15, 20): x 10 to 20, y 15 to 25.
  const block = await blockOnScreen(page, [15, 20], 1);
  await architectureTool(page, "architecture.datum.grid", "Datum");
  await options(page).getByLabel("Bays across").fill("4.2, 4.2");
  await options(page).getByLabel("Bays along").fill("3");
  await page.keyboard.press("Escape");
  await changeUnits(page, "Imperial");
  // 4.2 m = 13.7795 ft = 13 ft 9.354 in, shown to 1/8″: 13′-9 3/8″.
  expect((await bayFields(page))[0]).toBe("13′-9 3/8″, 13′-9 3/8″");
  await changeUnits(page, "Metric", "Metres");
  expect(await bayFields(page)).toEqual(["4.200 m, 4.200 m", "3.000 m"]);
  await architectureTool(page, "architecture.datum.grid", "Datum");
  const before = await commandNames(page);
  await clickAt(page, [10.1, 15.1]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "grid.set"]);
  const gridId = (await ask<{ id: string; kind: string }[]>(page, "children", { id: block })).find(
    (c) => c.kind === "grid",
  )?.id;
  const grid = await ask<GridAnswer>(page, "grid", { id: gridId });
  // Expected 4.2 and 4.2 across, 3 along, tolerance 1e-9 m.
  expect(grid.across).toHaveLength(2);
  for (const bay of grid.across) expect(Math.abs(bay - 4.2)).toBeLessThan(1e-9);
  expect(Math.abs((grid.along[0] ?? 0) - 3)).toBeLessThan(1e-9);
});

/** B0.26, backlog 45: a new project and its units are one request, so a dropped connection never
 * leaves a project without them. */
test("a project is created with its units in one request (B0.26)", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().includes("/api/v1/projects"))
      sent.push(new URL(r.url()).pathname);
  });
  await newProject(page, "In one step", "Imperial");
  await inStep(page);
  await expect.poll(() => unitSystemProperty(page)).toBe("imperial");
  expect(sent.filter((path) => !path.endsWith("/handshake"))).toEqual(["/api/v1/projects"]);
});
