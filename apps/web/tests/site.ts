/**
 * Shared steps for the map and plot-entry browser tests (B0.5 module D, checks V2 and V4 to V7).
 *
 * No test reaches the internet (D-044). Every request that leaves the page's own server is
 * stopped here: the map style is answered with a blank local style, the address search with a
 * canned answer, and anything else is refused and recorded, so a test can prove nothing left.
 */
import { expect, type Page } from "@playwright/test";
import { openWorkspace } from "./workspace.js";

/** A blank map style: one ground colour, no tiles, no fonts. */
const blankStyle = (ground: string) => ({
  version: 8,
  name: "Blank test style",
  sources: {},
  layers: [{ id: "ground", type: "background", paint: { "background-color": ground } }],
});

/** Photon's answer for "Gomti", in its own GeoJSON form. */
export const GOMTI = { latitude: 26.8508, longitude: 80.9993 };
const PHOTON_ANSWER = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      geometry: { type: "Point", coordinates: [GOMTI.longitude, GOMTI.latitude] },
      properties: {
        name: "Gomti Nagar",
        city: "Lucknow",
        state: "Uttar Pradesh",
        country: "India",
      },
    },
    {
      type: "Feature",
      geometry: { type: "Point", coordinates: [80.9893, 26.8633] },
      properties: {
        name: "Vibhuti Khand",
        district: "Gomti Nagar",
        city: "Lucknow",
        country: "India",
      },
    },
  ],
};

/** A search answer holding one place twice (B0.18 V19), as Photon answers it: the point and the
 * area of Gomti Nagar, a few metres apart, with the same name and the same city, state and
 * country; then Vibhuti Khand. */
export const GOMTI_TWICE = {
  type: "FeatureCollection",
  features: [
    PHOTON_ANSWER.features[0],
    {
      type: "Feature",
      geometry: { type: "Point", coordinates: [80.9989, 26.8511] },
      properties: {
        name: "Gomti Nagar",
        city: "Lucknow",
        state: "Uttar Pradesh",
        country: "India",
      },
    },
    PHOTON_ANSWER.features[1],
  ],
};

/** What the page tried to fetch outside its own server. */
export interface Outside {
  answered: string[];
  refused: string[];
}

/** Stops every outside request, as described above; the address search answers `search`. */
export async function keepInside(page: Page, search: object = PHOTON_ANSWER): Promise<Outside> {
  const outside: Outside = { answered: [], refused: [] };
  await page.route(
    (url) => url.hostname !== "localhost",
    async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "tiles.openfreemap.org" && url.pathname.startsWith("/styles/")) {
        outside.answered.push(url.href);
        // Dark ground under the dark theme and light under the light one, as the service's maps.
        const dark = url.pathname.startsWith("/styles/dark");
        await route.fulfill({ json: blankStyle(dark ? "#262626" : "#f2f3f0") });
      } else if (url.hostname === "photon.komoot.io") {
        outside.answered.push(url.href);
        await route.fulfill({ json: search });
      } else {
        outside.refused.push(url.href);
        await route.abort();
      }
    },
  );
  return outside;
}

/** Opens the workspace with nothing remembered and the map drawn. */
export async function openSite(page: Page, search?: object): Promise<Outside> {
  const outside = await keepInside(page, search);
  await openWorkspace(page);
  await page.locator("[data-map][data-ready]").waitFor();
  return outside;
}

/** Arms a tool of the Site tab by its name. */
export async function useSiteTool(page: Page, name: string): Promise<void> {
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  await page.locator('[data-bar="tools"]').getByRole("button", { name, exact: true }).click();
  await expect(page.locator('[data-panel="site"]')).toBeVisible();
}

/** Sets the site pin by typing its coordinates. */
export async function typePin(page: Page, latitude: string, longitude: string): Promise<void> {
  await useSiteTool(page, "Coordinates");
  const panel = page.locator('[data-panel="site"]');
  await panel.getByLabel("Latitude").fill(latitude);
  await panel.getByLabel("Longitude").fill(longitude);
  await panel.getByRole("button", { name: "Set the pin" }).click();
}

/** The stored site location, as the core's `site` question answers it. */
export async function storedPin(page: Page): Promise<{ latitude: number; longitude: number }> {
  const readout = page.locator("[data-site-location]");
  await expect(readout).toHaveAttribute("data-latitude", /\d/);
  return {
    latitude: Number(await readout.getAttribute("data-latitude")),
    longitude: Number(await readout.getAttribute("data-longitude")),
  };
}

/** The stored plot: its area from the core's site totals, its outline and its entry record. */
export async function storedPlot(page: Page) {
  const plot = page.locator("[data-site-plot]");
  await expect(plot).toHaveAttribute("data-area", /\d/);
  return {
    area: Number(await plot.getAttribute("data-area")),
    outline: JSON.parse((await plot.getAttribute("data-outline")) ?? "[]") as number[][],
    entry: JSON.parse((await plot.getAttribute("data-entry")) ?? "null") as Record<string, unknown>,
  };
}

/** The live preview of a plot being entered, as the core computed it. */
export async function preview(page: Page) {
  const p = page.locator("[data-plot-preview]");
  await expect(p).toHaveAttribute("data-area", /\d/);
  return {
    area: Number(await p.getAttribute("data-area")),
    misclosure: Number(await p.getAttribute("data-misclosure")),
    outline: JSON.parse((await p.getAttribute("data-outline")) ?? "[]") as number[][],
    edges: JSON.parse((await p.getAttribute("data-edges")) ?? "[]") as number[],
  };
}
