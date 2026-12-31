/**
 * B0.24 step 3, point 14: the chat of the new screen (R30, R31, R36 to R40; checks V20 and V23).
 * The states come from the server: nothing set up (`/dev/no-model`), an assistant that calls from
 * outside, the test model, the switch of the module, and no answer. Those of the owner's own plan
 * are the answers of a stand-in. No request leaves for a provider: `openPrepared` keeps the page on
 * the test server.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ask, clickAt, openPrepared, screenOf, useTool } from "../canvas.js";
import { attachSheet } from "../rule-sheet.js";
import { linkReady, type Person } from "../session.js";
import { newTheme, SCREENS, toNewScreen } from "../workspace.js";

const SIZES = [
  { width: 1440, height: 900, touch: false },
  { width: 1280, height: 800, touch: false },
  { width: 1024, height: 768, touch: false },
  { width: 820, height: 1180, touch: true },
  { width: 390, height: 844, touch: true },
];
const chat = (page: Page) => page.locator(".chat");
const field = (page: Page) => chat(page).locator("textarea").first();
const button = (page: Page, name: string) =>
  chat(page).getByRole("button", { name, exact: true }).first();
const edge = (page: Page) => chat(page).locator(".chat-edge");
const state = (page: Page, kind: string) =>
  expect(chat(page)).toHaveAttribute("data-ai-state", kind, { timeout: 30_000 });
const INVITATION =
  "Connect an AI to let the agents work with you. Everything else works without one.";

/** This server has no AI set up for this person, or it has again. */
async function noModel(page: Page, who: Person) {
  const answer = await page.request.post("/dev/no-model", { headers: who.headers });
  expect(answer.status(), await answer.text()).toBe(200);
}
async function modelAgain(page: Page, who: Person) {
  const answer = await page.request.post("/dev/no-model?again=1", { headers: who.headers });
  expect(answer.status(), await answer.text()).toBe(200);
}
/** Whoever runs the server switches Arcazar AI off for this account. */
async function switchOff(page: Page, who: Person) {
  const answer = await page.request.post("/dev/modules-off?module=web.chat", {
    headers: who.headers,
  });
  expect(answer.status(), await answer.text()).toBe(200);
}
async function openNew(
  page: Page,
  name: Parameters<typeof openPrepared>[1] = "plot",
  sheet = false,
) {
  const who = await openPrepared(page, name);
  // The agents begin only where a bye-law is attached.
  if (sheet) await attachSheet(page);
  await toNewScreen(page);
  await linkReady(page);
  return who;
}
/** A new look at the server, as when a person comes back to the page. */
const back = (page: Page) =>
  page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
  });
/** Where the drawing and the frame stand: a corner of the plot, the rows and the boxes. */
async function places(page: Page) {
  const rows = await page
    .locator(".top-row, .tools-row, .rail, .foot, [data-plan]")
    .evaluateAll((all) =>
      all.map((e) => {
        const { x, y, width, height } = e.getBoundingClientRect();
        return [x, y, width, height];
      }),
    );
  return { plot: await screenOf(page, [0, 0]), rows };
}
/** Another size of the window, and the page drawn at it. The page answers a new size a moment later,
 * the drawing last of all: a place read before that is of neither size, and what is compared with it
 * seems to move (the failure of 2026-12-28). */
async function resize(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  let before = "";
  await expect
    .poll(async () => {
      const now = await places(page);
      const [foot, last] = [await page.locator(".foot").boundingBox(), before];
      before = JSON.stringify(now);
      const drawn = await page.evaluate(() => {
        const c = window.arcazar?.plan?.camera();
        const w = document.querySelector("[data-plan]")?.getBoundingClientRect();
        return c !== undefined && w !== undefined && c.width === w.width && c.height === w.height;
      });
      return drawn && foot !== null && foot.y + foot.height === height && last === before;
    })
    .toBe(true);
}
// A look at the AI may be under way when a test ends: its stand-in ends with it.
test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

/** The answer about the AI, as the owner's own plan would give it. */
async function standIn(page: Page, more: object) {
  await page.unroute("**/api/v1/ai-model");
  await page.route("**/api/v1/ai-model", async (route) => {
    const answer = await route.fetch();
    const model = (await answer.json()) as object;
    await route.fulfill({ response: answer, json: { ...model, ...more } });
  });
}
async function call(page: Page, token: string) {
  const answer = await page.request.post("/api/v1/mcp", {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json, text/event-stream",
    },
    data: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "site", arguments: {} } },
  });
  expect(answer.status(), await answer.text()).toBe(200);
}

/** A connection of the person's own assistant, as the list of the work gives it. */
const LINK = {
  id: "00000000-0000-4000-8000-000000000001",
  source: "outside",
  request: "Claude",
  state: "running",
  headline: null,
  summary: null,
  error: null,
};

const lines = (n: number) =>
  Array.from({ length: n }, (_, i) => `Line ${String(i + 1)} of the brief`).join("\n");

for (const { width, height, touch } of SIZES) {
  test.describe(`at ${String(width)} by ${String(height)}`, () => {
    test.use({ hasTouch: touch, isMobile: touch, viewport: { width, height } });

    test("V20: every line typed is seen, folded and open, light and dark", async ({ page }) => {
      test.setTimeout(150_000);
      await openNew(page, "grid-rooms");
      await resize(page, width, height);
      await state(page, "ready");
      const least = touch ? 44 : 0;
      for (const theme of ["Light", "Dark"] as const) {
        await newTheme(page, theme);
        for (const open of [false, true]) {
          if (open) await button(page, "Open the chat").click();
          const at = `${String(width)}-${theme}-${open ? "open" : "folded"}`;
          const before = await places(page);
          for (const [name, text] of [
            ["none", ""],
            ["two", `${"many words that run on and on ".repeat(4)}end`],
            ["eight", lines(8)],
            ["sixty", lines(60)],
            ["word", "w".repeat(300)],
          ] as const) {
            await field(page).fill(text);
            const f = await field(page).evaluate((t: HTMLTextAreaElement) => {
              const inner = t.clientHeight - 1;
              const all = t.scrollHeight;
              const box = t.getBoundingClientRect();
              t.scrollTop = 0;
              const top = t.scrollTop;
              t.scrollTop = all;
              return {
                whole: all <= inner + 2,
                scrolls: top === 0 && t.scrollTop + t.clientHeight >= all - 1,
                wide: t.scrollWidth <= t.clientWidth,
                left: t.scrollLeft,
                height: box.height,
                wideEnough: box.width,
              };
            });
            // Every line is seen, or can be scrolled to; nothing runs off to the left or the right.
            expect(f.whole || f.scrolls, `${at} ${name}`).toBe(true);
            expect(f.wide && f.left === 0, `${at} ${name}`).toBe(true);
            expect(f.height).toBeLessThanOrEqual(height * 0.4 + 1);
            if (name === "sixty") expect(f.height).toBeGreaterThan(height * 0.35);
            else if (name !== "word") expect(f.whole, `${at} ${name}`).toBe(true);
            const box = await chat(page).boundingBox();
            if (box === null) throw new Error("no chat");
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width);
            expect(box.y).toBeGreaterThanOrEqual(0);
            // The drawing and the frame stand still.
            expect(await places(page)).toEqual(before);
            await page.screenshot({ path: `${SCREENS}/new-chat-${at}-${name}.png` });
          }
          for (const b of await chat(page).getByRole("button").all()) {
            const r = await b.boundingBox();
            if (r === null) continue;
            expect.soft(r.width, `${at} ${await b.innerText()}`).toBeGreaterThanOrEqual(least);
            expect.soft(r.height).toBeGreaterThanOrEqual(least);
          }
          const look = await new AxeBuilder({ page })
            .include(".chat")
            .withRules(["color-contrast", "button-name", "label", "aria-allowed-attr"])
            .analyze();
          expect
            .soft(look.violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.html}`)))
            .toEqual([]);
          await field(page).fill("");
          if (open) await button(page, "Fold the chat").click();
        }
      }
    });

    test("V23: each state has its words, and nothing moves", async ({ page }) => {
      test.setTimeout(150_000);
      const who = await openNew(page);
      await resize(page, width, height);
      await state(page, "ready");
      await expect(edge(page)).toHaveAttribute("data-said", "false");
      await expect(edge(page).getByRole("status")).toHaveText("");
      // Nothing to say, nothing to see: the strip takes no place above the line.
      expect((await edge(page).boundingBox())?.height ?? 0).toBeLessThanOrEqual(1);
      const still = await places(page);
      const pictures = async (name: string) => {
        expect(await places(page), name).toEqual(still);
        for (const theme of ["Light", "Dark"] as const) {
          await newTheme(page, theme);
          await page.screenshot({
            path: `${SCREENS}/new-chat-state-${name}-${String(width)}-${theme}.png`,
          });
        }
      };

      // The owner's own plan at its limit: the answer of a stand-in.
      await standIn(page, {
        kind: "own-plan",
        ready: false,
        reason: "server.gateway.plan_limit",
        until: new Date(Date.now() + 3_600_000).toISOString(),
      });
      await back(page);
      await state(page, "attention");
      await expect(edge(page)).toContainText(/at its limit until .*work again after that/);
      await pictures("limit");
      await page.unroute("**/api/v1/ai-model");

      await noModel(page, who);
      await back(page);
      await state(page, "none");
      await expect(edge(page)).toContainText(INVITATION);
      await pictures("invited");
      await button(page, "Connect").click();
      await expect(chat(page).locator("[data-connect]")).toBeVisible();
      await page.screenshot({ path: `${SCREENS}/new-chat-connect-${String(width)}.png` });
      await button(page, "Fold the chat").click();
      await expect(edge(page)).toHaveAttribute("data-said", "false");
      await expect(button(page, "AI is not connected")).toBeVisible();
      await pictures("none");

      // The person's own assistant, in its three states: the list of a stand-in.
      const link = { ...LINK, created_at: new Date().toISOString() };
      const assistant = [
        ["waits", {}, "Claude waits for its first call"],
        ["used", { used: true }, "Claude is connected. Ask it in its own window"],
        ["over", { used: true, expired: true }, "The time of Claude is over"],
      ] as const;
      for (const [name, more, says] of assistant) {
        await page.route("**/agent-work", (route) =>
          route.fulfill({ json: { runs: [{ ...link, ...more }] } }),
        );
        await back(page);
        await expect(edge(page)).toContainText(says);
        await pictures(`assistant-${name}`);
        await page.unroute("**/agent-work");
      }
      await back(page);
      await state(page, "none");

      await page.route("**/api/v1/ai-model", (route) => route.abort());
      await back(page);
      await state(page, "unreachable");
      await expect(edge(page)).toContainText("Arcazar AI cannot be reached. Your drawing is safe.");
      await pictures("unreachable");
      await page.unroute("**/api/v1/ai-model");
      await button(page, "Try again").click();
      await state(page, "none");

      await modelAgain(page, who);
      await switchOff(page, who);
      await back(page);
      await state(page, "off");
      await expect(edge(page)).toContainText("Arcazar AI is switched off here");
      await expect(button(page, "Connect")).toHaveCount(0);
      await pictures("off");
    });
  });
}

test("V20: the buttons of the chat do their work or are grey", async ({ page }) => {
  await openNew(page);
  await state(page, "ready");
  for (const name of ["Attach files", "Voice"]) {
    await expect(button(page, name)).toHaveAttribute("aria-disabled", "true");
    await expect(button(page, name)).toHaveAttribute("data-phase", "B1");
  }
  await button(page, "Open the chat").click();
  // Open, they stand at the top right of the panel, in this order.
  const names = await chat(page)
    .locator(".chat-head button")
    .evaluateAll((all) => all.map((b) => b.getAttribute("aria-label")));
  expect(names).toEqual([
    "Agents",
    "Attach files",
    "Earlier work",
    "Voice",
    "AI settings",
    "Fold the chat",
  ]);
  await expect(chat(page)).toContainText("Test model. It follows a fixed script.");
  await button(page, "Agents").click();
  await expect(chat(page).getByRole("list", { name: "Agents" }).locator("li")).toHaveCount(8);
  await chat(page).getByRole("tab", { name: "Log" }).click();
  await expect(chat(page).getByRole("combobox")).toBeVisible();
  await button(page, "Earlier work").click();
  await expect(chat(page)).toContainText("No earlier work yet.");
  // Escape folds it, and the words stay; so they do on a visit to the settings.
  await field(page).fill("Three towers on the north side please");
  await field(page).press("Escape");
  await expect(chat(page)).toHaveAttribute("data-open", "false");
  const project = page.url();
  await button(page, "AI settings").click();
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(project);
  await expect(field(page)).toHaveValue("Three towers on the north side please");
});

test("backlog 175: work that nobody was given says why, and not that it could not finish", async ({
  page,
}) => {
  const why =
    "I can only reach this project. Open the other project, and ask again there for its element.";
  const run = {
    ...LINK,
    source: "panel",
    request: "Copy the tower of my other project into this one",
    state: "failed",
    headline: "No option was made. No agent was given work.",
    explanation: why,
    created_at: new Date().toISOString(),
    tasks: [
      { number: 0, agent: "supervisor", agent_name: "Supervisor", state: "done", result: null },
    ],
  };
  await openNew(page);
  await page.route("**/agent-work", (route) => route.fulfill({ json: { runs: [run] } }));
  await page.route(`**/agent-runs/${LINK.id}`, (route) => route.fulfill({ json: { run } }));
  // The list was read when the project opened: read again, with the run in it.
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
  await button(page, "Open the chat").click();
  await button(page, "Earlier work").click();
  const list = chat(page).getByRole("list", { name: "Earlier work" });
  await expect(list).toContainText("Nothing was done");
  await list.getByRole("button").first().click();
  const shown = chat(page).locator(`[data-run="${LINK.id}"]`);
  await expect(shown.getByRole("heading")).toHaveText("Nothing was done");
  await expect(shown).toContainText(`The agent says: ${why}`);
  await expect(shown).not.toContainText("Could not finish");
  await page.screenshot({ path: `${SCREENS}/new-chat-why-nothing.png` });
});

test("fault 1 of the prototype: Enter in the line never keeps or discards what waits", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openNew(page, "plot", true);
  const count = async () => (await ask<unknown[]>(page, "children", { id: "site" })).length;
  const before = await count();
  await button(page, "Open the chat").click();
  await button(page, "Massing options").click();
  await button(page, "Make the options").click();
  const run = chat(page).locator("[data-run]");
  await expect(run).toHaveAttribute("data-state", "waiting", { timeout: 120_000 });
  const first = await run.getAttribute("data-run");
  await page.screenshot({ path: `${SCREENS}/new-chat-waiting.png` });
  // Keep stands in sight with its option: nobody has to look for it.
  await expect(chat(page).getByRole("button", { name: /^Keep/ }).first()).toBeInViewport({
    ratio: 1,
  });
  // Side by side, the table ends above the chat.
  await button(page, "Compare side by side").click();
  const table = await page.locator(".dock-compare").boundingBox();
  const own = await chat(page).boundingBox();
  expect((table?.y ?? 0) + (table?.height ?? 0)).toBeLessThanOrEqual(own?.y ?? 0);
  await page.screenshot({ path: `${SCREENS}/new-chat-compare.png` });
  await button(page, "Show on the plan").click();

  await field(page).press("Enter");
  await field(page).fill("keep");
  await field(page).fill("and make them all a little lower");
  await expect(run).toHaveAttribute("data-state", "waiting");
  expect(await count()).toBe(before);
  // Folded, one line tells that it waits, and leads to it.
  await button(page, "Fold the chat").click();
  await expect(chat(page).locator("[data-run-line]")).toContainText("Ready for you to choose");
  await page.screenshot({ path: `${SCREENS}/new-chat-waiting-folded.png` });
  // Asked for something more, the proposal still waits among the earlier work.
  await field(page).press("Enter");
  await expect(run).not.toHaveAttribute("data-run", first ?? "");
  await expect(field(page)).toHaveValue("");
  await button(page, "Earlier work").click();
  await chat(page)
    .getByRole("list", { name: "Earlier work" })
    .getByRole("button", { name: /Ready for you to choose/ })
    .last()
    .click();
  await expect(run).toHaveAttribute("data-run", first ?? "");
  await expect(run).toHaveAttribute("data-state", "waiting");
  expect(await count()).toBe(before);
});

test("V23: a slow server never shows that nothing is connected", async ({ page }) => {
  await openPrepared(page, "plot");
  let answer: () => void = () => undefined;
  const held = new Promise<void>((done) => {
    answer = done;
  });
  await page.route("**/api/v1/ai-model", async (route) => {
    await held;
    await route.continue();
  });
  await toNewScreen(page);
  await state(page, "looking");
  await field(page).fill("Three towers on the north side");
  await field(page).press("Enter");
  await expect(chat(page)).toContainText("The server has not answered yet");
  await expect(chat(page)).not.toContainText("not connected");
  answer();
  await state(page, "ready");
  await expect(field(page)).toHaveValue("Three towers on the north side");
});

test("V23: nothing connected: the line finds tools, and what was typed waits", async ({ page }) => {
  test.setTimeout(120_000);
  const who = await openNew(page);
  await noModel(page, who);
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().includes("/agent-runs")) sent.push(r.url());
  });
  await page.reload();
  await state(page, "none");
  // The invitation takes no focus.
  await expect(edge(page)).toContainText(INVITATION);
  expect(await page.evaluate(() => document.activeElement?.closest(".chat") ?? null)).toBeNull();

  // A tool is found, first in the list and used with Enter; asking is off, with its reason.
  await field(page).fill("meas");
  const options = chat(page).getByRole("option");
  await expect(options.first()).toContainText("Measure");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  const asking = chat(page).locator('[data-found="ask"]');
  await expect(asking).toHaveAttribute("aria-disabled", "true");
  await expect(asking).toContainText("AI is not connected");
  await page.screenshot({ path: `${SCREENS}/new-chat-find.png` });
  await field(page).press("Enter");
  // The tool's words take the line of the folded chat; its sign stays beside them.
  const cue = page.locator("[data-cue]");
  await expect(cue).not.toHaveClass(/is-quiet/);
  await expect(field(page)).toHaveValue("");
  await page.getByRole("button", { name: "Leave the tool" }).click();
  // A panel, with the mouse; a planned tool stands grey and does nothing.
  await field(page).fill("layers");
  await options.first().click();
  await expect(page.locator('[data-panel="left"]')).toContainText("Layers");
  await field(page).fill("wall");
  const planned = chat(page).locator('[role="option"][aria-disabled="true"]', {
    hasText: "Arrives in",
  });
  await planned.first().click({ force: true });
  await expect(field(page)).toHaveValue("wall");

  // A sentence is kept and not sent, before and after an assistant is connected.
  const words = "Put three towers on the north side";
  await field(page).fill(words);
  await field(page).press("Enter");
  await expect(chat(page).getByRole("alert")).toContainText("Connect one to ask the agents");
  await expect(field(page)).toHaveValue(words);
  await button(page, "Connect").click();
  const connect = chat(page).locator("[data-connect]");
  await expect(connect).toContainText("Your subscription with its maker pays");
  await expect(connect).toContainText("not in the chat");
  await expect(connect).toContainText("Not tried yet");
  await expect(connect).toContainText("charges you by use");
  await expect(connect.getByRole("button", { name: "Add a key" })).not.toHaveAttribute(
    "aria-disabled",
  );
  await expect(connect.getByRole("button", { name: /on the web/ })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await connect.getByRole("button", { name: "Connect an assistant" }).click();
  await connect.getByLabel("What you call it").fill("My Claude");
  await connect.getByRole("button", { name: "Connect", exact: true }).click();
  const token = await connect.getByLabel("Token").inputValue();
  await page.screenshot({ path: `${SCREENS}/new-chat-connected.png` });
  await connect.getByRole("button", { name: "Done" }).click();
  await state(page, "assistant");
  await expect(edge(page)).toContainText("My Claude waits for its first call");
  await expect(field(page)).toHaveValue(words);
  expect(sent).toEqual([]);
  // Its first call is seen within 30 seconds, without a press or a move.
  await call(page, token);
  await expect(edge(page)).toContainText(
    "My Claude is connected. Ask it in its own window; its proposals come here.",
    { timeout: 30_000 },
  );
  await button(page, "Fold the chat").click();
  await page.screenshot({ path: `${SCREENS}/new-chat-assistant.png` });
  // Its time over, by the answer of a stand-in: nobody waits thirty days here.
  await page.route("**/agent-work", async (route) => {
    const answer = await route.fetch();
    const { runs } = (await answer.json()) as { runs: object[] };
    await route.fulfill({
      response: answer,
      json: { runs: runs.map((r) => ({ ...r, expired: true })) },
    });
  });
  await back(page);
  await expect(edge(page)).toContainText("End it to see what it made");
  await page.unroute("**/agent-work");
  await button(page, "Connections").click();
  await connect.getByRole("button", { name: "End My Claude" }).click();
  await expect(chat(page).locator("[data-run]")).toBeVisible();
  // Ended, it is not connected; a project that had a connection is not invited again.
  await back(page);
  await state(page, "none");
  await expect(edge(page)).toHaveAttribute("data-said", "false");
});

test("V23: Not now holds after a reload and in a second project", async ({ page }) => {
  test.setTimeout(90_000);
  const who = await openNew(page);
  await noModel(page, who);
  await page.reload();
  await expect(edge(page)).toContainText(INVITATION);
  await button(page, "Not now").click();
  await expect(edge(page)).toHaveAttribute("data-said", "false");
  await expect(button(page, "AI is not connected")).toBeVisible();
  await page.reload();
  await state(page, "none");
  await expect(edge(page)).toHaveAttribute("data-said", "false");
  const second = await page.request.post("/dev/fixture", {
    headers: who.headers,
    data: { fixture: "block" },
  });
  await page.goto(`/projects/${((await second.json()) as { project: string }).project}`);
  await state(page, "none");
  await expect(edge(page)).toHaveAttribute("data-said", "false");
  await button(page, "AI is not connected").click();
  await expect(chat(page).locator("[data-connect]")).toBeVisible();
});

test("V23: a refusal shows the state at once, and the words stay", async ({ page }) => {
  await openNew(page, "plot", true);
  await state(page, "ready");
  const refused = (status: number, code: string, message: string) =>
    page.route("**/agent-runs", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status, json: { error: { code, message } } })
        : route.continue(),
    );
  const words = "Three towers on the north side";
  const plan = { kind: "own-plan", ready: false, until: null };
  await standIn(page, { ...plan, reason: "server.gateway.program_missing" });
  await refused(503, "server.gateway.program_missing", "Not found.");
  await field(page).fill(words);
  await field(page).press("Enter");
  await expect(edge(page)).toContainText("Claude Code is not found", { timeout: 5_000 });
  await expect(field(page)).toHaveValue(words);
  await expect(button(page, "Try again")).toBeVisible();

  // Signed out: only asking can tell whether that has ended, so asking goes on.
  await standIn(page, { ...plan, reason: "server.gateway.signed_out" });
  await button(page, "Try again").click();
  await expect(edge(page)).toContainText("Claude Code is not signed in");
  await expect(button(page, "Try again")).toHaveCount(0);
  // Another refusal is no state: it says its own words.
  await page.unroute("**/agent-runs");
  await refused(409, "agents.runtime.too_many", "Three runs are at work.");
  await field(page).press("Enter");
  await expect(chat(page).getByRole("alert")).toContainText("Three runs are at work.");
  await expect(field(page)).toHaveValue(words);
  // Signed in again: the same words start the work, though the last look still said signed out.
  await page.unroute("**/agent-runs");
  await field(page).press("Enter");
  await expect(chat(page).locator("[data-run]")).toBeVisible();
  await expect(field(page)).toHaveValue("");
});

test("V23: a brief outlives a change of the state, and folding", async ({ page }) => {
  await openNew(page);
  await button(page, "Open the chat").click();
  await button(page, "Programme from a brief").click();
  const brief = chat(page).getByRole("group", { name: "Programme from a brief" });
  await brief.getByRole("textbox").fill("A living room of 30 m2 and two bedrooms");
  await page.route("**/api/v1/ai-model", (route) => route.abort());
  await back(page);
  await state(page, "unreachable");
  await expect(brief).toHaveCount(0);
  await page.unroute("**/api/v1/ai-model");
  await button(page, "Try again").click();
  await state(page, "ready");
  await expect(brief.getByRole("textbox")).toHaveValue("A living room of 30 m2 and two bedrooms");
  await button(page, "Fold the chat").click();
  await button(page, "Open the chat").click();
  await expect(brief.getByRole("textbox")).toHaveValue("A living room of 30 m2 and two bedrooms");
});

test("V23: a failure that the state does not explain is said, and words typed since stay", async ({
  page,
}) => {
  await openNew(page, "plot", true);
  await state(page, "ready");
  // Only this one request fails.
  await page.route("**/agent-runs", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await field(page).fill("Two towers");
  await field(page).press("Enter");
  await expect(chat(page).getByRole("alert")).toBeVisible();
  await state(page, "ready");
  await expect(field(page)).toHaveValue("Two towers");
  await page.unroute("**/agent-runs");
  // A slow start: Enter again starts no second one, and what is typed since is not wiped.
  let starts = 0;
  let go: () => void = () => undefined;
  const held = new Promise<void>((done) => (go = done));
  await page.route("**/agent-runs", async (route) => {
    if (route.request().method() === "POST") {
      starts += 1;
      await held;
    }
    await route.continue();
  });
  await field(page).press("Enter");
  await field(page).press("Enter");
  await field(page).fill("Two towers and a garden");
  go();
  await expect(chat(page).locator("[data-run]")).toBeVisible();
  await expect(field(page)).toHaveValue("Two towers and a garden");
  expect(starts).toBe(1);
});

test("V23: a server that answers slowly and then not at all is out of reach", async ({ page }) => {
  test.setTimeout(90_000);
  await openNew(page, "plot", true);
  await state(page, "ready");
  await button(page, "Open the chat").click();
  await button(page, "Massing options").click();
  await button(page, "Make the options").click();
  await expect(chat(page).locator("[data-run]")).toBeVisible();
  // Every read fails after more than the second between two of them.
  await page.route(/api\/v1\/(ai-model|projects\/.*agent-)/, async (route) => {
    await new Promise((done) => setTimeout(done, 1_500));
    await route.abort();
  });
  await state(page, "unreachable");
  await page.unroute(/api\/v1\/(ai-model|projects\/.*agent-)/);
  await button(page, "Try again").click();
  await state(page, "ready");
});

test("V23: switched off, and out of reach: what was made is read, stopped and discarded", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const who = await openNew(page, "plot", true);
  await button(page, "Open the chat").click();
  await button(page, "Massing options").click();
  // The screen hears nothing more of the agents, so they stand at work until Stop is pressed; and
  // the server is out of reach: Stop says that it was not sent.
  let pressed: () => void = () => undefined;
  const held = new Promise<void>((done) => {
    pressed = done;
  });
  await page.route("**/agent-runs/**", async (route) => {
    if (route.request().method() === "GET") await held;
    await route.abort();
  });
  await button(page, "Make the options").click();
  const run = chat(page).locator("[data-run]");
  await expect(run).toHaveAttribute("data-state", "running");
  await button(page, "Stop").click();
  await expect(chat(page).getByRole("alert")).toContainText("Stop could not be sent");
  await expect(run).toBeVisible();
  pressed();
  await page.unroute("**/agent-runs/**");
  await expect(run).toHaveAttribute("data-state", "waiting", { timeout: 120_000 });
  await switchOff(page, who);
  await page.reload();
  await state(page, "off");
  await button(page, "Look").click();
  await expect(run.locator("svg polygon").first()).toBeVisible();
  await page.screenshot({ path: `${SCREENS}/new-chat-off-work.png` });
  // Nothing is offered that the server would refuse.
  await expect(chat(page).getByRole("button", { name: /^Keep/ })).toHaveCount(0);
  await expect(chat(page)).toContainText("An option can be kept again when Arcazar AI is switched");
  await button(page, "Agents").click();
  await expect(chat(page)).toContainText("This opens again when Arcazar AI is switched on.");
  await button(page, "Agents").click();
  await button(page, "Discard all").click();
  await expect(run).toHaveAttribute("data-state", "discarded");
  await button(page, "Ask for something else").click();
  await button(page, "Earlier work").click();
  await expect(chat(page).getByRole("list", { name: "Earlier work" })).toContainText("Discarded");
});

for (const { width, height, touch } of SIZES) {
  test.describe(`a tool in hand at ${String(width)} by ${String(height)}`, () => {
    test.use({ hasTouch: touch, isMobile: touch, viewport: { width, height } });
    test("its words take the folded chat's line, and cover no more of the drawing", async ({
      page,
    }) => {
      await openNew(page);
      await page.setViewportSize({ width, height });
      // The frame is drawn in its new size before the line is measured.
      await expect.poll(async () => (await page.locator(".foot").boundingBox())?.width).toBe(width);
      await expect(page.locator(".new-frame")).toHaveAttribute("data-phone", String(width < 700));
      await state(page, "ready");
      await expect(field(page)).toBeVisible();
      const line = await chat(page).boundingBox();
      await field(page).fill("measure");
      await field(page).press("Enter");
      const cue = page.locator("[data-cue]");
      await expect(cue).toContainText("Measure: click two points.");
      await expect(button(page, "Arcazar AI")).toBeVisible();
      await expect(field(page)).toHaveCount(0);
      await page.screenshot({ path: `${SCREENS}/new-chat-tool-${String(width)}.png` });
      const [words, sign] = [await cue.boundingBox(), await chat(page).boundingBox()];
      if (line === null || words === null || sign === null) throw new Error("not on screen");
      for (const box of [words, sign]) {
        expect(box.y).toBeGreaterThanOrEqual(line.y - 1);
        expect(box.x).toBeGreaterThanOrEqual(line.x - 1);
        expect(box.x + box.width).toBeLessThanOrEqual(line.x + line.width + 1);
      }
      expect(words.x + words.width).toBeLessThanOrEqual(sign.x);
      // The sign opens the chat, with the words above it; without the tool the line is back.
      await button(page, "Arcazar AI").click();
      await expect(field(page)).toBeVisible();
      expect(((await cue.boundingBox())?.y ?? 0) + words.height).toBeLessThanOrEqual(
        (await chat(page).boundingBox())?.y ?? 0,
      );
      await button(page, "Fold the chat").click();
      await page.getByRole("button", { name: "Leave the tool" }).click();
      await expect(field(page)).toBeVisible();
    });
  });
}

/*
 * B0.27 step 4 (R17, V9): a proposal as a ghost over what stands. Six floors of 3 m are asked
 * for: 18 m, where the sheet allows 15 m, so every option breaks a rule.
 */
interface Difference {
  changes: { change: string; element: { id: string; name: string } }[];
  before: Record<"elements" | "floor_area" | "coverage" | "height", number>;
  after: Record<"elements" | "floor_area" | "coverage" | "height", number>;
}
const FIGURES = ["elements", "floor_area", "coverage", "height"] as const;
const hash = async (page: Page) => (await ask<{ stored: string }>(page, "fingerprints", {})).stored;
const bar = (page: Page) => chat(page).getByRole("region", { name: "Proposal" });
const ghosts = (page: Page) => page.locator("[data-plan] [data-ghost]");
const elements = async (page: Page) =>
  (await ask<unknown[]>(page, "children", { id: "site" })).length;

/** Two options asked for and made; the chat is folded, so the proposal stands beside its ghost.
 * The answer is what the server said of the option that is drawn. */
async function proposed(page: Page, sketch = false, real = false): Promise<object> {
  await openNew(page, "plot", !real);
  if (real) {
    // A pin in Lucknow and its bye-law, whose values are not verified yet.
    const panel = page.locator('[data-panel="left"]');
    const rail = (name: RegExp) => page.locator(".rail").getByRole("button", { name });
    await rail(/^Site/).click();
    await panel.locator('[data-side="A"]').getByRole("radio", { name: "Front" }).click();
    const road = panel.getByLabel("Side A: road width");
    await road.fill("12");
    await road.press("Enter");
    await panel.getByRole("button", { name: "Set: Pin" }).click();
    await panel.getByLabel("Latitude").fill("26.8467");
    await panel.getByLabel("Longitude").fill("80.9462");
    await panel.getByRole("button", { name: "Set the pin" }).click();
    await expect(panel.locator('[data-site-line="pin"]')).toContainText("26.8467");
    await rail(/^Rules/).click();
    await panel
      .getByLabel("Building use")
      .selectOption({ label: "Residential plotted multi unit" });
    await panel.getByRole("button", { name: "Apply these bye-laws" }).click();
    await expect(panel.locator(".rules-sheet")).toContainText("Lucknow Development Authority");
    await rail(/^Rules/).click();
    await expect(panel).toBeHidden();
    await page.getByRole("button", { name: "Leave the tool" }).click();
  }
  if (sketch) {
    await useTool(page, "Bubble");
    await clickAt(page, [6, 34]);
    await useTool(page, "Select");
    await page.keyboard.press("Escape");
    await linkReady(page);
  }
  await state(page, "ready");
  const read = page.waitForResponse((r) => r.url().endsWith("/shapes") && r.ok());
  await button(page, "Open the chat").click();
  await button(page, "Massing options").click();
  const floors = chat(page).getByRole("textbox", { name: "Floors" });
  await floors.fill("6");
  await floors.press("Enter");
  await button(page, "Make the options").click();
  await expect(chat(page).locator("[data-run]")).toHaveAttribute("data-state", "waiting", {
    timeout: 120_000,
  });
  const proposal = (await (await read).json()) as object;
  await button(page, "Fold the chat").click();
  await expect(bar(page)).toBeVisible();
  return proposal;
}
/** What is written beside a ghost can be read: it lies in the view and nothing covers it. */
async function wordsClear(page: Page, where = "[data-plan]") {
  const clear = () =>
    page.locator(`${where} [data-ghost-word]`).evaluateAll((all) => {
      const boxes = [...document.querySelectorAll(".chat-box, .rail, .tools-row, .foot")].map((e) =>
        e.getBoundingClientRect(),
      );
      return all.filter((e) => {
        const r = e.getBoundingClientRect();
        return (
          r.left < 0 ||
          r.right > innerWidth ||
          boxes.some(
            (b) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top,
          )
        );
      }).length;
    });
  await expect.poll(clear).toBe(0);
}
/** The figures beside the ghost are the core's, asked by the test itself; so are the ghosts. */
async function asTheCoreSays(page: Page, proposal: object): Promise<Difference> {
  const d = await ask<Difference>(page, "proposal.difference", { proposal });
  for (const name of FIGURES) {
    const cells = bar(page).locator(`[data-figure="${name}"] td`);
    await expect(cells.nth(0), name).toHaveAttribute("data-value", String(d.before[name]));
    await expect(cells.nth(1), name).toHaveAttribute("data-value", String(d.after[name]));
    // And so is what is read: whole for elements, else with two decimals and its unit.
    const read = (v: number) =>
      name === "elements"
        ? String(v)
        : `${v.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${name === "height" ? "m" : "m²"}`;
    await expect(cells.nth(0), name).toHaveText(read(d.before[name]));
    await expect(cells.nth(1), name).toHaveText(read(d.after[name]));
  }
  // 18 m of 15 m, and nothing else: the floor area is held to what the sheet allows.
  await expect(bar(page).locator("[data-breaks]")).toHaveAttribute("data-breaks", "1");
  await expect(ghosts(page)).toHaveCount(d.changes.length);
  // New, changed and going differ in the outline and in the pattern, not in colour alone.
  const marks = await page.locator("[data-plan] .ghosts").evaluate((svg) =>
    [...svg.querySelectorAll("[data-ghost]")].map((g) => {
      const change = g.getAttribute("data-change") ?? "";
      const pattern = svg.querySelector(`.ghost-pattern[data-change="${change}"] path`);
      return {
        change,
        dash: getComputedStyle(g).strokeDasharray,
        hatch: pattern?.getAttribute("d"),
      };
    }),
  );
  const kinds = new Set(marks.map((m) => m.change)).size;
  expect(new Set(marks.map((m) => m.dash)).size).toBe(kinds);
  expect(new Set(marks.map((m) => m.hatch)).size).toBe(kinds);
  for (const { change, element } of d.changes)
    await expect(page.locator(`[data-plan] [data-ghost="${element.id}"]`)).toHaveAttribute(
      "data-change",
      change,
    );
  return d;
}

test("V9: a proposal is a ghost with its figures beside those that stand, until Keep", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const proposal = await proposed(page);
  const stored = await hash(page);
  const d = await asTheCoreSays(page, proposal);
  expect(d.changes.map((c) => c.change)).toEqual(["added"]);
  expect([d.before.elements, d.before.height, d.after.elements, d.after.height]).toEqual([
    0, 0, 1, 18,
  ]);
  await expect(bar(page).locator("[data-breaks]")).toContainText("over the limit");
  await expect(page.locator("[data-plan] [data-ghost-word]")).toHaveText(
    `${d.changes[0]?.element.name ?? ""}: New`,
  );
  await wordsClear(page);
  // The pattern has the colour of the outline.
  const strokes = await page
    .locator('[data-ghost], .ghost-pattern[data-change="added"] path')
    .evaluateAll((all) => all.map((e) => getComputedStyle(e).stroke));
  expect(new Set(strokes).size, strokes.join()).toBe(1);
  await page.screenshot({ path: `${SCREENS}/ghost-plan.png` });

  // The other option is chosen in the chat; the ghost can be put away and comes back.
  await bar(page).getByRole("button", { name: "Look" }).click();
  const cards = chat(page).locator("[data-option-of]");
  const show = (i: number) => cards.nth(i).getByRole("button", { name: /^Show on the drawing/ });
  await show(1).click();
  await expect(ghosts(page)).toHaveCount(2);
  await show(1).click();
  await expect(ghosts(page)).toHaveCount(0);
  await show(0).click();
  await expect(ghosts(page)).toHaveCount(1);
  await button(page, "Fold the chat").click();

  // Compare sets what stands beside both.
  await bar(page).getByRole("button", { name: "Compare" }).click();
  const compare = page.locator('[data-panel="compare"]');
  await expect(compare.locator('[data-stands="Elements"]')).toHaveText("0");
  await page.screenshot({ path: `${SCREENS}/ghost-compare.png` });
  await compare.getByRole("button", { name: "Close" }).click();
  await button(page, "Fold the chat").click();
  // Nothing of all this is in the model.
  expect(await hash(page)).toBe(stored);
  expect(await elements(page)).toBe(0);

  await bar(page).getByRole("button", { name: /^Keep/ }).click();
  // It breaks a rule, so the server asks first; the reasons stand under the ghost's figures.
  const asks = chat(page).getByRole("alertdialog");
  await expect(asks).toContainText("Look at this before you keep 1 element, 6 floors");
  // The question is about that option alone: under another it is not shown.
  await bar(page).getByRole("button", { name: "Look" }).click();
  await show(1).click();
  await button(page, "Fold the chat").click();
  await expect(bar(page)).toHaveAttribute("data-proposal", "2");
  await expect(asks).toHaveCount(0);
  await bar(page).getByRole("button", { name: "Look" }).click();
  await show(0).click();
  await button(page, "Fold the chat").click();
  await expect(asks).toHaveCount(1);
  expect(await hash(page)).toBe(stored);
  await button(page, "Keep it all the same").click();
  await expect.poll(() => elements(page).catch(() => -1), { timeout: 30_000 }).toBe(1);
  await expect(ghosts(page)).toHaveCount(0);
  expect(await hash(page)).not.toBe(stored);
});

test("V9: the ghost follows what stands: new, changed and going; Discard takes it away", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const proposal = await proposed(page, true);
  // While the options wait, the sketch is moved by hand and a house is drawn.
  const [from, to] = [await screenOf(page, [6, 34]), await screenOf(page, [9, 34])];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await useTool(page, "Box");
  await clickAt(page, [24, 33]);
  await expect.poll(() => elements(page)).toBe(2);
  await useTool(page, "Select");
  await linkReady(page);
  const d = await asTheCoreSays(page, proposal);
  expect(d.changes.map((c) => c.change).sort()).toEqual(["added", "changed", "removed"]);
  const stored = await hash(page);
  await wordsClear(page);
  await page.screenshot({ path: `${SCREENS}/ghost-changed.png` });
  // The three stand in the scene of the 3D view too, and leave it with the proposal.
  const view = async (name: string) => {
    await page.getByRole("button", { name: /^View: / }).click();
    await page.getByRole("menuitemradio", { name, exact: true }).click();
  };
  await view("3D");
  await expect(page.locator("[data-view3d]")).toHaveAttribute(
    "data-ghosts",
    d.changes.map((c) => c.element.id).join(" "),
  );
  await page.screenshot({ path: `${SCREENS}/ghost-changed-3d.png` });
  await bar(page).getByRole("button", { name: "Discard all" }).click();
  await expect(page.locator("[data-view3d]")).not.toHaveAttribute("data-ghosts");
  await expect(bar(page)).toHaveCount(0);
  await view("Plan");
  await expect(page.locator("[data-plan][data-ready]")).toBeVisible();
  await expect(ghosts(page)).toHaveCount(0);
  expect(await hash(page)).toBe(stored);
});

test("V9: on a real place the proposal hides no mark of the bye-law and no credit", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await proposed(page, false, true);
  const note = page.locator("[data-envelope-label]");
  const parts = [
    note,
    page.locator(".map-view .maplibregl-ctrl-attrib"),
    page.locator(".map-view .maplibregl-ctrl-group"),
    page.locator(".annotation-key"),
    page.locator("[data-plan] [data-ghost-word]"),
    bar(page),
  ];
  const clear = async (where: string) => {
    await expect(note).toBeVisible();
    // Two that stand over one another, by their class or their mark.
    const over = async () => {
      const boxes: { i: number; x: number; y: number; width: number; height: number }[] = [];
      for (const p of parts) {
        const b = (await p.count()) > 0 && (await p.isVisible()) ? await p.boundingBox() : null;
        if (b !== null) boxes.push({ ...b, i: parts.indexOf(p) });
      }
      return boxes.flatMap((a, i) =>
        boxes
          .slice(i + 1)
          .filter(
            (b) =>
              a.x + a.width > b.x + 1 &&
              b.x + b.width > a.x + 1 &&
              a.y + a.height > b.y + 1 &&
              b.y + b.height > a.y + 1,
          )
          .map((b) => `${String(a.i)} over ${String(b.i)}`),
      );
    };
    await expect.poll(over, where).toEqual([]);
  };
  for (const { width, height } of SIZES) {
    await page.setViewportSize({ width, height });
    await clear(String(width));
    await page.screenshot({ path: `${SCREENS}/ghost-real-${String(width)}.png` });
  }
  // With a panel open there is less room beside the figures.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page
    .locator(".rail")
    .getByRole("button", { name: /^Rules/ })
    .click();
  await clear("1440 with Rules");
  await page.screenshot({ path: `${SCREENS}/ghost-real-rules.png` });
});

test("V9: the ghost in 3D, and in light and dark at every size", async ({ page }) => {
  test.setTimeout(240_000);
  const proposal = await proposed(page);
  const id = (await asTheCoreSays(page, proposal)).changes[0]?.element.id ?? "";
  for (const { width, height } of SIZES) {
    await page.setViewportSize({ width, height });
    for (const theme of ["Light", "Dark"] as const) {
      await newTheme(page, theme);
      await expect(bar(page)).toBeVisible();
      await expect(page.locator(`[data-ghost-word="${id}"]`).first()).toBeVisible();
      await wordsClear(page);
      // The ghost itself is seen above the figures, at least by half.
      const [ghost, box] = [await ghosts(page).boundingBox(), await bar(page).boundingBox()];
      const seen = ((box?.y ?? 0) - (ghost?.y ?? 0)) / (ghost?.height ?? 1);
      expect(seen, `${String(width)} ${theme}`).toBeGreaterThan(0.5);
      const inside = await bar(page).evaluate((e) => e.scrollWidth <= e.clientWidth);
      expect(inside, `${String(width)} ${theme}`).toBe(true);
      await page.screenshot({ path: `${SCREENS}/ghost-${String(width)}-${theme}.png` });
    }
  }
  // On a phone the question before Keep, and both its buttons, are in sight with the proposal.
  await bar(page).getByRole("button", { name: /^Keep/ }).click();
  const asks = chat(page).getByRole("alertdialog");
  await expect(asks.getByRole("button", { name: "Keep it all the same" })).toBeInViewport({
    ratio: 1,
  });
  await expect(asks).toBeInViewport({ ratio: 1 });
  await expect(bar(page).getByRole("heading")).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: `${SCREENS}/ghost-390-question.png` });
  await asks.getByRole("button", { name: "Cancel" }).click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: /^View: / }).click();
  await page.getByRole("menuitemradio", { name: "3D", exact: true }).click();
  await expect(page.locator("[data-view3d]")).toHaveAttribute("data-ghosts", id);
  await expect(page.locator(`[data-view3d] [data-ghost-word="${id}"]`)).toBeVisible();
  await wordsClear(page, "[data-view3d]");
  await page.screenshot({ path: `${SCREENS}/ghost-3d.png` });
  const found = await new AxeBuilder({ page }).include(".chat").analyze();
  expect(found.violations.map((v) => v.id)).toEqual([]);
});

test("B0.26: without a bye-law the chat leads to the Rules, where one is chosen", async ({
  page,
}) => {
  await openNew(page, "plot");
  await field(page).fill("Two towers on this site, please");
  await field(page).press("Enter");
  await expect(chat(page).getByRole("alert")).toContainText("No bye-law governs this project yet");
  await button(page, "Choose the bye-law").click();
  await expect(page.locator('[data-shelf="rules"]')).toBeVisible();
  // Pressed again, it does not put the Rules away.
  await button(page, "Choose the bye-law").click();
  await expect(page.locator('[data-shelf="rules"]')).toBeVisible();
  // Another message has no such way beside it.
  await field(page).fill("a".repeat(20_001));
  await button(page, "Send").click();
  await expect(chat(page).getByRole("alert")).toContainText("longer than");
  await expect(button(page, "Choose the bye-law")).toHaveCount(0);
});

test("B0.26: an option is seen above the chat, compared with its figures, kept and taken back", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await openNew(page, "plot", true);
  const count = async () => (await ask<unknown[]>(page, "children", { id: "site" })).length;
  await button(page, "Open the chat").click();
  await button(page, "Massing options").click();
  await button(page, "Make the options").click();
  const run = chat(page).locator("[data-run]");
  await expect(run).toHaveAttribute("data-state", "waiting", { timeout: 120_000 });

  // F25: every row of the table down to the height is in sight, above the chat.
  await button(page, "Compare side by side").click();
  const table = page.locator(".dock-compare");
  for (const row of ["Rules", "Ground coverage", "Built-up area", "Height"])
    await expect(table.locator(`[data-row="${row}"]`), row).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: `${SCREENS}/chat-compare-figures.png` });
  await button(page, "Show on the plan").click();

  // F24: the option asked for is seen above the chat, and its button stays in reach.
  const show = chat(page)
    .locator("[data-option-of]")
    .nth(1)
    .getByRole("button", { name: /^Show on the drawing/ });
  await show.click();
  await expect(show).toHaveAttribute("aria-pressed", "true");
  await expect(show).toBeInViewport({ ratio: 1 });
  const top = async (l: ReturnType<typeof chat>) => (await l.boundingBox())?.y ?? 0;
  await expect.poll(async () => (await top(chat(page))) / 900).toBeGreaterThan(0.55);
  await page.screenshot({ path: `${SCREENS}/chat-option-shown.png` });

  // F31, F32: after Keep the chat says where one is, and one press takes it back.
  await chat(page)
    .locator("[data-option-of]")
    .nth(1)
    .getByRole("button", { name: /^Keep / })
    .click();
  // The question comes into sight by itself, in the low chat too.
  const sure = button(page, "Keep it all the same");
  const back = button(page, "Go back to the earlier option");
  await expect(sure.or(back)).toBeInViewport({ ratio: 1, timeout: 30_000 });
  if (await sure.isVisible()) await sure.click();
  await expect.poll(() => count().catch(() => -1), { timeout: 30_000 }).toBeGreaterThan(0);
  await expect(back).toBeVisible();
  await expect(chat(page)).toContainText("You are on the option you kept");
  await page.screenshot({ path: `${SCREENS}/chat-kept.png` });
  await back.click();
  await expect.poll(() => count().catch(() => -1), { timeout: 30_000 }).toBe(0);
  await expect(run).toHaveAttribute("data-state", "waiting");
});
