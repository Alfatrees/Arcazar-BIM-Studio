/**
 * Tooltip on hover and on focus. One tooltip shows at a time, drawn in a layer above the screen.
 * A control gets the behaviour by spreading `tooltip(text)` onto its element.
 */
import { useEffect, useLayoutEffect, useRef, type FocusEvent, type MouseEvent } from "react";
import { create } from "zustand";

interface TooltipState {
  text: string | null;
  anchor: Element | null;
  left: number;
  top: number;
  show: (text: string, anchor: Element) => void;
  hide: () => void;
}

const useTooltip = create<TooltipState>((set) => ({
  text: null,
  anchor: null,
  left: 0,
  top: 0,
  show: (text, anchor) => {
    const r = anchor.getBoundingClientRect();
    set({ text, anchor, left: r.left, top: r.bottom });
  },
  hide: () => {
    set({ text: null, anchor: null });
  },
}));

/** Whether a working control is being pressed: the focus that the press gives brings no words. */
let pressing = false;
const greyedOut = (e: Element | null) => e?.closest('[aria-disabled="true"]') != null;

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
      if (!pressing) show(text, e.currentTarget);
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

/** The attributes of a control that works, but not at this moment: faded, with the reason. */
export function blocked(label: string, why: string) {
  return { ...tooltip(`${label}: ${why}`), "aria-disabled": true };
}

/** The layer the tooltip is drawn in. Place once per page. */
export function TooltipLayer() {
  const { text, anchor, left, top, hide } = useTooltip();
  // A control that is pressed, or that leaves the screen under the pointer, sends no leaving
  // event: its words go with it all the same.
  useEffect(() => {
    if (anchor === null) return;
    const gone = new MutationObserver(() => {
      if (!anchor.isConnected || anchor.getClientRects().length === 0) hide();
    });
    gone.observe(document.body, { childList: true, subtree: true, attributes: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      gone.disconnect();
      window.removeEventListener("keydown", onKey, true);
    };
  }, [anchor, hide]);
  // A press ends the words of a working control. A greyed one keeps them: on a touch screen a
  // press is the only way to ask it when it arrives.
  useEffect(() => {
    const down = (e: PointerEvent) => {
      pressing = !greyedOut(e.target as Element | null);
      if (pressing) hide();
    };
    const up = () => {
      pressing = false;
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, [hide]);
  // Inside the window: over a control at the foot, and beside an entry of a list, so that the
  // next entry stays in sight (B0.24).
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (el === null || anchor === null) return;
    const r = anchor.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h } = el;
    const style = getComputedStyle(el);
    const outer = h + Number.parseFloat(style.marginTop) + Number.parseFloat(style.marginBottom);
    const list = anchor.closest(".placed")?.getBoundingClientRect();
    if (list !== undefined) {
      const right = list.right + w <= window.innerWidth;
      el.style.left = `${String(Math.max(0, right ? list.right : list.left - w))}px`;
      el.style.top = `${String(r.top)}px`;
      return;
    }
    el.style.left = `${String(Math.max(0, Math.min(left, window.innerWidth - w)))}px`;
    el.style.top = `${String(top + outer > window.innerHeight ? r.top - outer : top)}px`;
  }, [text, anchor, left, top]);
  if (text === null) return null;
  return (
    <div ref={box} role="tooltip" id="tooltip" className="tooltip" style={{ left, top }}>
      {text}
    </div>
  );
}
