import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ICONS, run, twins } from "./registry.js";
import { WALL_TYPES, f2, get } from "./model.js";
import { useApp } from "./store.js";

export const cx = (...a) => a.filter(Boolean).join(" ");
export const Icon = ({ n, s = 18 }) => <svg className="ic" viewBox="0 0 20 20" style={{ width: `${s / 16}rem`, height: `${s / 16}rem` }} aria-hidden="true"><path d={ICONS[n] ?? ICONS.box} /></svg>;
export const Btn = ({ icon, label, on, kind = "", tip, children, size, ...p }) => <button type="button" className={cx("btn", kind, on && "on", !children && "sq")} aria-label={label} aria-pressed={on === undefined ? undefined : !!on} data-tip={children ? tip : tip ?? label} {...p}>{icon && <Icon n={icon} s={size} />}{children}</button>;
export const Seg = ({ value, options, onChange, label }) => <div className="seg" role="radiogroup" aria-label={label}>{options.map((o) => { const [v, t, icon] = Array.isArray(o) ? o : [o, o]; return <button key={v} type="button" role="radio" aria-checked={value === v} aria-label={icon ? t : undefined} data-tip={icon ? t : undefined} className={value === v ? "on" : ""} onClick={() => onChange(v)}>{icon ? <Icon n={icon} /> : t}</button>; })}</div>;
export const Sel = ({ value, options, onChange, label }) => <span className="sel"><select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o}>{o}</option>)}</select><Icon n="chevronDown" s={14} /></span>;
export const Meter = ({ v, max, over }) => <span className={cx("meter", over && "over")}><i style={{ width: `${Math.min(100, (v / max) * 100)}%` }} /></span>;
export const Tabs = ({ value, onChange, items }) => <div className="tabs" role="tablist">{items.map((t) => <button key={t} type="button" role="tab" aria-selected={t === value} onClick={() => onChange(t)}>{t}</button>)}</div>;
export const Check = ({ on, onChange, children }) => <label className="chk"><input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} /><span>{children}</span></label>;

/** A popover: one at a time, always inside the window, closed by Escape or a press elsewhere. */
export function Pop({ at, onClose, side = "bottom", className, children, label }) {
  const ref = useRef(), [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    const a = at.getBoundingClientRect(), b = ref.current.getBoundingClientRect(), W = innerWidth, H = innerHeight, g = 6; let x, y;
    if (side === "right") { x = a.right + g; y = a.top; if (x + b.width > W - g) x = Math.max(g, a.left - b.width - g); } else { x = a.left; y = side === "top" ? a.top - b.height - g : a.bottom + g; if (y + b.height > H - g && a.top > H / 2) y = a.top - b.height - g; }
    setPos({ left: Math.max(g, Math.min(x, W - b.width - g)), top: Math.max(g, Math.min(y, H - b.height - g)) });
  }, [at]);
  useEffect(() => {
    const away = (e) => { if (!ref.current?.contains(e.target) && !at.contains(e.target)) onClose(); }, esc = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); at.focus?.(); } };
    addEventListener("pointerdown", away, true); addEventListener("keydown", esc, true); return () => { removeEventListener("pointerdown", away, true); removeEventListener("keydown", esc, true); };
  }, [at]);
  return createPortal(<div ref={ref} role="menu" aria-label={label} className={cx("pop", className)} style={pos ?? { visibility: "hidden", left: 0, top: 0 }}>{children}</div>, document.getElementById("root"));
}
export function MenuBtn({ icon, label, side, children, text, kind, on, className, iconSize, tip, cap }) {
  const [at, setAt] = useState(null), close = () => setAt(null);
  return <><button type="button" aria-haspopup="menu" aria-expanded={!!at} aria-label={label} data-tip={text ? undefined : tip ?? label} className={cx("btn", kind, !text && "sq", (at || on) && "on", className)} onClick={(e) => setAt(at ? null : e.currentTarget)}>{icon && <Icon n={icon} s={iconSize} />}{text}{cap && <small className="cap">{cap}</small>}</button>{at && <Pop at={at} side={side} onClose={close} label={label}>{typeof children === "function" ? children(close) : children}</Pop>}</>;
}

/** One tool: icon, name and, when it is not built yet, the phase that brings it. */
export function Tool({ c, compact, onPick, cap }) {
  const planned = useApp((s) => s.planned), on = useApp((s) => s.tool === c.id);
  if (c.later && !planned) return null;
  const ids = [c.id, ...twins(c)].join(" ");
  return <button type="button" data-ids={ids} className={cx("tool", compact && "sq", on && "on", c.later && "later")} aria-label={c.later ? `${c.label}, arrives in ${c.later}` : c.label} aria-pressed={on} data-tip={compact ? `${c.label}${c.later ? `, arrives in ${c.later}` : ""}` : undefined} onClick={() => { run(c); onPick?.(); }}><Icon n={c.icon} />{cap && <small className="cap">{cap}</small>}{!compact && <><span>{c.label}</span>{c.later && <em>{c.later}</em>}</>}</button>;
}
export const Group = ({ g, onPick }) => <section className="tgroup"><h4>{g.n}</h4><div>{g.items.map((c) => <Tool key={c.id} c={c} onPick={onPick} />)}</div></section>;

/** A number that can be typed, dragged, stepped with the arrow keys, or driven by a formula. */
export function Num({ path, base, unit, step = 0.1, min, max, label, bare }) {
  const s = useApp.getState(), m = useApp((q) => q.m), v = get(m, path) ?? get(m, base), [edit, setEdit] = useState(null), fx = m.fx[path], lock = m.locks[path], whole = step >= 1;
  const show = v === undefined ? "" : unit === "mm" || unit === "°" || whole ? String(+v.toFixed(1)) : f2(v), clamp = (x) => Math.min(max, Math.max(min, Math.round(x / step) * step)), done = () => { if (edit !== null && edit !== show && edit !== `=${fx}`) s.typed(path, edit, unit, min, max); setEdit(null); };
  return <span className={cx("num", lock && "locked", bare && "bare")}><input inputMode="decimal" aria-label={`${label}${unit ? `, ${unit}` : ""}`} readOnly={lock} value={edit ?? show} onFocus={(e) => { setEdit(fx ? `=${fx}` : show); const t = e.target; setTimeout(() => t.select(), 0); }} onChange={(e) => setEdit(e.target.value)} onBlur={done}
    onKeyDown={(e) => { if (e.key === "Enter") e.target.blur(); if (e.key === "Escape") { setEdit(null); e.stopPropagation(); } if (/Arrow(Up|Down)/.test(e.key)) { e.preventDefault(); s.change(path, +clamp(v + (e.key === "ArrowUp" ? 1 : -1) * step * (e.shiftKey ? 10 : 1)).toFixed(4)); setEdit(null); } }} />{unit && <i>{unit}</i>}</span>;
}
/** The parameter row: name, value, where the value came from, and how much of its rule it uses. */
export function Param({ r, prefix, base }) {
  const s = useApp.getState(), m = useApp((q) => q.m), path = prefix ? `${prefix}.${r.path}` : r.path, bp = base ? `${base}.${r.path}` : r.base, own = get(m, path), v = own ?? (bp && get(m, bp)), lock = m.locks[path], src = m.src[path], fx = m.fx[path], drag = useRef();
  if (r.options) return <div className="row"><span className="lab">{r.label}</span><Sel label={r.label} value={v ?? r.options[0]} options={r.options} onChange={(x) => { r.path === "ext.type" ? s.edit((q) => ({ ...q, ext: { type: x, layers: WALL_TYPES[x] } }), `Wall type: ${x}`, "type.set") : s.change(path, x); }} /></div>;
  const lim = r.lim, over = lim && (lim.min ? v < lim.v - 1e-6 : v > lim.v + 1e-6), pc = (x) => ((Math.min(r.max, Math.max(r.min, x)) - r.min) / (r.max - r.min)) * 100, set = (x, live) => s.change(path, +(Math.round(x / r.step) * r.step).toFixed(4), { live });
  return <div className={cx("row param", over && "over", lock && "locked")}>
    <span className="lab scrub" title={lock ? undefined : "Drag to change"} onPointerDown={(e) => { if (lock) return; drag.current = [e.clientX, v]; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (!drag.current) return; const x = Math.min(r.max, Math.max(r.min, drag.current[1] + Math.round((e.clientX - drag.current[0]) / 4) * r.step)); if (x !== v) set(x, true); }} onPointerUp={() => { drag.current = null; s.settleLive(`${r.label} changed`); }}>{r.label}</span>
    {(fx || src || lock) && <span className="src" data-tip={lock ? "Locked: the assistant and rules leave it alone" : fx ? `Driven by ${fx}` : src === "Rule" ? "From the rule sheet" : `Last set by ${src === "You" ? "you" : src}`}>{lock ? <Icon n="lock" s={13} /> : fx ? <Icon n="fx" s={13} /> : src === "Rule" ? <Icon n="ruleSheet" s={13} /> : src === "You" ? null : <Icon n="ai" s={13} />}</span>}
    <Num {...r} path={path} base={bp} />
    <MenuBtn icon="more" label={`More for ${r.label}`} kind="tiny" iconSize={15}>{(close) => <div className="menu">
      <button type="button" onClick={() => { s.lock(path); close(); }}><Icon n={lock ? "unlock" : "lock"} />{lock ? "Unlock" : "Lock this value"}</button>
      <button type="button" onClick={() => { s.set({ formula: { path, label: r.label, v: fx ?? "" } }); close(); }}><Icon n="fx" />Drive by a formula</button>
      {lim && over && <button type="button" onClick={() => { set(lim.min ? Math.ceil((lim.v - 1e-6) / r.step) * r.step : Math.floor((lim.v + 1e-6) / r.step) * r.step); close(); }}><Icon n="ruleCheck" />Set to the limit</button>}
      {bp && own !== undefined && <button type="button" onClick={() => { s.change(path, undefined); close(); }}><Icon n="reset" />Take the value of the type</button>}
      {r.layer !== undefined && <button type="button" onClick={() => { s.edit((q) => ({ ...q, ext: { ...q.ext, layers: q.ext.layers.filter((_, k) => k !== r.layer) } }), `Removed layer: ${r.label}`, "type.layer"); close(); }}><Icon n="del" />Remove this layer</button>}
      <button type="button" onClick={() => { s.set({ draft: `${r.label} ` }); s.layout === "C" ? document.getElementById("line")?.focus() : s.show("ai"); close(); }}><Icon n="ai" />Ask Arcazar AI</button></div>}</MenuBtn>
    <span className="track" style={{ "--v": `${pc(v)}%` }}>{lim && <b style={{ left: `${pc(lim.v)}%` }} data-tip={`Limit: ${lim.t}`} />}<input type="range" tabIndex={-1} aria-label={`${r.label}, slider`} disabled={lock} min={r.min} max={r.max} step={r.step} value={v ?? 0} onChange={(e) => set(+e.target.value, true)} onPointerUp={() => s.settleLive(`${r.label} changed`)} onKeyUp={() => s.settleLive(`${r.label} changed`)} /></span>
    {over && <small className="warn">{lim.min ? "Below" : "Over"} the limit from {lim.t}</small>}
  </div>;
}
