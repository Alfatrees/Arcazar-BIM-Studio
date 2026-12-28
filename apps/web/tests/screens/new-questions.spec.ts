/**
 * B0.27 step 2: the open questions of the bye-law on the new screen (R12 to R15; check V7).
 *
 * The prepared `plot` is 30 by 40 m, 1,200 m², on a 12 m road, for a multi-unit house in Lucknow.
 * Worked by hand from the table of clause 3.2.2.1 (2.0 up to 150 m², 1.8 to 300, 1.75 to 500, 1.5
 * to 1,200, 1.25 above): through every slice from zero 150 × 2 + 150 × 1.8 + 200 × 1.75 + 700 ×
 * 1.5 = 1,970 m², a ratio of 1.64; from one row below 1,200 × 1.5 = 1,800 m², a ratio of 1.50.
 * The order shown here is invented: the wording of the real one stays outside the repository.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { ProjectInfo } from "../../src/state/generated/core-api.js";
import { ask, openPrepared } from "../canvas.js";
import { inStep, linkReady } from "../session.js";
import { newTheme, SCREENS, toNewScreen } from "../workspace.js";

const SIZES = [
  [1440, 900, false],
  [1280, 800, false],
  [1024, 768, false],
  [820, 1180, true],
  [390, 844, true],
] as const;

const panel = (page: Page) => page.locator('[data-panel="left"]');
const far = (page: Page) => panel(page).locator('.rules-limits [data-limit="far"]');
const question = (page: Page, id = "slices") => panel(page).locator(`[data-question="${id}"]`);

async function openPanel(page: Page, name: string) {
  if ((page.viewportSize()?.width ?? 0) < 500) {
    await page.locator(".foot").getByRole("button", { name: "Panels" }).click();
    await page.getByRole("menuitemradio", { name, exact: true }).click();
  } else
    await page
      .locator(".rail")
      .getByRole("button", { name: new RegExp(`^${name}`) })
      .click();
}

async function openRules(page: Page, size = { width: 1440, height: 900 }) {
  await openPrepared(page, "plot");
  await page.setViewportSize(size);
  await toNewScreen(page);
  await linkReady(page);
  await openPanel(page, "Site");
  await panel(page).locator('[data-side="A"]').getByRole("radio", { name: "Front" }).click();
  const road = panel(page).getByLabel("Side A: road width");
  await road.fill("12");
  await road.press("Enter");
  await panel(page).getByRole("button", { name: "Set: Pin" }).click();
  await panel(page).getByLabel("Latitude").fill("26.8467");
  await panel(page).getByLabel("Longitude").fill("80.9462");
  await panel(page).getByRole("button", { name: "Set the pin" }).click();
  await expect(panel(page).locator('[data-site-line="pin"]')).toContainText("26.8467");
  await openPanel(page, "Rules");
  await panel(page)
    .getByLabel("Building use")
    .selectOption({ label: "Residential plotted multi unit" });
  await panel(page).getByRole("button", { name: "Apply these bye-laws" }).click();
  await expect(far(page)).toContainText("1,970.00 m²");
  await panel(page)
    .getByRole("button", { name: /^Questions of the bye-law/ })
    .click();
  await question(page)
    .getByRole("button", { name: /^How the floor area ratio/ })
    .click();
}

async function answer(page: Page, choice: string, source: string) {
  await question(page)
    .getByRole("combobox", { name: /^Answer/ })
    .selectOption({ label: choice });
  await question(page).getByLabel("Source: a letter, an order, a page").fill(source);
  await question(page).getByRole("button", { name: "Save the answer" }).click();
}

test("V7: an answer sets the figure, says so with its source, and is changed and undone", async ({
  page,
}) => {
  test.slow();
  // The map under a plot with a pin comes from its own host: pictures fetched, nothing sent.
  const abroad: string[] = [];
  page.on("request", (r) => {
    const { hostname, protocol } = new URL(r.url());
    const map = hostname === "tiles.openfreemap.org" && r.method() === "GET";
    if (protocol.startsWith("http") && hostname !== "localhost" && !map)
      abroad.push(`${r.method()} ${r.url()}`);
  });
  await openRules(page);
  await answer(page, "Only from one row below", "");
  await expect(question(page).getByRole("alert")).toContainText("Write the source");
  await expect(far(page)).toContainText("1,970.00 m²");
  await answer(page, "Only from one row below", "Letter 7 of the authority");
  await expect(far(page)).toContainText("1,800.00 m²");
  await expect(far(page)).toContainText("by your answer: Letter 7 of the authority");
  // B0.26: the ratio itself, a number, comes first; no floor is drawn yet. 1,800 / 1,200 = 1.50.
  await expect(far(page)).toContainText("Floor area ratio (FAR)0.00 of 1.50");
  await expect(question(page).locator("[data-answer]")).toContainText("Only from one row below");
  await expect(question(page)).toContainText("Answered");
  const value = panel(page).locator('[data-value="far.base"]');
  await expect(value).toContainText("By your answer");
  await expect(value).not.toContainText(/verified/i);
  // The figure shown is the answer's: the sheet's own is not confirmed from here.
  await value.getByRole("button").first().click();
  await expect(value).toContainText("undo your answer first");
  await expect(value.getByRole("button", { name: /^Confirm/ })).toHaveCount(0);

  await question(page).getByRole("button", { name: "Change the answer" }).click();
  await answer(page, "Every slice from zero (used now)", "Letter 8 of the authority");
  await expect(far(page)).toContainText("1,970.00 m²");
  await expect(far(page)).toContainText("Letter 8 of the authority");
  await question(page).getByText("Earlier answers (1)").click();
  await expect(question(page)).toContainText("Letter 7 of the authority");
  expect((await ask<ProjectInfo>(page, "project")).rule_answers).toHaveLength(2);

  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(far(page)).toContainText("1,800.00 m²");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(far(page)).toContainText("1,970.00 m²");
  await expect(far(page)).not.toContainText("by your answer");
  await inStep(page);
  // R14: nothing of it went anywhere but to this application's own server.
  expect(abroad).toEqual([]);
});

test("R12: a question with no reading is answered in words, and changes no figure", async ({
  page,
}) => {
  await openRules(page);
  const other = question(page, "old-plots");
  await other.getByRole("button", { name: /^Setbacks of an old plot/ }).click();
  await other.getByRole("button", { name: "Save the answer" }).click();
  await expect(other.getByRole("alert")).toContainText("Write the answer in your words.");
  await other.getByLabel("In your words").fill("They bind it.");
  await other.getByLabel("Source: a letter, an order, a page").fill("Meeting note, 3 January");
  await other.getByRole("button", { name: "Save the answer" }).click();
  await expect(other.locator("[data-answer]")).toContainText("They bind it.");
  await expect(panel(page).locator(".rules-limits [data-by-answer]")).toHaveCount(0);
});

test("R13: a table with one row answered keeps its other rows unverified", async ({ page }) => {
  await openRules(page);
  const about = question(page, "small-multi-unit-height");
  await about.getByRole("button", { name: /^Height of a multi-unit house/ }).click();
  await about.getByRole("combobox", { name: /^Answer/ }).selectOption({ index: 2 });
  await about.getByLabel("Source: a letter, an order, a page").fill("Letter 9");
  await about.getByRole("button", { name: "Save the answer" }).click();
  await expect(about.locator("[data-answer]")).toContainText("Letter 9");
  const value = panel(page).locator('[data-value="height.max"]');
  await expect(value.locator(".rules-status")).toHaveText("Unverified");
  await value.getByRole("button").first().click();
  await expect(value.locator('[data-by-answer="small-multi-unit-height"]')).toHaveCount(1);
});

test("backlog 148: the foot gives the ratio and the coverage beside their limits", async ({
  page,
}) => {
  await openRules(page);
  const foot = (name: string) => page.locator(`[data-foot="${name}"]`);
  await expect(foot("far")).toHaveText("FAR 0.00 of 1.64");
  await expect(foot("coverage")).toHaveText(/^Coverage 0\.00 of 0\.\d\d$/);
  await answer(page, "Only from one row below", "Letter 7 of the authority");
  await expect(foot("far")).toHaveText("FAR 0.00 of 1.50");
  // The other limits of this sheet are unverified: the foot and the plan say both.
  await expect(page.locator(".foot-figures")).toContainText("unverified, by your answer");
  // With the longest mark, every cell of the foot has its own room.
  for (const width of [1440, 1400, 1280, 1240, 1200, 1024, 820]) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(() =>
        page.locator(".foot").evaluate((foot) => {
          const over: string[] = [];
          let end = 0;
          for (const e of foot.querySelectorAll("button, .foot-figure, .foot-note")) {
            const r = e.getBoundingClientRect();
            if (r.width === 0 || e.classList.contains("foot-figures")) continue;
            const spills = e.tagName === "BUTTON" && e.scrollWidth > e.clientWidth + 1;
            if (spills || r.left < end - 1 || r.right > innerWidth + 1) over.push(e.textContent);
            end = r.right;
          }
          return over;
        }),
      )
      .toEqual([]);
  }
  await expect(page.locator("[data-envelope-label]")).toContainText(
    "By your answer: Built-up area",
  );
});

const PAGE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/** An invented order in place of the real one, whose wording no test may hold. */
async function inventedOrder(page: Page, held = true) {
  await page.route("**/api/v1/bye-law-orders/**", async (route) => {
    if (route.request().url().includes("/pages/"))
      return route.fulfill({ contentType: "image/png", body: PAGE });
    return route.fulfill({
      json: {
        id: "kennels",
        order: "I/1/2026",
        date: "2026-06-18",
        title: "On kennels",
        language: "Hindi",
        url: "",
        page_count: 5,
        held,
        text: held
          ? {
              opening: "To all authorities.",
              items: [6, 7].map((n) => ({
                number: n,
                clause: `9.9.${String(n)}`,
                pages: [n - 3],
                question: "May a kennel have a tower? ".repeat(6),
                answer: "It may, where the road is wide. ".repeat(6),
              })),
              closing: "Yours faithfully.",
              translated_by: "Claude",
              checked_by: null,
              translated_on: "2026-12-26",
            }
          : null,
      },
    });
  });
}

test("R15: the order in English beside its original, at five sizes, and the way back", async ({
  page,
}) => {
  test.slow();
  await inventedOrder(page);
  await openRules(page);
  const about = question(page, "small-multi-unit-height");
  await about.getByRole("button", { name: /^Height of a multi-unit house/ }).click();
  await about.getByLabel(/^In your words/).fill("We asked.");
  await about.getByLabel("Source: a letter, an order, a page").fill("Item 7 of the order");
  await about.getByRole("button", { name: "Read the order in English" }).click();
  await expect(page.locator("[data-translated]")).toContainText(
    "Translated by Claude, not checked by a person",
  );
  // Opened at the item the question is about, with that item's page of the original.
  await expect(page.locator("[data-order-page]")).toHaveText("Page 4 of 5");
  await expect(page.locator('[data-item="7"]')).toBeInViewport();
  await expect(page.getByRole("img", { name: "Page 4 of the order in Hindi" })).toBeVisible();
  await page.getByRole("button", { name: "Original, page 3" }).click();
  await expect(page.locator("[data-order-page]")).toHaveText("Page 3 of 5");
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.locator("[data-order-page]")).toHaveText("Page 4 of 5");
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await fits(page, '[data-page="order"]');
    await page.screenshot({ path: `${SCREENS}/order-${String(width)}.png` });
  }
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page.locator("[data-shell-ready]")).toBeAttached();
  // What was typed before the look at the order is still there.
  await linkReady(page);
  await openPanel(page, "Rules");
  await expect(about.getByLabel("Source: a letter, an order, a page")).toHaveValue(
    "Item 7 of the order",
  );
  await expect(about.getByLabel(/^In your words/)).toHaveValue("We asked.");
  // A server that does not hold the wording says so.
  await inventedOrder(page, false);
  await page.goto("/bye-laws/orders/kennels");
  await expect(page.locator("[data-order-missing]")).toContainText("is not held on this server");
  await expect(page.locator("[data-translated]")).toHaveCount(0);
});

/** Nothing reaches past the part's own width, and the accessibility check finds nothing. */
async function fits(page: Page, part: string) {
  const [content, room] = await page
    .locator(part)
    .evaluate((e) => [e.scrollWidth, e.clientWidth] as const);
  expect(content).toBeLessThanOrEqual(room + 1);
  const { violations } = await new AxeBuilder({ page }).include(part).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
}

for (const [width, tall, touch] of SIZES) {
  test.describe(`at ${String(width)} px`, () => {
    test.use({ hasTouch: touch });
    test("the questions, light and dark", async ({ page }) => {
      test.slow();
      await openRules(page, { width, height: tall });
      const picture = (name: string) =>
        page.screenshot({ path: `${SCREENS}/questions-${name}-${String(width)}.png` });
      await question(page).scrollIntoViewIfNeeded();
      await fits(page, '[data-panel="left"] .shelf-body:not([hidden])');
      await picture("form");
      await answer(page, "Only from one row below", "Letter 7 of the authority");
      await expect(question(page).locator("[data-answer]")).toBeVisible();
      for (const theme of ["Light", "Dark"] as const) {
        await newTheme(page, theme);
        await fits(page, '[data-panel="left"] .shelf-body:not([hidden])');
        await question(page).scrollIntoViewIfNeeded();
        await picture(`answered-${theme.toLowerCase()}`);
        await far(page).scrollIntoViewIfNeeded();
        await picture(`limits-${theme.toLowerCase()}`);
      }
    });
  });
}

test("R12: three answers in a row: the last one stands, the others are kept", async ({ page }) => {
  await openRules(page);
  await answer(page, "Only from one row below", "Letter 1");
  await expect(far(page)).toContainText("1,800.00 m²");
  for (const [choice, source, area] of [
    ["Every slice from zero (used now)", "Letter 2", "1,970.00 m²"],
    ["Only from one row below", "Letter 3", "1,800.00 m²"],
  ] as const) {
    await question(page).getByRole("button", { name: "Change the answer" }).click();
    await answer(page, choice, source);
    await expect(far(page)).toContainText(area);
    await expect(far(page)).toContainText(source);
  }
  await question(page).getByText("Earlier answers (2)").click();
  for (const source of ["Letter 1", "Letter 2"]) await expect(question(page)).toContainText(source);
});

test("R13: an answer over a confirmed value no longer reads as confirmed", async ({ page }) => {
  await openRules(page);
  const value = panel(page).locator('[data-value="far.base"]');
  await value.getByRole("button").first().click();
  await value.getByRole("button", { name: "Confirm as read in the source" }).click();
  await expect(value).toContainText("Confirmed by");
  await answer(page, "Only from one row below", "Letter 7 of the authority");
  await expect(value.locator(".rules-status")).toHaveText("By your answer");
  await expect(value).not.toContainText("Confirmed by");
  await expect(value).not.toContainText("How sure");
  // One row of a confirmed table answered: both are said.
  const height = panel(page).locator('[data-value="height.max"]');
  await height.getByRole("button").first().click();
  await height.getByRole("button", { name: "Confirm as read in the source" }).click();
  await expect(height).toContainText("Confirmed by");
  const about = question(page, "small-multi-unit-height");
  await about.getByRole("button", { name: /^Height of a multi-unit house/ }).click();
  await about.getByRole("combobox", { name: /^Answer/ }).selectOption({ index: 2 });
  await about.getByLabel("Source: a letter, an order, a page").fill("Letter 9");
  await about.getByRole("button", { name: "Save the answer" }).click();
  await expect(height.locator(".rules-status")).toHaveText("Confirmed, in part by your answer");
});

test("R13: in 3D the envelope says what rests on an answer, light and dark", async ({ page }) => {
  await openRules(page);
  await answer(page, "Only from one row below", "Letter 7 of the authority");
  await expect(far(page)).toContainText("1,800.00 m²");
  await openPanel(page, "Rules");
  await page.getByRole("button", { name: /^View: / }).click();
  await page.getByRole("menuitemradio", { name: "3D", exact: true }).click();
  const note = page.locator('[data-window="3d"] [data-envelope-label]');
  await expect(note).toContainText("By your answer: Built-up area");
  await expect(note).toContainText("Unverified:");
  for (const theme of ["Light", "Dark"] as const) {
    await newTheme(page, theme);
    await page.screenshot({ path: `${SCREENS}/questions-3d-${theme.toLowerCase()}.png` });
  }
  // On a tablet with a panel open the key of the labels does not cover it.
  await page.setViewportSize({ width: 820, height: 1180 });
  await openPanel(page, "Rules");
  const key = page.locator(".annotation-key");
  await expect(key).toBeVisible();
  const [a, b] = [await note.boundingBox(), await key.boundingBox()];
  if (a === null || b === null) throw new Error("the note or the key is not on screen");
  const apart =
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
  expect(apart, JSON.stringify([a, b])).toBe(true);
});

test("R12: an answer whose figure a correction keeps out of use says so", async ({ page }) => {
  await openRules(page);
  const value = panel(page).locator('[data-value="far.purchasable.min_road"]');
  await value.getByRole("button").first().click();
  await value.getByRole("button", { name: "Correct", exact: true }).click();
  await value.getByLabel("Corrected value").fill("8");
  await value.getByRole("button", { name: "Save correction" }).click();
  await expect(value.locator("[data-correction]")).toHaveCount(1);
  const about = question(page, "narrow-road");
  await about.getByRole("button", { name: /^Buying floor area on a road/ }).click();
  await about.getByRole("combobox", { name: /^Answer/ }).selectOption({ index: 1 });
  await about.getByLabel("Source: a letter, an order, a page").fill("Letter 9");
  await about.getByRole("button", { name: "Save the answer" }).click();
  await expect(about.locator('[data-not-used="far.purchasable.min_road"]')).toContainText(
    "you corrected this value by hand",
  );
});

test("R14: an answer in words and the page of an order send nothing abroad", async ({ page }) => {
  const abroad: string[] = [];
  page.on("request", (r) => {
    const { hostname, protocol } = new URL(r.url());
    const map = hostname === "tiles.openfreemap.org" && r.method() === "GET";
    if (protocol.startsWith("http") && hostname !== "localhost" && !map)
      abroad.push(`${r.method()} ${r.url()}`);
  });
  await openRules(page);
  const about = question(page, "small-multi-unit-height");
  await about.getByRole("button", { name: /^Height of a multi-unit house/ }).click();
  await about
    .getByRole("combobox", { name: /^Answer/ })
    .selectOption({ label: "Something else, in words" });
  await about.getByLabel(/^In your words/).fill("We asked.");
  await about.getByLabel("Source: a letter, an order, a page").fill("Item 7");
  await about.getByRole("button", { name: "Save the answer" }).click();
  await expect(about.locator("[data-answer]")).toContainText("We asked.");
  await inStep(page);
  await page.goto("/bye-laws/orders/up-da-clarification-2026-06-18");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Order I\/1368225\/2026/);
  expect(abroad).toEqual([]);
});
