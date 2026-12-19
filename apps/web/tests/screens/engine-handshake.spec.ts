/**
 * B0.14 check V18 (R18): a page and a server on different engines refuse to work together. The
 * page's handshake is sent to the real server naming an older engine, as a page left open
 * across a server upgrade would; the server's core refuses it with
 * `core.api.engine_mismatch`. The page then sends no change, shows the server's message and a
 * Reload button, and a reload (the route taken away: the page's own engine) opens the project.
 */
import { expect, test } from "@playwright/test";
import { createProject, inStep, linkReady, signIn, signInPage } from "../session.js";

test("V18: on another engine the page sends nothing and offers Reload", async ({
  page,
  request,
}) => {
  const who = await signIn(request);
  const project = await createProject(request, who, "Engines");
  await signInPage(page, who);
  const changes: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET" && /\/(commands|undo|redo|elements)$/.test(r.url())) {
      changes.push(`${r.method()} ${r.url()}`);
    }
  });
  const refused: { code?: string }[] = [];
  await page.route(`**/api/v1/projects/${project}/handshake`, async (route) => {
    const answer = await route.fetch({ postData: JSON.stringify({ engine: "0.13.0" }) });
    refused.push(((await answer.json()) as { error?: { code?: string } }).error ?? {});
    await route.fulfill({ response: answer });
  });
  await page.goto(`/projects/${project}`);
  const failed = page.locator('[data-page="failed"]');
  await expect(failed.getByRole("alert")).toHaveText(
    /^This page runs engine 0\.13\.0 and the server 0\.14\.\d+\. Reload the page/,
  );
  expect(refused[0]?.code).toBe("core.api.engine_mismatch");
  await expect(failed.getByRole("button", { name: "Reload" })).toBeVisible();
  await expect(failed.getByRole("button", { name: "Try again" })).toHaveCount(0);
  // Nothing reaches the server but the handshake: the page opens nothing and sends nothing.
  expect(changes).toEqual([]);
  await page.screenshot({ path: "test-results/screens/b014-engine-mismatch.png" });

  await page.unrouteAll({ behavior: "wait" });
  await failed.getByRole("button", { name: "Reload" }).click();
  await linkReady(page);
  await inStep(page);
  await expect(failed).toHaveCount(0);
  expect(changes).toEqual([]);
});
