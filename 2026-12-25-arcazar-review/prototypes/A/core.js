// State, undo, units and the small parts every region is made of.
// The arithmetic below stands in for the Rust core in this prototype only. In the product no figure is made in the browser.
const D = window.SAMPLE;
const clone = (o) => JSON.parse(JSON.stringify(o));
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function sampleDoc() {
  return {
    name: D.project.name, pin: [D.project.pin.latitude, D.project.pin.longitude], address: "", north: 0, how: "by sides and angles",
    plot: clone(D.plot.outline_m), edges: D.plot.edges.map((e) => ({ role: e.role, road: e.road_width_m })),
    byelaw: true, use: D.project.use, area: "Built-up area", circle: 42000, option: "Main",
    items: D.elements.map((e, i) => {
      const p = e.p, b = p.shape ? p.shape.box : p.footprint.box, r = p.shape && p.shape.bubble;
      return r ? { id: "i" + i, name: e.name, sketch: true, kind: "bubble", x: r.centre[0], y: r.centre[1], area: r.area }
        : { id: "i" + i, name: e.name, sketch: e.sketch, kind: "box", x: b.centre[0], y: b.centre[1], w: b.width, d: b.depth, rot: b.rotation, floors: e.sketch ? null : p.floors, fh: e.sketch ? b.floor_height : p.floor_height };
    }),
    rooms: D.rooms.map((r, i) => ({ id: "r" + i, el: "i0", level: r.level, name: r.name, type: r.type, o: r.o })),
    grid: { el: "i0", across: D.grid.across, along: D.grid.along },
    prog: D.programme.map((p, i) => ({ id: "p" + i, name: p.name, type: p.type, count: p.count, asked: p.asked })), circ: 0.15,
    adj: clone(D.adjacency), answers: {}, dismissed: {}, repairs: [], confirmed: {}, reports: [],
  };
}
const emptyDoc = (name) => ({ name, pin: null, address: "", north: 0, how: "", plot: null, edges: [], byelaw: false, use: D.project.use, area: "", circle: "", option: "Main", items: [], rooms: [], grid: null, prog: [], circ: 0.15, adj: [], answers: {}, dismissed: {}, repairs: [], confirmed: {}, reports: [] });

const S = {
  theme: "dark", unit: "m", grouping: "1,000", density: "compact", less: false, page: null,
  panel: null, held: false, wide: {}, last: null, sel: null, hover: null, mode: null, modeForm: {},
  tool: "select", draft: [], queue: null, opt: { box: { w: 14, d: 12, fh: 3.2, f: "" }, bubble: { a: 14 }, room: { how: "rect", type: "" }, grid: { a: "5, 4, 5", b: "4, 4, 4" } },
  level: "Ground", view: "plan", style: "shaded", snap: true, drag3: "orbit", cam: { az: -45, el: 35.26, name: "South-east" },
  ann: false, annSize: "normal", annOn: { names: true, areas: true, heights: false, sides: true, plot: true, setbacks: true, envelope: false, ratios: true },
  layers: { map: true, plot: true, envelope: true, sketches: true, shapes: true, elements: true, rooms: true, grid: true }, solo: null, set: null,
  block: true, planned: false, shown: "open", past: null, note: null, open: {}, site: null, progTab: "rooms", progBy: "Rooms", progFilter: "All", tol: 5, more: {},
  who: "Everyone", exact: false, find: "", planFind: "", undo: [], redo: [], log: [], saving: false, saved: true, tick: null,
  tabs: ["Plan", "3D"], doc: sampleDoc(), agents: {}, token: null, notify: { a: true, b: true }, map: { state: "Uttar Pradesh" }, hintAt: null,
};
D.log6 = ["Room linked to its row of the programme", "Room placed", "Room linked to its row of the programme", "Room placed", "Room placed", "Room linked to its row of the programme"];
S.log = D.log6.map((words) => ({ who: "You", words, code: /placed/.test(words) ? "space.place" : "space.link", ok: true }));
const doc = () => S.past || S.doc;

/** One undoable change. */
function commit(words, code, fn, who = "You") {
  S.undo.push(clone(S.doc)); S.redo = []; fn(S.doc);
  S.log.unshift({ who, words, code, ok: true }); S.saving = true; clearTimeout(S.saveT);
  S.saveT = setTimeout(() => { S.saving = false; render(); }, 700); render();
}
function undo() { if (!S.undo.length) return; S.redo.push(clone(S.doc)); S.doc = S.undo.pop(); S.log.unshift({ who: "You", words: "Undone", code: "history.undo", ok: true }); tidy(); }
function redo() { if (!S.redo.length) return; S.undo.push(clone(S.doc)); S.doc = S.redo.pop(); S.log.unshift({ who: "You", words: "Done again", code: "history.redo", ok: true }); tidy(); }
function tidy() { if (S.sel && !find(S.sel)) S.sel = null; render(); }
const find = (id) => doc().items.find((i) => i.id === id) || doc().rooms.find((i) => i.id === id);

// Geometry
const shoe = (p) => Math.abs(p.reduce((a, q, i) => { const n = p[(i + 1) % p.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0)) / 2;
const mid = (p) => { const a = p.reduce((s, q) => [s[0] + q[0], s[1] + q[1]], [0, 0]); return [a[0] / p.length, a[1] / p.length]; };
function outline(i) {
  if (i.o) return i.o;
  if (i.kind === "poly") return i.pts;
  if (i.kind === "bubble") { const r = Math.sqrt(i.area / Math.PI); return Array.from({ length: 40 }, (_, k) => [i.x + r * Math.cos(k * Math.PI / 20), i.y + r * Math.sin(k * Math.PI / 20)]); }
  const a = (i.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const x = u * i.w / 2, y = v * i.d / 2; return [i.x + x * c - y * s, i.y + x * s + y * c]; });
}
const footprint = (i) => i.kind === "bubble" ? i.area : i.kind === "box" ? i.w * i.d : shoe(i.o || i.pts);
const height = (i) => (i.floors || 0) * (i.fh || 0);
function inside(pt, poly) { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (yi > pt[1] !== yj > pt[1] && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) r = !r; } return r; }
const onSample = (d = doc()) => d.plot && Math.abs(shoe(d.plot) - 572) < 0.5;
const envelope = (d = doc()) => d.byelaw && onSample(d) && d.edges[0]?.role === "front" ? D.rules.envelope_outline_m : null;

/** The running figures, and what they are against the limits of the sample's bye-law. */
function figures(d = doc()) {
  const el = d.items.filter((i) => !i.sketch), foot = el.reduce((a, i) => a + footprint(i), 0), bua = el.reduce((a, i) => a + footprint(i) * i.floors, 0), h = Math.max(0, ...el.map(height));
  const plot = d.plot ? shoe(d.plot) : 0, env = envelope(d);
  const F = { plot, foot, bua, h, cov: plot ? foot / plot : 0, far: plot ? bua / plot : 0, limits: [], broken: [], state: "none" };
  if (!d.plot) { F.words = "No plot yet"; return F; }
  if (!d.byelaw) { F.words = "No bye-law yet"; return F; }
  if (!env) { F.state = "unknown"; F.words = "Limits not known for this plot"; return F; }
  if (!d.area || !d.edges[0].road) { F.state = "unknown"; F.missing = true; F.words = d.area ? "Not known: enter the road width" : "Not known: choose the area class"; return F; } // no limit without the facts it hangs on
  const L = D.rules.limits;
  F.limits = [{ k: "cov", name: "Ground coverage", used: foot, max: L[0].limit, kind: "A", clause: L[0].clause }, { k: "bua", name: "Built-up area", used: bua, max: L[1].limit, kind: "A", clause: L[1].clause }, { k: "h", name: "Height", used: h, max: L[2].limit, kind: "L", clause: L[2].clause }];
  for (const l of F.limits) { l.bad = l.used > l.max + 1e-6; if (l.bad) F.broken.push({ id: "lim-" + l.k, text: `${l.name} is over the limit: ${fmt(l.used, l.kind)}, and ${fmt(l.max, l.kind)} is allowed (clause ${l.clause}).`, short: `${l.name} is over by ${fmt(l.used - l.max, l.kind)}`, el: el.sort((a, b) => height(b) - height(a))[0]?.id, fix: l.k === "h" }); }
  for (const i of el) if (outline(i).some((p) => !near(p, env))) F.broken.push({ id: "set-" + i.id, text: `${i.name} crosses the setback line (clause 3.2.4.1).`, short: `${i.name} crosses the setback`, el: i.id });
  F.state = F.broken.length ? "broken" : "ok"; F.words = F.broken.length ? F.broken[0].short : D.rules.permission_words;
  return F;
}
const near = (p, poly) => inside(p, poly) || poly.some((a, i) => { const b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L / L)); return Math.hypot(a[0] + t * (b[0] - a[0]) - p[0], a[1] + t * (b[1] - a[1]) - p[1]) < 0.02; });

// Units. Imperial lengths are feet, inches and eighths; never decimal feet.
const grp = (s) => { if (S.grouping === "none") return s; const [a, b] = s.split("."); return (S.grouping === "1,00,000" ? a.replace(/(\d)(?=(\d\d)+\d$)/g, "$1,") : a.replace(/\B(?=(\d{3})+$)/g, ",")) + (b ? "." + b : ""); };
function ftin(m) { const neg = m < 0 ? "−" : "", e = Math.round(Math.abs(m) / 0.0254 * 8), ft = Math.floor(e / 96), r = e - ft * 96, i = Math.floor(r / 8); let n = r % 8, q = 8; while (n && n % 2 === 0) { n /= 2; q /= 2; } return `${neg}${grp(String(ft))}′-${i}${n ? ` ${n}/${q}` : ""}″`; }
function fmt(v, kind, bare) {
  if (kind === "L") return S.unit === "ft" ? ftin(v) : grp(v.toFixed(2)) + (bare ? "" : " m");
  if (kind === "A") return S.unit === "ft" ? grp((v * 10.7639104).toFixed(2)) + (bare ? "" : " sq ft") : grp(v.toFixed(2)) + (bare ? "" : " m²");
  if (kind === "deg") return v.toFixed(2) + "°";
  if (kind === "n") return grp(String(v));
  return String(v ?? "");
}
function parse(t, kind) {
  t = String(t).trim().replace(/−/g, "-"); if (kind === "t" || !kind) return t;
  if (kind === "L" && /['′"″]/.test(t)) { const m = t.match(/^(-)?\s*(?:(\d+)\s*['′])?\s*-?\s*(?:(\d+(?:\.\d+)?)?\s*(?:(\d+)\/(\d+))?\s*["″]?)?$/); if (!m) return NaN; return (m[1] ? -1 : 1) * ((+m[2] || 0) * 12 + (+m[3] || 0) + (m[4] ? m[4] / m[5] : 0)) * 0.0254; }
  const n = Number(t.replace(/,/g, "").replace(/\s*(m²|sq ft|m|°)$/, "")); if (t === "" || Number.isNaN(n)) return NaN;
  if (kind === "A" && S.unit === "ft") return n / 10.7639104; if (kind === "L" && S.unit === "ft") return n * 0.3048; return n;
}
const title = (s) => (s[0].toUpperCase() + s.slice(1)).replace(/_/g, " ");

// Small parts
const ico = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${window.ICONS[n]}</svg>`;
const ft = (f) => (f ? ` data-feature="${f}"` : "");
const at = (act, arg) => ` data-act="${act}"${arg != null ? ` data-arg="${esc(arg)}"` : ""}`;
const noteOf = (key) => (S.note && S.note.key === key ? `<p class="note" role="status">${S.note.text}</p>` : "");
/** A button with words. o: {f feature, main, icon, off, key, cls, on} */
function btn(label, act, arg, o = {}) { const key = act + ":" + (arg ?? ""); return `<button type="button" class="btn ${o.main ? "main" : ""} ${o.cls || ""}"${at(act, arg)}${ft(o.f)}${o.off ? " disabled" : ""}${o.on != null ? ` aria-pressed="${o.on}"` : ""}>${o.icon ? ico(o.icon) : ""}${label}</button>${noteOf(key)}`; }
/** An icon button: its name shows on hover and on focus. */
const ic = (icon, name, act, arg, o = {}) => `<button type="button" class="${o.cls || "ic"}"${at(act, arg)}${ft(o.f)} aria-label="${esc(name)}" data-tip="${esc(name)}"${o.key ? ` data-key="${o.key}"` : ""}${o.on != null ? ` aria-pressed="${o.on}"` : ""}${o.ex != null ? ` aria-expanded="${o.ex}"` : ""}${o.off ? " disabled" : ""}>${ico(icon)}${o.word ? `<span>${o.word}</span>` : ""}</button>`;
/** A field that commits on Enter or on leaving. */
const input = (k, v, kind, o = {}) => `<input data-k="${k}" data-kind="${kind || "t"}" class="${kind && kind !== "t" ? "num" : ""} ${S.bad?.k === k ? "is-bad" : ""} ${o.cls || ""}" value="${esc(S.bad?.k === k ? S.bad.v : v === "" || v == null ? "" : fmt(v, kind))}"${ft(o.f)}${o.ph ? ` placeholder="${esc(o.ph)}"` : ""} aria-label="${esc(o.label || k)}"${S.bad?.k === k ? ' aria-invalid="true"' : ""}${o.off ? " disabled" : ""} autocomplete="off" spellcheck="false">`;
const badOf = (k) => (S.bad?.k === k ? `<p class="err" role="alert">${S.bad.text}</p>` : "");
const field = (label, k, v, kind, o = {}) => `<label class="f ${kind === "t" && !o.cls ? "w-txt" : ""}"><span>${label}</span>${input(k, v, kind, { ...o, label })}${badOf(k)}</label>`;
const select = (k, v, list, o = {}) => `<select data-k="${k}" data-kind="t"${ft(o.f)} aria-label="${esc(o.label || k)}" class="${o.cls || ""}"${o.tip ? ` data-tip="${o.tip}"` : ""}>${list.map((x) => { const [a, b] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(a)}"${String(a) === String(v) ? " selected" : ""}>${esc(b)}</option>`; }).join("")}</select>`;
const pick = (label, k, v, list, o = {}) => `<label class="f"><span>${label}</span>${select(k, v, list, { ...o, label })}</label>`;
const check = (label, k, v, o = {}) => `<label class="check"><input type="checkbox" data-k="${k}" data-kind="b"${v ? " checked" : ""}${ft(o.f)}><span>${label}</span></label>`;
const seg = (act, list, v, o = {}) => `<span class="seg" role="group"${o.label ? ` aria-label="${o.label}"` : ""}>${list.map((x) => { const [a, b, f] = Array.isArray(x) ? x : [x, x]; return `<button type="button"${at(act, a)}${ft(f || o.f)} aria-pressed="${a === v}">${b}</button>`; }).join("")}</span>`;
const fold = (id, name, n, html, f) => `<details data-fold="${id}"${S.open[id] ? " open" : ""}><summary${ft(f)}>${ico("chevron-right")}${name}<span class="n">${n ?? ""}</span></summary><div>${html}</div></details>`;
const kv = (a, b, c = "") => `<div class="kv ${c}"><span>${a}</span><span class="fig">${b}</span></div>`;

/** Puts html into a region, keeping focus, scroll and anything typed but not entered. */
function mount(el, html) {
  if (el._html === html) return false;
  const act = document.activeElement, keyOf = (e) => e.dataset?.k ? `[data-k="${CSS.escape(e.dataset.k)}"]` : e.dataset?.act ? `[data-act="${e.dataset.act}"]${e.dataset.arg != null ? `[data-arg="${CSS.escape(e.dataset.arg)}"]` : ""}` : e.dataset?.item ? `[data-item="${e.dataset.item}"]` : e.dataset?.fold ? `[data-fold="${e.dataset.fold}"]` : e.matches?.("summary") ? `[data-fold="${e.parentNode.dataset.fold}"] > summary` : null;
  const had = el.contains(act) ? keyOf(act) : null, ends = had && act.selectionStart != null ? [act.selectionStart, act.selectionEnd] : null;
  const typed = $$("[data-dirty]", el).map((e) => [e.dataset.k, e.value]), scroll = $$("[data-scroll]", el).map((e) => [e.dataset.scroll, e.scrollTop]);
  el._html = html; el.innerHTML = html;
  for (const [k, v] of typed) { const e = $(`[data-k="${CSS.escape(k)}"]`, el); if (e && e.value !== v) { e.value = v; e.dataset.dirty = 1; } }
  for (const [k, v] of scroll) { const e = $(`[data-scroll="${k}"]`, el); if (e) e.scrollTop = v; }
  if (had) { const e = $(had, el); if (e) { e.focus({ preventScroll: true }); if (ends && e.setSelectionRange && e.type === "text") e.setSelectionRange(...ends); } else S.lost = true; }
  return true;
}
