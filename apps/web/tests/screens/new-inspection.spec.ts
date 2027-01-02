/**
 * B0.24 V3, V4, V6 and V7 on the screen that was built (D-210). They were written for the three
 * prototypes; here the same requirements (R3 to R6, R8 to R11) are asked of every panel, bar,
 * list and state of the application itself.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ask, clickAt, openPrepared, screenOf, shown } from "../canvas.js";
import { box, discipline, openNew, panel, parameters, useOwnSheet } from "../new-screen.js";
import { linkReady } from "../session.js";
import { newTheme, SCREENS, toNewScreen } from "../workspace.js";

const PANELS = [
  "Site",
  "Views",
  "Layers",
  "Elements",
  "Rooms",
  "Rules",
  "Issues",
  "Reports",
  "Library",
  "Activity",
];
const TABS = [
  "Site",
  "Concept",
  "Architecture",
  "Structure",
  "Mechanical",
  "Electrical",
  "Plumbing and Fire",
  "Annotate",
  "Analyze",
  "Render",
  "View",
  "Manage",
];
const SETTINGS = "Settings, theme, help and account";
const chat = (page: Page) => page.locator(".chat");
const chatButton = (page: Page, name: string) =>
  chat(page).getByRole("button", { name, exact: true }).first();
const history = async (page: Page) =>
  (await ask<unknown[]>(page, "history", { from: 1, limit: 1000 })).length;

/** What is wrong with the whole screen as it stands: parts over each other or outside the window,
 * and words that are cut without being told in full on hover. The drawing lies under all of it. */
const clashes = (page: Page) =>
  page.evaluate(() => {
    const said: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > innerWidth || root.scrollHeight > innerHeight || scrollX + scrollY > 0)
      said.push("the page scrolls");
    const parts = [
      ".top-row",
      ".tools-row",
      ".rail",
      ".foot",
      '[data-panel="left"]',
      '[data-panel="parameters"]',
      ".chat",
    ]
      .map((s) => ({ s, e: document.querySelector(s) }))
      .filter(({ e }) => e !== null && e.getClientRects().length > 0)
      .map(({ s, e }) => ({ s, e, r: (e as Element).getBoundingClientRect() }));
    parts.forEach(({ s, e, r }, i) => {
      if (
        r.left < -0.5 ||
        r.top < -0.5 ||
        r.right > innerWidth + 0.5 ||
        r.bottom > innerHeight + 0.5
      )
        said.push(`${s} is outside the window`);
      for (const o of parts.slice(i + 1)) {
        const x = Math.min(r.right, o.r.right) - Math.max(r.left, o.r.left);
        const y = Math.min(r.bottom, o.r.bottom) - Math.max(r.top, o.r.top);
        if (x > 1 && y > 1) said.push(`${s} and ${o.s} lie over each other`);
      }
      for (const t of (e as Element).querySelectorAll<HTMLElement>("*")) {
        if (t.getClientRects().length === 0 || t.closest("svg, [aria-hidden='true']") !== null)
          continue;
        const own = [...t.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim() !== "");
        const style = getComputedStyle(t);
        if (!own || style.overflowX === "visible" || t.scrollWidth <= t.clientWidth + 1) continue;
        if (style.overflowX === "auto" || style.overflowX === "scroll") continue;
        // Shortened with its whole words told on hover and to a screen reader.
        if (t.closest("[title], [aria-label], [aria-description]") !== null) continue;
        said.push(`cut in ${s}: ${t.textContent.trim().slice(0, 60)}`);
      }
    });
    return said;
  });

const share = (page: Page) =>
  page.locator(".windows").evaluate((e) => {
    const r = e.getBoundingClientRect();
    return (r.width * r.height) / (innerWidth * innerHeight);
  });

for (const { width, height, tools, folded } of [
  // D-196 item 11 and R17: 80% with the row of tools and 85% without, at this size.
  { width: 1440, height: 900, tools: 0.8, folded: 0.85 },
  // The bars keep their height, so a smaller window leaves the drawing a smaller share.
  { width: 1280, height: 800, tools: 0.75, folded: 0.8 },
  { width: 1024, height: 768, tools: 0.75, folded: 0.8 },
]) {
  test(`V3: room for the model, and nothing over anything, at ${String(width)} by ${String(height)}`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openPrepared(page, "grid-rooms");
    await toNewScreen(page);
    await linkReady(page);
    await page.setViewportSize({ width, height });
    await expect.poll(async () => (await page.locator(".foot").boundingBox())?.width).toBe(width);
    // R3: a project opens with no panel standing open.
    await expect(page.locator(".side-panel:visible")).toHaveCount(0);
    await expect(chatButton(page, "Open the chat")).toBeVisible();
    expect.soft(await share(page), "with the tools").toBeGreaterThanOrEqual(tools);
    expect.soft(await clashes(page), "all folded").toEqual([]);
    await page.keyboard.press("F4");
    await expect(page.locator(".tools-row")).toHaveCount(0);
    expect.soft(await share(page), "tools folded").toBeGreaterThanOrEqual(folded);
    expect.soft(await clashes(page), "tools folded").toEqual([]);
    await page.keyboard.press("F4");
    await expect(page.locator(".tools-row")).toBeVisible();

    const plan = await page.locator("[data-plan]").boundingBox();
    for (const talk of ["folded", "open"]) {
      if (talk === "open") await chatButton(page, "Open the chat").click();
      for (const chosen of [false, true]) {
        if (chosen) {
          await clickAt(page, [18, 23]);
          await expect(parameters(page)).toBeVisible();
        }
        for (const name of PANELS) {
          const at = `${name}, chat ${talk}${chosen ? ", an element chosen" : ""}`;
          await box(page, name).click();
          await expect(panel(page)).toHaveAttribute("aria-label", name);
          await expect(panel(page)).toBeVisible();
          expect.soft(await clashes(page), at).toEqual([]);
          if (chosen)
            await page.screenshot({
              path: `${SCREENS}/whole-${String(width)}-${talk}-${name.toLowerCase()}.png`,
            });
          await box(page, name).click();
          await expect(panel(page)).toBeHidden();
        }
        if (chosen) {
          await page.keyboard.press("Escape");
          await page.locator("[data-plan]").first().focus();
          await page.keyboard.press("Escape");
          await expect(parameters(page)).toBeHidden();
        }
      }
    }
    // R6: after all of it the drawing stands where it stood.
    expect(await page.locator("[data-plan]").boundingBox()).toEqual(plan);
  });
}

test("V4: a panel opens by click and by key, never by hover, and stays while a person draws", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openNew(page, "grid-rooms");
  const before = await history(page);
  for (const name of PANELS) {
    const at = box(page, name);
    // Its name stands under its sign. Hover opens nothing, however long the pointer rests.
    await expect(at).toHaveText(name);
    await at.hover();
    await page.waitForTimeout(400);
    await expect(panel(page), name).toBeHidden();
    for (const key of ["Enter", "Space"]) {
      await at.focus();
      await page.keyboard.press(key);
      await expect(panel(page), `${name} by ${key}`).toBeVisible();
      await expect(at).toHaveAttribute("aria-expanded", "true");
      await page.keyboard.press("Escape");
      await expect(panel(page), `${name} by Escape`).toBeHidden();
      await expect(at).toBeFocused();
    }
    await at.click();
    await expect(panel(page)).toBeVisible();
    // D-210: a press on the drawing leaves the panel open: a person draws and reads beside it.
    const free = await screenOf(page, [40, 38]);
    await page.mouse.click(free.x, free.y);
    await expect(panel(page), `${name} while drawing`).toBeVisible();
    await panel(page)
      .getByRole("button", { name: `Close ${name}` })
      .click();
    await expect(panel(page), `${name} by its cross`).toBeHidden();
  }
  // Looking at the panels changes nothing in the project.
  expect(await history(page)).toBe(before);
});

test.describe("by the finger", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 820, height: 1180 } });
  test("V4: each panel and the chat open and fold by touch", async ({ page }) => {
    await openNew(page, "grid-rooms");
    await page.setViewportSize({ width: 820, height: 1180 });
    for (const name of PANELS) {
      await box(page, name).tap();
      await expect(panel(page)).toHaveAttribute("aria-label", name);
      await expect(panel(page)).toBeVisible();
      expect.soft(await clashes(page), name).toEqual([]);
      await panel(page)
        .getByRole("button", { name: `Close ${name}` })
        .tap();
      await expect(panel(page)).toBeHidden();
    }
    await chatButton(page, "Open the chat").tap();
    await expect(chatButton(page, "Fold the chat")).toBeVisible();
    await chatButton(page, "Fold the chat").tap();
    await expect(chatButton(page, "Open the chat")).toBeVisible();
  });
});

/** While a tool speaks the folded chat is its sign alone; either opens it. */
const opener = (page: Page) =>
  chat(page)
    .getByRole("button", { name: /^(Open the chat|Arcazar AI)$/ })
    .first();

test("V4: the chat folds with one button, by key too, and a run stays in sight with its Stop", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await openNew(page, "plot");
  await useOwnSheet(page, "TEST-A");
  await box(page, "Rules").click();
  const line = page.locator("[data-run-line]");
  await opener(page).focus();
  await page.keyboard.press("Enter");
  await expect(chatButton(page, "Fold the chat")).toBeVisible();
  // Nothing is heard of the work until it was looked at folded.
  let go: () => void = () => undefined;
  const held = new Promise<void>((done) => {
    go = done;
  });
  await page.route("**/agent-runs/**", async (route) => {
    if (route.request().method() === "GET") await held;
    await route.continue();
  });
  await chatButton(page, "Massing options").click();
  await chatButton(page, "Make the options").click();
  await chatButton(page, "Fold the chat").click();
  await expect(line).toBeVisible();
  await expect(line.getByRole("button", { name: "Stop" })).toBeVisible();
  expect(await clashes(page)).toEqual([]);
  await page.screenshot({ path: `${SCREENS}/whole-run-folded.png` });
  go();
  await page.unroute("**/agent-runs/**");
  await expect(line).toHaveAttribute("data-run-line", "waiting", { timeout: 120_000 });
  // A waiting proposal is answered from the folded chat, or looked at in the open one.
  const offer = page.getByRole("region", { name: "Proposal" });
  for (const name of [/^Keep/, /^Discard/, /^Look$/])
    await expect(offer.getByRole("button", { name })).toBeVisible();
  await page.screenshot({ path: `${SCREENS}/whole-proposal-folded.png` });
  await newTheme(page, "Dark");
  await expect(offer).toBeVisible();
  await page.screenshot({ path: `${SCREENS}/whole-proposal-folded-dark.png` });
  await offer.getByRole("button", { name: "Look" }).click();
  await expect(chat(page).getByRole("button", { name: /^Keep/ }).first()).toBeVisible();
});

test("V4: Stop on the folded chat ends the work", async ({ page }) => {
  test.setTimeout(150_000);
  await openNew(page, "plot");
  await useOwnSheet(page, "TEST-A");
  await opener(page).click();
  await chatButton(page, "Massing options").click();
  await chatButton(page, "Make the options").click();
  await chatButton(page, "Fold the chat").click();
  await page.locator("[data-run-line]").getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.locator("[data-run-line]")).toBeHidden({ timeout: 60_000 });
  await opener(page).click();
  await expect(chat(page).locator("[data-run]")).toHaveAttribute("data-state", "stopped");
});

/** The contrast of a control as it is painted now: its words or its sign against what lies
 * behind it, each colour laid over the one below. */
const contrastOf = (page: Page) =>
  page.evaluate(() => {
    const e = document.querySelector("[data-look-at]");
    if (e === null) return null;
    const paint = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (paint === null) throw new Error("no canvas");
    const layers: string[] = [];
    for (let at: Element | null = e; at !== null; at = at.parentElement)
      layers.push(getComputedStyle(at).backgroundColor);
    const seen = (over: string[]) => {
      paint.clearRect(0, 0, 1, 1);
      paint.fillStyle = "#fff";
      paint.fillRect(0, 0, 1, 1);
      for (const c of over) {
        paint.fillStyle = c;
        paint.fillRect(0, 0, 1, 1);
      }
      const [r = 0, g = 0, b = 0] = [...paint.getImageData(0, 0, 1, 1).data].map((v) => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const behind = layers.reverse();
    const [back, front] = [seen(behind), seen([...behind, getComputedStyle(e).color])];
    const words = e.textContent.trim() !== "";
    const ratio = (Math.max(back, front) + 0.05) / (Math.min(back, front) + 0.05);
    const s = getComputedStyle(e);
    const marked =
      (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== "none";
    return { ratio, least: words ? 4.5 : 3, marked };
  });

/** The controls in sight that can be pressed, one after another, each marked while it is looked at. */
async function eachControl(page: Page, where: string, look: (name: string) => Promise<void>) {
  const all = page.locator(`${where} button:visible`);
  const seen = new Set<string>();
  for (let i = 0; i < (await all.count()); i++) {
    const e = all.nth(i);
    const about = await e.evaluate((b) => ({
      name: (b.getAttribute("aria-label") ?? b.textContent).trim(),
      kind: `${b.getAttribute("class") ?? ""}|${b.getAttribute("aria-pressed") ?? ""}|${b.getAttribute("aria-disabled") ?? ""}`,
      sign: b.textContent.trim() === "",
    }));
    // The same part twice, such as the rows of a list, is looked at once; a lone sign always.
    if (!about.sign && seen.has(about.kind)) continue;
    seen.add(about.kind);
    await e.evaluate((b) => {
      document.querySelector("[data-look-at]")?.removeAttribute("data-look-at");
      b.setAttribute("data-look-at", b.textContent.trim() === "" ? "sign" : "words");
    });
    await look(about.name);
  }
}

for (const theme of ["Light", "Dark"] as const) {
  test(`V6: each control is read and named under the pointer, in focus and pressed, ${theme.toLowerCase()}`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openNew(page, "grid-rooms");
    await newTheme(page, theme);
    const wrong: string[] = [];
    const at = page.locator("[data-look-at]");
    const tip = page.getByRole("tooltip");
    const look = (place: string) => async (name: string) => {
      const said = `${place}: ${name}`;
      const read = async (state: string) => {
        // The colours it comes to rest in, not one on the way there (B1.31 R25, the failure of
        // 2027-01-01: Structure in focus, 4.08 while its ground was still fading).
        await at.evaluate((e) =>
          Promise.all(
            document
              .getAnimations()
              .filter((a) => a instanceof CSSTransition)
              .filter((a) => (a.effect as KeyframeEffect).target?.contains(e))
              .map((a) => a.finished.catch(() => undefined)),
          ),
        );
        const c = await contrastOf(page);
        // A grey tool that is planned or not possible now is exempt, as in WCAG 1.4.3; its
        // reason stands in the words beside it, which are measured by axe below.
        const grey = (await at.getAttribute("aria-disabled")) === "true";
        if (c !== null && !grey && c.ratio < c.least)
          wrong.push(`${said}, ${state}: contrast ${c.ratio.toFixed(2)}`);
        return c;
      };
      const sign = (await at.getAttribute("data-look-at")) === "sign";
      // No words may be left over from the control before it.
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      });
      await page.mouse.move(0, 0);
      await at.scrollIntoViewIfNeeded();
      await expect(tip).toBeHidden();
      await at.hover({ force: true });
      if (sign && !(await tip.isVisible())) wrong.push(`${said}: no name on hover`);
      await page.waitForTimeout(160);
      await read("under the pointer");
      await page.mouse.down();
      await read("pressed");
      // Let go beside it: a press that is taken back does nothing.
      await page.mouse.move(720, 899);
      await page.mouse.up();
      await page.mouse.move(719, 899);
      // The press gave it the focus: taken away, so that the keyboard brings it anew.
      await at.evaluate((b) => {
        (b as HTMLElement).blur();
      });
      await page.keyboard.press("Shift");
      await at.focus();
      if (sign && !(await tip.isVisible())) wrong.push(`${said}: no name in focus`);
      const c = await read("in focus");
      if (c?.marked === false) wrong.push(`${said}: focus is not shown`);
    };
    await eachControl(page, ".top-row", look("top row"));
    await eachControl(page, ".rail", look("left edge"));
    await eachControl(page, ".foot", look("foot"));
    for (const tab of TABS) {
      await discipline(page, tab);
      await eachControl(page, ".tools-row", look(tab));
    }
    await clickAt(page, [18, 23]);
    await expect(parameters(page)).toBeVisible();
    await eachControl(page, '[data-panel="parameters"]', look("Parameters"));
    for (const name of PANELS) {
      await box(page, name).click();
      await expect(panel(page)).toBeVisible();
      await eachControl(page, '[data-panel="left"]', look(name));
      await box(page, name).click();
    }
    await chatButton(page, "Open the chat").click();
    await eachControl(page, ".chat", look("chat"));
    expect(wrong).toEqual([]);
  });

  test(`V6: no words under 11 px, and each reads, ${theme.toLowerCase()}`, async ({ page }) => {
    test.setTimeout(150_000);
    await openNew(page, "grid-rooms");
    await newTheme(page, theme);
    const small = () =>
      page.evaluate(() => {
        const said = new Set<string>();
        for (const e of document.querySelectorAll<HTMLElement>(
          ".top-row *, .tools-row *, .rail *, .foot *, .side-panel *, .chat *, .placed *, [role=tooltip]",
        )) {
          const own = [...e.childNodes].some(
            (n) => n.nodeType === 3 && n.textContent?.trim() !== "",
          );
          if (!own || e.getClientRects().length === 0) continue;
          const px = parseFloat(getComputedStyle(e).fontSize);
          if (px < 11) said.add(`${e.textContent.trim().slice(0, 40)}: ${String(px)} px`);
        }
        return [...said];
      });
    const reads = async (at: string) => {
      expect.soft(await small(), at).toEqual([]);
      await page.mouse.move(720, 450);
      const found = await new AxeBuilder({ page })
        .exclude("[data-plan]")
        .withRules(["color-contrast", "button-name", "label", "aria-allowed-attr"])
        .analyze();
      expect
        .soft(
          found.violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.html}`)),
          at,
        )
        .toEqual([]);
    };
    for (const tab of TABS) {
      await discipline(page, tab);
      expect.soft(await small(), tab).toEqual([]);
    }
    await clickAt(page, [18, 23]);
    await expect(parameters(page)).toBeVisible();
    await page.screenshot({ path: `${SCREENS}/whole-parameters-${theme.toLowerCase()}.png` });
    for (const name of PANELS) {
      await box(page, name).click();
      await expect(panel(page)).toBeVisible();
      await reads(name);
      await box(page, name).click();
    }
    for (const opener of [/^Project and file/, /^View: /, SETTINGS]) {
      await page.getByRole("button", { name: opener }).click();
      await reads(String(opener));
      await page.keyboard.press("Escape");
    }
    await chatButton(page, "Open the chat").click();
    await reads("chat");
    await page.screenshot({ path: `${SCREENS}/whole-chat-${theme.toLowerCase()}.png` });
  });
}

/** The answers of the server for a panel, held, refused or let through. */
const LISTS = /\/api\/v1\/projects\/[^/]+\/(elements|issues|reports|agent-work)(\?.*)?$/;

test("V6: every panel with nothing in it says so, light and dark", async ({ page }) => {
  await openNew(page, "empty");
  for (const theme of ["Light", "Dark"] as const) {
    await newTheme(page, theme);
    for (const name of PANELS) {
      await box(page, name).click();
      const body = panel(page).locator(".shelf-body:not([hidden])");
      await expect(body, name).not.toBeEmpty();
      await expect(body, name).not.toContainText(/Reading|Loading/);
      if (name === "Rules") await expect(body).toContainText("Set the site's pin first");
      expect((await body.innerText()).trim().length, name).toBeGreaterThan(20);
      expect.soft(await clashes(page), name).toEqual([]);
      await page.screenshot({
        path: `${SCREENS}/state-empty-${name.toLowerCase()}-${theme.toLowerCase()}.png`,
      });
      await box(page, name).click();
    }
  }
});

test("V6: a list that is on its way, and one that cannot be had, are each said", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await openNew(page, "programme");
  let answer: "hold" | "fail" = "hold";
  const waiting: (() => void)[] = [];
  await page.route(LISTS, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    if (answer === "hold") await new Promise<void>((done) => waiting.push(done));
    return route.fulfill({
      status: 503,
      json: { error: { code: "server.unavailable", message: "The store does not answer." } },
    });
  });
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
  for (const kind of ["loading", "failed"] as const) {
    for (const theme of ["Light", "Dark"] as const) {
      await newTheme(page, theme);
      for (const name of ["Elements", "Issues", "Reports"]) {
        await box(page, name).click();
        const body = panel(page).locator(".shelf-body:not([hidden])");
        if (kind === "failed" && name !== "Issues")
          await expect(body, name).toContainText(
            `The ${name.toLowerCase()} cannot be read just now. Your design is kept.`,
            { timeout: 20_000 },
          );
        if (kind === "failed")
          await expect(body.locator('[role="alert"], [role="status"]').first(), name).toBeVisible({
            timeout: 20_000,
          });
        else await expect(body, name).toContainText(/Loading|Reading|Looking|Not looked at/);
        expect.soft(await clashes(page), `${name}, ${kind}`).toEqual([]);
        await page.screenshot({
          path: `${SCREENS}/state-${kind}-${name.toLowerCase()}-${theme.toLowerCase()}.png`,
        });
        await box(page, name).click();
      }
    }
    answer = "fail";
    waiting.splice(0).forEach((done) => {
      done();
    });
  }
  await page.unroute(LISTS);
  // Said with what failed and what to do; Try again reads the list.
  for (const [name, words] of [
    ["Elements", "The elements cannot be read just now. Your design is kept."],
    ["Reports", "The reports cannot be read just now. Your design is kept."],
  ] as const) {
    await box(page, name).click();
    const body = panel(page).locator(".shelf-body:not([hidden])");
    await body.getByRole("button", { name: "Try again" }).click();
    await expect(body, name).not.toContainText(words);
    await expect(body, name).toContainText(name === "Reports" ? "No report yet" : "House");
    await box(page, name).click();
  }
});

test("V6: a panel that stops working says so, and offers to report it", async ({ page }) => {
  await openNew(page, "programme");
  await page.evaluate(() => {
    sessionStorage.setItem(
      "arcazar.plant",
      "web.rules.panel,web.issues.panel,web.reports.panel,web.programme.panel,web.elements.table,web.chat.panel",
    );
  });
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
  for (const theme of ["Light", "Dark"] as const) {
    await newTheme(page, theme);
    for (const name of ["Rules", "Issues", "Reports", "Rooms", "Elements"]) {
      await box(page, name).click();
      const fault = panel(page).locator(".shelf-body:not([hidden]) [data-fault]").first();
      await expect(fault, name).toContainText("stopped working");
      await expect(fault.getByRole("button", { name: "Report" }), name).toBeVisible();
      expect.soft(await clashes(page), name).toEqual([]);
      await page.screenshot({
        path: `${SCREENS}/state-stopped-${name.toLowerCase()}-${theme.toLowerCase()}.png`,
      });
      await box(page, name).click();
    }
  }
  // Once its cause is gone, Try again brings each panel back.
  await page.evaluate(() => {
    sessionStorage.removeItem("arcazar.plant");
  });
  for (const name of ["Rules", "Issues", "Reports", "Rooms", "Elements"]) {
    await box(page, name).click();
    const fault = panel(page).locator(".shelf-body:not([hidden]) [data-fault]");
    await expect(fault.first(), name).toContainText("Your design is kept, and the rest works on.");
    await fault.first().getByRole("button", { name: "Try again" }).click();
    await expect(fault, name).toHaveCount(0);
    await box(page, name).click();
  }
});

test("V7: the words are real, and each figure is the core's own", async ({ page }) => {
  test.setTimeout(150_000);
  await openNew(page, "programme");
  // The plan's own name for the frame of a drawing sheet, an ordinary drawing term (D-210).
  const words = async (at: string) => {
    const all = (await page.locator("body").innerText()).replace(/title blocks?/gi, "");
    expect.soft(all.match(/\b(lorem|ipsum|todo|fixme|tbd|xxx|dummy|blocks?)\b/gi), at).toBeNull();
    expect.soft(all.match(/\b(undefined|null|NaN|\[object)/g), at).toBeNull();
  };
  for (const tab of TABS) {
    await discipline(page, tab);
    await words(tab);
  }
  for (const name of PANELS) {
    await box(page, name).click();
    // The templates of a programme come last, and their names are words too.
    if (name === "Rooms")
      await expect(panel(page).locator("option", { hasText: /^School/ })).toHaveCount(1);
    await words(name);
    await box(page, name).click();
  }
  await chatButton(page, "Open the chat").click();
  await words("chat");
  await chatButton(page, "Fold the chat").click();

  const totals = await ask<Record<string, number>>(page, "site_totals");
  const [ratio, cover] = [totals.far_achieved ?? NaN, totals.ground_coverage ?? NaN];
  expect(ratio).toBeGreaterThan(0);
  expect(cover).toBeGreaterThan(0);
  await expect(page.locator('[data-foot="far"] b')).toHaveText(shown(ratio, 2));
  await expect(page.locator('[data-foot="coverage"] b')).toHaveText(shown(cover, 2));
  await box(page, "Rules").click();
  await expect(panel(page)).toContainText(shown(ratio, 2));
  await expect(panel(page)).toContainText(shown(totals.built_up_area ?? NaN, 2));
});
