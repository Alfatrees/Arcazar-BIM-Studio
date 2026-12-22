/**
 * B0.18 script C (section 8), space planning on the grid (B0.12), walked on screen (R33). Only the
 * screen is used: a person signs in on the sign-in screen and creates the project on the projects
 * page; the page's link is used only for its named reads.
 *
 * Hand calculation of the expected values (metres):
 * - C1: the house template's carpet area is 169.20 m² (B0.12 log, V17); one own room, Study,
 *   12 m² × 1, makes it 169.20 + 12 = 181.20 m².
 * - C2: a block made on screen, Width 20 and Depth 15 clicked at (15, 20): x 5 to 25, y 12.5 to
 *   27.5, 2 floors. The grid's bays 4, 4, 4, 4, 4 across and 5, 5, 5 along, started 0.2 m inside
 *   the block's south-west corner, start on the corner: lines 1 to 6 at x 5, 9, 13, 17, 21, 25 and
 *   A to D at y 12.5, 17.5, 22.5, 27.5. A room's edge snaps within 0.3 m to the face of a wall
 *   0.23 m thick centred on a grid line (line ± 0.115) or to another room's edge (core
 *   `planning.snap`), so rooms are drawn by clicking just inside the lines. On Ground:
 *   - the living room, clicked (5.05, 12.55) and (12.95, 17.45): edges x 5.115 and 12.885,
 *     y 12.615 and 17.385, so 7.77 × 4.77 = 37.0629 m², shown 37.06 m²;
 *   - the study, clicked (12.9, 12.55) and (16.95, 17.45): its west edge on the wall face of
 *     line 3 on its own side (R7, the wall centre on line 13; D-130), not onto the living
 *     room's east edge 12.885 across that wall: x 13.115 to 16.885, y 12.615 to 17.385:
 *     3.77 × 4.77 = 17.9829 m², shown 17.98 m² (was 4 × 4.77 = 19.08 m² while F14's snap fault
 *     stood). The two stand either side of the 230 mm wall on line 3 along 4.77 m, more than a
 *     door's 0.9 m, and so share it (F22).
 * - C3: Living room and Study marked adjacent; the study dragged 10 m north shares no edge with
 *   the living room: the relationship is not met.
 * - C4: a bedroom drawn over the living room, clicked (6, 13.5) and (10, 16.5), every edge
 *   0.885 m from any place it could snap to (beyond 0.3 m): 4 × 3 = 12 m². Then a kitchen,
 *   clicked (17.05, 12.55) and (20.95, 17.45): x 17.115 to 20.885, y 12.615 to 17.385,
 *   3.77 × 4.77 = 17.9829 m².
 * - C6: the study dragged back 9.8 m south, so its edges would be at y 12.815 and 17.585. The
 *   wall faces near them are 12.5 ± 0.115 (12.385, 12.615) and 17.5 ± 0.115 (17.385, 17.615).
 *   Two shifts are within 0.3 m: +0.03 puts the north edge on 17.615 (17.585 + 0.03), but the
 *   south edge then lies at 12.845, on no face: 2 corners seated. −0.2 puts the south edge on
 *   12.615 and the north edge on 17.385 (also the living room's edges): 4 corners seated. The
 *   shift that seats the most corners wins, so −0.2: y 12.615 to 17.385, and the study meets
 *   the living room again.
 * Areas within 0.01 m², corners within 1 mm (as `rooms-by-hand.spec.ts`).
 *
 * Step C5 (proposals) is not walked: no screen offers a proposal until B0.7.
 */
import { expect, test, type Page } from "@playwright/test";
import type { Entry, SpaceInfo } from "../../src/state/generated/core-api.js";
import {
  annotate,
  ask,
  blockOnScreen,
  clickAt,
  drag,
  screenOf,
  selected,
  useTool,
} from "../canvas.js";
import { inStep, linkReady, newPerson, signInByScreen } from "../session.js";
import { SCREENS } from "../workspace.js";

const AREA = 0.01;
const LENGTH = 1e-3;

const programme = (page: Page) => page.locator('[data-panel="programme"]');
const checks = (page: Page) => page.locator('[data-panel="planning"]');
const options = (page: Page) => page.locator("[data-plan] .plan-options");

async function commandNames(page: Page): Promise<string[]> {
  const history = await ask<Entry[]>(page, "history", { from: 1, limit: 1000 });
  return history.filter((e) => e.kind === "command").map((e) => e.command?.name ?? "");
}

/** Arms a tool of a ribbon tab by its control, through its group's pop-up when it is folded. */
async function tool(page: Page, tab: string, id: string, group: string): Promise<void> {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: tab, exact: true }).click();
  const onBar = page.locator(`[data-bar="tools"] [data-control="${id}"]`);
  if ((await onBar.count()) === 0) {
    await page.getByRole("button", { name: `All ${group} tools` }).click();
    await page.getByRole("dialog").locator(`[data-control="${id}"]`).click();
  } else {
    await onBar.click();
  }
}

const programTool = (page: Page, name: string) =>
  tool(page, "Concept", `concept.program.${name.toLowerCase().replaceAll(" ", "-")}`, "Program");

/** A rectangular room of `type` on the block's Ground, by two corners: one `space.place`. */
async function room(page: Page, type: string, a: [number, number], b: [number, number]) {
  await tool(page, "Architecture", "architecture.build.rooms-and-areas", "Build");
  await options(page).getByLabel("Level").selectOption({ label: "Box, Ground" });
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  await options(page).getByLabel("Room type").selectOption(type);
  const before = await commandNames(page);
  const was = await page.evaluate(() => window.arcazar?.selection() ?? undefined);
  await clickAt(page, a);
  await clickAt(page, b);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  return selected(page, typeof was === "string" ? was : undefined);
}

const space = (page: Page, id: string) => ask<SpaceInfo>(page, "space", { id });

/** The smallest and largest y of a room's outline, as the core holds it. */
async function along(page: Page, id: string): Promise<[number, number]> {
  const ys = ((await space(page, id)).outline ?? []).map((v) => v[1]);
  return [Math.min(...ys), Math.max(...ys)];
}

/** Drags a room with Select from one point of the plan to another: one `space.reshape`. */
async function moveRoom(page: Page, id: string, from: [number, number], to: [number, number]) {
  await useTool(page, "Select");
  await page.keyboard.press("Escape");
  await clickAt(page, from);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(id);
  const before = await commandNames(page);
  await drag(page, await screenOf(page, from), await screenOf(page, to));
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.reshape"]);
}

// The core names the study by its space type, "Study or home office".
const ADJACENCY = /Living room should share a wall with a door Study or home office, and does not/;

/** Signs in on screen and creates a project on the projects page; it opens with its plan. */
async function newProject(page: Page, name: string): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInByScreen(page, newPerson("tc"));
  await page.getByLabel("New project name").fill(name);
  await page.getByRole("button", { name: "Create project" }).click();
  await linkReady(page);
  await inStep(page);
  await page.locator("[data-plan][data-ready]").waitFor();
}

/** C1's programme on screen: Concept > Area schedule, the house template, then the own room
 * Study, 12 m² × 1, in the Room list. */
async function houseProgramme(page: Page): Promise<void> {
  const p = programme(page);
  await programTool(page, "Area schedule");
  await p.getByLabel("Template").selectOption("house-3bed");
  let before = await commandNames(page);
  await p.getByRole("button", { name: "Use template" }).click();
  await expect.poll(() => commandNames(page)).toEqual([...before, "programme.set"]);
  await expect(p.locator('[data-total="carpet"]')).toHaveText("169.20 m²");
  await programTool(page, "Room list");
  await p.getByLabel("New room: name").fill("Study");
  await p.getByLabel("New room: space type").selectOption("study");
  await p.getByLabel("New room: area").fill("12");
  await p.getByLabel("New room: count").fill("1");
  before = await commandNames(page);
  await p.getByRole("button", { name: "Add room", exact: true }).click();
  await expect.poll(() => commandNames(page)).toEqual([...before, "programme.set"]);
  await expect(p.locator('[data-own-row="Study"] [data-required]')).toHaveText("12.00 m²");
}

/** The block of C2 made on screen, the plan fitted to it, and its grid drawn from 0.2 m inside
 * its south-west corner (see the top of the file). Returns the block. */
async function blockAndGrid(page: Page): Promise<string> {
  const block = await blockOnScreen(page, [15, 20], 2, { width: "20", depth: "15" });
  // The plan's Fit button, so the whole block is in view.
  await page
    .getByRole("toolbar", { name: "Plan view controls" })
    .getByRole("button", { name: "Fit", exact: true })
    .click();
  await tool(page, "Architecture", "architecture.datum.grid", "Datum");
  await options(page).getByLabel("Bays across").fill("4, 4, 4, 4, 4");
  await options(page).getByLabel("Bays along").fill("5, 5, 5");
  const before = await commandNames(page);
  await clickAt(page, [5.2, 12.7]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "grid.set"]);
  return block;
}

/** The living room and the study of C2, drawn with the Room tool. */
async function livingAndStudy(page: Page): Promise<{ living: string; study: string }> {
  const living = await room(page, "living_room", [5.05, 12.55], [12.95, 17.45]);
  const study = await room(page, "study", [12.9, 12.55], [16.95, 17.45]);
  return { living, study };
}

test("script C: space planning on the grid, walked on screen", async ({ page }) => {
  test.setTimeout(240_000);
  const crashes: string[] = [];
  page.on("pageerror", (e) => crashes.push(e.message));
  await newProject(page, "House on a grid");
  const p = programme(page);

  await test.step("C1: Concept > Area schedule, the house template, and an own room with its area", async () => {
    await houseProgramme(page);
    await programTool(page, "Area schedule");
    await expect(p.locator('[data-total="carpet"]')).toHaveText("181.20 m²");
    await page.screenshot({ path: `${SCREENS}/tryout-c1-programme.png` });
  });

  let living = "";
  let study = "";
  await test.step("C2: Architecture > Datum > Grid from the block's corner; Rooms and areas on a chosen floor; the totals", async () => {
    await page.getByRole("button", { name: "Close Programme" }).click();
    const block = await blockAndGrid(page);
    const gridId = (
      await ask<{ id: string; kind: string }[]>(page, "children", { id: block })
    ).find((c) => c.kind === "grid")?.id;
    const grid = await ask<{ lines: { label: string; start: [number, number] }[] }>(page, "grid", {
      id: gridId,
    });
    expect(grid.lines.map((l) => l.label)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "A",
      "B",
      "C",
      "D",
    ]);
    // Line 1 at x = 5 and line A at y = 12.5: the block's corner, within 1 mm.
    expect(Math.abs((grid.lines[0]?.start[0] ?? 0) - 5)).toBeLessThan(LENGTH);
    expect(Math.abs((grid.lines[6]?.start[1] ?? 0) - 12.5)).toBeLessThan(LENGTH);

    ({ living, study } = await livingAndStudy(page));
    expect(Math.abs((await space(page, living)).area - 37.0629)).toBeLessThan(AREA);
    // 3.77 × 4.77 = 17.9829, R7 wall on line 13, D-130 (was 19.08).
    expect(Math.abs((await space(page, study)).area - 17.9829)).toBeLessThan(AREA);

    // Required against placed, in Area targets: the Study row's target 12.00 m² and 17.98 m²
    // drawn; the living room's 37.06 m² drawn.
    await programTool(page, "Area targets");
    const row = (name: RegExp) =>
      p.locator("[data-target-row]").filter({ has: page.locator("th", { hasText: name }) });
    await expect(row(/^Study/).locator("[data-target]")).toHaveText("12.00 m²");
    // 3.77 × 4.77 = 17.9829, shown 17.98 m², R7 wall on line 13, D-130 (was 19.08 m²).
    await expect(row(/^Study/).locator("[data-drawn]")).toHaveText("17.98 m²");
    await expect(row(/^Living room/).locator("[data-drawn]")).toHaveText("37.06 m²");
    await page.screenshot({ path: `${SCREENS}/tryout-c2-rooms.png` });
    await page.getByRole("button", { name: "Close Programme" }).click();
  });

  await test.step("C3: Concept > Adjacency matrix, two rooms marked adjacent, one moved away: a check appears", async () => {
    // Read as: the check appears in the planning checks shown with the plan, in plain words.
    await programTool(page, "Adjacency matrix");
    const cell = p.getByLabel("Living room and Study");
    const before = await commandNames(page);
    await cell.selectOption("adjacent");
    await expect.poll(() => commandNames(page)).toEqual([...before, "adjacency.set"]);
    await page.getByRole("button", { name: "Close Programme" }).click();
    // Side by side, the relationship is met: no such check.
    await expect(checks(page)).toBeVisible();
    await expect(checks(page)).not.toContainText(ADJACENCY);
    await moveRoom(page, study, [15, 15], [15, 25]);
    // Moved away: its south edge is now north of the living room's north edge, 17.385.
    expect((await along(page, study))[0]).toBeGreaterThan(17.385 + 1);
    await expect(checks(page)).toContainText(ADJACENCY);
    await page.screenshot({ path: `${SCREENS}/tryout-c3-adjacency.png` });
  });

  await test.step("C4: a room drawn over another on purpose: does a conflict show, and the work goes on", async () => {
    // The room over another is taken, and the work goes on: another room can be drawn. No
    // conflict shows: a check for rooms over one another needs a new core check, so it is in the
    // backlog (D-130), recorded in T21-walks.txt.
    const bedroom = await room(page, "bedroom", [6, 13.5], [10, 16.5]);
    expect(Math.abs((await space(page, bedroom)).area - 12)).toBeLessThan(AREA);
    await page.screenshot({ path: `${SCREENS}/tryout-c4-overlap.png` });
    const kitchen = await room(page, "kitchen", [17.05, 12.55], [20.95, 17.45]);
    expect(Math.abs((await space(page, kitchen)).area - 17.9829)).toBeLessThan(AREA);
  });

  // C5, proposals: not walked. No screen offers a proposal until B0.7.

  await test.step("C6: a room moved close to a grid line: does it snap where you want", async () => {
    // Dragged back to 0.2 m off the wall faces of lines A and B: one command, and it stands
    // beside the living room again, so the relationship of C3 is met. It snaps onto the faces (the
    // walk's fault C6, repaired in web.planning; also the test "C6 fault" below).
    await moveRoom(page, study, [15, 25], [15, 15.2]);
    const [south, north] = await along(page, study);
    // Snapped onto the faces, within 1 mm (hand calculation at the top of the file).
    expect(Math.abs(south - 12.615), `south edge at ${String(south)}`).toBeLessThan(LENGTH);
    expect(Math.abs(north - 17.385), `north edge at ${String(north)}`).toBeLessThan(LENGTH);
    await expect(checks(page)).not.toContainText(ADJACENCY);
    await page.screenshot({ path: `${SCREENS}/tryout-c6-snap.png` });
  });

  await test.step("C7: what an architect would see of the plan: every room named with its area, nothing stopped", async () => {
    await annotate(page);
    // Read on screen: each room drawn carries its name and area on the plan, and no panel stopped.
    for (const [id, words] of [
      [living, /Living room[\s\S]*37\.06 m²/],
      // 3.77 × 4.77 = 17.9829, shown 17.98 m², R7 wall on line 13, D-130 (was 19.08 m²).
      [study, /Study[\s\S]*17\.98 m²/],
    ] as const)
      await expect(
        page.locator(
          `[data-plan] [data-space-label="${id}"], [data-plan] [data-annotation-key="${id}"]`,
        ),
      ).toHaveText(words);
    await page.screenshot({ path: `${SCREENS}/tryout-c7-annotated.png` });
    await expect(page.locator("[data-fault]")).toHaveCount(0);
    expect(crashes).toEqual([]);
    await inStep(page);
  });
});

/**
 * The fault found walking step C6 (T21): "Move a room close to a grid line. Does it snap where
 * you want?" Seen: the study dragged with Select to 0.2 m off the wall faces of lines A and B
 * stays where it was let go, its south edge at 12.815 and not 12.615. Only the Room tool snaps a
 * room's edges (`apps/web/src/planning/tools.ts`, `planning.snap`); a drag with Select became a
 * `space.reshape` of the outline as dragged (`apps/web/src/planning/rooms.ts`). Repaired in its
 * module (`web.planning`, PRs 117, 118, 112): the core says where a dragged room's edges snap.
 * This test failed before the repair (T21-walks.txt, first run) and passes after it.
 */
test("C6 fault: a room dragged to 0.2 m off a grid line snaps onto it", async ({ page }) => {
  test.setTimeout(120_000);
  await newProject(page, "Room snapped by a drag");
  await houseProgramme(page);
  await page.getByRole("button", { name: "Close Programme" }).click();
  await blockAndGrid(page);
  const { study } = await livingAndStudy(page);
  // 10 m north, then 9.8 m back south: its edges would be at y 12.815 and 17.585, 0.2 m from the
  // wall faces 12.615 and 17.385 (within the 0.3 m snap), where it is expected, within 1 mm. The
  // north edge is nearer 17.615 (0.03 m), but that shift seats 2 corners and −0.2 seats 4; the
  // most corners wins (hand calculation at the top of the file).
  await moveRoom(page, study, [15, 15], [15, 25]);
  await moveRoom(page, study, [15, 25], [15, 15.2]);
  const [south, north] = await along(page, study);
  expect(Math.abs(south - 12.615), `south edge at ${String(south)}`).toBeLessThan(LENGTH);
  expect(Math.abs(north - 17.385), `north edge at ${String(north)}`).toBeLessThan(LENGTH);
});

/**
 * Fault F14 (C2): one 4 × 5 m bay gave three room sizes, 3.77 × 4.77, 3.77 × 5.00 and
 * 4.00 × 5.00, by where its corners were clicked. Drawn corner to corner in a bay, a room's
 * edges go to the wall faces on the room's side of the lines (R7: the wall centre on the grid),
 * so every room below is (4 − 0.23) × (5 − 0.23) = 3.77 × 4.77 = 17.9829 m², with its west and
 * south edges 0.115 m inside the lines:
 * - bay 1 to 2, A to B, clicked exactly on the crossings (5, 12.5) and (9, 17.5): x 5.115 to
 *   8.885, y 12.615 to 17.385 (before the repair a click on a line went to the lower face:
 *   4.885 to 8.885 and 12.385 to 17.385, 4.00 × 5.00);
 * - bay 2 to 3, A to B, beside the first room, clicked 0.02 m outside line 2 at (8.98, 12.5)
 *   and on the crossing (13, 17.5): x 9.115 to 12.885. The first room's east edge, 8.885, is
 *   nearer (0.095 m against 0.135 m) but lies across line 2 from this room within half a wall,
 *   so it is not a place for this room's west edge (review of #139);
 * - bay 3 to 4, A to B, clicked just inside, (13.05, 12.55) and (16.95, 17.45): x 13.115;
 * - bay 5 to 6, B to C, clicked on the crossing (21, 17.5) and just inside (24.95, 22.45):
 *   x 21.115, y 17.615.
 */
test("F14: a room drawn corner to corner in a 4 × 5 m bay is 3.77 × 4.77 m however it is clicked", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await newProject(page, "One bay, one size");
  await blockAndGrid(page);
  for (const [type, a, b, west, south] of [
    ["living_room", [5, 12.5], [9, 17.5], 5.115, 12.615],
    ["bedroom", [8.98, 12.5], [13, 17.5], 9.115, 12.615],
    ["kitchen", [13.05, 12.55], [16.95, 17.45], 13.115, 12.615],
    ["bedroom", [21, 17.5], [24.95, 22.45], 21.115, 17.615],
  ] as const) {
    const id = await room(page, type, [...a], [...b]);
    const outline = (await space(page, id)).outline ?? [];
    const xs = outline.map((v) => v[0]);
    const ys = outline.map((v) => v[1]);
    const got = `${type}: x ${String(Math.min(...xs))} to ${String(Math.max(...xs))}, y ${String(Math.min(...ys))} to ${String(Math.max(...ys))}`;
    expect(Math.abs(Math.min(...xs) - west), got).toBeLessThan(LENGTH);
    expect(Math.abs(Math.max(...xs) - (west + 3.77)), got).toBeLessThan(LENGTH);
    expect(Math.abs(Math.min(...ys) - south), got).toBeLessThan(LENGTH);
    expect(Math.abs(Math.max(...ys) - (south + 4.77)), got).toBeLessThan(LENGTH);
    expect(Math.abs((await space(page, id)).area - 17.9829), got).toBeLessThan(AREA);
  }
  await page.screenshot({ path: `${SCREENS}/b0-18-f14-one-bay-one-size.png` });
});

/**
 * Fault F11 (C2): a grid started at the block's north-west corner grew north, outside the block.
 * The block of C2 is x 5 to 25, y 12.5 to 27.5; bays 4, 4, 4, 4, 4 across (20 m) and 5, 5, 5
 * along (15 m). Started 0.2 m inside its north-west corner (5, 27.5), the grid grows south and
 * east over the block: line 1 at x = 5 and line A at y = 27.5 − 15 = 12.5. Started at the
 * north-east corner (25, 27.5) instead, it grows south and west: line 1 at 25 − 20 = 5, line A
 * at 12.5, the same grid.
 */
test("F11: a grid started at the block's north-west or north-east corner lies over the block", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await newProject(page, "Grid from the north");
  const block = await blockOnScreen(page, [15, 20], 2, { width: "20", depth: "15" });
  await page
    .getByRole("toolbar", { name: "Plan view controls" })
    .getByRole("button", { name: "Fit", exact: true })
    .click();
  for (const corner of [
    [5.2, 27.3],
    [24.8, 27.3],
  ] as [number, number][]) {
    await tool(page, "Architecture", "architecture.datum.grid", "Datum");
    await options(page).getByLabel("Bays across").fill("4, 4, 4, 4, 4");
    await options(page).getByLabel("Bays along").fill("5, 5, 5");
    const before = await commandNames(page);
    await clickAt(page, corner);
    await expect.poll(() => commandNames(page)).toEqual([...before, "grid.set"]);
    const gridId = (
      await ask<{ id: string; kind: string }[]>(page, "children", { id: block })
    ).find((c) => c.kind === "grid")?.id;
    const grid = await ask<{ lines: { label: string; start: [number, number] }[] }>(page, "grid", {
      id: gridId,
    });
    const line = (label: string) => grid.lines.find((l) => l.label === label)?.start ?? [NaN, NaN];
    const got = `from ${String(corner)}: line 1 at x ${String(line("1")[0])}, line A at y ${String(line("A")[1])}`;
    expect(Math.abs(line("1")[0] - 5), got).toBeLessThan(LENGTH);
    expect(Math.abs(line("A")[1] - 12.5), got).toBeLessThan(LENGTH);
  }
  await page.screenshot({ path: `${SCREENS}/b0-18-f11-grid-from-north.png` });
});
