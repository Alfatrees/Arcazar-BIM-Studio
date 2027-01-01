import * as L from "./lib.mjs";
import fs from "node:fs";
export default async ({ page, shot, text, names, wait, say }) => {
  const p = JSON.parse(fs.readFileSync("C:/Users/arpra/claude-api-apps/apps/2026-12-25-arcazar-review/agent-runs/villa/plot/plot.json", "utf8")); const l = L.left(page);
  while (!(await l.getByLabel("Side 8 length").count())) await l.getByRole("button", { name: "Add a side" }).click();
  say(await l.locator("input").evaluateAll((a) => a.slice(0, 3).map((e) => e.outerHTML.slice(0, 160)).join(" "))); const ins = l.locator("form input, input[type=text], input:not([type])"); await ins.nth(0).fill("0"); await ins.nth(1).fill("0");
  for (const s of p.sides) { await l.getByLabel(`Side ${s.side} length`).fill(String(s.length_m)); await l.getByLabel(`Side ${s.side} bearing`).fill(String(s.bearing_deg)); }
  await wait(600); say((await text(l)).slice(0, 500)); await shot("38-villa-typed"); await l.getByRole("button", { name: "Apply", exact: true }).click(); await wait(1500); const q = l.getByRole("button", { name: "Leave Bearings and distances" }); if (await q.count()) await q.click();
  await wait(500); say((await text(l)).slice(0, 700)); await shot("39-villa-plot");
};
