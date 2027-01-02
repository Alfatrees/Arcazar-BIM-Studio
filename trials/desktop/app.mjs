/**
 * What the trials of B1.22 share: the installed application started as a person starts it, and its
 * window looked into through the port that Windows' web component opens for tests
 * (https://playwright.dev/docs/webview2). Needs playwright-core.
 *
 * Away from Windows `open` starts the server alone and a browser beside it, so that a trial can be
 * tried where there is no window; `ARCAZAR_CHROMIUM` names that browser.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { chromium } from "playwright-core";

export const WINDOWS = process.platform === "win32";
const SECRET = randomBytes(32);
const [program] = process.argv.slice(2);

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export async function until(what, get, ms = 60_000) {
  const end = Date.now() + ms;
  let fault = "";
  for (;;) {
    const got = await Promise.resolve()
      .then(get)
      .catch((error) => void (fault = `: ${String(error).split("\n")[0]}`));
    if (got) return got;
    if (Date.now() > end) throw new Error(`waited in vain for ${what}${fault}`);
    await sleep(100);
  }
}

/** The list of projects, which says that the person is signed in. */
export const list = (page) => page.getByLabel("New project name");

export function powershell(command) {
  // Started from the newer PowerShell, the older one would look for its modules in the wrong place.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) => name.toLowerCase() !== "psmodulepath",
    ),
  );
  return execFileSync(
    "powershell",
    ["-NoProfile", "-NonInteractive", "-Command", command],
    { encoding: "utf-8", env, stdio: ["ignore", "pipe", "inherit"] },
  ).trim();
}

/**
 * PowerShell that puts our programs and every one they started in `$ours`. The database is
 * started by a program that has ended, so it is found by its place in our folder.
 */
export const FAMILY = `$all = Get-CimInstance Win32_Process;
  $ours = @($all | Where-Object { $_.ExecutablePath -and
    $_.ExecutablePath.StartsWith('${resolve(program)}\\', 'OrdinalIgnoreCase') } | ForEach-Object ProcessId);
  do { $n = $ours.Count; $ours = @($all | Where-Object { $ours -contains $_.ParentProcessId -or
    $ours -contains $_.ProcessId } | ForEach-Object ProcessId | Sort-Object -Unique)
  } while ($ours.Count -gt $n);`;

/** How many programs of ours run, with the window's own. */
export function ours() {
  if (!WINDOWS) return 0;
  const told = execFileSync("tasklist", ["/fo", "csv", "/nh"], {
    encoding: "utf-8",
  });
  return told
    .split("\n")
    .filter((l) => /^"(Arcazar|python|postgres)\.exe"/i.test(l)).length;
}
const before = ours();

/** A one-time code, as the window makes it. */
export function code() {
  const half = `${randomBytes(16).toString("hex")}.${Math.floor(Date.now() / 1000)}`;
  return `${half}.${createHmac("sha256", SECRET).update(half).digest("hex")}`;
}

/** The server as the window starts it. */
export async function server(data) {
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

/** Makes a project of `commands` in the running server, one at a time; its identity. */
export async function make(address, name, commands) {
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
  const { project } = await api("/projects", { name }, token);
  for (const command of commands)
    await api(`/projects/${project.id}/commands`, { command }, token);
  return project.id;
}

/** A page of a browser beside the server, signed in as the window's page is. */
export async function besides(browser, options = {}) {
  const context = await browser.newContext(options);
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
  return context.newPage();
}

/** The data folder of the program that was started last. */
let started;

const LOOK = "--remote-debugging-port=0";
if (process.env.GITHUB_ACTIONS && WINDOWS) {
  // Programs run as an administrator there, and for such a one Windows' web component no longer
  // reads the environment, only this key of the whole machine (WebView2Feedback 5645).
  const key =
    "HKLM\\Software\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments";
  execFileSync("reg", ["add", key, "/v", "*", "/d", LOOK, "/f"]);
}

/** Starts the program itself. Its start screen and its pages are two browsers, each of which takes
 * a port of its own and writes it into its folder. */
export function start(data) {
  started = data;
  return spawn(join(program, "Arcazar.exe"), ["--data", data], {
    env: {
      ...process.env,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: LOOK,
    },
    stdio: "ignore",
  });
}

/** The browser of the start screen, or that of the pages. */
export function looked(of) {
  const folder =
    of === "start"
      ? join(process.env.LOCALAPPDATA, "in.arcazar.bimstudio")
      : join(started, "window");
  const told = readFileSync(
    join(folder, "EBWebView", "DevToolsActivePort"),
    "utf-8",
  );
  return chromium.connectOverCDP(`http://127.0.0.1:${told.split("\n")[0]}`);
}

/** The pages of our server that are open, each in a window of its own. */
export async function pages(count = 1) {
  return until(`${count} window(s)`, async () => {
    const browser = await looked("pages");
    const all = browser.contexts().flatMap((c) => c.pages());
    const shown = all.filter((p) => p.url().startsWith("http://127.0.0.1:"));
    if (shown.length === count) return shown;
    await browser.close();
  });
}

/** Closes every window as its cross does, until no program of ours is left; the milliseconds from
 * the last window asked. */
export async function closeAll() {
  let asked = Date.now();
  await until(
    "the end of every program of ours",
    () => {
      if (ours() === before) return true;
      const told = powershell(
        "(Get-Process Arcazar -ErrorAction SilentlyContinue).CloseMainWindow()",
      );
      if (told.includes("True")) asked = Date.now();
      return false;
    },
    40_000,
  );
  return Date.now() - asked;
}

/** The profile of the browser that stands for the window away from Windows, kept between starts. */
const kept = new Map();

/** The application open on `data`: its page, and how to close it (the milliseconds it took). */
export async function open(data) {
  if (WINDOWS) {
    start(data);
    const [page] = await pages();
    return { page, address: new URL(page.url()).origin, close: closeAll };
  }
  const { address, stop } = await server(data);
  const browser = await chromium.launch({
    executablePath: process.env.ARCAZAR_CHROMIUM,
  });
  const page = await besides(browser, {
    viewport: { width: 1440, height: 900 },
    storageState: kept.get(data),
  });
  await page.goto(address);
  const close = async () => {
    const began = Date.now();
    const state = await page.context().storageState({ indexedDB: true });
    kept.set(data, state);
    await browser.close();
    await stop();
    return Date.now() - began;
  };
  return { page, address, close };
}

export const leftOver = () => ours() - before;

/** Keeps what was found, prints it, and ends the trial with what it is worth. */
export function end(evidence, name, found, good) {
  mkdirSync(evidence, { recursive: true });
  const text = JSON.stringify(found, null, 1);
  writeFileSync(join(evidence, name), text);
  console.log(text);
  process.exit(good ? 0 : 1);
}
