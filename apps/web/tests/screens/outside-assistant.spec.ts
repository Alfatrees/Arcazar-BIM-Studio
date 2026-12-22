/**
 * B0.7 check V23, the screen's half (R22): a person connects an assistant of their own, and keeps
 * what it made. Not a try-out path: the assistant's calls come from another program, never from
 * the screen (R32 allow-list).
 */
import { expect, test, type Page } from "@playwright/test";
import { ask, openPrepared } from "../canvas.js";

const SCREENS = "test-results/screens";
const panel = (page: Page) => page.locator('[data-panel="ai"]');
const run = (page: Page) => panel(page).locator("[data-run]");
const cards = (page: Page) => panel(page).locator("[data-option-of]");
const count = async (page: Page) => (await ask<unknown[]>(page, "children", { id: "site" })).length;

test("V23: a person connects an assistant, and keeps what it made", async ({ page }) => {
  test.setTimeout(120_000);
  await openPrepared(page, "plot");
  const before = await count(page);
  await panel(page).getByRole("tab", { name: "Team" }).click();
  await panel(page).getByRole("button", { name: "Connect an assistant" }).click();
  await panel(page).getByLabel("What you call it").fill("My Claude");
  await panel(page).getByRole("button", { name: "Connect", exact: true }).click();
  const address = await panel(page).getByLabel("Address").inputValue();
  const token = await panel(page).getByLabel("Token").inputValue();
  expect(address).toMatch(/^http.*\/api\/v1\/mcp$/);
  // Shown once, so it is in sight without scrolling.
  await expect(panel(page).getByLabel("Token")).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: `${SCREENS}/arcazar-ai-connection.png` });
  // The assistant reads the site and adds one element, from outside the page.
  const call = async (name: string, args: object) => {
    const answer = await page.request.post("/api/v1/mcp", {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json, text/event-stream",
      },
      data: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } },
    });
    expect(answer.status(), await answer.text()).toBe(200);
    expect(await answer.text()).not.toContain('"isError":true');
  };
  await call("site", {});
  await call("block_add", {
    parent: "site",
    name: "East",
    footprint: { box: { centre: [15, 20], width: 10, depth: 8, rotation: 0 } },
    floors: 2,
    floor_height: 3,
    base_level: 0,
  });
  expect(await count(page)).toBe(before);
  await panel(page).getByRole("button", { name: "Done" }).click();
  await expect(panel(page)).not.toContainText(token);
  // Ended, its work waits like any other.
  await panel(page).getByRole("button", { name: "End My Claude" }).click();
  await expect(run(page)).toHaveAttribute("data-state", "waiting", { timeout: 60_000 });
  await expect(cards(page)).toHaveCount(1);
  await expect(run(page)).toContainText("Made by your own assistant.");
  // The log shows what it did.
  await panel(page).getByRole("tab", { name: "Log" }).click();
  await panel(page).getByLabel("Agent").selectOption({ label: "Your own assistants" });
  await expect(panel(page).getByRole("list", { name: "What it did" }).locator("li")).toHaveCount(2);
  await expect(panel(page)).toContainText("Adding an element");
  await panel(page).getByRole("tab", { name: "Work" }).click();
  await cards(page)
    .getByRole("button", { name: /^Keep / })
    .click();
  const confirm = panel(page).getByRole("button", { name: "Keep it all the same" });
  // No bye-law is chosen in this project, so the rules could not be checked: it asks once more.
  await confirm.click();
  await expect.poll(() => count(page).catch(() => -1), { timeout: 30_000 }).toBe(before + 1);
});
