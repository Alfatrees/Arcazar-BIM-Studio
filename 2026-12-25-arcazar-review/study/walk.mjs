// Study only: walks the running application at one size and saves pictures, measures and words.
import { writeFileSync } from "node:fs";
import { chromium, person, project, site, open, ask } from "./seed.mjs";
import { villa } from "./sample.mjs";
const [W, H] = process.argv[2].split("x").map(Number); const only = process.argv[3];
const size = { width: W, height: H }, OUT = "../screenshots/current/";
const out = { size: `${W}x${H}`, states: {}, faults: [] };
const b = await chromium.launch(); const n = `study ${W} ${Date.now() % 1e6}`;
const w = await person(n), w2 = await person(n + " b"), w3 = await person(n + " c");
const main = await villa(b, w, "Villa at Gomti Nagar"); const empty = await project(w, "New project");
const tall = await villa(b, w2, "Villa at Gomti Nagar", { floors: 5 });
const bare = await project(w3, "Villa at Gomti Nagar"); await site(w3, bare);
const measure = () => {
  const V = innerWidth * innerHeight, vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none"; };
  const all = (q) => [...document.querySelectorAll(q)].filter(vis);
  const bars = all('[data-bar]'); const win = all(".window-slot, .window-programme");
  const over = all('.dock-column [data-panel], .dock-compare, .window-bar, .plan-options, .plan-north, .view-cube, .view3d-modes, .maplibregl-ctrl, .file-menu, .menu, [role=menu], .popup, .group-popup, [role=dialog], .site-chip, .annotation-key, [aria-label="Annotation key"], .programme-view');
  const box = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
  const wr = win.map((e) => e.getBoundingClientRect()), or = over.map((e) => e.getBoundingClientRect());
  let cnt = 0, free = 0, winpx = 0;
  const hit = (rs, x, y) => rs.some((r) => x >= r.left && x < r.right && y >= r.top && y < r.bottom);
  for (let y = 2; y < innerHeight; y += 4) for (let x = 2; x < innerWidth; x += 4) { cnt++; if (hit(wr, x, y)) { winpx++; if (!hit(or, x, y)) free++; } }
  const controls = all('button, a[href], input, select, textarea, [role=tab], [role=button], [role=radio], [role=menuitem], [role=treeitem]');
  const inside = (e, q) => e.closest(q) !== null;
  return { bars: Object.fromEntries(bars.map((e) => [e.dataset.bar, box(e)])), barsPercent: +(100 * bars.reduce((a, e) => a + e.getBoundingClientRect().height, 0) / innerHeight).toFixed(1),
    windowPercent: +(100 * winpx / cnt).toFixed(1), freePercent: +(100 * free / cnt).toFixed(1),
    overlays: over.map((e) => ({ name: e.dataset.panel ?? e.getAttribute("aria-label") ?? e.className, box: box(e) })),
    controls: controls.length, controlsInRibbon: controls.filter((e) => inside(e, "[data-bar=tabs],[data-bar=tools]")).length, controlsInPanels: controls.filter((e) => inside(e, "[data-panel]")).length,
    scroll: all("[data-panel] .panel-body, .panel-body").map((e) => ({ panel: e.closest("[data-panel]")?.dataset.panel, shown: e.clientHeight, full: e.scrollHeight })).filter((s) => s.full > s.shown + 1),
    pageOverflow: document.documentElement.scrollWidth > innerWidth,
    text: Object.fromEntries(all("[data-panel]").map((e) => [e.dataset.panel, e.innerText])), status: document.querySelector("[data-bar=status]")?.innerText };
};
let page;
const tab = async (t) => page.locator('[data-bar="tabs"]').getByRole("tab", { name: t, exact: true }).click();
const ctl = async (id) => page.locator(`[data-control="${id}"]`).first().click();
const pbtn = async (name) => { const x = page.getByRole("button", { name: `${name} panel`, exact: true }); if ((await x.getAttribute("aria-pressed")) !== "true") await x.click(); };
const pop = async (g, id) => { const on = page.locator(`[data-bar="tools"] [data-control="${id}"]`); if (await on.count()) await on.click(); else { await page.getByRole("button", { name: `All ${g} tools` }).click(); await page.getByRole("dialog").locator(`[data-control="${id}"]`).click(); } };
const at = async (x, y) => { const p = await page.evaluate(([x, y]) => window.arcazar.plan.toScreen(x, y), [x, y]); await page.mouse.click(p.x, p.y); };
const pick = async (x, y) => { await tab("Concept"); await ctl("concept.edit.select"); await at(x, y); await page.waitForTimeout(400); };
const theme = async (t) => { await ctl("top-bar.top-bar.theme"); await page.getByRole("menuitemradio", { name: t }).click(); await page.waitForTimeout(1500); };
const shot = async (name, suffix = "dark") => { await page.waitForTimeout(450); await page.screenshot({ path: `${OUT}${name}-${W}-${suffix}.png` }); if (suffix === "dark") out.states[name] = await page.evaluate(measure); };
const S = [];
const state = (name, on, act, light) => S.push({ name, on, act, light });
const site_ = (label, id) => async () => { await tab("Site"); await pop("", id); };
state("01-empty-project", "empty", async () => {}, true);
state("02-project-with-model", "main", async () => {}, true);
state("03-layers", "main", async () => { await pbtn("Layers"); });
state("04-properties-nothing-chosen", "main", async () => { await pbtn("Properties"); });
state("05-properties-element", "main", async () => { await pick(4, 21); await pbtn("Properties"); }, true);
state("06-properties-room", "main", async () => { await pick(3.5, 8); await pbtn("Properties"); });
state("07-properties-elements-table", "main", async () => { await pbtn("Properties"); await page.getByRole("tab", { name: "Elements" }).click(); await page.waitForTimeout(1500); });
state("08-figures-with-limits", "main", async () => { await pbtn("Figures"); const l = page.locator('[data-panel="figures"] [data-control="panels.figures.limits-from-the-rule-sheet"]'); if ((await l.getAttribute("aria-pressed")) !== "true") await l.click(); });
state("09-rules", "main", async () => { await pbtn("Rules"); await page.waitForTimeout(1200); }, true);
state("10-rules-edges-and-facts", "main", async () => { await pbtn("Rules"); await page.waitForTimeout(1200); await page.locator('[data-panel="rules"]').getByText("Plot edges").evaluate((e) => e.scrollIntoView({ block: "start" })); });
state("11-rules-values", "main", async () => { await pbtn("Rules"); await page.waitForTimeout(1200); const v = page.locator('[data-panel="rules"] [data-value]').first(); await v.locator("button").first().click(); await v.evaluate((e) => e.scrollIntoView({ block: "start" })); });
state("12-rules-broken-limit", "tall", async () => { await pbtn("Rules"); await page.waitForTimeout(1200); await page.locator('[data-panel="rules"]').getByRole("heading", { name: "Limits" }).evaluate((e) => e.scrollIntoView({ block: "start" })); }, true);
state("13-rules-choose-bye-law", "main", async () => { await pbtn("Rules"); await page.waitForTimeout(1200); await page.getByRole("button", { name: "Change authority or use" }).click(); await page.waitForTimeout(500); });
state("14-report-made", "main", async () => { await pbtn("Reports"); await page.getByRole("button", { name: "Make report" }).click(); await page.locator('[data-report][data-state="done"]').first().waitFor({ timeout: 60000 }); });
state("15-issues", "main", async () => { await ctl("top-bar.top-bar.issues"); await page.getByRole("button", { name: "Look now" }).click(); await page.waitForTimeout(14000); }, true);
state("16-ready-to-submit", "tall", async () => { await ctl("top-bar.top-bar.issues"); await page.getByRole("tab", { name: "Ready to submit" }).click(); await page.waitForTimeout(2500); });
state("17-repairs", "main", async () => { await ctl("top-bar.top-bar.issues"); await page.getByRole("tab", { name: "Repairs" }).click(); await page.waitForTimeout(700); });
state("18-ai-team", "main", async () => { await pbtn("Arcazar AI"); await page.locator('[data-panel="ai"]').getByRole("tab", { name: "Team" }).click(); await page.waitForTimeout(700); });
state("19-command-line", "main", async () => { await page.keyboard.press("F2"); });
state("20-plan-and-3d", "main", async () => { await page.getByRole("button", { name: "Two windows side by side" }).click(); await page.waitForTimeout(2500); }, true);
state("21-3d-alone", "main", async () => { await page.locator('[data-bar="status"]').getByText("3D: South-east").click(); await page.waitForTimeout(2500); });
for (const [i, [t, id]] of [["area-schedule", "area-schedule"], ["room-list", "room-list"], ["area-targets", "area-targets"], ["adjacency", "adjacency-matrix"]].entries())
  state(`2${2 + i}-programme-${t}`, "main", async () => { await tab("Concept"); await pop("Program", `concept.program.${id}`); await page.waitForTimeout(1500); }, i === 1);
state("26-room-details", "main", async () => { await tab("Concept"); await pop("Program", "concept.program.room-list"); await page.waitForTimeout(1200); await page.getByRole("button", { name: "Details of Living room" }).click(); });
for (const [i, [k, id]] of [["search", "site.location.search-an-address"], ["coordinates", "site.location.coordinates"], ["drop-pin", "site.location.drop-pin"], ["north", "site.location.north"], ["trace", "site.plot.trace-on-the-map"], ["sides-and-angles", "site.plot.sides-and-angles"], ["bearings", "site.plot.bearings-and-distances"], ["dxf", "site.plot.import-a-dxf-plot"], ["move-plot", "site.plot.move-plot"]].entries())
  state(`${27 + i}-site-${k}`, "main", async () => { await tab("Site"); await page.locator(`[data-bar="tools"] [data-control="${id}"]`).click(); await page.waitForTimeout(600); });
state("36-project-information", "main", async () => { await tab("Manage"); await ctl("manage.manage.project-information-and-units"); await page.waitForTimeout(500); });
state("37-tool-box-options", "main", async () => { await tab("Concept"); await ctl("concept.sketch.box"); });
state("38-tool-room-options", "main", async () => { await tab("Architecture"); await page.locator('[data-bar="tools"] [data-control="architecture.build.rooms-and-areas"]').click(); });
state("39-unfinished-work-and-queue", "main", async () => { await tab("Concept"); await ctl("concept.sketch.free-shape"); await at(16.5, 8); await at(18, 8); await at(18, 11); await ctl("concept.sketch.box"); });
state("40-group-popup", "main", async () => { await tab("Concept"); await page.getByRole("button", { name: "All Sketch tools" }).click(); });
state("41-planned-tools-shown", "main", async () => { await tab("View"); await pop("Panels", "view.panels.planned-tools"); await tab("Concept"); await page.waitForTimeout(400); });
state("42-planned-group-popup", "main", async () => { await tab("View"); await pop("Panels", "view.panels.planned-tools"); await tab("Concept"); await page.getByRole("button", { name: "All Sketch tools" }).click(); });
state("43-file-menu", "main", async () => { await tab("File"); });
state("44-projects-menu", "main", async () => { await ctl("top-bar.top-bar.project-switcher"); });
state("45-theme-menu", "main", async () => { await ctl("top-bar.top-bar.theme"); });
state("46-help-menu", "main", async () => { await ctl("top-bar.top-bar.help"); });
state("47-open-a-view-menu", "main", async () => { await page.getByRole("button", { name: "Open a view" }).click(); });
for (const t of ["Home", "Site", "Architecture", "Analyze", "View", "Manage"]) state(`48-ribbon-${t.toLowerCase()}`, "main", async () => { await tab(t); });
state("49-panels-collapsed-F4", "main", async () => { await page.keyboard.press("F4"); }, true);
state("50-view-only", "main", async () => { await tab("View"); await pop("Screen state", "view.screen-state.view-only"); });
state("51-annotations-on", "main", async () => { await page.getByRole("toolbar", { name: "Plan view controls" }).getByRole("button", { name: "Annotations", exact: true }).click(); await page.waitForTimeout(900); }, true);
state("52-everything-open", "main", async () => { await pbtn("Figures"); await pbtn("Rules"); await pbtn("Arcazar AI"); await pbtn("Properties"); await page.keyboard.press("F2"); await page.waitForTimeout(800); }, true);
state("53-measure", "main", async () => { await tab("Concept"); await ctl("concept.edit.measure"); await at(1.5, 6.5); await at(15.5, 18.5); });
state("54-ai-massing-form", "bare", async () => { await pbtn("Arcazar AI"); await page.getByRole("button", { name: "Massing options" }).click(); });
state("55-ai-brief-form", "bare", async () => { await pbtn("Arcazar AI"); await page.getByRole("button", { name: "Programme from a brief" }).click(); await page.getByLabel(/Paste or type the brief/).fill("We want three bedrooms, about 150 sq ft each, a kitchen and two home theatres. 20% circulation."); });
state("56-ai-run", "bare", async () => {
  await pbtn("Arcazar AI"); await page.getByRole("button", { name: "Massing options" }).click(); await page.getByRole("button", { name: "Make the options" }).click();
  await page.locator('[data-run][data-state="running"]').waitFor(); await page.waitForTimeout(600); await shot("56-ai-run-working");
  await page.locator('[data-run][data-state="waiting"]').waitFor({ timeout: 120000 }); await page.waitForTimeout(1200); await shot("57-ai-run-waiting-for-choice"); await theme("Light"); await shot("57-ai-run-waiting-for-choice", "light"); await theme("Dark");
  await page.getByRole("button", { name: "Compare side by side" }).click(); await page.waitForTimeout(1200); await shot("58-ai-compare-options"); await theme("Light"); await shot("58-ai-compare-options", "light"); await theme("Dark");
  await page.getByRole("button", { name: "Show on the plan" }).click(); await page.getByRole("button", { name: /^Keep / }).first().click(); await page.waitForTimeout(3500); await shot("59-ai-after-keep");
  const c = page.getByRole("button", { name: "Keep it all the same" }); if (await c.isVisible()) { await c.click(); await page.waitForTimeout(3500); await shot("59-ai-after-second-keep"); }
  await page.locator('[data-panel="ai"]').getByRole("tab", { name: "Log" }).click(); await page.locator('[data-panel="ai"] select').selectOption("massing-designer"); await page.waitForTimeout(900); await shot("60-ai-log"); });
state("61-ai-broken-rules-run", "tall", async () => { await pbtn("Arcazar AI"); await page.getByRole("button", { name: "Broken rules" }).click(); await page.locator('[data-run]:not([data-state="running"])').waitFor({ timeout: 120000 }); await page.waitForTimeout(800); });
state("62-ai-brief-run", "bare", async () => { await pbtn("Arcazar AI"); const back = page.getByRole("button", { name: "Ask for something else" }); if (await back.isVisible()) await back.click(); await page.getByRole("button", { name: "Programme from a brief" }).click(); await page.getByLabel(/Paste or type the brief/).fill("We want three bedrooms, about 150 sq ft each, a kitchen and two home theatres. 20% circulation."); await page.getByRole("button", { name: "Read the brief" }).click(); await page.locator('[data-run]:not([data-state="running"])').waitFor({ timeout: 120000 }); await page.waitForTimeout(800); });
state("63-element-dragged-rules-follow", "tall", async () => { await pick(4, 21); });
const IDS = { main: [w, main.id], empty: [w, empty.id], tall: [w2, tall.id], bare: [w3, bare.id] };
const pages = {};
for (const s of S) {
  if (only && !new RegExp(only).test(s.name)) continue;
  try {
    page = pages[s.on] ??= await open(b, ...IDS[s.on], size);
    await page.evaluate(() => { for (const k of Object.keys(localStorage)) localStorage.removeItem(k); });
    await page.goto(`/projects/${IDS[s.on][1]}`); await page.locator("[data-shell-ready]").waitFor(); await page.waitForFunction(() => window.arcazar?.plan !== undefined, null, { timeout: 15000 }); await page.waitForTimeout(1800);
    if (s.on === "main" || s.on === "tall") { await page.locator('[data-panel="planning"]').waitFor({ timeout: 30000 }); await page.waitForTimeout(500); }
    await s.act(); if (s.name !== "56-ai-run") await shot(s.name);
    if (s.light) { await theme("Light"); await shot(s.name, "light"); }
  } catch (e) { out.faults.push([s.name, String(e).slice(0, 400)]); await page?.screenshot({ path: `${OUT}FAULT-${s.name}-${W}.png` }).catch(() => {}); }
}
if (!only || /settings/.test(only)) {
  page = pages.main ?? (await open(b, w, main.id, size)); 
  const full = async (n, l) => { for (const t of l ? ["dark", "light"] : ["dark"]) { await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, t); await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}${n}-${W}-${t}.png` }); } await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; }); out.states[n] = { text: await page.evaluate(() => document.body.innerText) }; };
  try {
    await page.goto(`/projects/${main.id}`); await page.locator("[data-shell-ready]").waitFor(); await page.waitForTimeout(1500);
    await ctl("top-bar.top-bar.account"); await page.getByRole("menuitem", { name: "Settings" }).click(); await page.waitForTimeout(500); await full("70-settings-appearance", true);
    for (const [k, t] of [["units", "Units and number formats"], ["account", "Account"], ["notifications", "Notifications"], ["model", "Model and keys"], ["limits", "Limits and usage"]]) { await page.locator(".settings-nav").getByText(t, { exact: true }).click(); await page.waitForTimeout(700); await full(`71-settings-${k}`); }
    await page.goto("/bye-laws"); await page.waitForTimeout(1500); await page.getByLabel("Building use").selectOption({ index: 3 }); await page.waitForTimeout(1200); await full("72-bye-law-database");
    await page.goto("/"); await page.waitForTimeout(1200); await full("73-projects-page", true);
    const c = await b.newContext({ viewport: size, baseURL: "http://localhost:4391" }); page = await c.newPage(); await page.goto("/"); await page.waitForTimeout(1000); await full("74-sign-in", true);
  } catch (e) { out.faults.push(["settings", String(e).slice(0, 400)]); await page.screenshot({ path: `${OUT}FAULT-settings-${W}.png` }).catch(() => {}); }
}
writeFileSync(`measures-${W}${only ? "-again" : ""}.json`, JSON.stringify(out, null, 1));
console.log(W, "states", Object.keys(out.states).length, "faults", JSON.stringify(out.faults, null, 1));
await b.close();
