/**
 * B0.18 V39, `web.planning` (R48, D-122 item 4): rooms drawn by hand on any floor of a block, with
 * no programme, then moved, reshaped and renamed, all with on-screen controls.
 *
 * Set up through the screen only: Concept > Box with Width 40 and Depth 50 typed in its options,
 * clicked at (15, 20), the middle of the plan as it opens, so the box runs from (-5, -5) to
 * (35, 45) and holds every room below; Floors 3 in Properties; Concept > Promote to > Block; then
 * the plan's Fit button, so the whole block is in view. Its levels are Ground, Level 1 and
 * Level 2 (R1).
 *
 * Hand calculation of the expected values:
 * - the rectangle (0, 0) to (4, 3): 4 × 3 = 12 m²;
 * - the L (0, 5), (6, 5), (6, 8), (3, 8), (3, 10), (0, 10): 6 × 3 + 3 × 2 = 24 m²;
 * - the rectangle moved 1 m east: x from 1 to 5, still 4 × 3 = 12 m²;
 * - its east side dragged 1 m further east: x from 1 to 6, 5 × 3 = 15 m².
 * Areas are compared within 0.01 m² (areas against a hand calculation) and corners within 1 mm.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Entry, SpaceInfo } from "../../src/state/generated/core-api.js";
import {
  annotate,
  apply,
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
import { bothWindows, SCREENS } from "../workspace.js";

const AREA = 0.01;
const LENGTH = 1e-3;

async function commandNames(page: Page): Promise<string[]> {
  const history = await ask<Entry[]>(page, "history", { from: 1, limit: 1000 });
  return history.filter((e) => e.kind === "command").map((e) => e.command?.name ?? "");
}

const space = (page: Page, id: string) => ask<SpaceInfo>(page, "space", { id });
const options = (page: Page) => page.locator("[data-plan] .plan-options");

/** The smallest and largest x of a room's outline, as the core holds it. */
async function across(page: Page, id: string): Promise<[number, number]> {
  const xs = ((await space(page, id)).outline ?? []).map((v) => v[0]);
  return [Math.min(...xs), Math.max(...xs)];
}

/**
 * The set-up of every test here, through the screen only: the block (see the top of the file),
 * the plan fitted to it, then Architecture > Build > Rooms and areas with Level 1 chosen; no
 * programme is set. Returns the block and its Level 1.
 */
async function roomsOnLevel1(page: Page): Promise<{ block: string; level1: string | undefined }> {
  await openPlan(page, false);
  const block = await blockOnScreen(page, [15, 20], 3, { width: "40", depth: "50" });
  await page
    .getByRole("toolbar", { name: "Plan view controls" })
    .getByRole("button", { name: "Fit", exact: true })
    .click();
  const level1 = (await levelsOf(page, block))[1];
  expect(level1?.name).toBe("Level 1");

  // Architecture > Build > Rooms and areas, Level 1 chosen; no programme is set.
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
  await options(page).getByLabel("Level").selectOption({ label: "Box, Level 1" });
  return { block, level1: level1?.id };
}

/** A rectangle drawn by two corners on the chosen level: one `space.place`; the room's identity. */
async function rectangle(page: Page, a: [number, number], b: [number, number], other: string) {
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  const before = await commandNames(page);
  await clickAt(page, a);
  await clickAt(page, b);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  return selected(page, other);
}

test("V39: rooms drawn by hand on Level 1, moved, reshaped, renamed and undone", async ({
  page,
}) => {
  const { block, level1 } = await roomsOnLevel1(page);

  // A rectangle by two corners: one command.
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  let before = await commandNames(page);
  await clickAt(page, [0, 0]);
  await clickAt(page, [4, 3]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  const rect = await selected(page, block);
  let info = await space(page, rect);
  expect(info.level).toBe(level1);
  expect(Math.abs(info.area - 12)).toBeLessThan(AREA);
  const drawnName = info.name;

  // An L by its corners, closed with Enter: one command.
  await options(page).getByLabel("Shape").selectOption({ label: "Outline" });
  before = await commandNames(page);
  for (const p of [
    [0, 5],
    [6, 5],
    [6, 8],
    [3, 8],
    [3, 10],
    [0, 10],
  ] as [number, number][])
    await clickAt(page, p);
  await page.keyboard.press("Enter");
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  const ell = await selected(page, rect);
  info = await space(page, ell);
  expect(info.level).toBe(level1);
  expect(Math.abs(info.area - 24)).toBeLessThan(AREA);
  await page.screenshot({ path: `${SCREENS}/b0-18-v39-drawn.png` });

  // The rectangle moved 1 m east by dragging it: one command.
  await useTool(page, "Select");
  before = await commandNames(page);
  await drag(page, await screenOf(page, [1, 0.5]), await screenOf(page, [2, 0.5]));
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.reshape"]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(rect);
  const [west, east] = await across(page, rect);
  expect(Math.abs(west - 1)).toBeLessThan(LENGTH);
  expect(Math.abs(east - 5)).toBeLessThan(LENGTH);
  expect(Math.abs((await space(page, rect)).area - 12)).toBeLessThan(AREA);

  // Its east side dragged 1 m further east: one command.
  before = await commandNames(page);
  await drag(page, await screenOf(page, [5, 1.5]), await screenOf(page, [6, 1.5]));
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.reshape"]);
  expect(Math.abs((await space(page, rect)).area - 15)).toBeLessThan(AREA);
  await page.screenshot({ path: `${SCREENS}/b0-18-v39-reshaped.png` });

  // Renamed "Study" in Properties: one command.
  await showProperties(page);
  const name = property(page, "Name");
  await expect(name).toHaveValue(drawnName);
  before = await commandNames(page);
  await name.fill("Study");
  await name.press("Enter");
  await expect.poll(() => commandNames(page)).toEqual([...before, "object.set_properties"]);
  expect((await space(page, rect)).name).toBe("Study");

  // One Undo: the name is back, the area stays 15 m², and no command is added.
  before = await commandNames(page);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(async () => (await space(page, rect)).name).toBe(drawnName);
  expect(Math.abs((await space(page, rect)).area - 15)).toBeLessThan(AREA);
  expect(await commandNames(page)).toEqual(before);
  await inStep(page);
});

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The boxes of the labels shown (visible) among `labels`. */
async function shownBoxes(labels: Locator): Promise<{ text: string; box: Box }[]> {
  const out: { text: string; box: Box }[] = [];
  for (const l of await labels.all()) {
    if (!(await l.isVisible())) continue;
    const box = await l.boundingBox();
    if (box !== null) out.push({ text: (await l.textContent()) ?? "", box });
  }
  return out;
}

const crosses = (a: Box, b: Box) =>
  a.x < b.x + b.width - 0.5 &&
  b.x < a.x + a.width - 0.5 &&
  a.y < b.y + b.height - 0.5 &&
  b.y < a.y + a.height - 0.5;

/** The room's extent on the page, from its corners as the core holds them. */
async function roomBox(page: Page, id: string): Promise<Box> {
  const outline = (await ask<SpaceInfo>(page, "space", { id })).outline ?? [];
  const points = await Promise.all(outline.map((v) => screenOf(page, [v[0], v[1]])));
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** Every label of the room shown: inside its extent (within half a pixel), and no two crossing;
 * none crossing the visible square of a grip. Returns the labels shown. */
async function readable(page: Page, id: string): Promise<string[]> {
  const room = await roomBox(page, id);
  const labels = await shownBoxes(
    page.locator(`[data-plan] [data-space-label="${id}"], [data-plan] [data-room-side^="${id}:"]`),
  );
  for (const { text, box } of labels) {
    const inside =
      box.x >= room.x - 0.5 &&
      box.y >= room.y - 0.5 &&
      box.x + box.width <= room.x + room.width + 0.5 &&
      box.y + box.height <= room.y + room.height + 0.5;
    expect(
      inside,
      `"${text}" ${JSON.stringify(box)} outside the room ${JSON.stringify(room)}`,
    ).toBe(true);
  }
  for (const [i, a] of labels.entries())
    for (const b of labels.slice(i + 1))
      expect(crosses(a.box, b.box), `"${a.text}" crosses "${b.text}"`).toBe(false);
  // A grip's visible square is 8 px (the token --handle-size) at the middle of its button.
  for (const g of await page.locator("[data-plan] [data-room-handle]").all()) {
    const b = await g.boundingBox();
    if (b === null) continue;
    const square = { x: b.x + b.width / 2 - 4, y: b.y + b.height / 2 - 4, width: 8, height: 8 };
    for (const { text, box } of labels.filter((l) => !/m²/.test(l.text)))
      expect(crosses(square, box), `a grip covers "${text}"`).toBe(false);
  }
  return labels.map((l) => l.text);
}

/**
 * B0.18 T22, fault F9: a room's labels are readable. On rooms under about 4 m the
 * name, the area and the side lengths sat on top of each other, a small toilet's spilled out of
 * it, and the grips hid a digit of a side length. Expected, measured on the screen: a room's
 * labels never overlap one another or its grips, and each lies inside the room's extent or is
 * left out (hidden).
 *
 * Set up through the screen only, as in try-out C: Concept > Box, Width 12 and Depth 15, clicked
 * at (15, 20), so it runs x 9 to 21, y 12.5 to 27.5; Floors 1; Concept > Promote to > Block; the
 * plan's Fit button, then the mouse wheel to at least 25 px a metre. Rooms and areas on its Ground, no grid, so the rooms are as clicked:
 * - a living room of 3.77 × 4.77 m, (9.115, 12.615) to (12.885, 17.385);
 * - a toilet of 1.53 × 2.06 m, (13.5, 13) to (15.03, 15.06).
 * Labels are compared with their boxes in CSS pixels; a box may touch another but not cross it.
 */
test("F9: a room's labels never overlap and stay inside it, or are left out", async ({ page }) => {
  await openPlan(page, false);
  await bothWindows(page);
  await annotate(page);
  const block = await blockOnScreen(page, [15, 20], 1, { width: "12", depth: "15" });
  await page
    .getByRole("toolbar", { name: "Plan view controls" })
    .getByRole("button", { name: "Fit", exact: true })
    .click();
  // Zoomed in on the rooms with the mouse wheel to at least 25 px a metre, as in the try-out
  // (23 px a metre): the living room is then 3.77 × 25 = 94 px wide or more.
  const middle = await screenOf(page, [12.5, 15]);
  await page.mouse.move(middle.x, middle.y);
  await expect
    .poll(async () => {
      await page.mouse.wheel(0, -200);
      return page.evaluate(() => window.arcazar?.plan?.camera().ppm ?? 0);
    })
    .toBeGreaterThanOrEqual(25);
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
  await options(page).getByLabel("Level").selectOption({ label: "Box, Ground" });
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  await clickAt(page, [9.115, 12.615]);
  await clickAt(page, [12.885, 17.385]);
  const living = await selected(page, block);
  await clickAt(page, [13.5, 13]);
  await clickAt(page, [15.03, 15.06]);
  const toilet = await selected(page, living);
  expect(
    Math.abs((await ask<SpaceInfo>(page, "space", { id: toilet })).area - 3.1518),
  ).toBeLessThan(0.01);

  // Nothing selected: each room's name and area inside it, or left out. The living room's
  // fit at this scale and show.
  await useTool(page, "Select");
  await clickAt(page, [22.5, 14]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection() ?? null)).toBeNull();
  await page.screenshot({ path: `${SCREENS}/b0-18-f9-rest.png` });
  await expect(page.locator(`[data-plan] [data-space-label="${living}"]`)).toBeVisible();
  expect((await readable(page, living)).join(" ")).toMatch(/17\.98 m²/);
  await readable(page, toilet);
  await page.screenshot({ path: `${SCREENS}/b0-18-f9-labels.png` });

  // Each room selected: its side lengths shown clear of the name, of each other and of the grips.
  for (const id of [living, toilet]) {
    await clickAt(page, id === living ? [10, 16] : [14.2, 14]);
    await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(id);
    await expect(page.locator(`[data-plan] [data-room-side^="${id}:"]`)).toHaveCount(4);
    await readable(page, id);
    await page.screenshot({
      path: `${SCREENS}/b0-18-f9-labels-${id === living ? "living" : "toilet"}.png`,
    });
  }
  await inStep(page);
});

/**
 * B0.18 T22, fault F24 of the R38 third sitting: at 1:133 a selected 1.50 × 2.00 m toilet's side
 * grips sat on its area label, which read "99 m" for "2.99 m²". The selected room's label always
 * shows (it is the room's move grip), so it is placed clear of the room's grips. Set up through
 * the screen only: the Box tool's 12 × 15 m block at (15, 20), Floors 1, the plan's Fit button,
 * then the mouse wheel out to at most 30 px a metre (1:133 is 28.4 px a metre); a toilet drawn as
 * a rectangle from (13.5, 13) to (15, 15) on its Ground: 1.5 × 2.0 = 3.00 m². At that scale the
 * room is at most 1.5 × 30 = 45 px wide, narrower than its area label, as in the try-out.
 */
test("F24: a small selected room's grips stay clear of its area label", async ({ page }) => {
  await openPlan(page, false);
  await annotate(page);
  const block = await blockOnScreen(page, [15, 20], 1, { width: "12", depth: "15" });
  await page
    .getByRole("toolbar", { name: "Plan view controls" })
    .getByRole("button", { name: "Fit", exact: true })
    .click();
  const middle = await screenOf(page, [14.25, 14]);
  await page.mouse.move(middle.x, middle.y);
  await expect
    .poll(async () => {
      await page.mouse.wheel(0, 100);
      return page.evaluate(() => window.arcazar?.plan?.camera().ppm ?? 0);
    })
    .toBeLessThanOrEqual(30);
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
  await options(page).getByLabel("Level").selectOption({ label: "Box, Ground" });
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  await clickAt(page, [13.5, 13]);
  await clickAt(page, [15, 15]);
  const toilet = await selected(page, block);
  expect(Math.abs((await ask<SpaceInfo>(page, "space", { id: toilet })).area - 3)).toBeLessThan(
    0.01,
  );
  await useTool(page, "Select");
  await clickAt(page, [14.25, 14]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(toilet);

  const label = page.locator(`[data-plan] [data-space-label="${toilet}"]`);
  await expect(label).toBeVisible();
  await expect(label.locator("span").nth(1)).toHaveText("3.00 m²");
  const box = await label.boundingBox();
  const room = await roomBox(page, toilet);
  if (box === null) throw new Error("the label has no box");
  // The case of the fault: the label is wider than the room.
  expect(box.width, `label ${JSON.stringify(box)}, room ${JSON.stringify(room)}`).toBeGreaterThan(
    room.width,
  );
  // A grip's visible square is 8 px (the token --handle-size) at the middle of its button.
  const grips = page.locator("[data-plan] [data-room-handle]");
  await expect(grips).toHaveCount(8);
  for (const g of await grips.all()) {
    const b = await g.boundingBox();
    if (b === null) continue;
    const square = { x: b.x + b.width / 2 - 4, y: b.y + b.height / 2 - 4, width: 8, height: 8 };
    expect(
      crosses(square, box),
      `grip ${String(await g.getAttribute("data-room-handle"))} ${JSON.stringify(square)} covers the label ${JSON.stringify(box)}`,
    ).toBe(false);
  }
  await page.screenshot({ path: `${SCREENS}/b0-18-f24-small-room-selected.png` });
  await inStep(page);
});

/**
 * Review of pull request 98: rooms never take a press meant for the plan. With a block selected,
 * a drag inside it outside its rooms moves the block (one `object.transform`) and does not edit
 * the room; with nothing selected, a click on the room picks the room. Since fault F23 (B0.18
 * T22, D-130) a press inside a room is the room's whatever is selected, so the block is dragged
 * from (6, 0.5), inside it and 2 m east of the room, to (8, 0.5). Since the owner's fault O1
 * (B0.18 T22, D-130: rooms move with their block) the room is carried by the block: every corner,
 * in the same order, is moved by exactly the block's own move, read from the core before and after.
 */
test("a selected block is dragged by a press outside its rooms; with nothing selected the room is picked", async ({
  page,
}) => {
  const { block } = await roomsOnLevel1(page);
  const room = await rectangle(page, [0, 0], [4, 3], block);
  const outline = (await space(page, room)).outline ?? [];
  const centre = async (): Promise<[number, number]> => {
    const o = await ask<{ parameters: { footprint?: { box?: { centre: [number, number] } } } }>(
      page,
      "object",
      { id: block },
    );
    const c = o.parameters.footprint?.box?.centre;
    if (c === undefined) throw new Error("the block is not a box");
    return c;
  };
  const [x0, y0] = await centre();
  const drawnRoom = () => page.locator(`[data-space="${room}"]`).getAttribute("points");
  const drawnBefore = await drawnRoom();

  await useTool(page, "Select");
  await clickAt(page, [10, 10]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(block);
  const before = await commandNames(page);
  await drag(page, await screenOf(page, [6, 0.5]), await screenOf(page, [8, 0.5]));
  await expect.poll(() => commandNames(page)).toEqual([...before, "object.transform"]);
  expect(await page.evaluate(() => window.arcazar?.selection())).toBe(block);
  const [x1, y1] = await centre();
  // Dragged from x 6 to x 8: the block moved about 2 m east.
  expect(Math.abs(x1 - x0 - 2), `the block moved by ${String([x1 - x0, y1 - y0])}`).toBeLessThan(
    0.1,
  );
  const moved = (await space(page, room)).outline ?? [];
  expect(moved.length).toBe(outline.length);
  for (const [i, [x, y, z]] of outline.entries()) {
    const m = moved[i] ?? [NaN, NaN, NaN];
    expect(Math.abs(m[0] - (x + x1 - x0)), `corner ${String(i + 1)} x`).toBeLessThan(1e-9);
    expect(Math.abs(m[1] - (y + y1 - y0)), `corner ${String(i + 1)} y`).toBeLessThan(1e-9);
    expect(m[2], `corner ${String(i + 1)} height`).toBe(z);
  }

  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection() ?? null)).toBeNull();
  // The room now stands where the block carried it: once it is drawn there, the press is on its
  // moved place.
  await expect.poll(drawnRoom).not.toBe(drawnBefore);
  await clickAt(page, [1 + x1 - x0, 0.5 + y1 - y0]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(room);
  expect(await commandNames(page)).toEqual([...before, "object.transform"]);
  await inStep(page);
});

/**
 * B0.18 T22 (CI fault of PR 158 in F9): the Room tool's first corner, clicked while the room
 * before it is still on its way, is kept when that room lands. The plan's model follows the core
 * after the command's answer; F15 dropped a pending corner on any change of the model, so the
 * room just placed landing dropped the next room's first corner. An Undo now keeps it too (D-152
 * item 5, D-158).
 * Screen only: the V39 block, Level 1; a rectangle from (0, 0) to (4, 3), and the next room's
 * first corner (6, 0) clicked at once; once the plan has drawn the first room, its second corner
 * (9, 3): 3 × 3 = 9 m², two `space.place`.
 */
test("the Room tool's first corner clicked while the room before lands is kept", async ({
  page,
}) => {
  const { block } = await roomsOnLevel1(page);
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  const [a, b, c, d] = await Promise.all(
    (
      [
        [0, 0],
        [4, 3],
        [6, 0],
        [9, 3],
      ] as [number, number][]
    ).map((p) => screenOf(page, p)),
  );
  if (a === undefined || b === undefined || c === undefined || d === undefined)
    throw new Error("no points");
  const before = await commandNames(page);
  await page.mouse.click(a.x, a.y);
  await page.mouse.click(b.x, b.y);
  await page.mouse.click(c.x, c.y);
  const first = await selected(page, block);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  await drawn(page);
  await page.mouse.click(d.x, d.y);
  const second = await selected(page, first);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place", "space.place"]);
  expect(Math.abs((await space(page, second)).area - 9)).toBeLessThan(AREA);
  await inStep(page);
});

/**
 * Review of pull request 160, changed by D-152 item 5 (D-158): Undo pressed right after a room is
 * placed, with the next room's first corner already clicked, keeps that corner and says the model
 * changed, even while the placed room is on its way to the plan (it dropped the corner under
 * F15). Screen only, the V39 block: a rectangle (0, 0)–(4, 3), the next corner (6, 0) and Undo
 * at once; once the plan has drawn the result, a click at (9, 3) is the opposite corner: a room
 * of 3 × 3 = 9 m² from (6, 0).
 */
test("Undo right after a room is placed keeps the next room's first corner", async ({ page }) => {
  const { block } = await roomsOnLevel1(page);
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  const [a, b, c, d] = await Promise.all(
    (
      [
        [0, 0],
        [4, 3],
        [6, 0],
        [9, 3],
      ] as [number, number][]
    ).map((p) => screenOf(page, p)),
  );
  if (a === undefined || b === undefined || c === undefined || d === undefined)
    throw new Error("no points");
  const before = await commandNames(page);
  const undo = page.getByRole("button", { name: "Undo", exact: true });
  await page.mouse.click(a.x, a.y);
  await page.mouse.click(b.x, b.y);
  await page.mouse.click(c.x, c.y);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  const placed = await selected(page, block);
  await undo.click();
  await expect(page.locator("[data-plan] [data-space]")).toHaveCount(0);
  await drawn(page);
  await expect(page.locator("[data-status-message]")).toHaveText(
    "The model changed. Your 1 corner is kept and checked when you finish.",
  );
  await page.mouse.click(d.x, d.y);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place", "space.place"]);
  const room = await selected(page, placed);
  expect(Math.abs((await space(page, room)).area - 9)).toBeLessThan(AREA);
  await inStep(page);
});

/**
 * Recheck of pull request 160, changed by D-152 item 5 (D-158): Undo pressed right after a room's
 * second corner, with the next room's first corner clicked before it, keeps that corner, whether
 * the Undo reaches the core before or after the room (it dropped the corner under F15). Screen
 * only, the V39 block: a rectangle (0, 0)–(4, 3), the next corner (6, 0) and Undo at once; once
 * the plan has drawn the result, a click at (9, 3) is the opposite corner: one more room, of
 * 3 × 3 = 9 m² from (6, 0).
 */
test("Undo pressed right after a room's second corner keeps the next first corner", async ({
  page,
}) => {
  const { block } = await roomsOnLevel1(page);
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  const [a, b, c, d] = await Promise.all(
    (
      [
        [0, 0],
        [4, 3],
        [6, 0],
        [9, 3],
      ] as [number, number][]
    ).map((p) => screenOf(page, p)),
  );
  if (a === undefined || b === undefined || c === undefined || d === undefined)
    throw new Error("no points");
  const undo = page.getByRole("button", { name: "Undo", exact: true });
  await page.mouse.click(a.x, a.y);
  await page.mouse.click(b.x, b.y);
  await page.mouse.click(c.x, c.y);
  await undo.click();
  await expect.poll(async () => (await commandNames(page)).includes("space.place")).toBe(true);
  await drawn(page);
  const placed = await selected(page, block);
  const before = await commandNames(page);
  await page.mouse.click(d.x, d.y);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  const room = await selected(page, placed);
  expect(Math.abs((await space(page, room)).area - 9)).toBeLessThan(AREA);
  await inStep(page);
});

/**
 * Review of pull request 98: Backspace past the last corner of an outline does nothing (the
 * selected room stays), and Enter after Shape is switched to Rectangle places no outline. Since
 * D-152 the switch waits until the corners are discarded (D-158 item 5).
 */
test("Backspace in an empty outline and Enter after switching to Rectangle change nothing", async ({
  page,
}) => {
  const { block } = await roomsOnLevel1(page);
  const room = await rectangle(page, [0, 0], [4, 3], block);
  const before = await commandNames(page);

  await options(page).getByLabel("Shape").selectOption({ label: "Outline" });
  await clickAt(page, [0, 5]);
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  expect(await commandNames(page)).toEqual(before);
  expect(await page.evaluate(() => window.arcazar?.selection())).toBe(room);

  for (const p of [
    [0, 5],
    [6, 5],
    [6, 8],
  ] as [number, number][])
    await clickAt(page, p);
  // The Shape does not change under unfinished corners (D-152, D-158 item 5): it goes back and
  // says so; Escape twice discards the three corners, and then it changes.
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  await expect(page.locator("[data-status-message]")).toHaveText(
    "Finish or discard the corners first, then change the shape.",
  );
  await expect(options(page).getByLabel("Shape")).toHaveValue("outline");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  // A click starts a rectangle and puts the keys on the plan; Enter then has no outline to close.
  // The rectangle's second corner then makes the one command expected: commands go to the core
  // in order, so a deleted room or a wrongly placed outline would stand before it.
  await clickAt(page, [10, 10]);
  await page.keyboard.press("Enter");
  await clickAt(page, [12, 12]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  expect((await space(page, room)).name).not.toBe("");
  await inStep(page);
});

/**
 * B0.18 T22, fault F15, changed by D-152 (B0.19 V5, D-158): Escape once asks and keeps the Room
 * tool's pending first corner, a second Escape drops it; an Undo keeps it and says the model
 * changed. A first corner clicked at (0, 0), then Escape twice; the next two clicks, (10, 10)
 * and (14, 13), make a room of 4 × 3 = 12 m² (not 14 × 13 = 182 m² from the dropped corner). A
 * first corner clicked at (20, 20), then Undo (the 12 m² room goes); the next click, (24, 23),
 * makes a room of 4 × 3 = 12 m² from the kept corner. An Undo also keeps the corners of a
 * half-drawn Outline room (it dropped them under F15, review of #137).
 */
test("F15: Escape twice drops the Room tool's first corner; an Undo keeps it", async ({ page }) => {
  const { block } = await roomsOnLevel1(page);
  await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
  const status = page.locator("[data-status-message]");

  await clickAt(page, [0, 0]);
  await page.keyboard.press("Escape");
  await expect(status).toHaveText("Press Escape again to discard 1 corner.");
  await page.keyboard.press("Escape");
  const first = await rectangle(page, [10, 10], [14, 13], block);
  expect(Math.abs((await space(page, first)).area - 12)).toBeLessThan(AREA);

  await clickAt(page, [20, 20]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(`[data-plan] [data-space="${first}"]`)).toHaveCount(0);
  await expect(status).toHaveText(
    "The model changed. Your 1 corner is kept and checked when you finish.",
  );
  let before = await commandNames(page);
  await clickAt(page, [24, 23]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  const second = await selected(page, first);
  expect(Math.abs((await space(page, second)).area - 12)).toBeLessThan(AREA);
  const [west, east] = await across(page, second);
  expect(Math.abs(west - 20)).toBeLessThan(LENGTH);
  expect(Math.abs(east - 24)).toBeLessThan(LENGTH);

  // Outline: three corners clicked, (26, 0), (30, 0), (30, 3), then Undo (the second room goes);
  // the corners stay, and a fourth, (26, 3), closed with Enter, makes a room of 4 × 3 = 12 m²
  // with those four corners only.
  await options(page).getByLabel("Shape").selectOption({ label: "Outline" });
  for (const p of [
    [26, 0],
    [30, 0],
    [30, 3],
  ] as [number, number][])
    await clickAt(page, p);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(`[data-plan] [data-space="${second}"]`)).toHaveCount(0);
  await expect(status).toHaveText(
    "The model changed. Your 3 corners are kept and checked when you finish.",
  );
  before = await commandNames(page);
  await clickAt(page, [26, 3]);
  await page.keyboard.press("Enter");
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  const third = await selected(page, second);
  const info = await space(page, third);
  expect(info.outline?.length).toBe(4);
  expect(Math.abs(info.area - 12)).toBeLessThan(AREA);
  await page.screenshot({ path: `${SCREENS}/b0-18-f15-pending-corner.png` });
  await inStep(page);
});

/** The Architecture tab's control `id`, from its bar or from its group's list. */
async function architecture(page: Page, id: string, group: string): Promise<void> {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Architecture", exact: true }).click();
  const onBar = page.locator(`[data-bar="tools"] [data-control="${id}"]`);
  if ((await onBar.count()) === 0) {
    await page.getByRole("button", { name: `All ${group} tools` }).click();
    await page.getByRole("dialog").locator(`[data-control="${id}"]`).click();
  } else await onBar.click();
}

/** The corners of a room as the core holds them, in millimetres, in order round the room. */
const millimetres = async (page: Page, id: string) =>
  ((await space(page, id)).outline ?? []).map(([x, y]) => [
    Math.round(x * 1000),
    Math.round(y * 1000),
  ]);

/**
 * B0.26, backlog 65: with the plan's Snap button off the Grid and Room tools put things where
 * they are clicked. The V39 element runs from (-5, -5). A grid clicked at (-4.8, -4.8), 0.28 m
 * from the corner (Snap would move it there, within 0.3 m): line 1 at x -4.8, line A at y -4.8.
 * Its wall faces are 0.115 m inside its lines (half a 0.23 m wall): -4.685 and, with bays of 4
 * and 5 m, -0.915 across and 0.085 along. A room clicked from (-4.6, -4.6) to (-1, 0) stands
 * 0.085 m from each face, and stays as clicked.
 */
test("Snap off: a grid and a room land where they were clicked (B0.26)", async ({ page }) => {
  const { block } = await roomsOnLevel1(page);
  const snap = page
    .getByRole("toolbar", { name: "Plan view controls" })
    .getByRole("button", { name: "Snap" });
  await snap.click();
  await expect(snap).toHaveAttribute("aria-pressed", "false");
  await architecture(page, "architecture.datum.grid", "Datum");
  await options(page).getByLabel("Bays across").fill("4, 4");
  await options(page).getByLabel("Bays along").fill("5");
  let before = await commandNames(page);
  await clickAt(page, [-4.8, -4.8]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "grid.set"]);
  const grid = (await ask<{ id: string; kind: string }[]>(page, "children", { id: block })).find(
    (c) => c.kind === "grid",
  );
  const { lines } = await ask<{ lines: { label: string; start: [number, number] }[] }>(
    page,
    "grid",
    { id: grid?.id },
  );
  expect(Math.abs((lines.find((l) => l.label === "1")?.start[0] ?? NaN) + 4.8)).toBeLessThan(
    LENGTH,
  );
  expect(Math.abs((lines.find((l) => l.label === "A")?.start[1] ?? NaN) + 4.8)).toBeLessThan(
    LENGTH,
  );
  await drawn(page);

  await architecture(page, "architecture.build.rooms-and-areas", "Build");
  before = await commandNames(page);
  await clickAt(page, [-4.6, -4.6]);
  await clickAt(page, [-1, 0]);
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.place"]);
  const outline = (await space(page, await selected(page, block))).outline ?? [];
  for (const [i, [x, y]] of (
    [
      [-4.6, -4.6],
      [-1, -4.6],
      [-1, 0],
      [-4.6, 0],
    ] as [number, number][]
  ).entries()) {
    expect(Math.abs((outline[i]?.[0] ?? NaN) - x), `corner ${String(i)} x`).toBeLessThan(LENGTH);
    expect(Math.abs((outline[i]?.[1] ?? NaN) - y), `corner ${String(i)} y`).toBeLessThan(LENGTH);
  }
  await inStep(page);
});

/**
 * B0.26, backlog 67: a name typed in Properties and left by a press straight on another room, or
 * on a grid's bubble, is stored for the room it was typed for.
 */
test("a room's typed name is kept when another room or a grid is pressed (B0.26)", async ({
  page,
}) => {
  const { block } = await roomsOnLevel1(page);
  const first = await rectangle(page, [0, 0], [4, 3], block);
  const second = await rectangle(page, [10, 0], [14, 3], first);
  await apply(page, {
    name: "grid.set",
    version: 1,
    args: {
      id: "0193d000000070008000000000000abc",
      block,
      origin: [0, 10],
      across: [4, 4],
      along: [5],
    },
  });
  await useTool(page, "Select");
  await clickAt(page, [1, 0.5]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(first);
  await showProperties(page);
  await property(page, "Name").fill("Study");
  await clickAt(page, [11, 0.5]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(second);
  await expect.poll(async () => (await space(page, first)).name).toBe("Study");
  const other = (await space(page, second)).name;
  expect(other).not.toBe("Study");

  await expect(property(page, "Name")).toHaveValue(other);
  await property(page, "Name").fill("Store");
  await page.locator("[data-plan] [data-grid-bubble]").first().click();
  await expect.poll(async () => (await space(page, second)).name).toBe("Store");
  expect((await space(page, first)).name).toBe("Study");
  await inStep(page);
});

/**
 * B0.26, backlog 70: while the core is asked where a dragged room snaps (planted slow, 1.5 s),
 * a rename, a command of the page's link and the project's form all wait and are not refused:
 * the drag's own change is stored first, then theirs.
 */
test("other commands wait for a dragged room's own change (B0.26)", async ({ page }) => {
  const { block } = await roomsOnLevel1(page);
  const room = await rectangle(page, [0, 0], [4, 3], block);
  await useTool(page, "Select");
  await showProperties(page);
  await expect(property(page, "Name")).toBeVisible();
  await page.evaluate(() => {
    sessionStorage.setItem("arcazar.plant", "web.planning.snap_slow");
  });
  let before = await commandNames(page);
  await drag(page, await screenOf(page, [1, 0.5]), await screenOf(page, [2, 0.5]));
  await property(page, "Name").fill("Study");
  await property(page, "Name").press("Enter");
  await page.evaluate(() => {
    void window.arcazar?.apply({
      name: "project.set_info",
      version: 1,
      args: {
        name: "Renamed",
        units: "m",
        number_format: { decimals: 2, grouping: "international" },
      },
    });
  });
  // The rename reads the name's position before it is sent, so either of the two may be asked first.
  await expect.poll(async () => (await commandNames(page)).length).toBe(before.length + 3);
  const after = await commandNames(page);
  expect(after.slice(0, before.length + 1)).toEqual([...before, "space.reshape"]);
  expect(after.slice(before.length + 1).sort()).toEqual([
    "object.set_properties",
    "project.set_info",
  ]);
  expect((await space(page, room)).name).toBe("Study");
  await drawn(page);

  await page.getByRole("tab", { name: "Manage", exact: true }).click();
  before = await commandNames(page);
  await drag(page, await screenOf(page, [2, 0.5]), await screenOf(page, [3, 0.5]));
  await page
    .locator('[data-bar="tools"] [data-control="manage.manage.project-information-and-units"]')
    .click();
  const form = page.locator('[data-panel="site"]');
  await form.getByLabel("Project name").fill("From the form");
  await form.getByRole("button", { name: "Apply", exact: true }).click();
  await expect
    .poll(() => commandNames(page))
    .toEqual([...before, "space.reshape", "project.set_info"]);
  await page.evaluate(() => {
    sessionStorage.removeItem("arcazar.plant");
  });
  await inStep(page);
});

/**
 * B0.26, review S1: the Elements table is saved through a route of its own. An edit there while a
 * dragged room is on its way waits until the drag's change is stored (its request is held 0.5 s
 * here), so neither is lost. The room, 12 by 9 m, is pressed well inside, clear of its grips.
 */
test("an Elements edit after a drag waits until the drag is stored (B0.26)", async ({ page }) => {
  const { block } = await roomsOnLevel1(page);
  const room = await rectangle(page, [0, 0], [12, 9], block);
  await useTool(page, "Select");
  await showProperties(page);
  await inStep(page);
  const panel = page.locator('[data-panel="properties"]');
  await panel.getByRole("tab", { name: "Elements", exact: true }).click();
  const width = panel
    .locator(`[data-element-row="${block}"]`)
    .getByLabel("Box: Width", { exact: true });
  await expect(width).toBeVisible();
  await page.route("**/commands", async (route) => {
    await new Promise((done) => setTimeout(done, 500));
    await route.continue();
  });
  await page.evaluate(() => {
    sessionStorage.setItem("arcazar.plant", "web.planning.snap_slow");
  });
  const before = await commandNames(page);
  await drag(page, await screenOf(page, [3, 2]), await screenOf(page, [4, 2]));
  await width.fill("41");
  await width.press("Enter");
  await expect
    .poll(() => commandNames(page), { timeout: 15_000 })
    .toEqual([...before, "space.reshape", "object.set_properties"]);
  await page.evaluate(() => {
    sessionStorage.removeItem("arcazar.plant");
  });
  await inStep(page);
  const [west] = await across(page, room);
  expect(Math.abs(west - 1)).toBeLessThan(LENGTH);
});

/**
 * B0.26, backlog 71: a corner dragged along its side's line by a hand that shakes 2 px keeps the
 * side straight. The rectangle (0, 0) to (4, 3): its corner (4, 3) dragged 1 m east and 2 px
 * down lands at y 3 exactly; its corner (0, 0) dragged 2 px each way, a press of the hand and no
 * drag along either side, changes nothing.
 */
test("a corner dragged along its side with a 2 px shake keeps the side straight (B0.26)", async ({
  page,
}) => {
  const { block } = await roomsOnLevel1(page);
  const room = await rectangle(page, [0, 0], [4, 3], block);
  const start = await millimetres(page, room);
  const [corner] = start.slice(2, 3);
  await useTool(page, "Select");
  const before = await commandNames(page);
  const from = await screenOf(page, [4, 3]);
  const to = await screenOf(page, [5, 3]);
  await drag(page, from, { x: to.x, y: to.y + 2 });
  await expect.poll(() => commandNames(page)).toEqual([...before, "space.reshape"]);
  const after = await millimetres(page, room);
  expect(after[2]?.[1]).toBe(corner?.[1]);
  expect(Math.abs((after[2]?.[0] ?? NaN) - 5000)).toBeLessThanOrEqual(1);
  expect(after.filter((_, i) => i !== 2)).toEqual(start.filter((_, i) => i !== 2));
  await drawn(page);

  const low = await screenOf(page, [0, 0]);
  await drag(page, low, { x: low.x + 2.5, y: low.y + 2.5 });
  expect(await commandNames(page)).toEqual([...before, "space.reshape"]);
  expect(await millimetres(page, room)).toEqual(after);
  await inStep(page);
});
