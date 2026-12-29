/**
 * Signing in and making projects for the browser tests, through the test harness
 * (`tests/web/server/harness.py`, D-048). Every test signs in as a person of its own, so tests
 * never see each other's projects.
 */
import { expect, type APIRequestContext, type Page } from "@playwright/test";

let people = 0;

/** A test person's name no other test in this run uses. */
export function newPerson(prefix = "p"): string {
  people++;
  return `${prefix}-${String(process.pid)}-${String(Date.now() % 1_000_000)}-${String(people)}`;
}

export interface Person {
  person: string;
  token: string;
  headers: { Authorization: string };
}

/** Signs a test person in through the harness and returns their token. */
export async function signIn(request: APIRequestContext, person = newPerson()): Promise<Person> {
  const answer = await request.post("/dev/sign-in", { data: { person } });
  expect(answer.status(), await answer.text()).toBe(200);
  const { token } = (await answer.json()) as { token: string };
  return { person, token, headers: { Authorization: `Bearer ${token}` } };
}

/** Signs `person` in on the sign-in screen itself, goes to the earlier screen, and waits for the
 * projects page. */
export async function signInByScreen(page: Page, person: string): Promise<void> {
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.getByLabel("Test person").fill(person);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Your projects" })).toBeVisible();
  await toEarlierScreen(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your projects" })).toBeVisible();
}

/** Goes to the earlier screen in the settings, as a person does. The new screen is the standard
 * (D-207 item 4); the tests of the earlier one, and those that go on to the new one by
 * `toNewScreen`, begin here. */
export async function toEarlierScreen(page: Page): Promise<void> {
  await page.goto("/settings");
  await page.getByRole("checkbox", { name: "Use the new screen" }).uncheck();
}

/** Makes the page start signed in as `who`, as if they had used the sign-in screen, on the
 * earlier screen. */
export async function signInPage(page: Page, who: Person): Promise<void> {
  await page.addInitScript(
    ([person, token]) => {
      sessionStorage.setItem(
        "arcazar.session",
        JSON.stringify({ person, token, provider: "development" }),
      );
    },
    [who.person, who.token],
  );
  await toEarlierScreen(page);
}

/** Makes a project through the server and returns its identity. */
export async function createProject(
  request: APIRequestContext,
  who: Person,
  name: string,
): Promise<string> {
  const answer = await request.post("/api/v1/projects", { headers: who.headers, data: { name } });
  expect(answer.status(), await answer.text()).toBe(201);
  return ((await answer.json()) as { project: { id: string } }).project.id;
}

/** Waits until the open project is in step with the server: connected and nothing unsent. */
export async function inStep(page: Page): Promise<void> {
  const save = page.locator('[data-control="top-bar.top-bar.save-state"]');
  await expect(save).toHaveAttribute("data-connection", "online", { timeout: 20_000 });
  await expect(save).toHaveAttribute("data-unsent", "0", { timeout: 20_000 });
}

/** The open project's link, as the page offers it (`window.arcazar` in a test build, `src/state/pageLink.ts`). */
export async function linkReady(page: Page): Promise<void> {
  await page.waitForFunction(() => window.arcazar !== undefined, undefined, { timeout: 20_000 });
}

/** The records of every store of every IndexedDB database of the page. Run in the page. */
export const storedRecords = () =>
  (async () => {
    const out: unknown[] = [];
    for (const info of await indexedDB.databases()) {
      if (info.name === undefined) continue;
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(info.name as string);
        open.onsuccess = () => {
          resolve(open.result);
        };
        open.onerror = () => {
          reject(new Error(`IndexedDB could not open: ${String(open.error)}`));
        };
      });
      for (const store of db.objectStoreNames) {
        const all = db.transaction(store).objectStore(store).getAll();
        out.push(
          ...(await new Promise<unknown[]>((resolve) => {
            all.onsuccess = () => {
              resolve(all.result as unknown[]);
            };
          })),
        );
      }
      db.close();
    }
    return out;
  })();
