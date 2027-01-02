/**
 * R5 of B1.22: frame times of the 3D view in the window of the application and in Edge, on the
 * model of 5,000 boxes of B0.5 V19.
 *
 *   node speed.mjs <program folder> <data folder> <evidence folder> [--boxes 5000]
 *
 * The same data folder, page and size in both; each is measured twice, in turn, for eight seconds.
 */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import {
  WINDOWS,
  besides,
  end,
  list,
  make,
  open,
  server,
  sleep,
  until,
} from "./app.mjs";

const [, data, evidence, ...rest] = process.argv.slice(2);
const BOXES = Number(rest[rest.indexOf("--boxes") + 1] || 5000) || 5000;
const TURN_MS = 8000;

/** The model of `apps/web/tests/screens/large.spec.ts`: a plot and the boxes, by level. */
function model() {
  const outline = [
    [0, 0, 0],
    [110, 0, 0],
    [110, 50, 0],
    [0, 50, 0],
  ];
  const edges = ["front", "side", "rear", "side"].map((role) => ({ role }));
  const commands = [
    { name: "site.set_plot", version: 1, args: { outline, edges } },
  ];
  for (let n = 0; n < BOXES; n++) {
    const k = n % 250;
    const centre = [5 + 4 * (k % 25), 7 + 4 * Math.floor(k / 25)];
    commands.push({
      name: "block.add",
      version: 1,
      args: {
        id: `0193d0000000700080000000000${n.toString(16).padStart(5, "0")}`,
        parent: "site",
        name: `Box ${n + 1}`,
        footprint: { box: { centre, width: 3, depth: 3, rotation: 0 } },
        floors: 1,
        floor_height: 3,
        base_level: Math.floor(n / 250) * 3,
      },
    });
  }
  return commands;
}

/** Turns the 3D view and gives the times between its frames. */
async function measure(page, address, project) {
  await page.goto(`${address}/projects/${project}`);
  // The window opens on the view it was left in, so the plan may not be there.
  await page
    .locator("[data-plan][data-ready], [data-view3d][data-ready]")
    .first()
    .waitFor({ timeout: 300_000 });
  await page.getByRole("button", { name: /^View:/ }).click();
  await page.getByRole("menuitemradio", { name: "3D", exact: true }).click();
  const view = page.locator("[data-view3d][data-ready]");
  await view.waitFor({ timeout: 300_000 });
  // A browser that cannot draw the model is quick at showing nothing.
  const refused = page.getByText("This browser cannot draw the 3D view");
  if (await refused.isVisible()) throw new Error("the 3D view is not drawn");
  await sleep(5000);
  const box = await view.boundingBox();
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.evaluate(() => {
    const times = (window.__times = []);
    const tick = (t) => {
      times.push(t);
      if (window.__times === times) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const began = Date.now();
  for (let t = 0; t < 1;) {
    t = (Date.now() - began) / TURN_MS;
    const a = 4 * Math.PI * t;
    await page.mouse.move(cx + 150 * Math.sin(a), cy + 40 * Math.sin(2 * a));
  }
  const times = await page.evaluate(() => {
    const kept = window.__times;
    window.__times = null;
    return kept;
  });
  await page.mouse.up();
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  gaps.sort((a, b) => a - b);
  const size = await page.evaluate(() => [
    innerWidth,
    innerHeight,
    devicePixelRatio,
  ]);
  const drawn = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown";
  });
  return {
    median: gaps[Math.floor(gaps.length / 2)],
    mean: gaps.reduce((sum, g) => sum + g, 0) / gaps.length,
    frames: gaps.length,
    size,
    drawn,
  };
}

/**
 * Edge as a person's click starts it. Playwright's own start changes how Edge draws: once with a
 * slower way, once with none at all, so neither may stand beside the window.
 */
async function edge_() {
  const profile = join(evidence, "..", `edge-${Date.now()}`);
  const edge = spawn(
    join(
      process.env["ProgramFiles(x86)"],
      "Microsoft/Edge/Application/msedge.exe",
    ),
    [
      "--remote-debugging-port=0",
      `--user-data-dir=${resolve(profile)}`,
      "--no-first-run",
      "--start-maximized",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const told = await until("Edge", () =>
    readFileSync(join(profile, "DevToolsActivePort"), "utf-8"),
  );
  const browser = await chromium.connectOverCDP(
    `http://127.0.0.1:${told.split("\n")[0]}`,
  );
  return { browser, stop: () => edge.kill() };
}

async function inBrowser(size, project, name) {
  const { address, stop } = await server(data);
  const { browser, stop: stopBrowser } = WINDOWS
    ? await edge_()
    : {
        browser: await chromium.launch({
          executablePath: process.env.ARCAZAR_CHROMIUM,
        }),
        stop: () => undefined,
      };
  const page = await besides(browser, {
    viewport: { width: size[0], height: size[1] },
    deviceScaleFactor: size[2],
  });
  const found = await measure(page, address, project);
  await page.screenshot({ path: join(evidence, `${name}.png`) });
  await browser.close();
  stopBrowser();
  await stop();
  return found;
}

async function inWindow(project, name) {
  const { page, address, close } = await open(data);
  await list(page).waitFor({ timeout: 60_000 });
  const found = await measure(page, address, project);
  await page.screenshot({ path: join(evidence, `${name}.png`) });
  await close();
  return found;
}

const first = await server(data);
const made = Date.now();
const project = await make(first.address, "Large", model());
console.log(`${BOXES} boxes made in ${Date.now() - made} ms`);
await first.stop();
const window_ = [];
const edge = [];
for (const turn of [1, 2]) {
  window_.push(await inWindow(project, `window-${turn}`));
  edge.push(await inBrowser(window_[0].size, project, `edge-${turn}`));
  console.log(JSON.stringify({ window: window_, edge }, null, 1));
}
const middle = (all) => all.reduce((sum, m) => sum + m.median, 0) / all.length;
const ratio = middle(window_) / middle(edge);
// Two ways to draw cannot be compared.
const ways = new Set([...window_, ...edge].map((m) => m.drawn));
const alike = ways.size === 1 && !ways.has("unknown");
end(
  evidence,
  "speed.json",
  { boxes: BOXES, window: window_, edge, ratio, drawn_alike: alike },
  alike && ratio <= 1.1,
);
