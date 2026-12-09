/**
 * Tooltip on hover and on focus. One tooltip shows at a time, drawn in a layer above the screen.
 * A control gets the behaviour by spreading `tooltip(text)` onto its element.
 */
import type { FocusEvent, MouseEvent } from "react";
import { create } from "zustand";

interface TooltipState {
  text: string | null;
  left: number;
  top: number;
  show: (text: string, anchor: Element) => void;
  hide: () => void;
}

const useTooltip = create<TooltipState>((set) => ({
  text: null,
  left: 0,
  top: 0,
  show: (text, anchor) => {
    const r = anchor.getBoundingClientRect();
    set({ text, left: r.left, top: r.bottom });
  },
  hide: () => {
    set({ text: null });
  },
}));

/** The event handlers that show `text` while the element is hovered or focused. */
export function tooltip(text: string) {
  const { show, hide } = useTooltip.getState();
  return {
    "aria-description": text,
    onMouseEnter: (e: MouseEvent<HTMLElement>) => {
      show(text, e.currentTarget);
    },
    onMouseLeave: hide,
    onFocus: (e: FocusEvent<HTMLElement>) => {
      show(text, e.currentTarget);
    },
    onBlur: hide,
  };
}

/** The words a greyed control says: when it arrives. */
export function laterTip(name: string, phase: string): string {
  return `${name}: arrives in ${phase}`;
}

/**
 * The attributes of a control that may be greyed: its tooltip, and while `phase` is set,
 * the disabled mark for assistive technology and the phase it arrives in (D-040).
 */
export function greyed(label: string, phase: string | undefined, tip?: string) {
  if (phase === undefined) return tooltip(tip ?? label);
  return { ...tooltip(laterTip(label, phase)), "aria-disabled": true, "data-phase": phase };
}

/** The layer the tooltip is drawn in. Place once per page. */
export function TooltipLayer() {
  const { text, left, top } = useTooltip();
  if (text === null) return null;
  return (
    <div role="tooltip" id="tooltip" className="tooltip" style={{ left, top }}>
      {text}
    </div>
  );
}
