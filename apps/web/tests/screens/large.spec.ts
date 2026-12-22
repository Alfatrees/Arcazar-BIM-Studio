/**
 * B0.5 check V19 (R20, D-039): a large project opens in the browser, and memory and frame times
 * are measured while the 3D view turns for ten seconds.
 *
 * The project: 5,000 boxes over 20 levels. Each box is a one-storey block of 3 by 3 m and 3 m
 * high; 250 stand on each level, in a grid of 25 by 10 at 4 m centres, and the 20 levels stand
 * every 3 m, from 0 to 57 m. The plot is 110 by 50 m round them. The project is made through
 * the server, one command at a time, as any author's commands are; making it is not measured.
 *
 * Thresholds (V19): at least 95% of frames within 33 ms, and memory under 1.5 GB. Frame times
 * are read as `frames.ts` explains. Memory is Chromium's own account of each process (its
 * "memory footprint", the figure of its task manager), taken by a memory dump while the view
 * turns: the page's process (the page, the core's worker and its WebAssembly memory) and the
 * graphics process, which holds what the graphics card is given. Their sum is compared with
 * 1.5 GB. The figures are printed for the log.
 *
 * Where each threshold is judged (D-060):
 * - In the "chromium" project (`pnpm run e2e`, the pipeline) the browser draws in software, with
 *   no graphics card. There the test judges memory and that both views are back at full
 *   resolution when the turn stops; it prints the frame figures for the log, and makes NO
 *   assertion on the share of frames, which software drawing cannot meet.
 * - In the "chromium-gpu" project (`pnpm run e2e-gpu`, `just large-gpu`), headless with the
 *   graphics card, the frame threshold is judged as well, unchanged: 95% within 33 ms. That run
 *   first reads the browser's WebGL renderer and fails, never skips, if it is a software one.
 */
import { expect, test, type Page } from "@playwright/test";
import type { RawCommand } from "../../src/state/generated/core-api.js";
import { keepInside } from "../site.js";
import { inStep, linkReady, signIn, signInPage, createProject, type Person } from "../session.js";
import {
  medianInterval,
  shareWithin,
  startFrames,
  stopFrames,
  summary,
  type Frames,
} from "../frames.js";
import { memoryFootprint } from "../memory.js";
import { bothWindows } from "../workspace.js";

const LEVELS = 20;
const PER_LEVEL = 250;
const STOREY = 3;
const TURN_MS = 10_000;
const GB = 1024 ** 3;

/** Renderers that draw in software, with no graphics card. */
const SOFTWARE = /SwiftShader|llvmpipe|Microsoft Basic Render/i;

/** The browser's WebGL renderer, as the graphics driver names it. */
async function webglRenderer(page: Page): Promise<string> {
  return page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl");
    if (gl === null) return "no WebGL";
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    return info === null ? "unknown" : String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  });
}

/** The project's commands: the plot, then 250 boxes on each of the 20 levels. */
function largeProject(): RawCommand[] {
  const commands: RawCommand[] = [
    {
      name: "site.set_plot",
      version: 1,
      args: {
        outline: [
          [0, 0, 0],
          [110, 0, 0],
          [110, 50, 0],
          [0, 50, 0],
        ],
        edges: [{ role: "front" }, { role: "side" }, { role: "rear" }, { role: "side" }],
      },
    },
  ];
  for (let level = 0; level < LEVELS; level++) {
    for (let k = 0; k < PER_LEVEL; k++) {
      const n = level * PER_LEVEL + k;
      commands.push({
        name: "block.add",
        version: 1,
        args: {
          id: `0193d0000000700080000000000${n.toString(16).padStart(5, "0")}`,
          parent: "site",
          name: `Box ${String(n + 1)}`,
          footprint: {
            box: {
              centre: [5 + 4 * (k % 25), 7 + 4 * Math.floor(k / 25)],
              width: 3,
              depth: 3,
              rotation: 0,
            },
          },
          floors: 1,
          floor_height: STOREY,
          base_level: level * STOREY,
        },
      });
    }
  }
  return commands;
}

/** Sends the commands to the server in order. */
async function send(page: Page, who: Person, project: string, commands: RawCommand[]) {
  for (const command of commands) {
    const answer = await page.request.post(`/api/v1/projects/${project}/commands`, {
      headers: who.headers,
      data: { command },
    });
    expect(answer.status(), await answer.text()).toBe(200);
  }
}

const CANVASES = [".plan-canvas", ".view3d-canvas"];

/** The pixels across each view's canvas now. */
async function canvasWidths(page: Page): Promise<number[]> {
  return page.evaluate(
    (selectors) => selectors.map((s) => document.querySelector<HTMLCanvasElement>(s)?.width ?? -1),
    CANVASES,
  );
}

/** The pixels across each view's canvas at the device's full pixel ratio. */
async function fullWidths(page: Page): Promise<number[]> {
  return page.evaluate(
    (selectors) =>
      selectors.map((s) => {
        const c = document.querySelector<HTMLCanvasElement>(s);
        return c === null ? -1 : Math.floor(c.getBoundingClientRect().width * devicePixelRatio);
      }),
    CANVASES,
  );
}

/** Turns the 3D view for ten seconds by dragging across it with real pointer moves. */
async function turnTenSeconds(
  page: Page,
): Promise<{ frames: Frames; footprint: Awaited<ReturnType<typeof memoryFootprint>> }> {
  const box = await page.locator("[data-view3d][data-ready]").boundingBox();
  if (box === null) throw new Error("no 3D window");
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await startFrames(page);
  const t0 = Date.now();
  let footprint: Awaited<ReturnType<typeof memoryFootprint>> | null = null;
  for (;;) {
    const t = Math.min(1, (Date.now() - t0) / TURN_MS);
    // Two full sweeps left and right, 150 px either side, with a little up and down.
    const a = 4 * Math.PI * t;
    await page.mouse.move(cx + 150 * Math.sin(a), cy + 40 * Math.sin(2 * a));
    // The memory is read once, half-way through, while the view turns.
    if (footprint === null && t >= 0.5) footprint = await memoryFootprint(page);
    if (t >= 1) break;
  }
  const frames = await stopFrames(page);
  await page.mouse.up();
  if (footprint === null) throw new Error("the memory was not read");
  return { frames, footprint };
}

test("V19: 5,000 boxes over 20 levels open, and the 3D view turns within the thresholds", async ({
  page,
}, testInfo) => {
  test.setTimeout(1_800_000);
  // The frame threshold is judged only with the graphics card (D-060).
  const framesJudged = testInfo.project.name === "chromium-gpu";
  const renderer = await webglRenderer(page);
  console.log(`V19: project ${testInfo.project.name}, WebGL renderer ${renderer}`);
  if (framesJudged && SOFTWARE.test(renderer)) {
    throw new Error(
      `No graphics card is in use: the browser draws in software (${renderer}), so the frame ` +
        "threshold of V19 cannot be judged in this run.",
    );
  }
  const commands = largeProject();
  expect(commands.length).toBe(1 + LEVELS * PER_LEVEL);
  const who = await signIn(page.request);
  const project = await createProject(page.request, who, "Large");
  const made = Date.now();
  await send(page, who, project, commands);
  console.log(
    `V19: ${String(commands.length)} commands sent in ${String(Date.now() - made)} ms (not measured)`,
  );

  await keepInside(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInPage(page, who);
  const opened = Date.now();
  await page.goto(`/projects/${project}`);
  await linkReady(page);
  await inStep(page);
  await bothWindows(page);
  // Every box is in the 3D scene.
  const three = page.locator("[data-view3d][data-ready]");
  await expect(three).toBeVisible({ timeout: 300_000 });
  await expect
    .poll(async () => page.evaluate(() => window.arcazar?.view3d?.objectCount()), {
      timeout: 300_000,
    })
    .toBe(1 + LEVELS * PER_LEVEL);
  console.log(`V19: opened and drawn in ${String(Date.now() - opened)} ms`);

  const { frames, footprint } = await turnTenSeconds(page);
  // Once the turn stops, both views are drawn again at the device's full pixel ratio (D-057):
  // each canvas holds its width on screen × the ratio, rounded down, as Three.js sizes it.
  await expect.poll(() => canvasWidths(page)).toEqual(await fullWidths(page));
  console.log(summary("V19 turning the 3D view", frames, 33));
  console.log(
    `V19 memory: page process ${(footprint.renderer / 2 ** 20).toFixed(0)} MB, graphics process ` +
      `${(footprint.gpu / 2 ** 20).toFixed(0)} MB, together ${(footprint.total / 2 ** 20).toFixed(0)} MB ` +
      `(threshold 1,536 MB); JavaScript heap of the page ${(footprint.jsHeap / 2 ** 20).toFixed(0)} MB; ` +
      `drawing data given to the graphics card: 3D ${(footprint.drawing3d / 2 ** 20).toFixed(1)} MB, ` +
      `plan ${(footprint.drawingPlan / 2 ** 20).toFixed(1)} MB`,
  );
  expect(footprint.total).toBeLessThan(1.5 * GB);
  if (!framesJudged) return;
  expect(Math.abs(medianInterval(frames) - 1000 / 60)).toBeLessThanOrEqual(0.15);
  // Ten seconds at no less than 30 frames a second gives at least 300 frames.
  expect(frames.intervals.length).toBeGreaterThanOrEqual(300);
  expect(shareWithin(frames, 33)).toBeGreaterThanOrEqual(0.95);
});
