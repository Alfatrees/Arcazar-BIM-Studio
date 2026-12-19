/**
 * B0.5 check V14 (R16): with the connection down, 10 commands are made; the page is reloaded
 * while the server still cannot be reached; when it can, the server has all 10 in order and its
 * state hash equals the browser's.
 *
 * "Offline" is first the browser's own offline mode. A page cannot load at all with no network
 * (there is no offline copy of the application yet), so for the reload the network comes back
 * but every request to the server is cut, which is what a dropped server connection looks like.
 */
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { createProject, inStep, linkReady, signIn, signInPage, storedRecords } from "../session.js";

const tableFile = new URL("../../../../tests/web/table-8-4-commands.json", import.meta.url);

interface Command {
  name: string;
  version: number;
  args: Record<string, unknown>;
}

/** The plot, then nine boxes with identities of their own: ten commands. */
async function tenCommands(): Promise<Command[]> {
  const table = JSON.parse(await readFile(tableFile, "utf8")) as { commands: Command[] };
  const [plot, box] = table.commands as [Command, Command];
  const boxes = Array.from({ length: 9 }, (_, i) => ({
    ...box,
    args: {
      ...box.args,
      id: `0193b5000000700080000000000001${String(i).padStart(2, "0")}`,
      label: `Box ${String(i + 1)}`,
    },
  }));
  return [plot, ...boxes];
}

test("V14: commands made offline survive a reload and reach the server in order", async ({
  page,
  context,
  request,
}) => {
  const who = await signIn(request);
  const project = await createProject(request, who, "Offline");
  await signInPage(page, who);
  await page.goto(`/projects/${project}`);
  await linkReady(page);
  await inStep(page);

  const commands = await tenCommands();
  await context.setOffline(true);
  for (const command of commands) {
    await page.evaluate(async (c) => {
      await window.arcazar?.apply(c);
    }, command);
  }
  const browserHash = await page.evaluate(() => window.arcazar?.stateHash());
  const save = page.locator('[data-control="top-bar.top-bar.save-state"]');
  await expect(save).toHaveAttribute("data-unsent", "10");
  await expect(save).toHaveAttribute("data-connection", "offline");
  expect(await page.evaluate(storedRecords)).toHaveLength(10);

  // Reload while the server still cannot be reached.
  await context.setOffline(false);
  await page.route("**/api/v1/**", (route) => route.abort("internetdisconnected"));
  await page.reload();
  await expect(page.getByRole("status")).toContainText("10 changes are kept on this computer");
  expect(await page.evaluate(storedRecords)).toHaveLength(10);

  // The connection returns.
  await page.unroute("**/api/v1/**");
  await linkReady(page);
  await inStep(page);

  const state = await request.get(`/api/v1/projects/${project}/state`, { headers: who.headers });
  const server = (await state.json()) as {
    entries: { kind: string; command: Command }[];
    saved_state: { texts?: { texts: Record<string, Record<string, string>> } };
    state_hash: string;
  };
  expect(server.entries.map((e) => e.kind)).toEqual(Array<string>(10).fill("command"));
  const named = (c: Command) => [c.name, c.args.id ?? null, c.args.label ?? null];
  // B0.14 (R14): a stored command holds its label by reference; the server keeps the texts
  // apart and hands them beside the saved state (T12, D-139), so the label is read back from
  // there to compare.
  const texts = server.saved_state.texts?.texts ?? {};
  const label = (e: (typeof server.entries)[number]): unknown => {
    const l = e.command.args.label as { text_id?: string; version?: number } | undefined;
    if (l?.text_id === undefined || l.version === undefined) return l ?? null;
    return texts[l.text_id]?.[String(l.version)] ?? l;
  };
  expect(server.entries.map((e) => [e.command.name, e.command.args.id ?? null, label(e)])).toEqual(
    commands.map(named),
  );
  expect(server.state_hash).toBe(browserHash);
  expect(await page.evaluate(() => window.arcazar?.stateHash())).toBe(server.state_hash);
  expect(await page.evaluate(storedRecords)).toEqual([]);
});
