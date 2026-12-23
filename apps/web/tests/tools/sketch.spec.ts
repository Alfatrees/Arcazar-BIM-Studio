/**
 * B0.5 check V8 (R9, R10): table 8.4 of the specification, with the sketch tools, by mouse and
 * keyboard as a person works. On the plot F2 (30 by 40 m, 1200 m²).
 *
 * Passes when each row matches the table, each gesture is exactly one command in the core's
 * history, undo restores, and the figures shown equal the core's at every step. Expected values
 * are the table's own, or worked out beside them.
 */
import { expect, test, type Page } from "@playwright/test";
import {
  annotate,
  blockOnScreen,
  clickAt,
  commandCount,
  drag,
  expectFiguresEqualCore,
  label,
  middleOf,
  netCount,
  openPlan,
  showProperties,
  ask,
  pixelsPerMetre,
  property,
  screenOf,
  selected,
  useTool,
} from "../canvas.js";
import { inStep } from "../session.js";
import { SCREENS } from "../workspace.js";

/** Types a value into a field of the tool options and confirms it. */
async function option(page: Page, name: string, value: string) {
  const field = page.locator("[data-tool-options]").getByLabel(name, { exact: true });
  await field.fill(value);
  await field.press("Enter");
}

/** The block's label and the room's both show, and their boxes share no area. */
async function apart(page: Page, block: string, room: string) {
  await expect(label(page, block)).toBeVisible();
  const a = await label(page, block).boundingBox();
  const b = await page.locator(`[data-plan] [data-space-label="${room}"]`).boundingBox();
  if (a === null || b === null) throw new Error("a label has no box");
  const share =
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  expect(share, `${JSON.stringify(a)} over ${JSON.stringify(b)}`).toBe(false);
}

/**
 * B0.18 T22, fault F9: a block's area label sat on a room's name and area. Since B0.21 (D-165)
 * both are annotations: the block's stands just below it, a room's inside it, and neither is
 * left out for the other.
 *
 * Set up through the screen only: Concept > Box clicked at (15, 20), 10 by 10 m (x 10 to 20,
 * y 15 to 25: 10 × 10 = 100 m²), Floors 1, Concept > Promote to > Block. A room drawn with Rooms
 * and areas on its Ground from (11, 16) to (19, 24) has the block's middle as its own: both
 * labels show, and share no area. Undo takes the room away. A small room in the block's corner
 * is drawn zoomed in to at least 40 px a metre, so that its own label fits and is seen (D-130).
 */
test("F9: a block's label and a room's label both show, and neither covers the other", async ({
  page,
}) => {
  await openPlan(page, false);
  await annotate(page);
  const block = await blockOnScreen(page, [15, 20], 1);
  await expect(label(page, block)).toHaveText("100.00 m²");
  await expect(label(page, block)).toBeVisible();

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
  await clickAt(page, [11, 16]);
  await clickAt(page, [19, 24]);
  const room = await selected(page, block);
  await expect(page.locator(`[data-plan] [data-space-label="${room}"]`)).toBeVisible();
  await apart(page, block, room);
  await page.screenshot({ path: `${SCREENS}/b0-18-f9-block-label.png` });

  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(`[data-plan] [data-space="${room}"]`)).toHaveCount(0);
  await expect(label(page, block)).toBeVisible();

  // A room in the block's south-west corner, (10.5, 15.5) to (12.5, 17.5), its label at
  // (11.5, 16.5): the block's area still shows.
  // Zoomed first with the mouse wheel on the block's west edge at (10, 16.5), which keeps the
  // room clear of the docked panels, to at least 40 px a metre, so that the 2 m room (80 px or
  // more) can hold its label (about 74 by 35 px): at the opening 12 px a metre it is 24 px and
  // its label is rightly left out (F9, 144), and the step would test nothing (D-130). The room's
  // own label is checked as shown, so the step cannot pass with it left out.
  const at = await screenOf(page, [10, 16.5]);
  await page.mouse.move(at.x, at.y);
  await page.mouse.wheel(0, -900);
  const ppm = () => page.evaluate(() => window.arcazar?.plan?.camera().ppm ?? 0);
  await expect.poll(ppm).toBeGreaterThanOrEqual(40);
  await clickAt(page, [10.5, 15.5]);
  await clickAt(page, [12.5, 17.5]);
  const corner = await selected(page, room);
  await expect(page.locator(`[data-plan] [data-space-label="${corner}"]`)).toBeVisible();
  await apart(page, block, corner);
  await inStep(page);
});

/** Types a value into a field of Properties and confirms it. */
async function typeProperty(page: Page, name: string, value: string) {
  const field = property(page, name);
  await field.fill(value);
  await field.press("Enter");
}

test("V8: table 8.4 with the sketch tools, one command per gesture, undo restores", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openPlan(page);
  await annotate(page);
  await showProperties(page);
  await expect.poll(() => commandCount(page)).toBe(1);
  await expectFiguresEqualCore(page);
  await expect(page.locator('[data-figure="plot_area"]')).toHaveText("1,200.00 m²");

  // Step 1: add a box centred at (15, 20) and type 10 by 20. Area label 200.00 m².
  await useTool(page, "Box");
  await option(page, "Width", "10");
  await option(page, "Depth", "20");
  await clickAt(page, [15, 20]);
  const box = await selected(page);
  await expect(label(page, box)).toHaveText("200.00 m²");
  await expect.poll(() => commandCount(page)).toBe(2);
  await inStep(page);
  await expectFiguresEqualCore(page);

  // Step 2: drag one handle to make it 12 by 20. 240.00 m².
  // The east side's handle, dragged 2 m east (2 × pixels per metre).
  const ppm = await pixelsPerMetre(page);
  const east = await middleOf(page, '[data-plan] [data-handle="edge+x"]');
  await drag(page, east, { x: east.x + 2 * ppm, y: east.y });
  await expect(label(page, box)).toHaveText("240.00 m²");
  await expect(property(page, "Width")).toHaveValue("12.000 m");
  await expect(property(page, "Depth")).toHaveValue("20.000 m");
  await expect.poll(() => commandCount(page)).toBe(3);
  await inStep(page);
  await expectFiguresEqualCore(page);

  // Step 3: rotate it 30°. 240.00 m², footprint turned.
  // Stretching the east side by 2 m moved the centre 1 m east, to (16, 20). The turning handle
  // is dragged 30° counter-clockwise about it; the screen's y grows downwards, so the screen
  // turn is −30°.
  const centre = await screenOf(page, [16, 20]);
  const knob = await middleOf(page, '[data-plan] [data-handle="rotate"]');
  const a = -Math.PI / 6;
  const dx = knob.x - centre.x;
  const dy = knob.y - centre.y;
  await drag(page, knob, {
    x: centre.x + dx * Math.cos(a) - dy * Math.sin(a),
    y: centre.y + dx * Math.sin(a) + dy * Math.cos(a),
  });
  await expect(label(page, box)).toHaveText("240.00 m²");
  await expect(property(page, "Rotation")).toHaveValue("30.0000°");
  await expect.poll(() => commandCount(page)).toBe(4);
  await inStep(page);
  await expectFiguresEqualCore(page);

  // Step 4: set 4 floors of 3 m. Built-up 960 m², height 12 m, coverage 0.2, ratio 0.8.
  await expect(property(page, "Floor-to-floor height")).toHaveValue("3.000 m");
  await typeProperty(page, "Floors", "4");
  await expect(page.locator('[data-figure="built_up_area"]')).toHaveText("960.00 m²");
  await expect(property(page, "Height")).toHaveValue("12.000 m");
  await expect(page.locator('[data-figure="ground_coverage"]')).toHaveText("0.20");
  await expect(page.locator('[data-figure="far_achieved"]')).toHaveText("0.80");
  await expect.poll(() => commandCount(page)).toBe(5);
  await inStep(page);
  await expectFiguresEqualCore(page);

  // Step 5: add a bubble of 50 m². Radius 3.989 m (√(50 / π) = 3.98942 m).
  await useTool(page, "Bubble");
  await option(page, "Area", "50");
  await clickAt(page, [25, 35]);
  const bubble = await selected(page, box);
  expect(bubble).not.toBe(box);
  await expect(property(page, "Radius")).toHaveValue("3.989 m");
  await expect(label(page, bubble)).toHaveText("50.00 m²");
  await expect.poll(() => commandCount(page)).toBe(6);
  await inStep(page);
  await expectFiguresEqualCore(page);

  // Step 6: draw a free shape with the vertices of F3. 75.00 m².
  await useTool(page, "Free shape");
  for (const p of [
    [0, 0],
    [10, 0],
    [10, 5],
    [5, 5],
    [5, 10],
    [0, 10],
    [0, 0],
  ] as [number, number][]) {
    await clickAt(page, p);
  }
  const free = await selected(page, bubble);
  await expect(label(page, free)).toHaveText("75.00 m²");
  await expect.poll(() => commandCount(page)).toBe(7);
  await inStep(page);
  await expectFiguresEqualCore(page);

  // Step 7: move one vertex of the free shape from (5, 5) to (6, 6). 80.00 m².
  const corner = await middleOf(page, '[data-plan] [data-handle="vertex3"]');
  const from = await screenOf(page, [5, 5]);
  expect(Math.abs(corner.x - from.x)).toBeLessThan(1.5);
  expect(Math.abs(corner.y - from.y)).toBeLessThan(1.5);
  await drag(page, corner, await screenOf(page, [6, 6]));
  await expect(label(page, free)).toHaveText("80.00 m²");
  await expect.poll(() => commandCount(page)).toBe(8);
  await inStep(page);
  await expectFiguresEqualCore(page);

  // Step 8: promote the box to a block. The same identity, now a block.
  await useTool(page, "Select");
  await clickAt(page, [16, 20]);
  expect(await selected(page, free)).toBe(box);
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  await page
    .locator('[data-bar="tools"]')
    .getByRole("button", { name: "Element", exact: true })
    .click();
  await expect
    .poll(async () => (await ask<{ kind: string }>(page, "object", { id: box })).kind)
    .toBe("block");
  await expect(property(page, "Kind")).toHaveValue("Element");
  await expect(label(page, box)).toHaveText("240.00 m²");
  await expect.poll(() => commandCount(page)).toBe(9);
  await inStep(page);
  await expectFiguresEqualCore(page);
  await page.screenshot({ path: `${SCREENS}/sketch-table-8-4-dark.png` });

  // Step 9: undo eight times. The plot alone.
  for (let i = 0; i < 8; i++) {
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(() => netCount(page)).toBe(9 - (i + 1));
  }
  await inStep(page);
  expect(await ask(page, "children", { id: "site" })).toEqual([]);
  await expect(page.locator("[data-plan] [data-label-for]")).toHaveCount(0);
  await expect(page.locator('[data-figure="plot_area"]')).toHaveText("1,200.00 m²");
  await expect(page.locator('[data-figure="footprint_area"]')).toHaveText("0.00 m²");
  await expectFiguresEqualCore(page);
});

test("V8: the keyboard reaches the same tools: place, stretch, turn, move and delete", async ({
  page,
}) => {
  await openPlan(page);
  await annotate(page);
  await showProperties(page);
  // Placing by keyboard: Enter puts the box at the centre of the view.
  await useTool(page, "Box");
  await page.locator("[data-tool-options]").getByLabel("Width", { exact: true }).fill("6");
  await page.locator("[data-tool-options]").getByLabel("Width", { exact: true }).press("Enter");
  await page.locator("[data-plan]").focus();
  await page.keyboard.press("Enter");
  const box = await selected(page);
  await expect(label(page, box)).toHaveText("60.00 m²");
  await expect.poll(() => commandCount(page)).toBe(2);

  // A side handle takes the arrow keys: one grid step per press, one command per press.
  // Width 6 + 1 = 7 m; 7 × 10 = 70 m².
  await page.locator('[data-plan] [data-handle="edge+x"]').focus();
  await page.keyboard.press("ArrowRight");
  await expect(label(page, box)).toHaveText("70.00 m²");
  await expect.poll(() => commandCount(page)).toBe(3);

  // The turning handle: 15° per press.
  await page.locator('[data-plan] [data-handle="rotate"]').focus();
  await page.keyboard.press("ArrowLeft");
  await expect(property(page, "Rotation")).toHaveValue("15.0000°");
  await expect.poll(() => commandCount(page)).toBe(4);

  // With the plan focused, arrows move the selection by one grid step.
  await page.locator("[data-plan]").focus();
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => commandCount(page)).toBe(5);

  // Delete removes it: one command; undo brings it back.
  await page.keyboard.press("Delete");
  await expect(label(page, box)).toHaveCount(0);
  await expect.poll(() => commandCount(page)).toBe(6);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(label(page, box)).toHaveText("70.00 m²");
});

test("V8: typed dimensions in Properties are exact, and a refused value is explained", async ({
  page,
}) => {
  await openPlan(page);
  await annotate(page);
  await showProperties(page);
  await useTool(page, "Box");
  await clickAt(page, [15, 20]);
  const box = await selected(page);
  await typeProperty(page, "Width", "12.5");
  await typeProperty(page, "Depth", "8");
  // 12.5 × 8 = 100 m².
  await expect(label(page, box)).toHaveText("100.00 m²");
  await expect(property(page, "Area")).toHaveValue("100.00 m²");
  // A width of nought is refused by the core, and the status bar says why.
  await typeProperty(page, "Width", "0");
  await expect(page.locator("[data-status-message]")).toContainText(/width/i);
  await expect(label(page, box)).toHaveText("100.00 m²");
});

test("V8: what is typed in Properties is kept when another change lands before Enter", async ({
  page,
}) => {
  // B0.5 T26 defect: a field was rebuilt whenever its value changed, so text typed but not yet
  // confirmed was thrown away when an earlier change landed first (pipeline run 48515018877:
  // "0" was typed, the width shown changed, and Enter sent nothing).
  await openPlan(page);
  await annotate(page);
  await showProperties(page);
  await useTool(page, "Box");
  await clickAt(page, [15, 20]);
  const box = await selected(page);
  await typeProperty(page, "Width", "12.5");
  // The default box is 10 × 10 m: 125 m², then the width typed is 0.
  await expect(label(page, box)).toHaveText("125.00 m²");
  const width = property(page, "Width");
  await width.fill("0");
  // An earlier change lands while the person is typing: the width goes back to 10 m.
  await page.evaluate(() => window.arcazar?.undo());
  await expect(label(page, box)).toHaveText("100.00 m²");
  // What the person typed is still there, and Enter sends it: the core refuses a width of 0.
  await expect(width).toHaveValue("0");
  await width.press("Enter");
  await expect(page.locator("[data-status-message]")).toContainText(/width 0/i);
  await expect(label(page, box)).toHaveText("100.00 m²");
});

test("a selection in a Properties field survives a value that lands before typing", async ({
  page,
}) => {
  // Pipeline run 48690365237: the whole width was selected to be typed over, the width shown
  // changed before the key arrived, the browser dropped the selection, and "0" was added after
  // "12.500 m". A whole-text selection now stays a whole-text selection when the value changes.
  await openPlan(page);
  await annotate(page);
  await showProperties(page);
  await useTool(page, "Box");
  await clickAt(page, [15, 20]);
  const box = await selected(page);
  await typeProperty(page, "Width", "12.5");
  const width = property(page, "Width");
  await expect(width).toHaveValue("12.500 m");
  await width.focus();
  await width.selectText();
  // A change lands while the text is selected: the width goes back to 10 m.
  await page.evaluate(() => window.arcazar?.undo());
  await expect(label(page, box)).toHaveText("100.00 m²");
  await expect(width).toHaveValue("10.000 m");
  await page.keyboard.type("7");
  await expect(width).toHaveValue("7");
});
