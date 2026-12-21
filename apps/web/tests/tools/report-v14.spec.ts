/**
 * V14 of B0.8, run by Claude for the owner (D-161): a person signs in, makes a project, types a
 * plot of 30 x 40 m, sets its pin, attaches the Uttar Pradesh sheet for a plotted house, draws
 * two elements, a grid and four rooms, then makes the report and downloads both files. Screen
 * controls only. The pages themselves are read by eye (log of B0.8).
 *
 * By hand: the elements are 20 x 15 m of 3 floors and 8 x 5 m of 1 floor, so the footprint is
 * 300 + 40 = 340 m2, the built-up area 900 + 40 = 940 m2 and the floor area ratio 940 / 1200.
 * The grid's lines stand on the first element's corner (5, 10) with bays of 4 and 5 m, and a
 * room's edges go to the faces of 230 mm walls centred on the lines: the living room over two
 * bays is (8 - 0.23) x (5 - 0.23) = 37.0629 m2, every other room (4 - 0.23) x (5 - 0.23) =
 * 17.9829 m2.
 */
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { ask, blockOnScreen, clickAt, typeF2, drawn, selected } from "../canvas.js";
import { inStep, linkReady, newPerson, signInByScreen } from "../session.js";
import { keepInside, typePin } from "../site.js";
const UP = fileURLToPath(
  new URL(
    "../../../../packs/rule-sheets/up/da-residential-plotted-single-unit.json",
    import.meta.url,
  ),
);
const OUT = "test-results/v14/";
const rules = (p: Page) => p.locator('[data-panel="rules"]');
const reports = (p: Page) => p.locator('[data-panel="reports"]');
const options = (p: Page) => p.locator("[data-plan] .plan-options");
async function tool(page: Page, tab: string, id: string, group: string) {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: tab, exact: true }).click();
  const onBar = page.locator(`[data-bar="tools"] [data-control="${id}"]`);
  if ((await onBar.count()) === 0) {
    await page.getByRole("button", { name: `All ${group} tools` }).click();
    await page.getByRole("dialog").locator(`[data-control="${id}"]`).click();
  } else await onBar.click();
}
test("V14: a house on a plot, its report made and downloaded", async ({ page }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(10_000);
  const crashes: string[] = [];
  page.on("pageerror", (e) => crashes.push(e.message));
  await keepInside(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInByScreen(page, newPerson("v14"));
  await page.getByLabel("New project name").fill("Gomti Nagar Residence");
  await page.getByRole("button", { name: "Create project" }).click();
  await linkReady(page);
  await inStep(page);
  await page.locator("[data-plan][data-ready]").waitFor();
  await typeF2(page);
  await typePin(page, "26.8508", "80.9993");
  await page.screenshot({ path: OUT + "1-pin.png" });
  await tool(page, "Site", "site.rules.rule-sheet", "Rules");
  await rules(page).getByLabel("Add a sheet from a file").setInputFiles(UP);
  await rules(page)
    .getByRole("button", { name: /^Attach / })
    .first()
    .click();
  const auth = rules(page).getByLabel(/development authority/);
  await auth.fill("Lucknow Development Authority");
  await rules(page).getByRole("button", { name: "Attach for this authority" }).click();
  const edge = (i: number) => rules(page).locator(`[data-edge="${String(i)}"]`);
  await edge(0).getByRole("radio", { name: "Front" }).click();
  await expect(edge(0).getByRole("radio", { name: "Front" })).toBeChecked();
  const road = rules(page).getByLabel("Edge 1: road width");
  await road.fill("12");
  await road.press("Enter");
  for (const [i, r] of [
    [1, "Side"],
    [2, "Rear"],
    [3, "Side"],
  ] as const) {
    await edge(i).getByRole("radio", { name: r }).click();
    await expect(edge(i).getByRole("radio", { name: r })).toBeChecked();
  }
  await page.screenshot({ path: OUT + "2-rules.png" });
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  await drawn(page);
  const block = await blockOnScreen(page, [15, 17.5], 3, { width: "20", depth: "15" });
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  await page
    .locator('[data-bar="tools"]')
    .getByRole("button", { name: "Select", exact: true })
    .click();
  await clickAt(page, [28, 3]);
  await expect
    .poll(async () => typeof (await page.evaluate(() => window.arcazar?.selection())))
    .not.toBe("string");
  await blockOnScreen(page, [15, 31], 1, { width: "8", depth: "5" });
  await page
    .getByRole("toolbar", { name: "Plan view controls" })
    .getByRole("button", { name: "Fit", exact: true })
    .click();
  await tool(page, "Architecture", "architecture.datum.grid", "Datum");
  await options(page).getByLabel("Bays across").fill("4, 4, 4, 4, 4");
  await options(page).getByLabel("Bays along").fill("5, 5, 5");
  await clickAt(page, [5.2, 10.2]);
  await expect
    .poll(async () =>
      (await ask<{ kind: string }[]>(page, "children", { id: block })).some(
        (c) => c.kind === "grid",
      ),
    )
    .toBe(true);
  const ids: string[] = [];
  for (const [type, a, b] of [
    ["living_room", [5.05, 10.05], [12.95, 14.95]],
    ["dining", [13.05, 10.05], [16.95, 14.95]],
    ["kitchen", [17.05, 10.05], [20.95, 14.95]],
    ["bedroom", [5.05, 15.05], [8.95, 19.95]],
  ] as const) {
    await tool(page, "Architecture", "architecture.build.rooms-and-areas", "Build");
    const level = options(page).getByLabel("Level");
    // Each entry of the Level list reads differently: the second element is "Box 2".
    await expect(level.locator("option")).toHaveText([
      "Box, Ground",
      "Box, Level 1",
      "Box, Level 2",
      "Box 2, Ground",
    ]);
    await level.selectOption({ label: "Box, Ground" });
    await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
    await options(page).getByLabel("Room type").selectOption(type);
    const n = async () => (await ask<unknown[]>(page, "history", { from: 1, limit: 1000 })).length;
    const was = await n();
    await clickAt(page, [...a]);
    await clickAt(page, [...b]);
    await expect.poll(n).toBe(was + 1);
    ids.push(await selected(page, ids.at(-1) ?? block));
  }
  await page.keyboard.press("Escape");
  await inStep(page);
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + "3-model.png" });
  const totals = await ask<Record<string, number>>(page, "site_totals");
  expect(totals.footprint_area).toBeCloseTo(340, 6);
  expect(totals.built_up_area).toBeCloseTo(940, 6);
  expect(totals.far_achieved).toBeCloseTo(940 / 1200, 6);
  const areas = await Promise.all(
    ids.map(async (id) => (await ask<{ area: number }>(page, "space", { id })).area),
  );
  for (const [i, by] of [37.0629, 17.9829, 17.9829, 17.9829].entries())
    expect(Math.abs((areas[i] ?? 0) - by), `room ${String(i + 1)}`).toBeLessThan(0.01);
  await tool(page, "Analyze", "analyze.analyze.report", "Analyze");
  await reports(page).getByRole("button", { name: "Make report" }).click();
  const report = reports(page).locator("[data-report]");
  await expect(report).toHaveAttribute("data-state", "done", { timeout: 60_000 });
  await page.screenshot({ path: OUT + "4-report.png" });
  for (const [b, f] of [
    ["Download the PDF", "v14.pdf"],
    ["Download the spreadsheet", "v14.xlsx"],
  ] as const) {
    const [d] = await Promise.all([
      page.waitForEvent("download"),
      report.getByRole("button", { name: b }).click(),
    ]);
    await d.saveAs(OUT + f);
  }
  await expect(page.locator("[data-fault]")).toHaveCount(0);
  expect(crashes).toEqual([]);
});
