/**
 * Panel: a solid heading bar over a 50% glass body (D-040). It minimises to its heading, closes,
 * and resizes from its corner grip, by pointer or by the arrow keys.
 */
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";
import { IconButton } from "./controls.js";

/** Which corner the grip sits in; the panel grows away from its docked edges. */
export type GripCorner = "bottom-right" | "bottom-left" | "top-right" | "top-left";

interface PanelProps {
  id: string;
  title: string;
  /** Drawn in the heading in place of the title, such as tabs. The title still names the panel. */
  heading?: ReactNode;
  /** Extra buttons in the heading, before minimise and close. */
  actions?: ReactNode;
  minimised: boolean;
  /** Undefined while the panel's place decides its width. */
  width?: number;
  height?: number;
  /** Without it the panel takes the size its place gives it, and has no grip. */
  grip?: GripCorner;
  /** Without it the panel is never minimised, and has no button for it. */
  onMinimise?: () => void;
  onClose: () => void;
  onResize?: (width: number, height: number) => void;
  className?: string;
  children: ReactNode;
}

const KEY_STEP = 10;

export function Panel(p: PanelProps) {
  const sx = p.grip?.endsWith("left") === true ? -1 : 1;
  const sy = p.grip?.startsWith("top") === true ? -1 : 1;
  const startDrag = (e: PointerEvent<HTMLButtonElement>) => {
    const grip = e.currentTarget;
    const panel = grip.closest("[data-panel]");
    if (panel === null) return;
    const box = panel.getBoundingClientRect();
    const start = { x: e.clientX, y: e.clientY, w: box.width, h: box.height };
    grip.setPointerCapture(e.pointerId);
    const move = (m: globalThis.PointerEvent) => {
      p.onResize?.(start.w + sx * (m.clientX - start.x), start.h + sy * (m.clientY - start.y));
    };
    const end = () => {
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("pointerup", end);
    };
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", end);
  };
  const keyResize = (e: KeyboardEvent<HTMLButtonElement>) => {
    const box = e.currentTarget.closest("[data-panel]")?.getBoundingClientRect();
    if (box === undefined) return;
    const d: Record<string, [number, number]> = {
      ArrowRight: [KEY_STEP * sx, 0],
      ArrowLeft: [-KEY_STEP * sx, 0],
      ArrowDown: [0, KEY_STEP * sy],
      ArrowUp: [0, -KEY_STEP * sy],
    };
    const step = d[e.key];
    if (step === undefined) return;
    e.preventDefault();
    p.onResize?.(box.width + step[0], box.height + step[1]);
  };
  return (
    <section
      data-panel={p.id}
      aria-label={p.title}
      className={`panel ${p.className ?? ""}`}
      style={{ width: p.width, height: p.minimised ? undefined : p.height }}
    >
      <div data-panel-head className="panel-head">
        {p.heading ?? <h2 className="panel-title">{p.title}</h2>}
        {p.actions}
        {p.onMinimise !== undefined && (
          <IconButton
            kind="head"
            size="sm"
            icon={p.minimised ? "expand" : "minus"}
            label={`${p.minimised ? "Expand" : "Minimise"} ${p.title}`}
            onClick={p.onMinimise}
          />
        )}
        <IconButton
          kind="head"
          size="sm"
          icon="close"
          label={`Close ${p.title}`}
          onClick={p.onClose}
        />
      </div>
      {!p.minimised && (
        <div data-panel-body className="panel-body">
          {p.children}
        </div>
      )}
      {!p.minimised && p.grip !== undefined && (
        <button
          type="button"
          className={`grip grip-${p.grip}`}
          aria-label={`Resize ${p.title}`}
          onPointerDown={startDrag}
          onKeyDown={keyResize}
        />
      )}
    </section>
  );
}
