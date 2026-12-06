import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const fixture = new URL("../../../tests/fixtures/core-hello.json", import.meta.url);

test("the page shows the value in the shared fixture", async ({ page }) => {
  const expected = (JSON.parse(await readFile(fixture, "utf8")) as { value: number }).value;
  await page.goto("/");
  const output = page.locator("#value");
  await expect(output).toHaveText(String(expected));
  console.log(`core-hello from the browser: ${await output.innerText()}`);
});
