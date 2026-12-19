/**
 * B0.13 check V25 (R25, D-122 item 7): a save the server did not take is retried in the
 * background. The first request that saves a change is aborted once; while its retry waits,
 * the screen takes a second box and the save sign says a retry is waiting; then, without a
 * reload or a click, the sign reads "Saved" and the server holds both boxes, in order, once each.
 */
import { expect, test } from "@playwright/test";
import { clickAt, drawn, openPlan, selected, useTool } from "../canvas.js";
import { inStep } from "../session.js";
import { SCREENS } from "../workspace.js";

interface Entry {
  kind: string;
  command?: { name: string; args: unknown };
}

test("a failed save is retried in the background and nothing is lost", async ({ page }) => {
  await openPlan(page);
  const project = await page.evaluate(() => window.arcazar?.project);
  if (project === undefined) throw new Error("no open project");
  // The plot's own save has reached the server, so the save aborted below is the first box's.
  await inStep(page);

  // The first request that saves a change is aborted, once; later ones go through. The link
  // tries again after half a second, so the test holds the retried request until the second
  // box is placed: it then goes through unchanged. Otherwise "while the retry waits" would be
  // a race against the link's first wait.
  let aborted = 0;
  let release: () => void = () => undefined;
  const secondPlaced = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**/api/v1/projects/${project}/commands`, async (route) => {
    if (aborted === 0) {
      aborted++;
      await route.abort("connectionreset");
      return;
    }
    await secondPlaced;
    await route.continue();
  });

  const save = page.locator('[data-control="top-bar.top-bar.save-state"]');
  await useTool(page, "Box");
  await clickAt(page, [8, 10]);
  const first = await selected(page);

  // The retry waits: the sign does not say "Saved", and it names the retry.
  await expect(save).toContainText(/retry/i);
  expect(aborted).toBe(1);

  // The screen keeps working: a second box is placed and drawn while the retry waits.
  await useTool(page, "Box");
  await clickAt(page, [20, 30]);
  const second = await selected(page, first);
  await drawn(page);
  for (const id of [first, second]) {
    const held = await page.evaluate((x) => window.arcazar?.query("object", { id: x }), id);
    expect(held, `box ${id} is in the model`).toBeTruthy();
  }
  // Still waiting to be saved, and the sign still names the retry.
  await expect(save).toContainText(/retry/i);
  await expect(save).not.toHaveText("Saved");
  await page.screenshot({ path: `${SCREENS}/save-retry-waiting.png` });
  release();

  // Without a reload or a click, the save goes through.
  await expect(save).toHaveText("Saved", { timeout: 30_000 });

  // The server holds both box commands, in order, each once: the same two the screen made.
  const local = (await page.evaluate(() =>
    window.arcazar?.query("history", { from: 1, limit: 1000 }),
  )) as Entry[];
  const localCommands = local.filter((e) => e.kind === "command").map((e) => e.command);
  const answer = await page.request.get(`/api/v1/projects/${project}/history`, {
    headers: await page.evaluate(() => {
      const raw = sessionStorage.getItem("arcazar.session") ?? "{}";
      return { Authorization: `Bearer ${(JSON.parse(raw) as { token: string }).token}` };
    }),
  });
  expect(answer.status(), await answer.text()).toBe(200);
  // B0.14 (R14): a stored command holds its texts by reference and the server keeps the texts
  // apart, handing them beside the saved state (T12, D-139); the core's history gives each
  // command as sent, so each reference is read back from those texts to compare.
  const saved = await page.request.get(`/api/v1/projects/${project}/state`, {
    headers: await page.evaluate(() => {
      const raw = sessionStorage.getItem("arcazar.session") ?? "{}";
      return { Authorization: `Bearer ${(JSON.parse(raw) as { token: string }).token}` };
    }),
  });
  expect(saved.status(), await saved.text()).toBe(200);
  const texts =
    (
      (await saved.json()) as {
        saved_state: { texts?: { texts: Record<string, Record<string, string>> } };
      }
    ).saved_state.texts?.texts ?? {};
  const asSent = (v: unknown, texts: Record<string, Record<string, string>>): unknown => {
    if (Array.isArray(v)) return v.map((x) => asSent(x, texts));
    if (v === null || typeof v !== "object") return v;
    const o = v as Record<string, unknown>;
    const keys = Object.keys(o);
    if (keys.length === 2 && typeof o.text_id === "string" && typeof o.version === "number") {
      return texts[o.text_id]?.[String(o.version)] ?? o;
    }
    return Object.fromEntries(keys.map((k) => [k, asSent(o[k], texts)]));
  };
  const stored = ((await answer.json()) as { entries: Entry[] }).entries
    .filter((e) => e.kind === "command")
    .map((e) => asSent(e.command, texts));
  // F2's plot, then the two boxes: three commands, no box twice, in the screen's order.
  expect(stored).toHaveLength(3);
  expect(localCommands).toHaveLength(3);
  expect(stored).toEqual(localCommands);
});
