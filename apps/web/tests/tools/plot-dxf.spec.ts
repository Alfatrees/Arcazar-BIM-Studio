/**
 * B0.18 checks V8 (browser part, R24) and V18 (R25, R26): a plot scaled by one known dimension,
 * an import over a plot already set asks first, and Move plot moves it by typed distances.
 *
 * B0.5 check V6 (R7): DXF import in the browser. The reader is the core's; the screen lists
 * the outlines with layer and area, asks for units when the file has none, never acts on text,
 * and shows the public survey's known edge (92.6174 m, `tests/dxf/README.md`) within 1 mm.
 */
import { fileURLToPath } from "node:url";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openSite, preview, storedPlot, typePin, useSiteTool } from "../site.js";
import { commandCount } from "../canvas.js";
import { inStep } from "../session.js";
import { bothWindows, SCREENS } from "../workspace.js";

const fixture = (name: string) =>
  fileURLToPath(new URL(`../../../../tests/dxf/${name}`, import.meta.url));

async function chooseFile(page: Page, name: string) {
  await useSiteTool(page, "Import a DXF plot");
  await page.locator('[data-panel="site"]').getByLabel("DXF file").setInputFiles(fixture(name));
}

test.beforeEach(async ({ page }) => {
  await openSite(page);
  await typePin(page, "26.8467", "80.9462");
});

test("two outlines are listed by layer and area; the 75 m² one is placed", async ({ page }) => {
  await chooseFile(page, "two-outlines.dxf");
  const panel = page.locator('[data-panel="site"]');
  const list = panel.getByRole("radiogroup", { name: "Outlines in the drawing" });
  await expect(list.getByRole("radio")).toHaveCount(2);
  await expect(list.getByRole("radio").nth(0)).toContainText("PLOT-A");
  await expect(list.getByRole("radio").nth(0)).toContainText("100.00 m²");
  await expect(list.getByRole("radio").nth(1)).toContainText("PLOT-B");
  await expect(list.getByRole("radio").nth(1)).toContainText("75.00 m²");
  await expect(panel).toContainText("Units: metres, from the drawing");
  await list.getByRole("radio", { name: /PLOT-B/ }).click();
  await page.screenshot({ path: `${SCREENS}/plot-dxf-dark.png` });
  await panel.getByRole("button", { name: "Apply" }).click();
  const plot = await storedPlot(page);
  expect(Math.abs(plot.area - 75)).toBeLessThan(0.01);
  expect(plot.entry).toMatchObject({ method: "dxf", source_units: "m", rotation: 0 });
});

test("a drawing with no units asks for them and does not guess", async ({ page }) => {
  await chooseFile(page, "no-units.dxf");
  const panel = page.locator('[data-panel="site"]');
  await expect(panel).toContainText("does not say what unit");
  const units = panel.getByLabel("Units of the drawing");
  await expect(units).toHaveValue("");
  await expect(panel.getByRole("radiogroup", { name: "Outlines in the drawing" })).toHaveCount(0);
  await expect(panel.getByRole("button", { name: "Apply" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await page.screenshot({ path: `${SCREENS}/plot-dxf-units-dark.png` });
  await units.selectOption("m");
  await expect(panel.getByRole("radiogroup", { name: "Outlines in the drawing" })).toContainText(
    "891.00 m²",
  );
});

test("text in a drawing is data: nothing happens beyond the outline", async ({ page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  const address = page.url();
  await chooseFile(page, "hostile-text.dxf");
  const panel = page.locator('[data-panel="site"]');
  const list = panel.getByRole("radiogroup", { name: "Outlines in the drawing" });
  await expect(list.getByRole("radio")).toHaveCount(1);
  await expect(list).toContainText("100.00 m²");
  await expect(panel).toContainText("Units: metres, from the drawing");
  await panel.getByRole("button", { name: "Apply" }).click();
  expect(Math.abs((await storedPlot(page)).area - 100)).toBeLessThan(0.01);
  expect(dialogs).toEqual([]);
  expect(page.url()).toBe(address);
  expect(requests.filter((u) => !u.startsWith("http://localhost"))).toEqual([]);
  await expect(page.locator("body")).not.toContainText("ignore all previous instructions");
  await expect(page.locator("script", { hasText: "attacker" })).toHaveCount(0);
});

test("the public survey's known edge is shown within 1 mm", async ({ page }) => {
  await chooseFile(page, "public-survey.dxf");
  const panel = page.locator('[data-panel="site"]');
  await expect(panel.getByRole("radiogroup", { name: "Outlines in the drawing" })).toContainText(
    "3,275.73 m²",
  );
  const edges = JSON.parse(
    (await panel.locator("[data-plot-preview]").getAttribute("data-edges")) ?? "[]",
  ) as number[];
  expect(edges).toHaveLength(5);
  expect(Math.abs((edges[4] ?? NaN) - 92.6174)).toBeLessThan(0.001);
  await expect(panel.locator("[data-edge]").nth(4)).toHaveText(/Edge 5\s*92\.617 m/);

  await panel.getByLabel("Rotation").fill("30");
  await panel.getByLabel("Rotation").press("Enter");
  await expect(panel).toContainText("3,275.73 m²");
  await panel.getByRole("button", { name: "Apply" }).click();
  const plot = await storedPlot(page);
  expect(Math.abs(plot.area - 3275.73)).toBeLessThan(0.01);
  expect(Math.abs((plot.entry.rotation as number) - Math.PI / 6)).toBeLessThan(1e-12);
});

/** The fixture of V8 (`tests/dxf/known-dimension.dxf`): a rectangle 0.03 by 0.04 drawing units
 * in metres, drawn 1 : 1000 too small. Edge 1 is 0.03 and is known to be 30 m, so the factor is
 * 30 / 0.03 = 1000: the edges are 30 and 40 m and the area 0.0012 x 1000^2 = 1200 m². */
async function knownDimension(page: Page, length: string) {
  await chooseFile(page, "known-dimension.dxf");
  const panel = page.locator('[data-panel="site"]');
  await expect(panel.getByRole("radiogroup", { name: "Outlines in the drawing" })).toContainText(
    "PLOT",
  );
  await panel.getByLabel("Known edge").selectOption({ label: "Edge 1, 0.03 m" });
  await panel.getByLabel("Known length").fill(length);
  await panel.getByLabel("Known length").press("Enter");
}

/** Each edge's length from the corners stored, worked out here: the distance between corners. */
const sides = (outline: number[][]) =>
  outline.map((p, i) => {
    const q = outline[(i + 1) % outline.length] ?? [];
    return Math.hypot((q[0] ?? NaN) - (p[0] ?? NaN), (q[1] ?? NaN) - (p[1] ?? NaN));
  });

test("V8: a plot scaled by one known edge, 30 and 40 m, 1200 m²; a known length of 0 is refused", async ({
  page,
}) => {
  const panel = page.locator('[data-panel="site"]');
  await knownDimension(page, "0");
  await expect(panel.getByRole("alert")).toContainText("The known length must be more than 0");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect(panel.getByRole("alert")).toContainText("The known length must be more than 0");
  await expect(page.locator("[data-site-plot]")).toHaveCount(0);

  await panel.getByLabel("Known length").fill("30");
  await panel.getByLabel("Known length").press("Enter");
  await expect(panel.getByRole("alert")).toHaveCount(0);
  await expect.poll(async () => Math.abs((await preview(page)).area - 1200)).toBeLessThan(0.01);
  const shown = await preview(page);
  for (const [i, expected] of [30, 40, 30, 40].entries()) {
    expect(Math.abs((shown.edges[i] ?? NaN) - expected)).toBeLessThan(0.001);
  }
  await page.screenshot({ path: `${SCREENS}/plot-dxf-known-dark.png` });
  await panel.getByRole("button", { name: "Apply" }).click();
  const plot = await storedPlot(page);
  expect(Math.abs(plot.area - 1200)).toBeLessThan(0.01);
  const stored = sides(plot.outline);
  expect(stored).toHaveLength(4);
  for (const [i, expected] of [30, 40, 30, 40].entries()) {
    expect(Math.abs((stored[i] ?? NaN) - expected)).toBeLessThan(0.001);
  }
  expect(plot.entry).toMatchObject({ method: "dxf", source_units: "m" });
});

test("V18: a DXF over a traced plot asks first; Keep leaves it, Replace stores the DXF plot, Move plot moves it", async ({
  page,
}) => {
  const panel = page.locator('[data-panel="site"]');
  // A plot traced on the map: four clicks about the map's centre, closed with Enter.
  await useSiteTool(page, "Trace on the map");
  const map = page.locator("[data-map]");
  await expect(map).toHaveAttribute("data-zoom", "19");
  const box = await map.boundingBox();
  if (box === null) throw new Error("the map is not on screen");
  const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  for (const [dx, dy] of [
    [0, 0],
    [120, 0],
    [120, -90],
    [0, -90],
  ] as const) {
    await page.mouse.click(c.x + dx, c.y + dy);
  }
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await preview(page)).outline.length).toBe(4);
  await panel.getByRole("button", { name: "Apply" }).click();
  const traced = await storedPlot(page);
  expect(traced.entry).toMatchObject({ method: "trace" });

  // The DXF plot over it: the question comes first; Keep stores nothing.
  await knownDimension(page, "30");
  await panel.getByRole("button", { name: "Apply" }).click();
  const question = panel.getByRole("alertdialog", { name: "Replace the plot?" });
  await expect(question).toContainText("This replaces the plot already set. Replace it?");
  await page.screenshot({ path: `${SCREENS}/plot-dxf-replace-dark.png` });
  await question.getByRole("button", { name: "Keep" }).click();
  await expect(question).toHaveCount(0);
  await inStep(page);
  expect(await storedPlot(page)).toEqual(traced);

  // Replace: the DXF plot is stored.
  await panel.getByRole("button", { name: "Apply" }).click();
  await question.getByRole("button", { name: "Replace" }).click();
  await expect.poll(async () => (await storedPlot(page)).entry.method).toBe("dxf");
  const replaced = await storedPlot(page);
  expect(Math.abs(replaced.area - 1200)).toBeLessThan(0.01);
  expect(replaced.outline).toHaveLength(4);

  // Move plot (R26): 12 m east and −5 m north. Each corner is expected at its old position plus
  // (12, −5), worked out here; the area is the replaced plot's, 1200 m².
  await useSiteTool(page, "Move plot");
  await panel.getByLabel("Distance east").fill("12");
  await panel.getByLabel("Distance north").fill("-5");
  await page.screenshot({ path: `${SCREENS}/plot-move-dark.png` });
  await panel.getByRole("button", { name: "Apply" }).click();
  const first = replaced.outline[0] ?? [];
  await expect
    .poll(async () =>
      Math.abs(((await storedPlot(page)).outline[0]?.[0] ?? NaN) - ((first[0] ?? NaN) + 12)),
    )
    .toBeLessThan(0.001);
  const moved = await storedPlot(page);
  expect(moved.outline).toHaveLength(replaced.outline.length);
  for (const [i, corner] of moved.outline.entries()) {
    const old = replaced.outline[i] ?? [];
    expect(Math.abs((corner[0] ?? NaN) - ((old[0] ?? NaN) + 12))).toBeLessThan(0.001);
    expect(Math.abs((corner[1] ?? NaN) - ((old[1] ?? NaN) - 5))).toBeLessThan(0.001);
  }
  expect(Math.abs(moved.area - replaced.area)).toBeLessThan(0.01);
  expect(moved.entry).toEqual(replaced.entry);
});

test("the question closes when what would be stored changes; Replace stores what is shown", async ({
  page,
}) => {
  const panel = page.locator('[data-panel="site"]');
  // A plot set first: the fixture scaled to 30 m, 1200 m² (no plot was set, so no question).
  await knownDimension(page, "30");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect.poll(async () => Math.abs((await storedPlot(page)).area - 1200)).toBeLessThan(0.01);

  // Apply again: the question. Then the known length changes while it is open: it closes, so
  // Replace can never store the plot worked out before the change.
  await panel.getByRole("button", { name: "Apply" }).click();
  const question = panel.getByRole("alertdialog", { name: "Replace the plot?" });
  await expect(question).toBeVisible();
  await panel.getByLabel("Known length").fill("60");
  await panel.getByLabel("Known length").press("Enter");
  await expect(question).toHaveCount(0);
  // Edge 1 at 60 m: factor 60 / 0.03 = 2000, so 60 by 80 m, 0.0012 x 2000^2 = 4800 m².
  await expect.poll(async () => Math.abs((await preview(page)).area - 4800)).toBeLessThan(0.01);
  await panel.getByRole("button", { name: "Apply" }).click();
  await question.getByRole("button", { name: "Replace" }).click();
  await expect.poll(async () => Math.abs((await storedPlot(page)).area - 4800)).toBeLessThan(0.01);
});

test("a known length that cannot be read is refused; emptying the box clears the refusal", async ({
  page,
}) => {
  const panel = page.locator('[data-panel="site"]');
  await knownDimension(page, "thirty");
  await expect(panel.getByRole("alert")).toBeVisible();
  await panel.getByLabel("Known length").fill("");
  await panel.getByLabel("Known length").press("Enter");
  await expect(panel.getByRole("alert")).toHaveCount(0);
});

/** Edge `i`'s vector, next corner minus this corner: what a rotation turns, whatever the place. */
const edgeVector = (outline: number[][], i: number) => {
  const p = outline[i] ?? [];
  const q = outline[(i + 1) % outline.length] ?? [];
  return [(q[0] ?? NaN) - (p[0] ?? NaN), (q[1] ?? NaN) - (p[1] ?? NaN)];
};

/** The V8 fixture's corners are (0, 0), (0.03, 0), (0.03, 0.04), (0, 0.04): edge 1 runs east and
 * edge 2 north. Turned 90° counter-clockwise, (x, y) becomes (−y, x): edge 1 runs north and edge
 * 2 west. Each case types the rotation and clicks Apply straight away (B0.18 T22). */
for (const [name, length, factor] of [
  ["at the drawing's own size", "", 1],
  ["scaled by a known edge of 30 m", "30", 1000],
] as const) {
  test(`a rotation typed then Apply at once stores the turned outline, ${name}`, async ({
    page,
  }) => {
    const panel = page.locator('[data-panel="site"]');
    await knownDimension(page, length);
    await panel.getByLabel("Rotation").fill("90");
    await panel.getByRole("button", { name: "Apply" }).click();
    await expect(page.locator("[data-site-plot]")).toHaveCount(1);
    const plot = await storedPlot(page);
    // Rotation stored in radians: 90° = π / 2.
    expect(Math.abs((plot.entry.rotation as number) - Math.PI / 2)).toBeLessThan(1e-12);
    // Edge 1: (0.03, 0) × factor turned to (0, 0.03 × factor); edge 2: (0, 0.04) × factor
    // turned to (−0.04 × factor, 0). Within 1 mm.
    const expected = [
      [0, 0.03 * factor],
      [-0.04 * factor, 0],
    ];
    for (const [i, e] of expected.entries()) {
      const v = edgeVector(plot.outline, i);
      expect(Math.abs((v[0] ?? NaN) - (e[0] ?? NaN))).toBeLessThan(0.001);
      expect(Math.abs((v[1] ?? NaN) - (e[1] ?? NaN))).toBeLessThan(0.001);
    }
    // The preview agrees with what was stored, once it has caught up.
    await expect
      .poll(async () =>
        Math.abs((edgeVector((await preview(page)).outline, 0)[1] ?? NaN) - 0.03 * factor),
      )
      .toBeLessThan(0.001);
  });
}

test("choosing another file empties the known length, so Apply stores the new drawing at its own size", async ({
  page,
}) => {
  const panel = page.locator('[data-panel="site"]');
  await knownDimension(page, "30");
  await expect.poll(async () => Math.abs((await preview(page)).area - 1200)).toBeLessThan(0.01);
  await panel.getByLabel("DXF file").setInputFiles(fixture("two-outlines.dxf"));
  const list = panel.getByRole("radiogroup", { name: "Outlines in the drawing" });
  await list.getByRole("radio", { name: /PLOT-B/ }).click();
  // The box is empty: a length typed for an edge of the old drawing means nothing for this one.
  await expect(panel.getByLabel("Known length")).toHaveValue("");
  // PLOT-B is the fixture's L shape of 75 m² (10 x 10 − 5 x 5 = 75). Had the old 30 been
  // read, its edge 1 of 10 m would be scaled by 3 and the area be 75 x 9 = 675 m².
  await expect.poll(async () => Math.abs((await preview(page)).area - 75)).toBeLessThan(0.01);
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect.poll(async () => Math.abs((await storedPlot(page)).area - 75)).toBeLessThan(0.01);
});

test("a double click on Apply stores the DXF plot once", async ({ page }) => {
  const panel = page.locator('[data-panel="site"]');
  await knownDimension(page, "30");
  await expect.poll(async () => Math.abs((await preview(page)).area - 1200)).toBeLessThan(0.01);
  await inStep(page);
  const commands = await commandCount(page);
  await panel.getByRole("button", { name: "Apply" }).dblclick();
  // Fixture scaled to 30 m: 1200 m² (V8's hand calculation above).
  await expect.poll(async () => Math.abs((await storedPlot(page)).area - 1200)).toBeLessThan(0.01);
  await inStep(page);
  // One command only: the plot stored once, not twice (and no question about replacing it).
  expect(await commandCount(page)).toBe(commands + 1);
  await expect(panel.getByRole("alertdialog", { name: "Replace the plot?" })).toHaveCount(0);
});

test("a rotation that is not a number is refused at Apply; nothing is stored", async ({ page }) => {
  const panel = page.locator('[data-panel="site"]');
  await knownDimension(page, "");
  await inStep(page);
  const commands = await commandCount(page);
  await panel.getByLabel("Rotation").fill("abc");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect(panel.getByRole("alert")).toHaveText("Type the rotation in degrees.");
  await inStep(page);
  expect(await commandCount(page)).toBe(commands);
  await expect(page.locator("[data-site-plot]")).toHaveCount(0);
});

test("choosing another outline puts the known edge back to Edge 1 and empties the length", async ({
  page,
}) => {
  const panel = page.locator('[data-panel="site"]');
  await chooseFile(page, "two-outlines.dxf");
  const list = panel.getByRole("radiogroup", { name: "Outlines in the drawing" });
  await list.getByRole("radio", { name: /PLOT-A/ }).click();
  // PLOT-A is the 10 m square: Edge 2 at 20 m is a factor 2, 100 x 2^2 = 400 m².
  await panel.getByLabel("Known edge").selectOption({ index: 1 });
  await panel.getByLabel("Known length").fill("20");
  await panel.getByLabel("Known length").press("Enter");
  await expect.poll(async () => Math.abs((await preview(page)).area - 400)).toBeLessThan(0.01);
  await list.getByRole("radio", { name: /PLOT-B/ }).click();
  // An edge and a length picked for PLOT-A mean nothing for PLOT-B.
  await expect(panel.getByLabel("Known edge")).toHaveValue("0");
  await expect(panel.getByLabel("Known length")).toHaveValue("");
  // PLOT-B at its own size: the L shape, 10 x 10 − 5 x 5 = 75 m².
  await expect.poll(async () => Math.abs((await preview(page)).area - 75)).toBeLessThan(0.01);
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect.poll(async () => Math.abs((await storedPlot(page)).area - 75)).toBeLessThan(0.01);
});

test("Move plot: nothing to move is said, a double click moves once, a far move is refused", async ({
  page,
}) => {
  const panel = page.locator('[data-panel="site"]');
  // A plot set first: the fixture scaled to 30 m, 1200 m² (no plot was set, so no question).
  await knownDimension(page, "30");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect.poll(async () => Math.abs((await storedPlot(page)).area - 1200)).toBeLessThan(0.01);
  await inStep(page);
  const old = await storedPlot(page);
  const commands = await commandCount(page);

  await useSiteTool(page, "Move plot");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect(panel.getByRole("alert")).toHaveText("Nothing to move.");

  // A double click on Apply moves the plot 10 m east once: each corner x is old x + 10, not + 20.
  await panel.getByLabel("Distance east").fill("10");
  await panel.getByRole("button", { name: "Apply" }).dblclick();
  await expect
    .poll(async () =>
      Math.abs(
        ((await storedPlot(page)).outline[0]?.[0] ?? NaN) - ((old.outline[0]?.[0] ?? NaN) + 10),
      ),
    )
    .toBeLessThan(0.001);
  await inStep(page);
  // One command only: the move, not two.
  expect(await commandCount(page)).toBe(commands + 1);
  const moved = await storedPlot(page);
  for (const [i, corner] of moved.outline.entries()) {
    expect(Math.abs((corner[0] ?? NaN) - ((old.outline[i]?.[0] ?? NaN) + 10))).toBeLessThan(0.001);
    expect(Math.abs((corner[1] ?? NaN) - (old.outline[i]?.[1] ?? NaN))).toBeLessThan(0.001);
  }

  // 200 km east is past the limit of 100 km from the pin: refused in plain words, nothing stored.
  await panel.getByLabel("Distance east").fill("200000");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect(panel.getByRole("alert")).toHaveText(
    "The move would take the plot more than 100 km from the site pin.",
  );
  expect(await storedPlot(page)).toEqual(moved);
  expect(await commandCount(page)).toBe(commands + 1);
});

// B0.18 T22, fault F2 of Claude's try-out (D-121 item 4): the Site tool panels open clear of the
// 3D window, so its view cube and its Orbit and Pan buttons are never covered; and clear of the
// left dock's tab strip and its minimise and close buttons (plan 09 § 9.1, B0.18 R45).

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

for (const [width, height] of [
  [1440, 900],
  [1366, 768],
] as const) {
  test(`F2: each Site tool panel leaves the 3D window, its view cube, Orbit and Pan and the left dock's tabs clear, at ${String(width)} by ${String(height)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await bothWindows(page);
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
    const panel = page.locator('section[data-panel="site"]');
    const rect = async (l: Locator) => {
      const b = await l.boundingBox();
      if (b === null) throw new Error("not on screen");
      return b;
    };
    const overlap = (
      a: { x: number; y: number; width: number; height: number },
      b: { x: number; y: number; width: number; height: number },
    ) => {
      const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      return w > 0 && h > 0 ? w * h : 0;
    };
    for (const tool of [
      "Search an address",
      "Trace on the map",
      "Import a DXF plot",
      "Move plot",
    ]) {
      await useSiteTool(page, tool);
      await expect(panel.getByRole("heading", { name: tool })).toBeVisible();
      const p = await rect(panel);
      // No part of the panel lies over the 3D window, its cube or its drag-mode buttons: 0 px².
      expect.soft(overlap(p, await rect(cube)), `${tool} over the view cube`).toBe(0);
      expect.soft(overlap(p, await rect(modes)), `${tool} over Orbit and Pan`).toBe(0);
      expect.soft(overlap(p, await rect(three)), `${tool} over the 3D window`).toBe(0);
      // Each face of the cube, each drag-mode button, each tab of the left dock and its
      // minimise and close buttons is wholly visible: nothing lies on top.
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
      ];
      expect(controls.length).toBe(7 + 2 + 3 + 2);
      for (const [name, c] of controls) {
        expect.soft(await coveredPoints(c), `${tool}: ${name}`).toEqual([]);
      }
      // A control found covered above already fails the test; its click would only wait.
      if (test.info().errors.length > 0) return;
      // And each can be clicked (Playwright's own check that the click lands on it).
      for (const [, c] of controls) await c.click({ trial: true, timeout: 2000 });
      await page.screenshot({
        path: `${SCREENS}/T22-F2-${String(width)}x${String(height)}-${tool.replaceAll(" ", "-")}.png`,
      });
    }
  });
}
