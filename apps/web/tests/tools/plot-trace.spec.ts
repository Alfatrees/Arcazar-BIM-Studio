/**
 * B0.5 check V7 (R8): a plot traced on the map lands where it was clicked.
 *
 * The rectangle F2 of B0.2, corners (0,0) (30,0) (30,40) (0,40) metres east and north of the pin,
 * is clicked at its screen positions. Those positions are worked out here, independently of the
 * application: metres to degrees on the WGS84 ellipsoid at the pin (meridian and prime-vertical
 * radii), then degrees to screen pixels by the Web Mercator formula MapLibre draws with
 * (512-pixel tiles). The map is at the closest whole zoom at which all of F2 shows with the pin in
 * the centre of the plan window: zoom 19, where one pixel is about 0.13 m on the ground.
 *
 * Passes when each stored vertex is within one pixel's ground distance of its corner, and the
 * area is within 2% of 1200 m².
 */
import { expect, test, type Page } from "@playwright/test";
import { openSite, preview, storedPlot, typePin, useSiteTool } from "../site.js";
import { SCREENS } from "../workspace.js";

const PIN = { latitude: 26.8467, longitude: 80.9462 };
const F2: [number, number][] = [
  [0, 0],
  [30, 0],
  [30, 40],
  [0, 40],
];

// WGS84.
const A = 6378137;
const E2 = 0.00669437999014;
const DEG = Math.PI / 180;

/** Metres east and north of the pin to degrees: exact to well under a millimetre at 50 m. */
function toPlace([x, y]: [number, number]) {
  const s = Math.sin(PIN.latitude * DEG);
  const w = 1 - E2 * s * s;
  const meridian = (A * (1 - E2)) / w ** 1.5;
  const primeVertical = A / Math.sqrt(w);
  return {
    latitude: PIN.latitude + y / meridian / DEG,
    longitude: PIN.longitude + x / (primeVertical * Math.cos(PIN.latitude * DEG)) / DEG,
  };
}

/** Web Mercator world pixels at a zoom, 512-pixel tiles. */
function world(p: { latitude: number; longitude: number }, zoom: number) {
  const size = 512 * 2 ** zoom;
  const phi = p.latitude * DEG;
  return {
    x: ((p.longitude + 180) / 360) * size,
    y: ((1 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / Math.PI) / 2) * size,
  };
}

/** Ground distance of one screen pixel at a latitude and zoom, Web Mercator on the sphere. */
const groundOfPixel = (latitude: number, zoom: number) =>
  (2 * Math.PI * A * Math.cos(latitude * DEG)) / (512 * 2 ** zoom);

async function screenOf(page: Page, corner: [number, number]) {
  const map = page.locator("[data-map]");
  const box = await map.boundingBox();
  if (box === null) throw new Error("the map is not on screen");
  const zoom = Number(await map.getAttribute("data-zoom"));
  const [lng, lat] = ((await map.getAttribute("data-centre")) ?? "").split(",").map(Number);
  const centre = world({ latitude: lat ?? NaN, longitude: lng ?? NaN }, zoom);
  const p = world(toPlace(corner), zoom);
  return {
    x: box.x + box.width / 2 + (p.x - centre.x),
    y: box.y + box.height / 2 + (p.y - centre.y),
  };
}

test("F2 traced at its corners lands within a pixel, 1200 m² within 2%", async ({ page }) => {
  await openSite(page);
  await typePin(page, String(PIN.latitude), String(PIN.longitude));
  await useSiteTool(page, "Trace on the map");
  const map = page.locator("[data-map]");
  await expect(map).toHaveAttribute("data-zoom", "19");
  const zoom = 19;
  const pixel = groundOfPixel(PIN.latitude, zoom);

  // The panel says how far one pixel reaches on the ground, as the core measures it. The core
  // measures after each move, so the figure reaches zoom 19 a moment after the map does: wait
  // for it, with the same 1% limit (D-085).
  const panel = page.locator('[data-panel="site"]');
  await expect
    .poll(async () => {
      const said = Number(
        await panel.locator("[data-ground-pixel]").getAttribute("data-ground-pixel"),
      );
      return Math.abs(said - pixel) / pixel;
    })
    .toBeLessThan(0.01);

  const points = [];
  for (const corner of F2) points.push(await screenOf(page, corner));
  // Every corner is inside the plan window and clear of the panels.
  const plan = await page.locator('[data-window="plan"]').boundingBox();
  for (const p of points) {
    expect(p.x).toBeGreaterThan((plan?.x ?? 0) + 280);
    expect(p.y).toBeGreaterThan(plan?.y ?? 0);
    expect(p.x).toBeLessThan((plan?.x ?? 0) + (plan?.width ?? 0));
  }
  for (const p of points) await page.mouse.click(p.x, p.y);
  // Close on the first point.
  const first = points[0];
  if (first === undefined) throw new Error("no corners");
  await page.mouse.click(first.x, first.y);
  await expect.poll(async () => (await preview(page)).outline.length).toBe(4);
  await page.screenshot({ path: `${SCREENS}/plot-trace-dark.png` });

  await panel.getByRole("button", { name: "Apply" }).click();
  const plot = await storedPlot(page);
  expect(plot.entry).toMatchObject({ method: "trace", closing: "none" });
  expect(Math.abs(plot.area - 1200) / 1200).toBeLessThan(0.02);
  expect(plot.outline).toHaveLength(4);
  plot.outline.forEach(([x, y], i) => {
    const [ex, ey] = F2[i] ?? [NaN, NaN];
    const off = Math.hypot((x ?? NaN) - ex, (y ?? NaN) - ey);
    console.log(
      `corner ${String(i + 1)}: ${(off * 1000).toFixed(1)} mm off; one pixel ${(pixel * 1000).toFixed(1)} mm`,
    );
    expect(off).toBeLessThan(pixel);
  });
});

test("Backspace removes the last corner, Escape twice cancels, Enter closes", async ({ page }) => {
  await openSite(page);
  await typePin(page, String(PIN.latitude), String(PIN.longitude));
  await useSiteTool(page, "Trace on the map");
  // The positions are worked out only once the map shows the pin at zoom 19, as in the test
  // above. Before that the map can still be at its opening view (D-065).
  await expect(page.locator("[data-map]")).toHaveAttribute("data-zoom", "19");
  const corners = [];
  for (const corner of F2) corners.push(await screenOf(page, corner));
  const panel = page.locator('[data-panel="site"]');
  const count = panel.locator("[data-trace-count]");
  for (const p of corners.slice(0, 3)) await page.mouse.click(p.x, p.y);
  await expect(count).toHaveAttribute("data-trace-count", "3");
  await page.keyboard.press("Backspace");
  await expect(count).toHaveAttribute("data-trace-count", "2");
  // Escape once asks and keeps the corners; twice cancels (B0.19, D-152 item 3; D-158).
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-status-message]")).toHaveText(
    "Press Escape again to discard 2 corners.",
  );
  await expect(count).toHaveAttribute("data-trace-count", "2");
  await page.keyboard.press("Escape");
  await expect(count).toHaveAttribute("data-trace-count", "0");
  for (const p of corners) await page.mouse.click(p.x, p.y);
  await page.keyboard.press("Enter");
  await expect
    .poll(async () => Math.abs((await preview(page)).area - 1200) / 1200)
    .toBeLessThan(0.02);
});
