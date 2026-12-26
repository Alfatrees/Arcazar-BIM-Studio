/**
 * B0.18 script A (section 8), walked on screen (R33). This file starts with check V14 (R18,
 * fault 14): creating a project on the projects page opens it. Only the screen is used: a person
 * signs in on the sign-in screen and creates the project on the projects page; the page's link is
 * used only for its named reads. Outside services (the map style and the address search) are
 * answered by `keepInside` (`site.ts`), as R32 (f) allows.
 *
 * Hand calculation of the expected values:
 * - A2: the address search's answer for "Gomti" puts Gomti Nagar at 26.8508° N, 80.9993° E.
 * - A3: the plot is traced as a rectangle 120 by 90 screen pixels about the map's centre, at zoom
 *   19, the zoom the Trace tool opens at. One pixel of Web Mercator at latitude φ and zoom z covers
 *   2π × 6,378,137 × cos φ / (512 × 2^z) m on the ground: at 26.8508° and zoom 19,
 *   40,075,016.7 × 0.89218 / 268,435,456 = 0.13320 m. So the plot is about 15.98 by 11.99 m,
 *   191.6 m²; the area shown is compared within 2% (as B0.5's V7).
 * - A4: the DXF fixture of V8 (`tests/dxf/known-dimension.dxf`), a rectangle 0.03 by 0.04 m drawn
 *   1 : 1000 too small; Edge 1 is known to be 30 m, so the factor is 30 / 0.03 = 1000, the edges
 *   are 30, 40, 30 and 40 m and the area 0.0012 × 1000² = 1,200 m². Move plot 12 m east and 5 m
 *   south puts each corner at its old place plus (12, −5), and the area stays 1,200 m².
 */
import { expect, test, type Page } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { showFigures } from "../canvas.js";
import { inStep, linkReady, newPerson, signInByScreen } from "../session.js";
import { GOMTI, keepInside, preview, storedPin, storedPlot, useSiteTool } from "../site.js";
import { SCREENS, showPlanned } from "../workspace.js";

test("V14: creating a project on the projects page opens its workspace, with no other click", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInByScreen(page, newPerson("a1"));
  await page.getByLabel("New project name").fill("A1 house");
  await page.getByRole("button", { name: "Create project" }).click();
  // No other click: the workspace of the project just made, its name in the top bar.
  await expect(page).toHaveURL(/\/projects\/[0-9a-f]{32}$/);
  await expect(page.locator("[data-shell-ready]")).toBeVisible();
  await expect(page.getByRole("button", { name: "Switch project" })).toContainText("A1 house");
  await page.screenshot({ path: `${SCREENS}/T16-V14-opened.png` });
});

const DXF = fileURLToPath(new URL("../../../../tests/dxf/known-dimension.dxf", import.meta.url));
const DEG = Math.PI / 180;
/** Ground metres of one screen pixel, Web Mercator, 512-pixel tiles (see the top of the file). */
const groundOfPixel = (latitude: number, zoom: number) =>
  (2 * Math.PI * 6378137 * Math.cos(latitude * DEG)) / (512 * 2 ** zoom);
/** A number as a person reads it on screen: "1,200.00 m²" is 1200. */
const numberIn = (text: string | null) => Number((text ?? "").replace(/[^\d.-]/g, ""));
const NAME = "Gomti Nagar house";

/** The stored pin, plot and address are those left at the end of step A4. */
async function expectAsLeft(
  page: Page,
  plot: Awaited<ReturnType<typeof storedPlot>>,
): Promise<void> {
  await page.locator("[data-map][data-ready]").waitFor();
  expect(await storedPin(page)).toEqual(GOMTI);
  await expect.poll(async () => (await storedPlot(page)).outline).toEqual(plot.outline);
  expect(Math.abs((await storedPlot(page)).area - 1200)).toBeLessThan(0.01);
  await useSiteTool(page, "Search an address");
  await expect(page.locator('[data-panel="site"] [data-site-address]')).toContainText(
    "Gomti Nagar",
  );
}

test("script A: the workspace and the map, walked on screen", async ({ page }) => {
  test.setTimeout(240_000);
  const outside = await keepInside(page);
  const crashes: string[] = [];
  page.on("pageerror", (e) => crashes.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  const panel = page.locator('[data-panel="site"]');
  const map = page.locator("[data-map]");

  await test.step("A1: sign in, create a project on the projects page; it opens by itself", async () => {
    await signInByScreen(page, newPerson("ta"));
    await page.getByLabel("New project name").fill(NAME);
    await page.getByRole("button", { name: "Create project" }).click();
    await expect(page).toHaveURL(/\/projects\/[0-9a-f]{32}$/);
    await expect(page.locator("[data-shell-ready]")).toBeVisible();
    await expect(page.getByRole("button", { name: "Switch project" })).toContainText(NAME);
    await linkReady(page);
    await inStep(page);
    await page.locator("[data-map][data-ready]").waitFor();
  });

  await test.step("A2: Site > Search an address; the map goes there and the pin is set", async () => {
    await useSiteTool(page, "Search an address");
    await panel.getByRole("searchbox", { name: "Search an address" }).fill("Gomti");
    const results = panel.getByRole("listbox", { name: "Places found" });
    await results
      .getByRole("option", { name: /Gomti Nagar/ })
      .first()
      .click();
    expect(await storedPin(page)).toEqual(GOMTI);
    await expect(page.locator("[data-pin]")).toHaveAttribute(
      "data-latitude",
      String(GOMTI.latitude),
    );
    // The map's centre is the place chosen, within 1e-4° (about 11 m).
    await expect
      .poll(async () => {
        const [lng, lat] = ((await map.getAttribute("data-centre")) ?? "").split(",").map(Number);
        return Math.max(
          Math.abs((lat ?? NaN) - GOMTI.latitude),
          Math.abs((lng ?? NaN) - GOMTI.longitude),
        );
      })
      .toBeLessThan(1e-4);
    await page.screenshot({ path: `${SCREENS}/tryout-a2-search.png` });
  });

  await test.step("A3: Site > Trace on the map, corners clicked, closed on the first; Apply; the area shown", async () => {
    await useSiteTool(page, "Trace on the map");
    await expect(map).toHaveAttribute("data-zoom", "19");
    const box = await map.boundingBox();
    if (box === null) throw new Error("the map is not on screen");
    const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const corners = [
      [0, 0],
      [120, 0],
      [120, -90],
      [0, -90],
      [0, 0],
    ] as const;
    for (const [dx, dy] of corners) await page.mouse.click(c.x + dx, c.y + dy);
    await expect.poll(async () => (await preview(page)).outline.length).toBe(4);
    await panel.getByRole("button", { name: "Apply" }).click();
    expect((await storedPlot(page)).entry).toMatchObject({ method: "trace" });
    // The area shown in Figures, against 120 × 90 pixels of 0.1332 m: about 191.6 m², within 2%.
    const pixel = groundOfPixel(GOMTI.latitude, 19);
    const expected = 120 * pixel * (90 * pixel);
    await showFigures(page);
    await expect
      .poll(async () => {
        const shown = numberIn(await page.locator('[data-figure="plot_area"]').textContent());
        return Math.abs(shown - expected) / expected;
      })
      .toBeLessThan(0.02);
    await page.getByRole("button", { name: "Figures panel" }).click();
    await page.screenshot({ path: `${SCREENS}/tryout-a3-trace.png` });
  });

  let moved: Awaited<ReturnType<typeof storedPlot>> | undefined;
  await test.step("A4: Site > Import a DXF plot, units, the known edge; Apply; Move plot", async () => {
    await useSiteTool(page, "Import a DXF plot");
    await panel.getByLabel("DXF file").setInputFiles(DXF);
    await expect(panel.getByRole("radiogroup", { name: "Outlines in the drawing" })).toContainText(
      "PLOT",
    );
    // The drawing says metres; the person reads it and keeps it.
    const units = panel.getByLabel("Units of the drawing");
    await expect(units).toHaveValue("m");
    await units.selectOption("m");
    // The edge list: Edge 1 is 0.03 m as drawn. It is known to be 30 m.
    await panel.getByLabel("Known edge").selectOption({ label: "Edge 1, 0.03 m" });
    await panel.getByLabel("Known length").fill("30");
    await panel.getByLabel("Known length").press("Enter");
    await expect.poll(async () => Math.abs((await preview(page)).area - 1200)).toBeLessThan(0.01);
    const edges = (await preview(page)).edges;
    for (const [i, length] of [30, 40, 30, 40].entries())
      expect(Math.abs((edges[i] ?? NaN) - length)).toBeLessThan(0.001);
    // A plot is already set (A3): Apply asks first; Replace stores the DXF plot.
    await panel.getByRole("button", { name: "Apply" }).click();
    const question = panel.getByRole("alertdialog", { name: "Replace the plot?" });
    await question.getByRole("button", { name: "Replace" }).click();
    await expect.poll(async () => (await storedPlot(page)).entry.method).toBe("dxf");
    const replaced = await storedPlot(page);
    expect(Math.abs(replaced.area - 1200)).toBeLessThan(0.01);

    // Move plot 12 m east and 5 m south.
    await useSiteTool(page, "Move plot");
    await panel.getByLabel("Distance east").fill("12");
    await panel.getByLabel("Distance north").fill("-5");
    await panel.getByRole("button", { name: "Apply" }).click();
    const first = replaced.outline[0] ?? [];
    await expect
      .poll(async () =>
        Math.abs(((await storedPlot(page)).outline[0]?.[0] ?? NaN) - ((first[0] ?? NaN) + 12)),
      )
      .toBeLessThan(0.001);
    moved = await storedPlot(page);
    for (const [i, corner] of moved.outline.entries()) {
      const old = replaced.outline[i] ?? [];
      expect(Math.abs((corner[0] ?? NaN) - ((old[0] ?? NaN) + 12))).toBeLessThan(0.001);
      expect(Math.abs((corner[1] ?? NaN) - ((old[1] ?? NaN) - 5))).toBeLessThan(0.001);
    }
    expect(Math.abs(moved.area - 1200)).toBeLessThan(0.01);
    await inStep(page);
    await page.screenshot({ path: `${SCREENS}/tryout-a4-dxf.png` });
  });

  await test.step("A5: One window, then Two windows side by side; a move in one window; four windows grey", async () => {
    // Read as the try-out of 13 December recorded it: each window keeps its own view, so a zoom
    // in the plan moves the plan's view and leaves the 3D view's camera where it was.
    await page.keyboard.press("Escape");
    const bar = page.locator('[data-bar="status"]');
    await bar.getByRole("button", { name: "One window" }).click();
    await expect(bar.getByRole("button", { name: "One window" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator("[data-window]")).toHaveCount(1);
    await bar.getByRole("button", { name: "Two windows side by side" }).click();
    await expect(page.locator('[data-window="plan"]')).toBeVisible();
    await expect(page.locator('[data-window="3d"] [data-view3d][data-ready]')).toBeVisible();

    const plan = () => page.evaluate(() => window.arcazar?.plan?.camera());
    const three = () => page.evaluate(() => window.arcazar?.view3d?.camera());
    const planBefore = await plan();
    // The 3D window may still be settling after it opened: wait until two reads 200 ms apart
    // agree, then keep that camera.
    let threeBefore = await three();
    await expect
      .poll(async () => {
        const was = JSON.stringify(threeBefore);
        await page.waitForTimeout(200);
        threeBefore = await three();
        return JSON.stringify(threeBefore) === was;
      })
      .toBe(true);
    const box = await page.locator('[data-window="plan"]').boundingBox();
    if (box === null) throw new Error("the plan window is not on screen");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -600);
    await expect.poll(async () => (await plan())?.ppm).toBeGreaterThan(planBefore?.ppm ?? 0);
    expect(await three()).toEqual(threeBefore);

    await showPlanned(page);
    const four = bar.getByRole("button", { name: "Four windows" });
    await expect(four).toHaveAttribute("aria-disabled", "true");
    await four.hover();
    await expect(page.getByRole("tooltip")).toHaveText("Four windows: arrives in B0.28");
    await page.screenshot({ path: `${SCREENS}/tryout-a5-windows.png` });
  });

  await test.step("A6: reload, then Switch project > All projects and open it again; all as left", async () => {
    const left = moved;
    if (left === undefined) throw new Error("step A4 left no plot");
    await inStep(page);
    await page.reload();
    await expectAsLeft(page, left);

    await page.getByRole("button", { name: "Switch project" }).click();
    await page.getByRole("menuitem", { name: /All projects/ }).click();
    await expect(page.getByRole("heading", { name: "Your projects" })).toBeVisible();
    await page.getByRole("link", { name: new RegExp(NAME) }).click();
    await expect(page.locator("[data-shell-ready]")).toBeVisible();
    await expectAsLeft(page, left);
    await page.screenshot({ path: `${SCREENS}/tryout-a6-reopened.png` });
  });

  await test.step("A7: nothing confused or blocked the walk: no panel stopped, no page error", async () => {
    // Read on screen: no panel shows "This panel stopped working", the page threw nothing, and
    // nothing left for the internet but the two answered services.
    await expect(page.locator("[data-fault]")).toHaveCount(0);
    expect(crashes).toEqual([]);
    // Only the map tiles' exact host may be left out; an entry that is not a URL is kept.
    const tiles = (u: string) => URL.canParse(u) && new URL(u).hostname === "tiles.openfreemap.org";
    expect(outside.refused.filter((u) => !tiles(u))).toEqual([]);
  });
});
