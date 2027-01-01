// What presses, keys and the pointer do.
const TELL = {
  dxfDrawing: "Reading a DXF needs the core. Here nothing was brought in.", dxfPlot: "Reading a DXF needs the core. Here the sample plot stays.", sheetChange: "This bye-law is the only one in the sample, so it stays in force.", sheetUpdate: "Version 3 is the newest one held. There is nothing to approve.",
  sheetOwn: "The server reads a sheet of your own. This prototype keeps the one in force.", sheetAi: "Researching a place needs the server. Nothing was started.", sheetNew: "Adding a version needs the server. Nothing was added.", xlsx: "The server writes the Excel file. The CSV works here.", attach: "Files are read on the server. Nothing was attached.", agentAdd: "A new agent is set up on the server. Nothing was added.", retry: "It still cannot be read. Go back to your projects.",
};
const HINT = { box: "Click where the box stands", bubble: "Click where the bubble stands", grid: "Click the element the grid belongs to", pin: "Click where the plot begins", measure: "Click the first point" };
let queued = false, down = false;
function render() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; if (down) { down = "again"; return; } paint(); }); }
function paint() {
  const r = document.documentElement; r.dataset.theme = S.theme; r.dataset.density = S.density; r.dataset.unit = S.unit; r.dataset.motion = S.less ? "less" : ""; r.dataset.touch = matchMedia("(pointer: coarse)").matches ? "yes" : "";
  $("#head").hidden = $("#wall").hidden = $("#views").hidden = S.shown === "view";
  if (!levels().includes(S.level)) S.level = "Ground";
  brand(); tools(); wall(); panel(); props(); block(); cube(); place(); chat(); place(); draw(); block(); page(); hint();
  mount($("#shownAt"), S.shown === "view" ? `<div id="shown">${btn("Show the tools", "screen", "open", {})}</div>` : "");
  if (S.focus) { const e = $(S.focus); S.focus = null; e?.focus({ preventScroll: true }); }
}
/** Panels end above the chat and the title block; nothing stands on anything else. */
function place() {
  const p = $("#panel"), H = innerHeight, W = innerWidth, c = $("#chat"), b = $("#block"), q = $("#props");
  const top = $("#head").offsetHeight, bh = S.block ? b.offsetHeight : 0;
  if (q) q.style.maxHeight = H - top - bh + "px"; if (q) q.style.top = top + "px";
  if (!p) return;
  p.style.top = top + "px"; let w = S.wide[S.panel] || WIDE[S.panel] || parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--panel-w")); w = Math.max(200, Math.min(w, W - 68 - (q ? q.offsetWidth : 0) - 8 - (S.view !== "plan" ? ($("#cube")?.offsetWidth || 0) : 0))); p.style.width = w + "px"; p.classList.toggle("wide", w > 400);
  const right = 68 + w; let low = 22; if (right > c.offsetLeft - 4) low = Math.max(low, c.offsetHeight + 8); if (right > W - b.offsetWidth - 4) low = Math.max(low, bh + 8);
  p.style.maxHeight = Math.max(180, H - top - low) + "px";
}
function hint() {
  const h = $("#hint"), t = S.tool, n = S.draft.length; let w = "";
  if (S.past) w = `This is the design before the repair. <button type="button"${at("now")}>Back to now</button>`;
  else if (S.escOnce) w = "Press Esc again to discard it"; else if (S.say) w = S.say;
  else if (t === "room") w = !doc().items.some((i) => !i.sketch) ? "A room stands in an element. Draw a box with floors first" : S.opt.room.how === "rect" ? (n ? "Click the opposite corner" : "Click the first corner of the room") : n < 3 ? `Click corner ${n + 1}` : "Click the next corner, or Enter closes it";
  else if (t === "shape" || t === "trace") w = n < 3 ? `Click corner ${n + 1}` : "Click the next corner, or Enter closes it"; else if (t === "measure" && n === 1) w = "Click the second point"; else w = HINT[t] || "";
  if (!doc().plot && !w && !S.panel) w = `New project. <button type="button"${at("panel", "site")}>Start with the site</button>`;
  h.hidden = !w || S.shown === "view"; if (h._html !== w) { h._html = w; h.innerHTML = w; } hintAt();
}
function hintAt() {
  const h = $("#hint"); if (h.hidden) return; const tie = S.tool !== "select" && S.ptrPx; const p = $("#panel"), left = p ? p.offsetLeft + p.offsetWidth + 10 : 80, top = $("#head").offsetHeight + 10;
  h.style.left = (tie ? Math.max(76, Math.min(S.ptrPx[0] + 16, innerWidth - h.offsetWidth - 8)) : left) + "px"; h.style.top = (tie ? Math.max(top, Math.min(S.ptrPx[1] + 18, innerHeight - 90)) : top) + "px";
}
const say = (t) => { S.say = t; clearTimeout(S.sayT); S.sayT = setTimeout(() => { S.say = null; render(); }, 5000); render(); };

function openPanel(id, focus) { if (S.panel === id && !S.openKeep) { foldPanel(true); } else { S.panel = id; S.last = id; S.why = null; S.note = null; S.site = null; S.rows = null; S.front = "panel"; if (focus) S.focus = "#ph"; } S.openKeep = false; if (S.held) S.refit = true; render(); }
function foldPanel(force) {
  if (!S.panel) return true; const p = $("#panel");
  if (!force) { if (S.held) return false; if (S.draft.length) { render(); return false; } if (p?.querySelector("[data-dirty]")) { S.why = "Stays open: what you typed is not applied yet."; render(); return false; } }
  const was = S.panel; S.panel = null; S.why = null; S.rows = null; if (S.held) { S.held = false; S.refit = true; } if (p?.contains(document.activeElement)) S.focus = `#wall [data-arg="${was}"], #brand [data-arg="${was}"]`; render(); return true;
}
function setTool(t) {
  if (S.draft.length && t !== S.tool && S.tool !== "measure") { S.queue = t; return render(); }
  S.tool = t; S.draft = []; S.queue = null; S.ghost = null; S.mode = null; S.escOnce = false; if (t !== "select") S.sel = null; if (["room", "shape", "box", "bubble", "grid", "trace", "pin", "measure"].includes(t) && S.view === "3d") { S.view = "plan"; S.refit = true; } render();
}
function discard() { S.draft = []; S.escOnce = false; const q = S.queue; S.queue = null; if (q) S.tool = q; render(); }
const uid = () => "n" + (S.n = (S.n || 0) + 1);
const reportName = () => `${S.doc.name}, ${fmt(figures().bua, "A")}`;

function place1(pt) { // one click with a tool in the plan
  const d = S.doc, t = S.tool; S.escOnce = false;
  if (t === "box") { const o = S.opt.box, id = uid(), f = +o.f || null, name = f ? (d.items.some((i) => i.name === "Main house") ? "Element " + (d.items.length + 1) : "Main house") : "Box " + (d.items.length + 1); S.tool = "select"; S.ghost = null; S.sel = id; return commit(`${name} placed`, f ? "element.create" : "sketch.create", (d) => d.items.push({ id, name, sketch: !f, kind: "box", x: pt[0], y: pt[1], w: o.w, d: o.d, rot: 0, floors: f, fh: o.fh })); }
  if (t === "bubble") { const id = uid(); S.tool = "select"; S.ghost = null; S.sel = id; return commit("Bubble placed", "sketch.create", (d) => d.items.push({ id, name: "Bubble " + (d.items.length + 1), sketch: true, kind: "bubble", x: pt[0], y: pt[1], area: S.opt.bubble.a })); }
  if (t === "grid") { const el = d.items.filter((i) => !i.sketch && i.kind === "box").find((i) => inside(pt, outline(i))); if (!el) return say("Click inside an element"); const n = (s) => s.split(/[ ,]+/).map(Number).filter((x) => x > 0), a = n(S.opt.grid.a), b = n(S.opt.grid.b), sum = (l) => l.reduce((x, y) => x + y, 0); if (Math.abs(sum(a) - el.w) > 0.01 || Math.abs(sum(b) - el.d) > 0.01) return say(`The bays must add up to ${fmt(el.w, "L")} and ${fmt(el.d, "L")}`); S.tool = "select"; S.layers.grid = true; return commit("Grid set on " + el.name, "grid.set", (d) => { d.grid = { el: el.id, across: a, along: b }; }); }
  if (t === "pin") { S.tool = "select"; return commit("Pin dropped", "site.pin", (d) => { d.pin = d.pin || [D.project.pin.latitude, D.project.pin.longitude]; }); }
  if (t === "measure") { if (S.draft.length === 2) S.draft = []; S.draft.push(pt); if (S.draft.length === 2) say(`${fmt(Math.hypot(S.draft[0][0] - pt[0], S.draft[0][1] - pt[1]), "L")} between the points`); return render(); }
  if (t === "room") { const el = d.items.filter((i) => !i.sketch).find((i) => inside(pt, outline(i)) || near(pt, outline(i))); if (!el) return say(d.items.some((i) => !i.sketch) ? "Click inside an element" : "A room stands in an element. Draw a box with floors first");
    if (S.opt.room.how === "rect" && S.draft.length) { const a = S.draft[0]; if (Math.abs(a[0] - pt[0]) < 0.5 || Math.abs(a[1] - pt[1]) < 0.5) return say("That is too thin for a room"); return closeRoom([a, [pt[0], a[1]], pt, [a[0], pt[1]]]); } }
  S.draft.push(pt); render();
}
function closeRoom(o) { const type = roomType(), row = progRows().find((r) => r.type === type && r.stands === "not_drawn"), id = uid(), el = S.doc.items.find((i) => !i.sketch && (inside(o[0], outline(i)) || near(o[0], outline(i)))), name = row ? row.name : title(type); S.draft = []; S.opt.room.type = ""; const q = S.queue; S.queue = null; if (q) S.tool = q; commit(`${name} drawn on ${S.level}`, "space.place", (d) => d.rooms.push({ id, el: el?.id, level: S.level, name, type, o })); say(`${name}: ${fmt(shoe(o), "A")}${row ? ` of ${fmt(row.asked, "A")} asked` : ""}`); }
function closeOutline() { if (S.draft.length < 3) return; const o = S.draft; if (S.tool === "room") return closeRoom(o); if (S.tool === "trace") { S.draft = []; S.tool = "select"; return setPlot(o, "by tracing"); } const id = uid(); S.draft = []; const q = S.queue; S.queue = null; S.tool = q || "select"; S.sel = q ? null : id; commit("Free shape drawn", "sketch.create", (d) => d.items.push({ id, name: "Shape " + (d.items.length + 1), sketch: true, kind: "poly", pts: o, floors: null, fh: 3.2 })); }
function setPlot(o, how) { if (Math.abs(shoe(o) - 572) < 0.5 && o.length === 5) o = clone(D.plot.outline_m); S.refit = true; commit("Plot entered " + how, "site.plot", (d) => { d.plot = o; d.how = how; d.edges = o.map((_, i) => ({ role: i === 0 ? "front" : o.length === 5 ? ["", "side", "side", "rear", "side"][i] : i === Math.floor(o.length / 2) ? "rear" : "side", road: null })); }); }
function siteApply(k) {
  const g = (n) => $(`[data-k="site.${n}"]`)?.value; $$("#panel [data-dirty]").forEach((e) => delete e.dataset.dirty); S.why = null; S.siteErr = null;
  if (k === "coords") { const a = +g("lat"), b = +g("lon"); if (!(Math.abs(a) <= 90 && Math.abs(b) <= 180) || !g("lat")) return tell("siteApply:coords", "Latitude is from −90 to 90 and longitude from −180 to 180."); S.site = S.doc.plot ? null : "bearings"; return commit("Pin set", "site.pin", (d) => { d.pin = [a, b]; }); }
  if (k === "address") return tell("siteApply:address", "Searching needs the map service. Use Coordinates here.");
  if (k === "north") { const v = parse(g("north"), "deg"); return commit("North turned", "site.north", (d) => { d.north = v || 0; }); }
  if (k === "move") { const e = parse(g("e"), "L") || 0, n = parse(g("n"), "L") || 0; S.refit = true; commit("Plot moved", "site.move", (d) => { d.plot = d.plot.map((p) => [p[0] + e, p[1] + n]); }); return tell("siteApply:move", `Moved ${fmt(e, "L")} east and ${fmt(n, "L")} north. Undo brings it back.`); }
  const r = readRows().filter((x) => x[1] !== ""); let a = 0, p = [0, 0], o = []; r.forEach((x, i) => { a = k === "bearings" ? +x[0] : i === 0 ? 90 : a + 180 - +x[0]; const t = a * Math.PI / 180; o.push(p); p = [p[0] + x[1] * Math.sin(t) * 1, p[1] + x[1] * Math.cos(t)]; });
  if (k === "sides") { a = 90; p = [0, 0]; o = []; r.forEach((x) => { o.push(p); const t = a * Math.PI / 180; p = [p[0] + x[1] * Math.sin(t), p[1] + x[1] * Math.cos(t)]; const next = r[(o.length) % r.length]; a -= 180 - +next[0]; }); }
  const miss = Math.hypot(p[0], p[1]); S.rows = readRows(); if (o.length < 3 || Number.isNaN(miss)) { S.siteErr = "Enter at least three sides."; return render(); } if (miss > 0.1) { S.siteErr = `The outline does not close: it misses by ${fmt(miss, "L")}. Check the last side.`; return render(); }
  S.rows = null; S.site = null; setPlot(o.map((q) => q.map((v) => Math.round(v * 1000) / 1000)), k === "bearings" ? "by bearings and distances" : "by sides and angles");
}
const readRows = () => { const l = []; $$('#panel [data-kind="row"]').forEach((e) => { const [, i, j] = e.dataset.k.split("."); (l[i] ||= [])[j] = e.value.trim(); }); return l; };
const tell = (key, text) => { S.note = { key, text }; render(); };

const ACT = {
  panel: (id, e) => openPanel(id, e?.detail === 0), hold: () => { S.held = !S.held; S.refit = true; S.why = null; render(); },
  tool: setTool, undo, redo, theme: () => { S.theme = S.theme === "dark" ? "light" : "dark"; render(); }, unit: () => { S.unit = S.unit === "m" ? "ft" : "m"; S.bad = null; render(); },
  view: (v) => { S.view = v; S.refit = true; render(); }, openView: (v) => { if (v === "prog") { S.panel = "programme"; } else S.view = v; S.refit = true; render(); }, closeView: (v) => { S.view = v === "plan" ? "3d" : "plan"; S.refit = true; render(); }, goLevel: (l) => { S.level = l; if (S.view === "3d") { S.view = "plan"; S.refit = true; } render(); },
  snap: () => { S.snap = !S.snap; render(); }, ann: () => { S.ann = !S.ann; render(); }, annSize: (v) => { S.annSize = v; render(); }, fit: () => { S.refit = true; render(); }, zoom: (n) => { zoomAt(+n > 0 ? 1.25 : 0.8); }, cam: (n) => { S.cam = { name: n, ...{ North: { az: 180, el: 0 }, South: { az: 0, el: 0 }, East: { az: -90, el: 0 }, West: { az: 90, el: 0 }, Top: { az: 0, el: 90 }, Under: { az: 0, el: -90 }, "South-east": { az: -45, el: 35.26 } }[n] }; S.refit = true; render(); }, drag3: (m) => { S.drag3 = m; render(); }, style: (v) => { S.style = v; if (S.view === "plan") { S.view = "3d"; S.refit = true; } render(); },
  screen: (v) => { if (v === "fold") { S.panel = null; S.held = false; C.open = false; S.shown = "open"; } else if (v === "view") { S.shown = "view"; } else { if (S.shown !== "view") S.panel = S.last === "views" ? "elements" : S.last || "elements"; S.shown = "open"; } S.refit = true; render(); },
  page: (p) => { S.page = p || null; S.note = null; if (p !== "projects") S.panel = null; render(); }, openSample: () => { S.doc = sampleDoc(); S.undo = []; S.redo = []; S.page = null; S.sel = null; S.panel = null; S.preview = null; C.run = null; S.refit = true; render(); },
  create: () => { const n = $('[data-k="new.name"]').value.trim(); if (!n) return tell("create:", "Type a name first."); S.doc = emptyDoc(n); S.undo = []; S.redo = []; S.log = []; S.page = null; S.sel = null; S.panel = "site"; S.last = "site"; S.site = "coords"; S.preview = null; C.run = null; C.past = []; S.refit = true; S.focus = '[data-k="site.lat"]'; render(); },
  mode: (m) => { S.mode = m || null; S.modeForm = {}; render(); }, modeDo: () => { const f = S.modeForm, id = S.sel; S.mode = null; commit("Moved " + find(id).name, "object.move", (d) => shift(d, id, f.e || 0, f.n || 0)); },
  del: () => { const id = S.sel, s = find(id); if (!s) return; S.sel = null; commit(s.name + " deleted", "object.delete", (d) => { d.items = d.items.filter((i) => i.id !== id); d.rooms = d.rooms.filter((r) => r.id !== id && r.el !== id); if (d.grid?.el === id) d.grid = null; }); },
  promote: (k) => { const id = S.sel, s = find(id); if (k === "element") { commit(s.name + " is now an element", "sketch.promote", (d) => { const i = d.items.find((x) => x.id === id); if (i.kind === "bubble") { const r = Math.sqrt(i.area / Math.PI); Object.assign(i, { kind: "poly", pts: outline(i).map((p) => p.map((v) => Math.round(v * 100) / 100)) }); } i.sketch = false; i.floors = i.floors || 1; i.fh = i.fh || 3.2; }); return; } const host = S.doc.items.find((i) => !i.sketch && outline(s).every((p) => near(p, outline(i)))); if (!host) return say("A room stands inside an element. Move the sketch into one first"); S.sel = null; commit(s.name + " is now a room", "sketch.promote", (d) => { d.items = d.items.filter((i) => i.id !== id); d.rooms.push({ id: "r" + id, el: host.id, level: S.level, name: s.name, type: "living_room", o: outline(s) }); }); },
  discard, unqueue: () => { S.queue = null; render(); }, back: () => { S.draft.pop(); render(); }, closeOutline, roomHow: (v) => { S.opt.room.how = v; S.draft = []; render(); },
  siteForm: (k) => { if (k === "trace" || k === "pin") { S.site = k; return setTool(k); } S.site = S.site === k ? null : k; S.rows = null; S.siteErr = null; S.note = null; render(); }, openSite: (k) => { S.panel = "site"; S.site = k; render(); }, siteApply, rowAdd: () => { S.rows = [...readRows(), ["", ""]]; render(); }, rowDel: () => { S.rows = readRows().slice(0, -1); render(); },
  roles: () => commit("Proposed roles used", "site.roles", (d) => { d.edges.forEach((e, i) => { e.role = i === 0 ? "front" : i === Math.floor((d.edges.length + 1) / 2) ? "rear" : "side"; }); }), front: (i) => commit(`Edge ${+i + 1} is the front`, "site.roles", (d) => { d.edges.forEach((e, k) => { if (e.role === "front") { e.role = "side"; } if (k === +i) { e.role = "front"; e.road = e.road || null; } }); }),
  byelaw: () => { const g = (k) => $(`[data-k="${k}"]`), road = g("bl.road") ? parse(g("bl.road").value, "L") : null, fr = +(g("bl.front")?.value ?? 0), area = g("bl.area")?.value || ""; $$("#panel [data-dirty]").forEach((e) => delete e.dataset.dirty); commit("Bye-law applied", "rules.attach", (d) => { d.byelaw = true; if (d.plot) { d.edges.forEach((e, i) => { if (e.role === "front") e.role = "side"; if (i === fr) { e.role = "front"; e.road = road || e.road; } }); d.area = area; } }); },
  openFold: (k) => { S.open[k] = true; if (S.panel !== "rules") { S.panel = "rules"; S.last = "rules"; } S.focus = `[data-fold="${k}"] > summary`; render(); }, valueOk: (v) => commit("Bye-law value confirmed", "rules.confirm", (d) => { d.confirmed["v:" + v] = true; }), valueFix: (v) => { S.fixing = S.fixing === v ? null : v; render(); }, confirm: (a) => commit("Confirmed: " + a, "register.confirm", (d) => { d.confirmed[a] = true; }),
  verdict: () => { S.openKeep = true; openPanel("rules"); }, pick: (id) => { S.sel = id || null; S.mode = null; const r = S.sel && doc().rooms.find((x) => x.id === id); if (r) S.level = r.level; render(); },
  show: (a) => { const [id, el, l] = a.split("|"); S.issueOn = id; if (l) S.level = l; if (el) S.sel = el; if (S.view === "3d") { S.view = "plan"; S.refit = true; } render(); }, look: () => { S.looked = "Looked at just now"; render(); }, dismiss: (i) => { S.dismissing = S.dismissing === i ? null : i; S.focus = '[data-k="reason"]'; render(); }, reopen: (i) => commit("Issue opened again", "issue.open", (d) => { delete d.dismissed[i]; }),
  fix: (id) => { const br = figures().broken.find((b) => b.id === id); S.open.repairs = true; if (br?.fix) { const before = clone(S.doc); commit("Repair tried: floors", "object.set_parameter", (d) => { const i = d.items.find((x) => x.id === br.el), was = i.floors; i.floors = 3; d.repairs.unshift({ text: `${i.name}: floors from ${was} to 3. Height is now ${fmt(height(i), "L")}, and ${fmt(15, "L")} is allowed.`, state: "Waits for you", before: { ...before, repairs: [] }, what: "The Rule adviser read clause 3.2.3 and set three floors, the number clause 4.1.1 allows. The rules were then read again." }); }, "Rule adviser"); } else { const c = [...figures().broken, ...checksNow()].find((x) => x.id === id); commit("Repair looked for", "issue.fix", (d) => d.repairs.unshift({ text: c.text, state: "No repair found", what: "Moving rooms needs the core, which this prototype does not hold. Nothing was changed." })); } S.focus = '[data-fold="repairs"] > summary'; },
  repKeep: (i) => commit("Repair kept", "repair.keep", (d) => { d.repairs[i].state = "Kept"; }), repNo: (i) => { const b = S.doc.repairs[i]; commit("Repair refused", "repair.refuse", (d) => { const list = d.repairs; if (b.before) Object.assign(d, clone(b.before)); d.repairs = list; d.repairs[i].state = "Refused"; }); }, repWhat: (i) => tell("repWhat:" + i, S.doc.repairs[i].what), repPast: (i) => { S.past = clone(S.doc.repairs[i].before); S.sel = null; render(); }, now: () => { S.past = null; render(); },
  report: () => { S.making = true; render(); setTimeout(() => { S.making = false; S.doc.reports.unshift(reportName()); S.log.unshift({ who: "You", words: "Feasibility report made", code: "report.generate", ok: true }); render(); }, window.FAST ? 50 : 1200); }, reportFile: (k) => { if (S.doc.reports[0] !== reportName()) S.doc.reports.unshift(reportName()); tell("reportFile:" + k, `The report of the design as it stands is made. The ${k === "PDF" ? "PDF" : "spreadsheet"} itself is written by the server, which this prototype does not have.`); },
  layer: (k) => { S.solo = null; S.layers[k] = !S.layers[k]; render(); }, solo: (k) => { S.solo = S.solo === k ? null : k; render(); }, layAll: () => { S.solo = null; for (const k in S.layers) S.layers[k] = true; render(); }, laySet: () => { S.set = { ...S.layers }; tell("laySet:", "Saved: what is shown now can be brought back with Use the set."); }, layUse: () => { S.solo = null; S.layers = { ...S.set }; render(); },
  progTab: (v) => { S.progTab = v; render(); }, progBy: (v) => { S.progBy = v; render(); }, more: (id) => { S.moreOn = S.moreOn === id ? null : id; render(); }, rowRemove: (id) => commit("Room removed from the programme", "programme.remove", (d) => { d.prog = d.prog.filter((p) => p.id !== id); }), rowNew: () => { const id = uid(); S.progTab = "rooms"; S.progFilter = "All"; S.progBy = "Rooms"; S.focus = `[data-k="prog.${id}.name"]`; commit("Room added to the programme", "programme.add", (d) => d.prog.push({ id, name: "New room", type: "store", count: 1, asked: 10 })); }, template: () => commit("Villa template used", "programme.template", (d) => { d.prog = sampleDoc().prog; d.adj = clone(D.adjacency); }), progEmpty: () => commit("Programme emptied", "programme.clear", (d) => { d.prog = []; }), importList: () => { S.importing = !S.importing; S.focus = '[data-k="import"]'; render(); }, importDo: () => { const t = $('[data-k="import"]').value.trim().split(/\n/).map((l) => l.split(/\t|,|;/).map((x) => x.trim())).filter((c) => c[0]); if (!t.length) return tell("importDo:", "Paste at least one row first."); S.importing = false; commit(t.length + " rooms imported", "programme.import", (d) => t.forEach((c) => { const n = +c[1] || 1; d.prog.push({ id: uid(), name: c[0], type: SPACES.find((s) => title(s).toLowerCase() === c[0].toLowerCase()) || "store", count: n, asked: parse(c[2] || "10", "A") || 10 }); })); },
  adj: (a) => commit("Adjacency changed", "programme.adjacency", (d) => { const [x, y] = a.split("|"), i = d.adj.findIndex((r) => (r[0] === x && r[1] === y) || (r[0] === y && r[1] === x)), o = ["", "A", "N", "X", "F"], cur = i < 0 ? "" : d.adj[i][2], nx = o[(o.indexOf(cur) + 1) % 5]; if (i < 0) d.adj.push([x, y, nx]); else d.adj[i][2] = nx; }), csv: () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeffRoom,Type,Number,Asked m2,Drawn m2,Stands\n" + progRows().map((r) => `"${r.name}",${title(r.type)},${r.count},${r.asked.toFixed(2)},${r.drawn.toFixed(2)},${STANDS[r.stands]}`).join("\n")], { type: "text/csv" })); a.download = "room-list.csv"; a.click(); tell("csv:", "room-list.csv is in your downloads."); },
  who: (v) => { S.who = v; render(); }, later: (id) => { const p = FEATURES.P.find((x) => x.id === id); tell("later:" + id, `${esc(p.name)} is not built yet. It is planned for phase ${p.phase}.`); }, tell: (k) => tell("tell:" + k, TELL[k] || "Changing this agent needs the server. Nothing was changed."),
  chat: (v) => { C.open = v === "open"; if (C.open) { S.front = "chat"; S.focus = '[data-k="chat"]'; } else { C.drawer = null; C.keepShut = true; setTimeout(() => { C.keepShut = false; }, 150); S.focus = "#chat button, #chat input"; } render(); }, drawer: (k) => { C.drawer = C.drawer === k ? null : k; C.log = null; render(); }, chip: () => { C.chip = false; render(); }, send: () => { const i = $('[data-k="chat"]'), t = i.value.trim(); if (!t) { C.open = true; S.focus = '[data-k="chat"]'; return render(); } i.value = ""; delete i.dataset.dirty; ask(understand(t), t); }, ask: (k) => { ask(k); }, askSel: () => { C.open = true; C.drawer = null; C.chip = true; if (C.run && !working() && C.run.state !== "choose") { C.past.unshift(C.run); C.run = null; } S.focus = '[data-k="chat"]'; render(); },
  stop: () => { C.run.state = "stopping"; render(); if (window.FAST) step(); }, again: () => { const r = C.run; ask(r.kind, r.words); }, seen: () => { C.run.seen = true; render(); }, newAsk: () => { if (C.run) C.past.unshift(C.run); C.run = null; C.drawer = null; S.preview = null; S.focus = '[data-k="chat"]'; render(); }, recall: (i) => { const l = [C.run, ...C.past].filter(Boolean), r = l[i]; C.past = l.filter((x) => x !== r); C.run = r; C.drawer = null; render(); },
  preview: (i) => { S.preview = S.preview === +i ? null : +i; render(); }, keep: (i) => { i = +i; const r = C.run, it = optionItems(i); r.state = "kept"; r.kept = COLS()[i].t; S.preview = null; S.sel = null; if (it) commit(r.kept + " kept", "option.keep", (d) => { d.items = [...it, ...d.items.filter((x) => x.sketch)]; d.rooms = []; d.grid = null; d.option = r.kept; }, "You"); else render(); r.can = !!it; }, keepBrief: () => { C.run.state = "kept"; C.run.kept = "4 rows".replace("4", D.brief.added.length); commit("Rows from the brief added", "programme.propose", (d) => D.brief.added.forEach((a) => { const n = /home/.test(a.words) && C.fix ? C.fix : a.name; d.prog.push({ id: uid(), name: n + (d.prog.some((p) => p.name === n) ? ", from the brief" : ""), type: n === "Home theatre" ? "home_theatre" : a.type.toLowerCase(), count: a.count, asked: a.area / a.count }); })); }, discardAll: () => { C.run.state = "discarded"; S.preview = null; render(); }, goBack: () => { if (C.run.can !== false) undo(); C.run.state = "discarded"; render(); },
  agentLog: (n) => { C.log = n || null; render(); }, agentSwitch: (id) => { S.agents[id] = S.agents[id] === false; render(); }, token: (v) => { S.token = v ? "shown once here, sample only" : null; render(); }, copyToken: () => { navigator.clipboard?.writeText(S.token).catch(() => {}); tell("copyToken:", "Copied."); },
};
function shift(d, id, e, n) { const i = d.items.find((x) => x.id === id) || d.rooms.find((x) => x.id === id); if (!i) return; const m = (p) => [p[0] + e, p[1] + n]; if (i.o) i.o = i.o.map(m); else if (i.kind === "poly") i.pts = i.pts.map(m); else { i.x += e; i.y += n; } if (!i.o) i.gone = [(i.gone?.[0] || 0) + e, (i.gone?.[1] || 0) + n]; if (!i.o) d.rooms.filter((r) => r.el === id).forEach((r) => { r.o = r.o.map(m); }); }

/** A field was entered. */
function setValue(k, raw, kind, e) {
  if (kind === "keep" || kind === "row" || k.startsWith("site.") || k.startsWith("bl.") || k === "new.name" || k === "signin") return "keep";
  const v = kind === "b" ? e.checked : parse(raw, kind); S.bad = null;
  if (kind !== "t" && kind !== "b" && Number.isNaN(v)) { if (raw.trim() === "" && /floors|\.f$|road/.test(k)) return setValue2(k, null); S.bad = { k, v: raw, text: kind === "L" ? (S.unit === "ft" ? "Type a length such as 12′-6 1/2″" : "Type a length such as 14.00") : "Type a number" }; return render(); }
  const low = /^(sel\.(w|d|fh|area|floors)|opt\.box\.(w|d|fh)|opt\.bubble)/.test(k); if (low && v <= 0) { S.bad = { k, v: raw, text: "It must be more than zero" }; return render(); }
  setValue2(k, v);
}
function setValue2(k, v) {
  const [a, b, c] = k.split(".");
  if (k === "find") S.find = v; else if (k === "planFind") S.planFind = v; else if (k === "level") S.level = v; else if (k === "tol") S.tol = v; else if (k === "progFilter") S.progFilter = v; else if (k === "briefType") C.fix = v; else if (a === "chatf") C.form[b] = v;
  else if (["ann", "block", "planned", "less", "exact", "unit", "grouping", "theme", "density"].includes(k)) { S[k] = v; if (k === "planned" && !v && S.panel === "planned") S.panel = null; } else if (a === "annOn") S.annOn[b] = v; else if (a === "notify") S.notify[b] = v; else if (a === "opt") S.opt[b][c] = v; else if (a === "mode") S.modeForm[b] = v; else if (a === "map") S.map[b] = v;
  else if (a === "more") (S.more[b] ||= {})[c] = v; else if (k === "reason") { const id = S.dismissing; S.dismissing = null; if (v) return commit("Issue dismissed", "issue.dismiss", (d) => { d.dismissed[id] = v; }); }
  else if (a === "doc") return commit(`${{ name: "Project name", area: "Area class", circle: "Circle rate", circ: "Circulation" }[b]} set`, "project.set", (d) => { d[b] = b === "circ" ? v / 100 : v; });
  else if (a === "edge") return commit(`Edge ${+b + 1} changed`, "site.roles", (d) => { if (c === "role" && v === "front") d.edges.forEach((e) => { if (e.role === "front") e.role = "side"; }); d.edges[b][c] = v; }); else if (a === "val") return commit("Bye-law value corrected", "rules.correct", (d) => { d.confirmed["v:" + k.slice(4)] = v || true; });
  else if (a === "ans") return commit("Answer given", "register.set", (d) => { d.answers[k.slice(4)] = v; }); else if (a === "prog") return commit("Programme changed", "programme.set", (d) => { d.prog.find((p) => p.id === b)[c] = v; });
  else if (a === "sel") { const id = S.sel, s = find(id); if (b === "floors") v = v == null ? null : Math.round(v); return commit(`${s.name}: ${{ name: "name", w: "width", d: "depth", floors: "floors", fh: "floor height", rot: "angle", area: "area", type: "type" }[b]} set`, "object.set_parameter", (d) => { (d.items.find((i) => i.id === id) || d.rooms.find((i) => i.id === id))[b] = v; }); }
  render();
}

/* ---- pointer ---- */
const toW = (x, y) => [(x - V.plan.ox) / V.plan.s, (V.plan.oy - y) / V.plan.s];
function snapped(p) { if (!S.snap) return p; const d = doc(), near1 = [...(d.plot || []), ...d.items.filter((i) => i.kind !== "bubble").flatMap(outline), ...d.rooms.filter((r) => r.level === S.level).flatMap((r) => r.o)].find((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) * V.plan.s < 9); return near1 ? [...near1] : p.map((v) => Math.round(v * 10) / 10); }
function zoomAt(f, x, y) { const r = regions(); for (const k of ["plan", "d3"]) { const v = V[k], g = r[k]; if (!v || !g) continue; const cx = x ?? g.w / 2, cy = y ?? r.H / 2; if (x != null && k !== (S.overView || "plan")) continue; const s = Math.max(2, Math.min(220, v.s * f)), q = s / v.s; v.ox = cx - (cx - v.ox) * q; v.oy = cy - (cy - v.oy) * q; v.s = s; } render(); }
/** What a press on the plan takes: first the element, and once it or one of its rooms is chosen, the room under the pointer. */
const taken = (id) => { const r = doc().rooms.find((q) => q.id === id), s = S.sel; return !r?.el || s === r.el || doc().rooms.some((q) => q.id === s && q.el === r.el) ? id : r.el; };
/** The chosen thing, when the pointer is on it. A chosen element is held by its rooms too. */
const heldBy = (id) => (S.sel && id && (id === S.sel || doc().rooms.some((q) => q.id === id && q.el === S.sel)) ? S.sel : null);
const drag = { on: null }, fingers = new Map();
$("#canvas").addEventListener("pointerdown", (e) => {
  const svg = e.target.closest("svg.view"); if (!svg || e.target.closest("[data-act]")) return; const x = e.clientX - svg.getBoundingClientRect().left, y = e.clientY; fingers.set(e.pointerId, [x, y]);
  if (fingers.size === 2) { const [a, b] = [...fingers.values()]; drag.on = { kind: "pinch", v: svg.dataset.view, L: Math.hypot(a[0] - b[0], a[1] - b[1]) }; return; }
  try { svg.parentNode.setPointerCapture(e.pointerId); } catch { /* a scripted pointer */ }
  const v = svg.dataset.view, item = e.target.closest("[data-item]")?.dataset.item || null, held = heldBy(item), h = e.target.closest("[data-h]")?.dataset.h, bub = e.target.closest("[data-bub]")?.dataset.bub, w = v === "plan" ? toW(x, y) : null;
  const kind = e.button === 1 || (v === "plan" && S.tool !== "select") ? "pan" : v === "d3" ? S.drag3 : h ? "handle" : bub ? "bub" : held && !S.past ? "move" : "pan";
  drag.on = { kind, v, item: kind === "move" ? held : item, press: item && taken(item), h, bub, x, y, w, last: [x, y], moved: false, left: svg.getBoundingClientRect().left, before: clone(S.doc) };
});
addEventListener("pointermove", (e) => {
  S.overView = e.target.closest?.("svg.view")?.dataset.view || S.overView; const g = drag.on, svg = e.target.closest?.("svg.view");
  if (!g) { if (svg?.dataset.view === "plan" && V.plan && !S.page) { const w = toW(e.clientX - svg.getBoundingClientRect().left, e.clientY); S.ptrPx = [e.clientX, e.clientY];
      if (S.tool === "box" || S.tool === "bubble") { S.ghost = snapped(w); draw(); } else if (S.draft.length) { S.ptr = snapped(w); draw(); }
      const id = S.tool === "select" ? taken(e.target.closest("[data-item]")?.dataset.item || null) : null; if (id !== S.hover) { S.hover = id; draw(); } hintAt(); } else if (S.ghost || S.hover) { S.ghost = S.hover = null; draw(); } return; }
  const x = e.clientX - (g.left || 0), y = e.clientY; if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [x, y]);
  if (g.kind === "pinch") { const [a, b] = [...fingers.values()]; if (!b) return; const L = Math.hypot(a[0] - b[0], a[1] - b[1]); S.overView = g.v; zoomAt(L / g.L, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); g.L = L; down = false; return; }
  if (!g.moved && Math.hypot(x - g.x, y - g.y) < 4) return; g.moved = true; const v = V[g.v === "plan" ? "plan" : "d3"], dx = x - g.last[0], dy = y - g.last[1]; g.last = [x, y];
  if (g.kind === "pan") { v.ox += dx; v.oy += dy; draw(); return; }
  if (g.kind === "orbit") { S.cam = { az: S.cam.az + dx * 0.4, el: Math.max(-90, Math.min(90, S.cam.el + dy * 0.3)), name: "your own side" }; draw(); return; }
  const w = toW(x, y), d = clone(g.before), i = d.items.find((q) => q.id === (g.item || S.sel)) || d.rooms.find((q) => q.id === (g.item || S.sel)), r = (n) => (S.snap ? Math.round(n * 10) / 10 : n);
  if (g.kind === "move") shift(d, i.id, r(w[0] - g.w[0]), r(w[1] - g.w[1])); if (g.kind === "handle") pull(i, g.h, w, r);
  if (g.kind === "bub") slideGrid(d, g.bub, g.bub[0] === "x" ? r(w[0] - g.w[0]) : r(w[1] - g.w[1]));
  S.doc = d; draw(); props(); block(); wall();
});
function pull(i, h, w, r) {
  if (h[0] === "c") { i.pts[+h.slice(1)] = w.map(r); return; }
  if (h === "rot") { let a = -Math.atan2(w[0] - i.x, w[1] - i.y) * 180 / Math.PI; i.rot = S.snap ? Math.round(a / 15) * 15 : Math.round(a); return; }
  const a = (i.rot || 0) * Math.PI / 180, ax = { e: [Math.cos(a), Math.sin(a)], w: [-Math.cos(a), -Math.sin(a)], n: [-Math.sin(a), Math.cos(a)], s: [Math.sin(a), -Math.cos(a)] }[h], k = h === "e" || h === "w" ? "w" : "d", L = Math.max(1, r((w[0] - i.x) * ax[0] + (w[1] - i.y) * ax[1] + i[k] / 2)), g = (L - i[k]) / 2; i.x += ax[0] * g; i.y += ax[1] * g; i[k] = L;
}
function slideGrid(d, b, by) { const l = b[0] === "x" ? d.grid.across : d.grid.along, i = +b.slice(1); if (i < 1 || i >= l.length) return; by = Math.max(-l[i - 1] + 1, Math.min(l[i] - 1, by)); l[i - 1] = +(l[i - 1] + by).toFixed(2); l[i] = +(l[i] - by).toFixed(2); }
function up(e) {
  fingers.delete(e.pointerId); const g = drag.on; if (!g) return; if (g.kind === "pinch") { if (!fingers.size) drag.on = null; return; } drag.on = null;
  if (g.moved) { if (["move", "handle", "bub"].includes(g.kind)) { const after = S.doc; S.doc = g.before; const n = (find(g.item || S.sel) || {}).name || "Grid"; commit(`${n} ${g.kind === "move" ? "moved" : "changed"}`, "object.set_parameter", (d) => Object.assign(d, after)); } else render(); return; }
  if (e.type === "pointercancel") return;
  if (g.v === "plan" && S.tool !== "select" && g.w) return place1(snapped(g.w));
  if (g.h || g.bub) return; if (S.past) return; S.sel = g.press || null; S.mode = null; C.chip = true; const r = S.sel && doc().rooms.find((x) => x.id === S.sel); if (r && g.v === "d3") S.level = r.level; render();
}
addEventListener("pointerup", up); addEventListener("pointercancel", up);
$("#canvas").addEventListener("dblclick", (e) => { if (S.draft.length >= 3) { closeOutline(); } });
$("#canvas").addEventListener("wheel", (e) => { e.preventDefault(); const svg = e.target.closest("svg.view"); if (!svg) return; S.overView = svg.dataset.view; zoomAt(Math.exp(-e.deltaY * 0.0014), e.clientX - svg.getBoundingClientRect().left, e.clientY); }, { passive: false });

/* ---- outside presses fold a panel, unless something holds it ---- */
addEventListener("pointerdown", (e) => {
  hideTip(); down = true; const t = e.target; if (t.closest(".grip")) return grip(e); if (S.page || !S.panel || t.closest("#panel, #wall, #brand, #tools")) { if (C.open && !t.closest("#chat") && t.closest("#canvas")) quietChat(); return; }
  if (S.tool !== "select" && t.closest("#canvas, #tools")) return; if (t.closest("[data-act=front]")) return; foldPanel(false); if (C.open && t.closest("#canvas")) quietChat();
}, true);
/** A press on the drawing folds the chat too, unless a choice waits in it or words are typed. */
function quietChat() { if ($('[data-k="chat"]')?.value || C.run?.state === "choose") return; C.open = false; C.drawer = null; render(); }
addEventListener("pointerup", () => setTimeout(() => { const again = down === "again"; down = false; if (again) render(); }), true); addEventListener("pointercancel", () => { down = false; render(); }, true);
function grip(e) { const id = S.panel, x0 = e.clientX, w0 = $("#panel").offsetWidth, mv = (m) => { S.wide[id] = Math.max(200, Math.min(900, w0 + m.clientX - x0)); place(); chatGeometry(); }, off = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", off); render(); }; addEventListener("pointermove", mv); addEventListener("pointerup", off); }

document.addEventListener("click", (e) => { const b = e.target.closest("[data-act]"); if (!b || b.disabled) return; down = false; if (b.dataset.act !== "tell") S.note = null; ACT[b.dataset.act](b.dataset.arg, e); });
document.addEventListener("input", (e) => { const t = e.target; if (!t.dataset.k) return; if (t.dataset.kind === "live") return setValue2(t.dataset.k, t.value); if (t.type !== "checkbox" && t.tagName !== "SELECT") t.dataset.dirty = 1; const last = t.dataset.kind === "row" && $$('#panel [data-kind="row"]'); if (last && t === last[last.length - 1] && S.rows !== null) { /* a new side opens by itself */ } if (last && last.indexOf(t) >= last.length - 2 && !S.doc.plot && last.length < 24) { S.rows = [...readRows(), ["", ""]]; render(); } });
document.addEventListener("change", (e) => { const t = e.target; if (!t.dataset.k || t.dataset.kind === "live") return; if (setValue(t.dataset.k, t.value, t.dataset.kind, t) !== "keep") { delete t.dataset.dirty; t.closest("#panel, #props, #tools")?.removeAttribute("x"); const h = t.closest("#panelAt, #propsAt, #tools, #chat, #block"); if (h) h._html = null; if (S.why) S.why = null; } });
document.addEventListener("focusin", (e) => { const row = e.target.closest("[data-row]")?.dataset.row; if (row && S.rowOn !== row) { const r = progRows().find((x) => x.id === row); S.rowOn = row; S.rowRoom = r?.ids[0]; if (r?.level) S.level = r.level; render(); } if (!row && S.rowRoom && !e.target.closest("#panel")) { S.rowOn = S.rowRoom = null; render(); } if (e.target.matches("#chat input[data-k=chat]") && !C.open && !working() && !C.keepShut) { C.open = true; S.front = "chat"; render(); } });
document.addEventListener("toggle", (e) => { if (e.target.dataset?.fold) { S.open[e.target.dataset.fold] = e.target.open; const h = e.target.closest("#panelAt, #propsAt, #chat"); if (h) h._html = null; } }, true);

/* ---- names on hover and focus ---- */
let tipT; const tip = $("#tip"); function hideTip() { clearTimeout(tipT); tip.hidden = true; }
function showTip(b) { const k = b.dataset.key, n = b.dataset.tip; if (!n) return; tip.innerHTML = esc(n) + (k ? `<b>${esc(k)}</b>` : ""); tip.hidden = false; const r = b.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.max(4, Math.min(r.left, innerWidth - w - 4)) + "px"; tip.style.top = (r.bottom + 4 + h > innerHeight ? r.top - h - 4 : r.bottom + 4) + "px"; }
document.addEventListener("pointerover", (e) => { if (e.pointerType === "touch") return; const b = e.target.closest("[data-tip]"); clearTimeout(tipT); if (b) tipT = setTimeout(() => showTip(b), 350); else if (!e.target.closest("#tip")) tipT = setTimeout(hideTip, 120); });
document.addEventListener("focusin", (e) => { const b = e.target.closest("[data-tip]"); if (b && e.target.matches(":focus-visible")) showTip(b); else hideTip(); });

/* ---- keys ---- */
addEventListener("keydown", (e) => {
  const t = e.target, typing = t.matches?.("input:not([type=checkbox]), textarea, select"), k = e.key, on = t.closest?.("#canvas");
  if (k === "Escape") return escape(e, typing);
  if (S.page) return;
  if (k === "Enter" && t.dataset?.k === "chat") { e.preventDefault(); return ACT.send(); }
  if (k === "Enter" && t.dataset?.kind === "row") { e.preventDefault(); const l = $$('#panel [data-kind="row"]'), n = l[l.indexOf(t) + 1]; return n ? n.focus() : siteApply(S.site); }
  if (k === "Enter" && t.dataset?.k?.startsWith("site.")) { e.preventDefault(); return siteApply(S.site); }
  if ((e.ctrlKey || e.metaKey) && !e.altKey) { const z = k.toLowerCase(); if (z === "z" && !typing) { e.preventDefault(); e.shiftKey ? redo() : undo(); } if (z === "y" && !typing) { e.preventDefault(); redo(); } return; }
  if (k === "F2") { e.preventDefault(); return openPanel("history", true); } if (k === "F4" && !e.altKey) { e.preventDefault(); return ACT.screen(S.panel || C.open ? "fold" : "open"); }
  if (typing || e.altKey) return;
  if (k === "Enter" && S.draft.length >= 3 && !t.closest("button")) { e.preventDefault(); return closeOutline(); } if (k === "Backspace" && S.draft.length) { e.preventDefault(); return ACT.back(); }
  const tool = { v: "select", m: "measure", b: "box", u: "bubble", p: "shape", r: "room", g: "grid" }[k.toLowerCase()]; if (tool) return setTool(tool);
  if (/^[1-9]$/.test(k)) return openPanel(BOXES[k - 1][0], true); if (k === "0" && S.planned) return openPanel("planned", true); if (k === "/") { e.preventDefault(); return ACT.chat("open"); } if (k === "?") return openPanel("help", true);
  if (k.toLowerCase() === "f") return ACT.fit(); if (k.toLowerCase() === "s") return ACT.snap(); if (k.toLowerCase() === "n") return ACT.ann(); if (k === "+" || k === "=") return zoomAt(1.25); if (k === "-") return zoomAt(0.8); if (k === "Delete" && S.sel) return ACT.del();
  const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[k];
  if (t.closest?.(".grip") && arrow) { e.preventDefault(); S.wide[S.panel] = $("#panel").offsetWidth + arrow[0] * 16; return render(); }
  if (on && (k === "Enter" || k === " ")) { const i = t.closest("[data-item]")?.dataset.item; if (t.dataset.act) { e.preventDefault(); return ACT[t.dataset.act](t.dataset.arg); } if (i) { e.preventDefault(); S.sel = i; render(); } return; }
  if (!arrow || !(on || t === document.body)) return; e.preventDefault(); const h = t.closest?.("[data-h]")?.dataset.h, bub = t.closest?.("[data-bub]")?.dataset.bub, s = S.sel && find(S.sel);
  if (h && s) return commit(s.name + " changed", "object.set_parameter", (d) => { const i = d.items.find((x) => x.id === S.sel); if (h === "rot") i.rot = ((i.rot || 0) + (arrow[0] + arrow[1] > 0 ? -15 : 15)) % 360; else if (h[0] === "c") { const p = i.pts[+h.slice(1)]; p[0] += arrow[0] * 0.1; p[1] += arrow[1] * 0.1; } else { const key = h === "e" || h === "w" ? "w" : "d", o = h === "e" || h === "w" ? arrow[0] * (h === "e" ? 1 : -1) : arrow[1] * (h === "n" ? 1 : -1); if (!o) return; i[key] = +(i[key] + o * 0.1).toFixed(2); const a = (i.rot || 0) * Math.PI / 180, sg = (h === "e" || h === "n" ? 1 : -1) * o * 0.05; if (key === "w") { i.x += Math.cos(a) * sg; i.y += Math.sin(a) * sg; } else { i.x -= Math.sin(a) * sg; i.y += Math.cos(a) * sg; } } });
  if (bub) return commit("Grid changed", "grid.set", (d) => slideGrid(d, bub, (bub[0] === "x" ? arrow[0] : arrow[1]) * 0.1));
  const v3 = t.closest?.('[data-view="d3"]') || S.view === "3d"; if (v3) { if (e.shiftKey) { V.d3.ox -= arrow[0] * 40; V.d3.oy += arrow[1] * 40; } else S.cam = { az: S.cam.az + arrow[0] * 10, el: Math.max(-90, Math.min(90, S.cam.el + arrow[1] * 8)), name: "your own side" }; return render(); }
  if (s && !S.past) return commit(s.name + " moved", "object.move", (d) => shift(d, s.id, arrow[0] * 0.1, arrow[1] * 0.1)); V.plan.ox -= arrow[0] * 40; V.plan.oy += arrow[1] * 40; render();
});
function escape(e, typing) {
  if (!tip.hidden) hideTip(); if (S.page) { if (S.page !== "signin") { S.page = null; render(); } return; } if (S.shown === "view") return ACT.screen("open"); if (S.past) return ACT.now();
  if (S.queue) return ACT.unqueue(); if (S.draft.length) { if (S.escOnce || S.tool === "measure") return discard(); S.escOnce = true; return render(); }
  const t = e.target; if (typing && t.dataset.dirty) { delete t.dataset.dirty; const h = t.closest("#panelAt, #propsAt, #tools, #chat"); if (t.dataset.k === "chat") t.value = ""; else if (h) h._html = null; S.bad = null; return render(); }
  if (C.drawer) return ACT.drawer(C.drawer); if (C.open && (S.front === "chat" || !S.panel)) { C.keepShut = true; ACT.chat(""); setTimeout(() => { C.keepShut = false; }, 100); return; } if (S.panel) return foldPanel(true); if (S.tool !== "select") return setTool("select"); if (S.mode) return ACT.mode(""); if (S.sel) { S.sel = null; render(); }
}
document.addEventListener("focusin", (e) => { if (e.target.closest("#chat")) S.front = "chat"; else if (e.target.closest("#panel")) S.front = "panel"; });
addEventListener("resize", () => { S.refit = true; paint(); }); document.fonts.ready.then(() => { S.refit = true; paint(); if (location.hash === "#projects") ACT.page("projects"); }); paint();
