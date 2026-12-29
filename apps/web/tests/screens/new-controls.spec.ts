/**
 * B0.24 V16, B0.26 part 7: the controls of the register on the new screen, each used as a person
 * uses it and each shown to do its work. Together with the other `new-*.spec.ts` files they are
 * the 95 working controls of `src/shell/commands.ts`. No test writes to the core past the screen.
 */
import { expect, test, type Page } from "@playwright/test";
import { ask, clickAt, drag, middleOf, screenOf, selected } from "../canvas.js";
import {
  area,
  box,
  button,
  drawBox,
  fixture,
  gained,
  lastArgs,
  names,
  openNew,
  panel,
  parameters,
  pin,
  press,
  useOwnSheet,
} from "../new-screen.js";
import { inStep } from "../session.js";
import { keepInside, preview, storedPlot } from "../site.js";

test.describe.configure({ mode: "parallel" });

const says = (page: Page) => page.locator("[data-status-message]");
const heading = (page: Page, name: string) =>
  expect(panel(page)).toHaveAttribute("aria-label", name);

/** A control that opens one panel at the left edge, and closes it when it is pressed again. */
const PANEL_OF: Record<string, string> = {
  "top-bar.top-bar.issues": "Issues",
  "file.export.feasibility-report": "Reports",
  "site.rules.rule-sheet": "Rules",
  "analyze.analyze.figures": "Rules",
  "analyze.analyze.rule-check": "Rules",
  "analyze.analyze.report": "Reports",
  "analyze.analyze.issues": "Issues",
  "view.panels.browser": "Views",
  "view.panels.layers": "Layers",
  "view.panels.properties": "Elements",
  "view.panels.figures": "Rules",
  "view.panels.rules": "Rules",
  "view.panels.reports": "Reports",
};
for (const [id, name] of Object.entries(PANEL_OF))
  test(`${id} opens the panel ${name} and folds it`, async ({ page }) => {
    await openNew(page, "programme");
    await expect(panel(page)).toBeHidden();
    await press(page, id);
    await expect(panel(page)).toBeVisible();
    await heading(page, name);
    await expect(box(page, name)).toHaveAttribute("aria-expanded", "true");
    if (name === "Rules" && id.endsWith("figures"))
      // The element of the prepared model: 10 by 6 m, 60 m² on the ground.
      await expect(panel(page).locator('[data-figure="footprint_area"]')).toHaveText("60.00 m²");
    await press(page, id);
    await expect(panel(page)).toBeHidden();
  });

for (const id of ["top-bar.top-bar.arcazar-ai", "view.panels.arcazar-ai"])
  test(`${id} opens the chat and closes it`, async ({ page }) => {
    await openNew(page, "block");
    const chat = page.locator('[data-panel="ai"]');
    await expect(chat).toHaveAttribute("data-open", "false");
    await press(page, id);
    await expect(chat).toHaveAttribute("data-open", "true");
    await press(page, id);
    await expect(chat).toHaveAttribute("data-open", "false");
  });

const TABLE_OF = {
  "concept.program.area-schedule": "Area schedule",
  "concept.program.room-list": "Room list",
  "concept.program.area-targets": "Area targets",
  "concept.program.adjacency-matrix": "Adjacency matrix",
};
for (const [id, name] of Object.entries(TABLE_OF))
  test(`${id} opens its table`, async ({ page }) => {
    await openNew(page, "programme");
    await press(page, id);
    await expect(
      page
        .locator('[data-panel="programme"], [data-window="programme"]')
        .first()
        .getByRole("tab", { name, selected: true }),
    ).toBeVisible();
  });

test("the views: one window, two, the plan and 3D, shaded and wireframe", async ({ page }) => {
  await openNew(page, "block");
  const windows = page.locator("[data-window]");
  await press(page, "view.windows.two-side-by-side");
  await expect(windows).toHaveCount(2);
  await press(page, "view.windows.one");
  await expect(windows).toHaveCount(1);
  await press(page, "view.views.3d-view");
  await expect(windows).toHaveCount(1);
  await expect(page.locator('[data-window="3d"]')).toBeVisible();
  await press(page, "view.visual-style.wireframe");
  await expect(page.locator('[data-window="3d"]')).toHaveAttribute("data-style", "wireframe");
  await press(page, "view.visual-style.shaded");
  await expect(page.locator('[data-window="3d"]')).toHaveAttribute("data-style", "shaded");
  await press(page, "view.views.plan-of-the-ground-level");
  await expect(page.locator('[data-window="plan"]')).toBeVisible();
  await expect(windows).toHaveCount(1);
});

test("the screen: only the drawing, folded, open; the foot hidden; the planned tools", async ({
  page,
}) => {
  await openNew(page, "block");
  const row = page.locator(".tools-row");
  await press(page, "view.panels.status-bar");
  await expect(page.locator(".foot")).toHaveCount(0);
  await press(page, "view.panels.status-bar");
  await expect(page.locator(".foot")).toBeVisible();

  await press(page, "view.panels.planned-tools");
  // In the row, or in the list of its group: either way a list of its own.
  const planned = page.getByRole("menu", { name: /planned tools$/i });
  // The register's planned tools, more than a hundred, and none of them can be chosen.
  await expect.poll(() => planned.locator(".menu-item").count()).toBeGreaterThan(100);
  await expect(
    planned.locator('.menu-item:not([aria-disabled="true"]):not([data-choice="back"])'),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");

  await press(page, "view.screen-state.collapsed");
  await expect(row).toHaveCount(0);
  await expect(page.locator(".top-row")).toBeVisible();
  // Back by the settings button; where the row stands, "Open" shows the state that holds (F58).
  await button(page, "Settings, theme, help and account").click();
  await page.getByRole("menuitem", { name: "Show the row of tools" }).click();
  await expect(row).toBeVisible();
  await page.setViewportSize({ width: 1920, height: 900 });
  await expect(row.locator('[data-control="view.screen-state.open"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // Pressed, it keeps the screen open: it stands only where that state holds.
  await row.locator('[data-control="view.screen-state.open"]').click();
  await expect(row.locator('[data-control="view.screen-state.open"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".top-row")).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await press(page, "view.screen-state.view-only");
  await expect(page.locator(".top-row")).toHaveCount(0);
  await button(page, "Show the tools").click();
  await expect(row).toBeVisible();
  await expect(page.locator(".top-row")).toBeVisible();
});

test("the envelope is hidden and shown again, on the drawing itself", async ({ page }) => {
  await openNew(page, "plot");
  await useOwnSheet(page, "TEST-A");
  const outline = page.locator("[data-plan] [data-envelope]");
  await expect(outline.first()).toBeAttached();
  await press(page, "site.rules.envelope");
  await expect(outline).toHaveCount(0);
  await press(page, "site.rules.envelope");
  await expect(outline.first()).toBeAttached();
});

test("the bye-law database opens as a page of its own", async ({ page }) => {
  await openNew(page, "block");
  await press(page, "site.rules.bye-law-database");
  await expect(page).toHaveURL(/\/bye-laws$/);
});

test("the project's list: another project, a new one, its settings, and leaving", async ({
  page,
}) => {
  await openNew(page, "block");
  const first = page.url();
  // F57: the project's own form, and what is typed there is its name from then on.
  await press(page, "file.project.project-settings");
  await panel(page).getByLabel("Project name").fill("First house");
  await panel(page).getByRole("button", { name: "Apply" }).click();
  await expect(page.locator(".project-name")).toHaveText("First house");
  await inStep(page);
  await press(page, "file.project.new-project");
  await page.getByRole("menuitem", { name: /^All projects/ }).click();
  // The page of the projects: a second project is made there, and the switcher then goes back.
  await page.getByLabel("New project name").fill("Second house");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.locator(".new-frame[data-shell-ready]")).toBeVisible();
  await expect(page.locator(".project-name")).toHaveText("Second house");
  expect(page.url()).not.toBe(first);
  const second = page.url();
  await press(page, "file.project.open-project");
  await page.getByRole("menuitem", { name: /First house/ }).click();
  await expect(page).toHaveURL(first);
  await press(page, "file.project.recent-projects");
  await page.getByRole("menuitem", { name: /Second house/ }).click();
  await expect(page).toHaveURL(second);
  await press(page, "file.project.close-project");
  await expect(says(page)).toHaveText(/close/i);
  await page.getByRole("menuitem", { name: /^All projects/ }).click();
  await expect(page).not.toHaveURL(/\/projects\/\w/);
});

test("move, turn, stretch: each is one change of what is chosen", async ({ page }) => {
  await openNew(page, "plot");
  const id = await drawBox(page);
  // The whole box in sight, clear of the panels.
  let before = await names(page);
  await press(page, "home.modify.move");
  await expect(page.locator("[data-plan]").first()).toHaveAttribute("data-tool", "move");
  await drag(page, await screenOf(page, [15, 20]), await screenOf(page, [18, 20]));
  await gained(page, before, "object.transform");
  expect(await lastArgs(page)).toMatchObject({ id, move: [3, 0] });

  before = await names(page);
  await press(page, "home.modify.stretch");
  await expect(page.locator("[data-plan]").first()).toHaveAttribute("data-tool", "stretch");
  // The east side, now at x = 23, dragged 2 m further: 12 × 10 = 120 m².
  const east = await middleOf(page, '[data-plan] [data-handle="edge+x"]');
  await drag(page, east, { x: (await screenOf(page, [25, 20])).x, y: east.y });
  await gained(page, before, "object.transform");
  expect(Math.abs((await area(page, id)) - 120)).toBeLessThan(1e-6);

  before = await names(page);
  await press(page, "concept.edit.rotate");
  await expect(page.locator("[data-plan]").first()).toHaveAttribute("data-tool", "rotate");
  // A quarter turn of the round handle about the centre, (19, 20): π/2, in steps of 15°.
  const centre = await screenOf(page, [19, 20]);
  const knob = await middleOf(page, '[data-plan] [data-handle="rotate"]');
  await drag(page, knob, { x: centre.x + knob.y - centre.y, y: centre.y - (knob.x - centre.x) });
  await gained(page, before, "object.transform");
  expect(Math.abs(((await lastArgs(page)).rotate as number) - Math.PI / 2)).toBeLessThan(1e-9);

  before = await names(page);
  await press(page, "concept.edit.move");
  await expect(page.locator("[data-plan]").first()).toHaveAttribute("data-tool", "move");
  await drag(page, await screenOf(page, [19, 20]), await screenOf(page, [15, 20]));
  await gained(page, before, "object.transform");
  expect(await lastArgs(page)).toMatchObject({ id, move: [-4, 0] });
});

for (const id of ["home.measure.measure", "concept.edit.measure"])
  test(`${id} measures a length`, async ({ page }) => {
    await openNew(page, "plot");
    await press(page, id);
    await clickAt(page, [0, 0]);
    await clickAt(page, [30, 0]);
    // The plot is 30 m wide, corner to corner.
    await expect(page.locator(".windows")).toContainText("30.000 m");
  });

test("a free shape drawn, a corner of it moved", async ({ page }) => {
  await openNew(page, "plot");
  let before = await names(page);
  await press(page, "concept.sketch.free-shape");
  for (const p of [
    [5, 10],
    [15, 10],
    [15, 20],
    [5, 20],
    [5, 10],
  ] as [number, number][])
    await clickAt(page, p);
  await gained(page, before, "sketch.add");
  const id = await selected(page);
  expect(Math.abs((await area(page, id)) - 100)).toBeLessThan(1e-6);
  before = await names(page);
  await press(page, "concept.shape.move-a-corner");
  await expect(page.locator("[data-plan]").first()).toHaveAttribute("data-tool", "corner");
  // Corner 3, (15, 20), to (17, 20): 100 + 10 × 2 / 2 = 110 m².
  const corner = await middleOf(page, '[data-plan] [data-handle="vertex2"]');
  await drag(page, corner, await screenOf(page, [17, 20]));
  await gained(page, before, "object.set_outline");
  expect(Math.abs((await area(page, id)) - 110)).toBeLessThan(1e-6);
});

test("a sketch becomes an element", async ({ page }) => {
  await openNew(page, "plot");
  const id = await drawBox(page);
  // Not before its floors are typed, and the screen says so.
  await press(page, "concept.promote-to.block");
  await expect(says(page)).toContainText("Type the floors");
  const floors = parameters(page).getByLabel("Floors", { exact: true });
  await floors.fill("2");
  await floors.press("Enter");
  await inStep(page);
  await press(page, "concept.promote-to.block");
  await expect
    .poll(async () => (await ask<{ kind: string }>(page, "object", { id })).kind)
    .toBe("block");
});

test("a sketch becomes a room of the element under it", async ({ page }) => {
  await openNew(page, "grid-rooms");
  const id = await drawBox(page);
  await press(page, "concept.promote-to.room");
  await clickAt(page, [15, 20]);
  await expect
    .poll(async () => (await ask<{ kind: string }>(page, "object", { id })).kind)
    .toBe("space");
});

test("a DXF drawing becomes a free shape", async ({ page }) => {
  await openNew(page, "plot");
  const before = await names(page);
  await press(page, "concept.sketch.import-a-dxf-drawing");
  await panel(page).getByLabel("DXF file").setInputFiles(fixture("dxf/f5-metres.dxf"));
  // F5 of B0.2: 891 m².
  await expect(
    panel(page).getByRole("radiogroup", { name: "Outlines in the drawing" }).getByRole("radio"),
  ).toContainText("891.00 m²");
  await panel(page).getByRole("button", { name: "Apply" }).click();
  await gained(page, before, "sketch.add");
  expect(Math.abs((await area(page, (await lastArgs(page)).id as string)) - 891)).toBeLessThan(
    0.01,
  );
});

test("the place: Location of Manage, a pin dropped, north, and an address found", async ({
  page,
}) => {
  await openNew(page, "empty");
  await pin(page, "manage.manage.location");
  expect(await lastArgs(page)).toMatchObject({ latitude: 26.8467, longitude: 80.9462 });

  let before = await names(page);
  await press(page, "site.location.drop-pin");
  const map = await page.locator("[data-map]").boundingBox();
  if (map === null) throw new Error("the map is not on the screen");
  await page.mouse.click(map.x + map.width / 2 + 100, map.y + map.height / 2 - 60);
  await gained(page, before, "site.set_location");
  // To the right of the old pin and above it: further east and further north.
  const dropped = (await lastArgs(page)) as { latitude: number; longitude: number };
  expect(dropped.longitude).toBeGreaterThan(80.9462);
  expect(dropped.latitude).toBeGreaterThan(26.8467);

  before = await names(page);
  await press(page, "site.location.north");
  await panel(page).getByLabel("North angle").fill("10");
  await panel(page).getByRole("button", { name: "Apply" }).click();
  await gained(page, before, "site.set_location");
  // 10° = π / 18 rad.
  expect(Math.abs(((await lastArgs(page)).north_angle as number) - Math.PI / 18)).toBeLessThan(
    1e-12,
  );

  before = await names(page);
  await press(page, "site.location.search-an-address");
  await panel(page)
    .getByRole("combobox")
    .or(panel(page).getByRole("searchbox"))
    .first()
    .fill("Gomti");
  await panel(page)
    .getByRole("option", { name: /Gomti Nagar/ })
    .first()
    .click();
  // The place, and the address kept with the project.
  await gained(page, before, "site.set_location", "object.set_properties");
  // The canned answer of `site.ts`.
  expect(await lastArgs(page, "site.set_location")).toMatchObject({
    latitude: 26.8508,
    longitude: 80.9993,
  });
});

test("a plot by sides and angles, with a side added and taken away", async ({ page }) => {
  await openNew(page, "empty");
  await pin(page);
  await press(page, "site.plot.sides-and-angles");
  const rows = panel(page).locator("[data-side-row]");
  const add = panel(page).getByRole("button", { name: "Add a side" });
  while ((await rows.count()) < 5) await add.click();
  await panel(page).getByRole("button", { name: "Remove the last side" }).click();
  await expect(rows).toHaveCount(4);
  await panel(page).getByLabel("Bearing of the first side").fill("90");
  for (let i = 1; i <= 4; i++) {
    await panel(page)
      .getByLabel(`Side ${String(i)} length`)
      .fill("10");
    await panel(page)
      .getByLabel(`Side ${String(i)} interior angle`)
      .fill("90");
  }
  // A square of 10 m: 100 m².
  await expect.poll(async () => Math.abs((await preview(page)).area - 100)).toBeLessThan(1e-6);
  const before = await names(page);
  await panel(page).getByRole("button", { name: "Apply" }).click();
  await gained(page, before, "site.set_plot");
  await expect(panel(page).locator("[data-shelf-plot]")).toContainText("100.00 m²");
});

for (const id of ["file.import.dxf-plot", "site.plot.import-a-dxf-plot"])
  test(`${id} reads a plot, and Move plot moves it`, async ({ page }) => {
    await openNew(page, "empty");
    await pin(page);
    let before = await names(page);
    await press(page, id);
    await panel(page).getByLabel("DXF file").setInputFiles(fixture("dxf/f5-metres.dxf"));
    await expect(
      panel(page).getByRole("radiogroup", { name: "Outlines in the drawing" }).getByRole("radio"),
    ).toContainText("891.00 m²");
    await panel(page).getByRole("button", { name: "Apply" }).click();
    await gained(page, before, "site.set_plot");
    if (id.startsWith("file")) return;
    const old = (await storedPlot(page)).outline;
    before = await names(page);
    await press(page, "site.plot.move-plot");
    await panel(page).getByLabel("Distance east").fill("10");
    await panel(page).getByRole("button", { name: "Apply" }).click();
    await gained(page, before, "site.set_plot");
    const now = (await lastArgs(page)).outline as number[][];
    for (const [i, corner] of now.entries()) {
      expect(Math.abs((corner[0] ?? NaN) - (old[i]?.[0] ?? NaN) - 10)).toBeLessThan(0.001);
      expect(Math.abs((corner[1] ?? NaN) - (old[i]?.[1] ?? NaN))).toBeLessThan(0.001);
    }
  });

test("the project's name and units, applied from Manage and pointed to by the settings", async ({
  page,
}) => {
  await openNew(page, "plot");
  await keepInside(page);
  const project = page.url();
  await button(page, "Settings, theme, help and account").click();
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  await expect(page).toHaveURL(/\/settings/);
  await page.goto(project);
  await page.locator(".new-frame[data-shell-ready]").waitFor();
  await press(page, "manage.manage.project-information-and-units");
  await panel(page).getByLabel("Project name").fill("Riverside Housing");
  await panel(page).getByLabel("Unit system", { exact: true }).selectOption("Metric");
  await panel(page).getByLabel("Length unit", { exact: true }).selectOption("Millimetres");
  await panel(page).getByRole("button", { name: "Apply" }).click();
  await expect.poll(async () => (await lastArgs(page)).name).toBe("Riverside Housing");
  await expect(page.locator(".foot")).toContainText("Millimetres");
  // F54: the new name in the top row and, after a new load, in the lists; undone, the old one.
  const top = page.locator(".project-name");
  await expect(top).toHaveText("Riverside Housing");
  await inStep(page);
  await page.reload();
  await page.locator(".new-frame[data-shell-ready]").waitFor();
  await expect(top).toHaveText("Riverside Housing");
});

test("the help of the settings button: Activity, and the row folded and shown", async ({
  page,
}) => {
  await openNew(page, "block");
  const settings = button(page, "Settings, theme, help and account");
  await settings.click();
  await page.getByRole("menuitem", { name: /^Activity/ }).click();
  await heading(page, "Activity");
  // The prepared model's changes are listed.
  const entries = panel(page).locator(".action-entry");
  await expect(entries).toHaveCount((await names(page)).length);
  await page.keyboard.press("F2");
  await expect(panel(page)).toBeHidden();
  await settings.click();
  await page.getByRole("menuitem", { name: /^Fold the row of tools/ }).click();
  await expect(page.locator(".tools-row")).toHaveCount(0);
  await settings.click();
  await page.getByRole("menuitem", { name: /^Show the row of tools/ }).click();
  await expect(page.locator(".tools-row")).toBeVisible();
});

test("a room and a grid are placed with what is typed above the drawing", async ({ page }) => {
  await openNew(page, "programme-linked");
  let before = await names(page);
  await press(page, "architecture.build.rooms-and-areas");
  await clickAt(page, [2, -8]);
  await clickAt(page, [6, -5]);
  await gained(page, before, "space.place");
  await page.keyboard.press("Escape");
  before = await names(page);
  await press(page, "architecture.datum.grid");
  const options = page.locator("[data-tool-options]");
  await options.getByLabel("Bays across").fill("4.2, 4.2");
  await options.getByLabel("Bays along").fill("3.6");
  await clickAt(page, [-5, -5]);
  await gained(page, before, "grid.set");
  expect(await lastArgs(page)).toMatchObject({ across: [4.2, 4.2], along: [3.6] });
});
