/**
 * B0.5 check V15 (R17): open project A1, switch to A2, then inspect the worker, the browser's
 * storage and the network log. Nothing of A1 remains, and no request after the switch names A1.
 */
import { readFile } from "node:fs/promises";
import { expect, test, type Page, type Request } from "@playwright/test";
import type { RawCommand } from "../../src/state/generated/core-api.js";
import { clickAt, property, selected, showProperties, typeF2, useTool } from "../canvas.js";
import { createProject, inStep, linkReady, signIn, signInPage, storedRecords } from "../session.js";
import { keepInside } from "../site.js";

const tableFile = new URL("../../../../tests/web/table-8-4-commands.json", import.meta.url);

/**
 * The first three commands of table 8.4, made on screen (B0.18 R32): the plot F2 typed in Site >
 * Bearings and distances (`site.set_plot`, 30 by 40 m); Concept > Box with Width 10 m and Depth
 * 20 m typed in its options and a click on the plan at (15, 20) (`sketch.add`); then Width 12
 * typed in Properties (`object.transform`). Each is one command.
 */
async function threeOnScreen(page: Page): Promise<void> {
  await page.locator("[data-plan][data-ready]").waitFor();
  await typeF2(page);
  await page.locator("[data-plan][data-ready]").waitFor();
  await useTool(page, "Box");
  for (const [name, value] of [
    ["Width", "10 m"],
    ["Depth", "20 m"],
  ] as const) {
    const field = page.locator("[data-plan] .plan-options").getByLabel(name, { exact: true });
    await field.fill(value);
    await field.press("Enter");
  }
  await clickAt(page, [15, 20]);
  await selected(page);
  await showProperties(page);
  await property(page, "Width").fill("12");
  await property(page, "Width").press("Enter");
}

test("V15: after switching project, nothing of the first one remains", async ({
  page,
  request,
}) => {
  const who = await signIn(request);
  const a1 = await createProject(request, who, "A1 first");
  const a2 = await createProject(request, who, "A2 second");
  await keepInside(page);
  await signInPage(page, who);
  await page.goto(`/projects/${a1}`);
  await linkReady(page);
  await inStep(page);
  await threeOnScreen(page);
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

  // From here on every request is recorded, with the time it was seen here; those counted are
  // the ones raised from the moment leaving A1 begins, the mark the application sets
  // (`arcazar.leave`, D-125 item 5), answered or not.
  const seen: { r: Request; at: number }[] = [];
  page.on("request", (r) => {
    seen.push({ r, at: Date.now() });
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

  // Give any timer of the old project time to fire, then read the network log from the mark.
  // Times are milliseconds since 1970 on the computer's one clock (`Date.now()` in the page when
  // the mark is set). A request that was answered has the browser's own start time; one with no
  // answer (failed, aborted or still waiting) has none (0), and counts by when it was seen here,
  // which is never before it was raised, so no request raised after the mark is missed.
  await page.waitForTimeout(4000);
  const leftAt = await page.evaluate(() => {
    const mark = performance.getEntriesByName("arcazar.leave", "mark").at(-1) as
      PerformanceMark | undefined;
    return (mark?.detail as { at?: number } | undefined)?.at ?? null;
  });
  expect(leftAt, "the application marks the moment leaving begins").not.toBeNull();
  const raised = ({ r, at }: { r: Request; at: number }) =>
    r.timing().startTime > 0 ? r.timing().startTime : at;
  const requests = seen
    .filter((s) => raised(s) >= (leftAt ?? Infinity))
    .map(({ r }) => `${r.method()} ${r.url()} ${r.postData() ?? ""}`);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.filter((r) => r.includes(a1))).toEqual([]);
});

test("V15: A1's queued changes are in the browser's storage when switching; they are sent, then nothing of A1 remains in any store", async ({
  page,
  request,
}) => {
  // B0.5 review, finding 9: the test above switches with an empty queue, so the storage check
  // would pass even if leaving kept A1's data. Here A1's changes are still queued in IndexedDB
  // at the moment of switching, and the contents of every store are read, not only their names.
  const table = JSON.parse(await readFile(tableFile, "utf8")) as { commands: RawCommand[] };
  const who = await signIn(request);
  const a1 = await createProject(request, who, "A1 queued");
  const a2 = await createProject(request, who, "A2 next");
  await keepInside(page);
  await signInPage(page, who);
  await page.goto(`/projects/${a1}`);
  await linkReady(page);
  await inStep(page);
  await page.route("**/api/v1/**", (route) => route.abort("internetdisconnected"));
  await threeOnScreen(page);
  const save = page.locator('[data-control="top-bar.top-bar.save-state"]');
  await expect(save).toHaveAttribute("data-unsent", "3");
  // A1's data is in the browser's storage now: the check below can see it.
  const before = JSON.stringify(await page.evaluate(storedRecords));
  expect(before).toContain(a1);
  expect(before).toContain(table.commands[0]?.name ?? "no command");

  await page.unroute("**/api/v1/**");
  await page.getByRole("button", { name: "Switch project" }).click();
  await page.getByRole("menuitem", { name: "A2 next" }).click();
  await expect(page).toHaveURL(new RegExp(`/projects/${a2}$`));
  await linkReady(page);
  await inStep(page);

  // The queued changes reached the server before A1 was left: none was lost.
  const state = await request.get(`/api/v1/projects/${a1}/state`, { headers: who.headers });
  const server = (await state.json()) as { entries: { command: RawCommand | null }[] };
  expect(server.entries.map((e) => e.command?.name)).toEqual(
    table.commands.slice(0, 3).map((c) => c.name),
  );
  // Every record of every store of every database, and both storages, by content.
  const after = await page.evaluate(storedRecords);
  expect(JSON.stringify(after)).not.toContain(a1);
  const storages = await page.evaluate(() =>
    JSON.stringify([
      Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]),
      Object.keys(sessionStorage).map((k) => [k, sessionStorage.getItem(k)]),
    ]),
  );
  expect(storages).not.toContain(a1);
});
