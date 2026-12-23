/**
 * B0.5 check V25 (R26, D-045): the command line lists every action in order, with its author,
 * including the undo entries and an action made through the server by another author (a
 * stand-in agent run, through the test harness). Clicking an entry selects its object.
 *
 * Table 8.4's steps are made as the commands their gestures make, through the page's link: the
 * sketch tools that make them with the mouse arrive with module E. Selection is read from the
 * shell's store, because the plan view that draws it also arrives with module E.
 */
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import type { RawCommand } from "../../src/state/generated/core-api.js";
import { createProject, inStep, linkReady, signIn, signInPage } from "../session.js";

const tableFile = new URL("../../../../tests/web/table-8-4-commands.json", import.meta.url);

test("V25: the command line lists every action with its author, and selects on click", async ({
  page,
  request,
}) => {
  const table = JSON.parse(await readFile(tableFile, "utf8")) as {
    box: string;
    free: string;
    commands: RawCommand[];
  };
  const who = await signIn(request);
  const project = await createProject(request, who, "Command line");
  await signInPage(page, who);
  await page.goto(`/projects/${project}`);
  await linkReady(page);
  await inStep(page);
  await page.keyboard.press("F2");
  const panel = page.locator('[data-panel="commandLine"]');
  await expect(panel).toBeVisible();

  for (const command of table.commands) {
    await page.evaluate(async (c) => {
      await window.arcazar?.apply(c);
    }, command);
  }
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(panel.locator(".action-entry")).toHaveCount(10);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(panel.locator(".action-entry")).toHaveCount(11);
  await inStep(page);

  // Another author: a stand-in agent run adds a box through the server.
  const agentBox = {
    name: "sketch.add",
    version: 1,
    args: {
      id: "0193b5000000700080000000000000ff",
      parent: "site",
      label: "Agent box",
      shape: { box: { centre: [25.0, 35.0], width: 4.0, depth: 4.0, rotation: 0.0 } },
    },
  };
  const agent = await request.post("/dev/agent-command", {
    headers: who.headers,
    data: { project, command: agentBox },
  });
  expect(agent.status(), await agent.text()).toBe(200);
  const run = ((await agent.json()) as { agent_run: string }).agent_run;

  const entries = panel.locator(".action-entry");
  await expect(entries).toHaveCount(12, { timeout: 15_000 });
  const authors = await panel.locator(".action-author").allInnerTexts();
  // B0.18 R29 (D-130): the agent run by its number, not by its identity (before,
  // `Agent run ${run.slice(0, 8)}`); the run is the history's first.
  expect(run).toMatch(/^[0-9a-f]{32}$/);
  expect(authors).toEqual([...Array<string>(11).fill("You"), "Agent run 1"]);
  const words = await panel.locator(".action-words").allInnerTexts();
  expect(words).toEqual([
    "Set the plot",
    'Add box "Box"',
    "Resize",
    "Rotate",
    "Set floors to 4",
    'Add bubble "Bubble"',
    'Add free shape "Free shape"',
    "Reshape",
    "Promote to element",
    "Undo: Promote to element",
    "Undo: Reshape",
    'Add box "Agent box"',
  ]);
  const results = await panel.locator(".action-result").allInnerTexts();
  expect(results.slice(7, 9)).toEqual(["Undone", "Undone"]);
  // The exact form is behind a closed "Exact form" (D-130): opened first, then read.
  await panel.locator(".action-summary").nth(1).click();
  expect(await panel.locator(".action-exact").nth(1).innerText()).toContain('"sketch.add"');
  const times = await panel.locator(".action-time").allInnerTexts();
  for (const time of times) expect(time).toMatch(/^\d\d:\d\d:\d\d$/);

  // Filtered by author.
  await panel.getByRole("radio", { name: "Agents" }).click();
  await expect(entries).toHaveCount(1);
  await panel.getByRole("radio", { name: "Everyone" }).click();
  await expect(entries).toHaveCount(12);

  // Clicking an entry selects the object it touched.
  await entries.nth(1).click();
  expect(await page.evaluate(() => window.arcazar?.selection())).toBe(table.box);
  await entries.nth(10).click();
  expect(await page.evaluate(() => window.arcazar?.selection())).toBe(table.free);
  await expect(page.locator("[data-status-message]")).toContainText("Selected");
});
