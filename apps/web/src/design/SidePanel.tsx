/**
 * The one panel at an edge of the new screen (B0.24 R16): a heading with its name, a body that
 * scrolls, and an edge that is dragged, or moved with the arrow keys, to make it wider.
 */
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";
import { IconButton } from "./controls.js";

interface SidePanelProps {
  id: string;
  /** The edge it stands at; the left one if not said. */
  side?: "left" | "right";
  title: string;
  /** Put away, it keeps what is half typed in it. */
  open: boolean;
  width: number;
  least: number;
  most: number;
  onWidth: (width: number) => void;
  onClose: () => void;
  /** Escape outside a box for typing. */
  onEscape: () => void;
  children: ReactNode;
}

const KEY_STEP = 10;
const TYPED = "input, textarea, select, [contenteditable]";

export function SidePanel(p: SidePanelProps) {
  // Pulled away from its own edge of the screen, it grows.
  const out = p.side === "right" ? -1 : 1;
  const startDrag = (e: PointerEvent<HTMLDivElement>) => {
    const edge = e.currentTarget;
    const start = { x: e.clientX, width: p.width };
    edge.setPointerCapture(e.pointerId);
    const move = (m: globalThis.PointerEvent) => {
      p.onWidth(start.width + out * (m.clientX - start.x));
    };
    const end = () => {
      edge.removeEventListener("pointermove", move);
      edge.removeEventListener("pointerup", end);
      edge.removeEventListener("pointercancel", end);
    };
    edge.addEventListener("pointermove", move);
    edge.addEventListener("pointerup", end);
    edge.addEventListener("pointercancel", end);
  };
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    if (e.target instanceof Element && e.target.matches(TYPED)) return;
    p.onEscape();
  };
  return (
    <section
      className={`side-panel${p.side === "right" ? " is-right" : ""}`}
      data-panel={p.id}
      aria-label={p.title}
      hidden={!p.open}
      style={{ width: p.width }}
      onKeyDown={onKey}
    >
      <div className="side-panel-head">
        <h2>{p.title}</h2>
        <IconButton icon="close" label={`Close ${p.title}`} onClick={p.onClose} />
      </div>
      {p.children}
      <div
        className="side-panel-edge"
        role="separator"
        aria-orientation="vertical"
        aria-label="Width of the panel"
        aria-valuenow={p.width}
        aria-valuemin={p.least}
        aria-valuemax={p.most}
        tabIndex={0}
        onPointerDown={startDrag}
        onKeyDown={(e) => {
          const by = { ArrowRight: KEY_STEP, ArrowLeft: -KEY_STEP }[e.key];
          if (by === undefined) return;
          e.preventDefault();
          p.onWidth(p.width + out * by);
        }}
      />
    </section>
  );
}
