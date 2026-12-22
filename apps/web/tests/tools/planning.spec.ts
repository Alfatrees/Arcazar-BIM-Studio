/**
 * B0.12 module F, `web.planning`: rooms, the grid and the planning checks on the plan (checks
 * V19 and V20).
 *
 * Two blocks on the plot F2 (30 by 40 m), each with its ground level:
 * - Block 1, x 1 to 21, y 1 to 26, carries the V4 grid, drawn with the Grid tool from (1.5, 1.5):
 *   bays across 4.2, 4.2, 3.6, 3.6, 4.2 give lines 1 to 6; eight bays of 3.0 along give nine
 *   lines A to J with no I. Bubbles at both ends: 6 × 2 + 9 × 2 = 30.
 * - Block 2, x 1 to 29, y 27 to 39, carries the V5 grid from (1, 27): three bays of 4.2 across,
 *   three of 3.6 along. Its crossings are at x 1, 5.2, 9.4, 13.6 and y 27, 30.6, 34.2, 37.8.
 *   - The V3 bedroom, 3.6 by 4.2 m, drawn with the Room tool from (15.5, 28) to (19.1, 32.2):
 *     3.6 × 4.2 = 15.12 m². It is east of the last line (13.6) and 1.5 m or more from every
 *     line and space, so snapping (0.3 m) leaves it as drawn, and no crossing is inside it.
 *   - "Bedroom 2" of V5, 4.2 by 3.6, moved 1.2 m both ways off the bay x 5.2 to 9.4, y 30.6 to
 *     34.2: x 6.4 to 10.6, y 31.8 to 35.4. By the hand count in the log, one crossing is inside,
 *     C-3 at (1 + 8.4, 27 + 7.2) = (9.4, 34.2), 1.2 m from its nearest edge (> 0.23 m): one
 *     marker, "Column at grid C-3 stands inside Bedroom 2, 1.2 m from its edge".
 *
 * B0.18 T13 (R32): every set-up is made through the screen. Each block is Concept > Box with its
 * Width and Depth typed in the tool's options and clicked at its centre, Floors 2 in Properties,
 * Concept > Promote to > Block, then renamed in Properties; its lowest level is "Ground" (R1). The
 * house template is chosen in the Programme panel (Concept > Program > Area schedule, Use
 * template). The V5 grid is drawn with the Grid tool and "Bedroom 2" with the Room tool, renamed
 * in Properties; the V9 bedroom is put back between lines by dragging it with Select.
 *
 * V20: `layout.check` failing (planted) leaves "Planning checks are unavailable" in the panel
 * while rooms can still be placed; the planning view throwing (planted) shows "This panel stopped
 * working" while the ribbon and Properties respond; switched off for the session, the planning
 * tools and drawing are gone and the rest works.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Entry, SpaceInfo } from "../../src/state/generated/core-api.js";
import {
  annotate,
  ask,
  blockOnScreen,
  clickAt,
  drag,
  drawn,
  levelsOf,
  openPlan,
  property,
  screenOf,
  selected,
  showProperties,
  useTool,
} from "../canvas.js";
import { inStep } from "../session.js";
import { useSiteTool } from "../site.js";
import { bothWindows, SCREENS } from "../workspace.js";

async function commandNames(page: Page): Promise<string[]> {
  const history = await ask<Entry[]>(page, "history", { from: 1, limit: 1000 });
  return history.filter((e) => e.kind === "command").map((e) => e.command?.name ?? "");
}

/**
 * A block made on screen with nothing selected first, `width` by `depth` m centred on `at`, two
 * floors, then named in Properties. Returns the block and its lowest level, "Ground".
 */
async function namedBlock(
  page: Page,
  name: string,
  at: [number, number],
  width: string,
  depth: string,
): Promise<{ block: string; ground: string }> {
  // Select, then a click on the plan east of the plot, where nothing stands: nothing selected.
  await useTool(page, "Select");
  await clickAt(page, [34, 20]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection() ?? null)).toBeNull();
  const block = await blockOnScreen(page, at, 2, { width, depth });
  const field = property(page, "Name");
  await field.fill(name);
  await field.press("Enter");
  await expect
    .poll(
      async () =>
        (await ask<{ parameters: { name?: string } }>(page, "object", { id: block })).parameters
          .name,
    )
    .toBe(name);
  await drawn(page);
  const ground = (await levelsOf(page, block))[0];
  expect(ground?.name).toBe("Ground");
  return { block, ground: ground?.id ?? "" };
}

/** The house template as the programme: Concept > Program > Area schedule, Template, Use
 * template (one `programme.set`), then the Programme panel closed again. */
async function houseTemplate(page: Page) {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  const tool = page.locator('[data-bar="tools"] [data-control="concept.program.area-schedule"]');
  if ((await tool.count()) === 0) {
    await page.getByRole("button", { name: "All Program tools" }).click();
    await page
      .getByRole("dialog")
      .locator('[data-control="concept.program.area-schedule"]')
      .click();
  } else {
    await tool.click();
  }
  const panel = page.locator('[data-panel="programme"]');
  await panel.getByLabel("Template").selectOption("house-3bed");
  const before = await commandNames(page);
  await panel.getByRole("button", { name: "Use template" }).click();
  await expect.poll(() => commandNames(page)).toEqual([...before, "programme.set"]);
  await page.getByRole("button", { name: "Close Programme" }).click();
  await drawn(page);
}

/** Plot F2, the two blocks made on screen, and the house template as the programme. Block 1,
 * "House", x 1 to 21, y 1 to 26: 20 by 25 m at (11, 13.5). Block 2, "Annexe", x 1 to 29, y 27 to
 * 39: 28 by 12 m at (15, 33). */
async function setUp(page: Page) {
  await openPlan(page);
  await namedBlock(page, "House", [11, 13.5], "20", "25");
  const annexe = await namedBlock(page, "Annexe", [15, 33], "28", "12");
  await houseTemplate(page);
  return annexe;
}

/** Arms a tool of the Architecture tab, through its group's pop-up when the group is folded. */
async function architectureTool(page: Page, id: string, group: string) {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Architecture", exact: true }).click();
  const onBar = page.locator(`[data-bar="tools"] [data-control="${id}"]`);
  if ((await onBar.count()) === 0) {
    await page.getByRole("button", { name: `All ${group} tools` }).click();
    await page.getByRole("dialog").locator(`[data-control="${id}"]`).click();
  } else {
    await onBar.click();
  }
}

/** Corners compared within 1 mm after a drag, as in rooms-by-hand.spec.ts. */
const LENGTH = 1e-3;

const options = (page: Page) => page.locator("[data-plan] .plan-options");
const checks = (page: Page) => page.locator('[data-panel="planning"]');

async function drawRoom(page: Page, type: string, a: [number, number], b: [number, number]) {
  await architectureTool(page, "architecture.build.rooms-and-areas", "Build");
  await options(page).getByLabel("Level").selectOption({ label: "Annexe, Ground" });
  await options(page).getByLabel("Room type").selectOption(type);
  const before = await commandNames(page);
  await clickAt(page, a);
  await clickAt(page, b);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  await drawn(page);
}

test("V19: rooms in their colour with name and area, the grid with bubbles, conflicts as markers, a finding centres the plan", async ({
  page,
}) => {
  const annexe = await setUp(page);
  await annotate(page);

  // The V4 grid on block 1, by the Grid tool: one grid.set.
  await architectureTool(page, "architecture.datum.grid", "Datum");
  await options(page).getByLabel("Bays across").fill("4.2, 4.2, 3.6, 3.6, 4.2");
  await options(page).getByLabel("Bays along").fill("3, 3, 3, 3, 3, 3, 3, 3");
  const before = await commandNames(page);
  await clickAt(page, [1.5, 1.5]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "grid.set"]);
  await drawn(page);
  const grid1 = page.locator(`[data-plan] [data-grid]`).first();
  const bubbles = grid1.locator("[data-grid-bubble]");
  await expect(bubbles).toHaveCount(30);
  const texts = (await bubbles.allTextContents()).sort();
  expect(texts).toEqual(
    ["1", "2", "3", "4", "5", "6", "A", "B", "C", "D", "E", "F", "G", "H", "J"]
      .flatMap((t) => [t, t])
      .sort(),
  );

  // The V5 grid on block 2, by the Grid tool from (1, 27): clicked 0.2 m inside the block's
  // corner, which the plan snaps onto the corner (as in V9 below). One grid.set.
  await architectureTool(page, "architecture.datum.grid", "Datum");
  await options(page).getByLabel("Bays across").fill("4.2, 4.2, 4.2");
  await options(page).getByLabel("Bays along").fill("3.6, 3.6, 3.6");
  const beforeGrid2 = await commandNames(page);
  await clickAt(page, [1.2, 27.2]);
  await expect.poll(() => commandNames(page)).toEqual([...beforeGrid2, "grid.set"]);
  await drawn(page);

  // The V3 bedroom by the Room tool: its colour, its name and 15.12 m².
  await drawRoom(page, "bedroom", [15.5, 28], [19.1, 32.2]);
  const room = await selected(page);
  const info = await ask<SpaceInfo>(page, "space", { id: room });
  expect(info.space_type).toBe("bedroom");
  expect(info.colour).toMatch(/^#[0-9a-fA-F]{6}$/);
  const outline = page.locator(`[data-plan] [data-space="${room}"]`);
  await expect(outline).toHaveAttribute("fill", info.colour ?? "");
  const words = page.locator(`[data-plan] [data-space-label="${room}"]`);
  await expect(words).toContainText("Bedroom");
  await expect(words).toContainText("15.12 m²");
  await expect(page.locator("[data-plan] [data-conflict]")).toHaveCount(0);

  // The moved V5 bedroom, by the Room tool and named "Bedroom 2" in Properties: one marker at C-3.
  await drawRoom(page, "bedroom", [6.4, 31.8], [10.6, 35.4]);
  const bedroom2 = await selected(page, room);
  await showProperties(page);
  const bedroomName = property(page, "Name");
  await bedroomName.fill("Bedroom 2");
  await bedroomName.press("Enter");
  await expect
    .poll(async () => (await ask<SpaceInfo>(page, "space", { id: bedroom2 })).name)
    .toBe("Bedroom 2");
  await drawn(page);
  await expect(page.locator("[data-plan] [data-conflict]")).toHaveCount(1);
  await page.screenshot({ path: `${SCREENS}/b0-12-planning-plan.png` });

  // The finding in the checks panel centres the plan on (9.4, 34.2): its marker stands in the
  // middle of the part of the plan window that the panels leave free, and no panel covers it.
  const finding = checks(page).getByRole("button", {
    name: /Column at grid C-3 stands inside Bedroom 2, 1\.2 m from its edge/,
  });
  await expect(finding).toBeVisible();
  await finding.click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const plan = document.querySelector("[data-plan]")?.getBoundingClientRect();
        const mark = document.querySelector("[data-plan] [data-conflict] circle");
        if (plan === undefined || mark === null) return "no plan or no marker";
        const m = mark.getBoundingClientRect();
        const [x, y] = [m.x + m.width / 2, m.y + m.height / 2];
        let [left, right] = [plan.left, plan.right];
        for (const p of document.querySelectorAll("[data-panel]")) {
          const b = p.getBoundingClientRect();
          if (b.width === 0 || b.right <= plan.left || b.left >= plan.right) continue;
          if (b.bottom <= plan.top || b.top >= plan.bottom) continue;
          if (b.left + b.width / 2 < plan.left + plan.width / 2) left = Math.max(left, b.right);
          else right = Math.min(right, b.left);
        }
        const off = Math.hypot(x - (left + right) / 2, y - (plan.top + plan.bottom) / 2);
        const under = [...document.querySelectorAll("[data-panel]")].some((p) => {
          const b = p.getBoundingClientRect();
          return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
        });
        return off < 2 && !under
          ? "centred"
          : `off by ${off.toFixed(1)} px, under a panel: ${String(under)}`;
      }),
    )
    .toBe("centred");
  await page.screenshot({ path: `${SCREENS}/b0-12-planning-checks.png` });

  // Promote to Room: a sketch box on block 2 becomes a room of the chosen type. The box is the
  // selection once it differs from what is selected now ("Bedroom 2", or what the finding picked).
  const was = await page.evaluate(() => window.arcazar?.selection() ?? undefined);
  await useTool(page, "Box");
  for (const [name, value] of [
    ["Width", "3"],
    ["Depth", "3"],
  ] as const) {
    const field = options(page).getByLabel(name, { exact: true });
    await field.fill(value);
    await field.press("Enter");
  }
  await clickAt(page, [24, 36]);
  const box = await selected(page, typeof was === "string" ? was : room);
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  const promote = page.locator('[data-bar="tools"] [data-control="concept.promote-to.room"]');
  if ((await promote.count()) === 0) {
    await page.getByRole("button", { name: "All Promote to tools" }).click();
    await page.getByRole("dialog").locator('[data-control="concept.promote-to.room"]').click();
  } else {
    await promote.click();
  }
  await options(page).getByLabel("Level").selectOption({ label: "Annexe, Ground" });
  await options(page).getByLabel("Room type").selectOption("utility");
  await clickAt(page, [24, 36]);
  await expect.poll(async () => (await commandNames(page)).at(-1)).toBe("sketch.promote");
  await drawn(page);
  await expect(page.locator(`[data-plan] [data-space="${box}"]`)).toBeVisible();
  const promoted = await ask<SpaceInfo>(page, "space", { id: box });
  expect(promoted.space_type).toBe("utility");
  expect(promoted.level).toBe(annexe.ground);
  await inStep(page);
});

test("V20: a failed check, a thrown view and the switch each leave the rest working", async ({
  page,
}) => {
  // layout.check fails: the panel says so, and rooms can still be placed.
  await page.addInitScript(() => {
    // Only on the first load: the later steps set their own plant and switch, then reload.
    if (sessionStorage.getItem("arcazar.plant") === null)
      sessionStorage.setItem("arcazar.plant", "core.planning.check");
  });
  await setUp(page);
  await drawRoom(page, "bedroom", [15.5, 28], [19.1, 32.2]);
  await expect(checks(page)).toContainText("Planning checks are unavailable");
  const first = await selected(page);
  await expect(page.locator(`[data-plan] [data-space="${first}"]`)).toBeVisible();
  await drawRoom(page, "kitchen", [20, 28], [23, 31]);

  // The planning view throws: its own message; the ribbon and Properties still answer.
  await page.evaluate(() => {
    sessionStorage.setItem("arcazar.plant", "web.planning.view");
  });
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
  const fault = page.locator('[data-fault="web.planning.failed"]');
  await expect(fault).toContainText("This panel stopped working");
  await page.screenshot({ path: `${SCREENS}/b0-12-planning-fault.png` });
  await page.getByRole("tab", { name: "Architecture", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Architecture", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  await clickAt(page, [11, 13.5]);
  // B0.18 (D-121 item 4): the Properties panel is the left dock's third tab.
  await showProperties(page);
  await expect(page.locator('[data-panel="properties"]')).toContainText("House");

  // Switched off: no planning tools, no rooms drawn, no checks panel; Box still works.
  await page.evaluate(() => {
    sessionStorage.setItem("arcazar.plant", "");
    sessionStorage.setItem("arcazar.off", "web.planning");
  });
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
  for (const id of [
    "architecture.build.rooms-and-areas",
    "architecture.datum.grid",
    "concept.promote-to.room",
  ])
    await expect(page.locator(`[data-control="${id}"]`)).toHaveCount(0);
  await expect(page.locator("[data-plan] [data-space]")).toHaveCount(0);
  await expect(checks(page)).toHaveCount(0);
  await useTool(page, "Box");
  const before = await commandNames(page);
  await clickAt(page, [25, 10]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "sketch.add"]);
});

/**
 * V9, the whole flow (R9): the house template, a block with its level, the V5 grid drawn with the
 * Grid tool, a bedroom drawn with the Room tool where it meets column C-3 (one conflict, by the
 * hand count in the log), the bedroom put back between lines by dragging it with Select (one
 * `space.reshape`; its four corners on the crossings within 1 mm, no conflict), then Undo (the
 * conflict is back) and Redo (gone again). Every step is one command.
 */
test("V9: template, rooms on a grid, a conflict, fixed, undone and redone", async ({ page }) => {
  await openPlan(page);
  await annotate(page);
  const annexe = await namedBlock(page, "Annexe", [15, 33], "28", "12");
  await houseTemplate(page);

  await architectureTool(page, "architecture.datum.grid", "Datum");
  await options(page).getByLabel("Bays across").fill("4.2, 4.2, 4.2");
  await options(page).getByLabel("Bays along").fill("3.6, 3.6, 3.6");
  let before = await commandNames(page);
  // Clicked 0.2 m inside the block's corner; the plan snaps the point onto the corner.
  await clickAt(page, [1.2, 27.2]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "grid.set"]);
  await drawn(page);
  const grid = (
    await ask<{ id: string; kind: string }[]>(page, "children", { id: annexe.block })
  ).find((c) => c.kind === "grid");
  expect(grid).toBeDefined();
  const lines = await ask<{ lines: { label: string; start: [number, number] }[] }>(page, "grid", {
    id: grid?.id,
  });
  expect(lines.lines.map((l) => l.label)).toEqual(["1", "2", "3", "4", "A", "B", "C", "D"]);
  // Line 1 at x = 1 and line A at y = 27: the origin the hand count in the log uses.
  expect(Math.abs((lines.lines[0]?.start[0] ?? 0) - 1)).toBeLessThan(1e-9);
  expect(Math.abs((lines.lines[4]?.start[1] ?? 0) - 27)).toBeLessThan(1e-9);

  // Drawn 1.2 m off the bay both ways: x 6.4 to 10.6, y 31.8 to 35.4. One conflict, C-3.
  await drawRoom(page, "bedroom", [6.4, 31.8], [10.6, 35.4]);
  const room = await selected(page);
  const markers = page.locator("[data-plan] [data-conflict]");
  await expect(markers).toHaveCount(1);
  await expect(checks(page)).toContainText("Column at grid C-3 stands inside Bedroom");

  // Fixed: between lines 2 and 3, B and C (x 5.2 to 9.4, y 30.6 to 34.2), by dragging the room
  // 1.2 m west and 1.2 m south with Select, pressed at (7.6, 33), clear of every grid line. No
  // conflict. Dragged with the plan's Snap off, so it lands on the lines as dropped: with Snap on
  // a drag seats its edges half a wall off the lines, as the Room tool does (B0.12 R7; D-130).
  await useTool(page, "Select");
  const snap = page
    .getByRole("toolbar", { name: "Plan view controls" })
    .getByRole("button", { name: "Snap" });
  await snap.click();
  await expect(snap).toHaveAttribute("aria-pressed", "false");
  before = await commandNames(page);
  await drag(page, await screenOf(page, [7.6, 33]), await screenOf(page, [6.4, 31.8]));
  await expect.poll(async () => (await commandNames(page)).length).toBe(before.length + 1);
  await drawn(page);
  expect(await commandNames(page)).toEqual([...before, "space.reshape"]);
  await snap.click();
  await expect(snap).toHaveAttribute("aria-pressed", "true");
  // Where the room landed, as the core holds it: four corners, each on its crossing within 1 mm
  // (LENGTH, the tolerance of the drags in rooms-by-hand.spec.ts): 6.4 - 1.2 = 5.2,
  // 10.6 - 1.2 = 9.4, 31.8 - 1.2 = 30.6, 35.4 - 1.2 = 34.2.
  const outline = (await ask<SpaceInfo>(page, "space", { id: room })).outline ?? [];
  expect(outline).toHaveLength(4);
  for (const [x, y] of [
    [5.2, 30.6],
    [9.4, 30.6],
    [9.4, 34.2],
    [5.2, 34.2],
  ] as const) {
    const off = Math.min(...outline.map((v) => Math.hypot(v[0] - x, v[1] - y)));
    expect(off, `corner (${String(x)}, ${String(y)})`).toBeLessThan(LENGTH);
  }
  await expect(markers).toHaveCount(0);
  await expect(page.locator(`[data-plan] [data-space-label="${room}"]`)).toContainText("15.12 m²");

  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await drawn(page);
  await expect(markers).toHaveCount(1);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await drawn(page);
  await expect(markers).toHaveCount(0);
  await page.screenshot({ path: `${SCREENS}/b0-12-planning-flow.png` });
  await inStep(page);
});

/**
 * B0.18 T22, fault C6 (script C step 6): a room dragged with Select snaps to the grid as a room
 * drawn with the Room tool does (B0.12 R7: an edge within 0.3 m goes half a 0.23 m wall off the
 * line, 0.115 m). The V5 grid of V9 on the Annexe: lines 2, 3, 4 at x 5.2, 9.4, 13.6; B, C at
 * y 30.6, 34.2. Hand count:
 * - Drawn from (5.4, 30.8) to (9.2, 34.0), each edge snaps to the wall face 0.085 m away:
 *   x 5.2 + 0.115 = 5.315 to 9.4 - 0.115 = 9.285, y 30.6 + 0.115 = 30.715 to 34.2 - 0.115 = 34.085.
 * - Dragged 4.4 m east: x 9.715 to 13.685, 0.2 m east of the faces 9.515 and 13.485 (within
 *   0.3 m). Moved by -0.2 m both edges sit on faces; by +0.03 m (13.715) only one does. It lands
 *   x 9.515 to 13.485; y stays 30.715 to 34.085.
 * - Dragged 3.0 m north: y 33.715 to 37.085, 0.37 m from the face 34.085, 0.6 m from the face
 *   37.685 and more from the rest (> 0.3 m): as dropped; x stays on the faces 9.515 and 13.485.
 * - Its north side (grip at its middle, (11.5, 37.085)) dragged 0.4 m north: 37.485, 0.2 m from
 *   the face 37.8 - 0.115 = 37.685 (37.915 is 0.43 m off): the side goes to 37.685; nothing else
 *   moves, x stays 9.515 to 13.485 and the south side 33.715.
 * - Snap off (the plan's Snap button), dragged 4.4 m back west: x 5.115 to 9.085, as dropped,
 *   though 5.115 is 0.03 m from the face 5.085.
 * - Snap on, with the snap query failing (planted): dragged 1.0 m south, y 32.715 to 36.685,
 *   x 5.115 to 9.085. Working, the query would snap it across: 5.115 is 0.03 m from the face
 *   5.085 and 9.085 is 0.2 m from 9.285; moved +0.2 both edges are seated (5.315, 9.285),
 *   moved -0.03 one: x 5.315 to 9.285. Failing, it lands as dropped (one command, the drag
 *   kept) and the status bar shows the words of the failure.
 * - Snap on, the snap query slow (planted, 1.5 s): dragged 1.0 m north (y 33.715 to 37.685; x
 *   snaps to 5.315 to 9.285 as above), and Undo pressed while the query is on its way: Undo
 *   waits and says so; the drag lands as the last command, and nothing was undone (D-130 N5).
 *   Again slow, dragged 1.0 m south: an arrow key on the room's name and a new drag of the room,
 *   both while the answer is on its way, wait and say so; only the one drag is made.
 * Corners within 1 mm (LENGTH), as V9.
 */
test("C6: a room dragged near a grid line snaps onto the wall face; far off, or snap off, it lands as dropped", async ({
  page,
}) => {
  await openPlan(page);
  await annotate(page);
  await namedBlock(page, "Annexe", [15, 33], "28", "12");
  await houseTemplate(page);
  await architectureTool(page, "architecture.datum.grid", "Datum");
  await options(page).getByLabel("Bays across").fill("4.2, 4.2, 4.2");
  await options(page).getByLabel("Bays along").fill("3.6, 3.6, 3.6");
  let before = await commandNames(page);
  await clickAt(page, [1.2, 27.2]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "grid.set"]);
  await drawn(page);

  await drawRoom(page, "bedroom", [5.4, 30.8], [9.2, 34.0]);
  const room = await selected(page);
  const extent = async () => {
    const o = (await ask<SpaceInfo>(page, "space", { id: room })).outline ?? [];
    const xs = o.map((v) => v[0]);
    const ys = o.map((v) => v[1]);
    return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  };
  const expectAt = async (want: number[]) => {
    const got = await extent();
    want.forEach((w, i) => {
      expect(Math.abs((got[i] ?? NaN) - w), `edge ${String(i)}: ${String(got[i])}`).toBeLessThan(
        LENGTH,
      );
    });
  };
  await expectAt([5.315, 9.285, 30.715, 34.085]);

  const dragRoom = async (from: [number, number], to: [number, number]) => {
    before = await commandNames(page);
    await drag(page, await screenOf(page, from), await screenOf(page, to));
    await expect.poll(async () => (await commandNames(page)).length).toBe(before.length + 1);
    await drawn(page);
    expect(await commandNames(page)).toEqual([...before, "space.reshape"]);
  };
  await useTool(page, "Select");
  await dragRoom([7.3, 32.4], [11.7, 32.4]);
  await expectAt([9.515, 13.485, 30.715, 34.085]);

  await dragRoom([11.5, 32.4], [11.5, 35.4]);
  await expectAt([9.515, 13.485, 33.715, 37.085]);
  await dragRoom([11.5, 37.085], [11.5, 37.485]);
  await expectAt([9.515, 13.485, 33.715, 37.685]);

  const snap = page
    .getByRole("toolbar", { name: "Plan view controls" })
    .getByRole("button", { name: "Snap" });
  await expect(snap).toHaveAttribute("aria-pressed", "true");
  await snap.click();
  await expect(snap).toHaveAttribute("aria-pressed", "false");
  await dragRoom([11.5, 35.4], [7.1, 35.4]);
  await expectAt([5.115, 9.085, 33.715, 37.685]);

  await snap.click();
  await expect(snap).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => {
    sessionStorage.setItem("arcazar.plant", "core.planning.snap_move");
  });
  await dragRoom([7.1, 35.4], [7.1, 34.4]);
  await expectAt([5.115, 9.085, 32.715, 36.685]);
  await expect(page.locator("[data-status-message]")).toContainText("core.planning.snap_failed");

  await page.evaluate(() => {
    sessionStorage.setItem("arcazar.plant", "web.planning.snap_slow");
  });
  before = await commandNames(page);
  const entries = async () =>
    (await ask<Entry[]>(page, "history", { from: 1, limit: 1000 })).length;
  const was = await entries();
  await drag(page, await screenOf(page, [7.1, 34.4]), await screenOf(page, [7.1, 35.4]));
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("[data-status-message]")).toContainText(
    "Wait: the room is still being placed.",
  );
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.reshape"]);
  await drawn(page);
  expect(await entries()).toBe(was + 1);
  await expectAt([5.315, 9.285, 33.715, 37.685]);

  // Again slow: dragged 1.0 m south (y 32.715 to 36.685: 1.37 m and 1.0 m from the nearest
  // faces, 34.085 and 37.685; x on the faces 5.315 and 9.285 already), and while the answer is
  // on its way an arrow key on the room's name and a new drag of the room both wait.
  // Nothing selected first (a click where nothing stands, east of the plot), so the drag's
  // press selects the room and the status names it.
  await clickAt(page, [34, 20]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection() ?? null)).toBeNull();
  const status = page.locator("[data-status-message]");
  before = await commandNames(page);
  const was2 = await entries();
  await drag(page, await screenOf(page, [7.3, 35.4]), await screenOf(page, [7.3, 34.4]));
  await expect(status).toContainText("Selected");
  await page.locator(`[data-plan] [data-space-label="${room}"]`).press("ArrowRight");
  await expect(status).toContainText("Wait: the room is still being placed.");
  await drag(page, await screenOf(page, [7.3, 34.4]), await screenOf(page, [7.3, 33.4]));
  // The key and the second drag were not kept for later: the room lands where it was dropped,
  // by one command.
  await expect
    .poll(async () => (await extent()).map((v) => Math.round(v * 1000) / 1000))
    .toEqual([5.315, 9.285, 32.715, 36.685]);
  await drawn(page);
  expect(await commandNames(page)).toEqual([...before, "space.reshape"]);
  expect(await entries()).toBe(was2 + 1);
  await page.evaluate(() => {
    sessionStorage.removeItem("arcazar.plant");
  });
});

/**
 * B0.18 V10 (R10): a block made on screen with 3 floors offers each floor in the Level list of
 * Architecture > Build > Rooms and areas, with no programme; a room drawn with "Level 2" chosen
 * stands on that level. Set up through the screen only: Concept > Box clicked at (15, 20) (the
 * box tool's 10 by 10 m), Floors 3 in Properties, Concept > Promote to > Block. The block is named
 * after the box, "Box"; its levels are "Ground", "Level 1" and "Level 2" (R1).
 */
test("V10: the Level list offers every floor of a block made on screen, and a room goes on the floor chosen", async ({
  page,
}) => {
  await openPlan(page, false);
  const block = await blockOnScreen(page, [15, 20], 3);
  const levels = await levelsOf(page, block);
  expect(levels.map((l) => l.name)).toEqual(["Ground", "Level 1", "Level 2"]);

  await architectureTool(page, "architecture.build.rooms-and-areas", "Build");
  const list = options(page).getByLabel("Level");
  await expect(list.locator("option")).toHaveText(["Box, Ground", "Box, Level 1", "Box, Level 2"]);
  await list.selectOption({ label: "Box, Level 2" });
  const before = await commandNames(page);
  await clickAt(page, [12, 17]);
  await clickAt(page, [16, 20]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  const room = await selected(page, block);
  const info = await ask<SpaceInfo>(page, "space", { id: room });
  expect(info.level).toBe(levels[2]?.id);
  await page.screenshot({ path: `${SCREENS}/b0-18-v10-level-list.png` });
  await inStep(page);
});

/**
 * B0.18 V7, browser part (R12): the Grid tool clicked 0.2 m off a corner of a block made on
 * screen starts the grid on that corner. The block is the box tool's 10 by 10 m at (15, 20):
 * x 10 to 20, y 15 to 25, so its south-west corner is (10, 15). The plan is zoomed in on the
 * corner with the mouse wheel first, to at least 80 px a metre, so that 0.2 m is more than the
 * plan's own snapping reach of 10 px and its grid step is finer than 0.25 m, and only the core's grid start (0.3 m, R7) can put the grid on the corner. Read from
 * the core: line 1 at x = 10 and line A at y = 15, each within 1 mm.
 */
test("V7: the Grid tool clicked 0.2 m off a block's corner starts the grid on the corner", async ({
  page,
}) => {
  await openPlan(page, false);
  const block = await blockOnScreen(page, [15, 20], 3);
  await architectureTool(page, "architecture.datum.grid", "Datum");
  await options(page).getByLabel("Bays across").fill("4, 4");
  await options(page).getByLabel("Bays along").fill("5");
  const corner = await screenOf(page, [10, 15]);
  await page.mouse.move(corner.x, corner.y);
  await page.mouse.wheel(0, -1500);
  await expect
    .poll(() => page.evaluate(() => window.arcazar?.plan?.camera().ppm ?? 0))
    .toBeGreaterThanOrEqual(80);
  const before = await commandNames(page);
  await clickAt(page, [10.2, 15.2]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "grid.set"]);
  const grid = (await ask<{ id: string; kind: string }[]>(page, "children", { id: block })).find(
    (c) => c.kind === "grid",
  );
  expect(grid).toBeDefined();
  const lines = await ask<{ lines: { label: string; start: [number, number] }[] }>(page, "grid", {
    id: grid?.id,
  });
  expect(lines.lines.map((l) => l.label)).toEqual(["1", "2", "3", "A", "B"]);
  // Expected 10 and 15 (the corner), tolerance 1 mm.
  expect(Math.abs((lines.lines[0]?.start[0] ?? 0) - 10)).toBeLessThan(1e-3);
  expect(Math.abs((lines.lines[3]?.start[1] ?? 0) - 15)).toBeLessThan(1e-3);
  await inStep(page);
});

// B0.18 T22, fault F8 of Claude's try-out (D-121 item 4, as F2 for the Site panels): the
// Planning checks panel floated over the right of the 3D window. With Two windows side by side
// it may not cover the 3D window, its view cube or its Orbit and Pan buttons, nor the left dock's
// tabs and its minimise and close buttons; and it covers no more of the plan than the left dock
// does, so the middle of the plan stays clear and the plan's fit is the same open or closed.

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
  test(`F8: the Planning checks panel leaves the 3D window, its view cube, Orbit and Pan, the left dock's tabs and the middle of the plan clear, at ${String(width)} by ${String(height)}`, async ({
    page,
  }) => {
    await openPlan(page, false);
    await page.setViewportSize({ width, height });
    await bothWindows(page);
    await blockOnScreen(page, [15, 20], 2);
    // A room on the block's ground floor: the Planning checks panel opens with its findings.
    await architectureTool(page, "architecture.build.rooms-and-areas", "Build");
    await options(page).getByLabel("Level").selectOption({ label: "Box, Ground" });
    const before = await commandNames(page);
    await clickAt(page, [11, 16]);
    await clickAt(page, [15, 20]);
    await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
    await drawn(page);
    await page.keyboard.press("Escape");
    const panel = checks(page);
    await expect(panel.locator(".planning-checks")).toBeVisible();
    const bar = page.locator('[data-bar="status"]');
    await expect(bar.getByRole("button", { name: "Two windows side by side" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const three = page.locator('[data-window="3d"]');
    await expect(three.locator("[data-view3d][data-ready]")).toBeVisible();
    const cube = three.getByRole("group", { name: "View cube" });
    const modes = three.getByRole("group", { name: "Drag mode" });
    const left = page.locator('section[data-panel="left"]');
    const rect = async (l: Locator) => {
      const b = await l.boundingBox();
      if (b === null) throw new Error("not on screen");
      return b;
    };
    const box = await rect(panel);
    // No part of the panel lies over the 3D window, its cube or its drag-mode buttons: 0 px².
    expect.soft(overlap(box, await rect(cube)), "over the view cube").toBe(0);
    expect.soft(overlap(box, await rect(modes)), "over Orbit and Pan").toBe(0);
    expect.soft(overlap(box, await rect(three)), "over the 3D window").toBe(0);
    // It reaches no further into the plan than the left dock does.
    const dock = await rect(left);
    expect
      .soft(box.x + box.width, "right edge against the left dock's")
      .toBeLessThanOrEqual(dock.x + dock.width);
    const controls: [string, Locator][] = [
      ...(await cube.getByRole("button").all()).map((b, i): [string, Locator] => [
        `cube face ${String(i + 1)}`,
        b,
      ]),
      ...(await modes.getByRole("button").all()).map((b, i): [string, Locator] => [
        `drag mode ${String(i + 1)}`,
        b,
      ]),
      ...(await left.getByRole("tablist", { name: "Left panel" }).getByRole("tab").all()).map(
        (b, i): [string, Locator] => [`left dock tab ${String(i + 1)}`, b],
      ),
      ["left dock minimise", left.getByRole("button", { name: /^Minimise / })],
      ["left dock close", left.getByRole("button", { name: /^Close / })],
      ["checks minimise", panel.getByRole("button", { name: /^Minimise / })],
      ["checks close", panel.getByRole("button", { name: /^Close / })],
    ];
    expect(controls.length).toBe(7 + 2 + 3 + 2 + 2);
    for (const [name, c] of controls) {
      expect.soft(await coveredPoints(c), name).toEqual([]);
    }
    if (test.info().errors.length > 0) return;
    for (const [, c] of controls) await c.click({ trial: true, timeout: 2000 });
    await page.screenshot({ path: `${SCREENS}/T22-F8-${String(width)}x${String(height)}.png` });

    // Figures opens at the foot of the left dock too: with both open, neither hides the other's
    // heading buttons or the other's first line.
    await page.getByRole("tab", { name: "View", exact: true }).click();
    await page.locator('[data-control="view.panels.figures"]').first().click();
    const figures = page.locator('section[data-panel="figures"]');
    await expect(figures).toBeVisible();
    const both: [string, Locator][] = [
      ["Figures minimise", figures.getByRole("button", { name: /^Minimise / })],
      ["Figures close", figures.getByRole("button", { name: /^Close / })],
      ["Figures first row", figures.locator(".figure-row").first()],
      ["checks minimise", panel.getByRole("button", { name: /^Minimise / })],
      ["checks close", panel.getByRole("button", { name: /^Close / })],
      ["checks first finding", panel.locator(".planning-finding, .panel-note").first()],
    ];
    for (const [name, c] of both) {
      // A panel's own resize grip may lie on the corner of its first line: only the other
      // panel counts here.
      const own = name.startsWith("Figures") ? "figures" : "planning";
      const covered = (await coveredPoints(c)).filter((p) => !p.endsWith(`under ${own}`));
      expect.soft(covered, `with Figures: ${name}`).toEqual([]);
    }
    expect.soft(overlap(await rect(panel), await rect(three)), "with Figures: over 3D").toBe(0);
    await page.screenshot({
      path: `${SCREENS}/T22-F8-${String(width)}x${String(height)}-with-Figures.png`,
    });

    // A Site tool's panel opens too, below the dock's heading: with Site, Figures and the checks
    // all open, every heading's minimise and close stays visible (review of 140).
    await useSiteTool(page, "Search an address");
    const site = page.locator('section[data-panel="site"]');
    const three3: [string, Locator][] = [site, figures, panel].flatMap((x, i) => {
      const n = ["Site", "Figures", "checks"][i] ?? "";
      return [
        [`${n} minimise`, x.getByRole("button", { name: /^Minimise / })],
        [`${n} close`, x.getByRole("button", { name: /^Close / })],
      ] as [string, Locator][];
    });
    for (const [name, c] of three3) {
      expect.soft(await coveredPoints(c), `Site, Figures and checks: ${name}`).toEqual([]);
    }
    // And the checks' first finding can be read, not just its heading: wholly inside the panel's
    // body as shown, and nothing on top of it.
    const first = panel.locator(".planning-finding").first();
    const body = await rect(panel.locator("[data-panel-body]"));
    const line = await rect(first);
    expect
      .soft(line.y + line.height, "first finding within the checks' body as shown")
      .toBeLessThanOrEqual(body.y + body.height + 1);
    expect
      .soft(
        (await coveredPoints(first)).filter((x) => !x.endsWith("under planning")),
        "first finding",
      )
      .toEqual([]);
    await page.screenshot({
      path: `${SCREENS}/T22-F8-${String(width)}x${String(height)}-with-Site-and-Figures.png`,
    });
    await site.getByRole("button", { name: /^Close / }).click();
    await expect(site).toHaveCount(0);

    // Its height drawn up from its top-right grip grows it upwards: the foot stays put.
    const low = await rect(panel);
    const grip = await rect(panel.getByRole("button", { name: "Resize Planning checks" }));
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
    await page.mouse.down();
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2 - 40, { steps: 4 });
    await page.mouse.up();
    const grown = await rect(panel);
    expect.soft(grown.height, "drawn up 40 px: taller").toBeGreaterThan(low.height + 20);
    expect
      .soft(Math.abs(grown.y + grown.height - (low.y + low.height)), "its foot stays")
      .toBeLessThanOrEqual(1);

    // Figures closed again: the checks go back to the foot of the dock.
    await figures.getByRole("button", { name: /^Close / }).click();
    await expect(figures).toHaveCount(0);
    const back = await rect(panel);
    expect.soft(back.y + back.height, "back at the foot").toBeCloseTo(box.y + box.height, 0);
  });

  test(`F8: the Planning checks panel opening with Figures already open leaves both readable, at ${String(width)} by ${String(height)}`, async ({
    page,
  }) => {
    await openPlan(page, false);
    await page.setViewportSize({ width, height });
    await bothWindows(page);
    await page.getByRole("tab", { name: "View", exact: true }).click();
    await page.locator('[data-control="view.panels.figures"]').first().click();
    const figures = page.locator('section[data-panel="figures"]');
    await expect(figures).toBeVisible();
    await blockOnScreen(page, [15, 20], 2);
    await architectureTool(page, "architecture.build.rooms-and-areas", "Build");
    await options(page).getByLabel("Level").selectOption({ label: "Box, Ground" });
    const before = await commandNames(page);
    await clickAt(page, [11, 16]);
    await clickAt(page, [15, 20]);
    await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
    await drawn(page);
    await page.keyboard.press("Escape");
    const panel = checks(page);
    await expect(panel.locator(".planning-checks")).toBeVisible();
    for (const [name, c] of [
      ["Figures minimise", figures.getByRole("button", { name: /^Minimise / })],
      ["Figures close", figures.getByRole("button", { name: /^Close / })],
      ["checks minimise", panel.getByRole("button", { name: /^Minimise / })],
      ["checks close", panel.getByRole("button", { name: /^Close / })],
    ] as [string, Locator][]) {
      expect.soft(await coveredPoints(c), name).toEqual([]);
    }
    const three = page.locator('[data-window="3d"]');
    const p = await panel.boundingBox();
    const t = await three.boundingBox();
    expect(p && t ? overlap(p, t) : -1, "over the 3D window").toBe(0);
    await page.screenshot({
      path: `${SCREENS}/T22-F8-${String(width)}x${String(height)}-Figures-first.png`,
    });
  });
}

/**
 * B0.18 T22, fault F16: a grid is picked with Select by a click on one of its lines or bubbles.
 * The box of 10 by 10 m clicked at (15, 20) runs x 10 to 20, y 15 to 25; its grid, bays 4, 4
 * across and 5 along from its south-west corner, has line 2 at x = 10 + 4 = 14. A click on line 2
 * at (14, 17), inside the block, picks the grid; so does a click on a bubble; a click inside the
 * block off every line, at (12, 23), still picks the block. A click at (30, 35), where nothing
 * stands, picks nothing between them. A click on line 2 also picks the grid while the grid or a
 * room is selected; with the block selected, a press on line 2 drags the block.
 */
test("F16: a click on a grid line or a bubble picks the grid", async ({ page }) => {
  await openPlan(page, false);
  const block = await blockOnScreen(page, [15, 20], 1);
  await architectureTool(page, "architecture.datum.grid", "Datum");
  await options(page).getByLabel("Bays across").fill("4, 4");
  await options(page).getByLabel("Bays along").fill("5");
  const before = await commandNames(page);
  await clickAt(page, [10.1, 15.1]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "grid.set"]);
  const grid = (await ask<{ id: string; kind: string }[]>(page, "children", { id: block })).find(
    (c) => c.kind === "grid",
  )?.id;
  expect(grid).toBeDefined();
  const selection = () => page.evaluate(() => window.arcazar?.selection() ?? null);

  await useTool(page, "Select");
  await clickAt(page, [30, 35]);
  await expect.poll(selection).toBeNull();
  await clickAt(page, [14, 17]);
  await expect.poll(selection).toBe(grid);
  await page.screenshot({ path: `${SCREENS}/b0-18-f16-grid-picked.png` });

  await clickAt(page, [30, 35]);
  await expect.poll(selection).toBeNull();
  const bubble = await page.locator("[data-plan] [data-grid-bubble]").first().boundingBox();
  if (bubble === null) throw new Error("no grid bubble on screen");
  await page.mouse.click(bubble.x + bubble.width / 2, bubble.y + bubble.height / 2);
  await expect.poll(selection).toBe(grid);
  // With the grid selected, a click on line 2 inside the block keeps the grid, not the block:
  // read after two frames, once the click has been handled.
  await clickAt(page, [14, 22]);
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => {
          requestAnimationFrame(done);
        }),
      ),
  );
  expect(await selection()).toBe(grid);
  await expect(page.locator(`[data-plan] [data-grid="${String(grid)}"]`)).toHaveClass(
    /is-selected/,
  );

  // A room drawn in bay 1 to 2, from (10.5, 16) to (13, 18), then selected: a click on line 2
  // picks the grid.
  await architectureTool(page, "architecture.build.rooms-and-areas", "Build");
  await options(page).getByLabel("Level").selectOption({ label: "Box, Ground" });
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  await clickAt(page, [10.5, 16]);
  await clickAt(page, [13, 18]);
  const room = await selected(page, grid);
  await useTool(page, "Select");
  await clickAt(page, [11.5, 17]);
  await expect.poll(selection).toBe(room);
  await clickAt(page, [14, 22]);
  await expect.poll(selection).toBe(grid);

  await clickAt(page, [30, 35]);
  await expect.poll(selection).toBeNull();
  await clickAt(page, [12, 23]);
  await expect.poll(selection).toBe(block);
  // With the block selected, a press on line 2 drags the block: one object.transform.
  await drag(page, await screenOf(page, [14, 23]), await screenOf(page, [15, 23]));
  await expect
    .poll(() => commandNames(page))
    .toEqual([...before, "grid.set", "space.place", "object.transform"]);
  await expect.poll(selection).toBe(block);
  await inStep(page);
});

/**
 * Review of pull request 145 (F16): while a grid is selected, a press on a grid line where no
 * block and no bubble is still picks a grid. Two boxes of 10 by 10 m, clicked at (15, 20) and
 * (35, 20) (x 10 to 20 and 30 to 40, y 15 to 25), each with a grid of bays 4, 4 across and 5
 * along from its south-west corner: line 2 of each at x = 14 and x = 34. A line runs out of its
 * block to its bubbles; the press is on line 2 halfway between the block's south edge (y 15) and
 * the line's south end, after zooming there with the mouse wheel to at least 80 px a metre, and
 * at least 12 px from the block and from every bubble. With the first grid selected, a press
 * there on its own line keeps it (drawn in the selection colour); a press on the second grid's
 * line 2 picks the second grid.
 */
test("F16: with a grid selected, a click on a grid line off every block picks that grid", async ({
  page,
}) => {
  await openPlan(page, false);
  const grids: string[] = [];
  for (const x of [15, 35]) {
    await useTool(page, "Select");
    await clickAt(page, [25, 35]);
    const block = await blockOnScreen(page, [x, 20], 1);
    await architectureTool(page, "architecture.datum.grid", "Datum");
    await options(page).getByLabel("Bays across").fill("4, 4");
    await options(page).getByLabel("Bays along").fill("5");
    const before = await commandNames(page);
    await clickAt(page, [x - 4.9, 15.1]);
    await expect.poll(() => commandNames(page)).toEqual([...before, "grid.set"]);
    const id = (await ask<{ id: string; kind: string }[]>(page, "children", { id: block })).find(
      (c) => c.kind === "grid",
    )?.id;
    if (id === undefined) throw new Error("no grid");
    grids.push(id);
  }
  const selection = () => page.evaluate(() => window.arcazar?.selection() ?? null);
  const ppm = () => page.evaluate(() => window.arcazar?.plan?.camera().ppm ?? 0);
  /** Zooms in on line 2 of a grid south of its block, presses there (see above), zooms back. */
  const pressLine = async (id: string): Promise<void> => {
    const g = await ask<{
      lines: {
        label: string;
        start: [number, number];
        end: [number, number];
        bubbles: [number, number][];
      }[];
    }>(page, "grid", { id });
    const line = g.lines.find((l) => l.label === "2");
    if (line === undefined) throw new Error("no line 2");
    const south = Math.min(line.start[1], line.end[1]);
    expect(south, "line 2 runs south of the block").toBeLessThan(15);
    const at: [number, number] = [line.start[0], (south + 15) / 2];
    const p = await screenOf(page, at);
    await page.mouse.move(p.x, p.y);
    const was = await ppm();
    await page.mouse.wheel(0, -1500);
    await expect.poll(ppm).toBeGreaterThanOrEqual(80);
    const q = await screenOf(page, at);
    const edge = await screenOf(page, [at[0], 15]);
    expect(Math.abs(q.y - edge.y), "off the block").toBeGreaterThanOrEqual(12);
    for (const b of line.bubbles) {
      const c = await screenOf(page, b);
      expect(Math.hypot(q.x - c.x, q.y - c.y), "off the bubble").toBeGreaterThanOrEqual(12);
    }
    await page.mouse.click(q.x, q.y);
    await page.mouse.wheel(0, 1500);
    await expect.poll(ppm).toBeLessThanOrEqual(was + 0.5);
  };
  const [first = "", second = ""] = grids;

  await useTool(page, "Select");
  const bubble = await page
    .locator(`[data-plan] [data-grid="${first}"] [data-grid-bubble]`)
    .first()
    .boundingBox();
  if (bubble === null) throw new Error("no grid bubble on screen");
  await page.mouse.click(bubble.x + bubble.width / 2, bubble.y + bubble.height / 2);
  await expect.poll(selection).toBe(first);

  await pressLine(first);
  await expect.poll(selection).toBe(first);
  await expect(page.locator(`[data-plan] [data-grid="${first}"]`)).toHaveClass(/is-selected/);

  await pressLine(second);
  await expect.poll(selection).toBe(second);
  await expect(page.locator(`[data-plan] [data-grid="${second}"]`)).toHaveClass(/is-selected/);
  await inStep(page);
});

/**
 * Review of pull request 145 (F16, D-130): inside a room a click picks the room, even on a grid
 * line. The C6 set-up: block Annexe, 28 by 12 m at (15, 33) (x 1 to 29, y 27 to 39), the house
 * template, a grid of bays 4.2, 4.2, 4.2 across and 3.6, 3.6, 3.6 along from (1.2, 27.2): lines
 * across at x = 1.2, 5.4, 9.6 and 13.8. A bedroom clicked (3, 30.8) to (9.2, 34) runs across
 * line x = 5.4. With nothing selected (a click on empty ground south of the block, y 42), a
 * click on that line at (5.4, 32.4), inside the bedroom, picks the bedroom, not the grid.
 */
test("F16: with nothing selected, a click on a grid line inside a room picks the room", async ({
  page,
}) => {
  await openPlan(page);
  await namedBlock(page, "Annexe", [15, 33], "28", "12");
  await houseTemplate(page);
  await architectureTool(page, "architecture.datum.grid", "Datum");
  await options(page).getByLabel("Bays across").fill("4.2, 4.2, 4.2");
  await options(page).getByLabel("Bays along").fill("3.6, 3.6, 3.6");
  const before = await commandNames(page);
  await clickAt(page, [1.2, 27.2]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "grid.set"]);
  await drawn(page);
  await drawRoom(page, "bedroom", [3, 30.8], [9.2, 34.0]);
  const room = await selected(page);
  const o = (await ask<SpaceInfo>(page, "space", { id: room })).outline ?? [];
  const xs = o.map((v) => v[0]);
  expect(Math.min(...xs), "the room runs across line 5.4").toBeLessThan(5.4);
  expect(Math.max(...xs), "the room runs across line 5.4").toBeGreaterThan(5.4);

  const selection = () => page.evaluate(() => window.arcazar?.selection() ?? null);
  await useTool(page, "Select");
  await clickAt(page, [15, 42]);
  await expect.poll(selection).toBeNull();
  await clickAt(page, [5.4, 32.4]);
  await expect.poll(selection).toBe(room);
  await inStep(page);
});

/**
 * B0.18 T22, fault F23 of the R38 third sitting: with the block selected, a click inside a room
 * kept the block, a drag from inside a room moved the whole block, and a click on a grid line
 * kept the block. The rule (D-130) holds whatever is selected: a click inside a room picks the
 * room; a drag that starts inside a room moves the room; a grid line takes the click outside
 * rooms. The F16 set-up: a box of 10 by 10 m clicked at (15, 20) (x 10 to 20, y 15 to 25), its
 * grid of bays 4, 4 across and 5 along from its south-west corner (line 2 at x = 14), and a room
 * from (10.5, 16) to (13, 18) on its Ground. The block is selected by a click at (12, 23), inside
 * it, off every line and room, before each step.
 */
test("F23: with the block selected, a click or drag inside a room acts on the room; a grid line picks the grid", async ({
  page,
}) => {
  await openPlan(page, false);
  const block = await blockOnScreen(page, [15, 20], 1);
  await architectureTool(page, "architecture.datum.grid", "Datum");
  await options(page).getByLabel("Bays across").fill("4, 4");
  await options(page).getByLabel("Bays along").fill("5");
  const made = await commandNames(page);
  await clickAt(page, [10.1, 15.1]);
  await expect.poll(() => commandNames(page)).toEqual([...made, "grid.set"]);
  const grid = (await ask<{ id: string; kind: string }[]>(page, "children", { id: block })).find(
    (c) => c.kind === "grid",
  )?.id;
  if (grid === undefined) throw new Error("no grid");
  await architectureTool(page, "architecture.build.rooms-and-areas", "Build");
  await options(page).getByLabel("Level").selectOption({ label: "Box, Ground" });
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  await clickAt(page, [10.5, 16]);
  await clickAt(page, [13, 18]);
  const room = await selected(page, grid);
  const selection = () => page.evaluate(() => window.arcazar?.selection() ?? null);
  const centre = async (): Promise<[number, number] | undefined> =>
    (
      await ask<{ parameters: { footprint?: { box?: { centre: [number, number] } } } }>(
        page,
        "object",
        { id: block },
      )
    ).parameters.footprint?.box?.centre;
  const blockAt = await centre();
  await useTool(page, "Select");
  const selectBlock = async () => {
    await clickAt(page, [12, 23]);
    await expect.poll(selection).toBe(block);
  };

  // A click inside the room picks the room.
  await selectBlock();
  await clickAt(page, [11.5, 17]);
  await expect.poll(selection).toBe(room);

  // A drag that starts inside the room moves the room, not the block: one space.reshape.
  await selectBlock();
  const before = await commandNames(page);
  await drag(page, await screenOf(page, [11.5, 17]), await screenOf(page, [11.5, 20]));
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.reshape"]);
  await expect.poll(selection).toBe(room);
  expect(await centre(), "the block stays").toEqual(blockAt);

  // A click on grid line 2 at (14, 17), inside the block and outside every room, picks the grid.
  await selectBlock();
  await clickAt(page, [14, 17]);
  await expect.poll(selection).toBe(grid);
  await page.screenshot({ path: `${SCREENS}/b0-18-f23-line-after-block.png` });
  await inStep(page);
});
