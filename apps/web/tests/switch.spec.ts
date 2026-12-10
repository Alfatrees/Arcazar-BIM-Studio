/**
 * B0.5 check V15 (R17): open project A1, switch to A2, then inspect the worker, the browser's
 * storage and the network log. Nothing of A1 remains, and no request after the switch names A1.
 */
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import type { RawCommand } from "../src/state/generated/core-api.js";
import { createProject, inStep, linkReady, signIn, signInPage, storedRecords } from "./session.js";

const tableFile = new URL("../../../tests/web/table-8-4-commands.json", import.meta.url);

test("V15: after switching project, nothing of the first one remains", async ({
  page,
  request,
}) => {
  const table = JSON.parse(await readFile(tableFile, "utf8")) as { commands: RawCommand[] };
  const who = await signIn(request);
  const a1 = await createProject(request, who, "A1 first");
  const a2 = await createProject(request, who, "A2 second");
  await signInPage(page, who);
  await page.goto(`/projects/${a1}`);
  await linkReady(page);
  await inStep(page);
  for (const command of table.commands.slice(0, 3)) {
    await page.evaluate(async (c) => {
      await window.arcazar?.apply(c);
    }, command);
  }
  await page.keyboard.press("F2");
  await expect(page.locator(".action-entry")).toHaveCount(3);
  await inStep(page);
  expect(await page.evaluate(() => window.arcazar?.worker())).toEqual(
    expect.objectContaining({ project: a1 }),
  );
  // Every worker of the page while A1 is open: the core's, and the map's tile workers (D-052).
  const withA1 = page.workers();
  const namesA1 = await Promise.all(withA1.map((w) => w.evaluate(() => self.name)));
  expect(namesA1.filter((n) => n === "core")).toHaveLength(1);
  const stopped = withA1.map(
    (w) =>
      new Promise<void>((done) =>
        w.once("close", () => {
          done();
        }),
      ),
  );

  // From here on every request is recorded.
  const requests: string[] = [];
  page.on("request", (r) => {
    requests.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`);
  });

  await page.getByRole("button", { name: "Switch project" }).click();
  await page.getByRole("menuitem", { name: "A2 second" }).click();
  await expect(page).toHaveURL(new RegExp(`/projects/${a2}$`));
  await linkReady(page);
  await inStep(page);
  await expect(page.getByRole("button", { name: "Switch project" })).toContainText("A2 second");

  // The workers: every worker that ran while A1 was open was stopped, the core's and the map's
  // alike (D-052). Exactly one core worker runs now, a new one, holding A2 only.
  await Promise.all(stopped);
  expect(page.workers().filter((w) => withA1.includes(w))).toHaveLength(0);
  const names = await Promise.all(page.workers().map((w) => w.evaluate(() => self.name)));
  expect(names.filter((n) => n === "core")).toHaveLength(1);
  expect(await page.evaluate(() => window.arcazar?.project)).toBe(a2);
  expect(await page.evaluate(() => window.arcazar?.worker())).toEqual(
    expect.objectContaining({ project: a2 }),
  );

  // The screen's caches: the command line, still open from A1 (it is part of the screen, not of
  // the project), shows A2's history, which is empty.
  await expect(page.locator('[data-panel="commandLine"]')).toBeVisible();
  await expect(page.locator(".action-entry")).toHaveCount(0);

  // The browser's storage: IndexedDB, local and session storage, and the cache storage.
  const stored = await page.evaluate(async () => ({
    records: JSON.stringify(
      await (async () => {
        const out: unknown[] = [];
        for (const info of await indexedDB.databases()) out.push(info.name);
        return out;
      })(),
    ),
    local: JSON.stringify(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])),
    session: JSON.stringify(Object.keys(sessionStorage).map((k) => [k, sessionStorage.getItem(k)])),
    caches: JSON.stringify(await caches.keys()),
  }));
  expect(JSON.stringify(stored)).not.toContain(a1);
  expect(JSON.stringify(await page.evaluate(storedRecords))).not.toContain(a1);

  // Give any timer of the old project time to fire, then read the network log.
  await page.waitForTimeout(4000);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.filter((r) => r.includes(a1))).toEqual([]);
});
