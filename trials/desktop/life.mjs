/**
 * V5 to V8 and V10 of B1.22, in the window on Windows: what listens, who may read the data folder,
 * secrets in logs and command lines, an outside link, a download, a notice, the database ended by
 * hand, every program halted for ten minutes, a taken address and a damaged database at the start.
 *
 *   node life.mjs <program folder> <empty data folder> <evidence folder> [--halt 600]
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
} from "node:fs";
import { createServer } from "node:net";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  FAMILY,
  looked,
  closeAll,
  end,
  leftOver,
  make,
  open,
  pages,
  powershell,
  server,
  sleep,
  start,
  until,
} from "./app.mjs";

const [, data, evidence, ...rest] = process.argv.slice(2);
mkdirSync(evidence, { recursive: true });
const HALT_S = Number(rest[rest.indexOf("--halt") + 1] || 600) || 600;
const found = { checks: {} };
const check = (name, good, seen) => {
  found.checks[name] = {
    good: Boolean(good),
    ...(seen === undefined ? {} : { seen }),
  };
  console.log(
    good ? "good " : "BAD  ",
    name,
    seen === undefined ? "" : JSON.stringify(seen),
  );
};

const lines = (text) => text.split(/\r?\n/).filter((l) => l.trim() !== "");

const outline = [
  [0, 0, 0],
  [30, 0, 0],
  [30, 40, 0],
  [0, 40, 0],
];
const edges = Array(4).fill({ role: "side" });
const plot = { name: "site.set_plot", version: 1, args: { outline, edges } };
const side = (page, role) =>
  page.locator('[data-side="C"]').getByRole("radio", { name: role });
const unsent = (page, n) =>
  page.locator(
    `[data-control="top-bar.top-bar.save-state"][data-unsent="${n}"]`,
  );
const siteButton = (page) =>
  page.locator(".rail").getByRole("button", { name: /^Site/ });
const plan = (page) => page.locator("[data-plan][data-ready]");

async function sides(page, address) {
  await page.goto(`${address}/projects/${project}`);
  await plan(page).waitFor({ timeout: 60_000 });
  await siteButton(page).click();
  await side(page, "Side").waitFor();
}

/** Makes side C another role, and waits until the server has it. */
async function change(page, role, ms = 30_000) {
  await side(page, role).click();
  await unsent(page, 0).waitFor({ timeout: ms });
  const answer = page.waitForResponse((r) => r.url().includes("/state?"), {
    timeout: ms,
  });
  await page.reload();
  await answer;
  await plan(page).waitFor({ timeout: ms });
  // A page that is read anew opens without its panels.
  if (!(await side(page, role).isVisible())) await siteButton(page).click();
  await side(page, role).waitFor();
  return side(page, role).isChecked();
}

/** The start screen, which is a page of the program itself. */
const startScreen = () =>
  until("the start screen", async () => {
    const browser = await looked("start");
    const all = browser.contexts().flatMap((c) => c.pages());
    return all.find((p) => p.url().includes("tauri.localhost"));
  });

const first = await server(data);
const project = await make(first.address, "Life", [plot]);
await first.stop();
const settings = JSON.parse(readFileSync(join(data, "settings.json"), "utf-8"));

try {
  const { page, address, close } = await open(data);
  await sides(page, address);

  const readers = lines(
    powershell(
      `(Get-Acl '${data}').Access | ForEach-Object { $_.IdentityReference.Value } | Sort-Object -Unique`,
    ),
  );
  const me = powershell(
    "[Security.Principal.WindowsIdentity]::GetCurrent().Name",
  );
  check(
    "only this person and Windows may read the data folder",
    readers.every((r) =>
      [me.toLowerCase(), "nt authority\\system"].includes(r.toLowerCase()),
    ),
    readers,
  );

  const listens = lines(
    powershell(
      `${FAMILY} Get-NetTCPConnection -State Listen | Where-Object { $ours -contains $_.OwningProcess } |
       ForEach-Object { "$($_.LocalAddress) $($_.LocalPort)" } | Sort-Object -Unique`,
    ),
  );
  check(
    "only 127.0.0.1 listens",
    listens.length > 1 && listens.every((l) => l.startsWith("127.0.0.1 ")),
    listens,
  );

  const secrets = Object.values(settings.passwords);
  const commands = powershell(
    `${FAMILY} $all | Where-Object { $ours -contains $_.ProcessId } | ForEach-Object CommandLine`,
  );
  const logs = readdirSync(join(data, "logs"))
    .map((f) => readFileSync(join(data, "logs", f), "utf-8"))
    .join("\n");
  const shown = await page.content();
  check(
    "no password and no start secret in a command line, a log or the page",
    [commands, logs, shown].every((t) => !secrets.some((s) => t.includes(s))) &&
      !/\b[0-9a-f]{64}\b/.test(commands),
  );

  // The ordinary browser opens, and the window stays where it is.
  const browsers = () =>
    Number(
      powershell("@(Get-Process msedge -ErrorAction SilentlyContinue).Count"),
    );
  const had = browsers();
  const was = page.url();
  await page.evaluate(() => void window.open("https://example.com/"));
  const came = await until(
    "the other browser",
    () => browsers() > had,
    20_000,
  ).catch(() => false);
  check(
    "an outside link opens the ordinary browser",
    came && page.url() === was,
  );

  const file = join(homedir(), "Downloads", "arcazar-trial.txt");
  rmSync(file, { force: true });
  // Playwright takes every download to itself; this gives them back to the window.
  const control = await (await looked("pages")).newBrowserCDPSession();
  await control.send("Browser.setDownloadBehavior", { behavior: "default" });
  await page.evaluate(() => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["kept"]));
    link.download = "arcazar-trial.txt";
    link.click();
  });
  const saved = await until(
    "the download",
    () => existsSync(file),
    20_000,
  ).catch(() => false);
  check("a file is saved", saved && readFileSync(file, "utf-8") === "kept");

  await page.context().grantPermissions(["notifications"], { origin: address });
  const notice = await page.evaluate(
    () =>
      new Promise((done) => {
        const told = new Notification("Arcazar AI", {
          body: "The run is done.",
        });
        told.onshow = () => done("shown");
        told.onerror = () => done("refused");
        setTimeout(() => done("nothing"), 5000);
      }),
  );
  check("a notice is shown", notice === "shown", notice);

  // The database ended by hand: every one of its programs.
  execFileSync("taskkill", ["/f", "/im", "postgres.exe"]);
  check(
    "the page goes on after the database ended by itself",
    await change(page, "Rear", 60_000),
  );

  // Sleep, as far as this machine can show it: every program stands still and goes on.
  const all = `${FAMILY} Add-Type -Namespace Trial -Name Halt -MemberDefinition '
    [DllImport("ntdll.dll")] public static extern int NtSuspendProcess(IntPtr p);
    [DllImport("ntdll.dll")] public static extern int NtResumeProcess(IntPtr p);';`;
  const each = (what) =>
    powershell(
      `${all} foreach ($p in $ours) { $h = (Get-Process -Id $p -ErrorAction SilentlyContinue).Handle;
       if ($h) { [Trial.Halt]::${what}($h) | Out-Null } }`,
    );
  each("NtSuspendProcess");
  await sleep(HALT_S * 1000);
  each("NtResumeProcess");
  check(
    `the page goes on after ${HALT_S} seconds of standing still`,
    await change(page, "Side"),
  );
  await page.screenshot({ path: join(evidence, "after-the-halt.png") });

  // A change that is not sent, and the address taken by another program.
  await page.context().setOffline(true);
  await side(page, "Rear").click();
  await unsent(page, 1).waitFor();
  await close();
  const taker = createServer();
  const port = Number(new URL(address).port);
  await new Promise((done) => taker.listen(port, "127.0.0.1", done));
  start(data);
  let screen = await startScreen();
  await screen
    .getByRole("button", { name: "Try again" })
    .waitFor({ timeout: 30_000 });
  const message = await screen.locator("#message").textContent();
  await screen.screenshot({ path: join(evidence, "address-taken.png") });
  check("a taken address is said", message.includes(`port ${port}`), message);
  await new Promise((done) => taker.close(done));
  await screen.getByRole("button", { name: "Try again" }).click();
  let [again] = await pages();
  check("the same address afterwards", new URL(again.url()).origin === address);
  await sides(again, address);
  const there = await until(
    "the change",
    () => side(again, "Rear").isChecked(),
    15_000,
  ).catch(() => false);
  await unsent(again, 0).waitFor({ timeout: 15_000 });
  check("the change that was not sent is there, and is sent", there);
  await closeAll();

  // A damaged database: the reason in words, and nothing lost once it is whole.
  const [whole, away] = ["global", "global-away"].map((n) =>
    join(data, "pgdata", n),
  );
  renameSync(whole, away);
  start(data);
  screen = await startScreen();
  await screen
    .getByRole("button", { name: "Try again" })
    .waitFor({ timeout: 90_000 });
  const why = await screen.locator("#message").textContent();
  await screen.screenshot({ path: join(evidence, "damaged.png") });
  check(
    "a damaged database is said in words",
    why.includes("Your projects are in"),
    why,
  );
  rmSync(whole, { recursive: true, force: true });
  renameSync(away, whole);
  await screen.getByRole("button", { name: "Try again" }).click();
  [again] = await pages();
  await again.getByText("Life").first().waitFor({ timeout: 30_000 });
  check("the projects are there once it is whole", true);
  await closeAll();

  // The folder moved away: it is asked for, and no empty one is made in its place.
  const moved = `${data} moved`;
  renameSync(data, moved);
  start(data);
  screen = await startScreen();
  await screen
    .getByRole("button", { name: "Show where it is" })
    .waitFor({ timeout: 30_000 });
  await screen.screenshot({ path: join(evidence, "moved.png") });
  check("a folder that was moved is never made anew", !existsSync(data));
  renameSync(moved, data);
  await screen.getByRole("button", { name: "Try again" }).click();
  [again] = await pages();
  await again.getByText("Life").first().waitFor({ timeout: 30_000 });
  check("the projects are there once the folder is back", true);
  await closeAll();
} catch (error) {
  check(
    "the trial came to its end",
    false,
    String(error).split("\n").slice(0, 4).join(" "),
  );
  await pages()
    .then(([p]) => p.screenshot({ path: join(evidence, "fault.png") }))
    .catch(() => undefined);
  await closeAll().catch(() => undefined);
}
check("no program of ours is left", leftOver() === 0, leftOver());
end(
  evidence,
  "life.json",
  found,
  Object.values(found.checks).every((c) => c.good),
);
