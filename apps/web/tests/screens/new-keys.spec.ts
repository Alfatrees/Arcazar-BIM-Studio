/**
 * B0.29 step 5 (R19 to R21; V8): a key from the chat and from the settings, each step left halfway;
 * every reason why no AI answers made, said and put right through the screen, without loading the
 * page again; and the invitation answered once for all browsers. The keys are invented: the test
 * server sends them to a stand-in for Anthropic on this computer (`tests/provider_kit.py`).
 */
import { expect, test, type Browser, type Page } from "@playwright/test";
import { openPrepared } from "../canvas.js";
import { attachSheet } from "../rule-sheet.js";
import { linkReady, signInByScreen } from "../session.js";
import { SCREENS, toNewScreen } from "../workspace.js";

test.use({ actionTimeout: 20_000 });

const GOOD = "sk-ant-invented-for-the-browser-4K7d";
const OTHER = "sk-ant-invented-for-the-browser-8M2x";
const REFUSED = "sk-ant-invented-refused-1R5e";
/** These pass the free test and fail at work. */
const BUSY = "sk-ant-invented-busy-6B3y";
const WITHDRAWN = "sk-ant-invented-withdrawn-5W9n";
const POOR = "sk-ant-invented-poor-3C8v";
/** The first test of these gets no answer; the next is accepted, or refused. */
const LATER = "sk-ant-invented-later-7H2q";
const LATER_REFUSED = "sk-ant-invented-later-refused-9J4s";
const INVITATION =
  "Connect an AI to let the agents work with you. Everything else works without one.";

const chat = (page: Page) => page.locator(".chat");
const edge = (page: Page) => chat(page).locator(".chat-edge");
const body = (page: Page) => page.locator(".settings-body");
const press = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first().click();
const state = (page: Page, kind: string) =>
  expect(chat(page)).toHaveAttribute("data-ai-state", kind, { timeout: 30_000 });

async function show(page: Page, title: string) {
  await page
    .getByRole("navigation", { name: "Settings sections" })
    .getByRole("button", { name: title, exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(body(page)).not.toContainText("Looking.");
}
async function toSettings(page: Page, title: string) {
  await press(page, "AI settings");
  await show(page, title);
}
async function toDrawing(page: Page) {
  await page.getByRole("link", { name: "Back to the workspace" }).click();
  await page.locator(".new-frame[data-shell-ready]").waitFor();
}
async function open(page: Page) {
  const who = await openPrepared(page, "plot");
  await attachSheet(page);
  await toNewScreen(page);
  await linkReady(page);
  return who;
}
async function give(page: Page, key: string) {
  await page.getByLabel("Your key of Anthropic").fill(key);
  await press(page, "Test and keep the key");
}
/** The caps typed and confirmed, in the steps of a key or under Spending and limits. */
async function caps(page: Page, [run, day, month]: [number, number, number], confirm: string) {
  await page.getByLabel("One run, ₹").fill(String(run));
  await page.getByLabel("One day in each project, ₹").fill(String(day));
  await page.getByLabel("One month, all projects together, ₹").fill(String(month));
  await press(page, confirm);
}
const FIRST = "Confirm, and let the key pay";
const AGAIN = "Confirm these caps";
/** From the drawing: a key that pays within these caps, and back to the drawing. */
async function paying(page: Page, key: string, limits: [number, number, number]) {
  await toSettings(page, "Providers and keys");
  await give(page, key);
  await caps(page, limits, FIRST);
  await expect(body(page)).toContainText("It pays for the agents, within your caps.");
  await toDrawing(page);
  await state(page, "ready");
}
async function ask(page: Page) {
  const field = chat(page).locator("textarea").first();
  await field.fill("One house for the invented Rosewood family");
  await field.press("Enter");
}
/** Nothing is connected: a key was given and taken away again. */
async function nothing(page: Page) {
  await toSettings(page, "Providers and keys");
  await give(page, GOOD);
  await expect(body(page)).toContainText("Kept, ending in 4K7d.");
  await press(page, "Remove");
  await press(page, "Remove the key");
  await expect(body(page)).toContainText("The key is removed.");
  await toDrawing(page);
  await state(page, "none");
}
/** The page is never loaded again: a mark set on it stays. */
async function marked(page: Page) {
  await page.evaluate(() => {
    document.body.setAttribute("data-same-visit", "yes");
  });
  return () => expect(page.locator("body")).toHaveAttribute("data-same-visit", "yes");
}

test("a key in three steps from the chat, each left halfway, and it answers without a new load", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await open(page);
  await nothing(page);
  const same = await marked(page);
  await press(page, "Connect");
  await press(page, "Add a key");
  const steps = chat(page).locator(".key-steps > li");
  await expect(steps).toHaveCount(3);
  // The steps have the place to themselves; one press leads back to the other ways.
  await expect(chat(page).getByText("Claude Code on this computer")).toHaveCount(0);
  await press(page, "Other ways to connect");
  await expect(chat(page).getByText("Claude Code on this computer")).toBeVisible();
  await press(page, "Add a key");
  await expect(steps.nth(0)).toHaveAttribute("aria-current", "step");
  await page.screenshot({ path: `${SCREENS}/new-keys-first-step.png` });

  // Left with a key half typed: nothing is kept.
  await page.getByLabel("Your key of Anthropic").fill("sk-ant-half");
  await press(page, "Fold the chat");
  await state(page, "none");
  await press(page, "Open the chat");
  await press(page, "Add a key");
  await expect(page.getByLabel("Your key of Anthropic")).toHaveValue("");

  // A key that is refused is said, and the step stays.
  await give(page, REFUSED);
  // Right by the field, not below the other steps.
  await expect(steps.nth(0).getByRole("alert")).toBeVisible();
  await expect(steps.nth(0)).toHaveAttribute("aria-current", "step");

  // Kept and tested, and left before the caps: it is not used, and the chat says what is missing.
  await give(page, GOOD);
  await expect(steps.nth(1)).toContainText("Anthropic accepts it.");
  await expect(steps.nth(2)).toHaveAttribute("aria-current", "step");
  await expect(steps.nth(2)).toContainText("It costs money.");
  await expect(chat(page)).not.toContainText(GOOD);
  await page.screenshot({ path: `${SCREENS}/new-keys-caps-step.png` });
  await press(page, "Fold the chat");
  await state(page, "attention");
  await expect(edge(page)).toContainText("confirm first how much may be spent");

  // Taken up again where it was left.
  await press(page, "Open the chat");
  await press(page, "Add a key");
  await expect(steps.nth(2)).toHaveAttribute("aria-current", "step");
  await caps(page, [400, 300, 3000], FIRST);
  await expect(chat(page).getByRole("alert")).toContainText("A run’s cap is at most a day’s");
  await caps(page, [150, 500, 3000], FIRST);
  await expect(chat(page).locator("[data-key-ready]")).toContainText("ending in 4K7d");
  await state(page, "ready");
  await same();
});

test("a key kept while Anthropic does not answer waits at its test, and a bad one goes back", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  await nothing(page);
  await press(page, "Connect");
  await press(page, "Add a key");
  const steps = chat(page).locator(".key-steps > li");
  await give(page, LATER_REFUSED);
  await expect(steps.nth(1)).toHaveAttribute("aria-current", "step");
  // Left at this step, and taken up again.
  await press(page, "Fold the chat");
  await press(page, "Open the chat");
  await press(page, "Add a key");
  await expect(steps.nth(1)).toHaveAttribute("aria-current", "step");
  await press(page, "Test it now");
  await expect(chat(page).getByRole("alert")).toContainText("Anthropic does not accept this key.");
  await expect(chat(page)).not.toContainText("Anthropic accepts the key.");
  await expect(steps.nth(0)).toHaveAttribute("aria-current", "step");
  await give(page, LATER);
  await expect(steps.nth(1)).toHaveAttribute("aria-current", "step");
  await press(page, "Test it now");
  await expect(steps.nth(2)).toHaveAttribute("aria-current", "step");
  // The keyboard goes on with the step, not to the top of the page.
  await expect(steps.nth(2).getByRole("heading").first()).toBeFocused();
});

test("no credit left at Anthropic is said with its button", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await paying(page, POOR, [150, 500, 3000]);
  await ask(page);
  await expect(edge(page)).toContainText("Your account at Anthropic has no credit left.", {
    timeout: 60_000,
  });
  await edge(page).getByRole("button", { name: "Try again" }).click();
  await state(page, "ready");
});

test("caps not confirmed: the button leads to them, and the chat answers again", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  const same = await marked(page);
  await toSettings(page, "Providers and keys");
  await give(page, GOOD);
  await toDrawing(page);
  await state(page, "attention");
  await press(page, "Confirm the caps");
  await expect(page).toHaveURL(/\/settings\/limits#caps$/);
  await expect(page.getByRole("heading", { name: "Caps in rupees" })).toBeFocused();
  await caps(page, [150, 500, 3000], "Confirm the caps");
  await expect(body(page)).toContainText("The caps are confirmed and hold at once.");
  await toDrawing(page);
  await state(page, "ready");
  await same();
});

test("a key no longer accepted is said, and another one puts it right", async ({ page }) => {
  test.setTimeout(180_000);
  await open(page);
  const same = await marked(page);
  await paying(page, WITHDRAWN, [150, 500, 3000]);
  await ask(page);
  await expect(edge(page)).toContainText("Anthropic does not accept your key any more.", {
    timeout: 60_000,
  });
  await page.screenshot({ path: `${SCREENS}/new-keys-refused.png` });
  await press(page, "Look at the key");
  await expect(page.getByRole("heading", { name: "Anthropic", exact: true })).toBeFocused();
  await expect(body(page).locator("[data-key]")).toHaveAttribute("data-key", "refused");
  await give(page, OTHER);
  await expect(body(page).locator("[data-key]")).toContainText("ending in 8M2x");
  await toDrawing(page);
  await state(page, "ready");
  await same();
});

test("a provider that does not answer is said with its time, and Try again asks it", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await open(page);
  const same = await marked(page);
  await paying(page, BUSY, [150, 500, 3000]);
  await ask(page);
  await expect(edge(page)).toContainText("Anthropic did not answer.", { timeout: 60_000 });
  await edge(page).getByRole("button", { name: "Try again" }).click();
  await state(page, "ready");
  await same();
});

test("the cap of a run, of a day and of a month: each is said, and raising it helps at once", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await open(page);
  const same = await marked(page);
  // One rupee is less than one answer may cost.
  await paying(page, GOOD, [1, 500, 3000]);
  await ask(page);
  await expect(chat(page)).toContainText("This run reached its cap of ₹1.", { timeout: 60_000 });
  await press(page, "Change the caps");
  await caps(page, [1, 1, 3000], AGAIN);
  await expect(body(page)).toContainText("The caps are confirmed and hold at once.");
  await toDrawing(page);
  await state(page, "ready");
  await ask(page);
  await expect(edge(page)).toContainText("This project reached your cap for a day.", {
    timeout: 60_000,
  });
  await edge(page).getByRole("button", { name: "Change the caps" }).click();
  await caps(page, [1, 1, 1], AGAIN);
  await expect(body(page)).toContainText("The caps are confirmed and hold at once.");
  await toDrawing(page);
  await state(page, "ready");
  await ask(page);
  await expect(edge(page)).toContainText("Your projects together reached your cap for a month.", {
    timeout: 60_000,
  });
  await page.screenshot({ path: `${SCREENS}/new-keys-month.png` });
  await edge(page).getByRole("button", { name: "Change the caps" }).click();
  await caps(page, [150, 500, 3000], AGAIN);
  await expect(body(page)).toContainText("The caps are confirmed and hold at once.");
  await toDrawing(page);
  await state(page, "ready");
  await same();
});

test("caps that were changed are marked, and put back only when confirmed", async ({ page }) => {
  await open(page);
  await paying(page, GOOD, [200, 700, 4000]);
  await toSettings(page, "Spending and limits");
  const setting = body(page).locator('[data-setting="caps"]');
  const run = page.getByLabel("One run, ₹");
  await expect(setting).toContainText("Changed");
  await page.getByRole("button", { name: "Put back: Caps in rupees" }).click();
  await expect(run).toHaveValue("150");
  await expect(setting).toContainText("They hold when you confirm them.");
  // Money: nothing is kept without a person's word.
  await page.reload();
  await expect(run).toHaveValue("200");
  // F53: the button asks for a confirmation only while there is one to give.
  const confirm = page.getByRole("button", { name: AGAIN, exact: true });
  await expect(confirm).toHaveClass(/tone-chip/);
  await press(page, "Put this whole part back");
  await expect(run).toHaveValue("150");
  await expect(confirm).toHaveClass(/tone-accent/);
  await press(page, AGAIN);
  await expect(confirm).toHaveClass(/tone-chip/);
  await expect(setting).toContainText("The caps are confirmed and hold at once.");
  await expect(setting).not.toContainText("Changed");
  await page.reload();
  await expect(run).toHaveValue("150");
});

test("switched off for this project: the button leads to the switch, and back on it answers", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  const same = await marked(page);
  await toSettings(page, "Privacy");
  const may = body(page).getByRole("checkbox", { name: "Arcazar AI may work in this project" });
  await may.uncheck();
  await expect(may).not.toBeChecked();
  await toDrawing(page);
  await state(page, "off");
  await expect(edge(page)).toContainText("switched off for this project");
  await edge(page).getByRole("button", { name: "Privacy" }).click();
  await may.check();
  await expect(may).toBeChecked();
  await toDrawing(page);
  await state(page, "ready");
  await same();
});

test("the key in the settings: its last signs, tested, replaced and removed", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await paying(page, GOOD, [150, 500, 3000]);
  await toSettings(page, "Providers and keys");
  const facts = body(page).locator("[data-key]");
  await expect(facts).toContainText("ending in 4K7d");
  await expect(facts).toContainText("Accepted");
  await press(page, "Test");
  await expect(body(page)).toContainText("The test cost nothing.");
  await press(page, "Replace");
  // One that is refused is said there, and the key before it stays.
  await give(page, REFUSED);
  await expect(body(page).getByRole("alert")).toContainText("does not accept");
  await expect(facts).toContainText("ending in 4K7d");
  await give(page, OTHER);
  await expect(facts).toContainText("ending in 8M2x");
  await expect(body(page)).not.toContainText("4K7d");
  await page.screenshot({ path: `${SCREENS}/new-keys-settings.png` });
  await press(page, "Remove");
  await press(page, "Keep it");
  await expect(facts).toBeVisible();
  await press(page, "Remove");
  await press(page, "Remove the key");
  await expect(facts).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Anthropic", exact: true })).toBeFocused();
  // No key in what this browser keeps, nor anywhere on the page.
  const kept = await page.evaluate(() =>
    JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]),
  );
  for (const key of [GOOD, OTHER]) expect(kept).not.toContain(key);
});

async function secondBrowser(browser: Browser, person: string, project: string) {
  const other = await (await browser.newContext()).newPage();
  await signInByScreen(other, person);
  await other.goto(project);
  await toNewScreen(other);
  return other;
}

test("the invitation, answered once, stays away in a second browser", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const who = await open(page);
  await nothing(page);
  await expect(edge(page)).toContainText(INVITATION);
  const project = page.url();
  const second = await secondBrowser(browser, who.person, project);
  await state(second, "none");
  await expect(edge(second)).toContainText(INVITATION);
  await press(page, "Not now");
  await expect(edge(page)).not.toContainText(INVITATION);
  // The other browser hears of it with its next look, and a new one from the first.
  await expect(edge(second)).not.toContainText(INVITATION, { timeout: 40_000 });
  const third = await secondBrowser(browser, who.person, project);
  await state(third, "none");
  await expect(edge(third)).not.toContainText(INVITATION);
  // Shown again: it stays so, though the other browsers knew the answer.
  await toSettings(third, "Chat");
  await press(third, "Show it again");
  await expect(body(third)).toContainText("It is shown while no AI is connected.");
  await expect(edge(second)).toContainText(INVITATION, { timeout: 40_000 });
  await third.reload();
  await expect(body(third)).toContainText("It is shown while no AI is connected.");
  await second.context().close();
  await third.context().close();
});
