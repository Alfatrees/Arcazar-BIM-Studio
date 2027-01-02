/**
 * B0.9 checks V13, V25, V33 and V34: the self-audit on the screen. The harness plants the faults
 * of the specification's section 8 in a project of a throw-away database (`/dev/planted`), as the
 * server's own tests do; everything after that is done with the controls on the screen.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { apply, ask, openPrepared } from "../canvas.js";
import { attachSheet, keepAnOption } from "../rule-sheet.js";
import { inStep, signIn, signInPage, type Person } from "../session.js";
import { keepInside } from "../site.js";
import { chooseTheme, SCREENS } from "../workspace.js";

/** The element A1 of the base project: 20 by 20 m, two floors. */
const A1 = "0193d0000000700080000000000000b1";
interface A1Answer {
  parameters: { floors: number };
  values: { footprint_area: number };
}
const panel = (page: Page) => page.locator('[data-panel="issues"]');
const badge = (page: Page) => page.locator('[data-control="top-bar.top-bar.issues"]');
const button = (within: Locator, name: string) => within.getByRole("button", { name, exact: true });

async function openPlanted(
  page: Page,
  faults: number[],
  checks = false,
): Promise<Person & { project: string }> {
  await keepInside(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const who = await signIn(page.request);
  await signInPage(page, who);
  const answer = await page.request.post("/dev/planted", {
    headers: who.headers,
    data: { faults, checks },
    timeout: 90_000,
  });
  expect(answer.status(), await answer.text()).toBe(200);
  const { project } = (await answer.json()) as { project: string };
  await page.goto(`/projects/${project}`);
  return { ...who, project };
}

async function plantOnScreen(page: Page, part: string): Promise<void> {
  await page.evaluate((p) => {
    sessionStorage.setItem("arcazar.plant", p);
  }, part);
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
}

async function axe(page: Page, where: string): Promise<string[]> {
  const found = await new AxeBuilder({ page }).include(where).analyze();
  return found.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" ")}`);
}

test("V13: badge, message, list, detail, repair, log and ready list, in three themes", async ({
  page,
}) => {
  test.setTimeout(150_000);
  // Fault 12: a verified value of the bye-law changed; fault 9: a wrong total in the elements
  // table. Both open, and both can be repaired.
  await openPlanted(page, [12, 9]);
  await page.locator("[data-plan][data-ready]").waitFor();
  // No count while nothing is open (R25).
  await expect(badge(page)).toHaveText(/^Issues\s*$/);
  await badge(page).click();
  await expect(panel(page)).toContainText("Not looked at yet");
  await button(panel(page), "Look now").click();
  await expect(badge(page)).toHaveText(/Issues\s+2/, { timeout: 30_000 });
  await expect(page.locator('[data-bar="status"]')).toContainText(
    "2 new issues. Open Issues to see them.",
  );
  const rows = panel(page).getByRole("list", { name: "Open issues" }).getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await page.screenshot({ path: `${SCREENS}/issues-list.png` });

  // By the keyboard alone: the issue opened, its repair asked for, read and kept.
  const row = rows.filter({ hasText: "The elements table does not show" }).getByRole("button");
  await row.focus();
  await page.keyboard.press("Enter");
  // The row is gone; the keyboard goes on from the issue's heading, and Tab to what can be done.
  await expect(panel(page).locator("[data-issue] h3")).toBeFocused();
  const one = panel(page).locator("[data-issue]");
  await expect(one).toContainText("900");
  await expect(one).toContainText("800");
  await page.keyboard.press("Tab");
  await expect(button(one, "Fix and report")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(one.locator("[data-repair-words]")).toBeVisible({ timeout: 30_000 });
  await expect(one).toContainText("Nothing changes until you keep it.");
  await page.screenshot({ path: `${SCREENS}/issues-repair.png` });
  for (const theme of ["Dark", "Light", "Wireframe"] as const) {
    await chooseTheme(page, theme);
    expect(await axe(page, '[data-panel="issues"]')).toEqual([]);
  }
  await one.getByRole("heading").focus();
  await page.keyboard.press("Tab");
  await expect(button(one, "Keep")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(badge(page)).toHaveText(/Issues\s+1/, { timeout: 30_000 });
  await expect(one).toHaveAttribute("data-state", "fixed");
  await expect(one.getByRole("heading")).toBeFocused();

  // The log says what was kept, and the ready list names what is still open, with its source.
  await panel(page).getByRole("tab", { name: "Repairs" }).click();
  await expect(panel(page).locator('[data-repair-state="kept"]')).toHaveCount(1);
  // The counts are shown (R16): two found, one of them fixed.
  await expect(panel(page).locator("[data-issue-counts]")).toHaveText(
    /^Found 2, fixed 1, 1 at the first try\. Opened again: 0\. Time to fix, on average: \d+ (second|minute)s?\.$/,
  );
  await page.screenshot({ path: `${SCREENS}/issues-repairs.png` });
  await panel(page).getByRole("tab", { name: "Ready to submit" }).click();
  await expect(panel(page).locator("[data-ready]")).toHaveCount(3);
  await expect(panel(page)).not.toContainText(/\bcompliant\b|\bapproved\b/i);
  await page.screenshot({ path: `${SCREENS}/issues-ready.png` });
  expect(await axe(page, '[data-panel="issues"]')).toEqual([]);

  // Dismissed with a reason, it no longer counts, and it can be opened again.
  const views = panel(page).getByRole("tablist", { name: "Issues panel" });
  await views.getByRole("tab", { name: "Issues", exact: true }).click();
  await rows.first().getByRole("button").click();
  await button(one, "Dismiss").click();
  await expect(button(one, "Dismiss it")).toHaveAttribute("aria-disabled", "true");
  await one.getByLabel("Why is this no fault?").fill("Agreed with the client.");
  await button(one, "Dismiss it").click();
  await expect(badge(page)).toHaveText(/^Issues\s*$/);
  await button(one, "Open again").click();
  await expect(badge(page)).toHaveText(/Issues\s+1/);
});

test("V13: by touch every control of the issues is 44 px or more", async ({ browser }) => {
  test.setTimeout(90_000);
  const context = await browser.newContext({ hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await openPlanted(page, [12]);
  await page.locator("[data-plan][data-ready]").waitFor();
  await badge(page).tap();
  await button(panel(page), "Look now").tap();
  await panel(page).locator("[data-issue-row]").first().tap({ timeout: 30_000 });
  await expect(button(panel(page), "Fix and report")).toBeVisible();
  const small = await panel(page).evaluate((root) =>
    [...root.querySelectorAll("button, summary, input")]
      .filter((e) => e.getClientRects().length > 0)
      .map((e) => {
        // A press may reach past what is drawn, by a box around it.
        const reach = parseFloat(getComputedStyle(e, "::after").height) || 0;
        const height = Math.max(e.getBoundingClientRect().height, reach);
        return { words: `${e.className} ${e.textContent}`, height };
      })
      .filter(({ height }) => height < 43.99)
      .map(({ words, height }) => `${words}: ${String(height)}`),
  );
  expect(small).toEqual([]);
  await context.close();
});

test("V25: a broken panel, routes that answer errors, and the switch off", async ({ page }) => {
  const who = await openPrepared(page, "block");
  await badge(page).click();
  await plantOnScreen(page, "web.issues.panel");
  if (!(await panel(page).isVisible())) await badge(page).click();
  await expect(panel(page)).toContainText("This panel stopped working.");
  await expect(panel(page).locator('[data-fault="web.issues.panel_failed"]')).toBeVisible();
  await expect(button(panel(page), "Report")).toBeVisible();
  await page.screenshot({ path: `${SCREENS}/issues-panel-failed.png` });

  // The routes answer errors: one line says why, and there is no count.
  await page.route("**/api/v1/projects/*/issues", (route) =>
    route.fulfill({
      status: 503,
      json: { error: { code: "server.audit.unavailable", message: "The store does not answer." } },
    }),
  );
  await plantOnScreen(page, "");
  if (!(await panel(page).isVisible())) await badge(page).click();
  await expect(panel(page).locator('[data-fault="web.issues.unavailable"]')).toHaveText(
    /^Issues cannot be shown just now\. Your work is not affected\./,
  );
  await expect(badge(page)).toHaveText(/^Issues\s*$/);
  // The drawing, the other panels and the top bar work.
  await page.getByRole("tab", { name: "Rules", exact: true }).click();
  await expect(page.locator('[data-panel="rules"]')).toBeVisible();
  await expect(page.locator("[data-plan][data-ready]")).toBeVisible();
  expect(await ask<unknown>(page, "site_totals")).not.toBeNull();
  await page.unroute("**/api/v1/projects/*/issues");

  // Switched off for the account.
  const off = await page.request.put("/api/v1/audit/switch", {
    headers: who.headers,
    data: { on: false },
  });
  expect(off.status(), await off.text()).toBe(200);
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
  if (!(await panel(page).isVisible())) await badge(page).click();
  await expect(panel(page).locator("[data-issues-off]")).toContainText("switched off");
  await expect(badge(page)).toHaveText(/^Issues\s*$/);
});

test("V22: edits are saved while two checks of the audit fail", async ({ page }) => {
  test.setTimeout(150_000);
  // Faults 9 and 17, a check that raises and one that never ends.
  const who = await openPlanted(page, [9, 17], true);
  await page.locator("[data-plan][data-ready]").waitFor();
  await badge(page).click();
  await button(panel(page), "Look now").click();
  const running = async () => {
    const answer = await page.request.get(`/api/v1/projects/${who.project}/issues`, {
      headers: who.headers,
    });
    const list = (await answer.json()) as { audit: { last: { state: string } | null } };
    return list.audit.last?.state ?? "none";
  };
  // The look has come to the check that never ends: everything else is looked at. An edit made
  // before the elements table was held against the design rightly leaves that check not run, and
  // one issue fewer is then found (B1.31 R25, the failure of 2026-12-30).
  const hanging = async () =>
    (await (await page.request.get(`/dev/hanging/${who.project}`)).json()) as boolean;
  await expect.poll(hanging, { timeout: 30_000 }).toBe(true);
  expect(await running()).toBe("running");
  for (const name of ["Edited", "Edited twice"]) {
    await apply(page, {
      name: "object.set_parameter",
      version: 1,
      args: { id: A1, name: "name", value: name },
    });
    await inStep(page);
  }
  expect(await running(), "the edit was made while the audit looked").toBe("running");
  await expect(badge(page)).toHaveText(/Issues\s+4/, { timeout: 60_000 });
  const rows = panel(page).getByRole("list", { name: "Open issues" }).getByRole("listitem");
  await expect(rows.filter({ hasText: "One check of the self-audit could not" })).toHaveCount(2);
  await expect(rows.filter({ hasText: "The elements table does not show" })).toHaveCount(1);
});

test("V33: a project whose saved state is wrong opens again after Keep", async ({ page }) => {
  test.setTimeout(120_000);
  await openPlanted(page, [8]);
  const failed = page.locator('[data-page="failed"]');
  await expect(failed.getByRole("alert")).toBeVisible({ timeout: 30_000 });
  const row = failed
    .locator("[data-issue-row]")
    .filter({ hasText: "The saved design is not what its history gives" });
  await expect(row).toBeVisible({ timeout: 30_000 });
  await row.click();
  await page.screenshot({ path: `${SCREENS}/issues-does-not-open.png` });
  await button(failed, "Fix and report").click();
  await button(failed, "Keep").click({ timeout: 30_000 });
  await page.locator("[data-plan][data-ready]").waitFor({ timeout: 30_000 });
  // Every change is in place: the plot F2 and A1 with its two floors.
  expect((await ask<{ plot_area: number }>(page, "site_totals")).plot_area).toBeCloseTo(1200, 6);
  const a1 = await ask<A1Answer>(page, "object", { id: A1 });
  expect(a1.parameters.floors).toBe(2);
});

test("V33: a design that does not open is opened as it was one change earlier", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const { headers, project } = await openPlanted(page, [3]);
  const options = async () => {
    const answer = await page.request.get(`/api/v1/projects/${project}/options`, { headers });
    return ((await answer.json()) as { options: { id: string; last_sequence: number }[] }).options;
  };
  const before = await options();
  const failed = page.locator('[data-page="failed"]');
  const row = failed.locator("[data-issue-row]").first();
  await expect(row).toBeVisible({ timeout: 30_000 });
  await row.click();
  await expect(failed).toContainText("It cannot be repaired here");
  await button(failed, "Open the design as it was before").click();
  // Said first what is left behind; nothing has changed yet.
  await expect(failed.locator("[data-leaving]")).toContainText("stays in the option you leave");
  expect(await options()).toEqual(before);
  await page.screenshot({ path: `${SCREENS}/issues-open-earlier.png` });
  await button(failed, "Open it").click();
  await page.locator("[data-plan][data-ready]").waitFor({ timeout: 30_000 });
  const a1 = await ask<A1Answer>(page, "object", { id: A1 });
  // 20 x 20 m, before its width became zero.
  expect(a1.values.footprint_area).toBeCloseTo(400, 6);
  const after = await options();
  expect(after).toHaveLength(before.length + 1);
  for (const old of before) expect(after).toContainEqual(expect.objectContaining(old));
});

test("V34: a panel fault reported twice is one issue that names the module", async ({ page }) => {
  await openPrepared(page, "block");
  await plantOnScreen(page, "web.chat.panel");
  const ai = page.locator('[data-panel="ai"]');
  for (let i = 0; i < 2; i++) {
    await button(ai, "Report").click();
    await expect(ai).toContainText("Reported as issue 1.");
    if (i === 0) await page.reload();
  }
  await badge(page).click();
  await expect(badge(page)).toHaveText(/Issues\s+1/, { timeout: 20_000 });
  await expect(panel(page).locator("[data-issue-row]")).toHaveCount(1);
  await expect(panel(page).locator("[data-issue-row]")).toContainText("Arcazar AI stopped working");
  await panel(page).locator("[data-issue-row]").click();
  await expect(panel(page).locator("[data-issue]")).toContainText("web.chat");
});

test("V34: an agent's entry in the command line opens the issues of its run", async ({ page }) => {
  test.setTimeout(150_000);
  await openPrepared(page, "plot");
  await attachSheet(page);
  await page.keyboard.press("F2");
  const line = page.locator('[data-panel="commandLine"]');
  const links = line.getByRole("button", { name: "Issues of this run" });
  // What a person did has no link: not the plot, nor the bye-law.
  await expect(line.locator(".action-entry").first()).toBeVisible();
  await expect(links).toHaveCount(0);
  // The server audits by itself as soon as a run ends, sometimes before this page reads the list.
  // Until "Look now" is pressed the page is told that no run has been looked at.
  let looked = false;
  await page.route("**/api/v1/projects/*/issues", async (route) => {
    const answer = await route.fetch();
    if (looked || !answer.ok()) return route.fulfill({ response: answer });
    const list = (await answer.json()) as { audit: { seen: string[] } };
    return route.fulfill({
      response: answer,
      json: { ...list, audit: { ...list.audit, seen: [] } },
    });
  });
  await keepAnOption(page);
  await links.first().click();
  await expect(panel(page)).toContainText("Issues of one agent run");
  // Not said to be right before an audit has looked at it.
  await expect(panel(page)).toContainText("The last self-audit did not look at it.");
  looked = true;
  await button(panel(page), "Look now").click();
  await expect(panel(page)).toContainText("The self-audit found nothing wrong with this run.", {
    timeout: 30_000,
  });
  await page.screenshot({ path: `${SCREENS}/issues-of-a-run.png` });
  await button(panel(page), "Show all").click();
  await expect(panel(page)).not.toContainText("Issues of one agent run");
});

test("R13: an answer about the project left behind does not reach the next one", async ({
  page,
}) => {
  test.setTimeout(150_000);
  // The next project has no issue: nothing has looked at it.
  const { headers, project: next } = await openPlanted(page, []);
  const answer = await page.request.post("/dev/planted", {
    headers,
    data: { faults: [12] },
    timeout: 90_000,
  });
  const { project } = (await answer.json()) as { project: string };
  await page.goto(`/projects/${project}`);
  await page.locator("[data-plan][data-ready]").waitFor();
  await badge(page).click();
  await button(panel(page), "Look now").click();
  await expect(badge(page)).toHaveText(/Issues\s+1/, { timeout: 30_000 });
  // The answer to the next question is held back until the other project is open.
  let release = () => {};
  const held = new Promise<void>((go) => {
    release = go;
  });
  let waiting = false;
  await page.route(`**/api/v1/projects/${project}/issues`, async (route) => {
    waiting = true;
    await held;
    await route.continue();
  });
  await expect.poll(() => waiting, { timeout: 30_000 }).toBe(true);
  await page.getByRole("button", { name: "Switch project" }).click();
  await page.getByRole("menuitem", { name: /All projects/ }).click();
  await page.locator(`a[href="/projects/${next}"]`).click();
  await page.locator("[data-plan][data-ready]").waitFor();
  release();
  await page.waitForTimeout(1_000);
  await expect(badge(page)).toHaveText(/^Issues\s*$/);
  await expect(panel(page).locator("[data-issue-row]")).toHaveCount(0);
});
