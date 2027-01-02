/**
 * V13 of B1.22: every saved project opens in the window with the state it had, without internet.
 *
 *   node old.mjs <program folder> <folders.json of real.py> <evidence folder>
 *
 * On Windows the firewall refuses our programs, and the window's own, every address outside.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { WINDOWS, end, leftOver, open, powershell } from "./app.mjs";

const [, folders, evidence] = process.argv.slice(2);
mkdirSync(evidence, { recursive: true });
const found = { opened: 0, refused_in_words: 0, faults: [] };
const plan = (page) => page.locator("[data-plan][data-ready]");

/** What a picture of the map, which the page may ask for, answers. */
const outside = (page) =>
  page.evaluate(
    () =>
      new Promise((done) => {
        const tile = new Image();
        tile.onload = () => done("reached");
        tile.onerror = () => done("not reached");
        tile.src = `https://tile.openstreetmap.org/0/0/0.png?${Math.random()}`;
      }),
  );

function cut() {
  powershell(
    "$all = (Get-Process Arcazar, python, postgres, msedgewebview2).Path | Sort-Object -Unique;" +
      " foreach ($p in $all) { New-NetFirewallRule -DisplayName 'Arcazar trial' -Direction Outbound" +
      " -Program $p -Action Block | Out-Null }",
  );
}

let first = true;
for (const folder of JSON.parse(readFileSync(folders, "utf-8"))) {
  const { page, address, close } = await open(folder.data);
  if (WINDOWS && first) {
    found.before_the_cut = await outside(page);
    cut();
    found.after_the_cut = await outside(page);
  }
  for (const [id, project] of Object.entries(folder.projects)) {
    try {
      await page.goto(`${address}/projects/${id}`);
      if (project.state === null) {
        await page
          .getByText(/earlier version|older version|cannot be opened/i)
          .first()
          .waitFor();
        found.refused_in_words++;
        continue;
      }
      await plan(page).waitFor({ timeout: 60_000 });
      const shown = await plan(page).getAttribute("data-hash");
      if (shown !== project.state)
        found.faults.push(`${project.name}: ${shown}`);
      found.opened++;
      if (project.prepared === "block") {
        // A change is made without internet, and it is there when the project is opened again.
        await page
          .getByRole("button", { name: "Undo", exact: true })
          .first()
          .click();
        const saved = page.locator(
          '[data-control="top-bar.top-bar.save-state"][data-unsent="0"]',
        );
        await page.waitForFunction(
          (was) =>
            document.querySelector("[data-plan]")?.getAttribute("data-hash") !==
            was,
          project.state,
        );
        await saved.waitFor();
        const after = await plan(page).getAttribute("data-hash");
        await page.screenshot({ path: join(evidence, "changed.png") });
        await page.reload();
        await plan(page).waitFor();
        found.change_kept =
          (await plan(page).getAttribute("data-hash")) === after;
      }
    } catch (error) {
      found.faults.push(`${project.name}: ${String(error).split("\n")[0]}`);
      await page.screenshot({
        path: join(evidence, `fault-${found.faults.length}.png`),
      });
    }
  }
  if (first) await page.screenshot({ path: join(evidence, "last.png") });
  first = false;
  await close();
}
found.programs_left = leftOver();
end(
  evidence,
  "old.json",
  found,
  found.faults.length === 0 &&
    found.change_kept === true &&
    found.programs_left === 0 &&
    (!WINDOWS ||
      (found.before_the_cut === "reached" &&
        found.after_the_cut === "not reached")),
);
