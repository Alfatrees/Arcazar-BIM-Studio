import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Scene } from "./scene.js";
import { Plan } from "./plan.jsx";
import { describe, f2 } from "./model.js";
import { PANELS } from "./panels.jsx";
import { useApp } from "./store.js";
import { Btn, Icon, Num, cx } from "./ui.jsx";

/** Sizes written on the model. Each one is the parameter itself: press it and type. */
const TAGS = (sel, m, d) => {
  const { b } = m, k = sel?.split("-")[0]; if (!sel) return [];
  if (["building", "wall", "level", "slab"].includes(k)) return [["b.w", b.x + b.w / 2, b.y - 1.9, b.plinth, "Width", "m", 0.1, 12, 28], ["b.d", b.x + b.w + 1.2, b.y + b.d / 2, b.plinth, "Depth", "m", 0.1, 10, 31], ["b.floors", b.x - 0.4, b.y, d.top + b.parapet + 0.9, "Floors", "", 1, 1, 8], ["b.fh", b.x + b.w + 0.8, b.y - 0.4, d.levels.at(-1).z + b.fh / 2, "Floor to floor", "m", 0.05, 2.4, 4.5]];
  if (k === "win") { const w = d.walls.find((q) => q.ops.some((o) => o.id === sel)), o = w?.ops.find((q) => q.id === sel); if (!o) return []; const u = [(w.b[0] - w.a[0]) / w.len, (w.b[1] - w.a[1]) / w.len], L = d.levels[w.i], out = w.k === "S" || w.k === "E" ? 0.4 : -0.4, at = (v, z) => [b.x + w.a[0] + u[0] * v + u[1] * out, b.y + w.a[1] + u[1] * v - u[0] * out, L.z + z]; if (o.big) return [["bdoor.w", ...at(o.at, o.h + 0.5), "Width", "m", 0.1, 1.2, 5]]; return [["win.w", ...at(o.at, o.sill + o.h + 0.55), "Width", "m", 0.05, 0.6, 3.6], ["win.sill", ...at(o.at, o.sill - 0.55), "Sill", "m", 0.05, 0, 1.8]]; }
  if (k === "balc") { const q = d.balcs.find((x) => x.id === sel); return q ? [["b.balc", b.x + q.x + q.w / 2, b.y + q.y - 0.3, d.levels[q.i].z + 1.7, "Depth", "m", 0.05, 0, 2.5]] : []; }
  if (k === "plot") return [["site.w", m.site.w / 2, -1, 0, "Width", "m", 0.1, 15, 60], ["site.d", m.site.w + 1, m.site.d / 2, 0, "Depth", "m", 0.1, 20, 80]];
  return [];
};
function Cube() {
  const go = (f) => window.__scene?.face(f); return <div className="cube" aria-label="View cube"><div id="cube">{[["front", "Front"], ["right", "Right"], ["back", "Rear"], ["left", "Left"], ["top", "Top"]].map(([f, n]) => <button key={f} type="button" className={f} aria-label={`See the ${n.toLowerCase()}`} onClick={() => go(f)}>{n}</button>)}</div></div>;
}
function View3D({ inset }) {
  const el = useRef(), scene = useRef(), tags = useRef([]), s = useApp(), list = s.notes ? TAGS(s.sel, s.m, s.d) : [];
  tags.current = list; const ins = useRef(inset); ins.current = inset;
  const place = useRef((proj, cam) => { const c = document.getElementById("cube"); if (c && cam) { const q = cam.matrixWorldInverse.elements; c.style.transform = `matrix3d(${q[0]},${-q[1]},${q[2]},0,${-q[4]},${q[5]},${-q[6]},0,${q[8]},${-q[9]},${q[10]},0,0,0,0,1)`; }
    const host = el.current?.parentElement; if (!host) return; const I = ins.current, W = host.clientWidth, H = host.clientHeight, hb = host.getBoundingClientRect(), used = [...document.querySelectorAll(".ladder, .cube")].map((q) => { const r = q.getBoundingClientRect(); return [r.left - hb.left, r.top - hb.top, r.width, r.height, 1]; }); tags.current.forEach((t, i) => { const n = host.querySelector(`[data-tag="${i}"]`); if (!n) return; let [x, y] = proj(t[1], t[2], t[3]); const w = n.offsetWidth, h = n.offsetHeight; x -= w / 2; y -= h / 2; let hit = false; for (let turn = 0; turn < 5; turn++) for (const u of used) if (x < u[0] + u[2] + 4 && x + w + 4 > u[0] && y < u[1] + u[3] + 4 && y + h + 4 > u[1]) u[4] ? (hit = true) : (y = u[1] + u[3] + 5); const ok = !hit && x > I.l + 4 && x + w < W - I.r - 4 && y > I.t + 4 && y + h < H - I.b - 4; n.style.visibility = ok ? "visible" : "hidden"; if (ok) used.push([x, y, w, h]); n.style.transform = `translate(${x}px,${y}px)`; }); });
  useEffect(() => { let c; try { c = new Scene(el.current, { pick: (id) => useApp.getState().select(id?.startsWith("stair") ? `level-${id.split("-")[1]}` : id), frame: (p, cam) => place.current(p, cam) }); } catch { el.current.textContent = "This view needs WebGL 2, which this browser does not offer. The plan still works."; return; } scene.current = c; window.__scene = c; c.ins = inset; c.update(useApp.getState()); return () => { c.dispose(); if (window.__scene === c) window.__scene = null; }; }, []);
  useLayoutEffect(() => { scene.current?.update(s); }, [s.m, s.sel, s.style, s.theme, s.lv, s.hidden, s.sun, s.month, s.proposal, s.envelope, s.live, s.ws]);
  useLayoutEffect(() => { scene.current?.inset(inset); scene.current?.draw(); });
  return <div className="three"><div className="gl" ref={el} role="img" aria-label="3D view of the building" />{list.map((t, i) => <span className="htag" data-tag={i} key={t[0]}><small>{t[4]}</small><Num bare path={t[0]} label={`${t[4]} on the model`} unit={t[5]} step={t[6]} min={t[7]} max={t[8]} /></span>)}</div>;
}
export function Ladder() {
  const s = useApp(), rows = [...s.d.levels].reverse(); return <div className="ladder" role="group" aria-label="Levels"><button type="button" className={cx("all", s.lv === null && "on")} onClick={() => s.set({ lv: null })}>All</button><Btn icon="plus" size={14} kind="tiny" label="Add a floor" onClick={() => s.change("b.floors", Math.min(8, s.m.b.floors + 1))} />{rows.map((l) => <button key={l.i} type="button" aria-label={`${l.name}, ${f2(l.h)} m`} data-tip={`${l.name}, +${f2(l.z)} m`} className={cx(s.lv === l.i && "on")} style={{ "--h": l.h }} onClick={() => s.set({ lv: s.lv === l.i ? null : l.i })} onDoubleClick={() => s.select(`level-${l.i}`)}>{l.i === 0 ? "G" : l.i}</button>)}</div>;
}
/** One open box. It keeps its content while it folds, so closing reads as closing. */
export function Slot({ side, wide, foot }) {
  const id = useApp((s) => s.open[side]), hide = useApp((s) => s.hide), last = useRef(id), [gone, setGone] = useState(!id); if (id) last.current = id;
  useEffect(() => { if (id) return setGone(false); const t = setTimeout(() => setGone(true), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200); return () => clearTimeout(t); }, [id]);
  const show = id ?? (gone ? null : last.current), p = show && PANELS[show]; if (!p) return null;
  return <section className={cx("panel", side, (wide ?? p.wide) && "wide", !id && "closing", `p-${show}`)} aria-label={p.t} data-panel={show}><header><Icon n={p.icon} s={16} /><h2>{p.t}</h2>{(show === "browser" || show === "layers") && <Btn kind="link" onClick={() => useApp.getState().show(show === "browser" ? "layers" : "browser")}>{show === "browser" ? "Layers" : "Views"}</Btn>}<Btn kind="tiny" icon="close" size={15} label={`Close ${p.t}`} onClick={() => hide(show)} /></header><div className="body"><p.C key={show} /></div>{foot}</section>;
}
/** The work area: the drawing fills it; open boxes stand in three columns that cannot overlap. */
export function Stage({ children, ladder, cube = true, over }) {
  const s = useApp(), ref = useRef(), [inset, setInset] = useState({ l: 0, r: 0, t: 0, b: 0 }), split = s.view === "split";
  useLayoutEffect(() => { const m = () => { const h = ref.current.getBoundingClientRect(), mid = ref.current.querySelector(".free")?.getBoundingClientRect(); if (mid) { const n = { l: mid.left - h.left, r: h.right - mid.right, t: mid.top - h.top, b: h.bottom - mid.bottom }; setInset((o) => (["l", "r", "t", "b"].some((k) => Math.abs(o[k] - n[k]) > 0.5) ? n : o)); } }; m(); const o = new ResizeObserver(m); o.observe(ref.current); o.observe(ref.current.querySelector(".free")); return () => o.disconnect(); });
  const ptr = innerWidth < innerHeight * 0.9, half = { ...inset }, h2 = { ...inset }; if (split) ptr ? ((half.b = 0), (h2.t = 0)) : ((half.r = 0), (h2.l = 0));
  return <main className={cx("stage", split && "split", split && ptr && "stack")} ref={ref}><div className="canvas" style={split ? (ptr ? { gridTemplateRows: `calc(${inset.t}px + (100% - ${inset.t + inset.b}px)/2) 1fr` } : { gridTemplateColumns: `calc(${inset.l}px + (100% - ${inset.l + inset.r}px)/2) 1fr` }) : undefined}>{s.view !== "3d" && <div className="pane"><Plan inset={half} /></div>}{s.view !== "plan" && <div className="pane"><View3D inset={h2} /></div>}</div>
    <div className="cols"><div className="col left">{children[0]}</div><div className="col mid"><div className="free">{ladder && s.bars && <Ladder />}{cube && s.view !== "plan" && s.bars && <Cube />}</div>{over}{children[1]}</div><div className="col right">{children[2]}</div></div></main>;
}
export const selName = (s) => { if (!s.sel) return null; if (s.sel.startsWith("all:")) return "Measured parts"; return describe(s.sel, s.m, s.d)?.title; };
