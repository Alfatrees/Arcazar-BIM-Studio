/**
 * B0.27 R18, check V10: a change that could not be sent goes to the design it was made in, and to
 * no other. The person works on two computers. On the first the connection is cut
 * and side C of the plot is made its rear; on the second an agents' option is kept, so that the
 * project stands on another design. The first is loaded again and goes to that design, connects,
 * and goes back to the earlier one. All of it through the screen.
 */
import { expect, test, type Page } from "@playwright/test";
import { ask, openPrepared } from "../canvas.js";
import { attachSheet } from "../rule-sheet.js";
import { inStep, linkReady, signInPage } from "../session.js";
import { toNewScreen } from "../workspace.js";

const chat = (page: Page) => page.locator(".chat");
const button = (page: Page, name: string | RegExp) =>
  chat(page).getByRole("button", { name, exact: true }).first();
const save = (page: Page) => page.locator('[data-control="top-bar.top-bar.save-state"]');
/** What side C of the plot is, in the design that is open: a side at first. */
const roleOfC = async (page: Page) =>
  (
    await ask<{ sides: { letter: string; role?: string }[] }>(page, "site.sides").catch(() => null)
  )?.sides.find((s) => s.letter === "C")?.role;

test("V10: a change that was not sent goes to the design it was made in", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const who = await openPrepared(page, "plot");
  await attachSheet(page);
  await toNewScreen(page);
  await linkReady(page);
  await button(page, "Open the chat").click();
  await button(page, "Massing options").click();
  await button(page, "Make the options").click();
  await expect(chat(page).locator("[data-run]")).toHaveAttribute("data-state", "waiting", {
    timeout: 120_000,
  });

  // The second computer: the same person, with nothing of the first one's own store.
  const second = await browser.newContext();
  const there = await second.newPage();
  await signInPage(there, who);
  await there.goto(page.url());
  await linkReady(there);
  await toNewScreen(there);

  await page.locator(".rail").getByRole("button", { name: /^Site/ }).click();
  expect(await roleOfC(page)).toBe("side");
  await page.context().setOffline(true);
  await page.locator('[data-side="C"]').getByRole("radio", { name: "Rear" }).click();
  await expect(save(page)).toHaveAttribute("data-unsent", "1");
  expect(await roleOfC(page)).toBe("rear");

  // The other design becomes the project's, on the second computer.
  await button(there, "Open the chat").click();
  await button(there, /^Keep/).click();
  await expect(chat(there).locator("[data-run]")).toHaveCount(0, { timeout: 30_000 });
  await linkReady(there);
  await inStep(there);

  // The first computer goes to the other design: loaded again while the server is still out of
  // reach, and connected after that. The change is not made there: it is kept, and that is said.
  await page.context().setOffline(false);
  await page.route("**/api/v1/**", (route) => route.abort("internetdisconnected"));
  await page.reload();
  await expect(page.getByRole("status")).toContainText("1 change is kept on this computer");
  await page.unroute("**/api/v1/**");
  await expect(page.locator("body")).toContainText("1 change made on another option is kept", {
    timeout: 40_000,
  });
  await inStep(page);
  expect(await roleOfC(page)).toBe("side");
  await there.reload();
  await linkReady(there);
  await inStep(there);
  expect(await roleOfC(there)).toBe("side");

  // Back on the earlier design, on the first computer: now it is sent, and both see it.
  await button(page, "Arcazar AI").click();
  await button(page, "Earlier work").click();
  await button(page, "Go back to the earlier option").click();
  await expect.poll(() => roleOfC(page), { timeout: 40_000 }).toBe("rear");
  await inStep(page);
  await there.reload();
  await linkReady(there);
  await inStep(there);
  await expect.poll(() => roleOfC(there), { timeout: 20_000 }).toBe("rear");
  await second.close();
});
