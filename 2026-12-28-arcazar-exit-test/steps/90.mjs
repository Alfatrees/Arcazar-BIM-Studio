import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await page.keyboard.press("Escape"); await page.getByRole("button", { name: "Settings, theme, help and account" }).click(); await page.locator(".menu").getByText("Settings", { exact: true }).click(); await wait(900);
  for (const s of ["Overview", "Models", "Spending and limits", "Approvals", "Tools and permissions", "Tool servers (MCP)", "Outside assistants", "Knowledge", "Chat", "History and memory", "Log", "Account", "Notifications", "Units and number formats", "Labels", "Snapping"]) { try { await page.getByText(s, { exact: true }).first().click(); await wait(700); await shot("s-" + s.replace(/[^a-z]+/gi, "-").toLowerCase()); const x = await text("body"); const k = x.indexOf("B5.10"); say("##", s, "::", x.slice(k > 0 ? k + 6 : 0).slice(0, 420)); } catch (e) { say("FAILED", s, String(e.message).slice(0, 160)); await page.goBack().catch(() => {}); } }
};
