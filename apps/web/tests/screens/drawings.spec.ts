/**
 * B0.23 check V10: every drawing in `docs/design/screens/` opens in both themes, uses tokens only
 * and can be read (4.5 to 1). The pages are plain files, so they are opened as files.
 */
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const FOLDER = fileURLToPath(new URL("../../../../docs/design/screens/", import.meta.url));
const PAGES = readdirSync(FOLDER).filter((f) => f.endsWith(".html"));

test("V10: the seventeen sets are drawn, on tokens only", () => {
  const sets = new Set(PAGES.map((f) => f.slice(0, 2)));
  // The eleven of B0.23, the four of the programme (D-183 items 22 and 24) and the two of the
  // self-audit (D-187).
  expect(sets.size).toBe(17);
  const approved = readFileSync(`${FOLDER}README.md`, "utf8");
  for (const f of PAGES) expect(approved).toContain(f);
  for (const f of ["parts.css", ...PAGES]) {
    // No literal colour and no literal length.
    const text = readFileSync(FOLDER + f, "utf8");
    expect(text.match(/#[0-9a-f]{3,8}\b|\brgba?\(|\b\d+(px|rem|em|vh|vw)\b/gi) ?? []).toEqual([]);
  }
});

for (const file of PAGES) {
  for (const theme of ["dark", "light"]) {
    test(`V10: ${file} opens and can be read, ${theme}`, async ({ page }) => {
      const faults: string[] = [];
      page.on("pageerror", (e) => faults.push(e.message));
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`${pathToFileURL(FOLDER + file).href}?theme=${theme}`);
      await expect(page.locator(".frame")).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const found = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
      expect(
        found.violations.flatMap((v) =>
          v.nodes.map((n) => `${n.target.join(" ")} ${n.any[0]?.message ?? ""}`),
        ),
      ).toEqual([]);
      expect(faults).toEqual([]);
    });
  }
}
