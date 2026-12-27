/**
 * B0.24 step 3, point 12: Parameters, at the right edge of the new screen (R35, check V22).
 *
 * The model is the prepared `grid-rooms`: a block "Box" of 10 by 10 m at (15, 20), one floor, a
 * grid of 4, 4 across and 5 along, and a room from (10.5, 16) to (13, 18): 2.5 × 2 = 5 m². The
 * plot is the prepared `plot`, 30 by 40 m: 1200 m², its first side from (0, 0) to (30, 0).
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type {
  ElementPropertiesAnswer,
  Entry,
  ObjectAnswer,
} from "../../src/state/generated/core-api.js";
import {
  ask,
  clickAt,
  commandCount,
  drawn,
  openPrepared,
  screenOf,
  selected,
  useTool,
} from "../canvas.js";
import { linkReady } from "../session.js";
import { newTheme, SCREENS, toNewScreen } from "../workspace.js";

const panel = (page: Page) => page.locator('[data-panel="parameters"]');
const left = (page: Page) => page.locator('[data-panel="left"]');
const box = (page: Page, name: string) => page.locator(".rail").getByRole("button", { name });
const title = (page: Page) => panel(page).locator("[data-parameters-name]");
const names = async (page: Page) =>
  (await ask<Entry[]>(page, "history", { from: 1, limit: 1000 }))
    .filter((e) => e.kind === "command")
    .map((e) => e.command?.name ?? "");
const undo = (page: Page) => page.getByRole("button", { name: "Undo", exact: true }).click();

async function openNew(
  page: Page,
  name: Parameters<typeof openPrepared>[1],
  size = { width: 1440, height: 900 },
) {
  await openPrepared(page, name);
  await page.setViewportSize(size);
  await toNewScreen(page);
  await linkReady(page);
  if (name === "grid-rooms") await page.locator("[data-space]").first().waitFor();
}

async function openAll(page: Page) {
  const shut = panel(page).locator('.fold-head[aria-expanded="false"]');
  while ((await shut.count()) > 0) await shut.first().click();
}

/** Every value the core has for `id` stands in the panel, in its own words. */
async function everyValue(page: Page, id: string, sized: string[] = []) {
  await openAll(page);
  const { properties } = await ask<ElementPropertiesAnswer>(page, "element_properties", {
    element: id,
  });
  expect(properties.length).toBeGreaterThan(5);
  for (const p of properties) {
    if (sized.includes(p.property)) {
      // Drawn on the plan: its label stands among the sizes.
      continue;
    }
    const cell = panel(page).locator(`[data-cell="${p.property}"]`);
    await expect(cell, p.property).toBeVisible();
    await expect(cell, p.property).toContainText(p.label);
    const value = cell.locator("input, select").first();
    if (!["arc.site.ground_coverage", "arc.site.far_achieved"].includes(p.property))
      await expect(value, p.property).toHaveValue(p.text);
    if (p.computed) await expect(value, p.property).toHaveAttribute("readonly", "");
    else await expect(value, p.property).toBeEditable();
  }
}

/** Types a value, sees one command, and takes it back. */
async function change(page: Page, property: string, text: string) {
  const value = panel(page).locator(`[data-cell="${property}"]`).locator("input, select").first();
  const was = await value.inputValue();
  const before = await names(page);
  await value.fill(text);
  await value.press("Enter");
  await expect.poll(() => names(page)).toEqual([...before, "object.set_properties"]);
  await expect(value).not.toHaveValue(was);
  await undo(page);
  await expect(value).toHaveValue(was);
}

test("the element: all its values, its sizes, and one command for a change", async ({ page }) => {
  await openNew(page, "grid-rooms");
  await expect(panel(page)).toBeHidden();
  const at = await screenOf(page, [15, 20]);
  await clickAt(page, [18, 23]);
  await expect(title(page)).toHaveText("Box");
  // The drawing stays where it is.
  expect(await screenOf(page, [15, 20])).toEqual(at);
  const id = (await page.evaluate(() => window.arcazar?.selection())) ?? "";
  const sized = [
    "arc.name",
    "arc.width",
    "arc.depth",
    "arc.block.floors",
    "arc.block.floor_height",
    "arc.overall_height",
    "arc.footprint_area",
    "arc.built_up_area",
  ];
  await everyValue(page, id, sized);
  for (const label of ["Name", "Width", "Depth", "Rotation", "Floors", "Height", "Footprint"])
    await expect(panel(page).getByLabel(label, { exact: true })).toBeVisible();
  await expect(panel(page).locator(".parameters-big")).toContainText("100.00 m²");
  await change(page, "arc.reference", "B-1");
  const width = panel(page).getByLabel("Width", { exact: true });
  await width.fill("12");
  await width.press("Enter");
  await expect(width).toHaveValue(/^12/);
  await undo(page);
  await expect(width).toHaveValue(/^10/);
  // On to its level, to the room on it, and back by the names at the head.
  await panel(page).locator(".shelf-row").filter({ hasText: "Ground" }).click();
  await expect(panel(page).locator(".parameters-head")).toContainText("Level");
  await openAll(page);
  await panel(page).locator(".shelf-row").first().click();
  await expect(panel(page).locator(".parameters-head")).toContainText("Room");
  await panel(page).getByRole("button", { name: "Parameters of Box", exact: true }).click();
  await expect(title(page)).toHaveText("Box");
});

test("the room and its level: all their values, changed and taken back", async ({ page }) => {
  await openNew(page, "grid-rooms");
  await clickAt(page, [11, 16.4]);
  await expect(panel(page).locator(".parameters-head")).toContainText("Room");
  await expect(panel(page).locator(".parameters-big")).toContainText("5.00 m²");
  await everyValue(page, (await page.evaluate(() => window.arcazar?.selection())) ?? "");
  await change(page, "arc.space.floor_finish", "Kota stone");
  await box(page, "Views").click();
  await left(page)
    .getByRole("button", { name: /^Parameters of Ground$|^Parameters of .*Ground$/ })
    .click();
  await expect(panel(page).locator(".parameters-head")).toContainText("Level");
  await everyValue(page, (await page.evaluate(() => window.arcazar?.selection())) ?? "");
  await change(page, "arc.level.use", "Homes");
  // Delete on the drawing does not take a level with its rooms.
  const before = await names(page);
  await page.locator("[data-plan]").focus();
  await page.keyboard.press("Delete");
  expect(await names(page)).toEqual(before);
});

test("the grid: its bays, changed by one command; a list it cannot read applies nothing", async ({
  page,
}) => {
  await openNew(page, "grid-rooms");
  await page.locator('[data-grid-line="B"] [data-grid-bubble]').first().click();
  await expect(panel(page).locator(".parameters-head")).toContainText("Grid");
  const across = panel(page).getByLabel("Bays across");
  const before = await names(page);
  await across.fill("4, 3");
  await across.press("Enter");
  await expect.poll(() => names(page)).toEqual([...before, "grid.set"]);
  await expect(across).toHaveValue(/^4.*3/);
  await undo(page);
  const now = await names(page);
  await across.fill("four");
  await across.press("Enter");
  await expect(panel(page).getByRole("alert")).toBeVisible();
  expect(await names(page)).toEqual(now);
});

test("the plot and a side of it, from the drawing and from Site", async ({ page }) => {
  await openNew(page, "plot");
  await box(page, "Site").click();
  await left(page).getByRole("button", { name: "Parameters of the plot" }).click();
  await expect(panel(page).locator(".parameters-big")).toContainText("1,200.00 m²");
  await everyValue(page, "site");
  await change(page, "arc.site.survey_reference", "Khasra 12");
  await expect(page.locator(".plan-chosen polyline")).toHaveCount(1);
  await left(page).getByRole("button", { name: "Parameters of Side B" }).click();
  await expect(title(page)).toHaveText("Side B");
  await expect(panel(page).locator(".parameters-big")).toContainText("40.000 m");
  await page.keyboard.press("Escape");
  await box(page, "Site").click();
  // On the drawing: a press on the side from (0, 0) to (30, 0), away from its number.
  await clickAt(page, [24, 0]);
  await expect(title(page)).toHaveText("Side A");
  const before = await names(page);
  await panel(page).getByRole("radio", { name: "Front" }).click();
  await expect.poll(() => names(page)).toEqual([...before, "site.set_front"]);
  await page.screenshot({ path: `${SCREENS}/parameters-side.png` });
  // Nothing under the press: nothing chosen, and the panel goes.
  await clickAt(page, [15, 20]);
  await expect(panel(page)).toBeHidden();
});

test("a sketch: its values, and what is typed for one never reaches another", async ({ page }) => {
  await openNew(page, "plot");
  const tool = page.locator(".tools-row").getByRole("button", { name: "Bubble", exact: true });
  await tool.click();
  await clickAt(page, [8, 10]);
  await tool.click();
  await clickAt(page, [22, 30]);
  // Both bubbles are drawn before one of them is pressed.
  await expect
    .poll(async () => (await names(page)).filter((n) => n === "sketch.add").length)
    .toBe(2);
  await drawn(page);
  await page.locator(".tools-row").getByRole("button", { name: "Select", exact: true }).click();
  await clickAt(page, [8, 10]);
  await expect(panel(page).locator(".parameters-head")).toContainText("Sketch");
  const first = (await page.evaluate(() => window.arcazar?.selection())) ?? "";
  await everyValue(page, first, ["arc.area", "arc.sketch.radius"]);
  const comments = panel(page).locator('[data-cell="arc.comments"] input');
  await comments.fill("For the first only");
  await clickAt(page, [22, 30]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).not.toBe(first);
  const second = (await page.evaluate(() => window.arcazar?.selection())) ?? "";
  const said = async (element: string) =>
    (await ask<ElementPropertiesAnswer>(page, "element_properties", { element })).properties.find(
      (p) => p.property === "arc.comments",
    )?.text;
  await expect.poll(() => said(first)).toBe("For the first only");
  expect(await said(second)).toBe("");
});

test("fault 4: Escape in a box applies nothing; a refusal stands below its value", async ({
  page,
}) => {
  await openNew(page, "grid-rooms");
  await clickAt(page, [11, 16.4]);
  await openAll(page);
  const before = await names(page);
  const area = panel(page).locator('[data-cell="arc.target_area"] input');
  await area.fill("12");
  await area.press("Escape");
  await expect(area).toHaveValue("");
  await expect(panel(page)).toBeVisible();
  await area.fill("large");
  await area.press("Enter");
  await expect(panel(page).locator('[data-refusal="arc.target_area"]')).toBeVisible();
  expect(await names(page)).toEqual(before);
  // Escape outside a box clears the choice.
  await panel(page).getByRole("button", { name: "Close Parameters" }).focus();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
});

test("the tools at the head: each works on what is chosen, or is grey with its phase", async ({
  page,
}) => {
  await openNew(page, "grid-rooms");
  await clickAt(page, [18, 23]);
  const tools = panel(page).getByRole("toolbar", { name: "Tools for what is chosen" });
  const before = await names(page);
  const count = await tools.getByRole("button").count();
  expect(count).toBe(9);
  for (let i = 0; i < count; i++) {
    const tool = tools.getByRole("button").nth(i);
    const id = await tool.getAttribute("data-control");
    if ((await tool.getAttribute("aria-disabled")) === "true") {
      await tool.click({ force: true });
      await expect(page.getByRole("tooltip"), id ?? "").toContainText(/arrives in B\d/);
    } else if (id !== "home.modify.delete" && id !== "panels.properties.change-with-ai") {
      await tool.click();
      await expect(tool, id ?? "").toHaveAttribute("aria-pressed", "true");
    }
  }
  expect(await names(page)).toEqual(before);
  await tools.getByRole("button", { name: "Change with AI" }).click();
  await expect(page.locator('[data-panel="ai"]').getByRole("textbox").first()).toHaveValue(/Box/);
});

test("fault 3: the rooms that go with a deleted element are named", async ({ page }) => {
  await openNew(page, "grid-rooms");
  await clickAt(page, [11, 16.4]);
  const room = (await title(page).textContent()) ?? "";
  await panel(page).getByRole("button", { name: "Parameters of Box", exact: true }).click();
  await expect(title(page)).toHaveText("Box");
  await panel(page).getByRole("button", { name: "Delete" }).click();
  await expect(
    page.locator(".cue, [role=status]").filter({ hasText: "Deleted" }).first(),
  ).toContainText(`its room: ${room}.`);
  await expect(panel(page)).toBeHidden();
  await undo(page);
  await page.locator("[data-space]").first().waitFor();
  await clickAt(page, [11, 16.4]);
  await expect(title(page)).toHaveText(room);
});

test("a row of the list of elements opens its Parameters", async ({ page }) => {
  await openNew(page, "grid-rooms");
  await box(page, "Elements").click();
  await left(page).getByRole("button", { name: "Parameters of Box", exact: true }).click();
  await expect(title(page)).toHaveText("Box");
  await expect(panel(page).getByLabel("Width", { exact: true })).toHaveValue(/^10/);
});

/** Every control of the panel that is not a value, a heading or a tool at the head. */
const others = (page: Page) =>
  panel(page).evaluate((p) =>
    [...p.querySelectorAll<HTMLElement>("button, input, select, textarea")]
      .filter((e) => e.getClientRects().length > 0)
      .filter((e) => e.closest("[data-cell], .fold-head, .parameters-tools") === null)
      .map((e) =>
        (e.getAttribute("aria-label") ?? e.closest("label")?.textContent ?? e.textContent)
          .replace(/\s+/g, " ")
          .trim(),
      ),
  );

test("V22: every other control of Parameters is one that the tests here use", async ({ page }) => {
  await openNew(page, "grid-rooms");
  await clickAt(page, [18, 23]);
  await expect(title(page)).toHaveText("Box");
  await openAll(page);
  // The question asked of the element stands in `element-questions.spec.ts`.
  const known =
    /^(Close Parameters|Parameters of (Box|Plot)|Kind|Occupancy \(NBC group\)|Name|Width|Depth|Rotation|Floors|Floor-to-floor height|Height|Footprint|Built-up area|Box, Ground|Grid)$/;
  expect((await others(page)).filter((n) => !known.test(n))).toEqual([]);
});

const SIZES = [
  { width: 1440, height: 900, touch: false },
  { width: 1280, height: 800, touch: false },
  { width: 1024, height: 768, touch: false },
  { width: 820, height: 1180, touch: true },
  { width: 390, height: 844, touch: true },
];
for (const { width, height, touch } of SIZES) {
  test.describe(`at ${String(width)} by ${String(height)}`, () => {
    test.use({ hasTouch: touch, isMobile: touch, viewport: { width, height } });
    test("Parameters is whole, light and dark", async ({ page }) => {
      test.setTimeout(90_000);
      await openNew(page, "grid-rooms", { width, height });
      await clickAt(page, [18, 23]);
      await expect(title(page)).toHaveText("Box");
      for (const theme of ["Light", "Dark"] as const) {
        await newTheme(page, theme);
        if (theme === "Light")
          await page.screenshot({ path: `${SCREENS}/parameters-${String(width)}-first.png` });
        await openAll(page);
        await page.screenshot({
          path: `${SCREENS}/parameters-${String(width)}-${theme.toLowerCase()}.png`,
        });
        const faults = await page.evaluate((finger) => {
          const said: string[] = [];
          const p = document.querySelector('[data-panel="parameters"]');
          const body = p?.querySelector(".shelf-body");
          if (!p || !body) return ["no panel"];
          const b = p.getBoundingClientRect();
          const root = document.documentElement;
          if (root.scrollWidth > innerWidth || root.scrollHeight > innerHeight)
            said.push("page scrolls");
          if (b.left < 0 || b.right > innerWidth + 1) said.push("outside");
          if (body.scrollWidth > body.clientWidth + 1) said.push("wider than the panel");
          for (const e of p.querySelectorAll("button, input, select")) {
            const r = e.getBoundingClientRect();
            if (r.width === 0) continue;
            const name = `${e.tagName} ${e.getAttribute("aria-label") ?? e.textContent}`;
            if (r.right > b.right + 1 || r.left < b.left - 1) said.push(`cut: ${name}`);
            const t = (e.closest("label") ?? e).getBoundingClientRect();
            if (finger && (t.height < 43.5 || t.width < 43.5)) said.push(`small: ${name}`);
          }
          return said;
        }, touch);
        expect.soft(faults, theme).toEqual([]);
        const look = await new AxeBuilder({ page })
          .include('[data-panel="parameters"]')
          .withRules(["color-contrast", "button-name", "label", "aria-allowed-attr"])
          .analyze();
        expect
          .soft(look.violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(" ")}`)))
          .toEqual([]);
      }
    });
  });
}

test("short of room one edge shows at a time: the one asked for last", async ({ page }) => {
  await openNew(page, "grid-rooms", { width: 1024, height: 768 });
  await box(page, "Layers").click();
  await clickAt(page, [18, 23]);
  await expect(panel(page)).toBeVisible();
  await expect(left(page)).toBeHidden();
  await box(page, "Layers").click();
  await expect(left(page)).toBeVisible();
  await expect(panel(page)).toBeHidden();
  await box(page, "Layers").click();
  await expect(panel(page)).toBeVisible();
});

/*
 * B0.27 step 3: the sizes of the chosen element, written beside it and typed there (R16, check
 * V8), in the plan and in 3D, in metres and in feet and inches.
 *
 * The prepared elements stand at (15, 20). By hand: 850 cm is 8.5 m; 26′-6 1/2″ is
 * 26 × 0.3048 + 6.5 × 0.0254 = 8.0899 m; 8.25 ft is 8.25 × 0.3048 = 2.5146 m.
 */
const LABELS = {
  width: "Width at the model",
  depth: "Depth at the model",
  floors: "Floors at the model",
  floor_height: "Floor-to-floor height at the model",
};
type Name = keyof typeof LABELS;
const field = (page: Page, name: Name) => page.getByLabel(LABELS[name], { exact: true });

async function openSized(
  page: Page,
  name: "block-three-floors" | "feet-block" = "block-three-floors",
  size?: { width: number; height: number },
): Promise<string> {
  await openNew(page, name, size);
  await clickAt(page, [15.5, 20.5]);
  await expect(field(page, "width")).toBeVisible();
  return (await page.evaluate(() => window.arcazar?.selection())) ?? "";
}

async function to3d(page: Page) {
  await page.getByRole("button", { name: /^View: / }).click();
  await page.getByRole("menuitemradio", { name: "3D", exact: true }).click();
  await expect(page.locator('[data-window="3d"] [data-view3d][data-ready]')).toBeVisible();
  await expect(field(page, "width")).toBeVisible();
}

/** The core's own value, in metres. */
async function held(page: Page, id: string, name: Name): Promise<number> {
  const { parameters } = await ask<ObjectAnswer>(page, "object", { id });
  const p = parameters as Record<string, number> & {
    footprint: { box: Record<string, number> };
  };
  return (name === "width" || name === "depth" ? p.footprint.box[name] : p[name]) ?? NaN;
}

/** Types a size: the core holds `metres` by one command, and one undo takes it back. */
async function types(page: Page, id: string, name: Name, text: string, metres: number) {
  const [was, before] = [await field(page, name).inputValue(), await commandCount(page)];
  const old = await held(page, id, name);
  await field(page, name).fill(text);
  await field(page, name).press("Enter");
  await expect.poll(() => held(page, id, name), text).toBeCloseTo(metres, 6);
  expect(await commandCount(page)).toBe(before + 1);
  await expect(field(page, name)).not.toHaveValue(was);
  await undo(page);
  await expect.poll(() => held(page, id, name)).toBe(old);
  await expect(field(page, name)).toHaveValue(was);
}

/** Types what cannot be read: said beneath the size with an example, and nothing changes. */
async function refuses(page: Page, name: Name, text: string, example: string) {
  const [was, before] = [await field(page, name).inputValue(), await commandCount(page)];
  await field(page, name).fill(text);
  await field(page, name).press("Enter");
  await expect(page.locator(`[data-model-size="${name}"]`).getByRole("alert")).toContainText(
    example,
  );
  await expect(field(page, name)).toHaveValue(was);
  expect(await commandCount(page)).toBe(before);
}

for (const where of ["the plan", "3D"] as const)
  for (const system of ["metres", "feet and inches"] as const)
    test(`V8: sizes typed at the model in ${where}, in ${system}`, async ({ page }) => {
      const id = await openSized(page, system === "metres" ? "block-three-floors" : "feet-block");
      await expect(field(page, "width")).toHaveValue(system === "metres" ? /m$/ : /″$/);
      if (where === "3D") await to3d(page);
      await types(page, id, "width", "8.25", system === "metres" ? 8.25 : 2.5146);
      await types(page, id, "depth", "850 cm", 8.5);
      await types(page, id, "width", "26'-6 1/2\"", 8.0899);
      await refuses(page, "depth", "abc", "Try 12.5 m or 12′-6″");
      await types(page, id, "floor_height", "330 cm", 3.3);
      // A size taken clears what was refused.
      await expect(page.locator(".model-sizes").getByRole("alert")).toHaveCount(0);
      await types(page, id, "floors", "5", 5);
      await refuses(page, "floors", "abc", "such as 3");
    });

test("R16: a key pressed in a size is not for the drawing, and Escape takes the typing back", async ({
  page,
}) => {
  const id = await openSized(page);
  const before = await commandCount(page);
  await field(page, "width").fill("7");
  await field(page, "width").press("Delete");
  await field(page, "width").press("Escape");
  await expect(field(page, "width")).toHaveValue(/^10/);
  expect(await commandCount(page)).toBe(before);
  expect(await page.evaluate(() => window.arcazar?.selection())).toBe(id);
  // The panel and the model send through one queue: neither takes the other's size back.
  await field(page, "width").fill("12");
  await field(page, "width").press("Enter");
  await panel(page).getByLabel("Depth", { exact: true }).fill("9");
  await panel(page).getByLabel("Depth", { exact: true }).press("Enter");
  await expect.poll(() => held(page, id, "depth")).toBeCloseTo(9, 6);
  expect(await held(page, id, "width")).toBeCloseTo(12, 6);
});

for (const { width, height, touch } of SIZES)
  test.describe(`at ${String(width)} px`, () => {
    test.use({ hasTouch: touch });
    test(`R16: the sizes stand clear of each other and of the panels, ${String(width)} px`, async ({
      page,
    }) => {
      await openSized(page, "block-three-floors", { width, height });
      for (const view of ["plan", "3d"] as const) {
        if (view === "3d") await to3d(page);
        for (const theme of ["Light", "Dark"] as const) {
          await newTheme(page, theme);
          await expect
            .poll(() =>
              page.locator(".model-sizes").evaluate((layer) => {
                const box = (e: Element) => e.getBoundingClientRect();
                const mine = [...layer.children].map(box);
                const panels = [...document.querySelectorAll("[data-panel]")].map(box);
                // The middle of each handle, by which it is dragged.
                const handles = [...document.querySelectorAll(".plan-handle")].map((h) => {
                  const r = box(h);
                  const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
                  return new DOMRect(x - 6, y - 6, 12, 12);
                });
                const names = [...document.querySelectorAll(".sheet-label, .plan-north")].map(box);
                const all = [...mine, ...panels, ...handles, ...names].filter((r) => r.width > 0);
                const view = box(layer);
                let over = 0;
                mine.forEach((a, i) => {
                  if (
                    a.left < view.left ||
                    a.top < view.top ||
                    a.right > view.right ||
                    a.bottom > view.bottom
                  )
                    over += 1;
                  all.forEach((b, j) => {
                    if (j <= i) return;
                    if (
                      a.left < b.right &&
                      a.right > b.left &&
                      a.top < b.bottom &&
                      a.bottom > b.top
                    )
                      over += 1;
                  });
                });
                return [mine.length, over];
              }),
            )
            .toEqual([3, 0]);
          await page.screenshot({
            path: `${SCREENS}/sizes-${view}-${theme.toLowerCase()}-${String(width)}.png`,
          });
        }
      }
      if (width === 1440) {
        const { violations } = await new AxeBuilder({ page }).include(".model-sizes").analyze();
        expect(violations).toEqual([]);
      }
    });
  });

test("R16: floors are a whole number and nothing else, at the model and in Parameters", async ({
  page,
}) => {
  const id = await openSized(page);
  for (const text of ["850 cm", "26'-6 1/2\"", "3abc", "8.25"])
    await refuses(page, "floors", text, "is not a whole number. Type one, such as 3.");
  await refuses(page, "depth", "abc", "Try 12.5 m or 12′-6″");
  // Each refusal stands under its own size.
  await expect(page.locator(".model-sizes").getByRole("alert")).toHaveCount(2);
  const floors = panel(page).getByLabel("Floors", { exact: true });
  const [was, before] = [await held(page, id, "floors"), await commandCount(page)];
  await floors.fill("850 cm");
  await floors.press("Enter");
  await expect(page.getByText(/"850 cm" is not a whole number/).last()).toBeVisible();
  expect(await held(page, id, "floors")).toBe(was);
  expect(await commandCount(page)).toBe(before);
});

test("R16: a new box has its floors to type, in the plan and in 3D", async ({ page }) => {
  await openNew(page, "plot");
  await useTool(page, "Box");
  await clickAt(page, [15, 20]);
  const id = await selected(page);
  await useTool(page, "Select");
  const floors = async () => {
    const { parameters } = await ask<ObjectAnswer>(page, "object", { id });
    const { shape } = parameters as { shape: Record<string, { floors?: number | null }> };
    return Object.values(shape)[0]?.floors ?? null;
  };
  for (const where of ["plan", "3D"]) {
    if (where === "3D") await to3d(page);
    await expect(field(page, "floors")).toHaveValue("–");
    await page.screenshot({ path: `${SCREENS}/sizes-new-box-${where}.png` });
    await field(page, "floors").fill("3");
    await field(page, "floors").press("Enter");
    await expect.poll(floors).toBe(3);
    await expect(field(page, "floors")).toHaveValue("3");
    await undo(page);
    await expect.poll(floors).toBeNull();
  }
});

test("R16: what was refused is said also when the click chooses another element", async ({
  page,
}) => {
  const id = await openSized(page);
  const was = await held(page, id, "floors");
  // A box beside it, from x = 1.5 to 11.5, and then the first one chosen again.
  await useTool(page, "Box");
  await clickAt(page, [6.5, 20]);
  const other = await selected(page, id);
  await useTool(page, "Select");
  await clickAt(page, [15.5, 20.5]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(id);
  await field(page, "floors").fill("3abc");
  await clickAt(page, [7, 17]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(other);
  await expect(page.getByText(/"3abc" is not a whole number/)).toBeVisible();
  // Not at the other element, whose floors nobody typed.
  await expect(page.locator(".model-sizes").getByRole("alert")).toHaveCount(0);
  expect(await held(page, id, "floors")).toBe(was);
});
