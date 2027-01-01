// Study only: does the ten common tasks through the screen itself, on the throwaway server, and counts clicks, fields and keys.
import { writeFileSync } from "node:fs";
import { chromium, person, open, project, site } from "./seed.mjs"; import { villa } from "./sample.mjs";
const b = await chromium.launch(); const t = Date.now() % 1e6; const w = await person("clicks " + t); const size = { width: 1440, height: 900 };
let page = await open(b, w, null, size), n; const out = [];
const C = async (l) => { await (typeof l === "string" ? page.locator(l).first() : l).click({ timeout: 9000 }); n.clicks++; await page.waitForTimeout(250); };
const F = async (l, v) => { await l.click({ timeout: 9000 }); await l.fill(v); n.clicks++; n.fields++; await l.press("Tab"); await page.waitForTimeout(80); };
const Sel = async (l, v) => { await l.selectOption(v); n.clicks += 2; await page.waitForTimeout(400); };
const K = async (k) => { await page.keyboard.press(k); n.keys++; await page.waitForTimeout(250); };
const M = async (x, y) => { const p = await page.evaluate(([x, y]) => window.arcazar.plan.toScreen(x, y), [x, y]); await page.mouse.click(p.x, p.y); n.clicks++; await page.waitForTimeout(500); };
const btn = (name, exact = true) => page.getByRole("button", { name, exact }).first(); const lab = (x) => page.getByLabel(x).first();
const tab = (x) => C(page.locator('[data-bar="tabs"]').getByRole("tab", { name: x, exact: true })); const ctl = (id) => C(`[data-bar="tools"] [data-control="${id}"]`);
const pop = async (g, id) => { const on = page.locator(`[data-bar="tools"] [data-control="${id}"]`); if (await on.count()) return C(on); await C(btn(`All ${g} tools`)); await C(page.getByRole("dialog").locator(`[data-control="${id}"]`)); };
const ready = async () => { await page.locator("[data-shell-ready]").waitFor(); await page.waitForFunction(() => window.arcazar?.plan !== undefined); await page.waitForTimeout(2000); };
const task = async (name, f) => { n = { task: name, clicks: 0, fields: 0, keys: 0, done: true }; try { n.note = (await f()) ?? ""; } catch (e) { n.done = false; n.note = String(e).slice(0, 260); await page.screenshot({ path: `FAULT-click-${out.length + 1}.png` }); } out.push(n); console.log(JSON.stringify(n)); };
await task("Start a project", async () => { await F(lab("New project name"), "Click test"); await C(btn("Create project")); if (await page.getByText("Click test").count() && !(await page.locator("[data-shell-ready]").count())) { await page.waitForTimeout(1500); if (!(await page.locator("[data-shell-ready]").count())) await C(page.getByText("Click test").first()); } await ready(); });
const pid = page.url().split("/").pop();
await task("Place the site pin and type a five-sided plot by bearings", async () => {
  await tab("Site"); await ctl("site.location.coordinates"); const p = page.locator('[data-panel="site"]');
  await F(p.getByLabel("Latitude"), "26.8508"); await F(p.getByLabel("Longitude"), "80.9993"); await C(btn("Set the pin")); await page.waitForTimeout(1200);
  await ctl("site.plot.bearings-and-distances"); await C(btn("Add a side"));
  for (const [i, [l, a]] of [["20", "90"], ["14.080", "6.115"], ["15.297", "348.690"], ["18.608", "263.830"], ["27", "180"]].entries()) { await F(page.locator(`[aria-label="Side ${i + 1} length"]`), l); await F(page.locator(`[aria-label^="Side ${i + 1} "]`).nth(1), a); }
  await C(btn("Apply")); await page.waitForTimeout(1500); const r = page.getByRole("button", { name: /Close|Accept|Spread|Use/ }); if (!(await page.evaluate(() => window.arcazar.query("site_totals", {}))).plot_area) { n.asked = await p.innerText(); if (await r.count()) { await C(r.first()); if (await btn("Apply").isEnabled()) await C(btn("Apply")); } } await page.waitForTimeout(1000);
  return "plot area " + (await page.evaluate(() => window.arcazar.query("site_totals", {}))).plot_area; });
await task("Attach the bye-law and mark the road side", async () => {
  await C(btn("Rules panel")); await page.waitForTimeout(2000); const p = page.locator('[data-panel="rules"]'); n.first = (await p.innerText()).slice(0, 500);
  const a = p.getByLabel("Authority"); if (await a.count()) { const v = await a.locator("option").evaluateAll((o) => o.find((x) => /Lucknow/.test(x.textContent))?.value); if ((await a.inputValue()) !== v) await Sel(a, v); }
  const u = p.getByLabel("Building use"); if (await u.count()) await Sel(u, { label: "Residential plotted single unit" });
  await C(p.getByRole("button", { name: /Apply these bye-laws/ })); await page.waitForTimeout(2500);
  const use = p.getByRole("button", { name: "Use these roles" }); if (await use.count()) await C(use); else await C(p.getByRole("group", { name: /Edge 1/ }).getByText("Front", { exact: true }).or(p.getByRole("radio", { name: /Front/ })).first());
  await page.waitForTimeout(900); await F(p.getByLabel(/Edge 1: road width/), "12"); await page.waitForTimeout(900); await C(p.getByText("Rear", { exact: true }).nth(3)); await C(p.getByText("Built-up area", { exact: true }).last()); await page.waitForTimeout(1500); return (await p.innerText()).split("\n").filter((x) => /Permitted|unverified|Over|of /.test(x)).slice(0, 6).join(" | "); });
await task("Draw a house as a box, make it an element, set three floors", async () => {
  await tab("Concept"); await ctl("concept.sketch.box"); const o = page.getByLabel("Tool options").or(page.locator(".plan-options")).first(); await F(o.getByLabel("Width"), "14"); await F(o.getByLabel("Depth"), "12"); await F(o.getByLabel("Floor height"), "3.2"); await M(8.5, 12.5);
  await ctl("concept.edit.select"); await M(8.5, 12.5); await C(btn("Properties panel")); await F(page.locator('[data-panel="properties"]').getByLabel("Floors"), "3"); await page.waitForTimeout(900); await ctl("concept.promote-to.block"); await M(8.5, 12.5); await page.waitForTimeout(900); n.kinds = await page.evaluate(async () => (await window.arcazar.query("children", { id: "site" })).map((c) => c.kind)); n.status = await page.locator('[data-bar="status"]').innerText();
  const s = await page.evaluate(() => window.arcazar.query("site_totals", {})); return `built-up ${s.built_up_area}, coverage ${s.ground_coverage}`; });
await task("Read whether the design keeps within the limits", async () => { await page.reload(); await ready(); await C(btn("Rules panel")); await page.waitForTimeout(1500); return "then scroll: the limits start " + (await page.locator('[data-panel="rules"]').getByRole("heading", { name: "Limits" }).evaluate((e) => Math.round(e.getBoundingClientRect().top - e.closest("[data-panel]").getBoundingClientRect().top))) + " px down the panel"; });
await task("Set a structural grid and draw the first room on it", async () => {
  await tab("Architecture"); await ctl("architecture.datum.grid"); const o = page.locator(".plan-options"); n.options = (await o.first().innerText()); const f = o.first().locator("input"); await F(f.nth(0), "5, 4, 5"); await F(f.nth(1), "4, 4, 4"); await M(8.5, 12.5); await page.waitForTimeout(900);
  await ctl("architecture.build.rooms-and-areas"); await page.waitForTimeout(500); const s = page.locator(".plan-options select"); const c = await s.count(); await Sel(s.nth(c - 1), { label: "Living room" }); await M(2.2, 7.2); await M(6.4, 12.4); await page.waitForTimeout(900); return `each further room of another type takes 4 clicks (${c} lists)`; });
await task("Have the AI make massing options and keep one", async () => { const p2 = await project(w, "Click test two"); await site(w, p2); await page.goto(`/projects/${p2.id}`); await ready();
  await C(btn("Massing options")); await C(btn("Make the options")); await page.locator('[data-run][data-state="waiting"]').waitFor({ timeout: 90000 }); await C(btn("Compare side by side")); await C(btn("Show on the plan")); await C(page.getByRole("button", { name: /^Keep / }).first()); await page.waitForTimeout(3500); const c = btn("Keep it all the same"); if (await c.isVisible()) await C(c); });
const v = await villa(b, w, "Villa for clicks");
const fresh = async () => { await page.goto(`/projects/${v.id}`); await ready(); };
await task("Make the feasibility report and download the PDF", async () => { await fresh(); await C(btn("Reports panel")); await C(btn("Make report")); await page.locator('[data-report][data-state="done"]').first().waitFor({ timeout: 60000 }); const d = page.waitForEvent("download", { timeout: 15000 }); await C(btn("PDF", false)); return (await d).suggestedFilename(); });
await task("Compare drawn room areas with the programme", async () => { await fresh(); await pop("Program", "concept.program.area-targets"); await page.waitForTimeout(900); });
await task("See the model in 3D beside the plan", async () => { await fresh(); await C(btn("Two windows side by side")); });
writeFileSync("clicks.json", JSON.stringify(out, null, 1)); await b.close();
