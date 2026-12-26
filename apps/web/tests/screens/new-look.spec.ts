/**
 * B0.24 step 3, point 9: the colours, signs and standard parts of the new screen, and the switch
 * that shows it. Checks V15 (the switch leaves the project alone) and, for the parts, R19 and R9.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator } from "@playwright/test";
import { commandCount, openPrepared } from "../canvas.js";
import { linkReady } from "../session.js";
import { newTheme, openWorkspace, SCREENS } from "../workspace.js";

const PINK = { light: "rgb(179, 36, 95)", dark: "rgb(234, 106, 159)" };
const style = (e: Locator, name: string) =>
  e.evaluate((el, n) => getComputedStyle(el).getPropertyValue(n), name);

for (const theme of ["light", "dark"] as const) {
  test(`the parts of the new screen in each state, ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/gallery.html");
    const all = page.locator(`[data-gallery-theme="new-${theme}"]`);
    const part = (name: string) => all.locator(`[data-gallery-part="${name}"]`);
    const pink = PINK[theme];

    // In hand: a solid box, its words in the ink for pink, and told to a screen reader.
    const hand = part("ToolBox").getByRole("button", { name: "Select" });
    await expect(hand).toHaveAttribute("aria-pressed", "true");
    expect(await style(hand, "background-color")).toBe(pink);
    // Planned: always in sight, reached by keyboard, its phase said on focus and on hover.
    const planned = part("ToolBox").getByRole("button", { name: "Mirror" });
    await expect(planned).toHaveAttribute("aria-disabled", "true");
    await planned.focus();
    await expect(page.getByRole("tooltip")).toHaveText("Mirror: arrives in B2");
    // Not possible now: the reason, in the same way.
    const faded = part("ToolBox").getByRole("button", { name: "Move" });
    await expect(faded).toHaveAttribute("aria-disabled", "true");
    await faded.hover();
    await expect(page.getByRole("tooltip")).toHaveText("Move: choose something first");
    await page.mouse.move(0, 0);

    // The open panel's box: a soft ground and a bar; the others step back.
    const open = part("RailBox").getByRole("button", { name: "Layers" });
    const shut = part("RailBox").getByRole("button", { name: "Site" });
    await expect(open).toHaveAttribute("aria-expanded", "true");
    expect(await style(open, "box-shadow")).toContain(pink);
    expect(await style(open, "color")).not.toBe(await style(shut, "color"));
    // The chosen tab: a bar and a heavier word, not colour alone.
    const tabs = part("Tabs").getByRole("tab");
    const chosen = part("Tabs").getByRole("tab", { selected: true });
    expect(await style(chosen, "box-shadow")).toContain(pink);
    expect(await style(chosen, "font-weight")).toBe("600");
    expect(await style(tabs.first(), "font-weight")).not.toBe("600");
    // A tab whose tools are all planned is grey, not brighter than one that works.
    const grey = await style(planned, "color");
    expect(await style(part("Tabs").getByRole("tab", { name: "Structure" }), "color")).toBe(grey);
    // A switch says it in a word.
    const snap = part("SwitchButton").getByRole("button", { name: "Snap on" });
    await snap.click();
    await expect(part("SwitchButton").getByRole("button", { name: "Snap off" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    // A heading that opens and closes by keyboard.
    const size = part("Fold").getByRole("button", { name: "Size" });
    await expect(part("Fold").getByLabel("Width")).toBeVisible();
    await size.focus();
    await page.keyboard.press("Enter");
    await expect(size).toHaveAttribute("aria-expanded", "false");
    await expect(part("Fold").getByLabel("Width")).toBeHidden();
    await page.keyboard.press("Enter");
    await expect(part("Fold").getByLabel("Width")).toBeVisible();

    const result = await new AxeBuilder({ page })
      .include(`[data-gallery-theme="new-${theme}"]`)
      .withRules(["color-contrast"])
      .analyze();
    expect(result.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" ")))).toEqual([]);
    await all.screenshot({ path: `${SCREENS}/new-parts-${theme}.png` });
  });
}

test("V15: the switch changes the look and never the project", async ({ page }) => {
  await openPrepared(page, "block");
  const project = page.url();
  const hash = () => page.evaluate(() => window.arcazar?.stateHash());
  const before = { hash: await hash(), commands: await commandCount(page) };
  expect(before.hash).toBeTruthy();
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(html).not.toHaveAttribute("data-look");

  const turn = async (on: boolean) => {
    await page.goto("/settings");
    const box = page.getByRole("checkbox", { name: "Use the new screen" });
    await expect(box).toBeChecked({ checked: !on });
    await box.focus();
    await page.keyboard.press("Space");
    await expect(box).toBeChecked({ checked: on });
  };
  await turn(true);
  // Light opens first, and wireframe is no theme here.
  await expect(html).toHaveAttribute("data-look", "new");
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("radio", { name: "Wireframe" })).toHaveCount(0);

  await page.goto(project);
  await page.locator("[data-shell-ready]").waitFor();
  await linkReady(page);
  await expect(html).toHaveAttribute("data-look", "new");
  await expect(page.locator("[data-plan]")).toHaveAttribute("data-hash", before.hash ?? "");
  expect({ hash: await hash(), commands: await commandCount(page) }).toEqual(before);
  await page.screenshot({ path: `${SCREENS}/new-workspace-light.png` });
  await newTheme(page, "Dark");
  await expect(html).toHaveAttribute("data-theme", "dark");

  await page.screenshot({ path: `${SCREENS}/new-workspace-dark.png` });

  // Back: the present screen as it was, with its own theme; then the new one with its own.
  await turn(false);
  await expect(html).not.toHaveAttribute("data-look");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.goto(project);
  await page.locator("[data-shell-ready]").waitFor();
  await linkReady(page);
  await expect(page.locator("[data-plan]")).toHaveAttribute("data-hash", before.hash ?? "");
  expect({ hash: await hash(), commands: await commandCount(page) }).toEqual(before);
});

const SIZES = [
  { width: 1440, height: 900, touch: false },
  { width: 1280, height: 800, touch: false },
  { width: 1024, height: 768, touch: false },
  { width: 820, height: 1180, touch: true },
  { width: 390, height: 844, touch: true },
];
for (const { width, height, touch } of SIZES) {
  test.describe(`at ${String(width)} by ${String(height)}`, () => {
    test.use({ hasTouch: touch });
    test("the colours of the settings page hold, light and dark", async ({ page }) => {
      await openWorkspace(page, "/settings");
      await page.setViewportSize({ width, height });
      await page.getByRole("checkbox", { name: "Use the new screen" }).check();
      for (const theme of ["Light", "Dark"] as const) {
        await page.getByRole("radio", { name: theme }).click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme.toLowerCase());
        await page.mouse.move(0, 0);
        const result = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
        expect(result.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" ")))).toEqual(
          [],
        );
        await page.screenshot({
          path: `${SCREENS}/new-settings-${String(width)}-${theme.toLowerCase()}.png`,
        });
      }
    });
  });
}
