/**
 * B0.28 V10 (R15): with 200 elements a view appears within 200 ms, and nothing holds the page for
 * more than 50 ms. Run with `just large-gpu`, on a computer with a graphics card: drawing speed is
 * judged there (D-060), and that run fails without a card. In the "timing" run, which draws in
 * software, the test opens every view and prints the same figures without judging them.
 *
 * The project: a plot of 110 by 50 m with 200 elements of 3 by 3 m, 25 by 8 at 4 m centres, of 1
 * to 4 floors of 3 m, so that in every elevation one stands before the other. It is made through
 * the page link; making it is not measured.
 *
 * What is measured is the time in the page from the press on a view in the list to the frame
 * after that view is ready, and the long tasks (over 50 ms) of the main thread meanwhile. Each
 * view is opened five times, and the slowest is judged. The figures are printed for the log.
 */
import { expect, test, type Page } from "@playwright/test";
import type { RawCommand, View } from "../../src/state/generated/core-api.js";
import { apply, ask, drawn, openPrepared } from "../canvas.js";
import { startFrames, stopFrames } from "../frames.js";
import { inStep } from "../session.js";
import { toNewScreen } from "../workspace.js";

const ELEMENTS = 200;
const SECTION = "0193d0000000700080000000000fffff";
const TIMES = 5;
const LIMIT = 200;

function commands(): RawCommand[] {
  const outline = [
    [0, 0, 0],
    [110, 0, 0],
    [110, 50, 0],
    [0, 50, 0],
  ];
  const edges = [{ role: "front" }, { role: "side" }, { role: "rear" }, { role: "side" }];
  const all: RawCommand[] = [{ name: "site.set_plot", version: 1, args: { outline, edges } }];
  for (let n = 0; n < ELEMENTS; n++)
    all.push({
      name: "block.add",
      version: 2,
      args: {
        id: `0193d0000000700080000000000${n.toString(16).padStart(5, "0")}`,
        parent: "site",
        name: `Element ${String(n + 1)}`,
        footprint: {
          box: {
            centre: [7 + 4 * (n % 25), 10 + 4 * Math.floor(n / 25)],
            width: 3,
            depth: 3,
            rotation: 0,
          },
        },
        floors: 1 + ((n * 7) % 4),
        floor_height: 3,
        base_level: 0,
      },
    });
  return all;
}

/** Opens the list at a group, then presses the view inside the page and waits for `ready`. */
async function opened(page: Page, group: string, key: string, ready: string): Promise<number> {
  await page.getByRole("button", { name: /^View: / }).click();
  await page.locator(`.menu [data-choice="${group}"]`).click();
  const row = page.locator(`.menu [data-choice="${key}"]`);
  await row.waitFor();
  return row.evaluate(
    (e, selector) =>
      new Promise<number>((resolve, reject) => {
        const from = performance.now();
        const look = () => {
          const ms = performance.now() - from;
          if (document.querySelector(selector) !== null) {
            requestAnimationFrame(() => {
              resolve(performance.now() - from);
            });
          } else if (ms > 5000) reject(new Error(`${selector} did not appear`));
          else requestAnimationFrame(look);
        };
        (e as HTMLElement).click();
        requestAnimationFrame(look);
      }),
    ready,
  );
}

test("V10: with 200 elements each view appears within 200 ms and holds nothing up", async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);
  await openPrepared(page, "empty");
  for (const c of commands()) await apply(page, c);
  await inStep(page);
  await toNewScreen(page);
  await drawn(page);
  await apply(page, {
    name: "view.add_section",
    version: 1,
    args: { id: SECTION, through: "0193d000000070008000000000000064", way: "along" },
  });
  const views = await ask<View[]>(page, "views");
  const elevations = views.filter((v) => v.kind === "elevation");
  expect(elevations).toHaveLength(4);
  const [south, east] = elevations;
  const cut = views.find((v) => v.kind === "section");
  if (south === undefined || east === undefined || cut === undefined) throw new Error("no views");
  const of = (kind: string, key: string) =>
    `[data-window="${kind}"] [data-drawing="${key}"][data-ready]`;
  const cases: [string, string, string, string][] = [
    [south.name, "elevation", south.key, of("elevation", south.key)],
    [east.name, "elevation", east.key, of("elevation", east.key)],
    [cut.name, "section", cut.key, of("section", cut.key)],
    ["3D from the right", "look-from", "right", '[data-window="3d"] [data-view3d][data-ready]'],
    ["Whole site", "plans", "plan.site", '[data-window="plan"] [data-plan][data-ready]'],
  ];
  const card = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "none";
  });
  const judged = testInfo.project.name === "views-gpu";
  if (judged) expect(card).not.toMatch(/none|SwiftShader|llvmpipe|Microsoft Basic Render/i);
  const slow: string[] = [];
  for (let i = 0; i < TIMES; i++)
    for (const [name, group, key, ready] of cases) {
      await startFrames(page);
      const ms = await opened(page, group, key, ready);
      const { longTasks } = await stopFrames(page);
      const line = `V10 ${name}: ${ms.toFixed(0)} ms; long tasks ${JSON.stringify(longTasks.map(Math.round))}`;
      console.log(line);
      if (ms > LIMIT || longTasks.length > 0) slow.push(line);
    }
  if (judged) expect(slow).toEqual([]);
});
