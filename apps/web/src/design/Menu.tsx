/**
 * Menu and pop-up: a list of choices over the screen. On opening, focus moves to the first
 * choice; the arrow keys move between choices; Escape, Tab or a click elsewhere closes it, and
 * focus goes back to the control that opened it.
 */
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { useOnScreen } from "./planned.js";
import { greyed } from "./Tooltip.js";

/** Closes on Escape, Tab and a click outside; returns focus to the opener when it closes. */
export function useDismiss<T extends HTMLElement>(onClose: () => void, focusSelector: string) {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>(focusSelector)?.focus();
    const outside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (ref.current && !ref.current.contains(target) && !opener?.contains(target)) {
        close.current();
      }
    };
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      if (ref.current === null || ref.current.contains(document.activeElement)) opener?.focus();
      else if (document.activeElement === document.body) opener?.focus();
    };
  }, [focusSelector]);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      e.stopPropagation();
      close.current();
      return;
    }
    const items = [...(ref.current?.querySelectorAll<HTMLElement>(focusSelector) ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (step === undefined || items.length === 0) return;
    e.preventDefault();
    items[(at + step + items.length) % items.length]?.focus();
  };
  return { ref, onKeyDown };
}

export interface MenuItem {
  id: string;
  label: string;
  hint?: string;
  later?: string;
  control?: string;
  /** For a choice of one among several: whether it is the chosen one. */
  checked?: boolean;
  separatorBefore?: boolean;
  /** A name over this choice and those after it. */
  heading?: string;
  onSelect?: () => void;
}

interface MenuProps {
  label: string;
  items: MenuItem[];
  onClose: () => void;
  className?: string;
  children?: ReactNode;
}

/** A menu of choices. Choosing one runs it and closes the menu. */
export function Menu({ label, items, onClose, className, children }: MenuProps) {
  const { ref, onKeyDown } = useDismiss<HTMLDivElement>(onClose, "[role^=menuitem]");
  const onScreen = useOnScreen();
  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      className={`menu ${className ?? ""}`}
      onKeyDown={onKeyDown}
    >
      {children}
      {items
        .filter((i) => onScreen(i.later))
        .map((item) => (
          <div key={item.id} className={item.separatorBefore === true ? "menu-group" : undefined}>
            {item.heading !== undefined && <div className="menu-heading">{item.heading}</div>}
            <button
              type="button"
              role={item.checked === undefined ? "menuitem" : "menuitemradio"}
              aria-checked={item.checked}
              className="menu-item"
              data-control={item.control}
              /* Its name is in sight: a tooltip would only cover the next choice. */
              {...(item.later === undefined ? {} : greyed(item.label, item.later))}
              onClick={
                item.later === undefined
                  ? () => {
                      onClose();
                      item.onSelect?.();
                    }
                  : undefined
              }
            >
              <span className="menu-label">{item.label}</span>
              <span className="menu-hint">{item.later ?? item.hint ?? ""}</span>
            </button>
          </div>
        ))}
    </div>
  );
}
