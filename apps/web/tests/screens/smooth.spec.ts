/**
 * B0.5 check V10 (R12): dragging a box among 200 others stays smooth. A five-second drag with
 * real pointer moves, timed frame by frame, first as the machine runs, then with the processor
 * slowed four times (Chromium's own throttling, through the DevTools protocol).
 *
 * Budgets (specification R12): at least 95% of frames inside 16.7 ms (60 frames a second)
 * unslowed, and inside 33 ms slowed. How a frame time is read is explained in `frames.ts`. The
 * figures are printed for the log. Placing the 201 boxes is not measured.
 */
import { expect, test, type Page } from "@playwright/test";
import type { RawCommand } from "../../src/state/generated/core-api.js";
import { ask, commandCount, drawn, openPlan, screenOf, useTool } from "../canvas.js";
import {
  medianInterval,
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
/** The box that is dragged: 6 by 6 m, centred at (15, 28) on the plot F2 (30 by 40 m). */
const DRAGGED = "0193d000000070008000000000010000";

/** A one-floor box of 1 by 1 m, or the dragged one. */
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

/** The 200 others: a 20 by 10 grid, 1.5 m apart, over the south part of the plot. */
function others(): RawCommand[] {
  const out: RawCommand[] = [];
  for (let k = 0; k < 200; k++) {
    const id = `0193d00000007000800000000000${k.toString(16).padStart(4, "0")}`;
    out.push(box(id, [0.75 + 1.5 * (k % 20), 0.75 + 1.5 * Math.floor(k / 20)], 1));
  }
  return out;
}

/** Where the dragged box's centre is now, from the core. */
async function centreOf(page: Page): Promise<[number, number]> {
  const o = await ask<{ parameters: { shape: { box: { centre: [number, number] } } } }>(
    page,
    "object",
    { id: DRAGGED },
  );
  return o.parameters.shape.box.centre;
}

/**
 * Presses on the dragged box and moves the pointer for five seconds: two sweeps of 4 m either
 * side, drifting 2 m east, so the drag ends 2 m from where it began. Then lets go.
 */
async function dragFiveSeconds(page: Page): Promise<Frames> {
  // The plan draws the core's present state before the measurement starts.
  await drawn(page);
  const centre = await centreOf(page);
  const start = await screenOf(page, centre);
  const ppm = await page.evaluate(() => window.arcazar?.plan?.camera().ppm ?? 0);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await startFrames(page);
  const t0 = Date.now();
  for (;;) {
    const t = Math.min(1, (Date.now() - t0) / DRAG_MS);
    const a = 4 * Math.PI * t;
    await page.mouse.move(
      start.x + (4 * Math.sin(a) + 2 * t) * ppm,
      start.y - 2 * (1 - Math.cos(a)) * ppm,
    );
    if (t >= 1) break;
  }
  const frames = await stopFrames(page);
  await page.mouse.up();
  return frames;
}

/** The plot F2 with the 201 boxes, stored on the server, and the Move tool in hand. */
async function openBoxes(page: Page): Promise<void> {
  await openPlan(page);
  // Both windows, as when the threshold was set; PLAN_ALONE measures the full plan, which needs
  // a graphics card (D-171).
  if (process.env.PLAN_ALONE === undefined) await bothWindows(page);
  await page.evaluate(
    async (commands) => {
      const link = window.arcazar;
      if (link === undefined) throw new Error("no open project");
      await Promise.all(commands.map((c) => link.apply(c)));
    },
    [...others(), box(DRAGGED, [15, 28], 6)],
  );
  await drawn(page, 60_000);
  await inStep(page);
  // The plot F2 and the 201 boxes.
  await expect.poll(() => commandCount(page)).toBe(202);
  await useTool(page, "Move");
}

test("V10: dragging a box among 200 others stays smooth, unslowed and slowed four times", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await openBoxes(page);

  const unslowed = await dragFiveSeconds(page);
  // One gesture is one command: the box moved 2 m east.
  await expect.poll(() => commandCount(page)).toBe(203);
  await inStep(page);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const slowed = await dragFiveSeconds(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await expect.poll(() => commandCount(page)).toBe(204);

  console.log(summary("V10 unslowed", unslowed, 16.7));
  console.log(summary("V10 slowed four times", slowed, 33));
  // Frame times are read in whole screen frames of a 60 Hz screen (see frames.ts): the screen
  // must run at 60 Hz, one frame every 16.667 ms, read to the clock's 0.1 ms steps.
  expect(Math.abs(medianInterval(unslowed) - 1000 / 60)).toBeLessThanOrEqual(0.15);
  // A five-second drag at no less than 30 frames a second gives at least 150 frames.
  expect(unslowed.intervals.length).toBeGreaterThanOrEqual(150);
  expect(slowed.intervals.length).toBeGreaterThanOrEqual(150);
  expect(shareWithin(unslowed, 16.7)).toBeGreaterThanOrEqual(0.95);
  expect(shareWithin(slowed, 33)).toBeGreaterThanOrEqual(0.95);
});

/**
 * B0.9 check V9 (R9): the same drag three times with one audit after another on the server and
 * three times with the self-audit switched off, in turn. Judged locally and alone.
 */
test("B0.9 V9: a drag is as smooth with the self-audit at work as with it switched off", async ({
  page,
}) => {
  test.setTimeout(400_000);
  await openBoxes(page);
  await page.locator('[data-control="top-bar.top-bar.issues"]').click();
  const pressed = page.waitForRequest((r) => r.method() === "POST" && r.url().endsWith("/audits"));
  await page.locator('[data-panel="issues"]').getByRole("button", { name: "Look now" }).click();
  // As the page itself asks: the same address and the same person.
  const first = await pressed;
  const { authorization = "" } = await first.allHeaders();
  const asks = { headers: { Authorization: authorization } };
  const lastEnd = async () => {
    const answer = await page.request.get(first.url().replace(/audits$/, "issues"), asks);
    const { audit } = (await answer.json()) as {
      audit: { last: { finished_at: string | null } | null };
    };
    return audit.last?.finished_at ?? null;
  };
  const times: Record<"on" | "off", number[]> = { on: [], off: [] };
  let audits = 0;
  for (let round = 0; round < 3; round++) {
    for (const state of ["on", "off"] as const) {
      const put = await page.request.put("/api/v1/audit/switch", {
        ...asks,
        data: { on: state === "on" },
      });
      expect(put.status(), await put.text()).toBe(200);
      let going = state === "on";
      const ends = new Set<string>();
      const auditing = (async () => {
        while (going) {
          await page.request.post(first.url(), asks);
          const end = await lastEnd();
          if (end !== null) ends.add(end);
          await new Promise((r) => setTimeout(r, 100));
        }
      })();
      const before = await commandCount(page);
      const frames = await dragFiveSeconds(page);
      going = false;
      await auditing;
      // The first end seen may be of an audit before this drag.
      audits += Math.max(0, ends.size - 1);
      times[state].push(percentile(frames.intervals, 0.95));
      console.log(summary(`B0.9 V9 audit ${state}, round ${String(round + 1)}`, frames, 16.7));
      await expect.poll(() => commandCount(page)).toBe(before + 1);
      // Back where it was, so that every drag is the same one.
      await page.evaluate(() => window.arcazar?.undo());
      await inStep(page);
    }
  }
  const mean = (of: number[]) => of.reduce((a, b) => a + b, 0) / of.length;
  const difference = mean(times.on) - mean(times.off);
  console.log(
    `B0.9 V9: p95 with audits ${mean(times.on).toFixed(2)} ms, switched off ` +
      `${mean(times.off).toFixed(2)} ms, difference ${difference.toFixed(2)} ms; ` +
      `${String(audits)} audits ended during the drags`,
  );
  expect(audits).toBeGreaterThanOrEqual(3);
  expect(Math.abs(difference)).toBeLessThan(1);
});
