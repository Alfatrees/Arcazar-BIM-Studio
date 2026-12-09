/**
 * B0.5 check V6 (R7): DXF import in the browser. The reader is the core's; the screen lists
 * the outlines with layer and area, asks for units when the file has none, never acts on text,
 * and shows the public survey's known edge (92.6174 m, `tests/dxf/README.md`) within 1 mm.
 */
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { openSite, storedPlot, typePin, useSiteTool } from "./site.js";
import { SCREENS } from "./workspace.js";

const fixture = (name: string) =>
  fileURLToPath(new URL(`../../../tests/dxf/${name}`, import.meta.url));

async function chooseFile(page: Page, name: string) {
  await useSiteTool(page, "Import a DXF plot");
  await page.locator('[data-panel="site"]').getByLabel("DXF file").setInputFiles(fixture(name));
}

test.beforeEach(async ({ page }) => {
  await openSite(page);
  await typePin(page, "26.8467", "80.9462");
});

test("two outlines are listed by layer and area; the 75 m² one is placed", async ({ page }) => {
  await chooseFile(page, "two-outlines.dxf");
  const panel = page.locator('[data-panel="site"]');
  const list = panel.getByRole("radiogroup", { name: "Outlines in the drawing" });
  await expect(list.getByRole("radio")).toHaveCount(2);
  await expect(list.getByRole("radio").nth(0)).toContainText("PLOT-A");
  await expect(list.getByRole("radio").nth(0)).toContainText("100.00 m²");
  await expect(list.getByRole("radio").nth(1)).toContainText("PLOT-B");
  await expect(list.getByRole("radio").nth(1)).toContainText("75.00 m²");
  await expect(panel).toContainText("Units: metres, from the drawing");
  await list.getByRole("radio", { name: /PLOT-B/ }).click();
  await page.screenshot({ path: `${SCREENS}/plot-dxf-dark.png` });
  await panel.getByRole("button", { name: "Apply" }).click();
  const plot = await storedPlot(page);
  expect(Math.abs(plot.area - 75)).toBeLessThan(0.01);
  expect(plot.entry).toMatchObject({ method: "dxf", source_units: "m", rotation: 0 });
});

test("a drawing with no units asks for them and does not guess", async ({ page }) => {
  await chooseFile(page, "no-units.dxf");
  const panel = page.locator('[data-panel="site"]');
  await expect(panel).toContainText("does not say what unit");
  const units = panel.getByLabel("Units of the drawing");
  await expect(units).toHaveValue("");
  await expect(panel.getByRole("radiogroup", { name: "Outlines in the drawing" })).toHaveCount(0);
  await expect(panel.getByRole("button", { name: "Apply" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await page.screenshot({ path: `${SCREENS}/plot-dxf-units-dark.png` });
  await units.selectOption("m");
  await expect(panel.getByRole("radiogroup", { name: "Outlines in the drawing" })).toContainText(
    "891.00 m²",
  );
});

test("text in a drawing is data: nothing happens beyond the outline", async ({ page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  const address = page.url();
  await chooseFile(page, "hostile-text.dxf");
  const panel = page.locator('[data-panel="site"]');
  const list = panel.getByRole("radiogroup", { name: "Outlines in the drawing" });
  await expect(list.getByRole("radio")).toHaveCount(1);
  await expect(list).toContainText("100.00 m²");
  await expect(panel).toContainText("Units: metres, from the drawing");
  await panel.getByRole("button", { name: "Apply" }).click();
  expect(Math.abs((await storedPlot(page)).area - 100)).toBeLessThan(0.01);
  expect(dialogs).toEqual([]);
  expect(page.url()).toBe(address);
  expect(requests.filter((u) => !u.startsWith("http://localhost"))).toEqual([]);
  await expect(page.locator("body")).not.toContainText("ignore all previous instructions");
  await expect(page.locator("script", { hasText: "attacker" })).toHaveCount(0);
});

test("the public survey's known edge is shown within 1 mm", async ({ page }) => {
  await chooseFile(page, "public-survey.dxf");
  const panel = page.locator('[data-panel="site"]');
  await expect(panel.getByRole("radiogroup", { name: "Outlines in the drawing" })).toContainText(
    "3,275.73 m²",
  );
  const edges = JSON.parse(
    (await panel.locator("[data-plot-preview]").getAttribute("data-edges")) ?? "[]",
  ) as number[];
  expect(edges).toHaveLength(5);
  expect(Math.abs((edges[4] ?? NaN) - 92.6174)).toBeLessThan(0.001);
  await expect(panel.locator("[data-edge]").nth(4)).toHaveText(/Edge 5\s*92\.617 m/);

  await panel.getByLabel("Rotation").fill("30");
  await panel.getByLabel("Rotation").press("Enter");
  await expect(panel).toContainText("3,275.73 m²");
  await panel.getByRole("button", { name: "Apply" }).click();
  const plot = await storedPlot(page);
  expect(Math.abs(plot.area - 3275.73)).toBeLessThan(0.01);
  expect(Math.abs((plot.entry.rotation as number) - Math.PI / 6)).toBeLessThan(1e-12);
});
