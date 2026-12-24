import { create } from "zustand";
import { START, ask, derive, evaluate, get, labelOf, put, settle, withSet } from "./model.js";

const first = settle(START);
const now = () => new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

export const useApp = create((set, api) => ({
  m: first, d: derive(first), past: [], future: [],
  log: [{ who: "You", t: "10:12", text: "Set the plot: 30.00 × 40.00 m", form: "site.set_plot" }, { who: "Massing designer", t: "10:20", text: "Kept option: broad block, four floors", form: "option.keep" }, { who: "You", t: "10:31", text: "Set wall type: burnt clay brick, one brick", form: "type.set" }],
  sel: null, tool: "home.select.select", ws: "Concept", view: "3d", style: "shaded", lv: null, sun: 14.25, month: 3,
  hidden: {}, notes: true, planned: true, theme: "light", density: "compact", bars: true, units: "m",
  open: { left: null, mid: null, right: null }, order: [], menu: null, proposal: null, say: null, toast: null, layout: "C", single: false, slotOf: {}, points: [],

  // Changes to the model. Everything, by hand or by the assistant, comes through here.
  live: null,
  change(path, v, { live = false, who = "You", fx } = {}) {
    const s = api(); if (s.m.locks[path]) return s.say_(`${labelOf(path)} is locked.`);
    const before = s.live ?? s.m;
    let m = put(s.m, path, v);
    const f = { ...m.fx }; if (fx) f[path] = fx; else delete f[path];
    m = settle({ ...m, fx: f, src: { ...m.src, [path]: who } });
    if (live) return set({ m, d: derive(m), live: before });
    set({ m, d: derive(m), live: null, past: [...s.past, before].slice(-60), future: [], proposal: null,
      log: [...s.log, { who, t: now(), text: `${labelOf(path)}: ${typeof v === "number" ? +v.toFixed(3) : v ?? "from the type"}`, form: `set ${path}${fx ? ` = ${fx}` : ""}` }] });
  },
  settleLive(label) { const s = api(); if (s.live) set({ live: null, past: [...s.past, s.live].slice(-60), future: [], proposal: null, log: [...s.log, { who: "You", t: now(), text: label, form: "set" }] }); },
  edit(fn, text, form = "edit") { const s = api(), m = settle(fn(s.m)); set({ m, d: derive(m), past: [...s.past, s.m].slice(-60), future: [], proposal: null, log: [...s.log, { who: "You", t: now(), text, form }] }); },
  undo() { const s = api(), m = s.past.at(-1); if (m) set({ m, d: derive(m), past: s.past.slice(0, -1), future: [s.m, ...s.future], proposal: null }); },
  redo() { const s = api(), m = s.future[0]; if (m) set({ m, d: derive(m), past: [...s.past, s.m], future: s.future.slice(1), proposal: null }); },
  lock(path) { const s = api(); set({ m: { ...s.m, locks: { ...s.m.locks, [path]: !s.m.locks[path] } } }); },
  typed(path, text, unit, min = -Infinity, max = Infinity) {
    const s = api(), t = text.trim();
    if (t.startsWith("=")) { const v = evaluate(t, s.m); return v === null ? s.say_("That formula cannot be read. Try =plotW - 2*side.") : s.change(path, v, { fx: t.slice(1).trim() }); }
    const feet = t.match(/^(\d+(?:\.\d+)?)'\s*-?\s*(\d+(?:\.\d+)?)?"?$/); let v = feet ? (+feet[1] + (+(feet[2] ?? 0)) / 12) * 0.3048 : evaluate(t.replace(/(mm|cm|m|°)\s*$/, ""), s.m);
    if (v === null) return s.say_("Type a number, a sum such as 3*4.2, or feet and inches such as 12'6\".");
    if (unit === "m" && /mm\s*$/.test(t)) v /= 1000; if (unit === "m" && /cm\s*$/.test(t)) v /= 100;
    const kept = Math.min(max, Math.max(min, v)); if (kept !== v) s.say_(`This value runs from ${min} to ${max}${unit ? ` ${unit}` : ""}. ${kept} was kept.`);
    s.change(path, kept);
  },

  ask(text) {
    const s = api(); if (!text.trim()) return;
    const r = ask(text, s.m, s.d);
    set({ proposal: r.proposal ?? null, say: r.say ? { q: text, a: r.say } : null, log: [...s.log, { who: "You", t: now(), text: `Asked: ${text}`, form: "ai.ask" }] });
    if (r.open) s.show(r.open);
    if (r.proposal || !r.open) s.answer();
  },
  offer(proposal) { set({ proposal, say: null }); api().answer(); },
  answer() { if (api().layout !== "C") api().show("ai"); },
  keep() { const s = api(), p = s.proposal; if (!p) return; const m = { ...p.next, src: { ...p.next.src, ...Object.fromEntries(Object.keys(p.set).map((k) => [k, "Arcazar AI"])) } };
    set({ m, d: derive(m), past: [...s.past, s.m], future: [], proposal: null, say: null, log: [...s.log, { who: "Arcazar AI", t: now(), text: `Kept: ${p.title}`, form: Object.entries(p.set).map(([k, v]) => `${k}=${v}`).join(", ") }] }); s.say_("Kept. Undo brings the earlier design back."); },
  discard() { set({ proposal: null, say: null }); },

  // Selection and panels.
  select(sel) { const s = api(); set({ sel }); if (sel && s.layout !== "A") s.show("props"); else if (sel && !s.single) s.show("props"); if (!sel && s.open[s.slotOf.props] === "props") s.hide("props"); },
  show(id) { const s = api(), slot = s.slotOf[id] ?? "right"; const open = s.single ? { left: null, mid: null, right: null } : { ...s.open }; open[slot] = id; set({ open, menu: null }); },
  hide(id) { const o = { ...api().open }; for (const k in o) if (o[k] === id) o[k] = null; set({ open: o }); },
  toggle(id) { const s = api(); Object.values(s.open).includes(id) ? s.hide(id) : s.show(id); },
  fold() { set({ open: { left: null, mid: null, right: null }, menu: null }); },
  say_(toast) { set({ toast: { text: toast, k: Math.random() } }); },
  set,
}));
export const isOpen = (s, id) => Object.values(s.open).includes(id);
export { get, put, withSet };
