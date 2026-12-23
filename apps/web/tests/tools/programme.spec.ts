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
import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Entry } from "../../src/state/generated/core-api.js";
import { ask, blockOnScreen, clickAt, openPlan, selected } from "../canvas.js";
import { createProject, inStep, linkReady, signIn, signInPage } from "../session.js";
import { bothWindows, SCREENS, showPlanned } from "../workspace.js";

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
