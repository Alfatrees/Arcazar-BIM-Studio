/**
 * B0.29 step 4 (R14 to R16; V7): privacy, the talks and the log of a project in the settings. The
 * agents work with the test model on this computer; every case is made through the screen.
 */
import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openPrepared } from "../canvas.js";
import { attachSheet } from "../rule-sheet.js";
import { linkReady } from "../session.js";
import { SCREENS, toNewScreen } from "../workspace.js";

const SIZES = [
  { width: 1440, height: 900, touch: false },
  { width: 1024, height: 768, touch: false },
  { width: 820, height: 1180, touch: true },
  { width: 390, height: 844, touch: true },
];
const WISH = "One house for the invented Rosewood family";
type Title = "History and memory" | "Privacy" | "Log";

const chat = (page: Page) => page.locator(".chat");
const body = (page: Page) => page.locator(".settings-body");
const button = (page: Page, name: string) => body(page).getByRole("button", { name, exact: true });
const said = (page: Page) => body(page).locator(".may-note");
const mayWork = (page: Page) =>
  body(page).getByRole("checkbox", { name: "Arcazar AI may work in this project" });

async function show(page: Page, title: string, narrow = false) {
  if (narrow) await page.getByRole("button", { name: /^Settings page: / }).click();
  await page
    .getByRole("navigation", { name: "Settings sections" })
    .getByRole("button", { name: title, exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(body(page)).not.toContainText("Looking.");
}
async function open(page: Page, title: Title) {
  await openPrepared(page, "plot");
  await attachSheet(page);
  await toNewScreen(page);
  await linkReady(page);
  await toSettings(page, title);
}
async function toSettings(page: Page, title: Title) {
  await page.getByRole("button", { name: "AI settings" }).first().click();
  await show(page, title);
}
async function toDrawing(page: Page) {
  await page.getByRole("link", { name: "Back to the workspace" }).click();
  await page.locator(".new-frame[data-shell-ready]").waitFor();
}
/** The person asks the agents, and the work is over: its proposal is discarded. */
async function talk(page: Page) {
  await expect(chat(page)).toHaveAttribute("data-ai-state", "ready", { timeout: 30_000 });
  await chat(page).locator("textarea").first().fill(WISH);
  await chat(page).locator("textarea").first().press("Enter");
  const discard = chat(page).getByRole("button", { name: "Discard all" }).first();
  await discard.click({ timeout: 120_000 });
  await expect(chat(page).locator('[data-state="discarded"]').first()).toBeAttached();
}
async function talked(page: Page, title: Title) {
  await openPrepared(page, "plot");
  await attachSheet(page);
  await toNewScreen(page);
  await linkReady(page);
  await talk(page);
  await toSettings(page, title);
}
/** What a press saves as a file, and its name. */
async function saved(page: Page, press: () => Promise<void>) {
  const [file] = await Promise.all([page.waitForEvent("download"), press()]);
  return { name: file.suggestedFilename(), text: await readFile(await file.path(), "utf-8") };
}

test("Privacy shows what the last run sent, whole, and to whom", async ({ page }) => {
  test.setTimeout(180_000);
  await talked(page, "Privacy");
  const run = body(page).getByRole("region", { name: "What the last run sent" });
  await expect(run).toContainText(WISH);
  const first = run.getByRole("button", { name: /The test model, on this computer/ }).first();
  await first.click();
  const whole = run.getByRole("region", { name: /^Sent by / }).first();
  await expect(whole).toContainText('"system"');
  await expect(whole).toContainText(WISH);
  const file = await saved(page, () =>
    run
      .getByRole("button", { name: /^Save what / })
      .first()
      .click(),
  );
  expect(file.name).toBe("sent.json");
  expect(Object.keys(JSON.parse(file.text) as object)).toContain("messages");
  await page.screenshot({ path: `${SCREENS}/new-privacy-sent.png` });
});

test("AI off for the project stops the agents, and on lets them work again", async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, "Privacy");
  await expect(mayWork(page)).toBeChecked();
  // The server out of reach: the tick goes back, and the page says why.
  await page.route("**/ai-privacy", (route) => route.abort());
  await mayWork(page).click();
  await expect(body(page).getByRole("alert")).toContainText("cannot be reached");
  await expect(mayWork(page)).toBeChecked();
  await page.unroute("**/ai-privacy");
  await mayWork(page).uncheck();
  await expect(said(page)).toContainText("Nothing more is sent.");
  // It stays off after a reload, and a request is refused with the way to put it right.
  await page.reload();
  await show(page, "Privacy");
  await expect(mayWork(page)).not.toBeChecked();
  await toDrawing(page);
  await chat(page).locator("textarea").first().fill(WISH);
  await chat(page).locator("textarea").first().press("Enter");
  await expect(chat(page).getByRole("alert")).toContainText("switched off for this project");
  await expect(chat(page).locator("textarea").first()).toHaveValue(WISH);

  await toSettings(page, "Privacy");
  await mayWork(page).check();
  await expect(said(page)).toContainText("may work in this project again");
  await toDrawing(page);
  await talk(page);
});

test("a talk is saved, and deleted after a question; the log stays", async ({ page }) => {
  test.setTimeout(180_000);
  await talked(page, "History and memory");
  const talks = body(page).getByRole("region", { name: "Talks of this project" });
  await expect(talks.getByRole("listitem")).toHaveCount(1);
  const file = await saved(page, () => button(page, `Save “${WISH}”`).click());
  expect(file.name).toBe("talk.md");
  expect(file.text).toContain(WISH);
  await expect(said(page)).toContainText("saved as a file");

  const remove = button(page, `Delete “${WISH}”`);
  await remove.click();
  const question = body(page).getByRole("alertdialog", { name: "Delete this talk" });
  await expect(question).toContainText("The design, its history");
  // The keyboard is led to the question, and back.
  await expect(question.getByRole("button", { name: "Keep", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(remove).toBeFocused();
  await remove.click();
  await question.getByRole("button", { name: "Delete the talk" }).click();
  await expect(talks).toContainText("No talk is kept.");
  await expect(said(page)).toContainText("The talk is deleted.");
  await expect(talks.getByRole("heading")).toBeFocused();

  await show(page, "Privacy");
  await expect(body(page)).toContainText("Nothing is kept: no agent has worked here since");
  await show(page, "Log");
  await expect(body(page).locator('[data-kind="run"]')).toHaveCount(1);
  await toDrawing(page);
  await expect(chat(page)).not.toContainText("Rosewood");
});

test("the time that talks are kept is chosen, and stays", async ({ page }) => {
  await open(page, "History and memory");
  const time = body(page).getByLabel("Kept for");
  await expect(time).toHaveValue("180");
  await time.selectOption("30 days");
  await expect(said(page)).toContainText("kept for 30 days");
  await page.reload();
  await show(page, "History and memory");
  await expect(time).toHaveValue("30");
});

test("the keyboard stays on the time while it is saved", async ({ page }) => {
  await open(page, "History and memory");
  const time = body(page).getByLabel("Kept for");
  await time.focus();
  await page.keyboard.press("ArrowDown");
  await expect(said(page)).toContainText("kept for 1 year");
  await expect(time).toHaveValue("365");
  await expect(time).toBeFocused();
});

test("the log never shows the lines of another choice", async ({ page }) => {
  test.setTimeout(180_000);
  await talked(page, "Log");
  const lines = body(page).getByRole("list", { name: "The log, newest first" });
  await expect(lines).toBeVisible();
  await page.route("**/ai-log?*", (route) => route.abort());
  await body(page).getByLabel("Kind").selectOption("Questions to a model");
  await expect(body(page).getByRole("alert")).toContainText("cannot be reached");
  await expect(lines).toHaveCount(0);
  await page.unroute("**/ai-log?*");
  await button(page, "Look again").click();
  await expect(lines.locator('[data-kind="model"]').first()).toBeVisible();
  await expect(body(page).getByRole("alert")).toHaveCount(0);
});

test("the log is searched by agent, kind and time, and saved as a table", async ({ page }) => {
  test.setTimeout(180_000);
  await talked(page, "Log");
  const lines = body(page).getByRole("list", { name: "The log, newest first" });
  const kinds = () =>
    lines
      .locator("li")
      .evaluateAll((all) => [...new Set(all.map((e) => e.getAttribute("data-kind")))]);
  expect((await kinds()).sort()).toEqual(["model", "run", "task", "tool"]);
  await body(page).getByLabel("Kind").selectOption("Questions to a model");
  await expect.poll(kinds).toEqual(["model"]);
  await body(page).getByLabel("Agent").selectOption("Massing designer");
  await expect(lines.locator("li").first()).toContainText("Massing designer");
  await expect(lines).not.toContainText("Arcazar AI");
  const count = await lines.locator("li").count();
  const file = await saved(page, () => button(page, "Save as a table").click());
  expect(file.name).toBe("ai-log.csv");
  // One line of headings, and one for each line in sight.
  expect(file.text.trim().split("\n")).toHaveLength(count + 1);
  // A day long past: nothing.
  await body(page).getByRole("textbox", { name: "To", exact: true }).fill("2020-01-01");
  await expect(body(page)).toContainText("Nothing of this kind was done in this time.");
  await expect(button(page, "Save as a table")).toHaveAttribute("aria-disabled", "true");
});

test("without a project each part says to open one", async ({ page }) => {
  await open(page, "Privacy");
  const other = await page.context().newPage();
  await other.goto("/settings");
  for (const title of ["History and memory", "Privacy", "Log"]) {
    await other
      .getByRole("navigation", { name: "Settings sections" })
      .getByRole("button", { name: title, exact: true })
      .click();
    await expect(body(other)).toContainText("Open a project first");
  }
});

for (const { width, height, touch } of SIZES) {
  test.describe(`at ${String(width)} by ${String(height)}`, () => {
    test.use({ hasTouch: touch, isMobile: touch, viewport: { width, height } });
    test("nothing is cut off, light and dark", async ({ page }) => {
      test.setTimeout(240_000);
      await page.setViewportSize({ width: 1440, height: 900 });
      await talked(page, "Privacy");
      await page.setViewportSize({ width, height });
      const narrow = width < 1024;
      for (const theme of ["Light", "Dark"] as const) {
        if (narrow) await page.getByRole("button", { name: /^Settings page: / }).click();
        await page
          .getByRole("navigation", { name: "Settings sections" })
          .getByRole("button", { name: "Appearance", exact: true })
          .click();
        await body(page).getByRole("radio", { name: theme }).click();
        for (const title of ["Privacy", "History and memory", "Log"]) {
          await show(page, title, narrow);
          if (title === "Privacy") {
            await body(page)
              .getByRole("button", { name: /The test model/ })
              .first()
              .click();
            await expect(body(page).getByRole("region", { name: /^Sent by / })).toBeVisible();
          }
          if (title === "History and memory") await button(page, `Delete “${WISH}”`).click();
          const wide = await page.evaluate(() =>
            [document.scrollingElement, ...document.querySelectorAll(".settings, .settings *")]
              .filter((e) => e !== null && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0)
              .filter((e) => e !== null && getComputedStyle(e).overflowX !== "visible")
              .map((e) => e?.className),
          );
          expect(wide, title).toEqual([]);
          for (const b of await body(page).locator("button, .check, select, input").all()) {
            const box = await b.boundingBox();
            if (box === null) continue;
            expect(box.x + box.width).toBeLessThanOrEqual(width);
            const inCheck = await b.evaluate((e) => e.matches(".check input"));
            if (touch && !inCheck) expect(box.height).toBeGreaterThanOrEqual(43.9);
          }
          const file = `new-${title.split(" ")[0]?.toLowerCase() ?? ""}`;
          await page.screenshot({
            path: `${SCREENS}/${file}-${String(width)}-${theme}.png`,
            fullPage: true,
          });
          const seen = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
          expect(
            seen.violations.map((v) => [v.id, v.nodes.map((n) => n.target.join(" "))]),
            title,
          ).toEqual([]);
        }
      }
    });
  });
}
