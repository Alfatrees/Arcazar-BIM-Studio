/**
 * P3 of B1.22: what works in the window of the installed application, and how fast it draws.
 *
 *   node window.mjs <folder with Arcazar.exe> <data folder> <evidence folder>
 *
 * It starts the program as a person does and looks into its window through the port that Windows'
 * web component opens for tests (https://playwright.dev/docs/webview2). Needs playwright-core.
 */
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const [program, data, evidence] = process.argv.slice(2);
mkdirSync(evidence, { recursive: true });
const PORT = 9333;
const found = {};
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const ours = () => {
  const told = execFileSync("tasklist", ["/fo", "csv", "/nh"], {
    encoding: "utf-8",
  });
  return told
    .split("\n")
    .filter((l) => /^"(Arcazar|python|postgres)\.exe"/i.test(l)).length;
};

function start() {
  const began = Date.now();
  const app = spawn(join(program, "Arcazar.exe"), ["--data", data], {
    env: {
      ...process.env,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}`,
    },
    stdio: "ignore",
  });
  return { app, began };
}

async function until(what, get, ms = 60_000) {
  const end = Date.now() + ms;
  for (;;) {
    const got = await Promise.resolve()
      .then(get)
      .catch(() => undefined);
    if (got) return got;
    if (Date.now() > end) throw new Error(`waited in vain for ${what}`);
    await sleep(100);
  }
}

/** The list of projects, which says that the person is signed in. */
const list = (page) => page.getByLabel("New project name");

/** The pages of our server that are open, each in a window of its own. */
async function pages(count = 1) {
  return until(`${count} window(s)`, async () => {
    const browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`);
    const all = browser.contexts().flatMap((c) => c.pages());
    const shown = all.filter((p) => p.url().startsWith("http://127.0.0.1:"));
    if (shown.length === count) return shown;
    await browser.close();
  });
}

/** Closes every window as its cross does, until no program of ours is left; the milliseconds from
 * the last window asked. */
async function closeAll() {
  let asked = Date.now();
  await until(
    "the end of every program of ours",
    () => {
      if (ours() === before) return true;
      const told = execFileSync(
        "powershell",
        ["-NoProfile", "-Command", "(Get-Process Arcazar).CloseMainWindow()"],
        { encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] },
      );
      if (told.includes("True")) asked = Date.now();
      return false;
    },
    40_000,
  );
  return Date.now() - asked;
}

const before = ours();
let { app, began } = start();
try {
  let [page] = await pages();
  const name = page.getByRole("textbox").first();
  await name.waitFor({ timeout: 60_000 });
  found.first_start_s = (Date.now() - began) / 1000;
  await page.screenshot({ path: join(evidence, "1-name.png") });
  await name.fill("प्रकाश");
  await page.keyboard.press("Enter");
  await list(page).waitFor();
  await page.screenshot({ path: join(evidence, "2-projects.png") });
  found.bridge = await page.evaluate(() => Object.keys(window.arcazarShell));
  found.three_d = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    return gl === null ? null : gl.getParameter(gl.VERSION);
  });
  // The page may not reach the commands of the start screen.
  found.refused = await page.evaluate(() =>
    window.__TAURI_INTERNALS__.invoke("begin").then(
      () => "answered",
      (e) => `refused: ${String(e)}`,
    ),
  );
  await page.evaluate(() => localStorage.setItem("trial", "kept"));

  await page.keyboard.press("Control+Shift+N");
  const two = await pages(2);
  found.two_windows = two.length;
  await until("the second window signed in", () => list(two[1]).isVisible());
  // A second start of the program brings the first forward and ends.
  const second = spawn(join(program, "Arcazar.exe"), ["--data", data], {
    stdio: "ignore",
  });
  found.second_start_ended = await new Promise((done) => {
    second.on("exit", () => done(true));
    setTimeout(() => done(false), 15_000);
  });
  [page] = await pages(2);
  const settled = page.url();
  await page.evaluate(() => {
    location.href = "https://example.com/";
  });
  await sleep(1500);
  found.stayed_at_home = page.url() === settled;
  await page.goto(new URL("/settings/computer", settled).href);
  await page.getByRole("heading", { name: "This computer" }).waitFor();
  await page.getByRole("row", { name: /Folder of your projects/ }).waitFor();
  await page.screenshot({ path: join(evidence, "3-this-computer.png") });

  // The server ended by hand comes back, and the page goes on.
  execFileSync("taskkill", ["/f", "/im", "python.exe"]);
  await sleep(500);
  await until("the server again", () =>
    page.evaluate(() => fetch("/api/v1/health").then((a) => a.ok)),
  );
  await page.goto(settled);
  await list(page).waitFor();
  found.server_started_again = true;
  found.first_close_ms = await closeAll();

  ({ app, began } = start());
  [page] = await pages();
  await list(page).waitFor();
  found.later_start_s = (Date.now() - began) / 1000;
  found.storage_kept = await page.evaluate(() => localStorage.getItem("trial"));
  found.last_close_ms = await closeAll();
} catch (error) {
  found.fault = String(error);
} finally {
  found.programs_left = ours() - before;
  app.kill();
  writeFileSync(join(evidence, "window.json"), JSON.stringify(found, null, 1));
  console.log(JSON.stringify(found, null, 1));
}
const good =
  found.fault === undefined &&
  found.three_d !== null &&
  found.refused.startsWith("refused") &&
  found.second_start_ended &&
  found.stayed_at_home &&
  found.storage_kept === "kept" &&
  found.programs_left === 0;
process.exit(good ? 0 : 1);
