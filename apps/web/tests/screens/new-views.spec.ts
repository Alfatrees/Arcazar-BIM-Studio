/**
 * B0.28 V1, V4 (R1, R2, R4, R5, R13, R16): the list of views, the windows of elevations and
 * sections, and the section line on the plan. Heights and places are the core's; the test asks it
 * for the drawing and compares what stands on the screen with it.
 */
import { expect, test, type Page } from "@playwright/test";
import type { View, ViewDrawing } from "../../src/state/generated/core-api.js";
import { ask, clickAt, commandCount, drag, openPrepared, screenOf } from "../canvas.js";
import { newTheme, SCREENS, toNewScreen } from "../workspace.js";

const views = (page: Page) => ask<View[]>(page, "views");
const button = (page: Page) => page.getByRole("button", { name: /^View: / });
const row = (page: Page, name: string) =>
  page
    .getByRole("menuitemradio", { name, exact: true })
    .or(page.getByRole("menuitem", { name, exact: true }));
async function choose(page: Page, ...path: string[]) {
  await button(page).click();
  for (const name of path) await page.locator(`.menu [data-choice="${name}"]`).click();
}
const section = async (page: Page) => (await views(page)).find((v) => v.kind === "section");
const plan = (page: Page) => page.locator("[data-plan]");
async function open(page: Page) {
  await openPrepared(page, "block-three-floors");
  await toNewScreen(page);
  await expect.poll(async () => (await views(page)).length).toBeGreaterThan(3);
}

/** A section line from one point of the site to the other, by the tool. */
async function cut(page: Page, from: [number, number], to: [number, number]) {
  // The first plan shows little more than the element: the line begins and ends beside it.
  const out = page.getByRole("button", { name: "Zoom out", exact: true });
  for (let i = 0; i < 4; i++) await out.click();
  await choose(page, "section", "draw-section");
  await expect(plan(page)).toHaveAttribute("data-tool", "section");
  await clickAt(page, from);
  await clickAt(page, to);
  await expect.poll(async () => (await section(page))?.name).toBe("Section A");
}

test("V1: every plan, elevation and side of 3D is listed once, and opens", async ({ page }) => {
  await open(page);
  const all = await views(page);
  const plans = all.filter((v) => v.kind === "plan");
  const elevations = all.filter((v) => v.kind === "elevation");
  // A level for each of the three floors, and the whole site; four sides of the plot.
  expect([plans.length, elevations.length]).toEqual([4, 4]);
  for (const e of elevations) {
    await choose(page, "elevation", e.key);
    await expect(button(page)).toHaveText(e.name);
    const shown = page.locator('[data-window="elevation"] [data-drawing]');
    await expect(shown).toHaveAttribute("data-drawing", e.key);
    await expect(shown).toHaveAttribute("data-ready", "");
    const d = await ask<ViewDrawing>(page, "view.drawing", { key: e.key });
    await expect(shown.locator("[data-level-line]")).toHaveCount(d.levels.length);
    await expect(shown.locator(".drawn-area")).toHaveCount(
      d.areas.filter((a) => a.state !== "hidden").length,
    );
    // Its list says which one is open, and only that.
    await button(page).click();
    await expect(page.locator('.menu [aria-checked="true"]')).toHaveCount(1);
    await page.locator('.menu [data-choice="elevation"]').click();
    await expect(page.locator('.menu [aria-checked="true"]')).toHaveText(e.name);
    await page.keyboard.press("Escape");
  }
  await page.screenshot({ path: `${SCREENS}/views-elevation.png` });
  for (const p of plans) {
    await choose(page, "plans", p.key);
    await expect(button(page)).toHaveText("Plan");
    await button(page).click();
    await page.locator('.menu [data-choice="plans"]').click();
    await expect(page.locator('.menu [aria-checked="true"]')).toHaveText(p.name);
    await page.keyboard.press("Escape");
  }
  await choose(page, "look-from", "right");
  await expect(page.locator('.view-box-face[aria-current="true"]')).toHaveAttribute(
    "data-face",
    "right",
  );
});

test("V1: the lists by the keyboard alone, and back", async ({ page }) => {
  await open(page);
  await button(page).focus();
  await page.keyboard.press("Enter");
  await expect(row(page, "Plan")).toBeFocused();
  for (let i = 0; i < 2; i++) await page.keyboard.press("ArrowDown");
  await expect(page.locator('.menu [data-choice="elevation"]')).toBeFocused();
  await page.keyboard.press("Enter");
  const first = (await views(page)).find((v) => v.kind === "elevation");
  await expect(page.locator(`.menu [data-choice="${first?.key ?? ""}"]`)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page.locator('.menu [data-choice="elevation"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(button(page)).toHaveText(first?.name ?? "");
  await expect(button(page)).toBeFocused();
});

test("V1: without a section its window says how to draw one", async ({ page }) => {
  await open(page);
  await choose(page, "section", "draw-section");
  await page.keyboard.press("Escape");
  await expect(plan(page)).toHaveAttribute("data-tool", "select");
  await page.getByRole("tab", { name: "View", exact: true }).click();
  await page.locator(".tools-row").getByRole("button", { name: "Sections" }).click();
  await page.getByRole("button", { name: "Draw a section line" }).click();
  await expect(plan(page)).toHaveAttribute("data-tool", "section");
});

test("V4: a section line drawn, moved, turned round, renamed and deleted, each undone", async ({
  page,
}) => {
  await open(page);
  // The views are kept with the project, so its own row has a new version; no other row has.
  const elements = async () =>
    (await ask<{ kind: string }[]>(page, "elements")).filter((e) => e.kind !== "project");
  const untouched = await elements();
  expect(untouched.length).toBeGreaterThan(3);
  await cut(page, [2, 20], [28, 20]);
  const key = (await section(page))?.key ?? "";
  const tools = page.getByRole("toolbar", { name: "Tools of Section A" });
  await expect(tools).toBeVisible();
  await page.screenshot({ path: `${SCREENS}/views-section-line.png` });
  const line = async () => (await section(page))?.line;
  const drawn = await line();
  const undo = async () => {
    await page.getByRole("button", { name: "Undo", exact: true }).click();
  };

  // Moved by its end: one command.
  const before = await commandCount(page);
  await drag(page, await screenOf(page, drawn?.[1] ?? [0, 0]), await screenOf(page, [28, 24]));
  await expect.poll(async () => (await line())?.[1][1]).toBeGreaterThan(23);
  expect(await commandCount(page)).toBe(before + 1);
  expect((await line())?.[0]).toEqual(drawn?.[0]);
  await undo();
  await expect.poll(line).toEqual(drawn);

  await tools.getByRole("button", { name: "Turn round" }).click();
  await expect.poll(line).toEqual([drawn?.[1], drawn?.[0]]);
  await undo();
  await expect.poll(line).toEqual(drawn);

  await tools.getByRole("textbox", { name: "Name of the view" }).fill("Through the stair");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await section(page))?.name).toBe("Through the stair");
  await undo();
  await expect.poll(async () => (await section(page))?.name).toBe("Section A");

  // Its window shows what the core gives, and follows the line.
  await tools.getByRole("button", { name: "Open" }).click();
  const shown = page.locator('[data-window="section"] [data-drawing]');
  await expect(button(page)).toHaveText("Section A");
  const d = await ask<ViewDrawing>(page, "view.drawing", { key });
  expect(d.areas.some((a) => a.state === "cut")).toBe(true);
  await expect(shown.locator(".drawn-area.is-cut")).toHaveCount(
    d.areas.filter((a) => a.state === "cut").length,
  );
  await page.screenshot({ path: `${SCREENS}/views-section.png` });

  await choose(page, "plan");
  await page.getByRole("button", { name: "Line of Section A", exact: true }).focus();
  await page.keyboard.press("Delete");
  await expect.poll(async () => await section(page)).toBeUndefined();
  await expect(page.locator("[data-section]")).toHaveCount(0);
  await undo();
  await expect.poll(line).toEqual(drawn);
  // No element was touched by any of it.
  expect(await elements()).toEqual(untouched);
});

test("R13: the text follows the drawing scale, and a press chooses the element", async ({
  page,
}) => {
  await open(page);
  const front = (await views(page)).find((v) => v.kind === "elevation");
  await choose(page, "elevation", front?.key ?? "");
  const shown = page.locator("[data-drawing]");
  await expect(shown).toHaveAttribute("data-ready", "");
  const height = () =>
    shown
      .locator(".drawn-sheet > g")
      .nth(1)
      .evaluate((g) => {
        const ppm = Number(g.closest("[data-drawing]")?.getAttribute("data-ppm"));
        return (Number(g.getAttribute("font-size")) * 0.72) / ppm;
      });
  // 2.5 mm on the sheet: 0.25 m at 1:100 and 0.5 m at 1:200.
  await page
    .getByRole("button", { name: /^Drawing scale|^Scale/ })
    .or(page.locator("[data-drawing-scale]"))
    .first()
    .click();
  await page.getByRole("menuitemradio", { name: "1:200", exact: true }).click();
  await expect.poll(height).toBeCloseTo(0.5, 6);
  const area = await shown.locator(".drawn-area.is-seen").first().boundingBox();
  if (area === null) throw new Error("no area is on the screen");
  await page.mouse.click(area.x + area.width / 2, area.y + area.height / 2);
  await expect(page.locator('[data-panel="parameters"], .parameters')).toBeVisible();
  await expect(shown.locator('.drawn-area[data-chosen="true"]').first()).toBeVisible();
});

const panel = (page: Page) => page.locator('[data-shelf="views"]');
const kept = async (page: Page, key: string) =>
  (await views(page)).find((v) => v.key === key)?.settings ?? {};
const planNamed = async (page: Page, name: string) =>
  (await views(page)).find((v) => v.kind === "plan" && v.name === name)?.key ?? "";

test("V7: each setting of a plan is its own; another view keeps the general one", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("navigation", { name: "Panels" })
    .getByRole("button", { name: "Views" })
    .click();
  const settings = panel(page).getByRole("button", { name: /^Settings of / });
  await expect(settings).toBeInViewport({ ratio: 1 });
  await settings.click();
  const to = async (name: string) => {
    await panel(page).getByRole("button", { name, exact: true }).click();
    await expect(panel(page).getByRole("textbox", { name: "Name of this view" })).toHaveValue(name);
  };
  await to("Level 1");
  const key = await planNamed(page, "Level 1");
  const pick = (label: string, option: string) =>
    panel(page)
      .getByRole("combobox", { name: `${label} of this view` })
      .selectOption(option);
  const sheet = page.locator("[data-sheet-scale]");
  const general = await sheet.getAttribute("data-sheet-scale");
  expect(general).not.toBe("50");

  // Its scale: the text of the drawing follows it at once.
  await pick("Drawing scale", "50");
  await expect(sheet).toHaveAttribute("data-sheet-scale", "50");
  await to("Level 2");
  await expect(sheet).toHaveAttribute("data-sheet-scale", general ?? "");
  await to("Level 1");
  await expect(sheet).toHaveAttribute("data-sheet-scale", "50");
  // An elevation without its own keeps the project's scale while this plan is at 1:50.
  await choose(page, "elevation", "elevation.north");
  const foot = page.locator("[data-drawing-scale]");
  await expect(foot).toHaveText(`Sheet 1:${general ?? ""}`);
  const usualScale = panel(page).getByRole("combobox", { name: "Drawing scale of this view" });
  await expect(usualScale.locator("option").first()).toHaveText(
    `As the project, 1:${general ?? ""}`,
  );
  await to("Level 1");
  await expect(foot).toHaveText("Sheet 1:50");
  await pick("Drawing scale", "");
  await expect(sheet).toHaveAttribute("data-sheet-scale", general ?? "");

  // Its style, which the foot shows.
  await pick("Drawn as", "wireframe");
  const drawnAs = page.getByRole("button", { name: /^Drawn as/ });
  await expect(drawnAs).toHaveText("Wireframe");
  await to("Level 2");
  await expect(drawnAs).toHaveText("Shaded");
  await to("Level 1");
  await expect(drawnAs).toHaveText("Wireframe");

  // Labels and grid.
  const words = sheet.locator(":scope > *");
  await expect(words.first()).toBeVisible();
  await pick("Labels", "off");
  await expect(words).toHaveCount(0);
  await panel(page).getByRole("checkbox", { name: "Reference grid" }).click();
  await expect(page.locator(".plan-grid")).toBeHidden();
  await to("Level 2");
  await expect(words.first()).toBeVisible();
  await expect(page.locator(".plan-grid")).toBeVisible();
  await to("Level 1");
  await expect(words).toHaveCount(0);
  await expect(page.locator(".plan-grid")).toBeHidden();

  // The height of the cut, in the project's units; an empty field gives it back.
  const cutAt = panel(page).getByRole("textbox", { name: "Height of the cut of this view" });
  const usual = await cutAt.inputValue();
  await cutAt.fill("2 m");
  await cutAt.press("Enter");
  await expect.poll(async () => (await kept(page, key)).cut_height).toBeCloseTo(2, 9);
  // Cut 9.5 m above the floor of Level 1, higher than the element of three floors: it is faint.
  const clip = { ...(await screenOf(page, [15, 20])), width: 6, height: 6 };
  const whole = await page.screenshot({ clip });
  await cutAt.fill("9.5 m");
  await cutAt.press("Enter");
  await expect.poll(async () => (await page.screenshot({ clip })).equals(whole)).toBe(false);
  await cutAt.fill("");
  await cutAt.press("Enter");
  await expect.poll(async () => (await page.screenshot({ clip })).equals(whole)).toBe(true);
  await expect(cutAt).toHaveValue(usual);

  // The level below, and the name.
  await panel(page)
    .getByRole("checkbox", { name: /level below/ })
    .click();
  await expect.poll(async () => (await kept(page, key)).below).toBe(true);
  const name = panel(page).getByRole("textbox", { name: "Name of this view" });
  await name.fill("First floor");
  await name.press("Enter");
  await expect(panel(page).getByRole("button", { name: "First floor", exact: true })).toBeVisible();
  await page.screenshot({ path: `${SCREENS}/views-settings.png` });

  // One press gives everything back, and one undo brings it again.
  await panel(page).getByRole("button", { name: "Back to how it was" }).click();
  await expect(name).toHaveValue("Level 1");
  expect(await kept(page, key)).toEqual({});
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(name).toHaveValue("First floor");
});

test("V7: a section has its own depth, is copied and deleted, and the foot changes the open view", async ({
  page,
}) => {
  await open(page);
  await cut(page, [-3, 9], [18, 9]);
  await page
    .getByRole("navigation", { name: "Panels" })
    .getByRole("button", { name: "Views" })
    .click();
  const settings = panel(page).getByRole("button", { name: /^Settings of / });
  await expect(settings).toBeInViewport({ ratio: 1 });
  await settings.click();
  const list = panel(page);
  const key = (await section(page))?.key ?? "";
  await list.getByRole("button", { name: "Section A", exact: true }).click();
  const window = page.locator('[data-window="section"] [data-drawing]');
  await expect(window).toHaveAttribute("data-drawing", key);
  const depth = list.getByRole("textbox", { name: "Depth of this view" });
  // With 0.1 m of depth nothing behind the line is seen: only what it cuts is left.
  const seen = window.locator(".drawn-area.is-seen");
  // The window names its view before the core has drawn it.
  await expect(window.locator(".drawn-area").first()).toBeAttached();
  const all = await window.locator(".drawn-area").count();
  expect(all).toBeGreaterThan(0);
  await depth.fill("0.1 m");
  await depth.press("Enter");
  await expect(seen).toHaveCount(0);
  await depth.fill("");
  await depth.press("Enter");
  await expect(window.locator(".drawn-area")).toHaveCount(all);
  await depth.fill("12 m");
  await depth.press("Enter");
  await expect.poll(async () => (await kept(page, key)).depth).toBeCloseTo(12, 9);

  // Without a style of its own the foot changes every section; with one, this one alone.
  const before = await commandCount(page);
  await page.getByRole("button", { name: /^Drawn as/ }).click();
  await page.getByRole("menuitemradio", { name: "Wireframe" }).click();
  expect(await commandCount(page)).toBe(before);
  await expect(page.getByRole("button", { name: /^Drawn as/ })).toHaveText("Wireframe");
  // Only lines: the areas have no fill.
  await expect(window.locator(".drawn-area")).toHaveCount(all);
  const fill = () =>
    window.locator(".drawn-area").evaluateAll((e) => e.map((x) => getComputedStyle(x).fill));
  expect(new Set(await fill())).toEqual(new Set(["rgba(0, 0, 0, 0)"]));
  await list.getByRole("combobox", { name: "Drawn as of this view" }).selectOption("wireframe");
  await page.getByRole("button", { name: /^Drawn as/ }).click();
  await page.getByRole("menuitemradio", { name: "Shaded" }).click();
  await expect.poll(async () => (await kept(page, key)).style).toBe("shaded");

  await list.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(list.getByRole("textbox", { name: "Name of this view" })).toHaveValue(
    "Section A copy",
  );
  const copy = (await views(page)).find((v) => v.name === "Section A copy");
  expect(copy?.settings).toMatchObject({ depth: 12, style: "shaded" });
  await list.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(window).toHaveAttribute("data-drawing", key);
  await expect(list.getByRole("button", { name: "Section A copy", exact: true })).toHaveCount(0);
});

const four = (page: Page) => page.locator(".windows > [data-window]");
const headOf = (page: Page, n: number) => page.locator(`[data-quarter="${String(n - 1)}"]`);
const kinds = (page: Page) =>
  four(page).evaluateAll((all) => all.map((w) => w.getAttribute("data-window")));

test("V5: four windows of one model: chosen in one, chosen in all; a change shows in all", async ({
  page,
}) => {
  await open(page);
  await cut(page, [-3, 9], [18, 9]);
  await choose(page, "four");
  await expect(button(page)).toHaveText("Four windows");
  await expect.poll(() => kinds(page)).toEqual(["plan", "elevation", "section", "3d"]);
  const elevation = page.locator('[data-window="elevation"]');
  const cutting = page.locator('[data-window="section"]');
  await expect(elevation.locator("[data-ready]")).toBeVisible();
  await expect(cutting.locator("[data-ready]")).toBeVisible();

  await expect(page.getByRole("toolbar", { name: "Tools of Section A" })).toBeVisible();
  // Chosen in the elevation, it is chosen in every window and in Parameters.
  const of = page.locator(".drawn-area[data-of]");
  const id =
    (await elevation.locator(".drawn-area[data-of]").first().getAttribute("data-of")) ?? "";
  await elevation.locator(".drawn-area").first().click();
  expect(await page.evaluate(() => window.arcazar?.selection())).toBe(id);
  // One thing at a time: the section line, chosen since it was drawn, is let go.
  await expect(page.getByRole("toolbar", { name: "Tools of Section A" })).toHaveCount(0);
  for (const w of [elevation, cutting])
    await expect(w.locator(`[data-of="${id}"][data-chosen="true"]`).first()).toBeVisible();
  await expect(of.first()).toBeVisible();

  // In the plan and in 3D too: its sizes stand at the model, in each of the two.
  const floorsIn = (w: string) =>
    page.locator(`[data-window="${w}"]`).getByLabel("Floors at the model", { exact: true });
  await expect(floorsIn("plan")).toHaveValue("3");
  await expect(floorsIn("3d")).toHaveValue("3");

  // Chosen on the plan's ground, nothing is chosen anywhere.
  const plan = await page.locator('[data-window="plan"]').boundingBox();
  if (plan === null) throw new Error("no plan");
  await page.mouse.click(plan.x + 60, plan.y + plan.height / 4);
  await expect(page.locator('[data-chosen="true"][data-of]')).toHaveCount(0);

  // Chosen in the plan, and then in 3D, it is chosen in the drawings.
  const chosenIn = (w: typeof elevation) => w.locator(`[data-of="${id}"][data-chosen="true"]`);
  const nothing = async () => {
    await page.mouse.click(plan.x + 60, plan.y + plan.height / 4);
    await expect(page.locator('[data-chosen="true"][data-of]')).toHaveCount(0);
  };
  await clickAt(page, [15, 20]);
  await expect(chosenIn(elevation).first()).toBeVisible();
  await expect(chosenIn(cutting).first()).toBeVisible();
  await nothing();
  const three = await page.locator('[data-window="3d"]').boundingBox();
  if (three === null) throw new Error("no 3D");
  await page.mouse.click(three.x + three.width / 2, three.y + three.height / 2);
  await expect(chosenIn(elevation).first()).toBeVisible();
  await nothing();

  // A floor more: all drawings and the core agree.
  const height = async () => {
    const box = await elevation.locator(".drawn-area").first().boundingBox();
    const ppm = Number(await elevation.locator("[data-ppm]").getAttribute("data-ppm"));
    return (box?.height ?? 0) / ppm;
  };
  const before = await height();
  await elevation.locator(".drawn-area").first().click();
  const floors = page.getByLabel("Floors at the model", { exact: true }).first();
  await floors.fill("4");
  await floors.press("Enter");
  await expect.poll(async () => (await height()) / before).toBeCloseTo(4 / 3, 2);
  await expect(floorsIn("plan")).toHaveValue("4");
  await expect(floorsIn("3d")).toHaveValue("4");
  // One line for each of the four floors.
  await expect(cutting.locator("[data-level-line]")).toHaveCount(4);
  await page.screenshot({ path: `${SCREENS}/views-four.png` });
});

test("V4, V5: the section follows its line, and quick presses are all kept", async ({ page }) => {
  await open(page);
  await cut(page, [-3, 9], [18, 9]);
  await choose(page, "four");
  const areas = page.locator('[data-window="section"] .drawn-area');
  await expect(areas.first()).toBeVisible();
  await page.getByRole("toolbar", { name: "Tools of Section A" }).getByText("Turn round").click();
  // It looks the other way now, where nothing stands.
  await expect(page.locator('[data-window="section"]')).toContainText("meets no element");
  await expect(areas).toHaveCount(0);

  const line = async () => (await section(page))?.line;
  const from = await line();
  const handle = page.getByRole("button", { name: "The whole line of Section A: arrow keys" });
  await handle.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowUp");
  const one = async () => ((await line())?.[0][1] ?? 0) - (from?.[0][1] ?? 0);
  await expect.poll(one).toBeGreaterThan(0);
  await page.keyboard.press("ArrowUp");
  // Six presses are six equal steps: the last alone tells how long one is.
  const steps = async () => {
    const before = await one();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(one).toBeLessThan(before);
    return before / (before - (await one()));
  };
  await expect.poll(async () => (await commandCount(page)) > 6, { timeout: 10_000 }).toBe(true);
  await page.waitForTimeout(500);
  expect(await steps()).toBeCloseTo(6, 6);
});

test("V5: what is deleted or shown twice leaves the four windows in order", async ({ page }) => {
  await open(page);
  await cut(page, [-3, 9], [18, 9]);
  await choose(page, "four");
  const keys = () =>
    page.locator("[data-drawing]").evaluateAll((e) => e.map((x) => x.getAttribute("data-drawing")));
  const key = (await section(page))?.key ?? "";
  await expect.poll(keys).toEqual(["elevation.north", key]);
  // This model has no plot, so its elevations go by the compass.
  // The elevation of window 2 asked for in window 3: the two change places.
  await headOf(page, 3).getByRole("button", { name: "Window 3:" }).click();
  await page.locator('.menu [data-choice="elevation"]').click();
  await page.locator('.menu [data-choice="elevation.north"]').click();
  await expect.poll(keys).toEqual([key, "elevation.north"]);

  // The section is deleted under its open window: no error, and the window says what to do.
  await page.getByRole("button", { name: "Line of Section A", exact: true }).focus();
  await page.keyboard.press("Delete");
  await expect(page.locator('[data-window="section"]')).toContainText("No section yet");
  await expect(page.getByRole("alert")).toHaveCount(0);
  // The foot still works on the elevation.
  const drawing = page.locator('[data-window="elevation"] [data-drawing]');
  await drawing.click({ position: { x: 5, y: 40 } });
  const ppm = async () => Number(await drawing.getAttribute("data-ppm"));
  const before = await ppm();
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect.poll(ppm).toBeGreaterThan(before);

  // Loaded again, the project has the windows it was left with.
  await page.reload();
  await expect.poll(() => kinds(page)).toEqual(["plan", "section", "elevation", "3d"]);
  await expect(page.locator('[data-window="elevation"] [data-ready]')).toBeVisible();
});

test("V7: the rooms of the level below are drawn faint", async ({ page }) => {
  await openPrepared(page, "grid-rooms");
  await toNewScreen(page);
  // Beside the lines of the grid at 10, 14 and 18 m across, and 15 and 20 m up.
  await clickAt(page, [16, 23]);
  const floors = page.getByLabel("Floors at the model", { exact: true });
  await floors.fill("2");
  await floors.press("Enter");
  await expect.poll(async () => await planNamed(page, "Level 1")).not.toBe("");
  await choose(page, "plans", await planNamed(page, "Level 1"));
  const below = page.locator("[data-space-below]");
  await expect(page.locator(".planning-room")).toHaveCount(0);
  await expect(below).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "Panels" })
    .getByRole("button", { name: "Views" })
    .click();
  await panel(page)
    .getByRole("button", { name: /^Settings of / })
    .click();
  await panel(page)
    .getByRole("checkbox", { name: /level below/ })
    .click();
  await expect(below).toHaveCount(1);
});

test("V5: a heading changes its window, makes it full and brings the four back", async ({
  page,
}) => {
  await open(page);
  await choose(page, "four");
  const pick = async (n: number, ...path: string[]) => {
    await headOf(page, n)
      .getByRole("button", { name: `Window ${String(n)}:` })
      .click();
    for (const c of path) await page.locator(`.menu [data-choice="${c}"]`).click();
  };
  // A second elevation where the section was: two drawings, each its own.
  const south = (await views(page)).filter((v) => v.kind === "elevation")[2];
  await pick(3, "elevation", south?.key ?? "");
  await expect.poll(() => kinds(page)).toEqual(["plan", "elevation", "elevation", "3d"]);
  await expect(headOf(page, 3)).toContainText(south?.name ?? "?");
  await expect(four(page).nth(2).locator("[data-drawing]")).toHaveAttribute(
    "data-drawing",
    south?.key ?? "",
  );
  await expect(four(page).nth(1).locator("[data-drawing]")).not.toHaveAttribute(
    "data-drawing",
    south?.key ?? "",
  );
  // The foot's Fit and zoom are for the window used last.
  const ppm = (n: number) =>
    four(page)
      .nth(n - 1)
      .locator("[data-ppm]")
      .getAttribute("data-ppm");
  await expect(four(page).nth(2)).toHaveAttribute("data-active", "true");
  const [second, third] = [await ppm(2), await ppm(3)];
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect.poll(() => ppm(3)).not.toBe(third);
  expect(await ppm(2)).toBe(second);

  // The 3D view asked for in the first window changes places with the plan.
  await pick(1, "3d");
  await expect.poll(() => kinds(page)).toEqual(["3d", "elevation", "elevation", "plan"]);

  // Full by a double click, and by the button at its end; each brings the four back.
  await headOf(page, 2).dblclick({ position: { x: 300, y: 10 } });
  await expect.poll(() => kinds(page)).toEqual(["elevation"]);
  await expect(button(page)).toHaveText("Four windows");
  await headOf(page, 2).dblclick({ position: { x: 300, y: 10 } });
  await expect(four(page)).toHaveCount(4);
  await headOf(page, 4).getByRole("button", { name: "Only this window" }).click();
  await expect.poll(() => kinds(page)).toEqual(["plan"]);
  await page.getByRole("button", { name: "Back to four windows" }).click();
  await expect(four(page)).toHaveCount(4);

  // Left, and opened again, they are as they were.
  await choose(page, "plan");
  await expect.poll(() => kinds(page)).toEqual(["plan"]);
  await choose(page, "four");
  await expect.poll(() => kinds(page)).toEqual(["3d", "elevation", "elevation", "plan"]);
});

const SIZES = [
  { width: 1440, height: 900, touch: false },
  { width: 1280, height: 800, touch: false },
  { width: 1024, height: 768, touch: false },
  { width: 820, height: 1180, touch: true },
  { width: 390, height: 844, touch: true },
];
for (const { touch, ...size } of SIZES)
  test.describe(`at ${String(size.width)} by ${String(size.height)}`, () => {
    test.use({ viewport: size, hasTouch: touch, isMobile: touch });
    test("V6: the four windows fit, light and dark", async ({ page }) => {
      await openPrepared(page, "block-three-floors");
      await page.setViewportSize(size);
      await toNewScreen(page);
      await expect.poll(async () => (await views(page)).length).toBeGreaterThan(3);
      const phone = size.width < 700;
      await choose(page, "four");
      await expect(four(page)).toHaveCount(phone ? 1 : 4);
      for (const theme of ["Light", "Dark"] as const) {
        await newTheme(page, theme);
        const place = await page.locator(".windows").boundingBox();
        const boxes = await four(page).evaluateAll((all) =>
          all.map((w) => {
            const b = w.getBoundingClientRect();
            const head = w.querySelector(".window-head")?.getBoundingClientRect();
            const least = [...w.querySelectorAll(".window-head button")].map((x) => {
              const r = x.getBoundingClientRect();
              return Math.min(r.width, r.height);
            });
            return {
              x: b.x,
              y: b.y,
              right: b.right,
              bottom: b.bottom,
              inside: head !== undefined && head.right <= b.right + 0.5 && head.x >= b.x - 0.5,
              scrolls: w.scrollWidth > w.clientWidth || w.scrollHeight > w.clientHeight,
              least: Math.min(...least),
            };
          }),
        );
        if (place === null) throw new Error("no windows");
        for (const [i, b] of boxes.entries()) {
          expect(b.inside, `heading ${String(i + 1)}`).toBe(true);
          expect(b.scrolls).toBe(false);
          expect(b.x).toBeGreaterThanOrEqual(place.x - 0.5);
          expect(b.right).toBeLessThanOrEqual(place.x + place.width + 0.5);
          expect(b.bottom).toBeLessThanOrEqual(place.y + place.height + 0.5);
          if (touch) expect(b.least).toBeGreaterThanOrEqual(44);
          for (const o of boxes.slice(i + 1))
            expect(
              b.right <= o.x + 0.5 ||
                o.right <= b.x + 0.5 ||
                b.bottom <= o.y + 0.5 ||
                o.bottom <= b.y + 0.5,
            ).toBe(true);
        }
        await page.screenshot({
          path: `${SCREENS}/views-four-${String(size.width)}-${theme.toLowerCase()}.png`,
        });
      }
      if (!phone) return;
      // Each of the four is one press away.
      const others = page.getByRole("group", { name: "The four windows" });
      for (const [name, kind] of [
        ["Window 2: Elevation", "elevation"],
        ["Window 3: Section", "section"],
        ["Window 4: 3D", "3d"],
        ["Window 1: Plan", "plan"],
      ] as const) {
        await others.getByRole("button", { name }).click();
        await expect.poll(() => kinds(page)).toEqual([kind]);
      }
    });
  });
