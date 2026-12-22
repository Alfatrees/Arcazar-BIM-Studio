/**
 * B0.6 check V14 (R13): while a box is dragged among 50 blocks, the envelope check and the
 * figures follow within one screen frame, 16.7 ms, at the 95th percentile (D-063, D-079). Run
 * locally with `just e2e-timing`, on a computer with a graphics card, never judged in the
 * pipeline (D-060, D-064). The figures are printed for the log.
 *
 * Two measurements, both as the drag makes them: (1) the frames of a five-second drag with real
 * pointer moves, read as `frames.ts` explains, while the Rules layer asks the core's check at
 * each new position; (2) the time the core's worker takes to answer that check (`rules.check`
 * with `moving`), asked 200 times along the same path, each from the question to its answer.
 *
 * Set-up, which is not measured: the plot F2 typed on screen (30 by 40 m); edge 1 front (road
 * 12 m) and edge 3 rear; TEST-A attached (specification 8.1); 50 boxes of 1 by 1 m with one floor
 * of 3 m, a 10 by 5 grid 2 m apart from (5, 9), all inside the envelope (x 3 to 27, y 6 to 37);
 * and the dragged box, 4 by 4 m with one floor, at (15, 28). Applied through the page link: what
 * is measured is the drag, not the building of the model.
 */
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { RawCommand } from "../../src/state/generated/core-api.js";
import { commandCount, drawn, openPlan, screenOf, useTool } from "../canvas.js";
import {
  percentile,
  shareWithin,
  startFrames,
  stopFrames,
  summary,
  type Frames,
} from "../frames.js";
import { inStep } from "../session.js";
import { bothWindows } from "../workspace.js";

const DRAG_MS = 5000;
const DRAGGED = "0193d000000070008000000000020000";
const TEST_A = JSON.parse(
  readFileSync(new URL("../../../../tests/rules/sheets/TEST-A.json", import.meta.url), "utf8"),
) as unknown;

function box(id: string, centre: [number, number], size: number): RawCommand {
  return {
    name: "sketch.add",
    version: 1,
    args: {
      id,
      parent: "site",
      label: "Box",
      shape: {
        box: { centre, width: size, depth: size, rotation: 0, floors: 1, floor_height: 3 },
      },
    },
  };
}

function setUp(): RawCommand[] {
  const out: RawCommand[] = [
    { name: "site.set_edge", version: 1, args: { index: 0, role: "front", road_width: 12 } },
    { name: "site.set_edge", version: 1, args: { index: 2, role: "rear", road_width: null } },
    { name: "rules.attach", version: 1, args: { sheet: TEST_A } },
  ];
  for (let k = 0; k < 50; k++) {
    const id = `0193d00000007000800000000002${(k + 1).toString(16).padStart(4, "0")}`;
    out.push(box(id, [5 + 2 * (k % 10), 9 + 2 * Math.floor(k / 10)], 1));
  }
  out.push(box(DRAGGED, [15, 28], 4));
  return out;
}

/** The pointer's path, in metres from the start: two sweeps of 4 m either side, drifting east. */
function along(t: number): [number, number] {
  const a = 4 * Math.PI * t;
  return [4 * Math.sin(a) + 2 * t, -2 * (1 - Math.cos(a))];
}

async function dragFiveSeconds(page: Page): Promise<Frames> {
  await drawn(page);
  const start = await screenOf(page, [15, 28]);
  const ppm = await page.evaluate(() => window.arcazar?.plan?.camera().ppm ?? 0);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await startFrames(page);
  const t0 = Date.now();
  for (;;) {
    const t = Math.min(1, (Date.now() - t0) / DRAG_MS);
    const [dx, dy] = along(t);
    await page.mouse.move(start.x + dx * ppm, start.y + dy * ppm);
    if (t >= 1) break;
  }
  const frames = await stopFrames(page);
  await page.mouse.up();
  return frames;
}

test("V14: the envelope check follows a box dragged among 50 blocks within one frame", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await openPlan(page);
  // Both windows, as when the threshold was set; PLAN_ALONE measures the full plan, which needs
  // a graphics card (D-171).
  if (process.env.PLAN_ALONE === undefined) await bothWindows(page);
  await page.evaluate(async (commands) => {
    const link = window.arcazar;
    if (link === undefined) throw new Error("no open project");
    for (const c of commands) await link.apply(c);
  }, setUp());
  await drawn(page, 60_000);
  await inStep(page);
  // The plot, two edges, the sheet, 50 boxes and the dragged one.
  await expect.poll(() => commandCount(page)).toBe(55);
  await expect(page.locator("[data-plan] [data-envelope]")).toHaveCount(1);

  // (2) The worker's answer to the check along the drag's path.
  const answers = await page.evaluate(
    async ([object, steps]) => {
      const times: number[] = [];
      for (let i = 0; i < steps; i++) {
        const a = (4 * Math.PI * i) / steps;
        const affine = {
          a: 1,
          b: 0,
          c: 0,
          d: 1,
          e: 4 * Math.sin(a) + (2 * i) / steps,
          f: 2 * (1 - Math.cos(a)),
        };
        const t = performance.now();
        await window.arcazar?.query("rules.check", { moving: { object, affine } });
        times.push(performance.now() - t);
      }
      return times;
    },
    [DRAGGED, 200] as const,
  );

  // (1) The frames of the drag itself, with the live check running.
  await useTool(page, "Move");
  const frames = await dragFiveSeconds(page);
  await expect.poll(() => commandCount(page)).toBe(56);

  const p95 = percentile(answers, 0.95);
  console.log(summary("V14 drag among 50 blocks", frames, 16.7));
  console.log(
    `V14 rules.check while dragging: ${String(answers.length)} answers, p50 ` +
      `${percentile(answers, 0.5).toFixed(1)} ms, p95 ${p95.toFixed(1)} ms, worst ` +
      `${Math.max(...answers).toFixed(1)} ms`,
  );
  expect(frames.intervals.length).toBeGreaterThanOrEqual(150);
  expect(shareWithin(frames, 16.7)).toBeGreaterThanOrEqual(0.95);
  expect(p95).toBeLessThanOrEqual(16.7);
});
