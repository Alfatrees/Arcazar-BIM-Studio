/**
 * B0.18 units on screen (D-122 item 3, D-125 item 1). T7 (`web.shell`, `web.plot`): one unit
 * system drop-down on the projects page and in Manage > Project information and units, areas
 * that follow it, plain unit names, and the status bar in the project's units (R16, R21, R23,
 * R46; checks V37, V17 and the status-bar and Project-information part of V11). The box tool,
 * plan labels, grid, rooms and programme parts of V11 and V37 come with T8 and T9.
 *
 * Only the screen is used (R32): a person signs in and creates projects on the projects page.
 */
import { expect, test, type Page } from "@playwright/test";
import { ask } from "./canvas.js";
import { newPerson, signInByScreen } from "./session.js";
import { keepInside } from "./site.js";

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
  await page.screenshot({ path: "../../docs/specs/B0/logs/evidence/B0.18/T7-V37-projects.png" });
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
  await page.screenshot({ path: "../../docs/specs/B0/logs/evidence/B0.18/T7-V37-info.png" });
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
