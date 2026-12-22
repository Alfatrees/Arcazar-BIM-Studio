/**
 * B0.13 check V29 (R34): one person with two projects open in two tabs of one browser, editing
 * each in turn, finds in each project's history only that project's commands: on screen, on the
 * server and after a reload. Set up only through the screen.
 */
import { expect, test, type Page } from "@playwright/test";
import { annotate, label, selected, useTool } from "../canvas.js";
import { inStep, newPerson, signInByScreen } from "../session.js";

interface Entry {
  kind: string;
  command?: { name: string; args: { id?: string; shape?: { box?: unknown } } };
}

/** The identities of the boxes the entries add, in order. */
function boxesOf(entries: Entry[]): string[] {
  return entries
    .filter((e) => e.kind === "command" && e.command?.name === "sketch.add")
    .filter((e) => e.command?.args.shape?.box !== undefined)
    .map((e) => e.command?.args.id ?? "");
}

/** Every object identity a command of the entries names. */
function namedIn(entries: Entry[]): string[] {
  return entries.flatMap((e) => (e.command?.args.id === undefined ? [] : [e.command.args.id]));
}

async function openByScreen(page: Page, name: string): Promise<string> {
  await page.goto("/");
  await page.getByRole("link", { name: new RegExp(name) }).click();
  await expect(page.locator("[data-shell-ready]")).toBeVisible();
  await page.locator("[data-plan][data-ready]").waitFor();
  await inStep(page);
  const id = /\/projects\/([0-9a-f]{32})$/.exec(page.url())?.[1];
  if (id === undefined) throw new Error(`no project in ${page.url()}`);
  return id;
}

/** Places a box with one click on the plan, `at` pixels from the plan window's centre. */
async function placeBox(page: Page, at: [number, number], last?: string): Promise<string> {
  await useTool(page, "Box");
  const plan = await page.locator("[data-plan]").boundingBox();
  if (plan === null) throw new Error("the plan is not on screen");
  await page.mouse.click(plan.x + plan.width / 2 + at[0], plan.y + plan.height / 2 + at[1]);
  const id = await selected(page, last);
  await inStep(page);
  return id;
}

async function localHistory(page: Page): Promise<Entry[]> {
  return (await page.evaluate(() =>
    window.arcazar?.query("history", { from: 1, limit: 1000 }),
  )) as Entry[];
}

async function serverHistory(page: Page, project: string): Promise<Entry[]> {
  const token = await page.evaluate(
    () =>
      (JSON.parse(sessionStorage.getItem("arcazar.session") ?? "{}") as { token: string }).token,
  );
  const answer = await page.request.get(`/api/v1/projects/${project}/history`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(answer.status(), await answer.text()).toBe(200);
  return ((await answer.json()) as { entries: Entry[] }).entries;
}

test("V29: two projects in two tabs keep their histories apart", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const person = newPerson("two");
  const tab1 = await context.newPage();
  await signInByScreen(tab1, person);
  for (const name of ["Project P", "Project Q"]) {
    await tab1.getByLabel("New project name").fill(name);
    await tab1.getByRole("button", { name: "Create project" }).click();
    // Creating a project opens it (B0.18 R18); back on the projects page it is listed.
    await expect(tab1.locator("[data-shell-ready]")).toBeVisible();
    await tab1.goto("/");
    await expect(tab1.getByRole("link", { name: new RegExp(name) })).toBeVisible();
  }
  const p = await openByScreen(tab1, "Project P");
  // A second tab of the same browser keeps the sign-in (B0.18 R19): the same person's projects.
  const tab2 = await context.newPage();
  await tab2.goto("/");
  await expect(tab2.getByRole("heading", { name: "Your projects" })).toBeVisible();
  const q = await openByScreen(tab2, "Project Q");

  // In turn: one box in P, two in Q, one more in P.
  const p1 = await placeBox(tab1, [-60, -60]);
  const q1 = await placeBox(tab2, [-60, -60]);
  const q2 = await placeBox(tab2, [60, 60], q1);
  const p2 = await placeBox(tab1, [60, 60], p1);

  const expectApart = async () => {
    for (const [tab, project, own, other] of [
      [tab1, p, [p1, p2], [q1, q2]],
      [tab2, q, [q1, q2], [p1, p2]],
    ] as const) {
      for (const entries of [await localHistory(tab), await serverHistory(tab, project)]) {
        expect(boxesOf(entries)).toEqual(own);
        for (const id of other) expect(namedIn(entries)).not.toContain(id);
      }
    }
  };
  await expectApart();

  await tab1.reload();
  await tab2.reload();
  for (const [tab, own] of [
    [tab1, [p1, p2]],
    [tab2, [q1, q2]],
  ] as const) {
    await tab.locator("[data-plan][data-ready]").waitFor();
    await inStep(tab);
    await annotate(tab);
    await expect(tab.locator("[data-plan] [data-label-for]")).toHaveCount(2);
    for (const id of own) await expect(label(tab, id)).toBeVisible();
  }
  await expectApart();
  await tab1.screenshot({ path: "test-results/screens/two-projects-p.png" });
  await tab2.screenshot({ path: "test-results/screens/two-projects-q.png" });
  await context.close();
});
