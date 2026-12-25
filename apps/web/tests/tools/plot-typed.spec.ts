/**
 * B0.5 checks V4 and V5 (R4 to R6): the plot typed as sides and angles and as bearings and
 * distances. Table 8.1 must give 891 m² within 0.01 m² with a misclosure under 1 mm, by both
 * methods. Table 8.2 must report a misclosure of 0.100 m; a straight edge gives 1200 m²; the
 * compass rule matches `tests/core/misclosure.json` within 1 mm. Every number on screen is the
 * core's; the test reads the raw values the screen was given.
 */
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { openSite, preview, storedPlot, typePin, useSiteTool } from "../site.js";
import { SCREENS } from "../workspace.js";

const TABLE_8_1 = {
  sides: ["30.0000", "18.9737", "25.2389", "17.0000", "24.0000"],
  angles: ["108.4349", "105.2551", "118.2374", "118.0725", "90.0000"],
  bearings: ["90.0000", "18.4349", "303.6901", "241.9275", "180.0000"],
};

/** Types the rows with the keyboard alone: each value, then Tab to the next box. */
async function typeRows(page: Page, first: string, lengths: string[], angles: string[]) {
  const panel = page.locator('[data-panel="site"]');
  const add = panel.getByRole("button", { name: "Add a side" });
  while ((await panel.locator("[data-side-row]").count()) < lengths.length) await add.click();
  await panel.getByLabel("Side 1 length").focus();
  for (let i = 0; i < lengths.length; i++) {
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type(lengths[i] ?? "");
    await page.keyboard.press("Tab");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type(angles[i] ?? "");
    if (i < lengths.length - 1) await page.keyboard.press("Tab");
  }
  await expect(panel.getByLabel(first)).toBeFocused();
}

const maxDistance = (a: number[][], b: number[][]) =>
  Math.max(
    ...a.map((p, i) =>
      Math.hypot((p[0] ?? NaN) - (b[i]?.[0] ?? NaN), (p[1] ?? NaN) - (b[i]?.[1] ?? NaN)),
    ),
  );

test.describe("V4: table 8.1", () => {
  test("by sides and angles: 891 m², misclosure under 1 mm, stored", async ({ page }) => {
    await openSite(page);
    await typePin(page, "26.8467", "80.9462");
    await useSiteTool(page, "Sides and angles");
    const panel = page.locator('[data-panel="site"]');
    await panel.getByLabel("Bearing of the first side").fill("90");
    await typeRows(
      page,
      `Side ${String(TABLE_8_1.sides.length)} interior angle`,
      TABLE_8_1.sides,
      TABLE_8_1.angles,
    );
    // With four of five sides typed, the outline is closed by the missing fifth side and already
    // shows 891 m², so first wait for the misclosure, which is small only once every row is in.
    await expect.poll(async () => (await preview(page)).misclosure).toBeLessThan(0.001);
    await expect.poll(async () => Math.abs((await preview(page)).area - 891)).toBeLessThan(0.01);
    await expect(panel).toContainText("891.00 m²");
    await expect(panel).toContainText("The last side ends");
    await page.screenshot({ path: `${SCREENS}/plot-sides-angles-dark.png` });

    await panel.getByRole("button", { name: "Apply" }).click();
    const plot = await storedPlot(page);
    expect(Math.abs(plot.area - 891)).toBeLessThan(0.01);
    expect(plot.entry.method).toBe("sides_angles");
    expect(plot.entry.misclosure).toBeLessThan(0.001);
  });

  test("by bearings and distances: 891 m², misclosure under 1 mm, stored", async ({ page }) => {
    await openSite(page);
    await typePin(page, "26.8467", "80.9462");
    await useSiteTool(page, "Bearings and distances");
    const panel = page.locator('[data-panel="site"]');
    await typeRows(
      page,
      `Side ${String(TABLE_8_1.sides.length)} bearing`,
      TABLE_8_1.sides,
      TABLE_8_1.bearings,
    );
    // With four of five sides typed, the outline is closed by the missing fifth side and already
    // shows 891 m², so first wait for the misclosure, which is small only once every row is in.
    await expect.poll(async () => (await preview(page)).misclosure).toBeLessThan(0.001);
    await expect.poll(async () => Math.abs((await preview(page)).area - 891)).toBeLessThan(0.01);
    await page.screenshot({ path: `${SCREENS}/plot-bearings-dark.png` });

    await panel.getByRole("button", { name: "Apply" }).click();
    const plot = await storedPlot(page);
    expect(Math.abs(plot.area - 891)).toBeLessThan(0.01);
    expect(plot.entry.method).toBe("bearings");
  });
});

test.describe("V5: table 8.2", () => {
  test("the misclosure is 0.100 m, and each closing gives its own result", async ({ page }) => {
    const expected = JSON.parse(
      await readFile(new URL("../../../../tests/core/misclosure.json", import.meta.url), "utf8"),
    ) as { compass: number[][] };
    await openSite(page);
    await typePin(page, "26.8467", "80.9462");
    await useSiteTool(page, "Bearings and distances");
    const panel = page.locator('[data-panel="site"]');
    await typeRows(page, "Side 4 bearing", ["30", "40", "30", "39.90"], ["90", "0", "270", "180"]);

    await expect
      .poll(async () => Math.abs((await preview(page)).misclosure - 0.1))
      .toBeLessThan(1e-9);
    await expect(panel).toContainText(
      "The last side ends 0.100 m from the start point: 0.000 m east and 0.100 m north of it.",
    );
    const closing = panel.getByRole("radiogroup", { name: "How to close the plot" });

    await closing.getByRole("radio", { name: "Straight edge" }).click();
    // As typed, this plot also has 1200 m² (the open gap is along a side), so first wait for the outline
    // itself: the straight edge adds the fifth corner. Then its area.
    await expect.poll(async () => (await preview(page)).outline.length).toBe(5);
    await expect.poll(async () => Math.abs((await preview(page)).area - 1200)).toBeLessThan(0.01);

    await closing.getByRole("radio", { name: "Spread the error" }).click();
    await expect
      .poll(async () => {
        const o = (await preview(page)).outline;
        return o.length === expected.compass.length ? maxDistance(o, expected.compass) : Infinity;
      })
      .toBeLessThan(0.001);
    await page.screenshot({ path: `${SCREENS}/plot-misclosure-dark.png` });

    await panel.getByRole("button", { name: "Apply" }).click();
    const plot = await storedPlot(page);
    expect(plot.entry).toMatchObject({ method: "bearings", closing: "compass" });
    expect(Math.abs((plot.entry.misclosure as number) - 0.1)).toBeLessThan(1e-9);
    expect(maxDistance(plot.outline, expected.compass)).toBeLessThan(0.001);
  });
});

/** B0.26: the preview is worked out a moment after a value is typed. A person who types the last
 * value and presses Apply at once was ahead of it: Apply did nothing, or stored the plot of the
 * value before. The value and the press are given here in one go, so no preview comes between. */
for (const [name, before] of [
  ["a value before made no plot", ""],
  ["the value before made another plot", "4"],
] as const)
  test(`Apply pressed at once takes what the boxes show: ${name} (B0.26)`, async ({ page }) => {
    await openSite(page);
    await typePin(page, "26.8467", "80.9462");
    await useSiteTool(page, "Sides and angles");
    const panel = page.locator('[data-panel="site"]');
    await panel.getByLabel("Bearing of the first side").fill("90");
    await typeRows(
      page,
      "Side 4 interior angle",
      ["30", "40", "30", before],
      ["90", "90", "90", "90"],
    );
    if (before === "") await expect(panel.locator("[data-plot-preview]")).toHaveCount(0);
    else await expect.poll(async () => (await preview(page)).misclosure).toBeCloseTo(36, 6);

    await panel.getByLabel("Side 4 length").evaluate(async (box: HTMLInputElement) => {
      // As a key press gives it to the page: the value, then the event of typing.
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(box, "40");
      box.dispatchEvent(new InputEvent("input", { bubbles: true }));
      await Promise.resolve();
      const apply = [...document.querySelectorAll<HTMLElement>('[data-panel="site"] button')].find(
        (b) => b.textContent === "Apply",
      );
      apply?.click();
    });
    const plot = await storedPlot(page);
    // 30 × 40 m, and the last side ends at the start point.
    expect(Math.abs(plot.area - 1200)).toBeLessThan(0.01);
    expect(plot.entry.misclosure).toBeLessThan(0.001);
  });
