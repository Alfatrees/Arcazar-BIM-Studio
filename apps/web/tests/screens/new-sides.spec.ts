/**
 * B0.27 step 1: the sides of the plot on the new screen (R1 to R4, R6, R8; checks V1, V2, V4).
 *
 * The prepared `plot` is 30 by 40 m from (0, 0). Its first edge is marked as the front, so the
 * others follow anticlockwise: B of 40 m at the right, C of 30 m at the back, D of 40 m.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { Entry, PlotSides } from "../../src/state/generated/core-api.js";
import { apply, ask, clickAt, commandCount, openPrepared } from "../canvas.js";
import { linkReady } from "../session.js";
import { newTheme, SCREENS, toNewScreen } from "../workspace.js";

const panel = (page: Page) => page.locator('[data-panel="left"]');
const rail = (page: Page, name: string) =>
  page.locator(".rail").getByRole("button", { name: new RegExp(`^${name}`) });
const row = (page: Page, letter: string) => panel(page).locator(`[data-side="${letter}"]`);
const role = (page: Page, letter: string, name: string) =>
  row(page, letter).getByRole("radio", { name });
const names = async (page: Page) =>
  (await ask<Entry[]>(page, "history", { from: 1, limit: 1000 }))
    .filter((e) => e.kind === "command")
    .map((e) => e.command?.name ?? "");
const undo = (page: Page) => page.getByRole("button", { name: "Undo", exact: true }).click();

async function openSite(
  page: Page,
  size = { width: 1440, height: 900 },
  prepared: "plot" | "bent-front" = "plot",
) {
  await openPrepared(page, prepared);
  await page.setViewportSize(size);
  await toNewScreen(page);
  await linkReady(page);
  if (size.width < 500) {
    await page.locator(".foot").getByRole("button", { name: "Panels" }).click();
    await page.getByRole("menuitemradio", { name: "Site", exact: true }).click();
  } else await rail(page, "Site").click();
}

const SIDE = { role: "side", road_width: null };
const FRONT = { role: "front", road_width: 12 };
const setPlot = (page: Page, outline: [number, number][], edges: unknown[]) =>
  apply(page, {
    name: "site.set_plot",
    version: 1,
    args: { outline: outline.map(([x, y]) => [x, y, 0]), edges },
  });
/** 30 m of front in two edges that turn by `degrees` at the middle. */
const bent = (degrees: number): [number, number][] => {
  const t = (degrees * Math.PI) / 180;
  return [
    [0, 0],
    [15, 0],
    [15 + 15 * Math.cos(t), 15 * Math.sin(t)],
    [30, 40],
    [0, 40],
  ];
};

test("V2: the front marked on the plan, and every other side follows from it", async ({ page }) => {
  await openSite(page);
  await expect(panel(page)).toContainText("Which side is the front?");
  await expect(role(page, "A", "Front")).not.toBeChecked();
  await page.locator("[data-plan]").getByRole("button", { name: "Side A is the front" }).click();
  await expect(role(page, "A", "Front")).toBeChecked();
  await expect(role(page, "C", "Rear")).toBeChecked();
  for (const side of ["B", "D"]) await expect(role(page, side, "Side")).toBeChecked();
  await expect(panel(page).locator(".rules-edge-length")).toHaveText([
    "30.000 m",
    "40.000 m",
    "30.000 m",
    "40.000 m",
  ]);
  for (const side of ["B", "C", "D"])
    await expect(row(page, side)).toContainText("Worked out from the front.");
  // One command: only the front is what a person said.
  expect((await names(page)).at(-1)).toBe("site.set_front");
});

test("V2: a role corrected, undone, done again and worked out again; a second road", async ({
  page,
}) => {
  await openSite(page);
  await role(page, "A", "Front").click();
  await expect(role(page, "C", "Rear")).toBeChecked();
  await role(page, "B", "Rear").click();
  await expect(role(page, "B", "Rear")).toBeChecked();
  await expect(row(page, "B")).toContainText("Set by a person.");
  await undo(page);
  await expect(role(page, "B", "Side")).toBeChecked();
  await expect(row(page, "B")).toContainText("Worked out from the front.");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(role(page, "B", "Rear")).toBeChecked();
  await row(page, "B").getByRole("button", { name: "Side B: work it out again" }).click();
  await expect(role(page, "B", "Side")).toBeChecked();
  await expect(row(page, "B")).toContainText("Worked out from the front.");
  const road = panel(page).getByLabel("Side D: road width");
  await road.fill("9");
  await road.press("Enter");
  await expect(road).toHaveValue(/^9/);
  const { sides } = await ask<PlotSides>(page, "site.sides");
  expect(sides.map((s) => s.road_width ?? null)).toEqual([null, null, null, 9]);
});

test("R1: the letters turn with the front, and a side opens its Parameters", async ({ page }) => {
  await openSite(page);
  await role(page, "B", "Front").click();
  await expect(role(page, "A", "Front")).toBeChecked();
  await expect(panel(page).locator(".rules-edge-length").first()).toHaveText("40.000 m");
  await clickAt(page, [30, 8]);
  const parameters = page.locator('[data-panel="parameters"]');
  await expect(parameters.locator("[data-parameters-name]")).toHaveText("Side A");
  await expect(parameters.locator(".parameters-big")).toContainText("40.000 m");
});

test("V2: a triangle's rear is not known until it is marked", async ({ page }) => {
  await openSite(page);
  await setPlot(
    page,
    [
      [0, 0],
      [30, 0],
      [15, 30],
    ],
    [SIDE, SIDE, SIDE],
  );
  await expect(panel(page).locator("[data-side]")).toHaveCount(3);
  await role(page, "A", "Front").click();
  await expect(panel(page)).toContainText("The rear side is not clear on this plot. Mark it.");
  await role(page, "B", "Rear").click();
  await expect(panel(page)).not.toContainText("The rear side is not clear");
});

test("R6: a bend near 5 degrees says how it was read, and is split and joined", async ({
  page,
}) => {
  await openSite(page);
  const letters = panel(page).locator("[data-side]");
  const bends = panel(page).getByRole("list", { name: "Slight bends" });
  await setPlot(page, bent(4.5), [SIDE, SIDE, SIDE, SIDE, SIDE]);
  await expect(letters).toHaveCount(4);
  await expect(bends).toContainText("One side: side A, a bend of 4.5°");
  await bends.getByRole("button", { name: "Split here" }).click();
  await expect(letters).toHaveCount(5);
  await expect(bends).toContainText("Set by a person.");
  await bends.getByRole("button", { name: "Join them" }).click();
  await expect(letters).toHaveCount(4);
  await bends.getByRole("button", { name: "By the rule" }).click();
  await expect(bends).toContainText("From 5° on a bend starts a new side.");
  await setPlot(page, bent(5.5), [SIDE, SIDE, SIDE, SIDE, SIDE]);
  await expect(letters).toHaveCount(5);
  await expect(bends).toContainText("Two sides: sides A and B, a bend of 5.5°");
});

test("V4: a stored plot whose area the rule changed is told of it once", async ({ page }) => {
  test.slow();
  await openSite(page);
  // As a project of before B0.27 has it: a role on each edge, and nothing marked.
  await setPlot(page, bent(4.5), [FRONT, SIDE, SIDE, { ...SIDE, role: "rear" }, SIDE]);
  const told = panel(page).getByRole("group", { name: "The buildable area changed" });
  await expect(told).toHaveCount(0);
  await panel(page).getByRole("button", { name: "Set: Pin" }).click();
  await panel(page).getByLabel("Latitude").fill("26.8467");
  await panel(page).getByLabel("Longitude").fill("80.9462");
  await panel(page).getByRole("button", { name: "Set the pin" }).click();
  await expect(panel(page).locator('[data-site-line="pin"]')).toContainText("26.8467");
  await rail(page, "Rules").click();
  await panel(page)
    .getByLabel("Building use")
    .selectOption({ label: "Residential plotted single unit" });
  await panel(page).getByRole("button", { name: "Apply these bye-laws" }).click();
  await expect(page.locator("[data-envelope]").first()).toBeAttached();
  await rail(page, "Site").click();
  await expect(told).toContainText(/The buildable area is [\d,.]+ m²; it was [\d,.]+ m²\./);
  await page.screenshot({ path: `${SCREENS}/sides-told.png` });
  await told.getByRole("button", { name: "Understood" }).click();
  await expect(told).toHaveCount(0);
  await page.reload();
  await linkReady(page);
  if (!(await panel(page).isVisible())) await rail(page, "Site").click();
  await expect(panel(page).locator("[data-side]")).toHaveCount(4);
  await expect(told).toHaveCount(0);
});

for (const [width, height, touch] of [
  [1440, 900, false],
  [1280, 800, false],
  [1024, 768, false],
  [820, 1180, true],
  [390, 844, true],
] as const) {
  test.describe(`at ${String(width)} px`, () => {
    test.use({ hasTouch: touch });
    test("the sides, light and dark", async ({ page }) => {
      await openSite(page, { width, height });
      await setPlot(page, bent(4.5), [SIDE, SIDE, SIDE, SIDE, SIDE]);
      await expect(panel(page).locator("[data-bend]")).toHaveCount(1);
      await page.screenshot({ path: `${SCREENS}/sides-asked-${String(width)}.png` });
      await role(page, "A", "Front").click();
      await expect(role(page, "C", "Rear")).toBeChecked();
      const shelf = await panel(page).boundingBox();
      for (const cell of await panel(page).locator("[data-side], [data-bend]").all()) {
        const box = await cell.boundingBox();
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(
          (shelf?.x ?? 0) + (shelf?.width ?? 0) + 0.5,
        );
      }
      const { violations } = await new AxeBuilder({ page })
        .include('[data-panel="left"]')
        .analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
      for (const theme of ["Light", "Dark"] as const) {
        await newTheme(page, theme);
        await page.mouse.move(width / 2, 2);
        // Each side has its letter on the drawing, however small the drawing is.
        await expect(
          page.locator('[data-sheet-label^="plot.edge."], .rules-edge-numbers > span'),
        ).toHaveCount(4);
        await page.screenshot({
          path: `${SCREENS}/sides-${String(width)}-${theme.toLowerCase()}.png`,
        });
      }
    });
  });
}

test("R4: a road at the back is a second front, which keeps the front's setback", async ({
  page,
}) => {
  await openSite(page);
  await role(page, "A", "Front").click();
  await expect(role(page, "C", "Rear")).toBeChecked();
  const road = panel(page).getByLabel("Side C: road width");
  await road.fill("9");
  await road.press("Enter");
  await expect(role(page, "C", "Front")).toBeChecked();
  await expect(row(page, "C")).toContainText("A second front.");
  // The front marked first stays the front: A is where it was, and nothing is a rear.
  await expect(role(page, "A", "Front")).toBeChecked();
  const { sides } = await ask<PlotSides>(page, "site.sides");
  expect(sides.map((s) => s.role)).toEqual(["front", "side", "front", "side"]);
  expect(sides.map((s) => s.road_width ?? null)).toEqual([null, null, 9, null]);
  expect(sides[0]?.edges).toEqual([0]);
  // Taken back by hand, or worked out again.
  await row(page, "C").getByRole("button", { name: "Side C: work it out again" }).click();
  await expect(role(page, "C", "Rear")).toBeChecked();
  // A rear that a person marked keeps its word when it gets a road.
  await role(page, "B", "Rear").click();
  await expect(row(page, "B")).toContainText("Set by a person.");
  const other = panel(page).getByLabel("Side B: road width");
  await other.fill("7");
  await other.press("Enter");
  await expect(other).toHaveValue(/^7/);
  await expect(role(page, "B", "Rear")).toBeChecked();
});

test("R8: the changed area is told on the drawing before Site is opened, until it is put away", async ({
  page,
}) => {
  test.slow();
  await openSite(page, undefined, "bent-front");
  await panel(page).getByRole("button", { name: "Set: Pin" }).click();
  await panel(page).getByLabel("Latitude").fill("26.8467");
  await panel(page).getByLabel("Longitude").fill("80.9462");
  await panel(page).getByRole("button", { name: "Set the pin" }).click();
  await expect(panel(page).locator('[data-site-line="pin"]')).toContainText("26.8467");
  await rail(page, "Rules").click();
  await panel(page)
    .getByLabel("Building use")
    .selectOption({ label: "Residential plotted single unit" });
  await panel(page).getByRole("button", { name: "Apply these bye-laws" }).click();
  await expect(page.locator("[data-envelope]").first()).toBeAttached();
  await rail(page, "Rules").click();
  await page.reload();
  await linkReady(page);
  const told = page.locator("[data-area-changed]");
  await expect(told).toContainText(/The buildable area is [\d,.]+ m²; it was [\d,.]+ m²\./);
  await page.screenshot({ path: `${SCREENS}/sides-told-on-plan.png` });
  await rail(page, "Site").click();
  await panel(page).getByRole("button", { name: "Understood" }).click();
  await expect(told).toHaveCount(0);
});

test("R4: a road field left empty sends nothing, and a road taken away takes its front with it", async ({
  page,
}) => {
  await openSite(page);
  await role(page, "A", "Front").click();
  await expect(role(page, "C", "Rear")).toBeChecked();
  const road = panel(page).getByLabel("Side C: road width");
  const count = await commandCount(page);
  // A letter typed and taken back, and a road of no width: there is no road.
  for (const text of ["", "0"]) {
    await road.fill("9");
    await road.fill(text);
    await road.press("Enter");
    await expect(road).toHaveValue("");
  }
  await expect(row(page, "C")).toContainText("Worked out from the front.");
  expect(await commandCount(page)).toBe(count);
  // A road makes a second front; without the road the side is the rear again.
  for (const none of ["", "0"]) {
    await road.fill("9");
    await road.press("Enter");
    await expect(row(page, "C")).toContainText("A second front.");
    await road.fill(none);
    await road.press("Enter");
    await expect(role(page, "C", "Rear")).toBeChecked();
    await expect(row(page, "C")).toContainText("Worked out from the front.");
  }
  // Two widths typed at once, before the first is drawn: the front marked first stays.
  await road.fill("9");
  await road.press("Enter");
  await road.fill("10");
  await road.press("Enter");
  await expect(road).toHaveValue(/^10/);
  await expect(row(page, "C")).toContainText("A second front.");
  const { sides } = await ask<PlotSides>(page, "site.sides");
  expect(sides[0]?.edges).toEqual([0]);
  expect(sides.map((s) => s.role)).toEqual(["front", "side", "front", "side"]);
});
