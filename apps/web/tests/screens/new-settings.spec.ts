/**
 * B0.24 point 15: the settings of the new screen, in the order of B0.29 section 2. What works
 * today works from here; the rest is grey with its phase.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { controls } from "../../src/shell/commands.js";
import { openPrepared } from "../canvas.js";
import { linkReady } from "../session.js";
import { SCREENS, toNewScreen } from "../workspace.js";

const PARTS: [string, string][] = [
  ["Overview", ""],
  ["Providers and keys", "B0.29"],
  ["Models", "B0.29"],
  ["Spending and limits", ""],
  ["Agents", ""],
  ["Approvals", "B0.29"],
  ["Tools and permissions", "B0.29"],
  ["Tool servers (MCP)", "B0.29"],
  ["Outside assistants", ""],
  ["Skills", "B1"],
  ["Knowledge", "B0.29"],
  ["Chat", "B0.29"],
  ["Files and voice", "B1"],
  ["History and memory", "B0.29"],
  ["Privacy", "B0.29"],
  ["Images and renders", "B1"],
  ["Log", "B0.29"],
];
const SIZES = [
  { width: 1440, height: 900, touch: false },
  { width: 1280, height: 800, touch: false },
  { width: 1024, height: 768, touch: false },
  { width: 820, height: 1180, touch: true },
  { width: 390, height: 844, touch: true },
];

const list = (page: Page) => page.getByRole("navigation", { name: "Settings sections" });
const body = (page: Page) => page.locator(".settings-body");
const part = (page: Page, name: string) => list(page).getByRole("button", { name, exact: true });

/** The settings, as the chat's own button opens them from a project. */
async function openSettings(page: Page) {
  await openPrepared(page, "plot");
  await toNewScreen(page);
  await linkReady(page);
  await page.getByRole("button", { name: "AI settings" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
}
/** On a narrow page the list stands behind one button. */
async function show(page: Page, name: string, narrow: boolean) {
  if (narrow) await page.getByRole("button", { name: /^Settings page: / }).click();
  await part(page, name).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

test("the parts of Arcazar AI stand in their order; what is planned is grey with its phase", async ({
  page,
}) => {
  await openSettings(page);
  const rows = list(page).getByRole("group", { name: "Arcazar AI" }).getByRole("button");
  await expect(rows).toHaveCount(PARTS.length);
  for (const [i, [name, phase]] of PARTS.entries()) {
    const row = rows.nth(i);
    await expect(row).toContainText(name);
    if (phase === "") {
      await expect(row).not.toHaveAttribute("aria-disabled");
      continue;
    }
    await expect(row).toHaveAttribute("data-phase", phase);
    await expect(row).toHaveAttribute("aria-disabled", "true");
    await row.click({ force: true });
    await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  }
  // Nothing of the register is lost: each of its settings has its place on the new page.
  await show(page, "Spending and limits", false);
  for (const c of controls.filter((x) => x.tab === "Settings"))
    await expect(page.locator(`[data-control="${c.id}"]`), c.id).not.toHaveCount(0);
});

test("Agents opens their workspaces, and the way back leads to the drawing", async ({ page }) => {
  await openSettings(page);
  await part(page, "Agents").click();
  await expect(page).toHaveURL(/\/projects\/[^/]+\/agents$/);
  const agents = page.getByRole("navigation", { name: "Agents" });
  await expect(agents.getByRole("button", { name: "Rule adviser", exact: true })).toBeVisible();
  await expect(page.locator(".settings-body").getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Back to the drawing" }).click();
  await page.locator(".new-frame[data-shell-ready]").waitFor();
});

test("Overview says what thinks, who pays, what is connected and what needs attention", async ({
  page,
}) => {
  await openSettings(page);
  await expect(body(page).getByRole("region", { name: "What thinks now" })).toContainText(
    "The test model is set up.",
  );
  await expect(body(page).getByRole("region", { name: "Who pays" })).toContainText("costs nothing");
  await expect(body(page).getByRole("region", { name: "Connected" })).toContainText(
    "No assistant is connected to this project.",
  );
  await expect(body(page).getByRole("region", { name: "Needs attention" })).toContainText(
    "Nothing needs attention.",
  );
  await expect(body(page).locator('[data-phase="B0.29"]')).toContainText("Spent this month");
  // Straight to the assistants, and back to the drawing.
  await body(page).getByRole("button", { name: "Outside assistants" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Outside assistants" })).toBeVisible();
  await page.getByRole("link", { name: "Back to the workspace" }).click();
  await page.locator(".new-frame[data-shell-ready]").waitFor();
});

test("with nothing connected, the ways to connect stand first", async ({ page }) => {
  await openSettings(page);
  // The answer of a server without a model, by a stand-in.
  await page.route("**/api/v1/ai-model", async (route) => {
    const answer = await route.fetch();
    const model = (await answer.json()) as object;
    await route.fulfill({
      response: answer,
      json: { ...model, kind: "none", ready: false, reason: "server.gateway.key_missing" },
    });
  });
  await page.reload();
  await show(page, "Overview", false);
  await expect(body(page).locator("[data-connect]")).toBeVisible();
  const ways = await body(page).locator("[data-connect]").boundingBox();
  const now = await body(page).getByRole("region", { name: "What thinks now" }).boundingBox();
  expect(ways?.y ?? 0).toBeLessThan(now?.y ?? 0);
  await page.screenshot({ path: `${SCREENS}/new-settings-none.png` });
});

test("the server out of reach is said, and asked again", async ({ page }) => {
  await openSettings(page);
  const attention = body(page).getByRole("region", { name: "Needs attention" });
  // The first look has its answer before the server goes.
  await expect(attention).toContainText("Nothing needs attention.");
  await page.route("**/api/v1/ai-model", (route) => route.abort());
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
  });
  await expect(attention).toContainText("Arcazar AI cannot be reached.");
  await page.unroute("**/api/v1/ai-model");
  await attention.getByRole("button", { name: "Try again" }).click();
  await expect(attention).toContainText("Nothing needs attention.");
});

test("the limits of a run, and an assistant connected and ended, work from here", async ({
  page,
}) => {
  await openSettings(page);
  await show(page, "Spending and limits", false);
  await expect(body(page)).toContainText("One run: 150,000 tokens and ₹150");
  await expect(body(page).locator("[data-phase]")).toHaveCount(4);

  await show(page, "Outside assistants", false);
  await body(page).getByRole("button", { name: "Connect an assistant" }).click();
  await body(page).getByRole("textbox", { name: "What you call it" }).fill("My Claude");
  await body(page).getByRole("button", { name: "Connect", exact: true }).click();
  await expect(body(page).getByRole("textbox", { name: "Token" })).not.toHaveValue("");
  await body(page).getByRole("button", { name: "Done" }).click();
  const open = body(page).locator("[data-connection-open]");
  await expect(open).toContainText("My Claude");
  await show(page, "Overview", false);
  await expect(body(page).getByRole("region", { name: "Connected" })).toContainText("My Claude");
  await show(page, "Outside assistants", false);
  await body(page).getByRole("button", { name: "End My Claude" }).click();
  await expect(open).toHaveCount(0);
  await expect(body(page).getByRole("status")).toContainText("What it made waits in the chat");
});

test("the settings of the application work as before, and the theme stays", async ({ page }) => {
  await openSettings(page);
  await part(page, "Appearance").click();
  await body(page).getByRole("radio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await part(page, "Units and number formats").click();
  await expect(body(page)).toContainText("Each project has its own units.");
  await part(page, "Account").click();
  await expect(body(page).getByRole("button", { name: "Sign out" })).toBeVisible();
  await part(page, "Notifications").click();
  await expect(body(page).getByRole("heading", { level: 1 })).toBeVisible();
});

test("without a project, the settings say to open one to connect an assistant", async ({
  page,
}) => {
  await openSettings(page);
  // A new tab has no project behind it.
  const other = await page.context().newPage();
  await other.goto("/settings");
  await show(other, "Outside assistants", false);
  await expect(body(other)).toContainText("Open a project first");
  await expect(body(other).getByRole("button", { name: "Connect an assistant" })).toHaveCount(0);
});

for (const { width, height, touch } of SIZES) {
  test.describe(`at ${String(width)} by ${String(height)}`, () => {
    test.use({ hasTouch: touch, isMobile: touch, viewport: { width, height } });
    test("nothing is cut off, light and dark", async ({ page }) => {
      test.setTimeout(120_000);
      await openSettings(page);
      await page.setViewportSize({ width, height });
      const narrow = width < 1024;
      const whole = async (what: string) => {
        const wide = await page.evaluate(() =>
          [document.scrollingElement, ...document.querySelectorAll(".settings, .settings *")]
            .filter((e) => e !== null && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0)
            .filter((e) => e !== null && getComputedStyle(e).overflowX !== "visible")
            .map((e) => e?.className),
        );
        expect(wide, what).toEqual([]);
        const boxes = await page
          .locator(".settings :is(button, a, input, h1, h2, p)")
          .evaluateAll((all) =>
            all
              .map((e) => ({ r: e.getBoundingClientRect(), text: e.textContent, tag: e.tagName }))
              .filter(({ r }) => r.width > 0),
          );
        for (const { r, text, tag } of boxes) {
          expect(r.left, `${what}: ${text}`).toBeGreaterThanOrEqual(0);
          expect(r.right, `${what}: ${text}`).toBeLessThanOrEqual(width);
          if (touch && tag === "BUTTON")
            expect(r.height, `${what}: ${text}`).toBeGreaterThanOrEqual(43.9);
        }
      };
      for (const theme of ["Light", "Dark"] as const) {
        await show(page, "Appearance", narrow);
        await body(page).getByRole("radio", { name: theme }).click();
        for (const name of [
          "Appearance",
          "Overview",
          "Spending and limits",
          "Outside assistants",
        ]) {
          await show(page, name, narrow);
          await expect(body(page)).not.toContainText("Looking");
          await whole(`${name}, ${theme}`);
          await page.mouse.move(0, 0);
          await page.screenshot({
            path: `${SCREENS}/new-settings-${name.split(" ")[0] ?? ""}-${String(width)}-${theme}.png`,
          });
          const seen = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
          expect(
            seen.violations.map((v) => [v.id, v.nodes.map((n) => n.target.join(" "))]),
          ).toEqual([]);
        }
        if (narrow) {
          await page.getByRole("button", { name: /^Settings page: / }).click();
          await whole(`the list, ${theme}`);
          await page.screenshot({
            path: `${SCREENS}/new-settings-list-${String(width)}-${theme}.png`,
          });
          await page.keyboard.press("Escape");
          await expect(part(page, "Overview")).toHaveCount(0);
        }
      }
    });
  });
}
