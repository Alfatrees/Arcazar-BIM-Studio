// Proves, in a real browser, that (1) every control of the application is reachable in each
// prototype, (2) nothing overlaps or is cut off at eight screen sizes, with every box open in
// turn, and (3) measures the room left for the model and the presses each control costs.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const need = createRequire(join(process.cwd(), "x.js")), { chromium } = need("playwright"), here = dirname(fileURLToPath(import.meta.url));
const FILES = { A: "a-bottom-band", B: "b-toolbar-sidebar", C: "c-model-first" }, touch = { hasTouch: true, isMobile: true };
const SIZES = { "desktop 1920 × 1080": { viewport: { width: 1920, height: 1080 } }, "desktop 1440 × 900": { viewport: { width: 1440, height: 900 } }, "laptop 1280 × 720": { viewport: { width: 1280, height: 720 } }, "tablet, wide 1180 × 820": { viewport: { width: 1180, height: 820 }, ...touch }, "tablet, tall 820 × 1180": { viewport: { width: 820, height: 1180 }, ...touch }, "phone, desktop site 980 × 2046": { viewport: { width: 980, height: 2046 }, screen: { width: 412, height: 860 }, ...touch }, "phone, tall 412 × 860": { viewport: { width: 412, height: 860 }, ...touch }, "phone, wide 915 × 412": { viewport: { width: 915, height: 412 }, ...touch } };

const inPage = async (crawl) => {
  const app = window.__app, wait = (ms = 45) => new Promise((r) => setTimeout(r, ms)), rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, bad = new Set(), cost = {}, slots = Object.keys(app.getState().slotOf), all = (q, r = document) => [...r.querySelectorAll(q)].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== "hidden"; });
  const audit = (state) => {
    const W = innerWidth, H = innerHeight, P = all(".bar, .band, .rail, .status, .base, .panel:not(.closing), .answer, .ladder, .cube, .htag"), name = (e) => e.dataset.panel ?? e.className.toString().split(" ").slice(0, 2).join(".") + (e.dataset.tag ?? "");
    P.forEach((e, i) => { const a = e.getBoundingClientRect(); if (a.left < -1 || a.top < -1 || a.right > W + 1 || a.bottom > H + 1) bad.add(`${state}: ${name(e)} leaves the window`); for (const f of P.slice(i + 1)) { if (e.contains(f) || f.contains(e)) continue; const b = f.getBoundingClientRect(); if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1.5) bad.add(`${state}: ${name(e)} over ${name(f)}`); } });
    for (const bar of all(".bar, .band, .rail, .status, .base, .toolrow, .quick, .panel > header")) { const a = bar.getBoundingClientRect(), k = all("button, form, .seg, .brand", bar); k.forEach((e, i) => { const b = e.getBoundingClientRect(); if (b.left < a.left - 1 || b.right > a.right + 1 || b.top < a.top - 1 || b.bottom > a.bottom + 1) bad.add(`${state}: "${e.ariaLabel ?? e.textContent}" cut off in ${name(bar)}`); for (const f of k.slice(i + 1)) if (!e.contains(f) && !f.contains(e)) { const c = f.getBoundingClientRect(); if (Math.min(b.right, c.right) - Math.max(b.left, c.left) > 1.5 && Math.min(b.bottom, c.bottom) - Math.max(b.top, c.top) > 1.5) bad.add(`${state}: "${e.ariaLabel ?? e.textContent}" over "${f.ariaLabel ?? f.textContent}"`); } }); }
    for (const e of all(".panel > .body, .pop, .answer")) if (e.scrollWidth > e.clientWidth + 2 && !e.querySelector("table")) bad.add(`${state}: ${name(e)} wider than its box by ${e.scrollWidth - e.clientWidth}`);
    for (const e of all(".answer")) if (e.scrollHeight > e.clientHeight + 2) bad.add(`${state}: the answer is cut off by ${e.scrollHeight - e.clientHeight}`);
    for (const e of all(".pop")) { const a = e.getBoundingClientRect(); if (a.left < -1 || a.top < -1 || a.right > W + 1 || a.bottom > H + 1) bad.add(`${state}: a menu leaves the window`); }
    if (document.documentElement.dataset.touch === "1") for (const e of all("button, select, .num input").filter((x) => !x.closest(".htag, .cube, .sec h3, .sel, .num, table, nav, dl"))) { const b = e.getBoundingClientRect(); if (b.height / rem < 33.5) bad.add(`${state}: "${e.ariaLabel ?? e.textContent}" only ${Math.round(b.height / rem)} px high`); }
  };
  const st = () => app.getState(), reset = async () => { document.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); for (const e of all(".panel.up button[aria-label='Fold back']")) e.click(); st().fold(); app.setState({ sel: null, proposal: null, say: null, draft: "" }); await wait(40); };
  // Room for the model with everything closed.
  await reset(); app.setState({ view: "plan" }); await wait(80); const s = document.querySelector(".stage").getBoundingClientRect(), room = (s.width * s.height) / (innerWidth * innerHeight); audit("closed");
  // Every box open in turn; then the building chosen; then an answer of the assistant.
  for (const id of slots) { st().show(id); await wait(70); audit(id); if (document.documentElement.dataset.w === "l" && st().slotOf[id] === "mid") { st().show("browser"); st().show("rules"); await wait(70); audit(`${id}, views and rules`); } st().fold(); await wait(40); }
  app.setState({ view: "3d" }); await wait(200); for (const id of ["building", "win-1-w-1", "wall-2-W", "balc-2-l", "plot"]) { st().select(id); await wait(160); audit(`3D, ${id}`); } await reset();
  st().ask("Make it 6 floors"); await wait(160); audit("proposal"); const r = document.querySelector(".panel:not(.closing), .answer")?.getBoundingClientRect(); await reset(); st().set({ view: "split" }); await wait(200); audit("plan and 3D"); st().set({ view: "plan" });
  if (!crawl) return { room, bad: [...bad], cost };
  st().change("b.floors", 1); // a small building, so that the crawl is quick
  // Reach: press only what is on the screen, and count the presses.
  const note = (n) => { for (const e of all("[data-ids]")) for (const id of e.dataset.ids.split(" ")) cost[id] = Math.min(cost[id] ?? 99, n + 1); };
  const inside = async (n, root) => { note(n); for (const t of all(".tabs button", root())) { t.click(); await wait(); note(n + 1); } const link = all(".panel > header .link", root().closest?.(".panel") ? root().parentElement : document)[0]; if (link) { link.click(); await wait(); note(n + 1); } for (const b of all("h3 [aria-expanded='false']", root())) { b.click(); await wait(20); note(n + 1); } };
  const chrome = ".bar button, .band button, .rail button, .status button, .base button", seen = new Set();
  const count = st().layout === "A" ? 1 : 8;
  for (let w = 0; w < count; w++) {
    await reset(); let base = 0; if (count === 8) { const names = ["Concept", "Site", "Architecture", "Structure", "Services", "Documents", "Analyze", "Render"]; const tab = all(".ws button").find((b) => b.ariaLabel === names[w]); if (tab) { tab.click(); base = w ? 1 : 0; } else { all("[aria-label='Workspace']")[0].click(); await wait(); all(".menu button").find((b) => b.textContent === names[w]).click(); base = w ? 2 : 0; } await wait(80); }
    note(base); const n = all(chrome).length;
    for (let i = 0; i < n; i++) {
      const b = all(chrome)[i]; if (!b || b.dataset.ids || b.disabled || b.closest(".ws, .seg")) continue; const key = b.dataset.open ?? b.dataset.box ?? b.ariaLabel; if ((b.dataset.open || /^(More|Edit|Workspace|Undo|Redo|Search|Speak)/.test(key)) && seen.has(key)) continue; seen.add(key); if (/^(Undo|Redo|Search|Speak)/.test(key ?? "")) continue;
      b.click(); await wait(70); audit(`pressed ${key}`); const pop = () => all(".pop")[0], pan = () => all(".panel:not(.closing)")[0] ?? document;
      if (pop()) { note(base + 1); const k = all("[data-open]", pop()).length; for (let j = 0; j < k; j++) { if (!pop()) { all(chrome)[i].click(); await wait(60); } const o = all("[data-open]", pop())[j]; o.click(); await wait(60); await inside(base + 2, pan); await reset(); } }
      else if (b.dataset.open) await inside(base + 1, pan);
      else if (b.dataset.box) { note(base + 1); const ws = all(".panel.up [aria-label='Workspace']")[0]; if (ws) for (let j = 0; j < 8; j++) { all(".panel.up [aria-label='Workspace']")[0].click(); await wait(50); all(".menu button")[j].click(); await wait(60); note(base + 3); audit(`tools ${j}`); } const k = all(".panel.up [data-open]").length; for (let j = 0; j < k; j++) { if (!all(".panel.up").length) { all(chrome)[i].click(); await wait(60); } all(".panel.up [data-open]")[j].click(); await wait(60); await inside(base + 2, pan); await reset(); } }
      await reset();
    }
  }
  return { room, bad: [...bad], cost };
};
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), out = {}; let fail = 0;
const crawlAt = ["desktop 1440 × 900", "phone, desktop site 980 × 2046"], jobs = Object.entries(FILES).flatMap(([k, f]) => Object.entries(SIZES).map(([n, v]) => [k, f, n, v])).filter(([k, , n]) => !process.argv[2] || `${k} ${n}`.startsWith(process.argv[2]));
const work = async () => { for (let j; (j = jobs.shift()); ) { const [k, f, n, v] = j, c = await browser.newContext({ ...v, reducedMotion: "reduce" }), p = await c.newPage(), errors = []; p.on("pageerror", (e) => errors.push(e.message)); await p.goto(`file://${join(here, "..", `${f}.html`)}`); await p.waitForTimeout(600); const r = await p.evaluate(inPage, crawlAt.includes(n)); const total = await p.evaluate(() => window.__ids); r.bad.push(...errors.map((e) => `script error: ${e}`)); if (crawlAt.includes(n)) { r.missing = total.filter((id) => !(id in r.cost)); const q = total.map((id) => r.cost[id] ?? 9).sort((a, b) => a - b); r.presses = { one: q.filter((x) => x === 1).length, two: q.filter((x) => x === 2).length, more: q.filter((x) => x > 2).length, mean: +(q.reduce((a, b) => a + b, 0) / q.length).toFixed(2), of: q.length }; } delete r.cost; r.room = +(r.room * 100).toFixed(1); (out[k] ??= {})[n] = r; fail += r.bad.length + (r.missing?.length ?? 0); console.log(k, n, `room ${r.room}%`, r.bad.length ? r.bad.slice(0, 9) : "nothing overlaps or is cut off", r.presses ? JSON.stringify(r.presses) : "", r.missing?.length ? r.missing : ""); await c.close(); } };
await Promise.all([work(), work()]); await browser.close(); if (process.argv[3]) writeFileSync(process.argv[3], `${JSON.stringify(out, null, 1)}\n`); console.log(fail ? `${fail} findings` : "All good"); process.exit(fail ? 1 : 0);
