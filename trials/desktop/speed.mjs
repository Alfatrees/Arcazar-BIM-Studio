/**
 * R5 of B1.22: frame times of the 3D view in the window of the application and in Edge, on the
 * model of 5,000 boxes of B0.5 V19.
 *
 *   node speed.mjs <program folder> <data folder> <evidence folder> [--boxes 5000] [--browser-only]
 *
 * The same data folder, page and size in both; each is measured twice, in turn, for eight seconds.
 * `--browser-only` leaves the window out, to try this script where there is none.
 */
import { spawn } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { chromium } from "playwright-core";

const [program, data, evidence, ...rest] = process.argv.slice(2);
mkdirSync(evidence, { recursive: true });
const BOXES = Number(rest[rest.indexOf("--boxes") + 1] || 5000) || 5000;
const ALONE = rest.includes("--browser-only");
const TURN_MS = 8000;
const SECRET = randomBytes(32);
const PORT = 9333;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function code() {
  const half = `${randomBytes(16).toString("hex")}.${Math.floor(Date.now() / 1000)}`;
  return `${half}.${createHmac("sha256", SECRET).update(half).digest("hex")}`;
}

/** The server as the window starts it, for the browser that stands beside it. */
async function server() {
  const process_ = spawn(
    join(program, "python/python.exe"),
    ["-I", "-B", "-X", "utf8", "-m", "api.desktop", "--data", data],
    {
      env: {
        ...process.env,
        ARCAZAR_RESOURCES: join(program, "resources"),
        ARCAZAR_PG_BIN: join(program, "postgresql/bin"),
      },
      stdio: ["pipe", "pipe", "inherit"],
    },
  );
  process_.stdin.write(`${SECRET.toString("hex")}\n`);
  for await (const line of createInterface({ input: process_.stdout })) {
    const said = JSON.parse(line);
    if (said.state === "failed") throw new Error(said.message);
    if (said.state === "ready") {
      const stop = () =>
        new Promise((done) => {
          process_.on("exit", done);
          process_.stdin.end();
        });
      return { address: said.address, stop };
    }
  }
  throw new Error("the server ended");
}

/** The model, one command at a time, as `apps/web/tests/screens/large.spec.ts` makes it. */
async function model(address) {
  const api = async (path, body, token = "") => {
    const answer = await fetch(`${address}/api/v1${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    if (!answer.ok) throw new Error(`${path}: ${await answer.text()}`);
    return answer.json();
  };
  const { token } = await api("/desktop/session", {
    code: code(),
    name: "Trial",
  });
  const { project } = await api("/projects", { name: "Large" }, token);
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
  for (const command of commands)
    await api(`/projects/${project.id}/commands`, { command }, token);
  return project.id;
}

/** Turns the 3D view and gives the times between its frames. */
async function measure(page, address, project) {
  await page.goto(`${address}/projects/${project}`);
  await page.locator("[data-plan][data-ready]").waitFor({ timeout: 300_000 });
  await page.getByRole("button", { name: /^View:/ }).click();
  await page.getByRole("menuitemradio", { name: "3D", exact: true }).click();
  const view = page.locator("[data-view3d][data-ready]");
  await view.waitFor({ timeout: 300_000 });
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
    frames: gaps.length,
    size,
    drawn,
  };
}

async function inBrowser(size, project, name) {
  const { address, stop } = await server();
  const browser = await chromium.launch(
    ALONE
      ? { executablePath: process.env.ARCAZAR_CHROMIUM }
      : { channel: "msedge", headless: false, args: ["--start-maximized"] },
  );
  const context = await browser.newContext({
    viewport: { width: size[0], height: size[1] },
    deviceScaleFactor: size[2],
  });
  await context.exposeFunction("__code", code);
  await context.addInitScript(() => {
    const nothing = () => Promise.resolve();
    window.arcazarShell = {
      sessionCode: () => window.__code(),
      openOutside: nothing,
      showFolder: nothing,
      newWindow: nothing,
      onClosing: () => undefined,
    };
  });
  const page = await context.newPage();
  const found = await measure(page, address, project);
  await page.screenshot({ path: join(evidence, `${name}.png`) });
  await browser.close();
  await stop();
  return found;
}

async function inWindow(project, name) {
  const app = spawn(join(program, "Arcazar.exe"), ["--data", data], {
    env: {
      ...process.env,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}`,
    },
    stdio: "ignore",
  });
  const ended = new Promise((done) => app.on("exit", done));
  let page;
  for (let tries = 0; page === undefined; tries++) {
    if (tries > 300) throw new Error("the window did not open");
    await sleep(200);
    const browser = await chromium
      .connectOverCDP(`http://127.0.0.1:${PORT}`)
      .catch(() => undefined);
    page = browser
      ?.contexts()
      .flatMap((c) => c.pages())
      .find((p) => p.url().startsWith("http://127.0.0.1:"));
  }
  const address = new URL(page.url()).origin;
  await page.getByLabel("New project name").waitFor({ timeout: 60_000 });
  const found = await measure(page, address, project);
  await page.screenshot({ path: join(evidence, `${name}.png`) });
  spawn("powershell", [
    "-NoProfile",
    "-Command",
    "(Get-Process Arcazar).CloseMainWindow()",
  ]);
  await ended;
  return found;
}

const first = await server();
const made = Date.now();
const project = await model(first.address);
console.log(`${BOXES} boxes made in ${Date.now() - made} ms`);
await first.stop();
const window_ = [];
const edge = [];
for (const turn of [1, 2]) {
  if (!ALONE) window_.push(await inWindow(project, `window-${turn}`));
  const size = window_[0]?.size ?? [1440, 900, 1];
  edge.push(await inBrowser(size, project, `edge-${turn}`));
  console.log(JSON.stringify({ window: window_, edge }, null, 1));
}
const middle = (all) => all.reduce((sum, m) => sum + m.median, 0) / all.length;
const ratio = ALONE ? null : middle(window_) / middle(edge);
const result = { boxes: BOXES, window: window_, edge, ratio };
writeFileSync(join(evidence, "speed.json"), JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1));
process.exit(ratio === null || ratio <= 1.1 ? 0 : 1);
