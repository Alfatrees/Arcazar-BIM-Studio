import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const fixture = new URL("../../../../tests/fixtures/core-api.json", import.meta.url);

test("the page shows the empty project hash of the shared fixture", async ({ page }) => {
  const expected = (JSON.parse(await readFile(fixture, "utf8")) as { empty_hash: string })
    .empty_hash;
  await page.goto("/core-check.html");
  const output = page.locator("#value");
  await expect(output).toHaveText(expected);
  console.log(`empty project state hash from the browser: ${await output.innerText()}`);
});
