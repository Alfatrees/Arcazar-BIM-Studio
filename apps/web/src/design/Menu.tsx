/**
 * Menu and pop-up: a list of choices over the screen. On opening, focus moves to the first
 * choice; the arrow keys move between choices; Escape, Tab or a click elsewhere closes it, and
 * focus goes back to the control that opened it.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Icon } from "./controls.js";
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
  /** A list of its own, which takes this list's place. */
  items?: MenuItem[];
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
  const [within, setWithin] = useState<MenuItem | null>(null);
  // In the new list the keyboard begins at its first choice; back again, where it left.
  const left = useRef<string | null>(null);
  useEffect(() => {
    if (left.current === null) return;
    const rows = [...(ref.current?.querySelectorAll<HTMLElement>("[data-choice]") ?? [])];
    const at = within === null ? rows.find((r) => r.dataset.choice === left.current) : rows[1];
    at?.focus();
    if (within === null) left.current = null;
  }, [within, ref]);
  const shown: MenuItem[] =
    within === null ? items : [{ id: "back", label: within.label }, ...(within.items ?? [])];
  return (
    <div
      ref={ref}
      role="menu"
      aria-label={within === null ? label : `${label}: ${within.label}`}
      className={`menu ${className ?? ""}`}
      onKeyDown={onKeyDown}
    >
      {children}
      {shown
        .filter((i) => onScreen(i.later))
        .map((item) => (
          <div key={item.id} className={item.separatorBefore === true ? "menu-group" : undefined}>
            {item.heading !== undefined && <div className="menu-heading">{item.heading}</div>}
            <button
              type="button"
              role={item.checked === undefined ? "menuitem" : "menuitemradio"}
              aria-checked={item.checked}
              className="menu-item"
              data-choice={item.id}
              {...(item.items === undefined ? {} : { "aria-haspopup": "menu" as const })}
              data-control={item.control}
              /* Its name is in sight: a tooltip would only cover the next choice. */
              {...(item.later === undefined ? {} : greyed(item.label, item.later))}
              onClick={
                item.later === undefined
                  ? () => {
                      if (within !== null && item.id === "back") {
                        setWithin(null);
                        return;
                      }
                      if (item.items !== undefined) {
                        left.current = item.id;
                        setWithin(item);
                        return;
                      }
                      onClose();
                      item.onSelect?.();
                    }
                  : undefined
              }
            >
              {within !== null && item.id === "back" && <Icon name="back" size="sm" />}
              <span className="menu-label">{item.label}</span>
              <span className="menu-hint">{item.later ?? item.hint ?? ""}</span>
              {item.items !== undefined && <Icon name="chevronRight" size="sm" />}
            </button>
          </div>
        ))}
    </div>
  );
}
