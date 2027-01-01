import * as L from "./lib.mjs";
import fs from "node:fs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.newProject(page, "Villa on the corner plot"); const p = JSON.parse(fs.readFileSync("C:/Users/arpra/claude-api-apps/apps/2026-12-25-arcazar-review/agent-runs/villa/plot/plot.json", "utf8"));
  await L.pin(page, p.corners[0].latitude, p.corners[0].longitude); await page.getByRole("tab", { name: "Site", exact: true }).click(); await page.locator(".tools-row").getByRole("button", { name: "Bearings and distances" }).click(); await wait(500);
  say(await names(L.left(page))); say((await text(L.left(page))).slice(0, 900)); await shot("37-bearings");
};
