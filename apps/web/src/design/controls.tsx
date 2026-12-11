/**
 * The small controls of the design system: Icon, Brand, Button, IconButton, Field and
 * SegmentedControl. A control of a later phase ("greyed") is marked disabled for assistive
 * technology, says its phase on hover and focus, and does nothing when used (D-040).
 */
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ICONS, type IconName } from "./icons.js";
import { greyed } from "./Tooltip.js";

export type IconSize = "xs" | "sm" | "md" | "lg";

/** One icon of our set, hidden from assistive technology: its control carries the name. */
export function Icon({ name, size = "md" }: { name: IconName; size?: IconSize }) {
  return (
    <svg className={`icon icon-${size}`} viewBox="0 0 20 20" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** The Arcazar mark and name. */
export function Brand({ name = "Arcazar" }: { name?: string }) {
  return (
    <span className="brand">
      <svg className="icon icon-brand" viewBox="0 0 20 20" aria-hidden="true">
        <path d={ICONS.brand} />
        <path className="brand-bar" d="M6.5 11.5h7" />
      </svg>
      {name}
    </span>
  );
}

interface ButtonProps {
  children: ReactNode;
  onClick?: () => void;
  /** The phase the control arrives in, if it is greyed until then. */
  later?: string;
  /** `quiet` has no fill; `chip` a light fill; `accent` is solid green. */
  tone?: "quiet" | "chip" | "accent";
  pressed?: boolean;
  label?: string;
  control?: string;
  className?: string;
}

/** A text button. */
export function Button(p: ButtonProps) {
  const name = p.label ?? (typeof p.children === "string" ? p.children : "");
  return (
    <button
      type="button"
      className={`button tone-${p.tone ?? "chip"} ${p.className ?? ""}`}
      aria-pressed={p.pressed}
      aria-label={p.label}
      data-control={p.control}
      {...(p.later === undefined ? {} : greyed(name, p.later))}
      onClick={p.later === undefined ? p.onClick : undefined}
    >
      {p.children}
    </button>
  );
}

interface IconButtonProps {
  icon: IconName;
  label: string;
  onClick?: () => void;
  later?: string;
  /** `tool` for the ribbon, `head` for panel headings, `bar` for the top and status bars. */
  kind?: "tool" | "head" | "bar" | "panel";
  size?: IconSize;
  pressed?: boolean;
  /** Solid green: the active tool. */
  active?: boolean;
  control?: string;
  tip?: string;
  children?: ReactNode;
}

/** An icon-only button. Its name shows on hover and focus, and is its accessible name. */
export function IconButton(p: IconButtonProps) {
  return (
    <button
      type="button"
      className={`icon-button kind-${p.kind ?? "bar"}${p.active === true ? " is-active" : ""}`}
      aria-label={p.label}
      aria-pressed={p.pressed}
      data-control={p.control}
      {...greyed(p.label, p.later, p.tip)}
      onClick={p.later === undefined ? p.onClick : undefined}
    >
      <Icon name={p.icon} size={p.size ?? "md"} />
      {p.children}
    </button>
  );
}

interface FieldProps {
  label: string;
  /** The accessible name, when it says more than the label shown (a table's "Block A: Width"). */
  name?: string;
  value: string;
  /** Called with the typed text when the value is confirmed with a change. Without it the box
   * is read-only. Enter on the value as shown sends nothing. */
  onCommit?: (text: string) => void;
}

/** A labelled value in a small box, editable where the core allows. What the person types is
 * kept until Enter sends it, or Escape or leaving the box drops it, even when the value shown
 * changes meanwhile (B0.5 T26). Otherwise the box follows the value. */
export function Field({ label, name, value, onCommit }: FieldProps) {
  const [typed, setTyped] = useState<string | null>(null);
  const input = useRef<HTMLInputElement | null>(null);
  // Whether the person has the whole text selected.
  const wholeSelected = useRef(false);
  // The browser's own events: React's onSelect misses a select-all made by `select()`. Typing,
  // a click and a key that moves the caret end the whole-text selection; a new one starts it.
  useEffect(() => {
    const el = input.current;
    if (el === null) return;
    const read = () => {
      wholeSelected.current =
        document.activeElement === el &&
        el.value.length > 0 &&
        el.selectionStart === 0 &&
        el.selectionEnd === el.value.length;
    };
    const later = () => {
      requestAnimationFrame(read);
    };
    const clear = () => {
      wholeSelected.current = false;
    };
    el.addEventListener("select", read);
    el.addEventListener("keydown", later);
    el.addEventListener("mouseup", later);
    el.addEventListener("input", clear);
    el.addEventListener("blur", clear);
    return () => {
      el.removeEventListener("select", read);
      el.removeEventListener("keydown", later);
      el.removeEventListener("mouseup", later);
      el.removeEventListener("input", clear);
      el.removeEventListener("blur", clear);
    };
  }, []);
  // A value that lands while the whole text is selected keeps it selected, so what is typed
  // next replaces it (pipeline run 48690365237).
  useLayoutEffect(() => {
    const now = input.current;
    if (now !== null && wholeSelected.current && typed === null && document.activeElement === now)
      now.select();
  }, [value, typed]);
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        ref={input}
        className={onCommit === undefined ? "field-value is-readonly" : "field-value"}
        aria-label={name}
        value={typed ?? value}
        readOnly={onCommit === undefined}
        onChange={(e) => {
          setTyped(e.currentTarget.value);
        }}
        onBlur={() => {
          setTyped(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setTyped(null);
          if (e.key !== "Enter") return;
          const text = e.currentTarget.value;
          setTyped(null);
          if (onCommit && text !== value) onCommit(text);
        }}
      />
    </label>
  );
}

export interface Segment<T extends string> {
  value: T;
  label: string;
  later?: string;
}

interface SegmentedProps<T extends string> {
  label: string;
  segments: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** A choice of one among a few, as a row of segments (a radio group). */
export function SegmentedControl<T extends string>(p: SegmentedProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const open = p.segments.filter((s) => s.later === undefined);
  const move = (e: KeyboardEvent, step: number) => {
    e.preventDefault();
    const at = open.findIndex((s) => s.value === p.value);
    const next = open[(at + step + open.length) % open.length];
    if (next === undefined) return;
    p.onChange(next.value);
    refs.current[p.segments.indexOf(next)]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={p.label} className="segmented">
      {p.segments.map((s, i) => (
        <button
          key={s.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={s.value === p.value}
          tabIndex={s.value === p.value ? 0 : -1}
          className="segment"
          {...(s.later === undefined ? {} : greyed(s.label, s.later))}
          onClick={
            s.later === undefined
              ? () => {
                  p.onChange(s.value);
                }
              : undefined
          }
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowDown") move(e, 1);
            if (e.key === "ArrowLeft" || e.key === "ArrowUp") move(e, -1);
          }}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
