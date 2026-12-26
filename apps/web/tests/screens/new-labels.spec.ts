/**
 * B0.24 step 3, point 13: the reference grid and the labels of the new screen (R26 to R29,
 * checks V18 and V19).
 *
 * The prepared `grid-rooms` has a room from (10.5, 16) to (13, 18), 2.5 × 2 m, and a grid of 4,
 * 4 across and 5 along. A plot of 10 × 20 m is 200 m² and is drawn at 1:100, so text of 2.5 mm is
 * 0.25 m high; one of 100 × 200 m is 20,000 m² and is drawn at 1:500, so it is 1.25 m high.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import {
  apply,
  clickAt,
  openPrepared,
  pixelsPerMetre,
  screenOf,
  type Prepared,
} from "../canvas.js";
import { linkReady } from "../session.js";
import { newTheme, SCREENS, toNewScreen } from "../workspace.js";

const text = (page: Page) => page.locator("[data-sheet]");
const foot = (page: Page) => page.locator(".foot");

interface Drawn {
  item: string;
  words: string;
  marker: string | null;
  /** The height of a capital on the screen, px, and the height the core gave, m. */
  px: number;
  height: number;
  /** The angle its lines run at on the screen, degrees counter-clockwise. */
  angle: number;
  middle: [number, number];
  corners: [number, number][];
}

/** Every label as the browser draws it. A text height is a hundredth of a label's own units. */
const drawnLabels = (page: Page): Promise<Drawn[]> =>
  page.locator("[data-sheet-label]").evaluateAll((all) =>
    all.map((e) => {
      const m = (e as SVGGElement).getScreenCTM() as DOMMatrix;
      const box = (e.querySelector(".sheet-box") as SVGRectElement).getBBox();
      const at = (x: number, y: number): [number, number] => [
        m.a * x + m.c * y + m.e,
        m.b * x + m.d * y + m.f,
      ];
      return {
        item: e.getAttribute("data-sheet-label") ?? "",
        words: [...e.querySelectorAll("text")].map((t) => t.textContent).join(" "),
        marker: e.getAttribute("data-marker"),
        px: Math.hypot(m.a, m.b) * 100,
        height: Number(e.getAttribute("data-height")),
        angle: (Math.atan2(-m.b, m.a) * 180) / Math.PI,
        middle: at(0, 0),
        corners: [
          at(box.x, box.y),
          at(box.x + box.width, box.y),
          at(box.x + box.width, box.y + box.height),
          at(box.x, box.y + box.height),
        ],
      };
    }),
  );

/** Whether two turned boxes share area: no side of either separates them. */
function overlap(a: Drawn, b: Drawn): boolean {
  return ![a, b].some(({ corners }) =>
    corners.some((p, i) => {
      const q = corners[(i + 1) % 4] ?? p;
      const n = [q[1] - p[1], p[0] - q[0]] as const;
      const along = (d: Drawn) => d.corners.map((c) => c[0] * n[0] + c[1] * n[1]);
      const [x, y] = [along(a), along(b)];
      const least = 0.01 * Math.hypot(...n);
      return Math.max(...x) <= Math.min(...y) + least || Math.max(...y) <= Math.min(...x) + least;
    }),
  );
}

async function setPlot(page: Page, corners: [number, number][]) {
  await apply(page, {
    name: "site.set_plot",
    version: 1,
    args: {
      outline: corners.map(([x, y]) => [x, y, 0]),
      edges: corners.map((_, i) => ({ role: i === 0 ? "front" : "side", road_width: null })),
    },
  });
}

/** The text drawn is that of the model as it is now. */
async function settled(page: Page) {
  const now = await page.evaluate(() => window.arcazar?.stateHash());
  await expect(page.locator("[data-plan]")).toHaveAttribute("data-hash", now ?? "");
  await page.waitForFunction(() => {
    const plan = document.querySelector("[data-plan]");
    const sheet = document.querySelector("[data-sheet]");
    return (
      plan !== null && sheet?.getAttribute("data-sheet") === plan.getAttribute("data-revision")
    );
  });
}

/** Turns the new screen on with the prepared project that is open. */
async function onNewScreen(page: Page) {
  await toNewScreen(page);
  await linkReady(page);
  await settled(page);
}

async function openNew(page: Page, name: Prepared) {
  await openPrepared(page, name);
  await onNewScreen(page);
}

/** A scene given exactly, for a measurement: a plot so wide and so deep about the prepared
 * model, and the project in feet or as it was. */
async function openWithPlot(page: Page, name: Prepared, [w, d]: [number, number], feet = false) {
  await openPrepared(page, name);
  if (feet)
    await apply(page, {
      name: "project.set_info",
      version: 1,
      args: {
        name: "Feet",
        units: "ft",
        number_format: { decimals: 2, grouping: "international" },
      },
    });
  await setPlot(page, [
    [9, 14],
    [9 + w, 14],
    [9 + w, 14 + d],
    [9, 14 + d],
  ]);
  await onNewScreen(page);
}

const fitDrawing = (page: Page) =>
  foot(page).getByRole("button", { name: "Fit", exact: true }).click();
const zoomIn = (page: Page) => foot(page).getByRole("button", { name: "Zoom in" }).click();

for (const [plot, feet, scale, height] of [
  [[12, 200 / 12], false, 100, 0.25],
  [[12, 200 / 12], true, 100, 0.25],
  [[100, 200], false, 500, 1.25],
  [[100, 200], true, 500, 1.25],
] as [[number, number], boolean, number, number][]) {
  const area = Math.round(plot[0] * plot[1]);
  test(`V18: text grows with the building, ${String(area)} m² in ${feet ? "feet" : "metres"}`, async ({
    page,
  }) => {
    await openWithPlot(page, "grid-rooms", plot, feet);
    await expect(text(page)).toHaveAttribute("data-sheet-scale", String(scale));
    const room = page.locator("[data-space]").first();
    const seen = new Map<string, { words: string; ratio: number; height: number }>();
    let grip = 0;
    let labels = 0;
    for (const size of [
      { width: 1440, height: 900 },
      { width: 1024, height: 768 },
    ]) {
      await page.setViewportSize(size);
      await fitDrawing(page);
      for (let zoom = 0; zoom < 5; zoom++) {
        if (zoom > 0) {
          const before = await pixelsPerMetre(page);
          await zoomIn(page);
          await zoomIn(page);
          await expect.poll(() => pixelsPerMetre(page)).toBeGreaterThan(before * 1.5);
        }
        const ppm = await pixelsPerMetre(page);
        // The room's own side as drawn: 2.5 m.
        const side = (await room.evaluate((e) => (e as SVGPolygonElement).getBBox().width)) / ppm;
        expect(side).toBeCloseTo(2.5, 2);
        const all = await drawnLabels(page);
        labels += all.length;
        for (const [i, l] of all.entries()) {
          expect(l.px, l.item).toBeGreaterThanOrEqual(4 - 0.01);
          const now = { words: l.words, ratio: l.px / (side * ppm), height: l.height };
          const was = seen.get(l.item) ?? now;
          seen.set(l.item, was);
          expect(now.words, l.item).toBe(was.words);
          expect(now.height, l.item).toBe(was.height);
          expect(Math.abs(now.ratio / was.ratio - 1), l.item).toBeLessThan(0.01);
          for (const other of all.slice(i + 1))
            expect(overlap(l, other), `${l.item} over ${other.item}`).toBe(false);
        }
        // A control keeps its pixels.
        const reading = await foot(page).locator("[data-plan-scale]").boundingBox();
        grip = grip === 0 ? (reading?.height ?? 0) : grip;
        expect(reading?.height).toBeCloseTo(grip, 1);
      }
    }
    expect(labels).toBeGreaterThan(20);
    expect(seen.get("plot.edge.1")?.height).toBeCloseTo(height, 9);
    const width = feet ? (plot[0] === 12 ? "39′-4 1/2″" : "328′-1″") : `${plot[0].toFixed(2)} m`;
    expect(seen.get("plot.edge.1")?.words).toBe(`1 FRONT ${width}`);

    // In 3D the same text has the same height in metres.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: /^View:/ }).click();
    await page.getByRole("menuitemradio", { name: "3D", exact: true }).click();
    await page.locator("[data-view3d][data-ready]").waitFor();
    const inSpace = () => page.evaluate(() => window.arcazar?.view3d?.labels() ?? []);
    await expect.poll(async () => (await inSpace()).length).toBeGreaterThan(3);
    const lying = await inSpace();
    for (const [item, was] of seen) {
      const l = lying.find((x) => x.item === item);
      expect(l?.height, item).toBe(was.height);
      expect(l?.words, item).toBe(was.words);
    }
    // What is drawn there is a box of that height: one line and the space about it, turned the
    // way its side runs.
    for (const [n, turn] of [0, 90, 0, 90].entries()) {
      const l = lying.find((x) => x.item === `plot.edge.${String(n + 1)}`);
      expect((l?.size[1] ?? 0) / height).toBeCloseTo(1.7, 6);
      expect(Math.abs(Math.sin((l?.turn ?? 1) - (turn * Math.PI) / 180))).toBeLessThan(1e-9);
    }
    await foot(page).getByRole("button", { name: "Zoom in" }).click();
    expect((await inSpace()).map((l) => l.height)).toEqual(lying.map((l) => l.height));
    await page.screenshot({
      path: `${SCREENS}/new-labels-3d-${String(area)}-${feet ? "ft" : "m"}.png`,
    });
  });
}

test("V19: the sides of a plot turned to 24 headings", async ({ page }) => {
  test.slow();
  const five: [number, number][] = [
    [0, 0],
    [20, -2],
    [26, 12],
    [12, 22],
    [-3, 13],
  ];
  await openWithPlot(page, "empty", [20, 20]);
  for (let turn = 0; turn < 24; turn++) {
    const a = (turn * Math.PI) / 12;
    const ring = five.map(([x, y]): [number, number] => [
      x * Math.cos(a) - y * Math.sin(a),
      x * Math.sin(a) + y * Math.cos(a),
    ]);
    await setPlot(page, ring);
    await settled(page);
    await fitDrawing(page);
    const on = await Promise.all(ring.map((p) => screenOf(page, p)));
    const labels = await drawnLabels(page);
    for (let k = 0; k < 5; k++) {
      const l = labels.find((x) => x.item === `plot.edge.${String(k + 1)}`);
      const where = `side ${String(k + 1)} turned ${String(turn * 15)}°`;
      expect(l, where).toBeDefined();
      if (l === undefined) continue;
      expect(l.marker, where).toBeNull();
      const [p, q] = [on[k], on[(k + 1) % 5]];
      if (p === undefined || q === undefined) continue;
      const side = (Math.atan2(p.y - q.y, q.x - p.x) * 180) / Math.PI;
      const off = Math.abs(((((l.angle - side) % 180) + 270) % 180) - 90);
      expect(off, where).toBeLessThan(0.5);
      expect(Math.cos((l.angle * Math.PI) / 180), `${where}, upside down`).toBeGreaterThan(-0.01);
      // Outside: the line from it to far away crosses the plot's sides an even number of times.
      const crossed = on.filter((c, i) => {
        const d = on[(i + 1) % 5] ?? c;
        return (
          c.y > l.middle[1] !== d.y > l.middle[1] &&
          l.middle[0] < ((d.x - c.x) * (l.middle[1] - c.y)) / (d.y - c.y) + c.x
        );
      }).length;
      expect(crossed % 2, `${where}, outside`).toBe(0);
    }
  }
  await page.screenshot({ path: `${SCREENS}/new-labels-v19.png` });
});

test("the drawing scale is proposed, chosen, kept in the history and taken back", async ({
  page,
}) => {
  await openNew(page, "plot");
  const button = foot(page).locator("[data-drawing-scale]");
  await expect(button).toContainText("1:100");
  await expect(button).toHaveAccessibleName(/from the size of the plot/);
  const side = async () =>
    (await drawnLabels(page)).find((l) => l.item === "plot.edge.1")?.height ?? 0;
  expect(await side()).toBeCloseTo(0.25, 9);
  await button.click();
  await page.getByRole("menuitemradio", { name: "1:200", exact: true }).click();
  await expect(button).toHaveAccessibleName("Drawing scale: 1:200");
  await expect.poll(side).toBeCloseTo(0.5, 9);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(button).toHaveAccessibleName(/1:100, from the size of the plot/);
  await button.click();
  await page.getByRole("menuitemradio", { name: "1:500", exact: true }).click();
  await expect(button).toContainText("1:500");
  await button.click();
  await page.getByRole("menuitemradio", { name: "From the size of the plot" }).click();
  await expect(button).toContainText("1:100");
});

test("labels are switched off and on, and their size and content chosen", async ({ page }) => {
  await openNew(page, "grid-rooms");
  const labels = page.locator("[data-sheet-label]");
  await expect(labels.first()).toBeVisible();
  const bubble = page.locator("[data-grid-bubble] circle").first();
  const wide = async () => (await bubble.boundingBox())?.width ?? 0;
  const was = await wide();
  // 1.5 text heights of 0.25 m to each side: 0.75 m across, and its line.
  expect(Math.abs(was - 0.75 * (await pixelsPerMetre(page)))).toBeLessThan(1.5);
  await foot(page).getByRole("button", { name: "Labels on" }).click();
  await expect(labels).toHaveCount(0);
  await expect(bubble).toBeVisible();
  await foot(page).getByRole("button", { name: "Labels off" }).click();
  await expect(labels.first()).toBeVisible();

  const project = page.url();
  await foot(page).getByRole("button", { name: "What the labels show" }).click();
  await expect(page.getByRole("heading", { name: "Labels" })).toBeFocused();
  await page.getByRole("radio", { name: "Large, 5 mm" }).click();
  await page.getByRole("checkbox", { name: "Sizes of rooms" }).uncheck();
  await page.getByRole("checkbox", { name: "Areas of elements and rooms" }).check();
  await page.goto(project);
  await linkReady(page);
  await page.locator("[data-plan][data-ready]").waitFor();
  await settled(page);
  await expect.poll(async () => (await wide()) / was).toBeCloseTo(2, 0);
  await expect(page.locator(".annotation-key, [data-sheet]").first()).toContainText("m²");
});

test("the chosen room keeps its label, and moves with it", async ({ page }) => {
  await openNew(page, "grid-rooms");
  await page.locator("[data-space]").first().waitFor();
  const id = (await page.locator("[data-space]").first().getAttribute("data-space")) ?? "";
  const label = page.locator(`[data-sheet-label="${id}"]`);
  const words = await label.textContent();
  const before = await label.boundingBox();
  await clickAt(page, [11.75, 16.3]);
  await expect(page.locator(`[data-room-handle]`).first()).toBeVisible();
  expect(await label.textContent()).toBe(words);
  expect(await label.boundingBox()).toEqual(before);
  // Its grip for the keyboard shows only with the keyboard.
  const grip = page.locator(`[data-space-label="${id}"]`);
  await expect(grip).toHaveCSS("opacity", "0");
  await grip.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await label.boundingBox())?.x).toBeGreaterThan(before?.x ?? 0);
});

test("the reference grid changes its spacing with the zoom and says it, in feet for feet", async ({
  page,
}) => {
  await openNew(page, "plot");
  const reading = foot(page).locator("[data-grid-reading]");
  const lines = page.locator(".plan-grid");
  const apart = () =>
    lines.evaluate((e) => parseFloat(getComputedStyle(e).backgroundSize.split(",")[2] ?? "0"));
  const metres = async () => {
    const [, n = "0", unit] =
      /Grid ([\d.]+) (m|mm)$/.exec((await reading.textContent()) ?? "") ?? [];
    return unit === "mm" ? Number(n) / 1000 : Number(n);
  };
  const first = await metres();
  for (let i = 0; i < 8; i++) {
    expect(await apart()).toBeCloseTo((await metres()) * (await pixelsPerMetre(page)), 1);
    expect(await apart()).toBeGreaterThanOrEqual(8);
    const ppm = await pixelsPerMetre(page);
    await zoomIn(page);
    await expect.poll(() => pixelsPerMetre(page)).toBeGreaterThan(ppm);
  }
  expect(await metres()).toBeLessThan(first);

  await page.getByRole("button", { name: /^View:/ }).click();
  await page.getByRole("menuitemradio", { name: "3D", exact: true }).click();
  await expect(reading).toHaveText(/^Grid [\d.]+ m+$/);

  await openNew(page, "feet-block");
  await expect(reading).toHaveText(/^Grid .*″$/);
});

for (const size of [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 1024, height: 768 },
  { width: 820, height: 1180, touch: true },
  { width: 390, height: 844, touch: true },
]) {
  test.describe(`at ${String(size.width)} px`, () => {
    test.use({ hasTouch: size.touch === true });
    test("the drawing with its text, light and dark", async ({ page }) => {
      await openWithPlot(page, "grid-rooms", [12, 200 / 12]);
      await page.setViewportSize({ width: size.width, height: size.height });
      for (const theme of ["Light", "Dark"] as const) {
        await newTheme(page, theme);
        await page.screenshot({
          path: `${SCREENS}/new-labels-${String(size.width)}-${theme.toLowerCase()}.png`,
        });
      }
      const look = await new AxeBuilder({ page })
        .include(".foot")
        .include("[data-plan]")
        .withRules(["color-contrast", "button-name", "label", "aria-allowed-attr"])
        .analyze();
      expect(look.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" ")))).toEqual([]);
    });
  });
}
