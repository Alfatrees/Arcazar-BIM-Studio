/**
 * B0.5 check V2 (R2): the map shows a searched address, typed coordinates and a dropped pin;
 * the site location is stored by `site.set_location` and shown again after a reload.
 * The address search answers from a canned Photon reply and the map draws a blank local style:
 * nothing leaves the page (D-044).
 */
import { expect, test } from "@playwright/test";
import { inStep } from "../session.js";
import { GOMTI, GOMTI_TWICE, openSite, storedPin, typePin, useSiteTool } from "../site.js";
import { newTheme, SCREENS, toNewScreen } from "../workspace.js";

test("search, coordinates, a dropped pin, and the pin again after a reload", async ({ page }) => {
  const outside = await openSite(page);
  const map = page.locator("[data-map]");
  const pin = page.locator("[data-pin]");
  const panel = page.locator('[data-panel="site"]');

  // The map is the plan window's backdrop and credits its data.
  await expect(page.locator('[data-slot="plan"] [data-map]')).toBeVisible();
  await expect(map).toContainText("OpenStreetMap");

  // 1. Search an address and choose a result.
  await useSiteTool(page, "Search an address");
  await panel.getByRole("searchbox", { name: "Search an address" }).fill("Gomti");
  const results = panel.getByRole("listbox", { name: "Places found" });
  await expect(results.getByRole("option")).toHaveCount(2);
  await expect(panel).toContainText("© OpenStreetMap contributors");
  await results.getByRole("option", { name: /Gomti Nagar/ }).click();
  expect(await storedPin(page)).toEqual(GOMTI);
  await expect(pin).toHaveAttribute("data-latitude", String(GOMTI.latitude));
  expect(outside.answered.some((u) => u.startsWith("https://photon.komoot.io/api"))).toBe(true);

  // 2. Type coordinates in degrees, minutes and seconds: 26.8467 N, 80.9462 E.
  await typePin(page, `26°50'48.12"N`, `80°56'46.32"E`);
  await expect
    .poll(async () => {
      const p = await storedPin(page);
      return Math.max(Math.abs(p.latitude - 26.8467), Math.abs(p.longitude - 80.9462));
    })
    .toBeLessThan(1e-9);
  await page.screenshot({ path: `${SCREENS}/site-location-dark.png` });

  // 3. Drop the pin by clicking the map, 120 px right of and 80 px above its centre.
  await useSiteTool(page, "Drop pin");
  const box = await map.boundingBox();
  if (box === null) throw new Error("the map is not on screen");
  const click = { x: box.x + box.width / 2 + 120, y: box.y + box.height / 2 - 80 };
  const before = await storedPin(page);
  await page.mouse.click(click.x, click.y);
  await expect.poll(async () => (await storedPin(page)).longitude).not.toBe(before.longitude);
  const dropped = await storedPin(page);
  expect(dropped.longitude).toBeGreaterThan(before.longitude);
  expect(dropped.latitude).toBeGreaterThan(before.latitude);
  // The pin's point is where the click landed, within a pixel.
  const pinBox = await pin.boundingBox();
  if (pinBox === null) throw new Error("the pin is not on screen");
  expect(Math.abs(pinBox.x + pinBox.width / 2 - click.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(pinBox.y + pinBox.height - click.y)).toBeLessThanOrEqual(1);

  // 4. Reload: the pin comes back from the stored project at the same place. The server has
  // confirmed the change first, so the pin is the server's, not one waiting in the queue.
  await inStep(page);
  await page.reload();
  await page.locator("[data-map][data-ready]").waitFor();
  expect(await storedPin(page)).toEqual(dropped);
  await expect(pin).toHaveAttribute("data-latitude", String(dropped.latitude));
  await expect(pin).toHaveAttribute("data-longitude", String(dropped.longitude));

  expect(outside.refused).toEqual([]);
});

test("a coordinate that cannot be read is refused in plain words, and nothing is stored", async ({
  page,
}) => {
  await openSite(page);
  await typePin(page, "91° N", "80.9462");
  await expect(page.locator('[data-panel="site"]')).toContainText("between -90 and 90");
  await expect(page.locator("[data-site-location]")).toContainText("No site pin yet");
});

test("V19: a place answered twice is listed once; the chosen place is the address after a reload", async ({
  page,
}) => {
  await openSite(page, GOMTI_TWICE);
  const panel = page.locator('[data-panel="site"]');
  const address = "Gomti Nagar, Lucknow, Uttar Pradesh, India";

  // The recorded answer holds Gomti Nagar twice and Vibhuti Khand once: two places.
  await useSiteTool(page, "Search an address");
  await panel.getByRole("searchbox", { name: "Search an address" }).fill("Gomti");
  const results = panel.getByRole("listbox", { name: "Places found" });
  await expect(results.getByRole("option")).toHaveCount(2);
  await expect(results.getByRole("option", { name: "Gomti Nagar", exact: true })).toHaveCount(1);
  await results.getByRole("option", { name: "Gomti Nagar", exact: true }).click();
  expect(await storedPin(page)).toEqual(GOMTI);
  await expect(panel.locator("[data-site-address]")).toHaveText(`Address: ${address}`);

  // Reload: the address comes back from the stored project, in the Site panel and in Project
  // information and units.
  await inStep(page);
  await page.reload();
  await page.locator("[data-map][data-ready]").waitFor();
  await useSiteTool(page, "Search an address");
  await expect(panel.locator("[data-site-address]")).toHaveText(`Address: ${address}`);
  await page.getByRole("tab", { name: "Manage", exact: true }).click();
  await page
    .locator('[data-bar="tools"]')
    .getByRole("button", { name: "Project information and units", exact: true })
    .click();
  await expect(panel.locator("[data-site-address]")).toHaveText(`Address: ${address}`);
  await page.screenshot({ path: `${SCREENS}/site-address-dark.png` });
});

test("B0.26 F41: the theme changes at once, though the map of that theme comes later", async ({
  page,
}) => {
  await openSite(page);
  await typePin(page, "26.8467", "80.9462");
  await toNewScreen(page);
  await newTheme(page, "Light");
  const canvas = page.locator("[data-map] canvas.maplibregl-canvas");
  await expect(canvas).toBeVisible();
  let send = () => undefined;
  const asked = new Promise<undefined>((done) => {
    send = () => {
      done(undefined);
      return undefined;
    };
  });
  await page.route("https://tiles.openfreemap.org/styles/dark", async (route) => {
    await asked;
    await route.fallback();
  });
  await newTheme(page, "Dark");
  await expect(canvas).toBeHidden();
  send();
  await expect(canvas).toBeVisible();
});
