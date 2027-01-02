/**
 * B0.24 step 3, point 11: the panels at the left edge of the new screen. Checks V22 for them
 * (R35), V12 for how they stand (R16 to R18), and faults 2, 4 and 5 of the log's section 8.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { Entry } from "../../src/state/generated/core-api.js";
import { ask, clickAt, openPrepared, screenOf, useTool } from "../canvas.js";
import { linkReady } from "../session.js";
import { storedPlot } from "../site.js";
import { newTheme, SCREENS, toNewScreen } from "../workspace.js";

const PANELS = [
  "Site",
  "Views",
  "Layers",
  "Elements",
  "Rooms",
  "Rules",
  "Issues",
  "Reports",
  "Library",
  "Activity",
];
const SIZES = [
  { width: 1440, height: 900, touch: false },
  { width: 1280, height: 800, touch: false },
  { width: 1024, height: 768, touch: false },
  { width: 820, height: 1180, touch: true },
  { width: 390, height: 844, touch: true },
];
const panel = (page: Page) => page.locator('[data-panel="left"]');

/** Opens a panel from its box, or on a phone from the list in the foot. */
async function openPanel(page: Page, name: string) {
  const box = page.locator(".rail").getByRole("button", { name });
  if ((await box.count()) > 0) {
    if ((await box.getAttribute("aria-expanded")) !== "true") await box.click();
  } else {
    await page.locator(".foot").getByRole("button", { name: "Panels" }).click();
    await page.getByRole("menuitemradio", { name, exact: true }).click();
  }
  await expect(panel(page)).toHaveAttribute("aria-label", name);
  await expect(panel(page)).toBeVisible();
}

/** What is cut off, outside the panel or too small to press in the panel that is open. */
const faults = (page: Page, touch: boolean) =>
  page.evaluate((finger) => {
    const said: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > innerWidth || root.scrollHeight > innerHeight) said.push("page scrolls");
    const p = document.querySelector('[data-panel="left"]');
    const body = p?.querySelector(".shelf-body:not([hidden])");
    if (!p || !body) return ["no panel"];
    const b = p.getBoundingClientRect();
    if (b.left < 0 || b.right > innerWidth + 1 || b.bottom > innerHeight)
      said.push("panel outside");
    if (body.scrollWidth > body.clientWidth + 1)
      said.push(`wider than the panel: ${String(body.scrollWidth)} of ${String(body.clientWidth)}`);
    for (const e of p.querySelectorAll(
      "button, input, select, textarea, summary, [tabindex='0']",
    )) {
      const r = e.getBoundingClientRect();
      if (r.width === 0 || e.closest("[hidden]") !== null || e.getAttribute("role") === "separator")
        continue;
      const name = `${e.tagName} ${e.getAttribute("aria-label") ?? e.textContent}`;
      if (r.right > b.right + 1 || r.left < b.left - 1) said.push(`cut: ${name}`);
      const label = e.closest("label");
      const target = label === null ? r : label.getBoundingClientRect();
      if (finger && (target.height < 43.5 || target.width < 43.5))
        said.push(`small: ${name} ${String(target.width)} by ${String(target.height)}`);
    }
    return said;
  }, touch);

for (const { width, height, touch } of SIZES) {
  test.describe(`at ${String(width)} by ${String(height)}`, () => {
    test.use({ hasTouch: touch, isMobile: touch, viewport: { width, height } });
    test("each panel is whole, light and dark", async ({ page }) => {
      test.setTimeout(120_000);
      await openPrepared(page, "programme");
      await toNewScreen(page);
      await linkReady(page);
      await page.setViewportSize({ width, height });
      for (const theme of ["Light", "Dark"] as const) {
        await newTheme(page, theme);
        for (const name of PANELS) {
          await openPanel(page, name);
          await page.screenshot({
            path: `${SCREENS}/panel-${String(width)}-${theme.toLowerCase()}-${name.toLowerCase()}.png`,
          });
          expect.soft(await faults(page, touch), `${name}, ${theme}`).toEqual([]);
          const look = await new AxeBuilder({ page })
            .include('[data-panel="left"]')
            .withRules(["color-contrast", "button-name", "label", "aria-allowed-attr"])
            .analyze();
          expect
            .soft(
              look.violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(" ")}`)),
              `${name}, ${theme}`,
            )
            .toEqual([]);
        }
      }
    });
  });
}

const TEST_A = fileURLToPath(
  new URL("../../../../tests/rules/sheets/TEST-A.json", import.meta.url),
);
const SINGLE_HOUSE = fileURLToPath(
  new URL(
    "../../../../packs/rule-sheets/up/da-residential-plotted-single-unit.json",
    import.meta.url,
  ),
);
const box = (page: Page, name: string) => page.locator(".rail").getByRole("button", { name });
/** The bye-laws of the place are read, and the panel Rules stands still (B1.31 R25). */
const bylawsRead = (page: Page) =>
  expect(panel(page).getByText("Use a sheet of your own")).toBeVisible();

const names = async (page: Page) =>
  (await ask<Entry[]>(page, "history", { from: 1, limit: 1000 }))
    .filter((e) => e.kind === "command")
    .map((e) => e.command?.name ?? "");

async function openNew(page: Page, name: Parameters<typeof openPrepared>[1]) {
  await openPrepared(page, name);
  await toNewScreen(page);
  await linkReady(page);
}

test("one panel at a time over a drawing that stays; its box and Escape fold it", async ({
  page,
}) => {
  await openNew(page, "block");
  const plan = page.locator("[data-plan]");
  const before = await plan.boundingBox();
  const at = await screenOf(page, [15, 20]);
  for (const name of PANELS) {
    await box(page, name).click();
    await expect(panel(page)).toHaveAttribute("aria-label", name);
    await expect(page.locator(".side-panel:visible")).toHaveCount(1);
    await expect(page.locator('.rail-box[aria-expanded="true"]')).toHaveCount(1);
  }
  expect(await plan.boundingBox()).toEqual(before);
  expect(await screenOf(page, [15, 20])).toEqual(at);
  await box(page, "Activity").click();
  await expect(panel(page)).toBeHidden();
  await box(page, "Views").click();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(box(page, "Views")).toBeFocused();
});

test("fault 4 and D-180: a half typed value waits behind another panel; Escape applies nothing", async ({
  page,
}) => {
  await openNew(page, "programme");
  await box(page, "Rooms").click();
  await panel(page).getByRole("tab", { name: "Room list" }).click();
  const before = await names(page);
  const area = panel(page).getByLabel("New room: name");
  await area.fill("Puja room");
  await box(page, "Rules").click();
  await box(page, "Rooms").click();
  await expect(area).toHaveValue("Puja room");
  await area.press("Escape");
  await expect(panel(page)).toBeVisible();
  expect(await names(page)).toEqual(before);
});

test("fault 2: a plot typed in the panel Site is kept exactly, and its sides say their lengths", async ({
  page,
}) => {
  await openNew(page, "empty");
  await box(page, "Site").click();
  await expect(panel(page)).toContainText("No plot yet");
  await panel(page).getByRole("button", { name: "Bearings and distances" }).click();
  // A 30 by 40 m rectangle: 30 × 40 = 1200 m².
  const sides = [
    ["30", "90"],
    ["40", "0"],
    ["30", "270"],
    ["40", "180"],
  ] as const;
  for (const [i, [length, bearing]] of sides.entries()) {
    await panel(page)
      .getByLabel(`Side ${String(i + 1)} length`)
      .fill(length);
    await panel(page)
      .getByLabel(`Side ${String(i + 1)} bearing`)
      .fill(bearing);
  }
  await expect(page.locator("[data-plot-preview]")).toHaveAttribute("data-area", /^1(200|199\.99)/);
  // Another panel and back: what was typed is still there.
  await box(page, "Layers").click();
  await box(page, "Site").click();
  await expect(panel(page).getByLabel("Side 2 length")).toHaveValue("40");
  await panel(page).getByRole("button", { name: "Apply" }).click();
  await expect(panel(page).locator("[data-shelf-plot]")).toContainText("1,200.00 m²");
  const { outline } = await storedPlot(page);
  const corners = [
    [0, 0],
    [30, 0],
    [30, 40],
    [0, 40],
  ];
  for (const [i, [x, y]] of corners.entries()) {
    expect(outline[i]?.[0]).toBeCloseTo(x ?? NaN, 6);
    expect(outline[i]?.[1]).toBeCloseTo(y ?? NaN, 6);
  }
  await expect(panel(page).locator(".rules-edge-length")).toHaveText([
    "30.000 m",
    "40.000 m",
    "30.000 m",
    "40.000 m",
  ]);
  await page.screenshot({ path: `${SCREENS}/panel-site-typed.png` });
});

test("fault 5: the first press after typing is not lost", async ({ page }) => {
  await openNew(page, "plot");
  await box(page, "Site").click();
  const road = panel(page).getByLabel("Side A: road width");
  await road.fill("12");
  // The press that leaves the box also chooses the role: both arrive.
  await panel(page).locator('[data-edge="0"]').getByRole("radio", { name: "Front" }).click();
  await expect(
    panel(page).locator('[data-edge="0"]').getByRole("radio", { name: "Front" }),
  ).toBeChecked();
  await expect(road).toHaveValue(/12/);
});

test("Rules: a bye-law added, its verdict, and the figures with their limits", async ({ page }) => {
  await openNew(page, "programme");
  await box(page, "Rules").click();
  await panel(page).getByLabel("Add a sheet from a file").setInputFiles(TEST_A);
  await panel(page).getByRole("button", { name: "Use TEST-A" }).click();
  await expect(panel(page).locator('.rules-sheet[data-sheet="TEST-A"]')).toHaveCount(1);
  await box(page, "Site").click();
  await panel(page).locator('[data-edge="0"]').getByRole("radio", { name: "Front" }).click();
  await box(page, "Rules").click();
  await expect(panel(page).locator("[data-verdict]")).toBeVisible();
  await expect(panel(page).locator('[data-panel="figures"], .figures').first()).toBeVisible();
  await page.screenshot({ path: `${SCREENS}/panel-rules-verdict.png` });
});

test("B0.26 F12, F14: too many floors are said, and why no floor area can be bought", async ({
  page,
}) => {
  // The prepared plot of 1,200 m², on a road of 6 m, and a house of 20 by 20 m on seven floors.
  await openNew(page, "plot");
  await useTool(page, "Box");
  await clickAt(page, [15, 20]);
  await useTool(page, "Select");
  const values = page.locator('[data-panel="parameters"]');
  for (const [name, value] of [
    ["Width", "20"],
    ["Depth", "20"],
    ["Floors", "7"],
  ] as const) {
    const at = values.getByLabel(name, { exact: true });
    await at.fill(value);
    await at.press("Enter");
    await expect(at).toHaveValue(new RegExp(`^${value}`));
  }
  await box(page, "Site").click();
  const road = panel(page).getByLabel("Side A: road width");
  await road.fill("6");
  await panel(page).locator('[data-edge="0"]').getByRole("radio", { name: "Front" }).click();
  await expect(road).toHaveValue(/^6/);
  await box(page, "Rules").click();
  // The shipped sheet for a house, as a person's own copy of it.
  const own = JSON.parse(readFileSync(SINGLE_HOUSE, "utf8")) as { header: { id: string } };
  own.header.id = "MY-HOUSE";
  await panel(page)
    .getByLabel("Add a sheet from a file")
    .setInputFiles({
      name: "my-house.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(own)),
    });
  await panel(page).getByRole("button", { name: "Use MY-HOUSE" }).click();
  await panel(page).getByLabel("The project's development authority").fill("Test authority");
  await panel(page).getByRole("button", { name: "Use for this authority" }).click();
  await expect(panel(page).locator('[data-storeys="over"]')).toHaveText(
    "An element has 7 floors, and 3 are allowed beside a stilt floor (clause 4.1.1).",
  );
  await expect(panel(page).locator("[data-not-met]")).toContainText("cannot be bought here");
  await expect(panel(page).locator("[data-not-met]")).toContainText("the road is 6 m");
  await expect(panel(page).locator("[data-verdict]")).toContainText("More floors than allowed");
  await panel(page).locator('[data-storeys="over"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SCREENS}/panel-rules-floors.png` });
});

test("B0.26 F36: a bye-law handed in is researched, and what was found is stored and used", async ({
  page,
}) => {
  await openNew(page, "programme");
  await box(page, "Rules").click();
  const start = panel(page).getByRole("button", { name: "Start research" });
  await start.click();
  await expect(panel(page)).toContainText("Type the state, the city and the building category.");
  await panel(page).getByLabel("State", { exact: true }).fill("Test State");
  await panel(page).getByLabel("City", { exact: true }).fill("Test City");
  await panel(page).getByLabel("Building category").fill("Residential");
  const law = "4.1 The front setback shall be 6 m for every plot.";
  const hand = panel(page).getByLabel(/^Hand in/);
  await hand.setInputFiles({ name: "law.txt", mimeType: "text/plain", buffer: Buffer.from(law) });
  const named = panel(page).locator("[data-research-document]");
  await expect(named).toContainText("law.txt");
  // Taken back, and handed in again.
  await panel(page).getByRole("button", { name: "Without a document" }).click();
  await expect(named).toHaveCount(0);
  await hand.setInputFiles({ name: "law.txt", mimeType: "text/plain", buffer: Buffer.from(law) });
  await start.click();
  const report = panel(page).locator("[data-research-report]");
  await expect(report).toContainText("Values found with a checked source", { timeout: 60_000 });
  // The test model answers the first topic alone.
  await expect(report.locator("[data-nothing-for]")).toHaveCount(3);
  await report.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SCREENS}/panel-rules-research.png` });
  await report.getByRole("button", { name: "Store in your library" }).click();
  await expect(report).toContainText("Stored in your library.");
  await expect(panel(page).getByRole("button", { name: /^Use RESEARCH-/ })).toBeVisible();
});

test("Views, Layers and Activity do their real work", async ({ page }) => {
  await openNew(page, "programme");
  await box(page, "Layers").click();
  const eye = panel(page).getByRole("button", { name: "Show Elements" });
  await eye.click();
  const plan = page.locator("[data-plan]");
  await expect(plan).not.toHaveAttribute("data-shown", /"blocks"/);
  await eye.click();
  await expect(plan).toHaveAttribute("data-shown", /"blocks"/);
  await box(page, "Views").click();
  await panel(page).getByRole("button", { name: "Whole project" }).click();
  await expect(page.locator('[data-window="3d"]')).toBeVisible();
  await box(page, "Activity").click();
  await expect(panel(page).locator(".action-entry").first()).toBeVisible();
});

test("Issues and Reports: look now, and a report that is made", async ({ page }) => {
  test.setTimeout(120_000);
  await openNew(page, "programme");
  await box(page, "Issues").click();
  await panel(page).getByRole("button", { name: "Look now" }).click();
  await expect(panel(page)).not.toContainText("Not looked at yet", { timeout: 30_000 });
  await box(page, "Reports").click();
  await panel(page).getByRole("button", { name: "Make report" }).click();
  await expect(panel(page).locator("[data-report]")).toHaveCount(1);
});

/** The controls of the open panel by name; a grey one with its phase or its reason. */
const listed = (page: Page) =>
  page.evaluate(() => {
    const body = document.querySelector('[data-panel="left"] .shelf-body:not([hidden])');
    const all = body?.querySelectorAll<HTMLElement>(
      "button, input, select, textarea, summary, [role='radio'], [role='tab']",
    );
    return [...(all ?? [])]
      .filter((e) => e.getClientRects().length > 0)
      .map((e) => ({
        name: (e.getAttribute("aria-label") ?? e.closest("label")?.textContent ?? e.textContent)
          .replace(/\s+/g, " ")
          .trim(),
        grey: e.getAttribute("aria-disabled") === "true",
        phase: e.dataset.phase ?? "",
      }));
  });

/** Where the work of each control is tested: the file, and words that stand in it. The contents
 * of the panels are the ones of the present screen, so the tests of those hold here too. */
const HERE = "screens/new-panels.spec.ts";
const SIDES = "screens/new-sides.spec.ts";
const PARAMETERS = "screens/new-parameters.spec.ts";
const VIEWS = "screens/new-views.spec.ts";
const TESTED: Record<string, [name: RegExp, file: string, words: string][]> = {
  Site: [
    [
      /^(Front|Side|Rear)$|: road width$/,
      "tools/rules.spec.ts",
      "a road width typed and then a role chosen",
    ],
    [/^(Built-up area|Non-built-up area|Not known)$|^Circle rate/, HERE, "the facts of the site"],
    [/^(Set|Change|Search): |^Project information/, HERE, "each line of the place opens its form"],
    [/^Parameters of (the plot|Side [A-Z]+)$/, PARAMETERS, "Parameters of Side B"],
    [/^Side [A-Z]+: work it out again$/, SIDES, "work it out again"],
    [/^(Split here|Join them|By the rule)$/, SIDES, "Split here"],
    [/^Understood$/, SIDES, "told of it once"],
  ],
  Views: [
    [/^Search views$/, HERE, "a search in Views"],
    [
      /^(Plans|3D|Elevations and sections|Tables|Sheets and linked files)$/,
      HERE,
      "a heading in Views",
    ],
    [/^Ground$/, HERE, "each level opens its plan"],
    [/^Parameters of /, PARAMETERS, "and its level"],
    [/^(Whole project|Plan and 3D side by side)$/, HERE, "Whole project"],
    [/^(Area schedule|Room list|Area targets|Adjacency matrix)$/, HERE, "each table opens"],
    // B0.28.
    [/^Draw an elevation line$|^Draw a section line$/, VIEWS, "Draw a section line"],
    [/^(Site plan|Whole site)$/, VIEWS, "every plan, elevation and side of 3D"],
    [/^Side elevation [A-D]$/, VIEWS, "every plan, elevation and side of 3D"],
    [/^Settings of /, VIEWS, "each setting of a plan is its own"],
  ],
  Layers: [
    [/^(Solo|Set|All)$|^Collapse |^Show /, "tools/views.spec.ts", "Layers show and hide"],
    [/./, "tools/views.spec.ts", "Solo shows only the chosen layer"],
  ],
  Elements: [
    [/^Needs input$/, "tools/elements-table.spec.ts", "Needs input"],
    [/^Parameters of /, PARAMETERS, "a row of the list of elements"],
    // The fields of each row, "House: Width".
    [/^[^:]+: [^:]+$/, "tools/elements-table.spec.ts", "answer, edit and undo in the table"],
  ],
  Rooms: [
    [
      /^(Area targets|Room list|Area schedule|Adjacency matrix)$/,
      "tools/programme.spec.ts",
      "Adjacency matrix",
    ],
    [/^Template|^Use template$|^Start empty$/, "tools/programme.spec.ts", "Use template"],
    [/^Show these tables in a window$/, HERE, "in a window"],
  ],
  Rules: [
    [/^Figures$/, HERE, "folds the figures"],
    [/^Limits from the rule sheet$/, "screens/controls.spec.ts", '"figures.limits"'],
    [
      /^Use a sheet of your own$|^Add a sheet from a file$/,
      "tools/rules.spec.ts",
      "Add a sheet from a file",
    ],
    [/./, "tools/rules.spec.ts", "Choose the bye-law"],
  ],
  Issues: [
    [/^(Issues|Ready to submit|Repairs|Look now)$/, "screens/issues.spec.ts", "Ready to submit"],
  ],
  Reports: [[/^Make report$/, "tools/reports.spec.ts", "Make report"]],
  Library: [],
  Activity: [[/./, "screens/command-line.spec.ts", "selects on click"]],
};

test("V22: every control of every panel is tested by name, or grey with its phase", async ({
  page,
}) => {
  await openNew(page, "programme");
  const missing: string[] = [];
  for (const name of PANELS) {
    await box(page, name).click();
    const body = panel(page).locator(".shelf-body:not([hidden])");
    await expect(body).not.toBeEmpty();
    if (name === "Rooms") await expect(body.getByLabel("Template")).toBeVisible();
    // The list comes from the server.
    if (name === "Elements") await expect(body.locator("[data-cell]").first()).toBeVisible();
    // So do the bye-laws: what is listed before they are read lacks their controls.
    if (name === "Rules") await bylawsRead(page);
    const before = await names(page);
    for (const c of await listed(page)) {
      if (c.grey) {
        if (c.phase === "") missing.push(`${name}: ${c.name} is grey without a phase`);
        continue;
      }
      const where = (TESTED[name] ?? []).find(([is]) => is.test(c.name));
      if (where === undefined) missing.push(`${name}: ${c.name} has no test`);
      else {
        const file = readFileSync(new URL(`../${where[1]}`, import.meta.url), "utf8");
        const own =
          where[1] === HERE ? file.slice(file.indexOf("/* The tests named above */")) : file;
        if (!own.includes(where[2])) missing.push(`${name}: ${c.name}: "${where[2]}" is not there`);
      }
    }
    // A grey control does nothing.
    for (const grey of await body.locator('button[aria-disabled="true"]').all()) {
      await grey.click({ force: true });
    }
    await expect(panel(page)).toHaveAttribute("aria-label", name);
    expect(await names(page)).toEqual(before);
  }
  expect(missing).toEqual([]);
});

/* The tests named above */

test("Site: the facts of the site are set, and each line of the place opens its form", async ({
  page,
}) => {
  await openNew(page, "programme");
  await box(page, "Site").click();
  const before = await names(page);
  await panel(page).getByRole("radio", { name: "Non-built-up area" }).click();
  await expect.poll(() => names(page)).toEqual([...before, "rules.set_facts"]);
  const rate = panel(page).getByLabel(/^Circle rate/);
  await rate.fill("40000");
  await rate.press("Enter");
  await expect.poll(() => names(page)).toEqual([...before, "rules.set_facts", "rules.set_facts"]);
  // North comes after the pin: the core keeps both in one place.
  await panel(page).getByRole("button", { name: "Set: Pin" }).click();
  await panel(page).getByLabel("Latitude").fill("26.85");
  await panel(page).getByLabel("Longitude").fill("80.95");
  await panel(page).getByRole("button", { name: "Set the pin" }).click();
  await expect(panel(page).locator('[data-site-line="pin"]')).toContainText("26.85");
  for (const line of ["Change: Pin", "Change: North", "Search: Address"]) {
    await panel(page).getByRole("button", { name: line }).click();
    const form = panel(page).locator("[data-site-form]");
    await expect(form).toBeVisible();
    await form.getByRole("button", { name: /^Leave / }).click();
    await expect(form).toHaveCount(0);
    await expect(panel(page)).toBeVisible();
  }
  const info = panel(page).getByRole("button", { name: "Project information and units" });
  await info.click();
  await expect(info).toHaveAttribute("aria-expanded", "true");
  await expect(panel(page).getByLabel("Digit grouping")).toBeVisible();
  const typed = panel(page).locator(".fold-body").last().getByRole("textbox").first();
  await typed.fill("Half typed");
  await info.click();
  await expect(typed).toBeHidden();
  await info.click();
  await expect(typed).toHaveValue("Half typed");
});

test("Views: a search in Views, a heading in Views, each level opens its plan, each table opens", async ({
  page,
}) => {
  await openNew(page, "block-three-floors");
  await box(page, "Views").click();
  const body = panel(page).locator('[data-shelf="views"]');
  const search = body.getByRole("searchbox", { name: "Search views" });
  await search.fill("whole");
  await expect(body.getByRole("button", { name: "Whole project" })).toBeVisible();
  await expect(body.getByRole("button", { name: "Area schedule" })).toHaveCount(0);
  await search.fill("");
  const plans = body.getByRole("button", { name: "Plans", exact: true });
  const levels = body
    .locator("section")
    .filter({ has: page.getByRole("button", { name: "Plans", exact: true }) })
    .locator(".shelf-row");
  await expect(levels).toHaveCount(3);
  await plans.click();
  await expect(levels.first()).toBeHidden();
  await plans.click();
  const last = levels.last();
  const word = ((await last.textContent()) ?? "").trim();
  await last.click();
  await expect(page.locator('[data-window="plan"]')).toHaveAttribute("aria-label", `Plan, ${word}`);
  await expect(last).toHaveAttribute("aria-current", "page");
  await body.getByRole("button", { name: "Plan and 3D side by side" }).click();
  await expect(page.locator("[data-window]")).toHaveCount(2);
  for (const table of ["Area schedule", "Room list", "Area targets", "Adjacency matrix"]) {
    if (await panel(page).isHidden()) await box(page, "Views").click();
    if ((await panel(page).getAttribute("aria-label")) !== "Views")
      await box(page, "Views").click();
    await body.getByRole("button", { name: table }).click();
    await expect(page.getByRole("tab", { name: table, selected: true }).first()).toBeVisible();
  }
});

test("Rooms in a window, and Rules folds the figures", async ({ page }) => {
  await openNew(page, "programme");
  await box(page, "Rooms").click();
  await panel(page).getByRole("tab", { name: "Room list" }).click();
  await panel(page).getByRole("button", { name: "Show these tables in a window" }).click();
  await expect(panel(page)).toBeHidden();
  await expect(
    page
      .locator('[data-panel="programme"]')
      .getByRole("tab", { name: "Room list", selected: true }),
  ).toBeVisible();
  await box(page, "Rules").click();
  const figures = panel(page).getByRole("button", { name: "Figures", exact: true });
  await expect(panel(page)).toContainText("Coverage");
  await bylawsRead(page);
  await figures.click();
  await expect(figures).toHaveAttribute("aria-expanded", "false");
});
