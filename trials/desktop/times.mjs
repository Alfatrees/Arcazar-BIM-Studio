/**
 * V14 of B1.22: the time of a first start, of ten later ones, and the memory of all our programs,
 * with the window's own, after five idle minutes with a project open.
 *
 *   node times.mjs <program folder> <empty data folder> <evidence folder> [--idle 300]
 *
 * A start is counted from the click to the list of projects that answers a click.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { WINDOWS, end, list, open, powershell, sleep } from "./app.mjs";

const [, data, evidence, ...rest] = process.argv.slice(2);
mkdirSync(evidence, { recursive: true });
const IDLE_S = Number(rest[rest.indexOf("--idle") + 1] || 300) || 300;
const found = { later_starts_s: [], closings_s: [] };
const seconds = (from) => (Date.now() - from) / 1000;

/** The private working sets of our programs and of every program they started, in MB. */
function memory() {
  const told = powershell(
    `$all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name;
     $ours = @($all | Where-Object Name -eq 'Arcazar.exe' | ForEach-Object ProcessId);
     do { $n = $ours.Count; $ours = @($all | Where-Object { $ours -contains $_.ParentProcessId -or
       $ours -contains $_.ProcessId } | ForEach-Object ProcessId | Sort-Object -Unique)
     } while ($ours.Count -gt $n);
     Get-CimInstance Win32_PerfRawData_PerfProc_Process |
       Where-Object { $ours -contains $_.IDProcess } |
       ForEach-Object { "$($_.Name -replace '#.*', '') $($_.WorkingSetPrivate)" }`,
  );
  const sums = {};
  for (const line of told.split(/\r?\n/)) {
    const [name, bytes] = line.trim().split(" ");
    sums[name] = (sums[name] ?? 0) + Number(bytes) / 1024 ** 2;
  }
  const all = Object.values(sums).reduce((a, b) => a + b, 0);
  return {
    all: Math.round(all),
    by_program: sums,
    programs: told.split("\n").length,
  };
}

let began = Date.now();
let { page, address, close } = await open(data);
const name = page.getByRole("textbox").first();
await name.waitFor({ timeout: 120_000 });
found.first_start_s = seconds(began);
await name.fill("Trial");
await page.keyboard.press("Enter");
await list(page).waitFor();
await close();
for (let n = 0; n < 10; n++) {
  began = Date.now();
  ({ page, address, close } = await open(data));
  await list(page).click({ timeout: 60_000 });
  found.later_starts_s.push(seconds(began));
  if (n < 9) found.closings_s.push((await close()) / 1000);
}
await list(page).fill("Memory");
await page.keyboard.press("Enter");
await page.locator("[data-plan][data-ready]").waitFor({ timeout: 60_000 });
await sleep(IDLE_S * 1000);
await page.screenshot({ path: join(evidence, "idle.png") });
if (WINDOWS) found.memory_mb = memory();
await close();
const sorted = [...found.later_starts_s].sort((a, b) => a - b);
found.later_start_median_s = (sorted[4] + sorted[5]) / 2;
end(
  evidence,
  "times.json",
  found,
  found.first_start_s <= 30 &&
    found.later_start_median_s <= 8 &&
    (!WINDOWS || found.memory_mb.all <= 1200),
);
