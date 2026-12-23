/**
 * Tabs: a row of tabs with one chosen. The arrow keys move between tabs, Enter or Space opens
 * one (manual activation), and only the chosen tab is in the Tab order.
 */
import { useEffect, useRef, type KeyboardEvent } from "react";
import { greyed } from "./Tooltip.js";

export interface TabItem {
  id: string;
  label: string;
  /** A tab whose tools all arrive later shows muted, with its phase. It can still be opened. */
  later?: string;
  control?: string;
}

interface TabsProps {
  label: string;
  items: TabItem[];
  selected: string | null;
  onSelect: (id: string) => void;
  /** `ribbon` for the tab row, `head` on a panel's dark heading, `body` on its body. */
  kind: "ribbon" | "head" | "body";
}

export function Tabs({ label, items, selected, onSelect, kind }: TabsProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const focusAt = (i: number) => refs.current[(i + items.length) % items.length]?.focus();
  const onKey = (e: KeyboardEvent, i: number) => {
    const moves: Record<string, number> = { ArrowRight: i + 1, ArrowLeft: i - 1 };
    if (e.key in moves) focusAt(moves[e.key] ?? i);
    else if (e.key === "Home") focusAt(0);
    else if (e.key === "End") focusAt(items.length - 1);
    else return;
    e.preventDefault();
  };
  // A strip wider than its place shows the chosen tab: only the strip moves, never the page.
  useEffect(() => {
    const tab = refs.current[items.findIndex((t) => t.id === selected)];
    const strip = tab?.parentElement;
    if (!tab || !strip) return;
    const [t, s] = [tab.getBoundingClientRect(), strip.getBoundingClientRect()];
    if (t.left < s.left) strip.scrollLeft -= s.left - t.left;
    else if (t.right > s.right) strip.scrollLeft += t.right - s.right;
  }, [items, selected]);
  const tabbable = items.some((t) => t.id === selected) ? selected : items[0]?.id;
  return (
    <div role="tablist" aria-label={label} className={`tabs tabs-${kind}`}>
      {items.map((t, i) => (
        <button
          key={t.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          aria-selected={t.id === selected}
          tabIndex={t.id === tabbable ? 0 : -1}
          className={`tab${t.later === undefined ? "" : " is-later-tab"}`}
          data-later={t.later}
          data-control={t.control}
          {...(t.later === undefined ? {} : greyed(t.label, t.later))}
          aria-disabled={undefined}
          onClick={() => {
            onSelect(t.id);
          }}
          onKeyDown={(e) => {
            onKey(e, i);
          }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
