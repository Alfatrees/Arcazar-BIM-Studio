/**
 * B0.29 step 5 (R1 to R3; V1): the whole settings page. Each setting is changed, left, found again
 * as it was left, and put back, alone and with its part; the everyday words of
 * a person may use lead to it; each part has an address; and nothing is cut off in any size.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openPrepared } from "../canvas.js";
import { linkReady } from "../session.js";
import { SCREENS, toNewScreen } from "../workspace.js";

test.use({ actionTimeout: 20_000 });

/** Every setting that works: the name in the search, and its part and place in the address. As in
 * `settingsList.ts`: a quick test there compares the two. */
const PLACES: [string, string][] = [
  ["Account and sign out", "account"],
  ["Messages of new issues", "notifications#messages"],
  ["Self-audit", "notifications#audit"],
  ["Theme", "appearance#theme"],
  ["New screen", "appearance#new-screen"],
  ["Density", "appearance#density"],
  ["Motion", "appearance#motion"],
  ["Units", "units"],
  ["Labels on the drawing", "labels#labels-shown"],
  ["Text size of the drawing", "labels#labels-size"],
  ["What the labels show", "labels#labels-what"],
  ["Snap to points and lines", "snapping#snap"],
  ["What thinks, and who pays", "overview"],
  ["Key of Anthropic", "keys#key"],
  ["Who pays for the agents", "keys#pays"],
  ["Model of the team", "models#model"],
  ["When the model is down", "models#spare"],
  ["How much thought", "models#thought"],
  ["Longest answer", "models#length"],
  ["Model of one agent", "models#agent-models"],
  ["Caps in rupees", "limits#caps"],
  ["Usage of the month", "limits#usage"],
  ["Stop all agents", "limits#stop"],
  ["The agents and their workspaces", "agents"],
  ["What always needs you", "approvals"],
  ["What each agent may do", "permissions"],
  ["Tool servers", "servers"],
  ["Your own assistants", "outside"],
  ["The bye-law in force", "knowledge#bye-law"],
  ["Who answers first", "chat#first"],
  ["Send with Enter", "chat#send"],
  ["Length of answers", "chat#chat-length"],
  ["Size of text in the chat", "chat#chat-text"],
  ["How clear the chat is", "chat#glass"],
  ["Tell me when a run is finished", "chat#notify"],
  ["The line that invites to connect an AI", "chat#invitation"],
  ["How long talks are kept", "talks#talks-time"],
  ["Talks of this project", "talks#talks-list"],
  ["Arcazar AI in this project", "privacy#privacy-switch"],
  ["What the last run sent", "privacy#privacy-run"],
  ["Everything the agents did", "log"],
];
/** Thirty everyday words, the setting a person means, and where it is; or the phase of a planned one. */
const EVERYDAY: [string, string, string][] = [
  ["dark mode", "Theme", "appearance#theme"],
  ["night", "Theme", "appearance#theme"],
  ["animation", "Motion", "appearance#motion"],
  ["feet", "Units", "units"],
  ["log out", "Account and sign out", "account"],
  ["bigger text", "Text size of the drawing", "labels#labels-size"],
  ["annotations", "Labels on the drawing", "labels#labels-shown"],
  ["magnet", "Snap to points and lines", "snapping#snap"],
  ["api key", "Key of Anthropic", "keys#key"],
  ["who pays", "Who pays for the agents", "keys#pays"],
  ["sonnet", "Model of the team", "models#model"],
  ["backup", "When the model is down", "models#spare"],
  ["thinking", "How much thought", "models#thought"],
  ["budget", "Caps in rupees", "limits#caps"],
  ["how much spent", "Usage of the month", "limits#usage"],
  ["stop", "Stop all agents", "limits#stop"],
  ["credit", "Payment by credits", "B1"],
  ["prompt", "The agents and their workspaces", "agents"],
  ["approve", "What always needs you", "approvals"],
  ["mcp", "Tool servers", "servers"],
  ["claude code", "Your own assistants", "outside"],
  ["fsi", "The bye-law in force", "knowledge#bye-law"],
  ["enter", "Send with Enter", "chat#send"],
  ["transparent", "How clear the chat is", "chat#glass"],
  ["notification", "Tell me when a run is finished", "chat#notify"],
  ["delete history", "How long talks are kept", "talks#talks-time"],
  ["disable ai", "Arcazar AI in this project", "privacy#privacy-switch"],
  ["data sent", "What the last run sent", "privacy#privacy-run"],
  ["microphone", "Files and voice", "B1"],
  ["activity", "Everything the agents did", "log"],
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
const field = (page: Page) => list(page).getByRole("searchbox", { name: "Find a setting" });
const card = (page: Page, id: string) => body(page).locator(`[data-setting="${id}"]`);

async function open(page: Page, title: string) {
  await openPrepared(page, "plot");
  await toNewScreen(page);
  await linkReady(page);
  await page.getByRole("button", { name: "AI settings" }).first().click();
  await show(page, title);
}
async function show(page: Page, title: string, narrow = false) {
  if (narrow) await page.getByRole("button", { name: /^Settings page: / }).click();
  await list(page).getByRole("button", { name: title, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
  await expect(body(page)).not.toContainText("Looking.");
}

/** A setting: its part, its card, how a person changes it, and how that is seen. */
interface Case {
  part: string;
  id: string;
  change: (at: Locator) => Promise<unknown>;
  changed: (at: Locator) => Promise<void>;
  first: (at: Locator) => Promise<void>;
}
const chosen = (part: string, id: string, first: string, other: string): Case => ({
  part,
  id,
  change: (at) => at.getByRole("radio", { name: other, exact: true }).click(),
  changed: (at) => expect(at.getByRole("radio", { name: other, exact: true })).toBeChecked(),
  first: (at) => expect(at.getByRole("radio", { name: first, exact: true })).toBeChecked(),
});
const ticked = (part: string, id: string, name: string, first: boolean): Case => ({
  part,
  id,
  change: (at) => at.getByRole("checkbox", { name }).click(),
  changed: (at) => expect(at.getByRole("checkbox", { name })).toBeChecked({ checked: !first }),
  first: (at) => expect(at.getByRole("checkbox", { name })).toBeChecked({ checked: first }),
});
const picked = (part: string, id: string, label: string, value: string): Case => ({
  part,
  id,
  change: (at) => at.getByRole("combobox", { name: label, exact: true }).selectOption(value),
  changed: (at) =>
    expect(at.getByRole("combobox", { name: label, exact: true })).toHaveValue(value),
  first: (at) => expect(at.getByRole("combobox", { name: label, exact: true })).toHaveValue(""),
});
const CASES: Case[] = [
  ticked("Notifications", "messages", "Say so in the status bar", true),
  ticked("Notifications", "audit", "Look for faults in my projects", true),
  chosen("Appearance", "theme", "Light", "Dark"),
  chosen("Appearance", "density", "Compact", "Comfortable"),
  ticked("Appearance", "motion", "Reduce motion", false),
  ticked("Labels", "labels-shown", "Show labels in plan and 3D", true),
  chosen("Labels", "labels-size", "Small, 2.5 mm", "Large, 5 mm"),
  ticked("Labels", "labels-what", "Setbacks", true),
  ticked("Snapping", "snap", "Snap to points and lines", true),
  picked("Models", "model", "Model", "claude-haiku-5-5"),
  picked("Models", "spare", "The spare model", "claude-sonnet-5-6"),
  picked("Models", "thought", "Thought", "low"),
  picked("Models", "length", "At most", "2000"),
  picked("Chat", "first", "A question goes to", "rule-adviser"),
  chosen("Chat", "send", "Enter", "Ctrl Enter"),
  picked("Chat", "chat-length", "At most", "8000"),
  chosen("Chat", "chat-text", "Normal", "Large"),
  ticked("Chat", "notify", "Tell me when a run is finished", false),
  chosen("Chat", "glass", "Clear", "Not at all"),
];
const PARTS = [...new Set(CASES.map((c) => c.part))];

for (const part of PARTS) {
  test(`${part}: each setting is kept, and put back alone and with the part`, async ({
    page,
    context,
  }) => {
    test.setTimeout(150_000);
    // What the browser itself asks a person.
    await context.grantPermissions(["notifications"]);
    await open(page, part);
    const cases = CASES.filter((c) => c.part === part);
    for (const c of cases) {
      const at = card(page, c.id);
      await c.first(at);
      await expect(at).not.toHaveAttribute("data-changed");
      await c.change(at);
      await expect(at).toHaveAttribute("data-changed", "true");
      await expect(at.getByText("Changed", { exact: true })).toBeVisible();
      // Left and opened again: as it was left.
      await page.reload();
      await expect(page.getByRole("heading", { level: 1, name: part, exact: true })).toBeVisible();
      await c.changed(at);
      await at.getByRole("button", { name: /^Put back: / }).click();
      await c.first(at);
      await expect(at).not.toHaveAttribute("data-changed");
      await page.reload();
      await c.first(at);
    }
    for (const c of cases) {
      await c.change(card(page, c.id));
      await expect(card(page, c.id)).toHaveAttribute("data-changed", "true");
    }
    await body(page).getByRole("button", { name: "Put this whole part back" }).click();
    for (const c of cases) await c.first(card(page, c.id));
    await expect(body(page).locator("[data-changed]")).toHaveCount(0);
    await page.reload();
    for (const c of cases) await c.first(card(page, c.id));
  });
}

test("one agent thinks with a model of its own, and goes back to the team's", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, "Models");
  const at = card(page, "agent-models");
  await at.getByRole("combobox", { name: "Agent", exact: true }).selectOption("rule-adviser");
  await at
    .getByRole("combobox", { name: "Model of Rule adviser", exact: true })
    .selectOption("claude-haiku-5-5");
  await expect(at.getByRole("status")).toContainText("Model of Rule adviser: kept.");
  await at
    .getByRole("combobox", { name: "Longest answer of Rule adviser", exact: true })
    .selectOption("2000");
  await expect(at.getByRole("status")).toContainText("Longest answer of Rule adviser: kept.");
  await page.reload();
  await at.getByRole("combobox", { name: "Agent", exact: true }).selectOption("rule-adviser");
  await expect(
    at.getByRole("combobox", { name: "Model of Rule adviser", exact: true }),
  ).toHaveValue("claude-haiku-5-5");
  await expect(
    at.getByRole("combobox", { name: "Longest answer of Rule adviser", exact: true }),
  ).toHaveValue("2000");
  await at.getByRole("button", { name: "Put Rule adviser back to the team’s" }).click();
  await expect(
    at.getByRole("combobox", { name: "Model of Rule adviser", exact: true }),
  ).toHaveValue("");
  await expect(
    at.getByRole("combobox", { name: "Longest answer of Rule adviser", exact: true }),
  ).toHaveValue("");
});

test("choices made quickly, one upon the other, are all kept", async ({ page }) => {
  await open(page, "Models");
  const pick = (label: string, value: string) =>
    body(page).getByRole("combobox", { name: label, exact: true }).selectOption(value);
  await pick("Model", "claude-haiku-5-5");
  await pick("Thought", "low");
  await pick("At most", "2000");
  await expect(body(page).locator("[data-changed]")).toHaveCount(3);
  await page.reload();
  await expect(body(page).locator("[data-changed]")).toHaveCount(3);
});

test("thirty everyday words lead to their setting, what is planned is found in grey", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await open(page, "Appearance");
  const result = (name: string) =>
    list(page)
      .getByRole("group", { name: "Settings found" })
      .getByRole("button", { name: new RegExp(`^${name}`) })
      .first();
  for (const [word, name, place] of EVERYDAY) {
    await field(page).fill(word);
    await expect(result(name), word).toBeVisible();
    if (/^B\d/.test(place)) {
      await expect(result(name), word).toHaveAttribute("data-phase", place);
      await expect(result(name), word).toHaveAttribute("aria-disabled", "true");
      continue;
    }
    await result(name).click();
    if (place === "agents") {
      await expect(page).toHaveURL(/\/projects\/[^/]+\/agents$/);
      await page.goto("/settings");
      continue;
    }
    await expect(page, word).toHaveURL(new RegExp(`/settings/${place}$`));
    if (place.includes("#"))
      await expect(page.locator(place.slice(place.indexOf("#"))), word).toBeFocused();
  }
  // Every setting that works stands on the page where the list says.
  for (const [name, place] of PLACES.filter(([, p]) => p.includes("#"))) {
    await field(page).fill(name);
    await result(name).click();
    await expect(page.locator(place.slice(place.indexOf("#"))), name).toBeFocused();
  }
});

test("every control of every part has a name, and does its work or is grey with its phase", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  await open(page, "Appearance");
  const parts = [...new Set(PLACES.map(([, place]) => place.replace(/#.*/, "")))].filter(
    (part) => part !== "agents",
  );
  const all: { part: string; name: string; phase: string | null }[] = [];
  for (const part of parts) {
    await page.goto(`/settings/${part}`);
    await expect(body(page).getByRole("heading", { level: 1 })).toBeVisible();
    await expect(body(page)).not.toContainText("Looking.");
    const found = await body(page)
      .locator("button, input, select, textarea, a")
      .evaluateAll((controls) =>
        controls.map((e) => ({
          name: (
            e.getAttribute("aria-label") ??
            [...((e as HTMLInputElement).labels ?? [])].map((l) => l.textContent).join(" ")
          ).concat(e.tagName === "BUTTON" || e.tagName === "A" ? e.textContent : ""),
          phase: e.getAttribute("data-phase"),
          off: e.getAttribute("aria-disabled") === "true",
        })),
      );
    for (const { name, phase, off } of found) {
      expect(name.trim(), `a control of ${part} without a name`).not.toBe("");
      if (phase !== null) {
        expect(off, `${part}: ${name}`).toBe(true);
        expect(phase, `${part}: ${name}`).toMatch(/^(B[1-6](\.\d+)?|go-live)$/);
      }
      all.push({ part, name: name.trim(), phase });
    }
  }
  await info.attach("controls", { body: JSON.stringify(all, null, 1), contentType: "text/plain" });
  expect(all.length).toBeGreaterThan(60);
});

test("by the keyboard alone: find, open, change; words that nothing has are said", async ({
  page,
}) => {
  await open(page, "Appearance");
  await field(page).focus();
  await page.keyboard.type("zebrawood");
  await expect(list(page)).toContainText("No setting has these words.");
  await page.keyboard.press("Escape");
  await expect(field(page)).toHaveValue("");
  await page.keyboard.type("bigger text");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/settings\/labels#labels-size$/);
  await expect(page.locator("#labels-size")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowRight");
  await expect(card(page, "labels-size")).toHaveAttribute("data-changed", "true");
  // The way back of the browser leads to the part before, and a wrong address to the first.
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Appearance" })).toBeVisible();
  await page.goto("/settings/no-such-part");
  await expect(page.getByRole("heading", { level: 1, name: "Appearance" })).toBeVisible();
});

test("the usual model as the spare of another: both ways back work", async ({ page }) => {
  await open(page, "Models");
  const pick = (label: string) => body(page).getByRole("combobox", { name: label, exact: true });
  const both = async () => {
    await pick("Model").selectOption("claude-haiku-5-5");
    await expect(card(page, "model")).toHaveAttribute("data-changed", "true");
    await pick("The spare model").selectOption("claude-opus-5-6");
    await expect(card(page, "spare")).toHaveAttribute("data-changed", "true");
  };
  await both();
  await card(page, "model")
    .getByRole("button", { name: /^Put back: / })
    .click();
  await expect(body(page).locator("[data-changed]")).toHaveCount(0);
  await expect(pick("Model")).toHaveValue("");
  await both();
  await body(page).getByRole("button", { name: "Put this whole part back" }).click();
  await expect(body(page).locator("[data-changed]")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Models" })).toBeFocused();
});

test("how long talks are kept, and the AI in this project, are put back too", async ({ page }) => {
  await open(page, "History and memory");
  const time = card(page, "talks-time");
  await time.getByRole("combobox", { name: "Kept for" }).selectOption("365");
  await expect(time.getByText("Changed", { exact: true })).toBeVisible();
  await time.getByRole("button", { name: /^Put back: / }).click();
  await expect(time.getByRole("combobox", { name: "Kept for" })).toHaveValue("180");
  await expect(time).not.toHaveAttribute("data-changed");
  await show(page, "Privacy");
  const may = card(page, "privacy-switch");
  await may.getByRole("checkbox").click();
  await expect(may).toHaveAttribute("data-changed", "true");
  await body(page).getByRole("button", { name: "Put this whole part back" }).click();
  await expect(may.getByRole("checkbox")).toBeChecked();
  await expect(may).not.toHaveAttribute("data-changed");
});

test("Enter in the search leads the keyboard to a setting that waits for the server; Back leaves", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await toNewScreen(page);
  await linkReady(page);
  const drawing = page.url();
  await page.getByRole("button", { name: "AI settings" }).first().click();
  await expect(page).toHaveURL(/\/settings\/overview$/);
  // One press on Back is the drawing again, not a part that nobody opened.
  await page.goBack();
  await expect(page).toHaveURL(drawing);
  await page.locator(".new-frame[data-shell-ready]").waitFor();
  await page.getByRole("button", { name: "AI settings" }).first().click();
  await field(page).focus();
  await page.keyboard.type("sonnet");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/settings\/models#model$/);
  await expect(page.locator("#model")).toBeFocused();
});

test("what the chat is told to be, it is", async ({ page }) => {
  await open(page, "Chat");
  await card(page, "send").getByRole("radio", { name: "Ctrl Enter" }).click();
  await card(page, "chat-text").getByRole("radio", { name: "Large" }).click();
  await card(page, "glass").getByRole("radio", { name: "Not at all" }).click();
  await page.getByRole("link", { name: "Back to the workspace" }).click();
  const chat = page.locator(".chat");
  await expect(chat).toHaveAttribute("data-ai-state", "ready", { timeout: 30_000 });
  const box = chat.locator("textarea").first();
  await expect(box).toHaveCSS("font-size", "15px");
  // Nothing of the drawing shows through: the colour has no transparency.
  await expect(chat.locator(".chat-box")).toHaveCSS("background-color", /^rgb\(/);
  await box.fill("One line");
  await box.press("Enter");
  await expect(box).toHaveValue("One line\n");
  await expect(chat).toHaveAttribute("data-open", "false");
  await box.press("Control+Enter");
  await expect(chat).toHaveAttribute("data-open", "true");
});

test("spending, approvals and knowledge say what holds, and Stop all asks first", async ({
  page,
}) => {
  await open(page, "Spending and limits");
  await expect(card(page, "caps")).toContainText("Nothing here costs you money now.");
  await expect(card(page, "usage")).toContainText("Nothing was used in this month.");
  await card(page, "usage").getByRole("button", { name: "The month before" }).click();
  await expect(card(page, "usage")).toContainText("Nothing was used in this month.");
  await expect(
    card(page, "usage").getByRole("button", { name: "The month after" }),
  ).not.toHaveAttribute("aria-disabled");
  await card(page, "stop").getByRole("button", { name: "Stop all agents" }).click();
  await card(page, "stop").getByRole("button", { name: "Let them work" }).click();
  await card(page, "stop").getByRole("button", { name: "Stop all agents" }).click();
  await card(page, "stop").getByRole("button", { name: "Stop them all" }).click();
  await expect(card(page, "stop")).toContainText("No agent was at work.");
  await show(page, "Approvals");
  await expect(body(page)).toContainText("Rule verifier, always on.");
  await body(page)
    .getByRole("button", { name: /Steps that no agent can take/ })
    .click();
  await expect(body(page)).toContainText("Confirming a bye-law value");
  await show(page, "Knowledge");
  await expect(body(page)).toContainText("None is chosen for this project yet.");
  await body(page).getByRole("button", { name: "Open the bye-laws" }).click();
  await expect(page).toHaveURL(/\/bye-laws$/);
});

test("on a wide window the page scrolls at its edge, not in its middle", async ({ page }) => {
  await open(page, "Models");
  await page.setViewportSize({ width: 1900, height: 700 });
  const main = await page.locator(".settings-body").boundingBox();
  expect((main?.x ?? 0) + (main?.width ?? 0)).toBe(1900);
  const card = await page.locator(".settings-card").first().boundingBox();
  expect(card?.width).toBeLessThanOrEqual(760);
});

const LOOKED_AT = [
  "Providers and keys",
  "Models",
  "Spending and limits",
  "Approvals",
  "Knowledge",
  "Chat",
  "Labels",
  "Snapping",
  "Notifications",
  "Units and number formats",
  "Account",
];
for (const { width, height, touch } of SIZES) {
  test.describe(`at ${String(width)} by ${String(height)}`, () => {
    test.use({ hasTouch: touch, isMobile: touch, viewport: { width, height } });
    test("nothing is cut off, light and dark", async ({ page }) => {
      test.setTimeout(240_000);
      await page.setViewportSize({ width: 1440, height: 900 });
      await open(page, "Appearance");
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
          .locator(".settings :is(button, a, input, select, h1, h2, p, td)")
          .evaluateAll((all) =>
            all
              .map((e) => ({ r: e.getBoundingClientRect(), text: e.textContent, tag: e.tagName }))
              .filter(({ r }) => r.width > 0),
          );
        for (const { r, text, tag } of boxes) {
          expect(r.left, `${what}: ${text}`).toBeGreaterThanOrEqual(0);
          expect(r.right, `${what}: ${text}`).toBeLessThanOrEqual(width);
          if (touch && (tag === "BUTTON" || tag === "SELECT"))
            expect(r.height, `${what}: ${text}`).toBeGreaterThanOrEqual(43.9);
        }
        const seen = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
        expect(
          seen.violations.map((v) => [v.id, v.nodes.map((n) => n.target.join(" "))]),
          what,
        ).toEqual([]);
      };
      for (const theme of ["Light", "Dark"] as const) {
        await show(page, "Appearance", narrow);
        await body(page).getByRole("radio", { name: theme }).click();
        for (const name of LOOKED_AT) {
          await show(page, name, narrow);
          await whole(`${name}, ${theme}`);
          await expect(
            page.getByRole("heading", { level: 1, name, exact: true }),
            `${name} begins at its top`,
          ).toBeInViewport({ ratio: 1 });
          await page.mouse.move(0, 0);
          await page.screenshot({
            path: `${SCREENS}/new-all-${name.split(" ")[0] ?? ""}-${String(width)}-${theme}.png`,
          });
        }
        await field(page).fill("text");
        await whole(`found, ${theme}`);
        await page.screenshot({ path: `${SCREENS}/new-all-found-${String(width)}-${theme}.png` });
        await field(page).fill("");
      }
    });
  });
}
