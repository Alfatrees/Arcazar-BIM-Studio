/**
 * B0.23, step 1: the quick repairs of the screens (checks V1 to V9), through the screen alone.
 *
 * The prepared plot is F2, 30 by 40 m; TEST-A is attached in the Rules panel (`rule-sheet.ts`).
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import {
  ask,
  blockOnScreen,
  openPrepared,
  property,
  screenOf,
  showProperties,
  useTool,
} from "../canvas.js";
import { attachSheet } from "../rule-sheet.js";
import { inStep } from "../session.js";
import { keepInside, typePin, useSiteTool } from "../site.js";
import { chooseTheme, openWorkspace, SCREENS, showPlanned } from "../workspace.js";

/** A figure in metres. A word boundary does not follow a raised 2. */
const METRES = /\d\s?(m²|m2|mm|m)(?![a-z])/;
const ai = (page: Page) => page.locator('[data-panel="ai"]');
const elements = async (page: Page) =>
  (await ask<unknown[]>(page, "children", { id: "site" })).length;

/** Opens the panels at the right that are closed: Rules, Figures and Arcazar AI. */
async function openPanels(page: Page): Promise<void> {
  const [rules, figures] = [
    page.locator('[data-panel="rules"]'),
    page.locator('[data-panel="figures"]'),
  ];
  if ((await rules.count()) === 0) {
    await page.getByRole("tab", { name: "Site", exact: true }).click();
    await page.locator('[data-bar="tools"] [data-control="site.rules.rule-sheet"]').click();
  }
  if ((await figures.count()) === 0) {
    await page.getByRole("button", { name: "Figures panel" }).click();
  }
  await expect(rules).toBeVisible();
  await expect(figures).toBeVisible();
  await expect(ai(page)).toBeVisible();
}

/** Opens the programme with the house of three bedrooms. */
async function openProgramme(page: Page) {
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  await page.getByRole("button", { name: "All Program tools" }).click();
  await page.getByRole("dialog").locator('[data-control="concept.program.area-schedule"]').click();
  const programme = page.locator('[data-panel="programme"]');
  await programme.getByLabel("Template").selectOption("house-3bed");
  await programme.getByRole("button", { name: "Use template" }).click();
  await expect(programme.locator('[data-total="carpet"]')).toBeVisible();
  return programme;
}

/** Where text on a panel is too faint to read (4.5 to 1). */
async function faint(page: Page): Promise<string[]> {
  const found = await new AxeBuilder({ page })
    .include("[data-panel]")
    .withRules(["color-contrast"])
    .analyze();
  return found.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" ")));
}

for (const theme of ["Dark", "Light", "Wireframe"] as const) {
  test(`V1: the programme, the rules and the reports can be read, ${theme}`, async ({ page }) => {
    test.setTimeout(90_000);
    await openPrepared(page, "plot");
    await chooseTheme(page, theme);
    await attachSheet(page);
    await page.mouse.move(700, 2);
    expect(await faint(page)).toEqual([]);
    await page.getByRole("button", { name: "Reports panel" }).click();
    await expect(page.locator('[data-panel="reports"]')).toBeVisible();
    await page.mouse.move(700, 2);
    expect(await faint(page)).toEqual([]);
    const programme = await openProgramme(page);
    for (const tab of await programme.getByRole("tab").all()) {
      await tab.click();
      await page.mouse.move(700, 2);
      expect(await faint(page)).toEqual([]);
    }
  });

  test(`V1: the tabs of every panel can be read, ${theme}`, async ({ page }) => {
    await openPrepared(page, "block");
    await chooseTheme(page, theme);
    await showProperties(page);
    await expect(ai(page).getByRole("tab", { name: "Log" })).toBeVisible();
    await page.mouse.move(700, 500);
    for (const tab of ["Work", "Team", "Log"]) {
      await ai(page).getByRole("tab", { name: tab }).click();
      const found = await new AxeBuilder({ page })
        .include("[data-panel]")
        .withRules(["color-contrast"])
        .analyze();
      expect(found.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" ")))).toEqual([]);
    }
    await page.screenshot({ path: `${SCREENS}/foundation-tabs-${theme.toLowerCase()}.png` });
  });
}

test("V2: a tooltip goes when its control is pressed, closes or leaves the screen", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  const words = page.getByRole("tooltip");
  const figures = page.getByRole("button", { name: "Figures panel" });
  await figures.hover();
  await expect(words).toBeVisible();
  await page.mouse.down();
  await expect(words).toHaveCount(0);
  await page.mouse.up();
  await expect(words).toHaveCount(0);
  // A greyed control keeps its words: they are its only answer.
  await showPlanned(page);
  const later = page.locator('[data-bar="top"]').getByRole("button", { name: "Share" });
  await later.hover();
  await page.mouse.down();
  await page.mouse.up();
  await expect(words).toContainText("arrives in");
  // The panel closes under the pointer, by its key and not by a press.
  const close = page.locator('[data-panel="figures"]').getByRole("button", { name: /Close/ });
  await close.hover();
  await expect(words).toBeVisible();
  await page.keyboard.press("F4");
  await expect(page.locator('[data-panel="figures"]')).toHaveCount(0);
  await expect(words).toHaveCount(0);
});

test("V3: Ctrl+Z and Ctrl+Y undo and redo, and leave the model alone while a text is typed", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  const before = await elements(page);
  await blockOnScreen(page, [15, 20], 2, { width: "10", depth: "10" });
  await inStep(page);
  const after = await elements(page);
  expect(after).toBe(before + 1);
  const box = ai(page).getByLabel("Ask Arcazar AI");
  await box.click();
  await box.pressSequentially("two");
  await page.keyboard.press("Control+z");
  await inStep(page);
  expect(await elements(page)).toBe(after);
  await box.fill("");
  await box.evaluate((e) => {
    (e as HTMLElement).blur();
  });
  // An element is a box, then promoted, then given its size: undone step by step to none.
  await expect(async () => {
    await page.keyboard.press("Control+z");
    await inStep(page);
    expect(await elements(page)).toBe(before);
  }).toPass();
  await expect(async () => {
    await page.keyboard.press("Control+y");
    await inStep(page);
    expect(await elements(page)).toBe(after);
  }).toPass();
});

for (const size of [
  { width: 1440, height: 900 },
  { width: 1024, height: 700 },
]) {
  test(`V4: no panel covers the map's credit or the window's bar at ${String(size.width)} by ${String(size.height)}`, async ({
    page,
  }) => {
    await keepInside(page);
    await openPrepared(page, "plot");
    await attachSheet(page);
    await typePin(page, "26.85", "80.95");
    await openPanels(page);
    await page.setViewportSize(size);
    await page.getByRole("tab", { name: "Site", exact: true }).click();
    const covered = () =>
      page.evaluate(() => {
        const free = [...document.querySelectorAll(".window-bar, .maplibregl-ctrl-attrib")];
        const panels = [...document.querySelectorAll("[data-panel]")];
        return free.flatMap((f) => {
          const a = f.getBoundingClientRect();
          return panels
            .filter((p) => {
              const b = p.getBoundingClientRect();
              return (
                a.width > 0 &&
                b.width > 0 &&
                a.left < b.right - 1 &&
                b.left < a.right - 1 &&
                a.top < b.bottom - 1 &&
                b.top < a.bottom - 1
              );
            })
            .map((p) => `${f.className} under ${p.getAttribute("data-panel") ?? ""}`);
        });
      });
    // Both stand there to be covered.
    await expect(page.locator(".maplibregl-ctrl-attrib")).toBeVisible();
    await expect(page.locator(".window-bar [data-plan-scale]")).toBeVisible();
    await expect.poll(covered).toEqual([]);
    // A long Rules panel gives way: a question can still be asked under it (B0.23 R13).
    const question = ai(page).getByRole("textbox", { name: "Ask Arcazar AI" });
    if (size.width >= 1240) await expect(question).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: `${SCREENS}/foundation-panels-${String(size.width)}.png` });
    // Under 1,240 px one side is open at a time (D-176 item 3, D-180): the other side as well.
    if (size.width < 1240) {
      await expect(page.locator('[data-panel="figures"]')).toBeVisible();
      await expect(page.locator('[data-panel="rules"]')).toBeHidden();
      await page.getByRole("button", { name: "Arcazar AI panel" }).click();
      await expect(page.locator('[data-panel="rules"]')).toBeVisible();
      await expect(question).toBeInViewport({ ratio: 1 });
      await expect.poll(covered).toEqual([]);
      await page.screenshot({
        path: `${SCREENS}/foundation-panels-${String(size.width)}-right.png`,
      });
    }
  });
}

test("V5: the words on the buildable area wrap, clear of the panels", async ({ page }) => {
  await openPrepared(page, "plot");
  await attachSheet(page);
  // At the plot's edge: outside the buildable area.
  await blockOnScreen(page, [6, 6], 2, { width: "10", depth: "10" });
  await openPanels(page);
  const words = page.locator("[data-envelope-label]");
  await expect(words).toContainText("An element reaches outside");
  // Moved far to the left, so that the area's corner lies under the left panel.
  await useTool(page, "Select");
  const from = await screenOf(page, [15, 30]);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(from.x - 500, from.y, { steps: 5 });
  await page.mouse.up({ button: "middle" });
  const clear = () =>
    page.evaluate(() => {
      const a = document.querySelector("[data-envelope-label]")?.getBoundingClientRect();
      if (a === undefined) return "no words";
      const plan = document.querySelector(".window-bar")?.parentElement?.getBoundingClientRect();
      if (plan === undefined) return "no plan";
      if (a.left < plan.left || a.right > plan.right || a.top < plan.top || a.bottom > plan.bottom)
        return "past the edge of the plan";
      const under = [...document.querySelectorAll("[data-panel]")].filter((p) => {
        const b = p.getBoundingClientRect();
        return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      });
      return under.map((p) => p.getAttribute("data-panel"));
    });
  await expect.poll(clear).toEqual([]);
  await page.screenshot({ path: `${SCREENS}/foundation-plan-words.png` });
});

test("V6: an empty field shows no figure", async ({ page }) => {
  await openPrepared(page, "empty");
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  const tools = page.locator('[data-bar="tools"]');
  for (const name of [/Sides and angles/, /Bearings/]) {
    await tools.getByRole("button", { name }).click();
    const fields = page.locator('[data-panel="site"] input');
    await expect(fields.first()).toBeVisible();
    for (const words of await fields.evaluateAll((all) =>
      all.map((f) => (f as HTMLInputElement).placeholder),
    )) {
      expect(words).not.toMatch(/\d/);
    }
  }
});

test("V6: the empty bays of the Grid tool show no figure", async ({ page }) => {
  await openPrepared(page, "grid-rooms");
  await page.getByRole("tab", { name: "Architecture", exact: true }).click();
  await page.locator('[data-bar="tools"] [data-control="architecture.datum.grid"]').click();
  for (const name of ["Bays across", "Bays along"]) {
    const field = page.getByLabel(name, { exact: true });
    await expect(field).toHaveValue("");
    expect((await field.getAttribute("placeholder")) ?? "").not.toMatch(/\d/);
  }
});

test("V7: a project in feet shows no metres", async ({ page }) => {
  await openPrepared(page, "feet-block");
  // A plot of 100 by 100 feet, typed in feet: 10,000 square feet.
  await useSiteTool(page, "Sides and angles");
  await page.getByLabel("Bearing of the first side").fill("90");
  for (const side of ["1", "2", "3", "4"]) {
    await page.getByLabel(`Side ${side} length`).fill("100'");
    await page.getByLabel(`Side ${side} interior angle`).fill("90");
  }
  const typed = page.locator("[data-plot-preview]");
  await expect(typed).toContainText("10,000.00 ft²");
  await expect(typed).toContainText("100′-0″");
  const form = page.locator('[data-panel="site"]');
  expect(await form.innerText()).not.toMatch(METRES);
  await expect(form).toContainText("Length, ft and in");
  await page.locator('[data-panel="site"]').getByRole("button", { name: "Apply" }).click();
  await inStep(page);
  await openPanels(page);
  await showProperties(page);
  const figures = page.locator('[data-panel="figures"]');
  await expect(figures).toContainText("ft²");
  for (const p of await page.locator("[data-panel], .site-chip").all()) {
    expect(await p.innerText()).not.toMatch(METRES);
  }
  await page.screenshot({ path: `${SCREENS}/foundation-feet.png` });
});

/** Turns the open project to feet, in Manage > Project information and units. */
async function toFeet(page: Page): Promise<void> {
  await page.getByRole("tab", { name: "Manage", exact: true }).click();
  await page
    .locator('[data-bar="tools"] [data-control="manage.manage.project-information-and-units"]')
    .click();
  const panel = page.locator('[data-panel="site"]');
  // A prepared project has no name of its own yet, and the form asks for one.
  await panel.getByLabel("Project name").fill("House in feet");
  await panel.getByLabel("Unit system", { exact: true }).selectOption("Imperial");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect(panel.getByText("Stored with the project.")).toBeVisible();
  await inStep(page);
}

/** No panel on the screen holds a figure in metres, what is folded away included. */
async function noMetres(page: Page): Promise<void> {
  for (const p of await page.locator("[data-panel], .site-chip").all())
    expect(await p.evaluate((e) => e.textContent)).not.toMatch(METRES);
}

test("V7: in feet, the bye-law, the agents' options, their comparison and the reports", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openPrepared(page, "plot");
  await toFeet(page);
  await attachSheet(page);
  const rules = page.locator('[data-panel="rules"]');
  // A circle rate for a square foot, read by the core: 10,000 × 0.09290304 = 929.0304.
  const rate = rules.getByLabel("Circle rate, rupees per ft²");
  await rate.fill("929.0304");
  await rate.press("Enter");
  await rate.blur();
  await expect(rate).toHaveValue("₹929.03/ft²");
  await inStep(page);
  // Typed as it is published for a square metre, the same rate reads the same.
  await rate.fill("10,000 per m²");
  await rate.press("Enter");
  await rate.blur();
  await expect(rate).toHaveValue("₹929.03/ft²");
  await inStep(page);
  await noMetres(page);
  await ai(page).getByRole("button", { name: "Massing options" }).click();
  await ai(page).getByRole("button", { name: "Make the options" }).click();
  await expect(ai(page).locator("[data-run]")).toHaveAttribute("data-state", "waiting", {
    timeout: 120_000,
  });
  await noMetres(page);
  await ai(page).getByRole("button", { name: "Compare side by side" }).click();
  await expect(page.locator('[data-panel="compare"]')).toContainText("ft²");
  await noMetres(page);
  await page.getByRole("button", { name: "Reports panel" }).click();
  await expect(page.locator('[data-panel="reports"]')).toBeVisible();
  await noMetres(page);
});

test("V7: in feet, the programme and the planning checks", async ({ page }) => {
  await openPrepared(page, "grid-rooms");
  await toFeet(page);
  const programme = await openProgramme(page);
  for (const tab of await programme.getByRole("tab").all()) {
    await tab.click();
    await noMetres(page);
  }
  // The living room of 5 m² against the 9.5 m² of the code: 53.82 and 102.26 ft².
  const checks = page.locator(".planning-checks");
  await expect(checks).toContainText("53.82 ft² against 102.26 ft²");
  await noMetres(page);
});

test("V8: the project browser lists the floors there are", async ({ page }) => {
  await openPrepared(page, "plot");
  const browser = page.locator('[data-panel="left"]');
  await expect(browser).toContainText("Ground");
  await expect(browser).not.toContainText("Level 1");
  await blockOnScreen(page, [15, 20], 7, { width: "10", depth: "10" });
  await expect(property(page, "Floors")).toHaveValue("7");
  await browser.getByRole("tab", { name: "Browser" }).click();
  // The ground and six levels above it: seven floors.
  await expect(browser).toContainText("Level 1 to 6");
});

test("V9: an agent's tools are listed in plain words", async ({ page }) => {
  await openPrepared(page, "plot");
  await ai(page).getByRole("tab", { name: "Team" }).click();
  await ai(page).getByRole("button", { name: "Add an agent" }).click();
  const tools = ai(page).locator(".ai-tool > span:not(.ai-quiet)");
  await expect(tools.first()).toBeVisible();
  const names = await tools.allInnerTexts();
  expect(names.length).toBeGreaterThan(30);
  expect(names.filter((n) => /[._]/.test(n))).toEqual([]);
  expect(new Set(names).size).toBe(names.length);
  await expect(ai(page).locator("form")).not.toContainText("`");
  await page.screenshot({ path: `${SCREENS}/foundation-tools.png` });
});

/** The credit as the map service sends it with its tiles (tiles.openfreemap.org/planet, read on
 * 2026-12-23). */
const SENT =
  '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank">&copy; OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>';

test("try-out: the map's credit stands once when the map brings its own", async ({ page }) => {
  await keepInside(page);
  await page.route("https://tiles.openfreemap.org/styles/**", (route) =>
    route.fulfill({
      json: {
        version: 8,
        sources: {
          map: {
            type: "geojson",
            data: { type: "FeatureCollection", features: [] },
            attribution: SENT,
          },
        },
        layers: [{ id: "map", type: "fill", source: "map" }],
      },
    }),
  );
  await openWorkspace(page);
  await page.locator("[data-map][data-ready]").waitFor();
  const credit = page.locator(".maplibregl-ctrl-attrib-inner");
  await expect(credit).toHaveText("OpenFreeMap © OpenMapTiles Data from OpenStreetMap");
});

test("try-out: a menu's choices are not covered by a tooltip of their own name", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await page.locator('[data-control="top-bar.top-bar.theme"]').click();
  const menu = page.getByRole("menu", { name: "Theme" });
  await menu.getByRole("menuitemradio", { name: "Dark" }).hover();
  await expect(menu).toBeVisible();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
});

test("try-out: Apply stays in sight in a low window when the typed plot is ready", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1528, height: 686 });
  await openPrepared(page, "block");
  await useSiteTool(page, "Sides and angles");
  const panel = page.locator('[data-panel="site"]');
  await panel.getByLabel("Bearing of the first side").fill("90");
  for (const [side, length] of ["15", "20", "15", "20"].entries()) {
    await panel.getByLabel(`Side ${String(side + 1)} length`).fill(length);
    await panel.getByLabel(`Side ${String(side + 1)} interior angle`).fill("90");
  }
  const apply = panel.getByRole("button", { name: "Apply", exact: true });
  await expect(apply).not.toHaveAttribute("aria-disabled", "true");
  await expect(apply).toBeInViewport({ ratio: 1 });
});
