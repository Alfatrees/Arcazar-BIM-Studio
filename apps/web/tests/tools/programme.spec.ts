/**
 * B0.12 module E, `web.programme`: the Programme panel (checks V17 and V18).
 *
 * V17: the 3-bedroom house template shows the totals worked by hand in the B0.12 log (carpet
 * 86.67 + 82.53 = 169.20 m², circulation 10% = 16.92 m², gross 186.12 m², balcony 4.50 m²
 * outdoor) in the project's units; a changed count and a changed relationship each send one
 * command, and undo restores the state before it.
 *
 * V18: a fault planted in the panel shows "This panel stopped working" with the error and
 * Report while the ribbon and the plan respond; switched off for the session, the Program tools
 * are not shown and the rest works.
 *
 * B0.18 V12 (R13): the architect's own rooms on screen. Start empty, Add room three times with
 * the rows of V4 (Puja room 6.5 m² × 1, Study 12 m² × 2, Store 4 m² × 1), edit Store to 5 m²,
 * remove Study, Undo once. Required areas come from the core: area × count, so 6.5, 24.0
 * (12 × 2) and 4.0 m², then Store 5.0 (5 × 1). Each change adds exactly one command.
 * B0.18 (R32, D-119 item 4): V17's two undos are made with the Undo button, not the page link.
 */
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Entry } from "../../src/state/generated/core-api.js";
import { ask, blockOnScreen, clickAt, openPlan, openPrepared, selected } from "../canvas.js";
import { createProject, inStep, linkReady, signIn, signInPage } from "../session.js";
import { bothWindows, chooseTheme, SCREENS, showPlanned } from "../workspace.js";

const panel = (page: Page) => page.locator('[data-panel="programme"]');

async function commandNames(page: Page): Promise<string[]> {
  const history = await ask<Entry[]>(page, "history", { from: 1, limit: 1000 });
  return history.filter((e) => e.kind === "command").map((e) => e.command?.name ?? "");
}

async function open(page: Page, name: string) {
  const who = await signIn(page.request);
  const project = await createProject(page.request, who, name);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInPage(page, who);
  await page.goto(`/projects/${project}`);
  await linkReady(page);
  await inStep(page);
}

/** Opens a Program tool from the Concept tab, through its group's pop-up when it is folded. */
async function programTool(page: Page, name: string) {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  const id = `concept.program.${name.toLowerCase().replaceAll(" ", "-")}`;
  const onBar = page.locator(`[data-bar="tools"] [data-control="${id}"]`);
  if ((await onBar.count()) === 0) {
    await page.getByRole("button", { name: "All Program tools" }).click();
    await page.getByRole("dialog").locator(`[data-control="${id}"]`).click();
  } else {
    await onBar.click();
  }
}

async function useHouseTemplate(page: Page) {
  await programTool(page, "Area schedule");
  await panel(page).getByLabel("Template").selectOption("house-3bed");
  const before = await commandNames(page);
  await panel(page).getByRole("button", { name: "Use template" }).click();
  await expect.poll(() => commandNames(page)).toEqual([...before, "programme.set"]);
  await inStep(page);
}

test("V17: the house template's totals, a count and a relationship by one command each, undone", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await open(page, "Programme V17");
  await useHouseTemplate(page);
  const p = panel(page);
  await expect(p.locator('[data-total="carpet"]')).toHaveText("169.20 m²");
  await expect(p.locator('[data-total="circulation"]')).toHaveText("16.92 m²");
  await expect(p.locator('[data-total="gross"]')).toHaveText("186.12 m²");
  await expect(p.locator('[data-total="outdoor"]')).toHaveText("4.50 m²");
  await page.screenshot({ path: `${SCREENS}/b0-12-programme-schedule.png` });

  // A count: the ground-floor bedroom row from 1 to 2, one programme.set; undo restores.
  await programTool(page, "Room list");
  const project = async () =>
    JSON.stringify((await ask<{ programme?: unknown }>(page, "project")).programme);
  const before = await project();
  const names = await commandNames(page);
  const count = p.getByLabel("Bedroom, ground: count");
  await count.fill("2");
  await count.press("Enter");
  await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
  await expect.poll(project).not.toEqual(before);
  await page.screenshot({ path: `${SCREENS}/b0-12-programme-rooms.png` });
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(project).toEqual(before);

  // A relationship: dining and kitchen from adjacent to apart, one adjacency.set; undo restores.
  await programTool(page, "Adjacency matrix");
  // The matrix lists types in the programme's order: dining (row 3) before kitchen (row 4).
  const cell = p.getByLabel("Dining and Kitchen");
  await expect(cell).toHaveValue("adjacent");
  const names2 = await commandNames(page);
  await cell.selectOption("apart");
  await expect.poll(() => commandNames(page)).toEqual([...names2, "adjacency.set"]);
  await expect(cell).toHaveValue("apart");
  await page.screenshot({ path: `${SCREENS}/b0-12-programme-matrix.png` });
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(cell).toHaveValue("adjacent");

  // Area targets: each row's target, and the area drawn for its type (none drawn yet).
  await programTool(page, "Area targets");
  await expect(p.locator('[data-target-row="0"] [data-target]')).toHaveText("5.67 m²");
  await expect(p.locator('[data-target-row="0"] [data-drawn]')).toHaveText("0.00 m²");
  await page.screenshot({ path: `${SCREENS}/b0-12-programme-targets.png` });
});

/** Adds one own room through the Room list's "Add room" form. */
async function addRoom(page: Page, name: string, type: string, area: string, count: string) {
  const p = panel(page);
  await p.getByLabel("New room: name").fill(name);
  await p.getByLabel("New room: space type").selectOption(type);
  await p.getByLabel("New room: area").fill(area);
  await p.getByLabel("New room: count").fill(count);
  await p.getByRole("button", { name: "Add room", exact: true }).click();
}

test("V12: own rooms added, edited and removed on screen, one command each, undone", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await open(page, "Programme V12");
  const p = panel(page);
  const required = (name: string) => p.locator(`[data-own-row="${name}"] [data-required]`);

  // Start empty: one programme.set, and the Room list offers Add room with no rows.
  await programTool(page, "Area schedule");
  let names = await commandNames(page);
  await p.getByRole("button", { name: "Start empty", exact: true }).click();
  await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
  await programTool(page, "Room list");
  await expect(p.locator("[data-own-row]")).toHaveCount(0);

  // Add room ×3, the rows of V4: one programme.set each.
  for (const [name, type, area, count] of [
    ["Puja room", "puja_room", "6.5", "1"],
    ["Study", "study", "12", "2"],
    ["Store", "store", "4", "1"],
  ] as const) {
    names = await commandNames(page);
    await addRoom(page, name, type, area, count);
    await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
    await expect(p.locator(`[data-own-row="${name}"]`)).toHaveCount(1);
  }
  await inStep(page);
  // Required: area × count (6.5 × 1, 12 × 2, 4 × 1).
  await expect(required("Puja room")).toHaveText("6.50 m²");
  await expect(required("Study")).toHaveText("24.00 m²");
  await expect(required("Store")).toHaveText("4.00 m²");
  await page.screenshot({ path: `${SCREENS}/b0-18-programme-own-rooms.png` });

  // The totals show the three own rows with the same required areas.
  await programTool(page, "Area schedule");
  const totalsRow = (name: string) => p.locator(`[data-schedule-row="${name}"]`);
  await expect(totalsRow("Puja room").locator("[data-row-area]")).toHaveText("6.50 m²");
  await expect(totalsRow("Study").locator("[data-row-area]")).toHaveText("24.00 m²");
  await expect(totalsRow("Store").locator("[data-row-area]")).toHaveText("4.00 m²");
  await page.screenshot({ path: `${SCREENS}/b0-18-programme-own-totals.png` });

  // Edit Store to 5 m²: one programme.set; Store requires 5.0 (5 × 1).
  await programTool(page, "Room list");
  names = await commandNames(page);
  const storeArea = p.getByLabel("Store: area");
  await storeArea.fill("5");
  await storeArea.press("Enter");
  await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
  await expect(required("Store")).toHaveText("5.00 m²");

  // Remove Study: one programme.set; Study is gone.
  names = await commandNames(page);
  await p.getByRole("button", { name: "Remove Study", exact: true }).click();
  await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
  await expect(p.locator('[data-own-row="Study"]')).toHaveCount(0);
  await expect(p.locator("[data-own-row]")).toHaveCount(2);

  // Undo once, with the Undo button: no new command; Study is back with 24.0 m².
  names = await commandNames(page);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(required("Study")).toHaveText("24.00 m²");
  await expect(required("Store")).toHaveText("5.00 m²");
  expect(await commandNames(page)).toEqual(names);
  await page.screenshot({ path: `${SCREENS}/b0-18-programme-own-undo.png` });
});

test("V12: a second own room of the same name and type is refused beside the form", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await open(page, "Programme V12 twice");
  const p = panel(page);
  await programTool(page, "Area schedule");
  await p.getByRole("button", { name: "Start empty", exact: true }).click();
  await programTool(page, "Room list");
  let names = await commandNames(page);
  await addRoom(page, "Study", "study", "12", "1");
  await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
  names = await commandNames(page);
  await addRoom(page, "Study", "study", "9", "1");
  // D-130: the core's message, shown beside the form; nothing is added.
  await expect(p.locator('[data-room-error="new"]')).toContainText(
    "There is already a room named Study of type Study or home office in the programme",
  );
  await expect(p.locator("[data-own-row]")).toHaveCount(1);
  expect(await commandNames(page)).toEqual(names);
});

/** Starts an empty programme on screen and opens the Room list. */
async function startEmpty(page: Page) {
  await programTool(page, "Area schedule");
  const names = await commandNames(page);
  await panel(page).getByRole("button", { name: "Start empty", exact: true }).click();
  await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
  await programTool(page, "Room list");
}

test("V12: a count that is not a whole number of 1 or more is refused on screen, nothing sent", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await open(page, "Programme V12 count");
  const p = panel(page);
  await startEmpty(page);
  let names = await commandNames(page);
  await addRoom(page, "Store", "store", "4", "1");
  await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
  names = await commandNames(page);
  const words = "Give a count of 1 or more, as a whole number.";
  for (const count of ["", "two", "-1", "2.5"]) {
    // Add room: the words under the form; no command; still one row.
    await addRoom(page, "Study", "study", "12", count);
    await expect(p.locator('[data-room-error="new"]')).toHaveText(words);
    await expect(p.locator("[data-own-row]")).toHaveCount(1);
    // The count in place: the words beside the row; the count shown is unchanged.
    const inPlace = p.getByLabel("Store: count");
    await inPlace.fill(count);
    await inPlace.press("Enter");
    await expect(p.locator('[data-room-error="0"]')).toHaveText(words);
    await expect(inPlace).toHaveValue("1");
    expect(await commandNames(page)).toEqual(names);
  }
  await expect(p.locator('[data-own-row="Store"] [data-required]')).toHaveText("4.00 m²");
});

test("V12: a double-click on Add room sends one command and adds one row", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, "Programme V12 twice quickly");
  const p = panel(page);
  await startEmpty(page);
  const names = await commandNames(page);
  await p.getByLabel("New room: name").fill("Study");
  await p.getByLabel("New room: space type").selectOption("study");
  await p.getByLabel("New room: area").fill("12");
  await p.getByLabel("New room: count").fill("1");
  await p.getByRole("button", { name: "Add room", exact: true }).dblclick();
  await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
  await inStep(page);
  await expect(p.locator("[data-own-row]")).toHaveCount(1);
  // Nothing else arrives later.
  await page.waitForTimeout(500);
  expect(await commandNames(page)).toEqual([...names, "programme.set"]);
  await expect(p.locator("[data-own-row]")).toHaveCount(1);
});

test("V12: a refusal beside a row is cleared when the programme changes", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, "Programme V12 refusal");
  const p = panel(page);
  await startEmpty(page);
  for (const [name, type, area] of [
    ["Puja room", "puja_room", "6.5"],
    ["Store", "store", "4"],
  ] as const) {
    const names = await commandNames(page);
    await addRoom(page, name, type, area, "1");
    await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
  }
  // Puja room removed: Store is row 1.
  let names = await commandNames(page);
  await p.getByRole("button", { name: "Remove Puja room", exact: true }).click();
  await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
  await expect(p.locator("[data-own-row]")).toHaveCount(1);
  // Store given an area of 0: the core's refusal beside Store (row 1).
  const area = p.getByLabel("Store: area");
  await area.fill("0");
  await area.press("Enter");
  await expect(p.locator('[data-room-error="0"]')).toContainText("area above 0");
  // Undo: Puja room is back as row 1, and the refusal is not left beside it.
  names = await commandNames(page);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(p.locator("[data-own-row]")).toHaveCount(2);
  await expect(p.locator('[data-room-row="0"]')).toHaveAttribute("data-own-row", "Puja room");
  await expect(p.locator("[data-room-error]")).toHaveCount(0);
  expect(await commandNames(page)).toEqual(names);
});

test("V18: a fault in the panel stays in the panel; switched off, the Program tools are gone", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    sessionStorage.setItem("arcazar.plant", "web.programme.panel");
  });
  await open(page, "Programme V18");
  await programTool(page, "Area schedule");
  const fault = panel(page).locator('[data-fault="web.programme.failed"]');
  await expect(fault).toContainText("This panel stopped working");
  await expect(fault).toContainText("A fault planted by a test.");
  await showPlanned(page);
  await expect(fault.getByRole("button", { name: "Report" })).toBeVisible();
  await page.screenshot({ path: `${SCREENS}/b0-12-programme-fault.png` });
  // The ribbon and the panels still respond: the Figures panel closes from View > Panels.
  // B0.18 (D-125 item 3): Figures starts closed, so it is opened from its button first.
  await page.getByRole("button", { name: "Figures panel" }).click();
  await expect(page.locator('[data-panel="figures"]')).toBeVisible();
  await page.getByRole("tab", { name: "View", exact: true }).click();
  await page.locator('[data-control="view.panels.figures"]').first().click();
  await expect(page.locator('[data-panel="figures"]')).toHaveCount(0);

  // Switched off for the session: the Program tools are not shown, the rest works.
  await page.evaluate(() => {
    sessionStorage.setItem("arcazar.plant", "");
    sessionStorage.setItem("arcazar.off", "web.programme");
  });
  await page.reload();
  await linkReady(page);
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  await expect(page.locator('[data-control^="concept.program."]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "All Program tools" })).toHaveCount(0);
  await expect(panel(page)).toHaveCount(0);
  await expect(page.locator('[data-control="concept.sketch.box"]')).toBeVisible();
  // The reload shows the layout a new person gets, Figures closed (B0.18, D-125 item 3); the
  // button still opens it and closes it.
  await expect(page.locator('[data-panel="figures"]')).toHaveCount(0);
  await page.getByRole("tab", { name: "View", exact: true }).click();
  await page.locator('[data-control="view.panels.figures"]').first().click();
  await expect(page.locator('[data-panel="figures"]')).toBeVisible();
  await page.locator('[data-control="view.panels.figures"]').first().click();
  await expect(page.locator('[data-panel="figures"]')).toHaveCount(0);
});

test("T22: an area typed in place and left by a click is kept as Enter keeps it; Escape cancels", async ({
  page,
}) => {
  // Review of the B5 repair: a cell of the Room list dropped what was typed when it was left.
  // It now behaves as the Properties fields do (pull request 111).
  test.setTimeout(90_000);
  await open(page, "Programme T22 leave");
  const p = panel(page);
  const required = p.locator('[data-own-row="Store"] [data-required]');
  const away = p.locator("thead").first();
  await startEmpty(page);
  let names = await commandNames(page);
  await addRoom(page, "Store", "store", "4", "1");
  await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
  const area = p.getByLabel("Store: area");

  // Typed and left by a click: one programme.set; Store requires 5 m² (5 × 1).
  names = await commandNames(page);
  await area.fill("5");
  await away.click();
  await expect(area).not.toBeFocused();
  await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
  await expect(required).toHaveText("5.00 m²");

  // Left with the value as shown: nothing. Escape: the shown value comes back, and leaving
  // afterwards sends nothing.
  const shown = await area.inputValue();
  await area.click();
  await away.click();
  await area.fill("7");
  await area.press("Escape");
  await expect(area).toHaveValue(shown);
  await away.click();
  // Enter, then a click away: sent once. Store requires 6 m² (6 × 1).
  await area.fill("6");
  await area.press("Enter");
  await away.click();
  await expect(required).toHaveText("6.00 m²");
  await page.waitForTimeout(1_000);
  // Two commands since the add: one for 5 and one for 6.
  expect(await commandNames(page)).toEqual([...names, "programme.set", "programme.set"]);
  await expect(required).toHaveText("6.00 m²");
});

// B0.18 T22, fault F7 of Claude's try-out (D-121 item 4): the Programme panel floated over both
// windows, and its Room list over nearly all the 3D window. By the owner's decision (D-130, F7)
// the Programme opens as a view, a tab like "Plan: Ground", in the 3D window's place, at full
// width; closing its tab brings the 3D window back. With Two windows side by side none of it lies
// over the plan or the left dock, and every tab and button stays visible and can be clicked.

/** The points of an element, its centre and its corners moved 2 px inwards, where
 * `elementFromPoint` finds something other than the element or one of its parts. */
async function coveredPoints(target: Locator): Promise<string[]> {
  return target.evaluate((el) => {
    const b = el.getBoundingClientRect();
    const points: [string, number, number][] = [
      ["centre", b.left + b.width / 2, b.top + b.height / 2],
      ["top left", b.left + 2, b.top + 2],
      ["top right", b.right - 2, b.top + 2],
      ["bottom left", b.left + 2, b.bottom - 2],
      ["bottom right", b.right - 2, b.bottom - 2],
    ];
    return points
      .filter(([, x, y]) => {
        const hit = document.elementFromPoint(x, y);
        return hit === null || !el.contains(hit);
      })
      .map(([name, x, y]) => {
        const hit = document.elementFromPoint(x, y);
        const by = hit?.closest("[data-panel]")?.getAttribute("data-panel") ?? hit?.tagName;
        return `${name} under ${String(by)}`;
      });
  });
}

const overlap = (
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) => {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};

for (const [width, height] of [
  [1440, 900],
  [1366, 768],
] as const) {
  test(`F7: the Programme opens in the 3D window's place, clear of the plan and the left dock, and closing it brings the 3D window back, at ${String(width)} by ${String(height)}`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await open(page, `Programme F7 ${String(width)}`);
    await page.setViewportSize({ width, height });
    await bothWindows(page);
    const bar = page.locator('[data-bar="status"]');
    await expect(bar.getByRole("button", { name: "Two windows side by side" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const three = page.locator('[data-window="3d"]');
    await expect(three.locator("[data-view3d][data-ready]")).toBeVisible();
    const plan = page.locator('[data-window="plan"]');
    const left = page.locator('section[data-panel="left"]');
    const p = panel(page);
    const viewTabs = bar.getByRole("tablist", { name: "Open views" });
    const rect = async (l: Locator) => {
      const b = await l.boundingBox();
      if (b === null) throw new Error("not on screen");
      return b;
    };
    await useHouseTemplate(page);
    for (const tool of ["Area schedule", "Room list", "Area targets", "Adjacency matrix"]) {
      await programTool(page, tool);
      await expect(p.getByRole("tab", { name: tool })).toHaveAttribute("aria-selected", "true");
      // A view, as "Plan: Ground" is: its tab in the status bar, chosen; the 3D window gives
      // way to it while the plan stays.
      await expect(viewTabs.getByRole("tab", { name: "Programme" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(three).toHaveCount(0);
      await expect(plan).toBeVisible();
      const box = await rect(p);
      // No part of it lies over the plan window or the left dock: 0 px².
      expect.soft(overlap(box, await rect(plan)), `${tool} over the plan`).toBe(0);
      expect.soft(overlap(box, await rect(left)), `${tool} over the left dock`).toBe(0);
      // Each of its tabs, each tab of the left dock, the dock's minimise and close, and the
      // Programme's own close (its view tab's) is wholly visible.
      const controls: [string, Locator][] = [
        ...(await p.getByRole("tablist", { name: "Programme panel" }).getByRole("tab").all()).map(
          (b, i): [string, Locator] => [`Programme tab ${String(i + 1)}`, b],
        ),
        ...(await left.getByRole("tablist", { name: "Left panel" }).getByRole("tab").all()).map(
          (b, i): [string, Locator] => [`left dock tab ${String(i + 1)}`, b],
        ),
        ["left dock minimise", left.getByRole("button", { name: /^Minimise / })],
        ["left dock close", left.getByRole("button", { name: /^Close / })],
        ["Programme close", page.getByRole("button", { name: "Close Programme" })],
      ];
      expect(controls.length).toBe(4 + 3 + 2 + 1);
      for (const [name, c] of controls) {
        expect.soft(await coveredPoints(c), `${tool}: ${name}`).toEqual([]);
      }
      // Scrolled to its foot, its last control is clear of the Arcazar AI panel, which lies over
      // the lower right of this window as it does over the 3D window.
      if (tool === "Room list") {
        await p.locator(".panel-body").evaluate((b) => {
          b.scrollTop = b.scrollHeight;
        });
        const add = p.getByRole("button", { name: "Add room", exact: true });
        expect.soft(await coveredPoints(add), "Add room, scrolled to the foot").toEqual([]);
      }
      if (test.info().errors.length > 0) return;
      for (const [, c] of controls) await c.click({ trial: true, timeout: 2000 });
      await page.screenshot({
        path: `${SCREENS}/T22-F7-${String(width)}x${String(height)}-${tool.replaceAll(" ", "-")}.png`,
      });
    }

    // In One window it fills the window, still clear of the left dock.
    await bar.getByRole("button", { name: "One window" }).click();
    await expect(plan).toHaveCount(0);
    expect(overlap(await rect(p), await rect(left)), "One window: over the left dock").toBe(0);
    await page.screenshot({ path: `${SCREENS}/T22-F7-${String(width)}x${String(height)}-one.png` });
    await bar.getByRole("button", { name: "Two windows side by side" }).click();

    // Closed by its tab's close: the 3D window comes back beside the plan, ready.
    await page.getByRole("button", { name: "Close Programme" }).click();
    await expect(p).toHaveCount(0);
    await expect(viewTabs.getByRole("tab")).toHaveText(["Plan: Ground", "3D: South-east"]);
    await expect(three.locator("[data-view3d][data-ready]")).toBeVisible();
    await expect(plan).toBeVisible();
    await page.screenshot({
      path: `${SCREENS}/T22-F7-${String(width)}x${String(height)}-closed.png`,
    });
  });
}

/**
 * B0.18 T22, fault F17 of Claude's try-out (D-130): Area targets counts a room only against the
 * rows of its own storey. Set up on screen only: Concept > Box clicked at (15, 20) (10 by 10 m,
 * x 10 to 20, y 15 to 25) with Floors 2, Promote to > Block (levels Ground and Level 1); then
 * Architecture > Build > Rooms and areas on "Box, Ground", a Bedroom rectangle clicked from
 * (11, 16) to (14, 19): 3 × 3 = 9.00 m²; then the 3-bedroom house template. "Bedroom, ground"
 * shows 9.00 m² drawn; "Bedroom, first" shows 0.00 m², where the type alone gave 9.00 m².
 */
async function bedroomOnGround(page: Page, floors: number) {
  await openPlan(page, false);
  const block = await blockOnScreen(page, [15, 20], floors);
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Architecture", exact: true }).click();
  const onBar = page.locator(
    '[data-bar="tools"] [data-control="architecture.build.rooms-and-areas"]',
  );
  if ((await onBar.count()) === 0) {
    await page.getByRole("button", { name: "All Build tools" }).click();
    await page
      .getByRole("dialog")
      .locator('[data-control="architecture.build.rooms-and-areas"]')
      .click();
  } else {
    await onBar.click();
  }
  const options = page.locator("[data-plan] .plan-options");
  await options.getByLabel("Level").selectOption({ label: "Box, Ground" });
  await options.getByLabel("Shape").selectOption({ label: "Rectangle" });
  await options.getByLabel("Room type").selectOption("bedroom");
  const before = await commandNames(page);
  await clickAt(page, [11, 16]);
  await clickAt(page, [14, 19]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  await selected(page, block);
  await useHouseTemplate(page);
  await programTool(page, "Area targets");
}

const targetRow = (page: Page, name: string) =>
  panel(page).locator("tr", { has: page.getByRole("rowheader", { name, exact: true }) });

test("F17: a ground-floor bedroom counts against Bedroom, ground and not Bedroom, first", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await bedroomOnGround(page, 2);
  await expect(targetRow(page, "Bedroom, ground").locator("[data-drawn]")).toHaveText("9.00 m²");
  await expect(targetRow(page, "Bedroom, first").locator("[data-drawn]")).toHaveText("0.00 m²");
  await page.screenshot({ path: `${SCREENS}/b0-18-t22-f17-targets-by-storey.png` });
});

test("F17: with no first floor, its rows say so plainly", async ({ page }) => {
  test.setTimeout(120_000);
  // One floor: the block has Ground alone, so "Bedroom, first" has no storey to count.
  await bedroomOnGround(page, 1);
  await expect(targetRow(page, "Bedroom, ground").locator("[data-drawn]")).toHaveText("9.00 m²");
  await expect(targetRow(page, "Bedroom, first").locator("[data-drawn]")).toHaveText(
    "No first floor yet",
  );
  await page.screenshot({ path: `${SCREENS}/b0-18-t22-f17-no-first-floor.png` });
});

/**
 * B0.15 V5, V6, V10, V15: lists in and out, every value of a row, and the targets.
 *
 * The list, worked by hand: 1 sq ft is 0.09290304 m². Bedroom 2 × 12 = 24.00 m², Kitchen 9.00 m²,
 * Store 4.00 m². The planted row "Consult" has no space type, and "Pantry" no count.
 */
const LIST = [
  "Room,Space type,Nos,Area (sqm),Dept,Phase",
  "Kitchen,Kitchen,1,9,Service,1",
  "Bed room,Bedroom,2,12,Private / Upper,2",
  "Zzyzx,,1,6,Service,1",
  "Store,Store,,4,Service,1",
  "Total,,,99,,",
].join("\n");

/** Shows the Arcazar AI panel, where it is not shown. */
async function openAi(page: Page) {
  if ((await page.locator('[data-panel="ai"]').count()) === 0)
    await page.getByRole("button", { name: "Arcazar AI panel" }).click();
  await expect(page.locator('[data-panel="ai"]')).toBeVisible();
}

async function paste(page: Page, text: string) {
  const p = panel(page);
  await p.getByRole("button", { name: "Import a list" }).click();
  await p.getByLabel("Paste cells here").fill(text);
  await p.getByRole("button", { name: "Read these cells" }).click();
  await expect(p.getByRole("button", { name: /^Apply/ })).toBeVisible();
}

const programmeRows = async (page: Page) =>
  (await ask<{ programme?: { rows: Record<string, unknown>[] } }>(page, "project")).programme
    ?.rows ?? [];

test("B0.15 V5: a pasted list waits for answers, says what changes, and is one command and one undo", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page, "Programme B0.15 V5");
  const p = panel(page);
  // A drawn bedroom linked to nothing yet; the programme starts with a Kitchen and a Study.
  await startEmpty(page);
  await addRoom(page, "Kitchen", "kitchen", "8", "1");
  await expect(p.locator('[data-own-row="Kitchen"]')).toHaveCount(1);
  await inStep(page);
  await addRoom(page, "Study", "study", "10", "1");
  await expect(p.locator('[data-own-row="Study"]')).toHaveCount(1);
  await inStep(page);
  const before = await programmeRows(page);
  const names = await commandNames(page);

  // The server is sent nothing of the list: every request's body is looked at.
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.postData() ?? ""));
  await paste(page, LIST);
  await expect(p.locator("[data-waiting]")).toHaveCount(2);
  await expect(p.locator("[data-total-row='6']")).toContainText(
    "Not compared: 1 row above it had no area",
  );
  // Kitchen goes from 8 to 9 m²; Study is not in the list.
  await expect(p.locator('[data-change="changed"]')).toContainText("8.00 m² becomes 1 of 9.00 m²");
  await expect(p.locator('[data-change="removed"]')).toContainText("Study");
  await page.screenshot({ path: `${SCREENS}/b0-15-import.png` });

  // Apply leads to the first row that waits, and sends nothing.
  await p.getByRole("button", { name: /^Apply/ }).click();
  await expect(p.getByLabel("Row 4: space type")).toBeFocused();
  expect(await commandNames(page)).toEqual(names);
  await p.getByRole("button", { name: "Leave out row 4" }).click();
  await p.getByLabel("Row 5: count").fill("1");
  await p.getByLabel("Row 5: count").press("Enter");
  await expect(p.locator("[data-waiting]")).toHaveCount(0);
  await expect(p.getByRole("button", { name: /Row 4.*Put back/ })).toBeVisible();
  // 9 + 2 × 12 + 4 = 37, where the list says 99.
  await expect(p.locator("[data-total-row='6']")).toContainText(
    "says 99.00 m². Its rows add up to 37.00 m². Nothing was corrected.",
  );
  expect(sent.filter((b) => b.includes("Zzyzx"))).toEqual([]);

  await p.getByRole("button", { name: "Apply 3 rows" }).click();
  await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
  await expect(page.locator('[data-bar="status"]')).toContainText("3 rows applied");
  const rows = await programmeRows(page);
  expect(rows.map((r) => [r.name, r.type, r.count, r.size, r.unit])).toEqual([
    ["Kitchen", "kitchen", 1, { area: 9 }, "Service"],
    ["Bed room", "bedroom", 2, { area: 12 }, "Private / Upper"],
    ["Store", "store", 1, { area: 4 }, "Service"],
  ]);
  // Departments with their totals: Service 9 + 4, Private 24 with Upper inside it.
  const total = (d: string) => p.locator(`[data-department="${d}"] [data-department-total]`);
  await expect(total("Service")).toHaveText("13.00 m²");
  await expect(total("Private")).toHaveText("24.00 m²");
  await expect(total("Private / Upper")).toHaveText("24.00 m²");
  await page.screenshot({ path: `${SCREENS}/b0-15-departments.png` });
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(() => programmeRows(page)).toEqual(before);
});

test("B0.15 V3 and V8: a file is read, its columns chosen by hand, and saved and read back", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page, "Programme B0.15 file");
  const p = panel(page);
  await programTool(page, "Room list");
  const file = (name: string, text: string | Buffer) => ({
    name,
    mimeType: "application/octet-stream",
    buffer: Buffer.from(text as string),
  });
  // V2: the server is sent nothing of a file: every request's bytes are looked at.
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.postDataBuffer()?.toString("latin1") ?? ""));
  await p.getByRole("button", { name: "Import a list" }).click();
  const give = p.locator('input[type="file"]');
  await give.setInputFiles(file("own.csv", "Room,Nos,Area (sqm)\nQqfile,1,9\n"));
  await expect(p.getByLabel("Row 2: space type")).toBeVisible();
  await p.getByRole("button", { name: "Another list" }).click();
  // Not a list at all: refused in words, and the page goes on.
  await give.setInputFiles(file("broken.xlsx", "PK\u0003\u0004 nothing"));
  await expect(p.locator("[data-import-error]")).toBeVisible();
  // Headings nobody knows: the columns are chosen by hand.
  await give.setInputFiles(file("rooms.csv", "Alpha,Beta,Gamma\nKitchen,2,9\nStore,1,4\n"));
  await expect(p.locator("[data-import-error]")).toContainText("Choose which column");
  await p.getByLabel("Headings are in").selectOption("0");
  await p.locator('[data-import-column="0"]').selectOption("name");
  await p.locator('[data-import-column="1"]').selectOption("count");
  await p.locator('[data-import-column="2"]').selectOption("area");
  await p.getByRole("button", { name: "Apply 2 rows" }).click();
  await expect(p.locator("[data-room-row]")).toHaveCount(2);
  await inStep(page);
  expect(sent.length).toBeGreaterThan(0);
  expect(sent.filter((b) => b.includes("Qqfile") || b.includes("Alpha,Beta"))).toEqual([]);
  const rows = await programmeRows(page);
  expect(rows.map((r) => [r.type, r.count, r.size])).toEqual([
    ["kitchen", 2, { area: 9 }],
    ["store", 1, { area: 4 }],
  ]);
  for (const [button, name] of [
    ["Save as Excel", "programme.xlsx"],
    ["Save as CSV", "programme.csv"],
  ] as const) {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      p.getByRole("button", { name: button }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(name);
    await p.getByRole("button", { name: "Import a list" }).click();
    await give.setInputFiles(
      await download.path().then(async (path) => {
        const { readFile } = await import("node:fs/promises");
        return { name, mimeType: "application/octet-stream", buffer: await readFile(path) };
      }),
    );
    // The same programme: nothing is added, changed or removed.
    await expect(p.locator('[data-change="same"]')).toHaveText("2 rows as before");
    await expect(p.locator("[data-changes] li")).toHaveCount(1);
    await p.getByRole("button", { name: "Cancel" }).click();
  }
});

test("B0.15 V6: every value of a row can be changed, each by one command", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, "Programme B0.15 V6");
  const p = panel(page);
  // An imported row.
  await programTool(page, "Room list");
  await paste(page, "Room,Space type,Nos,Area (sqm)\nRoom 1,Kitchen,1,9");
  await p.getByRole("button", { name: "Apply 1 row" }).click();
  await expect(p.locator("[data-room-row]")).toHaveCount(1);
  await inStep(page);
  for (const [act, want] of [
    [
      async () => {
        await p.locator("[data-room-row] input").first().fill("Hall");
        await p.locator("[data-room-row] input").first().press("Enter");
      },
      { name: "Hall", type: "kitchen" },
    ],
    [
      async () => {
        await p.locator("[data-room-row] select").first().selectOption("store");
      },
      { name: "Hall", type: "store" },
    ],
  ] as const) {
    const names = await commandNames(page);
    await act();
    await expect.poll(async () => (await programmeRows(page))[0]).toMatchObject(want);
    expect(await commandNames(page)).toEqual([...names, "programme.set"]);
    await inStep(page);
  }
  await p.getByRole("button", { name: "Details of Hall" }).click();
  await inStep(page);
  const row = async () => (await programmeRows(page))[0];
  const type = (label: string, text: string) => async () => {
    await p.getByLabel(label, { exact: true }).fill(text);
    await p.getByLabel(label, { exact: true }).press("Enter");
  };
  const choose = (label: string, value: string) => async () => {
    await p.getByLabel(label, { exact: true }).selectOption(value);
  };
  const steps: [() => Promise<void>, Record<string, unknown>][] = [
    [type("Hall: department", "Public"), { unit: "Public" }],
    [choose("Hall: storey", "first"), { level: "first" }],
    [choose("Hall: counts as", "gross"), { area_type: "gross" }],
    [type("Hall: clear height wanted", "3.6"), { height: 3.6 }],
    [type("Hall: notes", "Faces the garden"), { notes: "Faces the garden" }],
    [type("Hall: area of one", "12"), { size: { area: 12 } }],
    [choose("Hall: size by", "library"), { size: "M" }],
    [
      async () => {
        await type("Hall: new tag", "Phase")();
        await type("Hall: new tag's value", "1")();
        await p.getByRole("button", { name: "Add tag" }).click();
      },
      { tags: [{ category: "Phase", value: "1" }] },
    ],
    // A second value in one category replaces the first.
    [
      async () => {
        await type("Hall: new tag", "Phase")();
        await type("Hall: new tag's value", "2")();
        await p.getByRole("button", { name: "Add tag" }).click();
      },
      { tags: [{ category: "Phase", value: "2" }] },
    ],
  ];
  for (const [act, want] of steps) {
    const names = await commandNames(page);
    await act();
    await expect.poll(row).toMatchObject(want);
    expect(await commandNames(page)).toEqual([...names, "programme.set"]);
    await inStep(page);
  }
  await page.screenshot({ path: `${SCREENS}/b0-15-details.png` });
  // Width and depth, each typed.
  await choose("Hall: size by", "sides")();
  await expect(p.getByLabel("Hall: width", { exact: true })).toBeVisible();
  await inStep(page);
  const names = await commandNames(page);
  await type("Hall: width", "3")();
  await expect.poll(async () => ((await row())?.size as number[])[0]).toBe(3);
  await inStep(page);
  await type("Hall: depth", "4")();
  await expect.poll(async () => (await row())?.size).toEqual([3, 4]);
  expect(await commandNames(page)).toEqual([...names, "programme.set", "programme.set"]);
});

test("B0.15 V10: target, drawn and difference, by room, department and storey, with filters", async ({
  page,
}) => {
  // One bedroom of 9.00 m² is drawn on the ground floor. "Bedroom, ground" of the template asks for
  // its own target T, shown on screen; the lists below ask for 9.4, 8 and 30 m² by hand.
  test.setTimeout(150_000);
  await bedroomOnGround(page, 2);
  const p = panel(page);
  const list = (area: string) =>
    `Room,Space type,Nos,Area (sqm),Storey,Dept,Phase\nGuest,Bedroom,1,${area},ground,Private,1\nPantry,Store,1,5,ground,Service,2`;
  const load = async (area: string) => {
    await programTool(page, "Room list");
    await paste(page, list(area));
    const names = await commandNames(page);
    await p.getByRole("button", { name: "Apply 2 rows" }).click();
    await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
    await inStep(page);
    await programTool(page, "Area targets");
  };
  const cells = (row: Locator) => row.locator("td");
  // 9.4 asked, 9 drawn: 0.4 less, within 5% of 9.4 (0.47).
  await load("9.4");
  const guest = p.locator('[data-target-row="0"]');
  await expect(cells(guest)).toHaveText(["9.40 m²", "9.00 m²", "−0.40 m²", "Met"]);
  await expect(cells(p.locator('[data-target-row="1"]'))).toHaveText([
    "5.00 m²",
    "0.00 m²",
    "",
    "Not drawn",
  ]);
  // Within 4% (0.376) it is under.
  await p.getByLabel("Met within, %").fill("4");
  await p.getByLabel("Met within, %").press("Enter");
  await expect(guest.locator("[data-stands]")).toHaveText("Under");
  // 8 asked: 1 more, past 5% of 8.
  await load("8");
  await expect(cells(guest)).toHaveText(["8.00 m²", "9.00 m²", "+1.00 m²", "Over"]);
  // Only orange means a broken rule: none here, and the words tell the two apart.
  const colours = await p
    .locator(".badge")
    .evaluateAll((l) => l.map((e) => getComputedStyle(e).backgroundColor));
  const warn = await page.evaluate(() => {
    const e = document.createElement("i");
    e.style.color = "var(--warn)";
    document.body.append(e);
    const c = getComputedStyle(e).color;
    e.remove();
    return c;
  });
  expect(colours).not.toContain(warn);
  await page.screenshot({ path: `${SCREENS}/b0-15-targets.png` });
  // Net 8 + 5 and no circulation of its own list keeps the template's 10%: 13 of 14.3 is 0.91.
  await expect(p.locator("[data-efficiency]")).toHaveText("0.91");
  await expect(p.locator('[data-ratio="allowed"]')).toHaveText("Not done");
  // Each filter leaves one row; the sum below follows.
  for (const [label, value] of [
    ["Department", "Service"],
    ["Tag", '{"category":"Phase","value":"2"}'],
  ] as const) {
    await p.getByLabel(label, { exact: true }).selectOption(value);
    await expect(p.locator("[data-target-row]")).toHaveCount(1);
    await expect(p.locator("[data-target-all] [data-target]")).toHaveText("5.00 m²");
    await p.getByLabel(label, { exact: true }).selectOption("");
    await expect(p.locator("[data-target-row]")).toHaveCount(2);
  }
  await p.getByRole("radio", { name: "Departments" }).click();
  await expect(cells(p.locator('[data-target-group="Private"]'))).toHaveText([
    "8.00 m²",
    "9.00 m²",
    "+1.00 m²",
    "Over",
  ]);
  await p.getByRole("radio", { name: "Storeys" }).click();
  // 8 + 5 asked, 9 drawn: 4 less.
  await expect(cells(p.locator('[data-target-group="ground"]'))).toHaveText([
    "13.00 m²",
    "9.00 m²",
    "−4.00 m²",
    "Under",
  ]);
});

for (const theme of ["Dark", "Light", "Wireframe"] as const) {
  test(`B0.15 V15: the import, the details and the targets have no fault for a screen reader: ${theme}`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await open(page, `Programme B0.15 V15 ${theme}`);
    await chooseTheme(page, theme);
    const faults = async () => {
      const found = await new AxeBuilder({ page }).include('[data-panel="programme"]').analyze();
      return found.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" ")}`);
    };
    await programTool(page, "Room list");
    await paste(page, LIST);
    await expect(panel(page).locator("[data-waiting]")).toHaveCount(2);
    expect(await faults()).toEqual([]);
    // By the keyboard alone: each waiting row is left out, and the list applied.
    for (const row of [4, 5]) {
      await panel(page)
        .getByRole("button", { name: `Leave out row ${String(row)}` })
        .focus();
      await page.keyboard.press("Enter");
    }
    await expect(panel(page).locator("[data-waiting]")).toHaveCount(0);
    await panel(page).getByRole("button", { name: "Apply 2 rows" }).focus();
    await page.keyboard.press("Enter");
    await expect(panel(page).locator("[data-room-row]")).toHaveCount(2);
    await inStep(page);
    await panel(page).getByRole("button", { name: "Details of Kitchen" }).focus();
    await page.keyboard.press("Enter");
    await expect(panel(page).getByLabel("Kitchen: notes")).toBeVisible();
    expect(await faults()).toEqual([]);
    await programTool(page, "Area targets");
    await expect(panel(page).locator("[data-target-row]")).toHaveCount(2);
    expect(await faults()).toEqual([]);
    // The brief's form, by the keyboard alone.
    await openAi(page);
    const ai = page.locator('[data-panel="ai"]');
    await ai.getByRole("button", { name: "Programme from a brief" }).focus();
    await page.keyboard.press("Enter");
    const job = ai.getByRole("group", { name: "Programme from a brief" });
    await job.getByRole("textbox").focus();
    await page.keyboard.type("We need three bedrooms and a kitchen.");
    await page.keyboard.press("Tab");
    await expect(job.getByRole("button", { name: "Read the brief" })).toBeFocused();
    const found = await new AxeBuilder({ page }).include('[data-panel="ai"]').analyze();
    expect(found.violations.map((v) => v.id)).toEqual([]);
    await page.keyboard.press("Enter");
    await expect(ai.locator("[data-run]")).toBeVisible();
  });
}

test("B0.15 V5: two linked rooms keep their rows through an import in another order, and one undo brings all back", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openPrepared(page, "programme-linked");
  const old = await programmeRows(page);
  expect(old.map((r) => [r.name, r.size])).toEqual([
    ["Guest", { area: 9 }],
    ["Pantry", { area: 4 }],
  ]);
  /** The drawn rooms of a row: those let go when that row alone is taken out. */
  const roomsOf = async (rows: Record<string, unknown>[], at: number) => {
    const programme = { circulation: 0, rows: rows.filter((_, i) => i !== at) };
    const d = await ask<{ rooms_let_go: string[] }>(page, "programme.difference", { programme });
    return d.rooms_let_go;
  };
  expect(await roomsOf(old, 0)).toEqual(["Room for guests"]);
  const names = await commandNames(page);
  const p = panel(page);
  await programTool(page, "Room list");
  // Pantry first, a new row, and Guest last and larger.
  await paste(
    page,
    "Room,Space type,Nos,Area\nPantry,Store,1,4\nStudy,Study or home office,1,8\nGuest,Bedroom,1,12",
  );
  await expect(p.locator('[data-change="kept"]')).toHaveText("2 drawn rooms stay with their rows");
  await expect(p.locator('[data-change="let-go"]')).toHaveCount(0);
  await p.getByRole("button", { name: "Apply 3 rows" }).click();
  await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
  const now = await programmeRows(page);
  expect(await roomsOf(now, 0)).toEqual(["Room for food"]);
  expect(await roomsOf(now, 1)).toEqual([]);
  expect(await roomsOf(now, 2)).toEqual(["Room for guests"]);
  // A list without Guest names the drawn room that would lose its row; nothing is applied.
  await paste(page, "Room,Space type,Nos,Area\nPantry,Store,1,4");
  await expect(p.locator('[data-change="let-go"]')).toContainText("Room for guests");
  await p.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(() => programmeRows(page)).toEqual(old);
  expect(await roomsOf(old, 0)).toEqual(["Room for guests"]);
  expect(await roomsOf(old, 1)).toEqual(["Room for food"]);
});

test("B0.15 V15: in a project in feet a list, a row's sizes and the targets are in feet", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await openPrepared(page, "feet-block");
  const p = panel(page);
  await programTool(page, "Room list");
  // No unit is given: the project's feet hold, and the report says so. 12.5 ft by 10 ft is 125 ft².
  await paste(page, "Room,Space type,Nos,Size\nGuest,Bedroom,2,12.5 x 10");
  await expect(p.locator('[data-also] [data-about="unit_assumed"]')).toHaveCount(1);
  await expect(p.locator('[data-read-row="2"]')).toContainText("12′-6″ by 10′-0″");
  await p.getByRole("button", { name: "Apply 1 row" }).click();
  await expect(p.locator('[data-own-row="Guest"] [data-required]')).toHaveText(/^250(\.0+)? ft²$/);
  await inStep(page);
  await p.getByRole("button", { name: "Details of Guest" }).click();
  await expect(p.getByLabel("Guest: width", { exact: true })).toHaveValue("12′-6″");
  await programTool(page, "Area targets");
  await expect(p.locator('[data-target-row="0"] [data-target]')).toHaveText(/^250(\.0+)? ft²$/);
});

test("B0.15 V15: by touch every control of the import is 44 px or more", async ({ browser }) => {
  test.setTimeout(90_000);
  const context = await browser.newContext({ hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page, "Programme B0.15 touch");
  await programTool(page, "Room list");
  await paste(page, LIST);
  const small = (of: Locator = panel(page)) =>
    of.evaluate((el) =>
      [
        ...el.querySelectorAll<HTMLElement>(
          ".panel-body button, .panel-body select, .panel-body input",
        ),
      ]
        .map(
          (c) =>
            [
              c.getAttribute("aria-label") ?? c.textContent,
              c.getBoundingClientRect().height,
            ] as const,
        )
        .filter(([, h]) => h < 44),
    );
  expect(await small()).toEqual([]);
  // The details of a row, the targets and the brief's form as well.
  for (const row of [4, 5])
    await panel(page)
      .getByRole("button", { name: `Leave out row ${String(row)}` })
      .click();
  await panel(page).getByRole("button", { name: "Apply 2 rows" }).click();
  await inStep(page);
  await panel(page).getByRole("button", { name: "Details of Kitchen" }).click();
  await expect(panel(page).getByLabel("Kitchen: notes")).toBeVisible();
  expect(await small()).toEqual([]);
  await programTool(page, "Area targets");
  await expect(panel(page).locator("[data-target-row]")).toHaveCount(2);
  expect(await small()).toEqual([]);
  await openAi(page);
  const ai = page.locator('[data-panel="ai"]');
  await ai.getByRole("button", { name: "Programme from a brief" }).click();
  await expect(ai.getByRole("button", { name: "Read the brief" })).toBeVisible();
  expect(await small(ai)).toEqual([]);
  await context.close();
});

// The review of the panel (B0.15 step 4) --------------------------------------------------
// The prepared model "programme": Pantry 4 m² (Service, ground), Larder 5 m² (Kitchen, first) and
// Shaft 6 m² (Service, in gross only), 30% circulation; a plot of 200 m², 120 m² built on it.

/** Presses buttons of the page one after another, with no moment between them for the screen to
 * follow, and without moving the keyboard's place. */
const press = (page: Page, names: string[]) =>
  page.evaluate((names) => {
    for (const name of names)
      [...document.querySelectorAll<HTMLButtonElement>("button")]
        .find((b) => (b.getAttribute("aria-label") ?? b.textContent).startsWith(name))
        ?.click();
  }, names);

test("B0.15 review: an import says that the circulation changes", async ({ page }) => {
  test.setTimeout(90_000);
  await openPrepared(page, "programme");
  const p = panel(page);
  await programTool(page, "Room list");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    p.getByRole("button", { name: "Save as Excel" }).click(),
  ]);
  const path = await download.path();
  await startEmpty(page);
  await inStep(page);
  await programTool(page, "Room list");
  await p.getByRole("button", { name: "Import a list" }).click();
  const { readFile } = await import("node:fs/promises");
  const mimeType = "application/octet-stream";
  const buffer = await readFile(path);
  await p.locator('input[type="file"]').setInputFiles({ name: "p.xlsx", mimeType, buffer });
  await expect(p.locator('[data-change="added"]')).toContainText("3 rows added");
  await expect(p.locator('[data-change="circulation"]')).toHaveText("Circulation 0% becomes 30%");
});

test("B0.15 review: a list read before the project changed is not applied unseen", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await openPrepared(page, "programme");
  const p = panel(page);
  await programTool(page, "Room list");
  await p.getByRole("button", { name: "Remove Larder" }).click();
  await expect(p.locator("[data-room-row]")).toHaveCount(2);
  await inStep(page);
  await paste(page, "Room,Space type,Nos,Area\nPantry,Store,1,6");
  await expect(p.locator('[data-change="removed"]')).toHaveText("1 row removed: Shaft, Service");
  const names = await commandNames(page);
  await press(page, ["Undo", "Apply"]);
  await expect(page.locator('[data-bar="status"]')).toContainText("The project has changed");
  await expect(p.locator('[data-change="removed"]')).toContainText("Larder");
  expect(await commandNames(page)).toEqual(names);
  await p.getByRole("button", { name: "Apply 1 row" }).click();
  await expect.poll(() => commandNames(page)).toEqual([...names, "programme.set"]);
});

test("B0.15 review: a note half typed follows its room when a row above it goes", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await openPrepared(page, "programme");
  const p = panel(page);
  await programTool(page, "Room list");
  await p.getByRole("button", { name: "Details of Larder" }).click();
  await p.getByLabel("Larder: notes").fill("Faces north");
  await press(page, ["Remove Pantry"]);
  await expect(p.locator("[data-room-row]")).toHaveCount(2);
  await inStep(page);
  await expect(p.getByLabel("Larder: notes")).toHaveValue("Faces north");
  await p.getByLabel("Larder: notes").press("Enter");
  await expect
    .poll(async () => (await programmeRows(page)).map((r) => [r.name, r.notes ?? null]))
    .toEqual([
      ["Larder", "Faces north"],
      ["Shaft", null],
    ]);
  await inStep(page);
  // An area chosen, then undone: the row says again what it is.
  const by = p.getByLabel("Larder: size by");
  await by.selectOption("library");
  await expect.poll(async () => (await programmeRows(page))[0]?.size).toBe("M");
  await inStep(page);
  await by.selectOption("area");
  await p.getByLabel("Larder: area of one").fill("9");
  await p.getByLabel("Larder: area of one").press("Enter");
  await expect.poll(async () => (await programmeRows(page))[0]?.size).toEqual({ area: 9 });
  await inStep(page);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(by).toHaveValue("library");
  await inStep(page);
  // Its room gone, the details close: they do not open for the room that takes its place.
  await p.getByRole("button", { name: "Remove Larder" }).click();
  await expect(p.locator("[data-room-row]")).toHaveCount(1);
  await expect(p.locator(".programme-details")).toHaveCount(0);
});

test("B0.15 review: a long list is shown a hundred rows at a time", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, "Programme B0.15 long");
  const p = panel(page);
  await programTool(page, "Room list");
  const rows = Array.from({ length: 250 }, (_, i) => `Room ${String(i + 1)},Store,1,4`);
  await paste(page, ["Room,Space type,Nos,Area", ...rows].join("\n"));
  await p.getByRole("button", { name: "Apply 250 rows" }).click();
  await expect(p.locator("[data-room-row]")).toHaveCount(100);
  await expect(p.locator("[data-pages]")).toContainText("Rows 1 to 100 of 250");
  await inStep(page);
  await p.getByRole("button", { name: "Rows after" }).click();
  await expect(p.locator('[data-own-row="Room 101"]')).toHaveCount(1);
  await p.getByRole("button", { name: "Rows before" }).click();
  await expect(p.locator('[data-own-row="Room 1"]')).toHaveCount(1);
  // A room that is added is on the page that is shown.
  await addRoom(page, "Attic", "store", "7", "1");
  await expect(p.locator('[data-own-row="Attic"]')).toHaveCount(1);
  await expect(p.locator("[data-pages]")).toContainText("Rows 201 to 251 of 251");
});

test("B0.15 V10: the ratio used, each filter, a tolerance refused, and a filter whose department goes", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openPrepared(page, "programme");
  const p = panel(page);
  await programTool(page, "Area targets");
  // By hand: net 4 + 5 = 9; circulation 0.3 × 9 = 2.7; gross 9 + 6 + 2.7 = 17.7; 9 / 17.7 = 0.51.
  await expect(p.locator("[data-efficiency]")).toHaveText("0.51");
  // 120 m² built on 200 m²: 0.60. No bye-law is chosen, so none is allowed.
  await expect(p.locator('[data-ratio="used"]')).toHaveText("0.60");
  await expect(p.locator('[data-ratio="allowed"]')).toHaveText("Not done");
  const all = p.locator("[data-target-all] [data-target]");
  for (const [label, value, area] of [
    ["Storey", "first", "5.00 m²"],
    ["Department", "Service", "10.00 m²"],
    ["Counts as", "gross", "6.00 m²"],
  ] as const) {
    await p.getByLabel(label, { exact: true }).selectOption(value);
    await expect(all).toHaveText(area);
    await p.getByLabel(label, { exact: true }).selectOption("");
    await expect(all).toHaveText("15.00 m²");
  }
  // A tolerance the core refuses leaves the box and the figures as they were.
  await p.getByLabel("Met within, %").fill("150");
  await p.getByLabel("Met within, %").press("Enter");
  await expect(p.getByRole("alert")).toBeVisible();
  await expect(p.getByLabel("Met within, %")).toHaveValue("5");
  await p.getByLabel("Department", { exact: true }).selectOption("Service");
  await expect(all).toHaveText("10.00 m²");
  await expect(p.getByRole("alert")).toHaveCount(0);
  // The department goes with an Undo: the filter is All, and so is the table.
  await programTool(page, "Room list");
  await p.getByRole("button", { name: "Details of Larder" }).click();
  await p.getByLabel("Larder: department").fill("Stores");
  await p.getByLabel("Larder: department").press("Enter");
  await expect(p.locator('[data-department="Stores"]')).toHaveCount(1);
  await inStep(page);
  await programTool(page, "Area targets");
  await p.getByLabel("Department", { exact: true }).selectOption("Stores");
  await expect(all).toHaveText("5.00 m²");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(p.getByLabel("Department", { exact: true })).toHaveValue("");
  await expect(p.locator("[data-target-row]")).toHaveCount(3);
  await expect(all).toHaveText("15.00 m²");
});

test("B0.15 V15: a project without a programme says so in the list and the targets", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await openPrepared(page, "empty");
  for (const tool of ["Room list", "Area targets"]) {
    await programTool(page, tool);
    await expect(panel(page).locator("[data-programme-empty]")).toContainText("Not done");
    await expect(panel(page).locator("table")).toHaveCount(0);
  }
});

/**
 * B0.15 V11 (R21 to R23), on screen: a brief is read without a plot or a bye-law. The test model
 * proposes three rows; the third is not in the brief. 150 sq ft is 13.935456 m², so three are
 * 41.81 m²; the library's kitchen of size M is 2.7 x 3.6 = 9.72 m².
 */
test("V11: a brief becomes rows of the programme, which the person keeps", async ({ page }) => {
  test.setTimeout(120_000);
  await openPrepared(page, "empty");
  const ai = page.locator('[data-panel="ai"]');
  await ai.getByRole("button", { name: "Programme from a brief" }).click();
  const job = ai.getByRole("group", { name: "Programme from a brief" });
  await job
    .getByRole("textbox")
    .fill(
      "We need three bedrooms, about 150 sq ft each, and a kitchen. Keep 20% circulation. " +
        "The house should feel light. ".repeat(20),
    );
  await job.getByRole("button", { name: "Read the brief" }).click();
  const run = ai.locator("[data-run]");
  await expect(run).toHaveAttribute("data-state", "waiting", { timeout: 60_000 });
  const rows = run.locator("[data-brief-row]");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Bedroom, 3");
  await expect(rows.nth(0)).toContainText("41.81 m²");
  await expect(rows.nth(0)).toContainText("“three bedrooms, about 150 sq ft each”");
  await expect(rows.nth(1)).toContainText("9.72 m²");
  await expect(rows.nth(1)).toContainText("the library's size M is taken");
  await expect(run).toContainText("Circulation: 20.0%");
  await expect(run.locator("[data-brief-refused]")).toHaveText(
    "Not taken: “two home theatres”. This row is not in the brief.",
  );
  await expect(run).not.toContainText("Keeps every rule");
  await expect(run.locator("svg.ai-picture")).toHaveCount(0);
  // The whole brief is there, folded.
  await expect(run.locator("details p")).toBeHidden();
  const found = await new AxeBuilder({ page }).include('[data-panel="ai"]').analyze();
  expect(found.violations.map((v) => v.id)).toEqual([]);
  await page.screenshot({ path: `${SCREENS}/programme-brief.png` });
  // Nothing of the project changed yet; kept, it opens with the rows, and no question is asked.
  expect(await commandNames(page)).not.toContain("programme.set");
  await run.getByRole("button", { name: /^Keep / }).click();
  await expect(ai.getByRole("list", { name: "Earlier work" }).getByText(/Kept/)).toBeVisible();
  await linkReady(page);
  await programTool(page, "Room list");
  await expect(panel(page)).toContainText("Bedroom");
  await expect(panel(page)).toContainText("Kitchen");
  await page.screenshot({ path: `${SCREENS}/programme-brief-kept.png` });
});

test("a brief past 20,000 characters is named as too long and not cut", async ({ page }) => {
  await openPrepared(page, "empty");
  const ai = page.locator('[data-panel="ai"]');
  await ai.getByRole("button", { name: "Programme from a brief" }).click();
  const job = ai.getByRole("group", { name: "Programme from a brief" });
  await job.getByRole("textbox").fill("a kitchen ".repeat(2001));
  await expect(job.getByRole("alert")).toContainText("longer than 20,000 characters");
  await job.getByRole("button", { name: "Read the brief" }).click();
  await expect(ai.locator("[data-run]")).toHaveCount(0);
});

test("B0.15 V10: the ratio a rule sheet allows stands beside the ratio used", async ({ page }) => {
  await openPrepared(page, "programme");
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  await page.locator('[data-bar="tools"] [data-control="site.rules.rule-sheet"]').click();
  const rules = page.locator('[data-panel="rules"]');
  await rules
    .getByLabel("Add a sheet from a file")
    .setInputFiles(
      fileURLToPath(new URL("../../../../tests/rules/sheets/TEST-C.json", import.meta.url)),
    );
  await rules.getByRole("button", { name: "Use TEST-C" }).click();
  await expect(rules.locator('[data-sheet="TEST-C"]')).toBeVisible();
  await programTool(page, "Area targets");
  // 120 m² on 200 m² is 0.60; TEST-C allows 1.5 (its header, worked in rules.spec.ts).
  await expect(panel(page).locator('[data-ratio="used"]')).toHaveText("0.60");
  await expect(panel(page).locator('[data-ratio="allowed"]')).toHaveText("1.50");
});

test("B0.15 close: a room read as a total is named, and put back by a click", async ({ page }) => {
  await openPrepared(page, "empty");
  await programTool(page, "Room list");
  await paste(page, "Room,Nos,Area (sqm)\nStore,1,4\nTotal gym,1,\nयोग कक्ष,1,20");
  const p = panel(page);
  await expect(p.locator('[data-total-row="3"]')).toContainText(
    "Total gym, is read as a total and gives no area",
  );
  await expect(p.locator("[data-waiting]")).toHaveCount(0);
  await p.getByRole("button", { name: "It is a room: row 4, योग कक्ष" }).click();
  await expect(p.getByLabel("Row 4: space type")).toBeVisible();
  await expect(p.locator('[data-total-row="4"]')).toHaveCount(0);
});
